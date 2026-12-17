'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseNaverIndex, parseNaverDetail, parseNaverSitemap, parseDartRss, collectNaver, flightObjects, date } = require('../ipo-sources');
const captured = require('./fixtures/ipo-public-facts.json');

// Hydration payload facts were captured from the public pages listed in the
// fixture on 18 Dec 2026. Only the transport wrapper is constructed here.
function html(props) {
  const record = '32:' + JSON.stringify(['$', '$L35', null, props]) + '\n';
  const cut = Math.floor(record.length / 2);
  return '<html><script>self.__next_f.push([1,' + JSON.stringify(record.slice(0, cut)) + '])</script>'
    + '<script>self.__next_f.push([1,' + JSON.stringify(record.slice(cut)) + '])</script></html>';
}

test('public Next chunks decode across boundaries without executing page scripts', () => {
  const source = html(captured.index) + '<script>throw new Error("must not execute")</script>';
  assert.ok(flightObjects(source).length);
  const result = parseNaverIndex(source);
  assert.equal(result.records.length, 6);
  assert.equal(result.records.find(row => row.code === '0259N0').priceMin, 2000);
  assert.equal(result.records.find(row => row.code === '450550').subscriptionStart, '2027-01-13');
  assert.deepEqual(result.records.find(row => row.code === '389940').events, [{ type: 'review', start: '2026-12-10', end: '2026-12-10' }]);
  assert.equal(result.quotes[0].price, 20700);
});

test('actual detail fields preserve units, end date, price and alphanumeric codes', () => {
  const a = parseNaverDetail(html(captured.details['273940']), '273940');
  assert.equal(a.subscriptionStart, '2026-12-11');
  assert.equal(a.subscriptionEnd, '2026-12-14');
  assert.equal(a.listingDate, '2026-12-22');
  assert.equal(a.offeringPrice, 6000);
  assert.equal(a.institutionalCompetition, '217.02 : 1');
  assert.equal(a.marketCap, 87356550000);
  assert.equal(a.offeredShares, 2200000);
  assert.equal(a.commitmentPercent, 1.85);
  assert.deepEqual(a.underwriters, ['한국투자증권']);
  assert.equal(a.securitiesFirmCompetitionRates[0].allocatedShares, 500000);
  const b = parseNaverDetail(html(captured.details['0159M0']), '0159M0');
  assert.equal(b.id, 'naver:0159M0');
  assert.equal(b.offeringPrice, 11500);
  assert.equal(b.marketCap, null);
  assert.equal(b.floatPercent, 31.84);
  assert.ok(!Object.hasOwn(b, 'refundDate'), 'missing source fields must not become inferred dates');
});

test('explicit null clears a corrected value while omitted source fields stay absent', () => {
  const props = structuredClone(captured.details['273940']);
  props.ipoDetail.subscriptionAndListedInformation.listingDate = null;
  delete props.ipoDetail.demandForecastResponse.finalOfferPrice;
  const row = parseNaverDetail(html(props), '273940');
  assert.equal(row.listingDate, null);
  assert.ok(!Object.hasOwn(row, 'offeringPrice'));
});

test('malformed pages, cross-company detail and reversed date ranges are rejected', () => {
  assert.throws(() => parseNaverIndex('<html>Loading</html>'), /구조/);
  assert.throws(() => parseNaverIndex('Web firewall security policies'), e => e.code === 'SOURCE_BLOCKED');
  assert.throws(() => parseNaverDetail(html(captured.details['273940']), '0159M0'), /일치/);
  const props = structuredClone(captured.details['273940']);
  props.ipoDetail.subscriptionAndListedInformation.offerSubscriptionEndDate = '2026-12-01';
  assert.throws(() => parseNaverDetail(html(props), '273940'), /종료일/);
  assert.equal(date('2026-02-30'), undefined);
  assert.equal(date('2028-02-29'), '2028-02-29');
});

test('sitemap discovers only public same-host IPO detail links', () => {
  const xml = '<urlset><url><loc>https://ustock.naver.com/service/ipo/0159M0</loc></url>'
    + '<url><loc>https://evil.example/service/ipo/273940</loc></url>'
    + '<url><loc>https://ustock.naver.com/private/273940</loc></url></urlset>';
  assert.deepEqual(parseNaverSitemap(xml), ['0159M0']);
});

test('a valid DART feed with zero items is a successful empty collection', () => {
  const xml = fs.readFileSync(path.join(__dirname, 'fixtures/dart-empty-rss.xml'), 'utf8');
  const result = parseDartRss(xml);
  assert.equal(result.coverage.emptyFeed, true);
  assert.equal(result.coverage.feedItems, 0);
  assert.deepEqual(result.disclosures, []);
  assert.throws(() => parseDartRss('<html>Access denied</html>'), /RSS/);
});

test('DART extracts equity corrections, does not label debt as an IPO or fetch report pages', () => {
  const xml = '<rss><channel><item><title><![CDATA[(코스닥)테스트 - [기재정정]증권신고서(지분증권)]]></title>'
    + '<link>https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261217000001&amp;foo=1</link>'
    + '<pubDate>Thu, 17 Dec 2026 05:20:00 GMT</pubDate></item>'
    + '<item><title>(유가)채권회사 - 증권신고서(채무증권)</title><link>https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261217000002</link></item>'
    + '<item><title>회사 - 증권신고서(지분증권)</title><link>https://evil.example/?rcpNo=20261217000003</link></item></channel></rss>';
  const result = parseDartRss(xml);
  assert.equal(result.coverage.feedItems, 3);
  assert.equal(result.disclosures.length, 1);
  assert.equal(result.disclosures[0].company, '테스트');
  assert.equal(result.disclosures[0].isCorrection, true);
  assert.equal(result.disclosures[0].filingDate, '2026-12-17');
});

test('collector prioritizes sitemap details and rotates failures without marking them refreshed', async () => {
  const visits = [];
  const getText = async requested => {
    visits.push(requested);
    if (requested.endsWith('/service/ipo')) return html(captured.index);
    if (requested.endsWith('ipo-sitemap.xml')) return '<urlset><url><loc>https://ustock.naver.com/service/ipo/273940</loc></url></urlset>';
    const code = requested.split('/').pop();
    if (captured.details[code]) return html(captured.details[code]);
    throw new Error('상세 없음');
  };
  const result = await collectNaver({ getText, now: '2026-12-18T00:00:00Z', state: {} });
  assert.equal(result.coverage.detailsFetched, 1);
  assert.equal(result.records.find(row => row.code === '273940').offeringPrice, 6000);
  assert.ok(result.nextState.detailAttemptedAt['389940']);
  assert.ok(!result.nextState.detailCheckedAt['389940']);
  const second = await collectNaver({ getText, now: '2026-12-18T01:00:00Z', state: result.nextState });
  assert.equal(second.coverage.detailsFetched, 1);
  assert.equal(visits.filter(v => v.endsWith('/389940')).length, 1, 'non-urgent missing details should wait six hours');
});

test('each collection has a fixed thirty-detail request budget', async () => {
  const props = structuredClone(captured.index);
  props.upcomingStocks.toBeIPOList = Array.from({ length: 70 }, (_, i) => ({ stockCode: String(100000 + i), stockName: 'Fixture ' + i, offeringStartAt: '2027-01-01' }));
  let count = 0;
  const result = await collectNaver({ now: '2026-12-18T00:00:00Z', getText: async requested => {
    if (requested.endsWith('/service/ipo')) return html(props);
    if (requested.endsWith('ipo-sitemap.xml')) return '<urlset></urlset>';
    count++; throw new Error('Fixture unavailable');
  } });
  assert.equal(count, 30);
  assert.ok(result.coverage.detailsRemaining > 0);
});

test('a sitemap rate limit immediately stops collection and preserves Retry-After for the scheduler', async () => {
  const visits = [];
  const rateLimited = Object.assign(new Error('HTTP 429'), { httpStatus: 429, retryAfterMs: 1800000, code: 'blocked' });
  await assert.rejects(() => collectNaver({ now: '2026-12-18T00:00:00Z', getText: async requested => {
    visits.push(requested);
    if (requested.endsWith('/service/ipo')) return html(captured.index);
    if (requested.endsWith('ipo-sitemap.xml')) throw rateLimited;
    assert.fail('a rate-limited source must not receive more detail requests');
  } }), caught => caught === rateLimited && caught.retryAfterMs === 1800000);
  assert.equal(visits.length, 2);
});
