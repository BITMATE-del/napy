'use strict';
const fs=require('node:fs'),path=require('node:path');
const FILE=process.env.FOOTER_SETTINGS_PATH||'/data/footer-settings.json';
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
  const url=safeUrl(result[field]);if(url===null)throw Error('이미지/인증 주소는 HTTPS 주소만 입력해 주세요.');
  result[field]=url;
 }
 for(const k of ['brandImageUrl','accreditationImageUrl'])if(result[k]&&!/\.(?:png|jpe?g|webp)(?:\?|$)/i.test(result[k]))throw Error('로고·인증 이미지는 PNG, JPG, WEBP 형식만 등록해 주세요.');
 if(result.brandMark.length>2)throw Error('브랜드 마크는 2글자 이내로 설정해 주세요.');
 return result;
}
function createStore(filename=FILE){
 let state=null;
 function load(){if(state)return state;try{state=validate({...DEFAULTS,...JSON.parse(fs.readFileSync(filename,'utf8'))})}catch(e){if(e.code!=='ENOENT')console.warn('[footer-settings] fallback',e.message);state={...DEFAULTS}}return state}
 function save(input){const updated=validate(input);fs.mkdirSync(path.dirname(filename),{recursive:true});const tmp=filename+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(updated),{mode:0o600});fs.renameSync(tmp,filename);state=updated;return state}
 return {load,save};
}
const store=createStore();
function publicFooter(){
 const v=store.load();
 const company=[v.companyName,v.representative&&'대표 '+v.representative,v.registration&&'사업자등록번호 '+v.registration,v.phone&&'고객센터 '+v.phone].filter(Boolean);
 const row=company.length?'<div class="footer-company-details">'+company.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>':'';
 const address=v.address?'<div class="footer-company-address">'+esc(v.address)+'</div>':'';
 const copyright=v.copyright?esc(v.copyright):'© '+esc(v.brandName);
 const badge=v.accreditationTitle&&(v.accreditationUrl||v.accreditationImageUrl)?'<div class="footer-accreditation">'+(v.accreditationUrl?'<a href="'+esc(v.accreditationUrl)+'" rel="noopener noreferrer" target="_blank">':'<div class="footer-accreditation-static">')+(v.accreditationImageUrl?'<img src="'+esc(v.accreditationImageUrl)+'" alt="" loading="lazy">':'')+'<span>'+esc(v.accreditationTitle)+'</span>'+(v.accreditationUrl?'</a>':'</div>')+'</div>':'';
 const mark=v.brandImageUrl?'<img class="footer-brand-image" src="'+esc(v.brandImageUrl)+'" alt="" loading="lazy" onerror="this.hidden=true">':v.brandMark?'<span class="footer-brand-emblem" aria-hidden="true">'+esc(v.brandMark)+'</span>':'';
 return '<footer class="footer reference-footer" role="contentinfo"><div class="reference-footer-inner"><div class="footer-logo-column"><a href="/" class="footer-brand-identity" aria-label="홈으로 이동">'+mark+'<span class="footer-brand-name">'+esc(v.brandName)+'</span></a></div><div class="reference-footer-body">'+'<nav class="footer-links" aria-label="하단 메뉴">'+NAV.map((_,i)=>{const label=v['nav'+(i+1)+'Label'],url=v['nav'+(i+1)+'Url'];return label&&url?'<a href="'+esc(url)+'"'+(url.startsWith('https://')?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(label)+'</a>':''}).join('')+'</nav>'+''+row+address+'<div class="reference-footer-copyright">'+copyright+'</div></div><div class="reference-footer-side">'+badge+'</div></div></footer>';
}
function adminView(csrf='',error=''){
 const v=store.load();
 const labels={brandName:'푸터 로고명',brandMark:'원형 로고 문자 (최대 2글자)',brandImageUrl:'브랜드 로고 이미지 주소',companyName:'회사명',representative:'대표자명',registration:'사업자등록번호',phone:'고객센터 번호',address:'회사 주소',copyright:'저작권 표기',accreditationTitle:'인증/등록 표시 문구',accreditationUrl:'인증 정보 연결 주소',accreditationImageUrl:'인증 배지 이미지 주소',...Object.fromEntries(navFields.map(k=>[k, '하단 메뉴 '+k.match(/nav(\d+)/)[1]+(k.endsWith('Label')?' 이름':' 주소')]))};
 const fieldsHtml=fields.map(key=>'<label class="footer-edit-field"><span>'+labels[key]+'</span><input type="text" name="'+key+'" maxlength="'+(key==='address'?250:key.includes('Url')?500:110)+'" value="'+esc(v[key])+'" placeholder="'+(key==='companyName'?'사업자명 등록':key==='accreditationTitle'?'확인된 등록·인증 정보만 입력':'')+'"></label>').join('');
 return '<div class="auth-admin footer-admin"><nav class="sec-menu"><a href="/ADMIN">회원관리</a><a href="/ADMIN/securities">종목관리</a><a href="/ADMIN/footer-settings">푸터 설정</a></nav><h1>홈페이지 푸터 편집</h1><p>원본과 같은 3열 레이아웃을 유지하면서 왼쪽 로고·중앙 회사정보·우측 인증 영역을 수정할 수 있습니다. 입력하지 않은 항목은 홈페이지에 표시하지 않습니다.</p>'+(error?'<p class="auth-error">'+esc(error)+'</p>':'')+'<form action="/ADMIN/footer-settings" method="post"><input type="hidden" name="_csrf" value="'+esc(csrf)+'"><div class="footer-edit-fields">'+fieldsHtml+'</div><button class="footer-edit-save" type="submit">저장 후 사이트 반영</button></form><p class="footer-edit-alert">원본 기업의 사업자정보·금융위원회 인증을 자사 정보처럼 게시하지 마세요. 실제 등록 내용만 공개됩니다.</p></div><style>.footer-admin{max-width:1080px}.footer-edit-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:25px 0}.footer-edit-field{display:grid;gap:7px;font-size:13px;color:#59646f}.footer-edit-field input{width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #d9dfe3;border-radius:5px;background:white;color:#1c2730;font:inherit}.footer-edit-save{background:#18242c;color:#fff;border:none;border-radius:6px;padding:12px 24px;font-weight:650;cursor:pointer}.footer-edit-alert{font-size:12px;color:#89939b;line-height:1.7;margin-top:20px}@media(max-width:700px){.footer-edit-fields{grid-template-columns:1fr}}</style>';
}
const css=`<style id="editable-footer-fidelity">
.reference-footer .footer-brand-image{width:26px;height:26px;object-fit:contain;flex:0 0 26px}.reference-footer .footer-company-details{display:flex;flex-wrap:wrap;align-items:center;gap:0;margin:0 0 9px!important;color:#9ca5ad!important;font-size:12px;line-height:1.65}
.reference-footer .footer-company-details span{display:inline-block;white-space:nowrap;color:#9ca5ad!important}
.reference-footer .footer-company-details span+span:before{content:"";display:inline-block;height:11px;width:1px;background:#cbd1d5;margin:0 12px;vertical-align:-1px}
.reference-footer .footer-company-address{font-size:12px;color:#9ca5ad!important;line-height:1.6;margin:0 0 4px!important}
.reference-footer .reference-footer-copyright{font-size:12px;color:#6f777d!important;font-weight:650;line-height:1.5}
.reference-footer .reference-footer-side{display:flex!important;justify-content:flex-end!important}
.reference-footer .footer-accreditation{width:245px;max-width:100%;background:#fff;border:1px solid #e4e7e9;min-height:46px;display:flex;align-items:center;justify-content:center}
.reference-footer .footer-accreditation a,.reference-footer .footer-accreditation-static{display:flex;align-items:center;justify-content:center;gap:8px;padding:6px 10px;font-size:12px;color:#40484f!important;text-decoration:none;line-height:1.3;text-align:center;font-weight:630}
.reference-footer .footer-accreditation img{width:32px;height:32px;object-fit:contain;flex:0 0 32px}
@media(max-width:750px){.reference-footer .reference-footer-side{display:block!important}.reference-footer .footer-company-details span+span:before{margin:0 8px}}
</style>`;
module.exports={css,createStore,store,publicFooter,adminView,validate};
