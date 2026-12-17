import {chromium} from 'playwright';
import fs from 'node:fs/promises';
await fs.mkdir('ustock-api-inspect',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({locale:'ko-KR',viewport:{width:1400,height:900}});
const pg=await context.newPage(), calls=[],errors=[];
pg.on('pageerror',e=>errors.push(e.message));
pg.on('request',async r=>{if(!r.url().includes('/v2/stocks/search'))return;const h=await r.allHeaders();const safe={};for(const k of ['accept','accept-language','origin','referer','content-type','sec-fetch-site','sec-fetch-mode','user-agent','x-app-device'])if(h[k])safe[k]=h[k];calls.push({kind:'request',url:r.url(),method:r.method(),headerNames:Object.keys(h).sort(),safeHeaders:safe,postData:r.postData()?.slice(0,500)||null})});
pg.on('response',async r=>{if(!r.url().includes('/v2/stocks/search'))return;const item={kind:'response',url:r.url(),status:r.status(),type:r.headers()['content-type']};try{const data=await r.json();item.rootKeys=Object.keys(data||{});item.sample=JSON.stringify(data).slice(0,7000)}catch(e){item.error=e.message}calls.push(item)});
const checks=[];
for(const suffix of ['/robots.txt','/sitemap.xml','/sitemap_index.xml']){
try{const r=await context.request.get('https://ustock.naver.com'+suffix,{timeout:15000});checks.push({url:suffix,status:r.status(),type:r.headers()['content-type'],head:(await r.text()).slice(0,350)})}catch(e){checks.push({url:suffix,error:e.message})}}
try{
await pg.goto('https://ustock.naver.com/keyword/K0484',{waitUntil:'domcontentloaded',timeout:45000});
checks.push({type:'exampleAnchors',html:await pg.locator('a[href^="/stock/"]').evaluateAll(a=>a.slice(0,5).map(x=>x.outerHTML.slice(0,1200)))});
await pg.goto('https://ustock.naver.com',{waitUntil:'domcontentloaded',timeout:45000});
const input=pg.locator('input[placeholder*="종목명"]').first();
await input.fill('퓨리오사');await pg.waitForTimeout(1300);
await input.fill('두나무');await pg.waitForTimeout(1300);
checks.push({type:'searchPopover',text:(await pg.locator('body').innerText()).slice(0,2000)});
}catch(e){checks.push({type:'browser',error:e.message})}
await browser.close();await fs.writeFile('ustock-api-inspect/report.json',JSON.stringify({at:new Date().toISOString(),calls,checks,errors},null,2));
console.log(JSON.stringify({calls:calls.length,requests:calls.filter(c=>c.kind==='request'),responses:calls.filter(c=>c.kind==='response').map(c=>({status:c.status,keys:c.rootKeys,sample:c.sample?.slice(0,900)})),checks:checks.map(c=>({type:c.type,url:c.url,status:c.status,html:c.html?.slice(0,1)})),errors},null,2));
