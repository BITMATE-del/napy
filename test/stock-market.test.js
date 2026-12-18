'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const {parseMarketPage,createStore}=require('../stock-market-source');
const {render}=require('../stock-market-page');
function html(price=22300){
return '<!doctype html><html><head><title>무신사 비상장 기업 정보</title></head><body><h1>무신사</h1>'+
'<h2>시세정보</h2><p>26.08.06 14:33</p><div>기준가 '+price.toLocaleString('en-US')+' 원 거래량 361 주 1일 최고가 22,600 원 1일 최저가 22,100 원 52주 최고가 34,000 원 52주 최저가 13,500 원</div>'+
'<h2>기준가 및 거래량</h2><h2>체결내역</h2><table><thead><tr><th>체결일시</th><th>주문유형</th><th>가격(원)</th><th>수량(주)</th></tr></thead><tbody><tr><td>26.08.06 14:09</td><td>바로거래</td><td>22,590</td><td>10</td></tr></tbody></table>'+
'<h2>일별시세</h2><table><thead><tr><th>날짜</th><th>기준가(원)</th><th>등락률</th><th>등락가격(원)</th><th>거래량(주)</th></tr></thead><tbody>'+
'<tr><td>2026.08.05</td><td>'+price.toLocaleString('en-US')+'</td><td>0%</td><td>0</td><td>1,688</td></tr>'+
'<tr><td>2026.08.04</td><td>22,300</td><td>0.45%</td><td>100</td><td>1,688</td></tr>'+
'<tr><td>2026.07.29</td><td>20,600</td><td>-2.83%</td><td>-600</td><td>5,414</td></tr>'+
'</tbody></table></body></html>';
}
test('separates real reference-price points, daily volume, and trades',()=>{
 const d=parseMarketPage(html(),'458860','무신사');
 assert.equal(d.daily.length,3);assert.equal(d.daily[0].date,'2026-07-29');
 assert.equal(d.daily[0].changeRate,-2.83);assert.equal(d.daily[2].volume,1688);
 assert.equal(d.trades[0].price,22590);assert.equal(d.stats.referencePrice,22300);
 assert.equal(d.stats.yearHigh,34000);assert.equal(d.stats.asOf,'2026-08-06 14:33');
});
test('never accepts wrong company, invalid source HTML or invented data',()=>{
 assert.throws(()=>parseMarketPage(html(),'458860','다른기업'),/기업 식별/);
 assert.throws(()=>parseMarketPage('<h1>무신사</h1>','458860','무신사'),/형식|크기/);
 const page=html().replace(/<table\b[^>]*>[\s\S]*?<\/table>/g,'');
 const d=parseMarketPage(page,'458860','무신사');
 assert.equal(d.daily.length,0);
});
test('durable store keeps dated history, detects changed rows, reloads',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'market-data-'));let time=Date.parse('2026-12-18T00:00:00Z'),price=22300;
 try{
  const filename=path.join(dir,'market.json');
  const transport={get:async()=>({text:html(price),url:'https://ustock.naver.com/stock/458860'})};
  const store=createStore({filename,transport,now:()=>time});
  const a=await store.get('458860','무신사');assert.equal(a.data.daily.length,3);
  time+=5*3600000;price=22500;
  const b=await store.get('458860','무신사');
  assert.equal(b.data.daily.length,3);assert.equal(b.data.daily.at(-1).referencePrice,22500);
  assert.ok(store.history('458860').some(x=>x.date==='2026-08-05'));
  const restarted=createStore({filename,transport,now:()=>time});
  assert.equal(restarted.peek('458860').data.daily.length,3);
  assert.equal(restarted.status().withDaily,1);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('native stock chart script compiles and does not display fabricated history',()=>{
 const page=render(['무신사','458860','일반종목','일반']);
 assert.ok(page.body.includes('기준가 및 거래량'));
 assert.ok(page.body.includes('data-range="3y"'));
 const script=page.body.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(script);assert.doesNotThrow(()=>new vm.Script(script));
 assert.ok(!page.body.includes('22,300'));
});

test('reads price chart and trade values from public Next Flight hydration instead of relying on HTML tables',()=>{
 const rows={stock:{
  dailyPriceHistories:[
   {baseDate:'20260805',referencePrice:22300,tradeVolume:1688},
   {baseDate:'20260804',referencePrice:22300,tradeVolume:1688}
  ],
  tradeCompleteHistories:[{tradeCompleteAt:'2026-08-06T14:09:00',tradePrice:22590,tradeQuantity:10,tradeType:'바로거래'}],
  todayMarketPriceInformation:{price:22300,todayHighestPrice:22600,todayLowestPrice:22100,todayTradingVolume:361,highestPrice52Week:34000,lowestPrice52Week:13500}
 }};
 const flight='0:'+JSON.stringify(rows)+'\n';
 const html='<html><head><title>무신사 비상장</title></head><body><h1>무신사</h1><script>self.__next_f.push([1,'+JSON.stringify(flight)+'])</script></body></html>';
 const value=parseMarketPage(html,'458860','무신사');
 assert.equal(value.daily.length,2);
 assert.equal(value.daily[0].date,'2026-08-04');
 assert.equal(value.trades[0].price,22590);
 assert.equal(value.stats.referencePrice,22300);
 assert.equal(value.stats.volume,361);
});
