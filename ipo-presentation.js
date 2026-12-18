'use strict';

// Keep all IPO surfaces on one date/price projection of the collected records.
const companyLogos=require('./stock-company-logos');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const json = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const PHASES = [
  ['underwriter','주관사선정','#fff4b2'], ['tech','기술평가통과','#f4d6fa'], ['review','심사청구','#ffecdc'],
  ['approved','심사승인','#d2f8eb'], ['filed','신고서제출','#f8d3eb'], ['forecast','수요예측','#dcd9fd'],
  ['offer','공모청약','#ffd9d2'], ['listing','상장','#d4eafa'], ['refund','환불','#e6e7e8'],
  ['allocation','배정','#dbf8d0'], ['payment','납입','#e9e6fb']
];

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? value : null;
}

function todayKst(now = new Date()) {
  const date = new Date(now);
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const value = kind => parts.find(part => part.type === kind)?.value;
  return value('year') + '-' + value('month') + '-' + value('day');
}

function formattedAt(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
}

function number(value, suffix = '', allowNegative = false) {
  return typeof value === 'number' && Number.isFinite(value) && (allowNegative || value >= 0) ? value.toLocaleString('ko-KR', {maximumFractionDigits:2}) + suffix : '-';
}

function price(record) {
  if (typeof record.offeringPrice === 'number' && record.offeringPrice > 0) return number(record.offeringPrice, '원');
  const lower = typeof record.priceMin === 'number' && record.priceMin > 0 ? record.priceMin : null;
  const upper = typeof record.priceMax === 'number' && record.priceMax > 0 ? record.priceMax : null;
  if (lower !== null && upper !== null && lower > upper) return '미정';
  if (lower !== null && upper !== null && lower <= upper) return lower === upper ? number(lower, '원') : number(lower) + ' ~ ' + number(upper, '원');
  if (lower !== null) return number(lower, '원') + '부터';
  if (upper !== null) return number(upper, '원') + '까지';
  return '미정';
}

function range(start, end) {
  const first = validDate(start), last = validDate(end);
  if (!first) return '-';
  if (!last || last < first) return first.replace(/-/g, '.') + ' 시작 · 종료일 미정';
  return first === last ? first.replace(/-/g, '.') : first.replace(/-/g, '.') + ' ~ ' + last.replace(/-/g, '.');
}

function sourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['ustock.naver.com','dart.fss.or.kr','kind.krx.co.kr','www.38.co.kr'].includes(url.hostname) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

function project(records = [], now = new Date()) {
  const today = todayKst(now), events = [], keys = new Set();
  const phases = new Set(PHASES.map(phase => phase[0]));
  for (const record of Array.isArray(records) ? records : []) {
    if (!record || !record.company || !record.id || ['withdrawn','cancelled','canceled'].includes(record.phase) || ['withdrawn','cancelled','canceled'].includes(record.status)) continue;
    const code = record.code || record.id, canonicalTypes = new Set();
    const append = (type, start, end, period = false) => {
      start = validDate(start); end = validDate(end);
      if (!start || !phases.has(type) || end && end < start) return;
      const endKnown = !!end || !period;
      const geometryEnd = end || start;
      const key = record.id + ':' + type + ':' + start + ':' + geometryEnd;
      if (keys.has(key)) return;
      keys.add(key);
      const group = start > today ? '예정' : geometryEnd >= today && endKnown ? '진행' : '과거';
      events.push({id:key,recordId:record.id,code,name:String(record.company),logoUrl:companyLogos.get(code,record.company)||null,monogram:companyLogos.initial(record.company),type,start,end:geometryEnd,endKnown,
        period:period ? range(start, end) : start.replace(/-/g, '.'),price:price(record),ratio:record.institutionalCompetition || '-',
        group,sidebar:type === 'offer' && group !== '과거',daysUntil:Math.max(0,Math.round((Date.parse(start + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000)),
        stale:!!record.stale,sourceUrl:sourceUrl(record.sourceUrl),sourceAt:formattedAt(record.sourceObservedAt || record.observedAt || record.updatedAt)});
      canonicalTypes.add(type);
    };
    append('forecast',record.forecastStart,record.forecastEnd,true);
    append('offer',record.subscriptionStart,record.subscriptionEnd,true);
    append('listing',record.listingDate,record.listingDate);
    append('refund',record.refundDate,record.refundDate);
    append('payment',record.paymentDate,record.paymentDate);
    append('filed',record.filingDate,record.filingDate);
    append('allocation',record.allocationDate,record.allocationDate);
    for (const event of Array.isArray(record.events) ? record.events : []) if (!canonicalTypes.has(event.type)) append(event.type,event.start,event.end,event.type === 'offer' || event.type === 'forecast');
  }
  events.sort((a,b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name, 'ko') || a.type.localeCompare(b.type));
  return {today,events,ongoing:events.filter(event => event.sidebar && event.group === '진행'),upcoming:events.filter(event => event.sidebar && event.group === '예정')};
}

function freshness(snapshot = {}) {
  const date = formattedAt(snapshot.latestDataAt || snapshot.updatedAt);
  if (!date) return '확인된 공모 일정이 아직 없습니다.';
  const stale = Array.isArray(snapshot.records) && snapshot.records.some(record => record.stale);
  return '자료 확인 ' + date + (stale ? ' · 갱신이 지연된 종목은 마지막 확인 시각을 참고해 주세요.' : ' · 일정은 변경될 수 있습니다.');
}

function homeSidebar(snapshot = {}, now = new Date()) {
  const view = project(snapshot.records, now);
  const cards = (entries, current) => entries.length ? entries.map((event, index) => '<div class="ipo-entry" style="--card-index:' + index + '"><div class="ipo-date">' + (current ? '청약중' : 'D-' + event.daysUntil) + ' <span>' + esc(event.start.slice(5).replace('-', '.')) + (current ? ' 진행' : ' 예정') + '</span></div><a class="ipo-entry-card" href="/service/ipo/' + encodeURIComponent(event.code) + '">' + companyLogos.icon(event.code,event.name) + '<span class="ipo-card-info"><strong>' + esc(event.name) + '</strong><small>공모가 ' + esc(event.price) + '</small><small>기관경쟁률 ' + esc(event.ratio) + '</small></span><span class="ipo-arrow">›</span></a></div>').join('') : '<div class="ipo-entry-empty">' + (current ? '현재 진행중인 청약이 없어요' : '확인된 청약예정 종목이 없어요') + '</div>';
  return '<aside class="ipo-sidebar" id="ipo"><div class="ipo-head"><h2>다가오는 청약 종목</h2><a href="/service/ipo">IPO 캘린더 보기</a></div><div class="ipo-switch"><button data-ipo="current">청약진행중 ' + view.ongoing.length + '</button><button class="active" data-ipo="next">청약예정 ' + view.upcoming.length + '</button></div><div id="ipo-sidebar-list" class="ipo-transition-viewport" aria-live="polite"><div class="ipo-transition-panel" data-panel="current">' + cards(view.ongoing, true) + '</div><div class="ipo-transition-panel is-active" data-panel="next">' + cards(view.upcoming, false) + '</div></div><a class="ipo-more" href="/service/ipo">종목 더보기 ❯</a><p style="font-size:11px;color:#89939d;line-height:1.6;margin:12px 0 0">' + esc(freshness(snapshot)) + '</p></aside>';
}

module.exports = {PHASES,esc,json,validDate,todayKst,formattedAt,number,price,range,sourceUrl,project,freshness,homeSidebar};
