'use strict';
// Public stock logos keyed by canonical stock code. No guessing a related brand's
// logo: unknown company art remains a branded text monogram.
const fs=require('node:fs'),path=require('node:path');
const {createTransport}=require('./ipo-http');
const {flightObjects}=require('./ipo-sources');
const catalog=require('./reference-catalog');
const css='<style id="company-identity-logos">.ipo-company-mark{width:42px;height:42px;min-width:42px;flex:0 0 42px;display:inline-grid;place-items:center;border-radius:50%;overflow:hidden;background:#f2f5f7;border:1px solid #e8ecef;color:#445967;vertical-align:middle}.ipo-company-mark img{display:block;width:100%;height:100%;object-fit:contain;background:white}.ipo-company-mark img[hidden],.ipo-company-mark [hidden]{display:none!important}.ipo-company-monogram{display:grid;place-items:center;width:100%;height:100%;font-size:12px;font-weight:750;letter-spacing:-.6px;white-space:nowrap;color:#4c6070;background:linear-gradient(140deg,#eef4f6,#e1e9ec)}.ipo-company-monogram .company-logo-fallback{font:inherit;color:inherit;white-space:nowrap}.ipo-entry-card>.ipo-company-mark,.ipo-side-card>.ipo-company-mark{margin:0!important}.ipo-volume-item>.ipo-company-mark{width:40px;height:40px;min-width:40px;flex-basis:40px}.ipo-preparing-card .ipo-company-mark{width:50px;height:50px;margin:5px auto 13px}.ipo-spotlight-card .ipo-company-mark{width:36px;height:36px}.ipo-company-page .ipo-company-mark{width:58px;height:58px;margin-right:16px}.ipo-company-header-identity{display:flex;gap:15px;align-items:center}.ipo-company-header-identity h1{margin:0}.detail-identity .ipo-company-mark,.rich-stock-top .ipo-company-mark{width:50px;height:50px;flex-basis:50px}.ipo-company-mark[data-stock-code]:hover{border-color:#d3dce0}@media(max-width:780px){.ipo-company-page .ipo-company-mark{width:46px;height:46px;flex-basis:46px}} </style>';
const FILE=process.env.STOCK_LOGO_CACHE_PATH||'/data/stock-logo-registry.json';
const RECHECK=14*24*3600000,RETRY=24*3600000;
const CODE=/^[A-Z0-9]{6}$/;
const HOSTS=new Set(['static.ustockplus.com','ustock.naver.com','www.ustock.naver.com']);
const KEY=/^(?:logoUrl|companyLogoUrl|corporateLogoUrl|logoImageUrl|stockLogoUrl|imageLogoUrl|stockImageUrl|logoImage|companyLogo|stockLogo|companyImageUrl|profileImageUrl)$/i;
const full=new Map(catalog.FULL.filter(x=>x?.code&&x.logoUrl).map(x=>[x.code,{url:x.logoUrl,name:x.name,source:'public_catalog'}]));
const safeUrl=value=>{
 try{const u=new URL(String(value||''));if(u.protocol!=='https:'||!HOSTS.has(u.hostname)||u.username||u.password)return null;
 if(!/\.(?:png|jpe?g|webp|svg)(?:$|\?)/i.test(u.pathname+u.search))return null;
 return u.href;
 }catch{return null}
};
function initial(name){
 const text=String(name||'').replace(/[\x00-\x1f<>]/g,'').trim().replace(/^(주식회사|\(주\)|㈜)\s*/,'');
 const tokens=text.match(/[가-힣A-Za-z0-9]+/g)||[];
 if(!tokens.length)return '기업';
 const first=tokens[0];
 return /^[가-힣]+$/.test(first)?first.slice(0,2):first.slice(0,3).toUpperCase();
}
function fallback(name){
 const label=initial(name);
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','"':'&quot;'}[c]));
 // No association is implied by a generic monogram.
 return '<span class="company-logo-fallback" aria-label="'+esc(name||'기업')+'">' + esc(label) + '</span>';
}
function logoFromPublicPage(html,company=''){
 if(typeof html!=='string'||html.length<100)return null;
 const normalize=s=>String(s||'').replace(/[\s㈜()]/g,'').toLowerCase();
 const objects=flightObjects(html)||[];
 const q=objects.slice(),seen=new Set();let n=0;
 while(q.length&&n++<70000){
  const v=q.shift();if(!v||typeof v!=='object'||seen.has(v))continue;seen.add(v);
  if(Array.isArray(v)){if(v.length<250)q.push(...v.filter(x=>x&&typeof x==='object'));continue}
  // A logo must be present in an identifiable stock or company object;
  // do not use unrelated publisher, provider, or site header icons.
  const rawName=v.stockName||v.companyName||v.name||v.company;
  if(typeof rawName==='string'&&company&&normalize(rawName)!==normalize(company)){
   if(v.stockCode||v.companyCode)continue;
  }
  for(const [key,val] of Object.entries(v)){
   if(KEY.test(key)){
    const url=safeUrl(typeof val==='string'?val:val?.url||val?.src);
    if(url&&(company?typeof rawName==='string'&&normalize(rawName)===normalize(company):!!(v.stockCode||v.companyCode)))return url;
   }
  }
  q.push(...Object.values(v).filter(x=>x&&typeof x==='object'));
 }
 return null;
}
function createStore({filename=FILE,transport=createTransport(),now=Date.now}={}){
 let loaded=false,records=new Map(),inflight=new Map(),timer=null;
 function load(){if(loaded)return;loaded=true;try{const v=JSON.parse(fs.readFileSync(filename,'utf8'));if(v.version===1&&v.records)records=new Map(Object.entries(v.records).filter(([code,item])=>CODE.test(code)&&item&&typeof item==='object'))}catch(e){if(e.code!=='ENOENT')console.warn('[stock-logos] read failed',e.message)}}
 function persist(){try{fs.mkdirSync(path.dirname(filename),{recursive:true});const target=filename+'.'+process.pid+'.tmp';fs.writeFileSync(target,JSON.stringify({version:1,records:Object.fromEntries([...records].slice(-4000))}),{mode:0o600});fs.renameSync(target,filename);return true}catch(e){console.warn('[stock-logos] save failed',e.message);return false}}
 function set(code,name,url,source='manual'){load();code=String(code||'').toUpperCase();const checked=safeUrl(url);if(!CODE.test(code)||!checked)throw Error('Invalid logo code or URL');records.set(code,{name:String(name||''),url:checked,source,updatedAt:new Date(now()).toISOString(),checkedAt:now()});persist();return records.get(code)}
 function observePage(code,name,html){
  load();code=String(code||'').toUpperCase();if(!CODE.test(code)||full.has(code))return null;
  const old=records.get(code);if(old?.url&&safeUrl(old.url))return old.url;
  const url=logoFromPublicPage(html,name);if(url){records.set(code,{name:String(name||''),url,source:'public_stock_page',checkedAt:now(),updatedAt:new Date(now()).toISOString()});persist();return url}
  return null;
 }
 function get(code,name){load();code=String(code||'').toUpperCase();if(!CODE.test(code))return null;const v=records.get(code),seed=full.get(code);
 if(v?.source==='manual'&&safeUrl(v.url))return v.url;
 if(seed&&safeUrl(seed.url))return seed.url;
 return safeUrl(v?.url);
 }
 function icon(code,name,{cssClass='ipo-company-mark'}={}){
  const url=get(code,name),label=String(name||'기업');
  const escaped=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','"':'&quot;','"':'&#39;'}[c]));
  const initials=fallback(label);
  return '<span class="'+escaped(cssClass)+'" data-stock-code="'+escaped(code)+'">'+
   (url?'<img src="'+escaped(url)+'" alt="" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden class="ipo-company-monogram">'+initials+'</span>':'<span class="ipo-company-monogram">'+initials+'</span>')+
   '</span>';
 }
 async function discover(code,name){
  load();code=String(code||'').toUpperCase();if(!CODE.test(code))return null;
  const known=get(code,name),prior=records.get(code);
  if(known)return known;
  if(prior?.checkedAt&&now()-prior.checkedAt<RETRY)return null;
  if(inflight.has(code))return inflight.get(code);
  const job=(async()=>{
   try{
    const response=await transport.get('https://ustock.naver.com/stock/'+code);
    const url=logoFromPublicPage(response.text,name);
    if(url){records.set(code,{name,url,source:'naver_stock',checkedAt:now(),updatedAt:new Date(now()).toISOString()});persist();return url}
    records.set(code,{name:String(name||''),url:null,source:'not_found',checkedAt:now()});persist();return null;
   }catch(e){records.set(code,{name:String(name||''),url:null,source:'failed',error:String(e.message).slice(0,110),checkedAt:now()});persist();return null}
  })();
  inflight.set(code,job);try{return await job}finally{inflight.delete(code)}
 }
 function status(){load();return {seeded:full.size,extra:[...records.values()].filter(x=>!!x.url).length,checked:records.size,missing:[...records.values()].filter(x=>!x.url).length,lastCheckedAt:[...records.values()].map(x=>x.checkedAt).filter(Boolean).sort((a,b)=>b-a)[0]||null}}
 function start(ipoProvider){
  if(timer||typeof ipoProvider!=='function')return;
  const scan=async()=>{load();const items=ipoProvider().filter(x=>CODE.test(String(x.code||''))&&x.company&&!get(x.code,x.company)&&(!records.get(String(x.code).toUpperCase())?.checkedAt||now()-records.get(String(x.code).toUpperCase()).checkedAt>=RETRY)).slice(0,12);for(const r of items)await discover(r.code,r.company);console.info('[stock-logos] '+JSON.stringify({event:'batch',attempted:items.length,...status()}))};
  const first=setTimeout(()=>scan().catch(e=>console.warn('[stock-logos]',e.message)),25000);first.unref();
  timer=setInterval(()=>scan().catch(e=>console.warn('[stock-logos]',e.message)),30*60000);timer.unref();
 }
 function stop(){if(timer)clearInterval(timer);timer=null}
 return {get,icon,set,observePage,discover,status,start,stop};
}
let shared;
const current=()=>shared||(shared=createStore());
module.exports={css,createStore,logoFromPublicPage,initial,fallback,get:(c,n)=>current().get(c,n),icon:(c,n,o)=>current().icon(c,n,o),set:(c,n,u,s)=>current().set(c,n,u,s),observePage:(c,n,h)=>current().observePage(c,n,h),discover:(c,n)=>current().discover(c,n),status:()=>current().status(),start:p=>current().start(p)};
