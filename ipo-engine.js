'use strict';
// Public requests only read the persisted projection; collection runs in the background.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const {createTransport, failure, HOSTS} = require('./ipo-http');
const HOUR = 3600000, DAY = 24 * HOUR;
const DATE_FIELDS = ['subscriptionStart','subscriptionEnd','forecastStart','forecastEnd','listingDate','refundDate','paymentDate','filingDate','allocationDate','reviewDate','approvalDate','approvedDate'];
const NUMBER_FIELDS = ['offeringPrice','priceMin','priceMax','offeredShares','listedShares','lockupPercent','floatPercent','lockupPromisePercent','commitmentPercent','marketCap','expectedMarketCap','revenue','netIncome','quotePrice','quoteChangePercent'];
const TEXT_FIELDS = ['company','code','corpCode','market','phase','institutionalCompetition','retailCompetition','description','intro','ipoState','filingUrl','irUrl','sourceUrl','sourceUpdatedAt','priceBasis','quoteAsOf','competitionUpdatedAt'];
const FIELDS = [...DATE_FIELDS,...NUMBER_FIELDS,...TEXT_FIELDS,'underwriters','events','securitiesFirmCompetitionRates'];
const json = v => JSON.stringify(v), clone = v => JSON.parse(json(v));
const digest = v => crypto.createHash('sha256').update(typeof v === 'string' ? v : json(v)).digest('hex');
const normalizeName = v => String(v || '').normalize('NFKC').replace(/주식회사|\(주\)|㈜|\s/g, '').toLowerCase();
function validDate(v) { if (typeof v !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(v)) return false; const d = new Date(v+'T00:00:00Z'); return Number.isFinite(+d) && d.toISOString().slice(0,10) === v; }
function sourceUrl(v) { try { const u = new URL(v); return u.protocol === 'https:' && HOSTS.includes(u.hostname) && !u.username && !u.password ? u.href : null; } catch { return null; } }
function validateRecord(raw) {
  if (!raw || typeof raw.company !== 'string' || !raw.company.trim() || raw.company.length > 150) throw failure('parse_error','기업 식별 정보가 올바르지 않습니다.');
  const row = {};
  for (const k of FIELDS) {
    if (!Object.hasOwn(raw,k) || raw[k] === undefined) continue;
    const v = raw[k]; if (v === null) { row[k] = null; continue; }
    if (DATE_FIELDS.includes(k)) { if (!validDate(v)) throw failure('parse_error','유효하지 않은 일정: '+k); row[k] = v; }
    else if (NUMBER_FIELDS.includes(k)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || (!['netIncome','quoteChangePercent'].includes(k) && v < 0)) throw failure('parse_error','유효하지 않은 수치: '+k);
      if (/Percent$/.test(k) && k !== 'quoteChangePercent' && v > 100) throw failure('parse_error','유효하지 않은 비율: '+k); row[k] = v;
    } else if (k === 'underwriters') {
      if (!Array.isArray(v)) throw failure('parse_error','증권사 목록 구조가 변경되었습니다.');
      row[k] = [...new Set(v.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim().slice(0,100)))].slice(0,40);
    } else if (k === 'events') {
      if (!Array.isArray(v)) throw failure('parse_error','일정 목록 구조가 변경되었습니다.');
      row[k] = v.slice(0,30).map(e => { if (!['underwriter','tech','review','approved','filed','forecast','offer','listing','refund','allocation','payment'].includes(e.type) || !validDate(e.start) || (e.end && (!validDate(e.end) || e.end < e.start))) throw failure('parse_error','유효하지 않은 일정 구간입니다.'); return {type:e.type,start:e.start,end:e.end || e.start}; });
    } else if (k === 'securitiesFirmCompetitionRates') {
      if (!Array.isArray(v)) throw failure('parse_error','증권사별 정보 구조가 변경되었습니다.');
      row[k] = v.slice(0,40).map(x => Object.fromEntries(Object.entries(x).filter(([key,value]) => /^[a-zA-Z]{1,45}$/.test(key) && ['string','number'].includes(typeof value)).map(([key,value]) => [key, typeof value === 'string' ? value.slice(0,100) : value])));
    } else {
      if (typeof v !== 'string') throw failure('parse_error','유효하지 않은 문자열: '+k);
      if (k === 'sourceUrl') { row[k] = sourceUrl(v); if (!row[k]) throw failure('parse_error','원문 주소가 올바르지 않습니다.'); }
      else if (k.endsWith('Url')) { try { const u = new URL(v); row[k] = u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { row[k] = null; } }
      else row[k] = v.trim().slice(0,k === 'description' ? 1000 : 180);
    }
  }
  if (row.code != null && !/^[0-9A-Z]{6}$/i.test(row.code)) throw failure('parse_error','종목코드 형식이 올바르지 않습니다.');
  if (row.code) row.code = row.code.toUpperCase();
  for (const [a,b] of [['subscriptionStart','subscriptionEnd'],['forecastStart','forecastEnd']]) if (row[a] && row[b] && row[a] > row[b]) throw failure('parse_error','일정 종료일이 시작일보다 빠릅니다.');
  if (row.priceMin != null && row.priceMax != null && row.priceMin > row.priceMax) throw failure('parse_error','희망공모가 범위가 올바르지 않습니다.');
  return row;
}
const emptyState = () => ({schemaVersion:2,updatedAt:null,latestDataAt:null,sourceRecords:{},sources:{},records:[],disclosures:[],quotes:[],news:[],changes:[],runs:[],persistedAt:null});
function createEngine(options = {}) {
  const dataPath = options.dataPath || process.env.IPO_ENGINE_DATA_PATH || '/data/ipo-engine.json';
  const sources = options.sources || require('./ipo-sources').sources, clock = options.clock || Date.now, logger = options.logger || console;
  const transport = createTransport({...options,clock}), sourceById = new Map(sources.map(s => [s.id,s]));
  let data = emptyState(), loaded = false, running = null, timer = null, initial = null, persistenceError = null;
  const nowISO = () => new Date(clock()).toISOString();
  const log = (level,payload) => (logger[level] || logger.log || (() => {})).call(logger,'[ipo-engine] '+json(payload));
  function read() {
    if (loaded) return; loaded = true;
    try {
      let d;
      try { d = JSON.parse(fs.readFileSync(dataPath,'utf8')); }
      catch(e) { if (e.code === 'ENOENT') return; d = JSON.parse(fs.readFileSync(dataPath+'.bak','utf8')); log('warn',{event:'recovered_backup'}); }
      if (d.schemaVersion === 2 && d.sourceRecords && d.sources) data = {...emptyState(),...d};
      else if (d.schemaVersion === 1) { fs.copyFileSync(dataPath,dataPath+'.v1-backup'); log('info',{event:'schema_migrated',priorRecords:d.records?.length || 0}); }
      else throw Error('지원되지 않는 저장 구조입니다.');
    } catch(e) { persistenceError = String(e.message).slice(0,180); log('error',{event:'load_failed',message:persistenceError}); }
  }
  function persist() {
    const temp = dataPath+'.'+process.pid+'.tmp';
    try {
      fs.mkdirSync(path.dirname(dataPath),{recursive:true}); data.persistedAt = nowISO();
      const fd = fs.openSync(temp,'w',0o600); try { fs.writeFileSync(fd,json(data)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
      if (fs.existsSync(dataPath)) fs.copyFileSync(dataPath,dataPath+'.bak');
      fs.renameSync(temp,dataPath); persistenceError = null; return true;
    } catch(e) { persistenceError = String(e.message).slice(0,180); try { fs.unlinkSync(temp); } catch {} log('error',{event:'persistence_failed',message:persistenceError}); return false; }
  }
  function archive(src,rows,evidence,changes) {
    // Factual observations only; do not archive news bodies, discussion posts or private data.
    try {
      const root = path.join(path.dirname(dataPath),'ipo-observations'), folder = path.join(root,nowISO().slice(0,10)); fs.mkdirSync(folder,{recursive:true});
      const payload = {source:src.id,observedAt:nowISO(),evidence,records:rows,changes};
      fs.writeFileSync(path.join(folder,src.id.replace(/[^a-z0-9-]/gi,'_')+'-'+digest(payload).slice(0,20)+'.json'),json(payload),{mode:0o600});
      let total = 0;
      for (const day of fs.readdirSync(root).filter(validDate).sort().reverse()) {
        const full = path.join(root,day); if (!fs.statSync(full).isDirectory()) continue;
        total += fs.readdirSync(full).filter(x => /^[a-z0-9_-]+\.json$/i.test(x)).reduce((n,name) => n+fs.statSync(path.join(full,name)).size,0);
        if (Date.parse(day) < clock()-30*DAY || total > 50*1024*1024) fs.rmSync(full,{recursive:true,force:true});
      }
    } catch(e) { log('warn',{event:'archive_failed',message:String(e.message).slice(0,140)}); }
  }
  function sourceState(src) { const s = data.sources[src.id] || {}, intervalMs = src.intervalMs || HOUR; return {...s,id:src.id,label:src.label || src.id,url:src.url,intervalMs,stale:!s.lastSuccess || clock()-Date.parse(s.lastSuccess) > (src.staleAfterMs || Math.max(intervalMs*3,6*HOUR))}; }
  function project() {
    const all = Object.entries(data.sourceRecords).flatMap(([source,rows]) => Object.values(rows).map(r => ({...r,_source:source}))), byName = new Map(), grouped = new Map();
    for (const r of all) if (r.code) { const name = normalizeName(r.company), codes = byName.get(name) || new Set(); codes.add(r.code); byName.set(name,codes); }
    for (const r of all) { const names = byName.get(normalizeName(r.company)), id = r.code ? 'ipo:'+r.code : names?.size === 1 ? 'ipo:'+[...names][0] : r._canonicalId; const rows = grouped.get(id) || []; rows.push(r); grouped.set(id,rows); }
    const projected = [];
    for (const [id,rows] of grouped) {
      const out = {id,provenance:{},conflicts:[]};
      for (const field of FIELDS) {
        const candidates = rows.filter(r => Object.hasOwn(r,field));
        candidates.sort((a,b) => {
          const sa = sourceById.get(a._source) || {}, sb = sourceById.get(b._source) || {};
          const af = clock()-Date.parse(a._fieldTimes?.[field] || a.observedAt) <= (sa.staleAfterMs || Math.max((sa.intervalMs || HOUR)*3,6*HOUR));
          const bf = clock()-Date.parse(b._fieldTimes?.[field] || b.observedAt) <= (sb.staleAfterMs || Math.max((sb.intervalMs || HOUR)*3,6*HOUR));
          return Number(bf)-Number(af) || Number(b[field] != null)-Number(a[field] != null) || (sb.fieldPriority?.[field] ?? sb.priority ?? 0)-(sa.fieldPriority?.[field] ?? sa.priority ?? 0) || String(b._fieldTimes?.[field] || b.observedAt).localeCompare(a._fieldTimes?.[field] || a.observedAt);
        });
        if (!candidates.length) continue;
        const win = candidates[0]; out[field] = win[field]; out.provenance[field] = {source:win._source,sourceUrl:win._fieldUrls?.[field] || win.sourceUrl,observedAt:win._fieldTimes?.[field] || win.observedAt,contentHash:win._fieldHashes?.[field] || win.contentHash};
        const different = candidates.filter(c => c[field] != null && win[field] != null && json(c[field]) !== json(win[field]));
        if (different.length && !['sourceUrl','description','phase','events','sourceUpdatedAt'].includes(field)) out.conflicts.push({field,selected:win._source,alternatives:different.slice(0,3).map(c => ({source:c._source,value:c[field],observedAt:c._fieldTimes?.[field] || c.observedAt,sourceUrl:c.sourceUrl}))});
      }
      out.firstSeenAt = rows.map(r => r.firstSeenAt).filter(Boolean).sort()[0]; out.observedAt = rows.map(r => r.observedAt).filter(Boolean).sort().at(-1); out.updatedAt = rows.map(r => r.updatedAt).filter(Boolean).sort().at(-1);
      const dated = [...DATE_FIELDS,'offeringPrice','priceMin','priceMax'].filter(k => out[k] != null);
      out.staleFields = dated.filter(k => clock()-Date.parse(out.provenance[k].observedAt) > (sourceById.get(out.provenance[k].source)?.staleAfterMs || 24*HOUR));
      out.stale = dated.length ? out.staleFields.length > 0 : clock()-Date.parse(out.observedAt) > 24*HOUR; out.quality = out.stale ? 'stale' : out.conflicts.length ? 'conflicting' : 'observed'; projected.push(out);
    }
    return projected.sort((a,b) => String(b.observedAt).localeCompare(String(a.observedAt))).slice(0,3000);
  }
  function observe(src,result,evidence) {
    if (!result || !Array.isArray(result.records)) throw failure('parse_error','수집 응답에 검증된 records 배열이 없습니다.');
    const rows = result.records.map(validateRecord), now = nowISO(); if (rows.length > 1000) throw failure('parse_error','한 번의 기업 수 제한을 초과했습니다.');
    const before = new Map(data.records.map(r => [r.id,r])), bucket = clone(data.sourceRecords[src.id] || {});
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], raw = result.records[i], key = row.code ? 'ipo:'+row.code : src.id+':'+digest(normalizeName(row.company)+'|'+String(raw.id || '')).slice(0,20);
      const oldKey = row.code && raw.id ? Object.keys(bucket).find(k => k !== key && bucket[k]._sourceRecordId === raw.id && !bucket[k].code) : null;
      const prev = bucket[key] || (oldKey ? bucket[oldKey] : null);
      validateRecord({...prev,...row});
      if (oldKey) delete bucket[oldKey];
      const evidenceItem = evidence.find(e => e.url === row.sourceUrl) || evidence.at(-1), contentHash = evidenceItem?.contentHash || digest(row);
      const observedAt = raw.observedAt && Number.isFinite(Date.parse(raw.observedAt)) && Date.parse(raw.observedAt) <= clock() ? raw.observedAt : now;
      const changed = !prev || Object.entries(row).some(([k,v]) => json(prev[k]) !== json(v)), fieldTimes = {...prev?._fieldTimes}, fieldHashes = {...prev?._fieldHashes}, fieldUrls = {...prev?._fieldUrls};
      for (const field of Object.keys(row)) { fieldTimes[field] = observedAt; fieldHashes[field] = contentHash; fieldUrls[field] = row.sourceUrl || src.url; }
      bucket[key] = {...prev,...row,sourceUrl:row.sourceUrl || src.url,_canonicalId:key,_sourceRecordId:String(raw.id || prev?._sourceRecordId || key),observedAt,firstSeenAt:prev?.firstSeenAt || now,updatedAt:changed ? now : prev.updatedAt,contentHash,_fieldTimes:fieldTimes,_fieldHashes:fieldHashes,_fieldUrls:fieldUrls};
    }
    data.sourceRecords[src.id] = Object.fromEntries(Object.entries(bucket).sort((a,b) => String(b[1].observedAt).localeCompare(String(a[1].observedAt))).slice(0,3000));
    if (Array.isArray(result.disclosures)) {
      const docs = new Map(data.disclosures.map(d => [d.id,d]));
      for (const doc of result.disclosures.slice(0,500)) { const link = sourceUrl(doc.sourceUrl || doc.url); if (!link || typeof doc.title !== 'string' || !doc.title.trim()) continue; const id = 'disclosure:'+digest(link).slice(0,24), prior = docs.get(id); docs.set(id,{id,company:String(doc.company || '').slice(0,150),code:/^[A-Z0-9]{6}$/i.test(doc.code || '') ? doc.code.toUpperCase() : null,title:doc.title.slice(0,300),source:src.id,sourceUrl:link,publishedAt:Number.isFinite(Date.parse(doc.publishedAt)) ? new Date(doc.publishedAt).toISOString() : null,firstSeenAt:prior?.firstSeenAt || now,observedAt:now}); }
      data.disclosures = [...docs.values()].sort((a,b) => String(b.publishedAt || b.firstSeenAt).localeCompare(String(a.publishedAt || a.firstSeenAt))).slice(0,4000);
    }
    if (Array.isArray(result.quotes)) data.quotes = result.quotes.filter(q => /^[0-9A-Z]{6}$/.test(q.code || '') && typeof q.company === 'string' && (q.price == null || Number.isFinite(q.price))).slice(0,100).map(q => ({code:q.code,company:q.company.slice(0,150),price:q.price,changeRate:q.changeRate,sourceUpdatedAt:q.sourceUpdatedAt,lastTradedAt:q.lastTradedAt,sourceUrl:sourceUrl(q.sourceUrl),observedAt:now,source:src.id}));
    if (Array.isArray(result.news)) data.news = result.news.filter(n => typeof n.title === 'string' && typeof n.url === 'string' && /^https:\/\//.test(n.url)).slice(0,100).map(n => ({id:String(n.id).slice(0,100),title:n.title.slice(0,300),publisher:String(n.publisher || '').slice(0,100),publishedAt:n.publishedAt,url:n.url,sourceUrl:sourceUrl(n.sourceUrl),observedAt:now,source:src.id}));
    data.records = project(); const changes = [];
    for (const row of data.records) { const prior = before.get(row.id), fields = {}; for (const field of FIELDS.filter(k => !['sourceUrl','sourceUpdatedAt','quoteAsOf'].includes(k))) if (json(prior?.[field]) !== json(row[field])) fields[field] = {before:prior?.[field] ?? null,after:row[field] ?? null,source:row.provenance[field]?.source,sourceUrl:row.provenance[field]?.sourceUrl}; if (Object.keys(fields).length) changes.push({id:row.id,company:row.company,at:now,kind:prior ? 'updated' : 'new',fields}); }
    data.changes = [...changes,...data.changes].slice(0,3000); data.updatedAt = now; if (rows.length || result.disclosures?.length) data.latestDataAt = now; archive(src,rows,evidence,changes); return {count:rows.length,disclosureCount:result.disclosures?.length || 0,changed:changes.length};
  }
  function nextSlot(src,time) { const interval = src.intervalMs || HOUR, offset = src.offsetMs ?? 5*60000; return new Date((Math.floor((time-offset)/interval)+1)*interval+offset).toISOString(); }
  async function run(force) {
    read(); let success = 0, attempted = 0;
    for (const src of sources) {
      const prior = data.sources[src.id] || {}; if (!force && prior.nextRunAt && Date.parse(prior.nextRunAt) > clock()) continue;
      attempted++; const started = clock(), attempt = nowISO(), evidence = []; data.sources[src.id] = {...prior,status:'running',lastAttempt:attempt}; persist();
      try {
        const getText = async (url,opts) => { const r = await transport.get(url,opts); evidence.push({url:r.url,checkedAt:r.checkedAt,contentHash:r.contentHash,status:r.status,cached:!!r.cached}); return r.text; };
        const result = await src.collect({getText,now:new Date(started),state:clone(prior.state || {}),records:clone(data.records)}), counts = observe(src,result,evidence), completedAt = nowISO();
        const warnings = (result.warnings || []).map(x => String(x).slice(0,180)).slice(0,20), status = warnings.length ? 'partial' : counts.count || counts.disclosureCount ? 'ok' : 'ok_empty';
        data.sources[src.id] = {status,lastAttempt:attempt,lastSuccess:completedAt,lastDataAt:counts.count || counts.disclosureCount ? completedAt : prior.lastDataAt || null,nextRunAt:nextSlot(src,clock()),consecutiveFailures:0,recordCount:counts.count,disclosureCount:counts.disclosureCount,changedCount:counts.changed,durationMs:clock()-started,warnings,coverage:result.coverage || null,state:result.nextState || prior.state || {},lastHttpStatus:evidence.at(-1)?.status || null};
        success++; log('info',{event:'collected',source:src.id,status,...counts,nextRunAt:data.sources[src.id].nextRunAt});
      } catch(e) {
        const failures = (prior.consecutiveFailures || 0)+1, code = e.code === 'SOURCE_BLOCKED' ? 'blocked' : e.code === 'SOURCE_SCHEMA_CHANGED' ? 'parse_error' : e.code;
        const backoff = Math.max(e.retryAfterMs || 0,Math.min(6*HOUR,(code === 'blocked' ? HOUR : 15*60000)*2**Math.min(failures-1,5))), status = ['blocked','parse_error','network_error','http_error'].includes(code) ? code : 'parse_error';
        data.sources[src.id] = {...prior,status,lastAttempt:attempt,nextRunAt:new Date(clock()+backoff).toISOString(),consecutiveFailures:failures,message:String(e.message).slice(0,180),durationMs:clock()-started,lastHttpStatus:e.httpStatus || evidence.at(-1)?.status || null}; log('warn',{event:'collection_failed',source:src.id,status,message:data.sources[src.id].message,nextRunAt:data.sources[src.id].nextRunAt});
      }
      const s = data.sources[src.id]; data.runs.unshift({source:src.id,at:attempt,status:s.status,recordCount:s.recordCount || 0,changedCount:s.changedCount || 0,durationMs:s.durationMs}); data.runs = data.runs.slice(0,500); persist();
    }
    return {success,attempted,records:data.records.length,persisted:!persistenceError,sources:diagnostics().sources};
  }
  function refresh(force = false) { if (running) return running; running = run(Boolean(force)).finally(() => { running = null; }); return running; }
  function snapshot(limit = 500) {
    read(); const records = project(), states = sources.map(sourceState), healthy = states.filter(s => ['ok','ok_empty'].includes(s.status) && !s.stale).length;
    return {engine:'keyless-ipo-v2',keyRequired:false,timezone:'Asia/Seoul',updatedAt:data.updatedAt,latestDataAt:data.latestDataAt,status:!records.length ? 'empty' : healthy === states.length && !persistenceError ? 'ready' : 'degraded',total:records.length,records:records.slice(0,Math.max(1,Math.min(3000,Number(limit) || 500))),disclosures:data.disclosures.slice(0,100),quotes:data.quotes,news:data.news,changes:data.changes.slice(0,30),sources:Object.fromEntries(states.map(({state,message,...s}) => [s.id,s])),persistence:{ok:!persistenceError,persistedAt:data.persistedAt}};
  }
  function diagnostics() { read(); return {schemaVersion:2,running:!!running,sources:Object.fromEntries(sources.map(src => { const {state,...s} = sourceState(src); return [src.id,s]; })),total:data.records.length,disclosureCount:data.disclosures.length,updatedAt:data.updatedAt,persistedAt:data.persistedAt,persistenceError,conflicts:data.records.filter(r=>r.conflicts?.length).map(r=>({id:r.id,company:r.company,fields:r.conflicts,selected:Object.fromEntries(r.conflicts.map(c=>[c.field,r[c.field]]))})).slice(0,100),changes:data.changes.slice(0,100),runs:data.runs.slice(0,60)}; }
  function health() { const s = snapshot(1); return {status:s.status,records:s.total,updatedAt:s.updatedAt,persisted:s.persistence.ok,sources:Object.fromEntries(Object.entries(s.sources).map(([k,v]) => [k,{status:v.status || 'pending',lastSuccess:v.lastSuccess || null,nextRunAt:v.nextRunAt || null,recordCount:v.recordCount || 0,stale:v.stale}]))}; }
  function find(id) { read(); const needle = String(id || ''); return project().find(r => r.id === needle || r.code === needle.toUpperCase()) || null; }
  function start() { read(); if (timer || process.env.IPO_ENGINE_DISABLED === '1') return; const tick = () => refresh().catch(e => log('error',{event:'scheduler_failed',message:e.message})); initial = setTimeout(tick,1200); initial.unref(); timer = setInterval(tick,60000); timer.unref(); }
  function stop() { clearInterval(timer); clearTimeout(initial); timer = null; initial = null; }
  return {start,stop,refresh,snapshot,find,health,diagnostics};
}
let singleton;
const current = () => singleton || (singleton = createEngine());
module.exports = {createEngine,validDate,validateRecord,start:() => current().start(),stop:() => current().stop(),refresh:force => current().refresh(force),snapshot:limit => current().snapshot(limit),find:id => current().find(id),health:() => current().health(),diagnostics:() => current().diagnostics()};
