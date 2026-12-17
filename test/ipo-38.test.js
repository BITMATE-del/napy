'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseIndex, parseDetail, dateRange } = require('../ipo-38');
const fixture = name => fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');

// Relevant factual tables captured from https://www.38.co.kr/html/fund/ and
// ?o=v&no=2366 / ?o=v&no=2353 on 2026-12-18. Analysis, advertising and personal
// executive/address rows were removed; HTML field structure is unchanged.
test('38 actual table separates final price, price band and retail competition', () => {
  const result = parseIndex(fixture('38-index-table.html'));
  assert.equal(result.records.length, 4);
  const pgt = result.records.find(r => r.company === '피지티');
  assert.equal(pgt.subscriptionStart, '2027-01-26');
  assert.equal(pgt.subscriptionEnd, '2027-01-27');
  assert.equal(pgt.offeringPrice, null);
  assert.equal(pgt.priceMin, 15000);
  assert.equal(pgt.priceMax, 18000);
  const mds = result.records.find(r => r.company === '엠디에스코리아');
  assert.equal(mds.offeringPrice, 11500);
  assert.equal(mds.retailCompetition, '1795.57 : 1');
  assert.ok(!Object.hasOwn(mds, 'institutionalCompetition'));
});

test('38 future detail adds known refund/allocation/payment dates without making up listing date', () => {
  const row = parseDetail(fixture('38-detail-2366.html'), 'https://www.38.co.kr/html/fund/?o=v&no=2366');
  assert.equal(row.code, '450550');
  assert.equal(row.subscriptionEnd, '2027-01-14');
  assert.equal(row.forecastStart, '2027-01-04');
  assert.equal(row.allocationDate, '2027-01-18');
  assert.equal(row.refundDate, '2027-01-18');
  assert.equal(row.paymentDate, '2027-01-18');
  assert.equal(row.listingDate, null);
  assert.equal(row.offeredShares, 3860000);
  assert.ok(!Object.hasOwn(row, 'commitmentPercent'), 'future placeholder 0.00% is not a confirmed result');
});

test('38 completed demand forecast retains institutional ratio separately from retail/proportional labels', () => {
  const row = parseDetail(fixture('38-detail-2353.html'), 'https://www.38.co.kr/html/fund/?o=v&no=2353');
  assert.equal(row.code, '480200');
  assert.equal(row.institutionalCompetition, '83.81 : 1');
  assert.equal(row.retailCompetition, '1.6 : 1');
  assert.equal(row.commitmentPercent, 0.08);
  assert.equal(row.offeringPrice, 8000);
  assert.equal(row.listingDate, '2026-12-21');
});

test('38 dates resolve omitted end year and reject impossible source values', () => {
  assert.deepEqual(dateRange('2027.12.30 ~ 01.02'), { start: '2027-12-30', end: '2028-01-02' });
  assert.deepEqual(dateRange('2027.01.18 (주간사 홈페이지 참조)'), { start: '2027-01-18', end: '2027-01-18' });
  assert.throws(() => dateRange('2027.02.30'), /날짜/);
  assert.throws(() => parseIndex(fixture('38-index-table.html').replace('확정공모가', '희망가격')), /열 구성/);
  assert.throws(() => parseDetail('<html>Loading</html>', 'https://www.38.co.kr/html/fund/?o=v&no=2366'), /공개 표/);
});
