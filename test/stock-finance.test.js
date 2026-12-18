'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {parsePublicStock}=require('../stock-finance-source');
function fixture({name='제이앤티지',unit='억원',includeData=true}={}){
const finance=includeData?'<h2>실적</h2><h3>연간</h3><p>(단위: '+unit+')</p><table><tr><th>구분</th><th>24/12 개별(IFRS)</th><th>25/12 개별(IFRS)</th></tr><tr><th>매출액</th><td>219.7</td><td>723.8</td></tr><tr><th>영업이익</th><td>-49.4</td><td>213.3</td></tr><tr><th>순이익</th><td>-104.2</td><td>99</td></tr></table><h2>재무상태</h2><p>(단위: 억원)</p><table><tr><th>구분</th><th>24/12</th><th>25/12</th></tr><tr><th>자산</th><td>654.8</td><td>949.1</td></tr><tr><th>부채</th><td>752.7</td><td>945.2</td></tr><tr><th>자본</th><td>-97.8</td><td>3.9</td></tr></table>':'';
return '<html><title>'+name+' 비상장 정보</title><h1>'+name+'</h1><h2>뉴스/공시</h2><div><a href="https://news.example.com/a">기업 공모주 상장 추진 소식 2026.12.17</a></div>'+finance+'</html>';
}
test('extracts only verified period financial tables with negative values',()=>{
 const x=parsePublicStock(fixture(),'450550','제이앤티지');
 assert.equal(x.annual.length,2);assert.equal(x.annual[1].revenue,723.8);assert.equal(x.annual[0].operatingProfit,-49.4);
 assert.equal(x.balance[1].equity,3.9);assert.equal(x.news.length,1);
});
test('rejects ambiguous units and company mismatch',()=>{
 const x=parsePublicStock(fixture({unit:'백만원'}),'450550','제이앤티지');
 assert.equal(x.annual.length,0);assert.equal(x.balance.length,2);
 assert.throws(()=>parsePublicStock(fixture({name:'다른회사'}),'450550','제이앤티지'),/불일치/);
});
test('does not synthesize historical financial figures for a new SPAC',()=>{
 const x=parsePublicStock(fixture({name:'비엔케이제4호기업인수목적',includeData:false}),'020575','비엔케이제4호기업인수목적');
 assert.equal(x.annual.length,0);assert.equal(x.balance.length,0);assert.equal(x.verified,true);
});

test('parses Npay Musinsa 5-year charts rendered without HTML table',()=>{
 const years=[21,22,23,24,25].map(x=>'<span>'+x+'/12</span><small>연결(IFRS)</small>').join('');
 const html='<html><title>무신사 비상장 기업 정보</title><h1>무신사</h1><h2>실적</h2><p>연간 · 매출액 · 영업이익 · 순이익 (단위: 억원)</p>'+years+
 '<div>4612.8 7084.7 9931.2 12427.3 14678.8</div><div>585.4 112.7-86.1 1028.2 1404.9</div><div>1187.7-473.7-69.4 728.1 77.2</div>'+
 '<h2>재무상태</h2><p>자산 · 부채 · 자본 (단위: 억원)</p>'+years+
 '<div>10513.8 14289.7 18231.8 22607.2 24377.2</div><div>5722 9653.4 11420.6 14903.6 21428.9</div><div>4762 4583.9 6727.5 7654.4 2948.3</div>'+
 '<h2>기업소개</h2><p>온라인 패션 기업</p><p>설립일 2012.06.25 대표자 조남성/조만호 산업 통신 판매업 기업형태 중견기업 종업원수 1,828명 본사주소 서울 성동구</p></html>';
 const x=parsePublicStock(html,'458860','무신사');
 assert.equal(x.annual.length,5);
 assert.equal(x.annual[4].revenue,14678.8);
 assert.equal(x.annual[2].operatingProfit,-86.1);
 assert.equal(x.balance[4].assets,24377.2);
 assert.equal(x.companyFacts['대표자'],'조남성/조만호');
});
