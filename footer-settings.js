'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const FILE=process.env.FOOTER_SETTINGS_PATH||'/data/footer-settings.json';
const ASSET_DIR=process.env.FOOTER_ASSET_DIR||'/data/footer-assets';
const NAV=[['이용약관','/terms'],['서비스 운영정책','/policy'],['개인정보처리방침','/privacy'],['투자 유의 안내','/service/guide'],['회사소개','/company'],['채용공고','/careers']];
const navFields=NAV.flatMap((_,i)=>['nav'+(i+1)+'Label','nav'+(i+1)+'Url']);
const fields=['brandName','brandMark','brandImageUrl','companyName','representative','registration','phone','address','copyright','accreditationTitle','accreditationUrl','accreditationImageUrl',...navFields];
const DEFAULTS={brandName:'비상장',brandMark:'B',brandImageUrl:'',companyName:'',representative:'',registration:'',phone:'',address:'',copyright:'',accreditationTitle:'',accreditationUrl:'',accreditationImageUrl:'',...Object.fromEntries(NAV.flatMap(([label,url],i)=>[['nav'+(i+1)+'Label',label],['nav'+(i+1)+'Url',url]]))};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
function safeUrl(value){
 const text=String(value||'').trim();if(!text)return '';
 try{const u=new URL(text);if(u.protocol!=='https:'||u.username||u.password)return null;return u.href}catch{return null}
}
function safeLink(value){const url=String(value||'').trim();if(!url)return '';if(/^\/(?!\/)[a-zA-Z0-9/_?&=%#.-]*$/.test(url))return url;return safeUrl(url)}
function validate(o={}){
 const result={};for(const field of fields){
  const value=String(o[field]??'').trim();
  if(value.length>(field==='address'?250:field.includes('Url')?500:110))throw Error(field+' 입력값이 너무 깁니다.');
  if(/[\u0000-\u001f\u007f]/.test(value))throw Error(field+' 입력값이 올바르지 않습니다.');
  result[field]=value;
 }
 for(const field of navFields.filter(x=>x.endsWith('Url'))){const url=safeLink(result[field]);if(url===null)throw Error('메뉴 연결주소가 올바르지 않습니다.');result[field]=url}
 for(const field of ['brandImageUrl','accreditationUrl','accreditationImageUrl']){
  const url=safeUrl(result[field]);if(url===null&&!((field==='brandImageUrl'&&result[field]==='/api/footer-asset/brand')||(field==='accreditationImageUrl'&&result[field]==='/api/footer-asset/badge')))throw Error('이미지/인증 주소는 HTTPS 주소만 입력해 주세요.');
  result[field]=url===null?result[field]:url;
 }
 for(const k of ['brandImageUrl','accreditationImageUrl'])if(result[k]&&!result[k].startsWith('/api/footer-asset/')&&!/\.(?:png|jpe?g|webp)(?:\?|$)/i.test(result[k]))throw Error('로고·인증 이미지는 PNG, JPG, WEBP 형식만 등록해 주세요.');
 if(result.brandMark.length>2)throw Error('브랜드 마크는 2글자 이내로 설정해 주세요.');
 return result;
}
function createStore(filename=FILE){
 let state=null;
 function load(){if(state)return state;try{state=validate({...DEFAULTS,...JSON.parse(fs.readFileSync(filename,'utf8'))})}catch(e){if(e.code!=='ENOENT')console.warn('[footer-settings] fallback',e.message);state={...DEFAULTS}}return state}
 function save(input){const updated=validate(input);fs.mkdirSync(path.dirname(filename),{recursive:true});const tmp=filename+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(updated),{mode:0o600});fs.renameSync(tmp,filename);state=updated;return state}
 return {load,save};
}
function imageType(bytes){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>819200)throw Error('로고 파일은 800KB 이하로 등록해 주세요.');
 if(bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return {ext:'png',mime:'image/png'};
 if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return {ext:'jpg',mime:'image/jpeg'};
 if(bytes.length>=12&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP')return {ext:'webp',mime:'image/webp'};
 throw Error('PNG · JPG · WEBP 이미지만 업로드할 수 있습니다.');
}
function saveAsset(kind,bytes,dir=ASSET_DIR){
 if(!['brand','badge'].includes(kind))throw Error('이미지 종류가 올바르지 않습니다.');
 const {ext}=imageType(bytes);
 fs.mkdirSync(dir,{recursive:true});
 const hash=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,22);
 const name=kind+'-'+hash+'.'+ext,pathName=path.join(dir,name),temp=pathName+'.'+process.pid+'.tmp';
 fs.writeFileSync(temp,bytes,{mode:0o600});fs.renameSync(temp,pathName);
 const pointer=path.join(dir,kind+'.json'),ptrTmp=pointer+'.'+process.pid+'.tmp';
 fs.writeFileSync(ptrTmp,JSON.stringify({name}),{mode:0o600});fs.renameSync(ptrTmp,pointer);
 return '/api/footer-asset/'+kind;
}
function serveAsset(req,res,kind,dir=ASSET_DIR){
 if(!['brand','badge'].includes(kind)){res.writeHead(404);return res.end()}
 try{
  const data=JSON.parse(fs.readFileSync(path.join(dir,kind+'.json'),'utf8'));
  if(!/^(?:brand|badge)-[a-f0-9]{22}\.(?:png|jpg|webp)$/.test(data.name))throw Error('Invalid asset');
  const b=fs.readFileSync(path.join(dir,data.name)),type=imageType(b);
  res.writeHead(200,{'Content-Type':type.mime,'Content-Length':b.length,'Cache-Control':'public,max-age=3600','X-Content-Type-Options':'nosniff'});
  return res.end(req.method==='HEAD'?undefined:b);
 }catch{res.writeHead(404,{'Cache-Control':'no-store'});return res.end()}
}
const store=createStore();
function publicFooter(){
 const v=store.load();
 const company=[v.companyName,v.representative&&'대표 '+v.representative,v.registration&&'사업자등록번호 '+v.registration,v.phone&&'고객센터 '+v.phone].filter(Boolean);
 const row=company.length?'<div class="footer-company-details">'+company.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>':'';
 const address=v.address?'<span class="footer-company-address">'+esc(v.address)+'</span>':'';
 const copyright=esc(v.copyright);

 const imageLogo=!!v.brandImageUrl;
 const hasBadge=!!(v.accreditationImageUrl||v.accreditationTitle);
 const badge=hasBadge?'<aside class="reference-footer-side"><div class="footer-accreditation">'+(v.accreditationUrl?'<a href="'+esc(v.accreditationUrl)+'" target="_blank" rel="noopener noreferrer">':'<span class="footer-accreditation-static">')+(v.accreditationImageUrl?'<img src="'+esc(v.accreditationImageUrl)+'" alt="" loading="lazy">':'')+(v.accreditationTitle?'<span>'+esc(v.accreditationTitle)+'</span>':'')+(v.accreditationUrl?'</a>':'</span>')+'</div></aside>':'';
 const mark=imageLogo?'<img class="footer-brand-image" src="'+esc(v.brandImageUrl)+'" alt="'+esc(v.brandName)+'" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="footer-brand-upload-fallback" hidden>'+esc(v.brandName)+'</span>':v.brandMark?'<span class="footer-brand-emblem" aria-hidden="true">'+esc(v.brandMark)+'</span>':'';
 return '<footer class="footer reference-footer'+(hasBadge?' has-footer-badge':'')+'" role="contentinfo"><div class="reference-footer-inner"><div class="footer-logo-column"><a href="/" class="footer-brand-identity" aria-label="홈으로 이동">'+mark+(imageLogo?'':'<span class="footer-brand-name">'+esc(v.brandName)+'</span>')+'</a></div><div class="reference-footer-body">'+'<nav class="footer-links" aria-label="하단 메뉴">'+NAV.map((_,i)=>{const label=v['nav'+(i+1)+'Label'],url=v['nav'+(i+1)+'Url'];return label&&url?'<a href="'+esc(url)+'"'+(url.startsWith('https://')?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(label)+'</a>':''}).join('')+'</nav>'+''+row+'<div class="footer-company-second-row">'+address+(v.copyright?'<span class="reference-footer-copyright">'+copyright+'</span>':'')+'</div></div>'+badge+'</div></footer>';
}
function adminView(csrf='',error=''){
 const v=store.load();
 const labels={brandName:'푸터 로고명',brandMark:'원형 로고 문자 (최대 2글자)',brandImageUrl:'브랜드 로고 이미지 주소',companyName:'회사명',representative:'대표자명',registration:'사업자등록번호',phone:'고객센터 번호',address:'회사 주소',copyright:'저작권 표기',accreditationTitle:'인증/등록 표시 문구',accreditationUrl:'인증 정보 연결 주소',accreditationImageUrl:'인증 배지 이미지 주소',...Object.fromEntries(navFields.map(k=>[k, '하단 메뉴 '+k.match(/nav(\d+)/)[1]+(k.endsWith('Label')?' 이름':' 주소')]))};
 const currentImage=v.brandImageUrl?'<div class="footer-edit-preview"><img src="'+esc(v.brandImageUrl)+'" alt="현재 푸터 로고" loading="lazy" onerror="this.hidden=true"><small>현재 등록된 로고</small></div>':'<div class="footer-edit-preview"><small>등록된 로고 이미지 없음</small></div>'; 
const fieldsHtml=fields.filter(key=>!key.startsWith('accreditation')&&key!=='brandImageUrl').map(key=>'<label class="footer-edit-field"><span>'+labels[key]+'</span><input type="text" name="'+key+'" maxlength="'+(key==='address'?250:key.includes('Url')?500:110)+'" value="'+esc(v[key])+'" placeholder="'+(key==='companyName'?'사업자명 등록':key==='accreditationTitle'?'확인된 등록·인증 정보만 입력':'')+'"></label>').join('');
 return '<div class="auth-admin footer-admin"><nav class="sec-menu"><a href="/ADMIN">회원관리</a><a href="/ADMIN/securities">종목관리</a><a href="/ADMIN/footer-settings">푸터 설정</a></nav><h1>홈페이지 푸터 편집</h1><p>로고 이미지와 회사정보를 직접 입력하세요. 비어 있는 항목은 홈페이지에 표시되지 않습니다.</p>'+(error?'<p class="auth-error">'+esc(error)+'</p>':'')+'<form action="/ADMIN/footer-settings" method="post" enctype="multipart/form-data"><input type="hidden" name="_csrf" value="'+esc(csrf)+'"><div class="footer-edit-fields">'+fieldsHtml+'</div><div class="footer-edit-image">'+currentImage+'<div class="footer-edit-fields"><label class="footer-edit-field"><span>푸터 로고 이미지 변경 (파일 찾기)</span><input type="file" name="footerBrandFile" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg"><small>PNG·JPG·WEBP / 최대 800KB · 파일을 선택하지 않으면 기존 로고 유지</small></label></div></div><button class="footer-edit-save" type="submit">저장 후 사이트 반영</button></form><p class="footer-edit-alert">푸터 로고와 회사정보는 저장 후 홈페이지에 적용됩니다.</p></div><style>.footer-admin{max-width:1080px}.footer-edit-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:25px 0}.footer-edit-field{display:grid;gap:7px;font-size:13px;color:#59646f}.footer-edit-field input{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #d9dfe3;border-radius:5px;background:white;color:#1c2730;font:inherit}.footer-edit-image{display:grid;grid-template-columns:180px 1fr;gap:18px;align-items:center;padding:18px;background:#fafcfd;border:1px solid #e4e9ed;border-radius:8px;margin:18px 0}.footer-edit-preview{height:74px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px;border:1px dashed #d9e0e5;border-radius:6px;background:#fff;color:#89949c;font-size:12px}.footer-edit-preview img{max-height:48px;max-width:150px;object-fit:contain}.footer-edit-image .footer-edit-field small{font-size:12px;color:#89939b}.footer-edit-image input[type=file]{height:auto;border:0;padding:10px 0}.footer-edit-save{background:#18242c;color:#fff;border:none;border-radius:6px;padding:12px 24px;font-weight:650;cursor:pointer}.footer-edit-alert{font-size:12px;color:#89939b;line-height:1.7;margin-top:20px}@media(max-width:700px){.footer-edit-fields{grid-template-columns:1fr}.footer-edit-image{grid-template-columns:1fr}}</style>';
}
const css=`<style id="editable-footer-fidelity">
.reference-footer .footer-brand-image{width:118px!important;max-width:118px!important;height:27px!important;object-fit:contain!important;object-position:left center!important;flex:0 0 118px!important;display:block!important}
.reference-footer .footer-brand-identity{width:auto!important;min-height:27px!important;height:auto!important;display:inline-flex!important;align-items:center!important;gap:5px!important;margin-top:0!important}
.reference-footer .footer-brand-upload-fallback[hidden]{display:none!important}
.reference-footer .footer-brand-upload-fallback{font-size:17px;font-weight:780;color:#11191e}
.reference-footer .footer-brand-emblem{width:20px!important;height:20px!important;flex:0 0 20px!important;font-size:12px!important}
.reference-footer .footer-brand-name{font-size:16px!important;font-weight:780!important;letter-spacing:-.65px!important}
.reference-footer .footer-accreditation-placeholder{width:250px!important;height:49px!important;min-height:49px!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:11px!important;background:#fff!important;border:1px solid #e3e6e9!important}
.reference-footer .footer-badge-visual{width:31px;height:31px;flex:0 0 31px;border:5px solid #dbe3e8;border-top-color:#bdccd7;border-radius:50%;display:block;box-sizing:border-box}
.reference-footer .footer-badge-bars{display:flex;flex-direction:column;gap:7px;width:157px}
.reference-footer .footer-badge-bars i{display:block;background:#e6eaed;height:7px;border-radius:2px;width:100%}
.reference-footer .footer-badge-bars i:last-child{width:75%}
.reference-footer .footer-company-details,.reference-footer .footer-company-address{min-height:20px!important}
.reference-footer .footer-company-details{display:flex;flex-wrap:wrap;align-items:center;gap:0;margin:0 0 9px!important;color:#9ca5ad!important;font-size:12px;line-height:1.65}
.reference-footer .footer-company-details span{display:inline-block;white-space:nowrap;color:#9ca5ad!important}
.reference-footer .footer-company-details span+span:before{content:"";display:inline-block;height:11px;width:1px;background:#cbd1d5;margin:0 12px;vertical-align:-1px}
.reference-footer .footer-company-address{font-size:12px;color:#9ca5ad!important;line-height:1.6;margin:0 0 4px!important}
.reference-footer .reference-footer-copyright{font-size:12px;color:#6f777d!important;font-weight:650;line-height:1.5}
.reference-footer .reference-footer-side{display:flex!important;justify-content:flex-end!important}
.reference-footer .footer-accreditation{width:245px;max-width:100%;background:#fff;border:1px solid #e4e7e9;min-height:46px;display:flex;align-items:center;justify-content:center}
.reference-footer .footer-accreditation a,.reference-footer .footer-accreditation-static{display:flex;align-items:center;justify-content:center;gap:8px;padding:6px 10px;font-size:12px;color:#40484f!important;text-decoration:none;line-height:1.3;text-align:center;font-weight:630}
.reference-footer .footer-accreditation img{width:32px;height:32px;object-fit:contain;flex:0 0 32px}
@media(max-width:750px){.reference-footer .reference-footer-side{display:block!important}.reference-footer .footer-company-details span+span:before{margin:0 8px}}

.reference-footer .footer-company-second-row{display:flex!important;align-items:center!important;gap:9px!important;flex-wrap:wrap!important;margin-top:0!important}
.reference-footer .footer-company-address{display:inline!important;white-space:normal!important;margin:0!important}
.reference-footer .reference-footer-copyright{display:inline!important;margin:0!important}
.reference-footer .footer-company-details-placeholder{display:flex!important;align-items:center!important;gap:12px!important;height:20px!important;margin-bottom:5px!important;opacity:.55!important}
.reference-footer .footer-company-details-placeholder i,.reference-footer .footer-address-placeholder{display:inline-block!important;height:7px!important;background:#e0e5e9!important;border-radius:2px!important}
.reference-footer .footer-company-details-placeholder i:nth-child(1){width:108px}
.reference-footer .footer-company-details-placeholder i:nth-child(2){width:78px}
.reference-footer .footer-company-details-placeholder i:nth-child(3){width:136px}
.reference-footer .footer-company-details-placeholder i:nth-child(4){width:100px}
.reference-footer .footer-address-placeholder{width:262px;flex:0 0 262px;opacity:.55}
@media(max-width:750px){.reference-footer .footer-company-details-placeholder{gap:7px!important}.reference-footer .footer-company-details-placeholder i{max-width:23%!important}.reference-footer .footer-address-placeholder{max-width:60%}}
</style>`;
module.exports={css,createStore,store,publicFooter,adminView,validate,imageType,saveAsset,serveAsset};
