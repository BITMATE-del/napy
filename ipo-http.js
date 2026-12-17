'use strict';
const crypto = require('node:crypto');
const USER_AGENT = 'NapyIPOCollector/2.0 (+https://ustock.enterprise.it.kr/)';
const HOSTS = ['ustock.naver.com', 'dart.fss.or.kr', 'kind.krx.co.kr', 'www.38.co.kr'];
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function failure(code, message, extra = {}) { return Object.assign(new Error(message), {code, ...extra}); }

// Most specific matching user-agent group and longest matching path rule win.
function robotsPolicy(text, url, agent = 'napyipocollector') {
  if (/<(?:html|head|body)\b|web firewall|access denied/i.test(text)) throw failure('blocked', '접근 정책 대신 차단 페이지가 반환되었습니다.');
  const groups = []; let group = null, hasRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(), split = line.indexOf(':');
    if (split < 0) continue;
    const key = line.slice(0, split).trim().toLowerCase(), value = line.slice(split + 1).trim();
    if (key === 'user-agent') {
      if (!group || hasRules) { group = {agents: [], rules: [], crawlDelayMs: 0}; groups.push(group); hasRules = false; }
      group.agents.push(value.toLowerCase());
    } else if (group && ['allow', 'disallow', 'crawl-delay'].includes(key)) {
      hasRules = true;
      if (key === 'crawl-delay') { const n = Number(value); if (Number.isFinite(n) && n >= 0) group.crawlDelayMs = n * 1000; }
      else if (value) group.rules.push({allow: key === 'allow', path: value});
    }
  }
  const matching = groups.map(g => ({...g, specificity: Math.max(-1, ...g.agents.map(a => a === '*' ? 0 : agent.includes(a) ? a.length : -1))})).filter(g => g.specificity >= 0);
  const specificity = Math.max(-1, ...matching.map(g => g.specificity));
  const selected = matching.filter(g => g.specificity === specificity), target = new URL(url).pathname + new URL(url).search;
  const rules = selected.flatMap(g => g.rules).filter(r => {
    const anchored = r.path.endsWith('$'), raw = anchored ? r.path.slice(0, -1) : r.path;
    const expression = '^' + raw.split('*').map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (anchored ? '$' : '');
    return new RegExp(expression).test(target);
  }).sort((a, b) => b.path.replace(/[*$]/g, '').length - a.path.replace(/[*$]/g, '').length || Number(b.allow) - Number(a.allow));
  return {allowed: rules.length ? rules[0].allow : true, crawlDelayMs: Math.max(0, ...selected.map(g => g.crawlDelayMs))};
}

function createTransport(options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch, clock = options.clock || Date.now;
  const maxBytes = options.maxBytes || 6 * 1024 * 1024, timeoutMs = options.timeoutMs || 18000;
  const hosts = new Set(options.allowedHosts || HOSTS), gaps = new Map(), lastRequest = new Map(), robots = new Map(), cache = new Map();
  const minGap = options.minGapMs ?? 1100;
  function checked(url) {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !hosts.has(u.hostname) || u.username || u.password || (u.port && u.port !== '443')) throw failure('blocked', '허용되지 않은 수집 주소입니다.');
    return u;
  }
  async function request(url, headers = {}) {
    let u = checked(url);
    for (let redirects = 0; redirects <= 3; redirects++) {
      const wait = (lastRequest.get(u.hostname) || 0) + Math.max(minGap, gaps.get(u.hostname) || 0) - clock();
      if (wait > 0) await delay(wait);
      lastRequest.set(u.hostname, clock());
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const r = await fetchImpl(u.href, {signal: controller.signal, redirect: 'manual', headers: {'User-Agent': USER_AGENT, Accept: 'text/html,application/rss+xml,application/xml,text/xml,text/plain;q=0.9', ...headers}});
        if ([301, 302, 303, 307, 308].includes(r.status)) {
          const next = checked(new URL(r.headers.get('location'), u).href);
          if (next.hostname !== u.hostname) throw failure('blocked', '외부 도메인으로의 이동을 중지했습니다.');
          await r.body?.cancel(); u = next; continue;
        }
        if (r.status === 304) return {status: 304, headers: r.headers, url: u.href};
        if (!r.ok) {
          const retry = r.headers.get('retry-after');
          const retryAfterMs = retry ? (/^\d+$/.test(retry) ? Number(retry) * 1000 : Math.max(0, Date.parse(retry) - clock())) : 0;
          await r.body?.cancel();
          throw failure([401, 403, 429].includes(r.status) ? 'blocked' : 'http_error', 'HTTP ' + r.status, {httpStatus: r.status, retryAfterMs});
        }
        if (Number(r.headers.get('content-length')) > maxBytes) { await r.body?.cancel(); throw failure('parse_error', '응답 크기 제한을 초과했습니다.'); }
        const reader = r.body?.getReader(); let length = 0, chunks = [];
        if (reader) {
          for (;;) { const part = await reader.read(); if (part.done) break; length += part.value.byteLength; if (length > maxBytes) { await reader.cancel(); throw failure('parse_error', '응답 크기 제한을 초과했습니다.'); } chunks.push(Buffer.from(part.value)); }
        } else chunks = [Buffer.from(await r.arrayBuffer())];
        const bytes = Buffer.concat(chunks); if (bytes.length > maxBytes) throw failure('parse_error', '응답 크기 제한을 초과했습니다.');
        const contentType = r.headers.get('content-type') || '', head = bytes.subarray(0, 1500).toString('ascii');
        const encoding = /euc[-_]kr|ks_c_5601|cp949/i.test(contentType + ' ' + head) ? 'euc-kr' : 'utf-8';
        return {status: r.status, headers: r.headers, text: new TextDecoder(encoding).decode(bytes), url: u.href, contentType};
      } catch (e) { if (!e.code || e.code === 'ABORT_ERR') e.code = 'network_error'; throw e; }
      finally { clearTimeout(timer); }
    }
    throw failure('blocked', '이동 횟수 제한을 초과했습니다.');
  }
  async function allowed(url) {
    const u = checked(url); let entry = robots.get(u.origin);
    if (!entry || entry.expiresAt <= clock()) {
      try {
        const r = await request(u.origin + '/robots.txt');
        robotsPolicy(r.text, url);
        entry = {text: r.text, expiresAt: clock() + 6 * 3600000};
      } catch (e) {
        if ([404, 410].includes(e.httpStatus)) entry = {text: '', expiresAt: clock() + 6 * 3600000};
        else { robots.set(u.origin, {error: e, expiresAt: clock() + 15 * 60000}); throw e; }
      }
      robots.set(u.origin, entry);
    }
    if (entry.error) throw entry.error;
    const policy = robotsPolicy(entry.text, url); gaps.set(u.hostname, policy.crawlDelayMs);
    if (!policy.allowed) throw failure('blocked', '원본의 robots 정책에서 수집을 제한합니다.');
  }
  async function get(url, opts = {}) {
    checked(url); await allowed(url);
    const prior = cache.get(url);
    if (prior && opts.maxAgeMs && clock() - prior.checkedMs < opts.maxAgeMs) return {...prior, cached: true};
    const r = await request(url, prior ? {...(prior.etag ? {'If-None-Match': prior.etag} : {}), ...(prior.lastModified ? {'If-Modified-Since': prior.lastModified} : {})} : {});
    if (r.status === 304 && prior) { const next = {...prior, checkedMs: clock(), checkedAt: new Date(clock()).toISOString(), cached: false, status: 304}; cache.set(url, next); return next; }
    if (typeof r.text !== 'string' || /web firewall security policies|access denied|verify you are human|captcha challenge/i.test(r.text.slice(0, 8000))) throw failure('blocked', '원본에서 자동 접근을 제한했습니다.');
    const result = {text: r.text, contentHash: hash(r.text), contentType: r.contentType, status: r.status, url: r.url, checkedMs: clock(), checkedAt: new Date(clock()).toISOString(), etag: r.headers.get('etag'), lastModified: r.headers.get('last-modified')};
    cache.set(url, result); while (cache.size > 150) cache.delete(cache.keys().next().value);
    return result;
  }
  return {get, allowed};
}
module.exports = {createTransport, robotsPolicy, failure, HOSTS};
