'use strict';

// Only public page HTML, the public sitemap and the published DART RSS feed are
// read here. No private endpoint, cookie, account or API credential is used.
const NAVER = 'https://ustock.naver.com';
const INDEX_URL = NAVER + '/service/ipo';
const SITEMAP_URL = NAVER + '/sitemap/ipo-sitemap.xml';
const DART_RSS_URL = 'https://dart.fss.or.kr/api/todayRSS.xml';
const HOUR = 60 * 60 * 1000;
const CODE = /^[0-9A-Z]{6}$/;
const OWN = (o, k) => Object.prototype.hasOwnProperty.call(o || {}, k);

function error(message, code = 'SOURCE_SCHEMA_CHANGED') {
  const e = new Error(message); e.code = code; return e;
}
function text(value, max = 500) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}
function date(value) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(value)) return undefined;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : undefined;
}
function number(value, options = {}) {
  if (value === null || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  if (options.nonnegative !== false && value < 0) return undefined;
  if (options.integer && !Number.isSafeInteger(value)) return undefined;
  if (options.percent && value > 100) return undefined;
  return value;
}
function url(value) {
  try { const u = new URL(value); return u.protocol === 'https:' ? u.href : null; } catch { return null; }
}
function copy(out, to, object, from, transform = x => x) {
  if (!OWN(object, from)) return;
  const value = transform(object[from]);
  if (value === undefined) throw error('공개 원본 필드 형식이 변경되었습니다: ' + from);
  out[to] = value;
}
function phase(state) {
  const states = {
    UNDERWRITER_SELECTED: 'underwriter', UNDERWRITER_SELECTION: 'underwriter', ORGANIZER_SELECTED: 'underwriter', IPO_ORGANIZER_SELECTION: 'underwriter',
    TECH_EVALUATION_PASSED: 'tech', TECHNOLOGY_EVALUATION_PASSED: 'tech', TECHNICAL_EVALUATION_PASSED: 'tech', TECHNOLOGY_EVALUATIONS_PASS: 'tech',
    EXAMINATION_REQUESTED: 'review', EXAMINATION_APPROVED: 'approved', EXAMINATION_ACCEPTED: 'approved',
    REGISTRATION_STATEMENT_SUBMITTED: 'filed', REGISTRATION_STATEMENT: 'filed', SUBMIT_REPORT: 'filed',
    DEMAND_FORECAST: 'forecast', DEMAND_FORECASTING: 'forecast',
    TO_BE_OFFER_SUBSCRIPTION: 'offer', OFFER_SUBSCRIPTION: 'offer',
    TO_BE_LISTED: 'listing', LISTED: 'listed', WITHDRAWN: 'withdrawn', CANCELLED: 'withdrawn', ALLOTMENT_DATE: 'allocation', REFUND_DATE: 'refund'
  };
  return states[state];
}

// Decode JSON string literals, never execute scripts. Next's Flight chunks may
// split a JSON record in the middle, so concatenate decoded strings first.
function flightObjects(html) {
  if (typeof html !== 'string' || html.length > 4_000_000) throw error('공개 페이지 응답 크기 또는 형식이 올바르지 않습니다.');
  if (/Web firewall security policies|access denied|captcha verification/i.test(html)) {
    throw error('공개 원본이 자동 접근을 제한했습니다.', 'SOURCE_BLOCKED');
  }
  const chunks = [];
  const re = /self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g;
  for (const m of html.matchAll(re)) {
    try { const chunk = JSON.parse(m[1]); if (typeof chunk === 'string') chunks.push(chunk); } catch { /* malformed chunk: schema validation below */ }
  }
  const objects = [];
  for (const line of chunks.join('').split('\n')) {
    const m = line.match(/^[0-9a-f]+:([\[{].*)$/i);
    if (!m) continue;
    try { objects.push(JSON.parse(m[1])); } catch { /* non-data Flight record */ }
  }
  // Support an ordinary Next JSON hydration script if the public site migrates.
  for (const m of html.matchAll(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { objects.push(JSON.parse(m[1])); } catch { /* invalid data is not executed */ }
  }
  return objects;
}
function findObject(objects, predicate) {
  const queue = [...objects]; let count = 0;
  while (queue.length && ++count < 100_000) {
    const value = queue.pop();
    if (!value || typeof value !== 'object') continue;
    if (!Array.isArray(value) && predicate(value)) return value;
    queue.push(...Object.values(value).filter(v => v && typeof v === 'object'));
  }
  return null;
}
function recordBase(code, company, sourceUrl) {
  code = text(code, 32).toUpperCase(); company = text(company, 120);
  if (!CODE.test(code) || !company) return null;
  return { id: 'naver:' + code, code, company, sourceUrl };
}
function validDates(record) {
  for (const [a, b] of [['subscriptionStart', 'subscriptionEnd'], ['forecastStart', 'forecastEnd']]) {
    if (record[a] && record[b] && record[b] < record[a]) throw error('공개 원본 일정의 종료일이 시작일보다 빠릅니다.');
  }
  return record;
}

function parseNaverIndex(html) {
  const props = findObject(flightObjects(html), o => OWN(o, 'upcomingStocks') && OWN(o, 'readyToIpoStocks'));
  if (!props || !Array.isArray(props.upcomingStocks?.beingIPOList) || !Array.isArray(props.upcomingStocks?.toBeIPOList)) {
    throw error('네이버 IPO 목록의 공개 데이터 구조가 변경되었습니다.');
  }
  const records = new Map(); const detailCodes = [];
  const put = record => {
    if (!record) return;
    records.set(record.code, { ...(records.get(record.code) || {}), ...record });
  };
  for (const row of [...props.upcomingStocks.beingIPOList, ...props.upcomingStocks.toBeIPOList]) {
    const record = recordBase(row.stockCode, row.stockName, INDEX_URL);
    if (!record) continue;
    copy(record, 'subscriptionStart', row, 'offeringStartAt', date);
    copy(record, 'offeringPrice', row, 'finalOfferPrice', number);
    copy(record, 'priceMin', row, 'minExpectedOfferPrice', number);
    copy(record, 'priceMax', row, 'maxExpectedOfferPrice', number);
    copy(record, 'institutionalCompetition', row, 'instCompetitiveness', v => v === null ? null : number(v) === undefined ? undefined : String(v) + ' : 1');
    copy(record, 'ipoState', row, 'ipoDetailState', v => text(v, 64));
    record.phase = phase(row.ipoDetailState) || 'offer';
    detailCodes.push(record.code); put(record);
  }
  const ready = props.readyToIpoStocks?.readyToIpoStocks;
  if (!Array.isArray(ready)) throw error('네이버 상장 준비 기업 목록 형식이 변경되었습니다.');
  for (const row of ready) {
    const record = recordBase(row.stockCode, row.stockName, INDEX_URL);
    if (!record) continue;
    record.ipoState = text(row.ipoState, 64);
    const state = phase(row.ipoState), day = date(row.ipoDate);
    if (state) record.phase = state;
    if (state && day) record.events = [{ type: state, start: day, end: day }];
    if (state === 'review' && day) record.reviewDate = day;
    if (state === 'approved' && day) record.approvedDate = day;
    if (state === 'filed' && day) record.filingDate = day;
    put(record);
  }
  if (Array.isArray(props.newlyListedStocks)) for (const row of props.newlyListedStocks) {
    const record = recordBase(row.code, row.name, INDEX_URL);
    if (!record) continue;
    record.phase = 'listed';
    copy(record, 'listingDate', row, 'listingAt', date);
    copy(record, 'offeringPrice', row, 'finalOfferPrice', number);
    put(record);
  }
  const quoteRows = props.popularStocks?.ipoPopularStocks || [];
  const quotes = quoteRows.filter(row => CODE.test(row.stockCode || '')).map(row => ({
    code: row.stockCode, company: text(row.stockName, 120), price: number(row.currentPrice),
    changeRate: number(row.changeRate, { nonnegative: false }),
    sourceUpdatedAt: props.popularStocks.updatedAt || null,
    lastTradedAt: row.lastTradedAt || null, sourceUrl: INDEX_URL
  }));
  const news = (Array.isArray(props.ipoNews) ? props.ipoNews : []).map(row => ({
    id: 'naver-news:' + String(row.id), title: text(row.title, 300),
    publisher: text(row.mediaIssuerName, 100), publishedAt: row.publishedAt || null,
    url: url(row.landingUrl), sourceUrl: INDEX_URL
  })).filter(row => row.title && row.url);
  return { records: [...records.values()], detailCodes, quotes, news, coverage: { upcoming: props.upcomingStocks.toBeIPOList.length, ongoing: props.upcomingStocks.beingIPOList.length, ready: ready.length, recentlyListed: props.newlyListedStocks?.length || 0 } };
}

function parseNaverDetail(html, requestedCode) {
  const props = findObject(flightObjects(html), o => o.ipoDetail && typeof o.ipoDetail === 'object');
  const detail = props?.ipoDetail;
  if (!detail || !detail.subscriptionAndListedInformation || !detail.demandForecastResponse || !detail.ipoInformation) {
    throw error('네이버 IPO 상세 정보 구조가 변경되었거나 상세 정보가 없습니다.');
  }
  const record = recordBase(detail.stockCode, detail.name, NAVER + '/service/ipo/' + requestedCode);
  if (!record || record.code !== requestedCode) throw error('요청한 종목과 공개 원본 종목코드가 일치하지 않습니다.');
  record.ipoState = text(detail.ipoDetailState, 64);
  if (phase(detail.ipoDetailState)) record.phase = phase(detail.ipoDetailState);
  const sub = detail.subscriptionAndListedInformation, demand = detail.demandForecastResponse, info = detail.ipoInformation;
  copy(record, 'subscriptionStart', sub, 'offerSubscriptionStartDate', date);
  copy(record, 'subscriptionEnd', sub, 'offerSubscriptionEndDate', date);
  copy(record, 'listingDate', sub, 'listingDate', date);
  copy(record, 'competitionUpdatedAt', sub, 'baseTime', v => v === null ? null : text(v, 40));
  copy(record, 'forecastStart', demand, 'demandForecastStartDate', date);
  copy(record, 'forecastEnd', demand, 'demandForecastEndDate', date);
  copy(record, 'offeringPrice', demand, 'finalOfferPrice', number);
  copy(record, 'institutionalCompetition', demand, 'instCompetitiveness', v => v === null ? null : number(v) === undefined ? undefined : String(v) + ' : 1');
  copy(record, 'lockupPromisePercent', demand, 'lockUpPromiseRatio', v => number(v, { percent: true }));
  copy(record, 'commitmentPercent', demand, 'lockUpPromiseRatio', v => number(v, { percent: true }));
  copy(record, 'marketCap', demand, 'offerPriceBasedMarketCap', number);
  copy(record, 'priceMin', info, 'minExpectedOfferPrice', number);
  copy(record, 'priceMax', info, 'maxExpectedOfferPrice', number);
  copy(record, 'offeredShares', info, 'numberOfIpoShares', v => number(v, { integer: true }));
  copy(record, 'listedShares', info, 'numberOfListedStockShare', v => number(v, { integer: true }));
  copy(record, 'lockupPercent', info, 'lockupRatio', v => number(v, { percent: true }));
  copy(record, 'floatPercent', info, 'floatShareRatio', v => number(v, { percent: true }));
  copy(record, 'expectedMarketCap', info, 'expectedOfferPriceBasedMarketCap', number);
  copy(record, 'revenue', info, 'totalSales', v => number(v, { nonnegative: false }));
  copy(record, 'netIncome', info, 'netProfit', v => number(v, { nonnegative: false }));
  copy(record, 'filingUrl', info, 'registrationStatementUrl', url);
  copy(record, 'irUrl', info, 'irBookUrl', url);
  if (Array.isArray(info.securitiesFirmNames)) record.underwriters = info.securitiesFirmNames.map(v => text(v, 100)).filter(Boolean);
  if (Array.isArray(sub.securitiesFirmCompetitionRates)) record.securitiesFirmCompetitionRates = sub.securitiesFirmCompetitionRates.map(row => ({
    name: text(row.securitiesFirmName, 100), allocatedShares: number(row.numberOfDistributedShares, { integer: true }),
    equalAllocationPerPerson: number(row.equalityDistributionNumberPerPerson), proportionalCompetition: number(row.proportionalDistributionRatio)
  })).filter(row => row.name);
  if (typeof detail.description === 'string') {
    record.description = text(detail.description, 1000);
    record.intro = record.description;
  }
  return validDates(record);
}

function decodeXml(value) {
  return String(value || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([\da-f]+);/gi, (_, n) => { const c = parseInt(n, 16); return c <= 0x10ffff ? String.fromCodePoint(c) : ''; })
    .replace(/&#(\d+);/g, (_, n) => { const c = Number(n); return c <= 0x10ffff ? String.fromCodePoint(c) : ''; })
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
}
function xmlTag(body, name) {
  const m = body.match(new RegExp('<' + name + '\\b[^>]*>([\\s\\S]*?)<\\/' + name + '>', 'i'));
  return m ? decodeXml(m[1]) : '';
}
function parseNaverSitemap(xml) {
  if (!/<urlset\b/i.test(xml)) throw error('네이버 공개 IPO 사이트맵 형식이 변경되었습니다.');
  const codes = [];
  for (const m of xml.matchAll(/<loc\b[^>]*>([\s\S]*?)<\/loc>/gi)) {
    try {
      const u = new URL(decodeXml(m[1]));
      const match = u.pathname.match(/^\/service\/ipo\/([0-9A-Z]{6})$/);
      if (u.origin === NAVER && match) codes.push(match[1]);
    } catch { /* untrusted sitemap location */ }
  }
  return [...new Set(codes)];
}

function parseDartRss(xml) {
  if (typeof xml !== 'string' || !/<rss\b/i.test(xml) || !/<channel\b/i.test(xml) || !/<\/rss\s*>/i.test(xml)) {
    throw error('DART RSS 형식이 변경되었거나 차단 응답입니다.');
  }
  const disclosures = []; let feedItems = 0;
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    feedItems++;
    const title = xmlTag(m[1], 'title');
    // Corporate debt registrations are not IPO schedules. Preserve only equity
    // disclosure metadata; a matching title is still not proof of an IPO.
    if (!/(?:증권신고서|투자설명서|발행실적보고서).*지분증권|상장|공모|증권발행실적보고서/i.test(title)) continue;
    const link = xmlTag(m[1], 'link'); let u;
    try { u = new URL(link); } catch { continue; }
    if (!['http:', 'https:'].includes(u.protocol) || u.hostname !== 'dart.fss.or.kr') continue;
    const receiptNo = u.searchParams.get('rcpNo');
    if (!/^\d{14}$/.test(receiptNo || '')) continue;
    u.protocol = 'https:';
    const parts = title.split(/\s+-\s+/);
    const company = parts.length > 1 ? text(parts.shift().replace(/^\([^)]*\)/, ''), 120) : '';
    const report = text(parts.length ? parts.join(' - ') : title, 500);
    const pubDate = xmlTag(m[1], 'pubDate'), parsed = Date.parse(pubDate);
    disclosures.push({ id: 'dart:' + receiptNo, receiptNo, company, report, title: text(title, 600),
      publishedAt: Number.isFinite(parsed) ? new Date(parsed).toISOString() : null,
      filingDate: date(receiptNo.slice(0, 4) + '-' + receiptNo.slice(4, 6) + '-' + receiptNo.slice(6, 8)) || null,
      sourceUrl: u.href, reportUrl: u.href, category: 'equity-disclosure', isCorrection: /정정/.test(report) });
  }
  return { records: [], disclosures, coverage: { feedItems, matchingDisclosures: disclosures.length, emptyFeed: feedItems === 0 } };
}

async function collectNaver({ getText, now = new Date(), state = {} }) {
  const nowMs = new Date(now).getTime();
  if (!Number.isFinite(nowMs)) throw error('수집 기준 시간이 올바르지 않습니다.');
  const index = parseNaverIndex(await getText(INDEX_URL));
  const warnings = [];
  let sitemapCodes = Array.isArray(state.sitemapCodes) ? state.sitemapCodes.filter(c => CODE.test(c)) : [];
  let sitemapCheckedAt = state.sitemapCheckedAt || null;
  if (!sitemapCheckedAt || nowMs - Date.parse(sitemapCheckedAt) >= 6 * HOUR) {
    try { sitemapCodes = parseNaverSitemap(await getText(SITEMAP_URL)); sitemapCheckedAt = new Date(nowMs).toISOString(); }
    catch (e) {
      if (e.httpStatus === 429 || e.retryAfterMs || e.code === 'blocked' || e.code === 'SOURCE_BLOCKED') throw e;
      warnings.push('공개 IPO 사이트맵: ' + text(e.message, 160));
    }
  }
  // The public IPO sitemap contains current subscriptions/recent listings. These
  // get hourly detail checks; older/preliminary companies rotate every six hours.
  const urgent = new Set([...index.detailCodes, ...sitemapCodes]);
  const candidates = [...new Set([...urgent, ...index.records.map(r => r.code)])];
  const checked = state.detailCheckedAt && typeof state.detailCheckedAt === 'object' ? { ...state.detailCheckedAt } : {};
  const attempted = state.detailAttemptedAt && typeof state.detailAttemptedAt === 'object' ? { ...state.detailAttemptedAt } : {};
  const due = candidates.filter(code => !attempted[code] || nowMs - Date.parse(attempted[code]) >= (urgent.has(code) ? HOUR : 6 * HOUR) - 5 * 60 * 1000);
  due.sort((a, b) => Number(urgent.has(b)) - Number(urgent.has(a)) || (Date.parse(attempted[a]) || 0) - (Date.parse(attempted[b]) || 0));
  const records = new Map(index.records.map(row => [row.code, row]));
  let detailsFetched = 0, detailFailures = 0;
  for (const code of due.slice(0, 30)) {
    attempted[code] = new Date(nowMs).toISOString();
    try {
      const record = parseNaverDetail(await getText(NAVER + '/service/ipo/' + code), code);
      records.set(code, { ...(records.get(code) || {}), ...record });
      checked[code] = new Date(nowMs).toISOString(); detailsFetched++;
    } catch (e) {
      if (e.httpStatus === 429 || e.retryAfterMs || e.code === 'blocked' || e.code === 'SOURCE_BLOCKED') throw e;
      // Retry on the next hourly run; retain prior good values in the engine.
      detailFailures++; warnings.push(code + ': ' + text(e.message, 160));
    }
  }
  const keep = new Set(candidates);
  const detailCheckedAt = Object.fromEntries(Object.entries(checked).filter(([code]) => keep.has(code)).slice(-1000));
  const detailAttemptedAt = Object.fromEntries(Object.entries(attempted).filter(([code]) => keep.has(code)).slice(-1000));
  return { records: [...records.values()], quotes: index.quotes, news: index.news, warnings,
    coverage: { ...index.coverage, indexRecords: index.records.length, sitemapCandidates: sitemapCodes.length, detailCandidates: candidates.length, detailsFetched, detailFailures, detailsRemaining: Math.max(0, due.length - 30) },
    nextState: { sitemapCodes, sitemapCheckedAt, detailCheckedAt, detailAttemptedAt } };
}

const sources = [
  { id: 'naver-public', label: 'Npay 비상장 공개 정보', url: INDEX_URL, intervalMs: HOUR, priority: 70, collect: collectNaver },
  require('./ipo-38').source,
  { id: 'dart-rss', label: 'DART 공개 공시 RSS', url: DART_RSS_URL, intervalMs: 15 * 60 * 1000, priority: 100,
    collect: async ({ getText }) => parseDartRss(await getText(DART_RSS_URL)) }
];

module.exports = { sources, parseNaverIndex, parseNaverDetail, parseNaverSitemap, parseDartRss, collectNaver, flightObjects, date };
