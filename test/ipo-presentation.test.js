'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const presentation = require('../ipo-presentation');
const sections = require('../sections');
const detail = require('../ipo-detail');
const at = new Date('2026-12-31T15:05:00Z');
const record = {id:'naver:0013H0',code:'0013H0',company:'검증회사',subscriptionStart:'2027-01-01',subscriptionEnd:'2027-01-02',forecastStart:'2026-12-28',forecastEnd:'2026-12-30',listingDate:'2027-01-11',priceMin:7500,priceMax:10500,offeringPrice:null,underwriters:['테스트증권'],sourceUrl:'https://ustock.naver.com/service/ipo/0013H0',observedAt:'2026-12-31T15:01:00Z'};

test('Korean midnight changes subscription groups and D-day across year boundary', () => {
  assert.equal(presentation.todayKst(at),'2027-01-01');
  assert.equal(presentation.project([record],at).ongoing.length,1);
  const prior= presentation.project([record],new Date('2026-12-31T14:59:59Z'));
  assert.equal(prior.upcoming.length,1);
  assert.equal(prior.upcoming[0].daysUntil,1);
});

test('unknown end dates, cancelled offers, invalid dates and duplicate events never create false schedules', () => {
  assert.equal(presentation.validDate('2027-02-29'),null);
  assert.equal(presentation.validDate('2028-02-29'),'2028-02-29');
  const unknown = presentation.project([{...record,subscriptionEnd:null}],at);
  assert.equal(unknown.ongoing.length,0);
  assert.match(unknown.events.find(event => event.type === 'offer').period,/종료일 미정/);
  assert.equal(presentation.project([{...record,phase:'withdrawn'}],at).events.length,0);
  const duplicated=presentation.project([{...record,events:[{type:'offer',start:'2027-01-01'}]}],at);
  assert.equal(duplicated.events.filter(event => event.type === 'offer').length,1);
});

test('unknown offering prices stay distinct from hoped prices; negative earnings are preserved', () => {
  assert.equal(presentation.price({offeringPrice:null,priceMin:null,priceMax:null}),'미정');
  assert.equal(presentation.price({priceMin:2000,priceMax:1000}),'미정');
  const page=detail.render(record.code,{...record,netIncome:-1234567}).body;
  assert.match(page,/7,500 ~ 10,500원/);
  assert.match(page,/확정공모가<\/dt><dd>-<\/dd>/);
  assert.match(page,/-1,234,567원/);
  assert.equal(detail.render('unmatched',record),null);
});

test('source text cannot inject markup, script or unsafe links on calendar, home or detail', () => {
  const unsafe={...record,company:'</script><script>alert(1)</script>',sourceUrl:'javascript:alert(1)'};
  const snapshot={records:[unsafe],updatedAt:unsafe.observedAt};
  const calendar=sections.calendar(new URL('https://example.com/service/ipo?year=2027&month=1'),snapshot,at).body;
  assert.match(calendar,/청약진행중 <b>1<\/b>/);
  assert.match(calendar,/\\u003c\/script\\u003e/);
  assert.doesNotMatch(calendar,/<script>alert\(1\)<\/script>/);
  for (const [,script] of calendar.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script);
  assert.doesNotMatch(calendar,/verified-upcoming|2026.12.16 원본|snapshot-/);
  assert.doesNotMatch(detail.render(unsafe.code,unsafe).body,/href="javascript:|<script>alert/);
  assert.doesNotMatch(presentation.homeSidebar(snapshot,at),/<script>alert/);
});

test('stock IPO tab and preparation cards consume the same collected record', () => {
  const prepared={...record,events:[{type:'review',start:'2026-12-10',end:'2026-12-10'}]};
  const stock=sections.stock([record.company,record.code,'핀테크','일반'],new URL('https://example.com/stock/0013H0?selectedTab=ipo'),prepared).body;
  assert.match(stock,/2027\.01\.01 ~ 2027\.01\.02/);
  assert.match(stock,/공모주 상세 정보 보기/);
  const trade=sections.ipoTrade(new URL('https://example.com/service/ipo?selectedTab=OFFER_SUBSCRIPTION'),{records:[prepared],updatedAt:record.observedAt}).body;
  assert.match(trade,/26\.12\.10 심사청구/);
  assert.match(trade,/href="\/service\/ipo\/0013H0"/);
});

test('live quote and news metadata replace old static cards without inventing missing numbers', () => {
  const snapshot={records:[],quotes:[{code:'458860',company:'수집종목',price:20700,changeRate:-1.25,sourceUpdatedAt:'2026-12-18T00:30:00Z'},{code:'000001',company:'미정종목',price:null,changeRate:null}],news:[{id:'one',title:'수집한 공모 일정 변경',publisher:'발행사',publishedAt:'2026-12-17T23:00:00Z',url:'https://example.com/news?x=1&y=2'},{id:'two',title:'삽입 시도',url:'javascript:alert(1)'}]};
  const page=sections.ipoTrade(new URL('https://example.com/service/ipo?selectedTab=OFFER_SUBSCRIPTION'),snapshot).body;
  assert.match(page,/수집종목/);
  assert.match(page,/20,700원　-1.25%/);
  assert.match(page,/미정종목/);
  assert.match(page,/<em>-　-<\/em>/);
  assert.match(page,/수집한 공모 일정 변경/);
  assert.match(page,/발행사 \| 2026.12.18/);
  assert.match(page,/https:\/\/example.com\/news\?x=1&amp;y=2/);
  assert.doesNotMatch(page,/삽입 시도|20,800원|2026.12.17 08:45/);
  const faq=sections.ipoTrade(new URL('https://example.com/service/ipo?selectedTab=FAQ'),snapshot).body;
  assert.match(faq,/수집한 공모 일정 변경/);
  assert.doesNotMatch(faq,/20,700원/);
  assert.match(presentation.freshness({records:[{stale:true}],updatedAt:record.observedAt}),/갱신이 지연된 종목/);
});
