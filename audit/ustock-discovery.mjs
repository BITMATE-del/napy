import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const root='https://ustock.naver.com';
const themes=[
['K0383','일반종목'],['K0182','핀테크'],['K0484','비통일주권'],
['K0018','제약/바이오'],['K0262','식품/딜리버리'],['K0091','2차전지'],
['K0284','메타버스'],['K0062','전기차'],['K0006','게임'],
['K0258','수소'],['K0159','인공지능'],['K0247','여행/숙박']];
await fs.mkdir('ustock-discovery',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});
const ctx=await browser.newContext({locale:'ko-KR',viewport:{width:1440,height:900},userAgent:'NAPY public-catalog research/1.0'});
const traffic=[];const pages=[];const errors=[];
function observe(page){
page.on('response',r=>{try{const u=new URL(r.url());if(/ustock|naver/.test(u.host)&&(/\/api\/|graphql|stock|search|keyword/.test(u.pathname))){traffic.push({status:r.status(),method:r.request().method(),url:u.origin+u.pathname,type:(r.headers()['content-type']||'').split(';')[0]});}}catch{}});
page.on('pageerror',e=>errors.push(e.message.slice(0,250)));
}
const seen=new Map();
for(const [id,category] of themes){
const page=await ctx.newPage();observe(page);
try{
const r=await page.goto(root+'/keyword/'+id,{waitUntil:'domcontentloaded',timeout:40000});
await page.waitForTimeout(600);
const records=await page.evaluate(()=>[...document.querySelectorAll('a[href*="/stock/"]')].map(a=>({url:new URL(a.href).pathname,name:(a.querySelector('span.min-w-0')?.textContent||a.querySelector('strong')?.textContent||a.textContent||'').replace(/\s+/g,' ').trim().slice(0,130),text:(a.textContent||'').replace(/\s+/g,' ').trim().slice(0,180)})));
let count=0;
for(const x of records){
const match=x.url.match(/^\/stock\/([A-Za-z0-9_-]+)$/);if(!match)continue;
const code=match[1];if(!x.name||x.name.length>90)continue;
const item=seen.get(code)||{code,name:x.name,categories:[],url:root+x.url};
if(!item.categories.includes(category))item.categories.push(category);
seen.set(code,item);count++;
}
const heading=await page.title();const html=await page.content();
pages.push({id,category,status:r.status(),links:records.length,captured:count,heading,bytes:html.length,hasNextData:html.includes('__NEXT_DATA__'),hasRsc:html.includes('self.__next_f')});
console.log('THEME',category,'status',r.status(),'links',records.length,'captured',count);
}catch(e){pages.push({id,category,error:e.message});console.log('THEME_ERROR',category,e.message.slice(0,150))}
await page.close();
}
for(const route of ['/','/stock/rank','/stock/U00020']){
const page=await ctx.newPage();observe(page);
try{const r=await page.goto(root+route,{waitUntil:'domcontentloaded',timeout:40000});await page.waitForTimeout(500);pages.push({route,status:r.status(),title:await page.title()})}catch(e){pages.push({route,error:e.message})}
await page.close();
}
const page=await ctx.newPage();observe(page);
try{
await page.goto(root,{waitUntil:'domcontentloaded',timeout:40000});
const input=page.locator('input[placeholder*="종목명"]').first();
if(await input.count()){await input.fill('퓨리오사');await page.waitForTimeout(900);const results=await page.locator('a[href*="/stock/"]').evaluateAll(a=>a.slice(0,10).map(x=>({href:x.getAttribute('href'),text:x.textContent.slice(0,90)})));pages.push({action:'search',results})}
}catch(e){pages.push({action:'search',error:e.message})}
await page.close();
await browser.close();
const data=[...seen.values()].sort((a,b)=>a.name.localeCompare(b.name,'ko'));
const result={time:new Date().toISOString(),source:root,themeCount:themes.length,uniqueStocks:data.length,companies:data,pages,traffic:[...new Map(traffic.map(x=>[x.method+' '+x.url,x])).values()],errors};
await fs.writeFile('ustock-discovery/results.json',JSON.stringify(result,null,2));
const dated=new Date().toISOString().slice(0,10);
const publicRecords=data.map(x=>({code:x.code,name:x.name,category:x.categories.find(v=>!['일반종목','비통일주권'].includes(v))||x.categories[0]||'기타',categories:x.categories,market:x.categories.includes('일반종목')?'일반':x.categories.includes('비통일주권')?'거래 미지원':'미확인',price:'미제공',change:'미제공',orders:'미제공',asOf:dated,source:'Npay 비상장 공개 테마 종목',sourceUrl:x.url}));
if(publicRecords.length>=100&&publicRecords.every(x=>/^[A-Z0-9_-]{3,32}$/.test(x.code)&&x.name.length>=2&&!/거래 미지원|인증 필요/.test(x.name))){
 await fs.mkdir('data',{recursive:true});
 await fs.writeFile('data/ustock-public-catalog.json',JSON.stringify(publicRecords,null,2)+'\n');
 console.log('VERIFIED_DATASET',JSON.stringify({count:publicRecords.length,first:publicRecords.slice(0,4)}));
}else{console.error('DATASET_REJECTED',publicRecords.length,publicRecords.slice(0,8));process.exitCode=1}

console.log('RESULT',JSON.stringify({stocks:data.length,themePages:pages.length,traffic:result.traffic.slice(0,25),errors:errors.slice(0,5)}));
