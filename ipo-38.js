'use strict';
// Public HTML tables, with their explicit Korean column/row headings. This
// secondary source fills schedule fields; it is not a brokerage quote feed.
const ORIGIN = 'https://www.38.co.kr';
const INDEX_URL = ORIGIN + '/html/fund/';
const HOUR = 3600000;
const CODE = /^[0-9A-Z]{6}$/;
function failure(message) { const e = new Error(message); e.code = 'SOURCE_SCHEMA_CHANGED'; return e; }
function clean(html) {
  return String(html || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
function namedTable(html, summary) {
  const tokens = /<\/?table\b[^>]*>/gi;
  let start = -1, depth = 0, m;
  while ((m = tokens.exec(html))) {
    const closing = /^<\//.test(m[0]);
    if (start < 0) {
      const label = m[0].match(/\bsummary\s*=\s*["']([^"']+)["']/i);
      if (!closing && label?.[1] === summary) { start = m.index; depth = 1; }
    } else if (closing ? --depth === 0 : (++depth, false)) return html.slice(start, tokens.lastIndex);
  }
  throw failure('38 공개 표를 확인할 수 없습니다: ' + summary);
}
function cells(html) {
  // Leaf cells only: ignore layout cells containing a nested table, but retain
  // the child table's real labels and values.
  return [...html.matchAll(/<t[dh]\b[^>]*>((?:(?!<t[dh]\b)[\s\S])*?)<\/t[dh]\s*>/gi)].map(m => clean(m[1]));
}
function valueAfter(list, label) {
  const i = list.findIndex(value => value === label);
  return i >= 0 && i + 1 < list.length ? list[i + 1] : undefined;
}
function iso(y, m, d) {
  const text = String(y).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const date = new Date(text + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== text) throw failure('38 원본의 날짜 형식이 올바르지 않습니다.');
  return text;
}
function dateRange(value) {
  if (value === undefined) return undefined;
  const text = clean(value);
  if (!text || /^[-–—]+$|미정|미확정|추후/.test(text)) return { start: null, end: null };
  const first = text.match(/(20\d{2})[.\/-](\d{1,2})[.\/-](\d{1,2})/);
  if (!first) throw failure('38 원본 일정에 유효한 날짜가 없습니다.');
  const start = iso(+first[1], +first[2], +first[3]);
  let end = start;
  const rest = text.slice(first.index + first[0].length);
  const next = rest.match(/^[\s~～–-]+(?:(20\d{2})[.\/-])?(\d{1,2})[.\/-](\d{1,2})/);
  if (next) {
    let year = next[1] ? +next[1] : +first[1];
    if (!next[1] && +next[2] < +first[2]) year++;
    end = iso(year, +next[2], +next[3]);
    if (end < start || Date.parse(end) - Date.parse(start) > 120 * 86400000) throw failure('38 원본 일정의 기간을 확인할 수 없습니다.');
  }
  return { start, end };
}
function amount(value) {
  if (value === undefined) return undefined;
  const text = clean(value).replace(/(?:원|주|%)\s*$/, '').trim();
  if (!text || /^[-–—]+$|미정|미확정/.test(text)) return null;
  if (!/^[\d,]+(?:\.\d+)?$/.test(text)) throw failure('38 원본 금액 또는 수량 형식이 변경되었습니다.');
  const number = Number(text.replace(/,/g, ''));
  if (!Number.isFinite(number) || number < 0 || number > Number.MAX_SAFE_INTEGER) throw failure('38 원본 수치를 확인할 수 없습니다.');
  return number;
}
function prices(value) {
  const text = clean(value).replace(/원\s*$/, '').trim();
  if (!text || text === '-') return { min: null, max: null };
  const values = text.split(/\s*[~～]\s*/);
  if (values.length > 2) throw failure('38 희망 공모가 범위 형식이 변경되었습니다.');
  const min = amount(values[0]), max = amount(values[1] || values[0]);
  if (min != null && max != null && min > max) throw failure('38 희망 공모가 범위를 확인할 수 없습니다.');
  return { min, max };
}
function competition(value) {
  if (value === undefined) return undefined;
  // A retail cell may show the overall ratio followed by a clearly labelled
  // proportional ratio. The primary overall ratio remains a separate field.
  const text = clean(value).replace(/\s*\(비례\s*[\d,.\s]+:\s*1\)\s*$/, '');
  if (!text || text === '-') return null;
  const match = text.match(/^([\d,.]+)(?:\s*:\s*1)?$/);
  if (!match) throw failure('38 경쟁률 형식이 변경되었습니다.');
  return String(amount(match[1])) + ' : 1';
}
function detailLink(html) {
  for (const match of html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)) {
    try {
      const u = new URL(match[1].replace(/&amp;/g, '&'), INDEX_URL);
      if (u.hostname !== 'www.38.co.kr' || !/^\/html\/fund\/(?:index\.htm)?$/.test(u.pathname)) continue;
      const no = u.searchParams.get('no');
      if (u.searchParams.get('o') !== 'v' || !/^\d{1,7}$/.test(no || '')) continue;
      return { no, url: ORIGIN + '/html/fund/?o=v&no=' + no };
    } catch { /* external or malformed links are ignored */ }
  }
  return null;
}
function parseIndex(html) {
  const table = namedTable(html, '공모주 청약일정');
  const header = [...table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(m => clean(m[1]));
  const expected = ['종목명', '공모주일정', '확정공모가', '희망공모가', '청약경쟁률', '주간사'];
  if (!expected.every((label, i) => label === header[i])) throw failure('38 청약 일정의 열 구성이 변경되었습니다.');
  const records = [], details = [];
  for (const match of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const row = cells(match[1]);
    if (row.length !== 7 || !row[0] || row[0] === '종목명') continue;
    const link = detailLink(match[1]);
    if (!link) throw failure('38 청약 일정의 종목 상세 링크가 없습니다.');
    const range = dateRange(row[1]), band = prices(row[3]);
    const record = { id: '38:' + link.no, company: row[0].replace(/\(유가\)\s*$/, '').replace(/\(구\.[^)]*\)\s*$/, '').trim(),
      sourceUrl: INDEX_URL, subscriptionStart: range.start, subscriptionEnd: range.end,
      offeringPrice: amount(row[2]), priceMin: band.min, priceMax: band.max,
      retailCompetition: competition(row[4]), underwriters: row[5].split(/[,，]/).map(s => s.trim()).filter(Boolean) };
    if (!record.company || record.company.length > 120) throw failure('38 기업명 형식이 변경되었습니다.');
    if (/\(유가\)/.test(row[0])) record.market = '유가증권';
    records.push(record); details.push({ ...link, id: record.id, company: record.company, subscriptionStart: range.start });
  }
  if (!records.length && !/검색.{0,15}(없|않)|자료.{0,15}없/.test(clean(table))) throw failure('38 청약 일정 표에서 종목을 확인하지 못했습니다.');
  return { records, details };
}

function parseDetail(html, sourceUrl) {
  const u = new URL(sourceUrl), no = u.searchParams.get('no');
  if (u.origin !== ORIGIN || !/^\d{1,7}$/.test(no || '')) throw failure('38 상세 출처 주소가 올바르지 않습니다.');
  const overview = cells(namedTable(html, '기업개요'));
  const offering = cells(namedTable(html, '공모정보'));
  const schedule = cells(namedTable(html, '공모청약일정'));
  const code = valueAfter(overview, '종목코드'), company = valueAfter(overview, '종목명');
  if (!CODE.test(code || '') || !company || company.length > 120) throw failure('38 상세 기업명 또는 종목코드가 없습니다.');
  const record = { id: '38:' + no, code, company, sourceUrl };
  const market = valueAfter(overview, '시장구분'); if (market) record.market = market;
  for (const [label, startKey, endKey] of [['수요예측일', 'forecastStart', 'forecastEnd'], ['공모청약일', 'subscriptionStart', 'subscriptionEnd']]) {
    const range = dateRange(valueAfter(schedule, label));
    if (!range) throw failure('38 상세에 필수 일정 항목이 없습니다: ' + label);
    record[startKey] = range.start; record[endKey] = range.end;
  }
  for (const [label, key] of [['배정공고일(신문)', 'allocationDate'], ['납입일', 'paymentDate'], ['환불일', 'refundDate'], ['상장일', 'listingDate']]) {
    const range = dateRange(valueAfter(schedule, label)); if (range) record[key] = range.start;
  }
  for (const [label, key] of [['확정공모가', 'offeringPrice'], ['총공모주식수', 'offeredShares']]) {
    const value = amount(valueAfter(offering, label)); if (value !== undefined) record[key] = value;
  }
  const bandText = valueAfter(offering, '희망공모가액');
  if (bandText !== undefined) { const band = prices(bandText); record.priceMin = band.min; record.priceMax = band.max; }
  const retail = competition(valueAfter(offering, '청약경쟁률'));
  if (retail !== undefined) record.retailCompetition = retail;
  const institutional = competition(valueAfter(schedule, '기관경쟁률'));
  if (institutional !== undefined) record.institutionalCompetition = institutional;
  // Future offerings often render a 0.00% placeholder. Only report the lockup
  // promise ratio when an actual demand-forecast competition result is present.
  if (institutional) {
    const commitment = amount(valueAfter(schedule, '의무보유확약'));
    if (commitment !== undefined && (commitment === null || commitment <= 100)) record.commitmentPercent = commitment;
  }
  return record;
}

async function collect({ getText, now = new Date(), state = {} }) {
  const index = parseIndex(await getText(INDEX_URL));
  const timestamp = new Date(now).getTime();
  const attempts = { ...(state.detailAttemptedAt || {}) }, knownCodes = { ...(state.knownCodes || {}) };
  const all = new Map(index.records.map(row => [row.id, { ...row, ...(CODE.test(knownCodes[row.id] || '') ? { code: knownCodes[row.id] } : {}) }]));
  const candidates = index.details.filter(row => !attempts[row.id] || timestamp - Date.parse(attempts[row.id]) >= 6 * HOUR - 5 * 60000);
  // Current/upcoming company data first; the rest rotate over later runs.
  const today = new Date(timestamp + 9 * HOUR).toISOString().slice(0, 10);
  candidates.sort((a, b) => Number(b.subscriptionStart >= today) - Number(a.subscriptionStart >= today) || (Date.parse(attempts[a.id]) || 0) - (Date.parse(attempts[b.id]) || 0));
  let detailsFetched = 0; const warnings = [];
  for (const item of candidates.slice(0, 12)) {
    attempts[item.id] = new Date(timestamp).toISOString();
    try {
      const row = parseDetail(await getText(item.url), item.url);
      all.set(item.id, { ...all.get(item.id), ...row }); knownCodes[item.id] = row.code; detailsFetched++;
    } catch (e) { if (e.httpStatus === 429 || e.retryAfterMs || e.code === 'blocked' || e.code === 'SOURCE_BLOCKED') throw e; warnings.push(item.id + ': ' + String(e.message).slice(0, 160)); }
  }
  const keep = new Set(index.records.map(r => r.id));
  return { records: [...all.values()], warnings,
    coverage: { listRecords: index.records.length, detailsFetched, detailFailures: Math.min(candidates.length, 12) - detailsFetched, detailsRemaining: Math.max(0, candidates.length - 12) },
    nextState: { detailAttemptedAt: Object.fromEntries(Object.entries(attempts).filter(([id]) => keep.has(id))), knownCodes: Object.fromEntries(Object.entries(knownCodes).filter(([id]) => keep.has(id))) } };
}

const source = { id: '38-public', label: '38커뮤니케이션 공개 공모 일정', url: INDEX_URL, intervalMs: HOUR, priority: 50, collect };
module.exports = { source, parseIndex, parseDetail, dateRange, namedTable, cells };
