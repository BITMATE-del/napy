'use strict';
const companyLogos=require('./stock-company-logos');
const css="<style id=\"ipo-company-detail-production\">\n.ipo-company-page{max-width:1200px;margin:auto;padding:60px 0 110px;color:#20272d}\n.ipo-company-breadcrumb{margin-bottom:30px}.ipo-company-breadcrumb a{font-size:14px;color:#8b949d;text-decoration:none}.ipo-company-header{padding:30px 0 42px;border-bottom:1px solid #e5e8eb}\n.ipo-company-header h1{font-size:32px;letter-spacing:-1.2px;margin:12px 0 16px}\n.ipo-company-header>span{color:#109b79;font-size:14px;font-weight:700}.ipo-company-header p{color:#8a949c;font-size:15px;line-height:1.8}\n.ipo-company-grid{display:grid;grid-template-columns:minmax(0,820px) minmax(0,310px);gap:65px;padding-top:30px}\n.ipo-company-section{padding:22px 0 44px;border-bottom:1px solid #e9edef}.ipo-company-section h2{font-size:21px;letter-spacing:-.7px;margin:4px 0 26px}\n.ipo-company-data{display:grid;grid-template-columns:1fr 1fr;gap:0 22px}\n.ipo-company-data>div{display:flex;justify-content:space-between;align-items:center;gap:15px;border-bottom:1px solid #f0f2f3;padding:18px 0;min-width:0}\n.ipo-company-data dt{color:#929aa2;font-size:13px;white-space:nowrap}.ipo-company-data dd{text-align:right;font-size:13px;margin:0;font-weight:650;color:#303943}\n.ipo-company-side{background:#f8f9fa;border-radius:8px;padding:22px;align-self:start}.ipo-company-side h3{font-size:17px;margin:0 0 18px}\n.ipo-company-side p{font-size:12px;color:#909ba3;line-height:1.8}.ipo-company-side a{display:block;margin-top:18px;padding:13px;text-align:center;border:1px solid #dce2e6;background:#fff;color:#24323b;text-decoration:none;font-size:13px;font-weight:650;border-radius:6px}\n.ipo-company-alert{font-size:12px;color:#929ba4;line-height:1.8;margin-top:28px}.ipo-company-source{margin-top:25px;color:#9aa4ac;font-size:12px}.ipo-company-disclosure-hint{font-size:11px;color:#87939b;line-height:1.55;margin:7px 0 0}\n@media(max-width:1250px){.ipo-company-page{margin:0 25px}}\n@media(max-width:780px){.ipo-company-page{margin:0 17px;padding:35px 0 75px}.ipo-company-grid{display:block;padding-top:10px}.ipo-company-header h1{font-size:25px}.ipo-company-data{display:block}.ipo-company-side{margin-top:28px}}\n</style>";
function render(code, item) {
  if (!item || !item.company || ![item.code, item.id].includes(code)) return null;
  const {esc,number,range,price,validDate,formattedAt,sourceUrl} = require('./ipo-presentation');
  const text = value => value === null || value === undefined || value === '' ? '-' : String(value);
  const date = value => validDate(value)?.replace(/-/g, '.') || '-';
  const pair = (label,value) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(text(value)) + '</dd></div>';
  const section = (title,rows) => '<section class="ipo-company-section"><h2>' + esc(title) + '</h2><dl class="ipo-company-data">' + rows.map(row => pair(row[0],row[1])).join('') + '</dl></section>';
  const hopePrice = price({...item,offeringPrice:null});
  const underwriters = Array.isArray(item.underwriters) ? item.underwriters.join(', ') : item.underwriters;
  const source = sourceUrl(item.sourceUrl), filing = sourceUrl(item.filingUrl);
  const observed = formattedAt(item.sourceObservedAt || item.observedAt || item.updatedAt);
  const sourceNames = {'ustock.naver.com':'Npay 비상장','www.38.co.kr':'38커뮤니케이션','kind.krx.co.kr':'한국거래소 KIND','dart.fss.or.kr':'DART 전자공시'};
  const displayedFields = ['company','intro','subscriptionStart','subscriptionEnd','listingDate','refundDate','paymentDate','allocationDate','filingDate','forecastStart','forecastEnd','institutionalCompetition','commitmentPercent','offeringPrice','marketCap','revenue','netIncome','offeredShares','listedShares','lockupPercent','floatPercent','priceMin','priceMax','expectedMarketCap','underwriters','securitiesFirmCompetitionRates','competitionUpdatedAt'];
  const usedSources = new Map();
  for (const field of displayedFields) {
    const evidence = item.provenance?.[field], link = sourceUrl(evidence?.sourceUrl);
    if (item[field] == null || !link) continue;
    const host = new URL(link).hostname;
    if (!usedSources.has(host)) usedSources.set(host,{name:sourceNames[host],url:link});
  }
  if (!usedSources.size && source) usedSources.set(new URL(source).hostname,{name:sourceNames[new URL(source).hostname],url:source});
  const sourceLinks = [...usedSources.values()].map(entry => '<a href="' + esc(entry.url) + '" target="_blank" rel="noopener noreferrer">' + esc(entry.name || '공개 자료') + ' ↗</a>').join(' · ');
  const sourceNote = '자료 출처: ' + (sourceLinks || '공개 자료') + (observed ? ' · 자료 확인 ' + esc(observed) : '') + (item.stale ? ' · 갱신이 지연되어 마지막 확인 자료를 표시합니다. 최신 원문을 확인해 주세요.' : '');
  const brokers = Array.isArray(item.securitiesFirmCompetitionRates) ? item.securitiesFirmCompetitionRates : [];
  const brokerTable = brokers.length ? '<section class="ipo-company-section"><h2>증권사별 청약 정보</h2><div style="overflow:auto"><table class="subtable"><thead><tr><th>증권사</th><th>배정주식수</th><th>균등배정 예상 수량</th><th>비례경쟁률</th></tr></thead><tbody>' + brokers.map(broker => '<tr><td>' + esc(broker.name) + '</td><td>' + esc(number(broker.allocatedShares,'주')) + '</td><td>' + esc(number(broker.equalAllocationPerPerson,'주')) + '</td><td>' + esc(number(broker.proportionalCompetition,' : 1')) + '</td></tr>').join('') + '</tbody></table></div>' + (formattedAt(item.competitionUpdatedAt) ? '<p class="ipo-company-source">경쟁률 기준 ' + esc(formattedAt(item.competitionUpdatedAt)) + '</p>' : '') + '</section>' : '';
  const content = '<div class="ipo-company-page"><nav class="ipo-company-breadcrumb"><a href="/service/ipo">공모주 IPO 캘린더 ›</a></nav><header class="ipo-company-header"><span>공모주 일정</span><div class="ipo-company-header-identity">' + companyLogos.icon(item.code||code,item.company) + '<h1>' + esc(item.company) + '</h1></div><p>' + esc(item.intro || '청약 일정과 공모 조건을 확인하세요.') + '</p></header><div class="ipo-company-grid"><main>'
    + section('청약 및 상장 정보',[
      ['청약일',range(item.subscriptionStart,item.subscriptionEnd)],['상장일',date(item.listingDate)],
      ['환불일',date(item.refundDate)],['납입일',date(item.paymentDate)],['배정일',date(item.allocationDate)],['증권신고서 제출일',date(item.filingDate)]
    ])
    + section('수요예측',[
      ['수요예측일',range(item.forecastStart,item.forecastEnd)],['기관경쟁률',item.institutionalCompetition],
      ['의무보유확약비율',number(item.commitmentPercent,'%')],['확정공모가',item.offeringPrice > 0 ? number(item.offeringPrice,'원') : '-'],['추정 시가총액 (확정기준)',number(item.marketCap,'원')]
    ])
    + section('공모주 정보',[
      ['매출액',number(item.revenue,'원',true)],['순이익',number(item.netIncome,'원',true)],['공모주식수',number(item.offeredShares,'주')],['상장주식수',number(item.listedShares,'주')],
      ['보호예수비율',number(item.lockupPercent,'%')],['유통가능비율',number(item.floatPercent,'%')],['희망공모가',hopePrice],['추정 시가총액 (희망기준)',number(item.expectedMarketCap,'원')],['청약증권사',underwriters]
    ])
    + brokerTable + '<p class="ipo-company-alert">공개 공모주 정보는 변경되거나 지연될 수 있습니다. 청약 전에는 공식 증권신고서 및 주관 증권사의 최신 안내를 확인해 주세요.</p><p class="ipo-company-source">' + sourceNote + '</p></main><aside class="ipo-company-side"><h3>공모주 정보</h3><p>청약 일정과 공모 조건은 기업 및 주관 증권사 사정에 따라 변경될 수 있습니다. 원문에서 최신 내용을 확인하세요.</p>'
    + '<a href="/stock/' + encodeURIComponent(item.code || code.replace(/^ipo:/,'')) + '">종목 상세정보 보기 ›</a>'
    + '<a href="' + esc(filing || 'https://dart.fss.or.kr/') + '" target="_blank" rel="noopener noreferrer">공식 전자공시 확인하기 ↗</a>'
    + (!filing ? '<p class="ipo-company-disclosure-hint">해당 기업의 공시 원문 링크가 확인되지 않아 DART 공식 사이트로 연결됩니다.</p>' : '')
    + '<a href="/service/ipo">IPO 캘린더로 돌아가기</a></aside></div></div>';
  return {title:item.company + ' 공모주 일정',body:css + content.replace('</main>',(item.conflicts?.length?'<p class="ipo-company-alert">자료 제공처마다 일부 수치가 다르게 표시됩니다. 공모 조건은 증권신고서 원문을 함께 확인해 주세요.</p>':'')+'</main>')};
}
module.exports = {render};
