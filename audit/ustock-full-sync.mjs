import fs from 'node:fs/promises';
import {URL} from 'node:url';
const BASE='https://ustock.naver.com';
const API='https://api.ustockplus.com/v2/stocks/search';
const OUT='ustock-full-sync';
await fs.mkdir(OUT,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function urls(xml){return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1].replaceAll('&amp;','&'))}
const sitemapResponse=await fetch(BASE+'/sitemap/stock-sitemap.xml',{signal:AbortSignal.timeout(30000)});
if(!sitemapResponse.ok)throw Error('SITEMAP_HTTP_'+sitemapResponse.status);
const sitemapUrls=urls(await sitemapResponse.text());
const codes=sitemapUrls.filter(x=>x.startsWith(BASE+'/stock/')).map(x=>x.split('/').at(-1)).filter(x=>/^[A-Z0-9_-]{3,32}$/i.test(x));
const robotsText=await (await fetch(BASE+'/robots.txt',{signal:AbortSignal.timeout(15000)})).text();
const denied=new Set([...robotsText.matchAll(/^Disallow:\s*\/stock\/([A-Z0-9_-]+)\s*$/gim)].map(x=>x[1].toUpperCase()));
const allowed=new Set(codes.filter(code=>!denied.has(code.toUpperCase())));
const theme=JSON.parse(await fs.readFile('data/ustock-public-catalog.json','utf8'));
const known=new Map();
const validate=item=>item&&allowed.has(String(item.code||'').toUpperCase())&&/^[A-Z0-9_-]{3,32}$/i.test(item.code)&&typeof item.name==='string'&&item.name.length>=2&&item.name.length<=90;
for(const item of theme)if(validate(item))known.set(item.code,{code:item.code,name:item.name,englishName:'',logoUrl:null,stockType:item.code.startsWith('U')?'NON_UNIFIED':'UNKNOWN',from:'public theme',categories:item.categories||[item.category]});
const errors=[],probes=[];let requests=0,rateLimited=0;
const order=[...allowed].filter(code=>!known.has(code));
const beginning=new Date().toISOString();
async function progress(){
 await fs.writeFile(OUT+'/progress.json',JSON.stringify({at:new Date().toISOString(),target:allowed.size,known:known.size,requests,missing:allowed.size-known.size,errors:errors.slice(-12),samples:[...known.values()].slice(0,7)},null,2));
}
await progress();
let failures=0;
for(let i=0;i<order.length;i++){
 const code=order[i];if(known.has(code))continue;
 try{
 const url=API+'?keyword='+encodeURIComponent(code);
 const response=await fetch(url,{headers:{'x-app-device':'WEB','Accept':'application/json','Origin':BASE,'Referer':BASE+'/'},signal:AbortSignal.timeout(18000)});
 requests++;
 if(response.status===429){rateLimited++;errors.push({code,status:429});if(rateLimited>=3){console.log('RATE_LIMIT_STOP',code);break}await sleep(12000);i--;continue}
 if(response.status===403){errors.push({code,status:403});console.log('ACCESS_STOP');break}
 if(!response.ok){errors.push({code,status:response.status});failures++;if(failures>12)break;continue}
 const body=await response.json();if(!Array.isArray(body.searchResultList)){errors.push({code,message:'unexpected response'});continue}
 for(const entry of body.searchResultList){if(!validate(entry))continue;
 const prev=known.get(entry.code)||{};known.set(entry.code,{...prev,code:entry.code,name:entry.name,englishName:String(entry.englishName||'').slice(0,120),logoUrl:typeof entry.logoUrl==='string'&&entry.logoUrl.startsWith('https://')?entry.logoUrl:null,stockType:entry.stockType||prev.stockType||'UNKNOWN',from:'public search API',categories:prev.categories||[]})}
 if(requests<=4)probes.push({requested:code,count:body.count,returned:body.searchResultList.length,matched:body.searchResultList.some(x=>x.code===code)});
 }catch(e){errors.push({code,error:e.message});failures++;if(failures>12)break}
 if(requests%25===0){await progress();console.log('COLLECTED',JSON.stringify({requests,known:known.size,target:allowed.size,remaining:allowed.size-known.size,errors:errors.length}))}
 if(known.size>=allowed.size)break;
 await sleep(600);
}
const stamp=new Date().toISOString();
const companyList=[...known.values()].map(x=>{
 const primary=x.categories.find(c=>!['일반종목','비통일주권'].includes(c))||x.categories[0]||'기타';
 return {code:x.code,name:x.name,englishName:x.englishName,category:primary,categories:x.categories,market:x.categories.includes('일반종목')?'일반':x.categories.includes('비통일주권')?'거래 미지원':'미확인',stockType:x.stockType,logoUrl:x.logoUrl,price:'미제공',change:'미제공',orders:'미제공',asOf:stamp,source:'Npay 비상장 공개 검색·테마정보',sourceUrl:BASE+'/stock/'+x.code}
}).sort((a,b)=>a.name.localeCompare(b.name,'ko'));
const missing=[...allowed].filter(c=>!known.has(c));
const summary={asOf:stamp,startedAt:beginning,sourceSitemap:BASE+'/sitemap/stock-sitemap.xml',sourceAPI:API,totalSitemap:sitemapUrls.length,excludedRobots:codes.length-allowed.size,target:allowed.size,resolved:companyList.length,unresolved:missing.length,requests,rateLimited,errors,probes,examples:companyList.slice(0,8),missingCodes:missing};
await fs.writeFile(OUT+'/summary.json',JSON.stringify(summary,null,2));
await fs.writeFile(OUT+'/catalog.json',JSON.stringify(companyList,null,2));
await progress();
if(companyList.length<900){console.log('INSUFFICIENT',JSON.stringify({known:companyList.length,target:allowed.size,requests,errors:errors.length}));process.exitCode=2}
else{await fs.mkdir('data',{recursive:true});await fs.writeFile('data/ustock-full-catalog.json',JSON.stringify(companyList,null,2)+'\n');console.log('READY_TO_PUBLISH',JSON.stringify({known:companyList.length,target:allowed.size,requests,missing:missing.length}))}
