'use strict';
// Persistent, bounded, source-policy-aware enrichment scheduler for the entire
// public stock catalog. This does not affect account balances or transaction data.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const facts=require('./stock-finance-source');
const MINUTE=60000,HOUR=60*MINUTE,DAY=24*HOUR;
const FILE=process.env.STOCK_ENRICH_PATH||'/data/stock-enrich-state.json';
const normalize=v=>String(v||'').trim().toUpperCase();
const valid=c=>/^[0-9A-Z]{6}$/.test(c);
const limit=(x,min,max,fallback)=>{const n=Number(x);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback};
const defaultOptions={
 batchSize:limit(process.env.STOCK_ENRICH_BATCH_SIZE,1,12,5),
 intervalMs:limit(process.env.STOCK_ENRICH_INTERVAL_MINUTES,10,180,15)*MINUTE,
 successTtl:48*HOUR,emptyTtl:72*HOUR,errorTtl:6*HOUR,
 maxErrorsPerRun:2,maxRecords:10000
};
function makeEngine({catalog,finance=facts,market=null,filename=FILE,now=Date.now,options={}}={}){
 if(!catalog||typeof catalog.all!=='function')throw Error('Stock catalog required');
 const opts={...defaultOptions,...options};
 let state={version:1,entries:{},runs:[],changes:[],lastRunAt:null,nextRunAt:null,lastError:null,pausedUntil:null},
 loaded=false,timer=null,initial=null,running=null,saveError=null;
 const iso=()=>new Date(now()).toISOString();
 function load(){if(loaded)return;loaded=true;try{
  const d=JSON.parse(fs.readFileSync(filename,'utf8'));if(d.version===1&&d.entries&&typeof d.entries==='object')state={...state,...d}
 }catch(e){if(e.code!=='ENOENT'){saveError=e.message;console.error('[stock-enrich] load',e.message)}}}
 function persist(){try{fs.mkdirSync(path.dirname(filename),{recursive:true});const tmp=filename+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(state),{mode:0o600});fs.renameSync(tmp,filename);saveError=null;return true}catch(e){saveError=e.message;console.error('[stock-enrich] save',e.message);return false}}
 const coverage=(x,m=null)=>{const d=x?.data||{},stock=m?.data||{};return {annual:d.annual?.length||0,balance:d.balance?.length||0,news:d.news?.length||0,company:Object.keys(d.companyFacts||{}).length,marketDays:stock.daily?.length||0,marketTrades:stock.trades?.length||0}};
 const quality=c=>Object.values(c).reduce((a,b)=>a+b,0);
 function flattened(row,marketRow=null){const value=row?.data||{},out={};for(const field of ['annual','balance'])for(const y of value[field]||[]){const year=Number(y.year);if(!Number.isInteger(year))continue;for(const [k,v] of Object.entries(y)){if(k==='year'||typeof v!=='number'||!Number.isFinite(v))continue;out[field+'.'+year+'.'+k]=v}}for(const [k,v] of Object.entries(value.companyFacts||{}))if(typeof v==='string')out['company.'+k]=v;for(const point of marketRow?.data?.daily||[]){if(!point.date)continue;for(const key of ['referencePrice','volume','changeRate','changeAmount'])if(typeof point[key]==='number')out['market.'+point.date+'.'+key]=point[key]}return out}
 function candidates(){
  load();const items=catalog.all({includeIpoOnly:true}).filter(x=>valid(normalize(x.code))&&x.name);
  // A catalog record is unique by code, even if several sources found it.
  const unique=new Map(items.map(x=>[normalize(x.code),{code:normalize(x.code),name:String(x.name)}]));
  const list=[];
  for(const x of unique.values()){
   const record=state.entries[x.code]||{},fact=finance.peek(x.code);
   const checkTime=Number(record.lastAttemptMs||fact?.checkedAt||0);
   const cov=coverage(fact,market?.peek(x.code)),hasData=quality(cov)>0;
   const ttl=record.status==='blocked'?7*DAY:record.status==='source_unavailable'?opts.errorTtl:hasData?opts.successTtl:opts.emptyTtl;
   if(checkTime&&now()-checkTime<ttl)continue;
   list.push({...x,score:(hasData?1:0),last:checkTime,failures:record.failures||0});
  }
  const priority=['458860','389930','408480','341650','350920','419350'];
  list.sort((a,b)=>{const pa=priority.indexOf(a.code),pb=priority.indexOf(b.code);if(pa>=0||pb>=0)return (pa<0?999:pa)-(pb<0?999:pb);return a.score-b.score||a.last-b.last||a.failures-b.failures||a.code.localeCompare(b.code)});
  return {catalogCount:unique.size,items:list};
 }
 function status(){
  load();const all=catalog.all({includeIpoOnly:true}).filter(x=>valid(normalize(x.code))),codes=new Set(all.map(x=>normalize(x.code)));
  const per={complete:0,partial:0,empty:0,error:0,pending:0},last=[];
  for(const code of codes){
   const entry=state.entries[code],item=finance.peek(code);
   const cov=coverage(item,market?.peek(code)),score=quality(cov);
   if(!entry&&!item)per.pending++;
   else if(cov.annual>=2&&cov.balance>=2&&cov.company>0&&cov.news>0&&(!market||cov.marketDays>=2))per.complete++;
   else if(score>0)per.partial++;
   else if(entry?.status==='source_unavailable'||entry?.status==='blocked')per.error++;
   else per.empty++;
  }
  const missingSamples=[...codes].filter(c=>!finance.peek(c)?.data?.annual?.length&&!finance.peek(c)?.data?.balance?.length).slice(0,25).map(code=>({code,status:state.entries[code]?.status||'pending',reason:state.entries[code]?.reason||null}));
  return {total:codes.size,coverage:per,missingSamples,financialCache:typeof finance.summary==='function'?finance.summary():null,
   lastRunAt:state.lastRunAt,nextRunAt:state.nextRunAt,pausedUntil:state.pausedUntil,
   latestRuns:state.runs.slice(0,10),latestChanges:state.changes.slice(0,30),
   lastError:state.lastError,marketCoverage:market?.status?.()||null,persisted:!saveError,saveError,batchSize:opts.batchSize,intervalMinutes:opts.intervalMs/MINUTE};
 }
 async function execute(){
  load();
  if(state.pausedUntil&&Date.parse(state.pausedUntil)>now())return {status:'paused',pausedUntil:state.pausedUntil};
  const scan=candidates(),batch=scan.items.slice(0,opts.batchSize),started=iso(),changes=[];
  let processed=0,success=0,failed=0,blocked=0,withAnnual=0,withBalance=0,withNews=0,withCompany=0,withMarketDays=0,withMarketTrades=0;
  for(const item of batch){
   const code=item.code,prior=state.entries[code]||{},before=finance.peek(code),oldMarket=market?.peek(code);
   const priorCov=coverage(before),priorState=prior.lastSummary||null;
   const beforeFields=prior.fieldValues||flattened(before,oldMarket);
   let value;
   try{value=await finance.get(code,item.name)}catch(e){value={status:'source_unavailable',reason:String(e.message).slice(0,150),available:false}}
   let marketResult=null;if(market){try{marketResult=await market.get(code,item.name)}catch(e){marketResult={available:false,status:'source_unavailable',reason:String(e.message).slice(0,150)}}}
   const nowMs=now(),cov=coverage(value,marketResult),summary={...cov,status:value.status||'unknown',marketStatus:marketResult?.status||null};
   if(cov.annual)withAnnual++;if(cov.balance)withBalance++;if(cov.news)withNews++;if(cov.company)withCompany++;if(cov.marketDays)withMarketDays++;if(cov.marketTrades)withMarketTrades++;
   const current=state.entries[code]||prior;
   const fieldValues=flattened(value,marketResult),valueChanges=[];
   for(const [key,after] of Object.entries(fieldValues)){if(Object.hasOwn(beforeFields,key)&&beforeFields[key]!==after)valueChanges.push({field:key,before:beforeFields[key],after})}
   const changed=valueChanges.length>0||(priorState&&JSON.stringify(priorState)!==JSON.stringify(summary));
   if(changed)changes.push({at:iso(),code,company:item.name,fields:valueChanges.slice(0,60),beforeCoverage:priorState,afterCoverage:summary});
   const message=[value.reason,marketResult?.reason].filter(Boolean).join(' | ').slice(0,180);
   const sourceBlocked=/\b(?:401|403|429)\b|robots|접근 제한|blocked|rate limit/i.test(message);
   const failure=value.status==='source_unavailable'||value.status==='invalid_code'||marketResult?.status==='source_unavailable';
   state.entries[code]={...current,name:item.name,lastAttemptMs:nowMs,lastAttemptAt:iso(),lastSummary:summary,fieldValues,status:sourceBlocked?'blocked':value.status,
    failures:failure?(prior.failures||0)+1:0,reason:message,lastChangedAt:changed?iso():prior.lastChangedAt||null};
   processed++;if(failure){failed++;if(sourceBlocked){blocked++;state.pausedUntil=new Date(now()+24*HOUR).toISOString();break}}else success++;
   // A bounded batch deliberately stops before repeated source failures,
   // rather than hammering a provider that may be refusing automated access.
   if(failed>=opts.maxErrorsPerRun)break;
  }
  state.changes.unshift(...changes);state.changes=state.changes.slice(0,2000);
  const outcome={at:started,processed,success,failed,blocked,changed:changes.length,withAnnual,withBalance,withNews,withCompany,withMarketDays,withMarketTrades,catalogCount:scan.catalogCount,pendingBefore:scan.items.length};
  state.runs.unshift(outcome);state.runs=state.runs.slice(0,400);
  state.lastRunAt=iso();state.lastError=failed?state.entries[batch[Math.max(0,processed-1)]?.code]?.reason||null:null;
  state.nextRunAt=new Date(Math.max(now()+opts.intervalMs,Date.parse(state.pausedUntil||0)||0)).toISOString();
  persist();console.info('[stock-enrich] '+JSON.stringify({event:'batch_completed',...outcome,nextRunAt:state.nextRunAt}));return outcome;
 }
 function run(){if(running)return running;running=execute().finally(()=>{running=null});return running}
 function start(){
  load();if(timer||process.env.STOCK_ENRICH_DISABLED==='1')return;
  initial=setTimeout(()=>run().catch(e=>{console.error('[stock-enrich] initial',e.message)}),12000);
  initial.unref();timer=setInterval(()=>run().catch(e=>console.error('[stock-enrich] periodic',e.message)),opts.intervalMs);timer.unref();
 }
 function stop(){if(timer)clearInterval(timer);if(initial)clearTimeout(initial);timer=null;initial=null}
 return {start,stop,run,status,candidates};
}
let shared=null;
function getEngine(options){if(!shared){if(!options?.catalog)throw Error('Catalog must be initialized before using stock enrichment');shared=makeEngine(options)}return shared}
module.exports={makeEngine,getEngine};
