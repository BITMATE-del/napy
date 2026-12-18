'use strict';
// Public stock logos keyed by canonical stock code. No guessing a related brand's
// logo: unknown company art remains a branded text monogram.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createTransport}=require('./ipo-http');
const {flightObjects}=require('./ipo-sources');
const catalog=require('./reference-catalog');
const css='<style id="company-identity-logos">.ipo-company-mark{width:42px;height:42px;min-width:42px;flex:0 0 42px;display:inline-grid;place-items:center;border-radius:50%;overflow:hidden;background:#f2f5f7;border:1px solid #e8ecef;color:#445967;vertical-align:middle}.ipo-company-mark img{display:block;width:100%;height:100%;object-fit:contain;background:white}.ipo-company-mark img[hidden],.ipo-company-mark [hidden]{display:none!important}.ipo-company-monogram{display:grid;place-items:center;width:100%;height:100%;font-size:12px;font-weight:750;letter-spacing:-.6px;white-space:nowrap;color:#4c6070;background:linear-gradient(140deg,#eef4f6,#e1e9ec)}.ipo-company-monogram .company-logo-fallback{font:inherit;color:inherit;white-space:nowrap}.ipo-entry-card>.ipo-company-mark,.ipo-side-card>.ipo-company-mark{margin:0!important}.ipo-volume-item>.ipo-company-mark{width:40px;height:40px;min-width:40px;flex-basis:40px}.ipo-preparing-card .ipo-company-mark{width:50px;height:50px;margin:5px auto 13px}.ipo-spotlight-card .ipo-company-mark{width:36px;height:36px}.ipo-company-page .ipo-company-mark{width:58px;height:58px;margin-right:16px}.ipo-company-header-identity{display:flex;gap:15px;align-items:center}.ipo-company-header-identity h1{margin:0}.detail-identity .ipo-company-mark,.rich-stock-top .ipo-company-mark{width:50px;height:50px;flex-basis:50px}.ipo-company-mark[data-stock-code]:hover{border-color:#d3dce0}@media(max-width:780px){.ipo-company-page .ipo-company-mark{width:46px;height:46px;flex-basis:46px}} </style>';
const FILE=process.env.STOCK_LOGO_CACHE_PATH||'/data/stock-logo-registry.json';
const IMAGES=process.env.STOCK_LOGO_IMAGES_DIR||'/data/company-logos';
const RECHECK=14*24*3600000,RETRY=24*3600000;
const CODE=/^[A-Z0-9]{6}$/;
const OWN_CODE=/^[A-Z0-9_-]{3,32}$/;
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
function createStore({filename=FILE,imageDir=IMAGES,transport=createTransport(),now=Date.now}={}){
 let loaded=false,records=new Map(),inflight=new Map(),binaryJobs=new Map(),timer=null;
 function load(){if(loaded)return;loaded=true;try{const v=JSON.parse(fs.readFileSync(filename,'utf8'));if(v.version===1&&v.records)records=new Map(Object.entries(v.records).filter(([code,item])=>OWN_CODE.test(code)&&item&&typeof item==='object'))}catch(e){if(e.code!=='ENOENT')console.warn('[stock-logos] read failed',e.message)}}
 function persist(){try{fs.mkdirSync(path.dirname(filename),{recursive:true});const target=filename+'.'+process.pid+'.tmp';fs.writeFileSync(target,JSON.stringify({version:1,records:Object.fromEntries([...records].slice(-4000))}),{mode:0o600});fs.renameSync(target,filename);return true}catch(e){console.warn('[stock-logos] save failed',e.message);return false}}
 function set(code,name,url,source='manual'){load();code=String(code||'').toUpperCase();const checked=safeUrl(url);if(!OWN_CODE.test(code)||!checked)throw Error('Invalid logo code or URL');records.set(code,{name:String(name||''),url:checked,source,updatedAt:new Date(now()).toISOString(),checkedAt:now()});persist();return records.get(code)}
 function validateUpload(bytes,declaredType=''){
  if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>800000)throw Error('로고 이미지는 800KB 이하로 선택해 주세요.');
  const type=identify(bytes);
  if(!type)throw Error('PNG, JPG, WEBP, GIF 이미지 파일만 등록할 수 있습니다.');
  if(declaredType&&!['image/png','image/jpeg','image/webp','image/gif','application/octet-stream'].includes(declaredType))throw Error('지원하지 않는 이미지 파일 형식입니다.');
  return type;
 }
 function upload(code,name,bytes,mime=''){
  load();code=String(code||'').toUpperCase();
  if(!OWN_CODE.test(code))throw Error('종목코드가 올바르지 않습니다.');
  const type=validateUpload(bytes,mime);
  const digest=crypto.createHash('sha256').update(bytes).digest('hex'),local='local:'+digest;
  fs.mkdirSync(imageDir,{recursive:true});
  const filename=path.join(imageDir,code+'-'+crypto.createHash('sha256').update(local).digest('hex').slice(0,18)+'.'+type.ext);
  const tmp=filename+'.'+process.pid+'.tmp';
  fs.writeFileSync(tmp,bytes,{mode:0o600});fs.renameSync(tmp,filename);
  records.set(code,{name:String(name||''),url:local,source:'upload',updatedAt:new Date(now()).toISOString(),checkedAt:now()});
  if(!persist())throw Error('이미지 저장정보를 기록하지 못했습니다.');
  return '/api/company-logo/'+code;
 }
 function observePage(code,name,html){
  load();code=String(code||'').toUpperCase();if(!CODE.test(code)||full.has(code))return null;
  const old=records.get(code);if(old?.url&&safeUrl(old.url))return old.url;
  const url=logoFromPublicPage(html,name);if(url){records.set(code,{name:String(name||''),url,source:'public_stock_page',checkedAt:now(),updatedAt:new Date(now()).toISOString()});persist();return url}
  return null;
 }
 function get(code,name){load();code=String(code||'').toUpperCase();if(!OWN_CODE.test(code))return null;const v=records.get(code),seed=full.get(code);
 if(v?.source==='upload'&&/^local:[a-f0-9]{64}$/.test(v.url||''))return '/api/company-logo/'+code;
 if(v?.source==='manual'&&safeUrl(v.url))return v.url;
 if(seed&&safeUrl(seed.url))return seed.url;
 return safeUrl(v?.url);
 }
 
 function getImageFile(code,url){
  const digest=crypto.createHash('sha256').update(url).digest('hex').slice(0,18);
  const stem=String(code).toUpperCase()+'-'+digest;
  for(const ext of ['png','jpg','webp','gif']){
   const filepath=path.join(imageDir,stem+'.'+ext);
   if(fs.existsSync(filepath))return {path:filepath,mime:{png:'image/png',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif'}[ext]};
  }
  return null;
 }
 function identify(bytes){
  if(bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return {ext:'png',mime:'image/png'};
  if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return {ext:'jpg',mime:'image/jpeg'};
  if(bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return {ext:'webp',mime:'image/webp'};
  if(bytes.length>=6&&/^GIF8[79]a$/.test(bytes.toString('ascii',0,6)))return {ext:'gif',mime:'image/gif'};
  return null;
 }
 async function resolveImage(code,url){
  const cached=getImageFile(code,url);if(cached)return cached;
  if(binaryJobs.has(code))return binaryJobs.get(code);
  const work=(async()=>{
   const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(7500),headers:{'Accept':'image/png,image/jpeg,image/webp,image/gif'}});
   if(!response.ok||response.status>=300||!/^image\/(?:png|jpeg|webp|gif)/i.test(response.headers.get('content-type')||''))throw Error('Logo image is unavailable');
   const declared=Number(response.headers.get('content-length')||0);
   if(declared>800000)throw Error('Logo image too large');
   const reader=response.body.getReader(),parts=[];let bytes=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>800000)throw Error('Logo image too large');parts.push(Buffer.from(value))}}finally{reader.releaseLock()}
   const buffer=Buffer.concat(parts),kind=identify(buffer);
   if(!kind)throw Error('Logo image type is not permitted');
   fs.mkdirSync(imageDir,{recursive:true});
   const filename=path.join(imageDir,code+'-'+crypto.createHash('sha256').update(url).digest('hex').slice(0,18)+'.'+kind.ext);
   const temp=filename+'.'+process.pid+'.tmp';
   fs.writeFileSync(temp,buffer,{mode:0o600});fs.renameSync(temp,filename);
   return {path:filename,mime:kind.mime};
  })();
  binaryJobs.set(code,work);try{return await work}finally{binaryJobs.delete(code)}
 }
 async function serve(req,res,code){
  const url=get(code);if(!url){res.writeHead(404,{'Cache-Control':'public,max-age=300','X-Content-Type-Options':'nosniff'});return res.end()}
  try{
   const record=records.get(String(code).toUpperCase());
   const image=record?.source==='upload'?getImageFile(code,record.url):await resolveImage(code,url);
   if(!image)throw Error('Uploaded image not found');
   const bytes=fs.readFileSync(image.path);
   res.writeHead(200,{'Content-Type':image.mime,'Content-Length':bytes.length,'Cache-Control':'public,max-age=86400','X-Content-Type-Options':'nosniff'});
   return res.end(req.method==='HEAD'?undefined:bytes);
  }catch(e){console.warn('[stock-logos] image unavailable',code,String(e.message).slice(0,90));res.writeHead(404,{'Cache-Control':'public,max-age=300','X-Content-Type-Options':'nosniff'});return res.end()}
 }

 function icon(code,name,{cssClass='ipo-company-mark'}={}){
  const url=get(code,name),label=String(name||'기업'),isUploaded=url?.startsWith('/api/company-logo/');
  const escaped=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','"':'&quot;','"':'&#39;'}[c]));
  const initials=fallback(label);
  return '<span class="'+escaped(cssClass)+'" data-stock-code="'+escaped(code)+'">'+
   (url?'<img src="'+(isUploaded||url.toLowerCase().includes('.svg')?escaped(url):'/api/company-logo/'+escaped(code))+'" data-source="'+escaped(url)+'" alt="" loading="lazy" decoding="async" onerror="if(!this.dataset.retried&&this.dataset.source.startsWith(\'https://\')){this.dataset.retried=\'1\';this.src=this.dataset.source}else{this.hidden=true;this.nextElementSibling.hidden=false}"><span hidden class="ipo-company-monogram">'+initials+'</span>':'<span class="ipo-company-monogram">'+initials+'</span>')+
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
  const scan=async()=>{load();const items=ipoProvider().filter(x=>CODE.test(String(x.code||''))&&x.company&&!get(x.code,x.company)&&(!records.get(String(x.code).toUpperCase())?.checkedAt||now()-records.get(String(x.code).toUpperCase()).checkedAt>=RETRY)).slice(0,12);for(const r of items)await discover(r.code,r.company);let warmed=0;for(const r of ipoProvider().filter(x=>CODE.test(String(x.code||''))&&x.company&&get(x.code,x.company)).slice(0,8)){try{const url=get(r.code,r.company);if(!url.toLowerCase().includes('.svg')){await resolveImage(r.code,url);warmed++}}catch(e){console.warn('[stock-logos] precache',r.code,String(e.message).slice(0,70))}}console.info('[stock-logos] '+JSON.stringify({event:'batch',attempted:items.length,cached:warmed,...status()}))};
  const first=setTimeout(()=>scan().catch(e=>console.warn('[stock-logos]',e.message)),25000);first.unref();
  timer=setInterval(()=>scan().catch(e=>console.warn('[stock-logos]',e.message)),30*60000);timer.unref();
 }
 function stop(){if(timer)clearInterval(timer);timer=null}
 return {get,icon,set,serve,upload,validateUpload,observePage,discover,status,start,stop};
}
let shared;
const current=()=>shared||(shared=createStore());
module.exports={css,createStore,logoFromPublicPage,initial,fallback,get:(c,n)=>current().get(c,n),icon:(c,n,o)=>current().icon(c,n,o),serve:(q,r,c)=>current().serve(q,r,c),upload:(c,n,b,m)=>current().upload(c,n,b,m),validateUpload:(b,m)=>current().validateUpload(b,m),set:(c,n,u,s)=>current().set(c,n,u,s),observePage:(c,n,h)=>current().observePage(c,n,h),discover:(c,n)=>current().discover(c,n),status:()=>current().status(),start:p=>current().start(p)};
