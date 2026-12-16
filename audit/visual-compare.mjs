import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';
import fs from 'node:fs/promises';
const pages=[['home','/','/'],['intro','/introduction','/introduction'],['ipo','/service/ipo','/service/ipo'],['pre-ipo','/service/ipo?selectedTab=OFFER_SUBSCRIPTION','/service/ipo?selectedTab=OFFER_SUBSCRIPTION'],['faq','/service/ipo?selectedTab=FAQ','/service/ipo?selectedTab=FAQ'],['notice','/service/notice','/service/notice'],['stock','/stock/389930','/stock/389930']];
const sizes=[['desktop',1440,900],['mobile',390,844]];
const out='visual-audit-results';await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']});
const result={generatedAt:new Date().toISOString(),pages:[],note:'Page comparison diagnostic; changing market data causes expected differences.'};
async function visit(site,path,name,width,height){
const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,locale:'ko-KR',reducedMotion:'reduce'});const tab=await ctx.newPage();
const url=(site==='original'?'https://ustock.naver.com':'https://napy-development.up.railway.app')+path;
try{const response=await tab.goto(url,{waitUntil:'domcontentloaded',timeout:40000});await tab.waitForLoadState('networkidle',{timeout:7000}).catch(()=>{});await tab.evaluate(()=>document.fonts.ready);await tab.waitForTimeout(500);
const image=out+'/'+name+'-'+site+'.png';await tab.screenshot({path:image,animations:'disabled'});
const metrics=await tab.evaluate(()=>{const boxes=[...document.querySelectorAll('header,main,footer,h1,h2')].slice(0,20);return {title:document.title,scrollHeight:document.documentElement.scrollHeight,font:getComputedStyle(document.body).fontFamily,images:[...document.images].slice(0,50).map(el=>({src:el.currentSrc||el.src,loaded:el.naturalWidth>0})),videos:[...document.querySelectorAll('video,source')].map(el=>el.currentSrc||el.src||''),resources:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>/\.(woff2?|mp4|webm|svg|png|jpe?g|webp|gif|avif)(\?|$)/i.test(x)).slice(0,250),blocks:boxes.map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,top:Math.round(r.top),height:Math.round(r.height),width:Math.round(r.width)}})}});
return {status:response?.status(),image,metrics,ok:true};
}catch(e){return {ok:false,url,error:e.message}}finally{await ctx.close()}
}
for(const [size,width,height] of sizes)for(const [slug,originalPath,localPath] of pages){
 const a=await visit('original',originalPath,slug+'-'+size,width,height),b=await visit('local',localPath,slug+'-'+size,width,height);
 const record={slug,size,original:a,local:b};
 if(a.ok&&b.ok){const p=PNG.sync.read(await fs.readFile(a.image)),q=PNG.sync.read(await fs.readFile(b.image));const diff=new PNG({width,height});const count=pixelmatch(p.data,q.data,diff.data,width,height,{threshold:0.12});record.diffFraction=count/(width*height);record.diffImage=out+'/'+slug+'-'+size+'-diff.png';await fs.writeFile(record.diffImage,PNG.sync.write(diff))}
 result.pages.push(record);console.log(slug,size,a.status||a.error,b.status||b.error,record.diffFraction??'unavailable');
}
await browser.close();await fs.writeFile(out+'/report.json',JSON.stringify(result,null,2));
