const memberPage=require('./member-mypage');
const referenceCatalog=require('./reference-catalog');
const securities=require('./securities');
const standaloneAdmin=require('./admin-shell');
const ipoEngine=require('./ipo-engine');
const ipoAdmin=require('./ipo-admin');
const stockCatalog=require('./stock-catalog-engine').getCatalog();
const companyLogos=require('./stock-company-logos');
const footerSettings=require('./footer-settings');
const policyContent=require('./policy-content');
const getStockEnrichment=()=>require('./stock-enrichment-engine').getEngine();
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const FILE=process.env.AUTH_DATA_PATH||'/data/members.json.aes';
const KEY=process.env.AUTH_DATA_KEY||'';
const ADMIN_PASSWORD=process.env.ADMIN_BOOTSTRAP_PASSWORD||'';
const BROKERS=['키움증권','미래에셋증권','한국투자증권','NH투자증권','삼성증권','KB증권','신한투자증권','대신증권','하나증권','메리츠증권','유안타증권','교보증권','한화투자증권','토스증권','카카오페이증권','IBK투자증권','SK증권','현대차증권','DB증권','LS증권','BNK투자증권','iM증권','신영증권','부국증권','케이프투자증권'];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd=(n=24)=>crypto.randomBytes(n).toString('hex');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const hash=(p,s=rnd(16))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
function verify(password,value){const [salt,h]=String(value||'').split(':');if(!/^[a-f0-9]{32}$/.test(salt||'')||!/^[a-f0-9]{128}$/.test(h||''))return false;return crypto.timingSafeEqual(crypto.scryptSync(password,salt,64),Buffer.from(h,'hex'))}
function encrypt(obj){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',Buffer.from(KEY,'hex'),iv);const ciphertext=Buffer.concat([c.update(JSON.stringify(obj)),c.final()]);return JSON.stringify({iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),body:ciphertext.toString('base64')})}
function decrypt(contents){const obj=JSON.parse(contents),d=crypto.createDecipheriv('aes-256-gcm',Buffer.from(KEY,'hex'),Buffer.from(obj.iv,'base64'));d.setAuthTag(Buffer.from(obj.tag,'base64'));return JSON.parse(Buffer.concat([d.update(Buffer.from(obj.body,'base64')),d.final()]).toString('utf8'))}
const configured=()=>/^[a-f0-9]{64}$/i.test(KEY)&&ADMIN_PASSWORD.length>=12;
function save(db){fs.mkdirSync(path.dirname(FILE),{recursive:true,mode:0o700});const temp=FILE+'.'+rnd(6);fs.writeFileSync(temp,encrypt(db),{mode:0o600,flag:'wx'});fs.renameSync(temp,FILE)}
function load(){if(!configured())throw Error('Auth configuration missing');if(fs.existsSync(FILE))return decrypt(fs.readFileSync(FILE,'utf8'));const db={users:[{id:rnd(12),username:'admin',pass:hash(ADMIN_PASSWORD),name:'관리자',dob:'',phone:'',broker:'',account:'',role:'admin',status:'active',created:new Date().toISOString()}],sessions:[],logs:[]};save(db);return db}
function audit(db,actor,action,target){db.logs.unshift({at:new Date().toISOString(),actor,action,target});db.logs=db.logs.slice(0,300)}
function session(req,db){const m=String(req.headers.cookie||'').match(/(?:^|;\s*)napy_session=([a-f0-9]{64})/);if(!m)return null;const token=m[1],rec=db.sessions.find(s=>s.token===sha(token)&&s.expires>Date.now());if(!rec)return null;const user=db.users.find(x=>x.id===rec.id&&x.status==='active');return user?{user,token}:null}
function csrf(token){return crypto.createHmac('sha256',KEY).update('csrf|'+token).digest('hex')}
function checkCsrf(body,ctx){const a=String(body._csrf||''),b=csrf(ctx.token);return a.length===b.length&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b))}
const cookie=(req,token,age)=>'napy_session='+token+'; Path=/; HttpOnly; SameSite=Lax; '+(req.headers['x-forwarded-proto']==='https'||process.env.NODE_ENV==='production'?'Secure; ':'')+'Max-Age='+age;
function redirect(res,to,co){res.writeHead(303,{'Location':to,'Cache-Control':'no-store',...(co?{'Set-Cookie':co}:{})});res.end()}
function answer(res,html,status=200){res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});res.end(html)}
function textError(res,message,status=403){res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'});res.end(message)}
const isRoute=p=>['/register','/login','/logout','/account','/account/settings','/account/holdings','/account/transfer','/admin','/ADMIN','/ADMIN/reference-import'].includes(p)||p.startsWith('/admin/')||p.startsWith('/ADMIN/');
function nav(req,db){let ctx;try{ctx=session(req,db||load())}catch{}
return ctx?'<a href="/account">마이페이지</a>'+(ctx.user.role==='admin'?'<a href="/ADMIN">관리자</a>':'')+'<form method="post" action="/logout"><input type="hidden" name="_csrf" value="'+csrf(ctx.token)+'"><button type="submit">로그아웃</button></form>':'<a href="/register">회원가입</a><span class="auth-nav-divider">|</span><a href="/login">로그인</a>'}
function decorate(html,req,db){return html.replace('<!--AUTH_LINKS-->',nav(req,db))}
const field=(label,name,type='text',value='',hint='')=>'<label class="auth-field"><span>'+label+'</span><input required type="'+type+'" name="'+name+'" value="'+esc(value)+'" placeholder="'+esc(hint)+'"></label>';
const brokerSelect=value=>'<label class="auth-field"><span>증권사</span><select name="broker" required><option value="">증권사를 선택하세요</option>'+BROKERS.map(x=>'<option value="'+x+'" '+(x===value?'selected':'')+'>'+x+'</option>').join('')+'</select></label>';
const err=m=>m?'<p class="auth-error" role="alert">'+esc(m)+'</p>':'';
function registerView(m='',o={}){return '<section class="auth-card"><h1>회원가입</h1><p class="auth-subtitle">필요한 정보만 입력해 주세요.</p>'+err(m)+'<form action="/register" method="post">'+field('아이디','username','text',o.username,'6글자 이상')+field('비밀번호','password','password','','8글자 이상')+field('비밀번호확인','confirm','password','','비밀번호 다시 입력')+field('이름','name','text',o.name)+field('생년월일','dob','date',o.dob)+field('전화번호','phone','tel',o.phone,'010-0000-0000')+brokerSelect(o.broker)+field('증권계좌번호','account','text',o.account,'계좌번호 입력')+'<p class="auth-hint">아이디 6글자 이상, 비밀번호 8글자 이상이면 됩니다. 특수문자·대문자 조건은 없습니다.</p><button class="auth-primary">회원가입</button></form><p class="auth-footer">이미 회원이신가요? <a href="/login">로그인</a></p></section>'}
function adminLoginView(message=''){return '<section class="admin-login"><span>◆</span><h1>관리자 로그인</h1><p>관리자 전용 로그인입니다.</p>'+err(message)+'<form method="post" action="/ADMIN/login">'+field('관리자 아이디','username','text')+field('비밀번호','password','password')+'<button class="auth-primary" type="submit">관리자 로그인</button></form><a class="back" href="/">홈페이지로 돌아가기</a></section>'}
function loginView(m=''){return '<section class="auth-card"><h1>로그인</h1><p class="auth-subtitle">아이디와 비밀번호를 입력해 주세요.</p>'+err(m)+'<form method="post" action="/login">'+field('아이디','username')+field('비밀번호','password','password')+'<button class="auth-primary">로그인</button></form><p class="auth-footer">계정이 없으신가요? <a href="/register">회원가입</a></p></section>'}
function profileView(x){const pairs=[['아이디',x.username],['이름',x.name],['생년월일',x.dob],['전화번호',x.phone],['증권사',x.broker],['증권계좌번호',x.account],['가입일',x.created.slice(0,10)]];return '<section class="auth-card auth-profile"><h1>내 정보</h1><dl>'+pairs.map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+'<p><a href="/account">공모주 마이페이지 ›</a></p>'+(x.role==='admin'?'<a href="/ADMIN">관리자 페이지 ›</a>':'')+'</section>'}
function stockLogoAdminView(csrfValue,msg=''){
 const st=companyLogos.status();
 const e=esc,notice=msg?'<p class="auth-error" role="alert">'+e(msg)+'</p>':'';
 return '<div class="auth-admin"><nav class="sec-menu"><a href="/ADMIN">회원관리</a><a href="/ADMIN/stock-enrichment">종목 정보 수집</a><a href="/ADMIN/company-logos">기업 로고 관리</a></nav><h1>기업 로고 관리</h1><p>공개 종목로고 '+Number(st.seeded||0).toLocaleString('ko-KR')+'개 · 추가 수집 '+Number(st.extra||0).toLocaleString('ko-KR')+'개 · 자동 확인 '+Number(st.checked||0).toLocaleString('ko-KR')+'종목</p>'+notice+
 '<form action="/ADMIN/company-logos" method="post" enctype="multipart/form-data" style="border:1px solid #e5e8eb;border-radius:9px;padding:20px;max-width:720px;display:grid;gap:14px"><input type="hidden" name="_csrf" value="'+e(csrfValue)+'"><label>종목코드 <input name="code" pattern="[0-9A-Za-z_-]{3,32}" maxlength="32" required placeholder="450550" style="display:block;width:100%;padding:12px"></label><label>기업명 <input name="name" maxlength="100" required placeholder="제이앤티지" style="display:block;width:100%;padding:12px"></label><label>로고 이미지 파일 선택 <input name="logoFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif" required style="display:block;width:100%;padding:12px 0"></label><small style="color:#89939b;font-size:12px">PNG · JPG · WEBP · GIF / 최대 800KB</small><button type="submit" style="border:0;border-radius:5px;background:#26333b;color:#fff;padding:13px">선택한 로고 저장</button></form></div>';
}
function enrichmentAdminView(){
 const data=getStockEnrichment().status(),c=data.coverage||{},sum=data.financialCache||{},market=data.marketCoverage||{};
 const nav='<nav class="sec-menu"><a href="/ADMIN">회원관리</a><a href="/ADMIN/securities">종목관리</a><a href="/ADMIN/stock-enrichment">정보 수집 현황</a><a href="/ADMIN/stocks-history">종목 변경이력</a><a href="/ADMIN/footer-settings">푸터 관리</a><a href="/ADMIN/content/terms">푸터 문서관리</a></nav>';
 const metrics=[['전체 대상',data.total||0],['정보 확보',Number(c.complete||0)+Number(c.partial||0)],['수집 대기',c.pending||0],['빈 자료',c.empty||0],['시세 차트 확보',market.withDaily||0],['체결내역 확보',market.withTrades||0],['수집 오류',c.error||0]];
 const top='<div class="auth-admin-top"><h1>종목 정보 자동 수집</h1><a href="/ADMIN/stock-enrichment">새로고침</a></div><p>수집한 정보는 종목코드별로 비교하여 저장합니다. 외부 데이터 제공처의 이용조건·접근 정책에 따라 일부 종목은 수집되지 않을 수 있습니다.</p>';
 const metricHtml='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin:25px 0">'+metrics.map(([name,value])=>'<div style="background:#f6f8f9;border-radius:8px;padding:18px"><small style="display:block;color:#7e8a94">'+esc(name)+'</small><strong style="font-size:23px">'+Number(value).toLocaleString('ko-KR')+'</strong></div>').join('')+'</div>';
 const meta='<p>수집 주기 '+Number(data.intervalMinutes||15)+'분 · 한 회차 최대 '+Number(data.batchSize||0)+'개 · 마지막 작업 '+esc(data.lastRunAt||'미실행')+' · 다음 작업 '+esc(data.nextRunAt||'예정 없음')+'</p>'+(data.pausedUntil?'<p class="auth-error">제공처 접근 제한으로 '+esc(data.pausedUntil)+'까지 수집이 중지됐습니다.</p>':'')+(data.lastError?'<p class="auth-error">최근 오류: '+esc(data.lastError)+'</p>':'')+(data.persisted?'':'<p class="auth-error">수집 상태 저장에 문제가 있습니다.</p>');
 const changeRows=(data.latestChanges||[]).slice(0,40).flatMap(x=>(x.fields?.length?x.fields:[{field:'정보 범위',before:JSON.stringify(x.beforeCoverage||{}),after:JSON.stringify(x.afterCoverage||{})}]).map(f=>'<tr><td>'+esc(x.at||'')+'</td><td>'+esc(x.company||x.code||'')+'<small>'+esc(x.code||'')+'</small></td><td>'+esc(f.field||'')+'</td><td>'+esc(f.before??'—')+'</td><td>'+esc(f.after??'—')+'</td></tr>')).join('');
 const runRows=(data.latestRuns||[]).map(x=>'<tr><td>'+esc(x.at||'')+'</td><td>'+Number(x.processed||0)+'</td><td>'+Number(x.success||0)+'</td><td>'+Number(x.failed||0)+'</td><td>'+Number(x.withMarketDays||0)+'</td><td>'+Number(x.changed||0)+'</td></tr>').join('');
 return '<div class="auth-admin">'+nav+top+metricHtml+meta+'<h2>수집 이력</h2><div class="auth-table-wrap"><table><thead><tr><th>실행 시각</th><th>검사 종목</th><th>성공</th><th>오류</th><th>시세 확보</th><th>변경</th></tr></thead><tbody>'+(runRows||'<tr><td colspan="6">아직 실행 기록이 없습니다.</td></tr>')+'</tbody></table></div><h2>정보 변경 내용</h2><div class="auth-table-wrap"><table><thead><tr><th>변경 시각</th><th>종목</th><th>항목</th><th>이전</th><th>변경</th></tr></thead><tbody>'+(changeRows||'<tr><td colspan="5">확인된 변경 내역이 없습니다.</td></tr>')+'</tbody></table></div><p>재무정보는 연도와 단위가 명확하게 확인된 경우에만 표시하고, 원본 수집이 차단되면 우회하지 않습니다.</p></div>';
}
function stockHistoryView(url){
 const state=stockCatalog.status(),code=String(url.searchParams.get('code')||'').trim().toUpperCase().slice(0,32);
 const detail=code?stockCatalog.history(code,200):null;
 const recent=detail?detail.changes:stockCatalog.recent(60);
 const fieldLabels={name:'종목명',category:'분류',price:'가격',change:'등락률',offeringPrice:'공모가',subscriptionStart:'청약시작',subscriptionEnd:'청약종료',listingDate:'상장일',ipoStage:'IPO단계',market:'시장구분'};
 const sourceLabels={public:'비상장 기본 종목',theme:'테마 데이터',seed:'기준 종목',import:'관리자 등록',ipo:'IPO 수집'};
 const rows=recent.map(x=>'<tr><td>'+esc(x.at||'')+'</td><td><a href="/ADMIN/stocks-history?code='+encodeURIComponent(x.code)+'">'+esc(x.code)+'</a></td><td>'+esc(sourceLabels[x.source]||x.source)+'</td><td>'+esc(x.kind==='field_updated'?(fieldLabels[x.field]||x.field):x.kind)+'</td><td>'+esc(x.before===undefined?'—':String(x.before))+'</td><td>'+esc(x.after===undefined?'—':String(x.after))+'</td></tr>').join('');
 const checks=Object.entries(state.checks||{}).map(([name,v])=>'<tr><td>'+esc(sourceLabels[name]||name)+'</td><td>'+Number(v.received||0).toLocaleString('ko-KR')+'</td><td>'+Number(v.accepted||0).toLocaleString('ko-KR')+'</td><td>'+Number(v.duplicates||0).toLocaleString('ko-KR')+'</td><td>'+esc(v.lastCheckedAt||'—')+'</td></tr>').join('');
 return '<div class="auth-admin"><nav class="sec-menu"><a href="/ADMIN">회원관리</a><a href="/ADMIN/securities">종목관리</a><a href="/ADMIN/ipo">IPO 수집</a><a href="/ADMIN/stocks-history">종목 변경이력</a></nav><h1>종목 데이터 변경이력</h1><p>종목코드 기준 통합 '+Number(state.total||0).toLocaleString('ko-KR')+'개 · 저장 '+(state.persisted?'정상':'확인 필요')+' · 최신 '+esc(state.updatedAt||'—')+'</p><form class="auth-admin-search" method="get" action="/ADMIN/stocks-history"><input name="code" value="'+esc(code)+'" placeholder="종목코드 검색"><button type="submit">변경내역 조회</button><a href="/ADMIN/stocks-history">전체 보기</a></form>'+(code&&!detail?'<p class="auth-error">해당 종목의 이력이 없습니다.</p>':'')+'<h2>정보 변경 내역</h2><div class="auth-table-wrap"><table><thead><tr><th>시각</th><th>종목코드</th><th>출처</th><th>변경 항목</th><th>이전 값</th><th>변경 값</th></tr></thead><tbody>'+(rows||'<tr><td colspan="6">기록된 변경 내역이 없습니다.</td></tr>')+'</tbody></table></div><h2>출처별 중복 처리</h2><div class="auth-table-wrap"><table><thead><tr><th>출처</th><th>수집 행수</th><th>유효 종목</th><th>중복 제거</th><th>마지막 대조</th></tr></thead><tbody>'+checks+'</tbody></table></div><p>종목 데이터는 관리용 참고 기록이며, 회원 보유수량이나 증권사 체결정보를 변경하지 않습니다.</p></div>';
}
function adminView(db,url){const q=String(url.searchParams.get('q')||'').toLowerCase(),members=db.users.filter(x=>x.role==='member'),found=members.filter(x=>(x.username+' '+x.name+' '+x.phone).toLowerCase().includes(q));
return '<div class="auth-admin"><nav class="sec-menu"><a href="/ADMIN">회원관리</a><a href="/ADMIN/securities">종목관리</a><a href="/ADMIN/allocations">지급·보유관리</a><a href="/ADMIN/transfers">출고 신청관리</a><a href="/ADMIN/stocks-history">종목 변경이력</a><a href="/ADMIN/company-logos">기업 로고</a></nav><div class="auth-admin-top"><h1>회원관리</h1><a href="/admin/password">관리자 비밀번호 변경</a></div><p>전체 '+members.length+'명 · 검색결과 '+found.length+'명</p><form class="auth-admin-search" action="/admin" method="get"><input name="q" value="'+esc(url.searchParams.get('q')||'')+'" placeholder="아이디 · 이름 · 전화번호"><button>검색</button></form><div class="auth-table-wrap"><table><thead><tr><th>아이디</th><th>이름</th><th>전화번호</th><th>증권사</th><th>상태</th><th>가입일</th><th>관리</th></tr></thead><tbody>'+found.map(x=>'<tr><td>'+esc(x.username)+'</td><td>'+esc(x.name)+'</td><td>'+esc(x.phone.slice(0,3)+'****'+x.phone.slice(-4))+'</td><td>'+esc(x.broker)+'</td><td>'+(x.status==='active'?'정상':'이용정지')+'</td><td>'+x.created.slice(0,10)+'</td><td><a href="/admin/member/'+x.id+'">상세·수정</a> · <a href="/ADMIN/member/'+x.id+'/holdings">종목 지급</a></td></tr>').join('')+'</tbody></table></div><h2>최근 관리기록</h2>'+db.logs.slice(0,15).map(x=>'<p class="auth-log">'+esc(x.at.slice(0,16).replace('T',' '))+' · '+esc(x.action)+' · '+esc(x.target)+'</p>').join('')+'</div>'}
function adminPasswordView(ctx,msg=''){return '<section class="auth-card"><h1>관리자 비밀번호 변경</h1><p class="auth-subtitle">초기 비밀번호로 로그인한 뒤 새 비밀번호로 변경할 수 있습니다.</p>'+err(msg)+'<form action="/admin/password" method="post"><input type="hidden" name="_csrf" value="'+csrf(ctx.token)+'">'+field('현재 비밀번호','current','password')+field('새 비밀번호','next','password','','8글자 이상')+field('새 비밀번호확인','confirm','password')+'<p class="auth-hint">새 비밀번호는 8글자 이상이면 됩니다.</p><button class="auth-primary">비밀번호 변경</button></form><p class="auth-footer"><a href="/admin">회원관리로 돌아가기</a></p></section>'}
function detailView(x,ctx,msg='',temp=''){return '<div class="auth-admin auth-detail"><a href="/admin">‹ 회원목록</a><h1>회원 상세·수정</h1><p>아이디: '+esc(x.username)+' · '+(x.status==='active'?'정상':'이용정지')+'</p>'+err(msg)+(temp?'<div class="auth-temp"><strong>임시 비밀번호 · 한 번만 표시됩니다</strong><code>'+esc(temp)+'</code></div>':'')+'<form action="/admin/member/'+x.id+'/edit" method="post"><input type="hidden" name="_csrf" value="'+csrf(ctx.token)+'">'+field('이름','name','text',x.name)+field('생년월일','dob','date',x.dob)+field('전화번호','phone','tel',x.phone)+brokerSelect(x.broker)+field('증권계좌번호','account','text',x.account)+'<button class="auth-primary">정보 저장</button></form><div class="auth-actions"><form method="post" action="/admin/member/'+x.id+'/status"><input type="hidden" name="_csrf" value="'+csrf(ctx.token)+'"><input type="hidden" name="status" value="'+(x.status==='active'?'blocked':'active')+'"><button>'+(x.status==='active'?'이용정지':'정상복구')+'</button></form><form method="post" action="/admin/member/'+x.id+'/reset" onsubmit="return confirm(\'임시 비밀번호를 발급할까요?\')"><input type="hidden" name="_csrf" value="'+csrf(ctx.token)+'"><button>비밀번호 초기화</button></form></div></div>'}
function validate(form,db){const username=String(form.username||'').trim(),pass=String(form.password||''),name=String(form.name||'').trim(),dob=String(form.dob||''),phone=String(form.phone||'').replace(/\D/g,''),account=String(form.account||'').replace(/\s/g,'');
if(Array.from(username).length<6||username.length>40||/\s/.test(username))return '아이디는 공백 없이 6글자 이상 입력해 주세요.';
if(pass.length<8||pass.length>128)return '비밀번호는 8글자 이상 입력해 주세요.';
if(pass!==form.confirm)return '비밀번호확인이 일치하지 않습니다.';
if(!name||name.length>60)return '이름을 입력해 주세요.';
const date=new Date(dob+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(dob)||isNaN(+date)||date.toISOString().slice(0,10)!==dob||date>Date.now()||date.getUTCFullYear()<1900)return '생년월일이 올바르지 않습니다.';
if(!/^\d{9,12}$/.test(phone))return '전화번호를 확인해 주세요.';
if(!BROKERS.includes(form.broker))return '증권사를 선택해 주세요.';
if(!/^[0-9-]{6,30}$/.test(account))return '증권계좌번호를 확인해 주세요.';
if(db.users.some(x=>x.username.toLowerCase()===username.toLowerCase()))return '이미 사용 중인 아이디입니다.';
return ''}
function validProfile(f){const name=String(f.name||'').trim(),dob=String(f.dob||''),phone=String(f.phone||'').replace(/\D/g,''),account=String(f.account||'').replace(/\s/g,''),date=new Date(dob+'T00:00:00Z');return !!name&&name.length<=60&&/^\d{4}-\d{2}-\d{2}$/.test(dob)&&!isNaN(+date)&&date.toISOString().slice(0,10)===dob&&date<=Date.now()&&/^\d{9,12}$/.test(phone)&&BROKERS.includes(f.broker)&&/^[0-9-]{6,30}$/.test(account)}
function sameOrigin(req){const fetchSite=req.headers['sec-fetch-site'];if(fetchSite&&fetchSite!=='same-origin'&&fetchSite!=='none')return false;const origin=req.headers.origin;if(!origin)return true;try{return new URL(origin).host===(req.headers['x-forwarded-host']||req.headers.host)}catch{return false}}
const counts=new Map();function rate(req,name,limit,period){const id=name+'|'+String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0],now=Date.now(),arr=(counts.get(id)||[]).filter(x=>x>now-period);arr.push(now);counts.set(id,arr);return arr.length<=limit}
function body(req,limit=16000){return new Promise((resolve,reject)=>{let value='',bytes=0;req.on('data',c=>{bytes+=c.length;if(bytes>limit){reject(Error('Too large'));req.destroy()}else value+=c.toString('utf8')});req.on('end',()=>resolve(Object.fromEntries(new URLSearchParams(value))));req.on('error',reject)})}
function multipartBody(req,limit=1100000){
 const content=String(req.headers['content-type']||'');
 const match=content.match(/^multipart\/form-data;\s*boundary=(?:"([^"]{1,70})"|([^;\s]{1,70}))/i);
 if(!match) return Promise.reject(new Error('파일 업로드 형식이 올바르지 않습니다.'));
 const boundary=Buffer.from('--'+(match[1]||match[2]),'ascii');
 return new Promise((resolve,reject)=>{
  const chunks=[];let size=0,done=false;
  const fail=e=>{if(done)return;done=true;reject(e)};
  req.on('data',chunk=>{size+=chunk.length;if(size>limit){fail(new Error('로고 이미지 크기는 800KB 이하로 선택해 주세요.'));req.destroy();return}chunks.push(chunk)});
  req.on('error',fail);
  req.on('end',()=>{
   if(done)return;
   try{
    const buffer=Buffer.concat(chunks),fields={};let pos=0,count=0;
    while(true){
     const start=buffer.indexOf(boundary,pos);if(start<0)break;
     let head=start+boundary.length;
     if(buffer[head]===45&&buffer[head+1]===45)break;
     if(buffer[head]!==13||buffer[head+1]!==10)throw Error('첨부 형식이 올바르지 않습니다.');
     head+=2;
     const sep=buffer.indexOf(Buffer.from('\r\n\r\n'),head);
     if(sep<0||sep-head>12000)throw Error('첨부 헤더가 올바르지 않습니다.');
     const headers=buffer.toString('utf8',head,sep),disposition=headers.match(/Content-Disposition:\s*form-data;\s*name="([a-zA-Z0-9_]{1,50})"(?:;\s*filename="([^"\r\n]{0,200})")?/i);
     if(!disposition)throw Error('첨부 필드가 올바르지 않습니다.');
     const bodyStart=sep+4,next=buffer.indexOf(boundary,bodyStart);
     if(next<0||next<bodyStart+2||buffer[next-2]!==13||buffer[next-1]!==10)throw Error('첨부 내용이 올바르지 않습니다.');
     const part=buffer.subarray(bodyStart,next-2),name=disposition[1],fileName=disposition[2];
     if(++count>35)throw Error('입력 항목이 너무 많습니다.');
     if(fileName!==undefined){
      if(!['logoFile','footerBrandFile','footerBadgeFile'].includes(name))throw Error('허용되지 않는 첨부파일입니다.');
      if(part.length)fields[name]={bytes:Buffer.from(part),contentType:headers.match(/Content-Type:\s*([^\r\n]+)/i)?.[1]?.trim().toLowerCase()||'',filename:fileName};
     }else{
      if(part.length>5000)throw Error('입력값이 너무 깁니다.');
      fields[name]=part.toString('utf8');
     }
     pos=next;
    }
    done=true;resolve(fields);
   }catch(e){fail(e)}
  });
 });
}
async function handle(req,res,url,page){let db;try{db=load()}catch{return textError(res,'회원 저장소가 준비되지 않았습니다.',503)}
const requestPath=url.pathname.replace(/\/$/,'')||'/',standalone=requestPath==='/ADMIN'||requestPath.startsWith('/ADMIN/'),p=standalone?'/admin'+requestPath.slice(6):requestPath;let ctx=session(req,db);
const view=(title,contents,status=200)=>answer(res,standalone?standaloneAdmin.render(title,companyLogos.css+securities.css+referenceCatalog.css+contents,ctx?.user,ctx?.token,ctx?csrf(ctx.token):''):decorate(page(title,css+companyLogos.css+securities.css+contents,'/account'),req,db),status);
if(req.method==='GET'||req.method==='HEAD'){let out,title;if(standalone&&!ctx&&(p==='/admin'||p==='/admin/login'))return view('관리자 로그인',adminLoginView());if(p==='/register'){title='회원가입';out=registerView()}else if(p==='/login'){title='로그인';out=loginView()}else if(p==='/account'||p==='/account/holdings'){if(!ctx)return redirect(res,'/login');title='공모주 마이페이지';out=memberPage.view(db,ctx.user)}else if(p==='/account/settings'){if(!ctx)return redirect(res,'/login');title='내 정보';out=profileView(ctx.user)}else if(p==='/account/transfer'){if(!ctx)return redirect(res,'/login');title='출고 신청';out=memberPage.transferForm(db,ctx.user,csrf(ctx.token))}else if(p==='/admin'){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.');title='회원관리';out=adminView(db,url)}else if(p==='/admin/transfers'||p==='/admin/reference-import'||p==='/admin/securities'||p==='/admin/allocations'||p==='/admin/securities/new'||p.startsWith('/admin/securities/')||/^\/admin\/member\/[a-f0-9]{24}\/holdings$/.test(p)){
if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);
if(p==='/admin/transfers'){title='출고 신청관리';out=memberPage.adminQueue(db,csrf(ctx.token))}
else if(p==='/admin/securities'){title='종목관리';out=securities.catalog(db)}
else if(p==='/admin/securities/new'){title='새 종목 등록';out=securities.editor(db).replaceAll('__CSRF__',csrf(ctx.token))}
else if(p.startsWith('/admin/securities/')){title='종목 수정';out=securities.editor(db,p.slice('/admin/securities/'.length));if(!out)return textError(res,'종목이 없습니다.',404);out=out.replaceAll('__CSRF__',csrf(ctx.token))}
else if(p==='/admin/allocations'){title='회원별 지급관리';out=securities.allocationList(db)}
else if(p==='/admin/reference-import'){title='외부 종목 일괄등록';out=referenceCatalog.view(db).replaceAll('__CSRF__',csrf(ctx.token))}
else if(/^\/admin\/member\/[a-f0-9]{24}\/holdings$/.test(p)){const mid=p.split('/')[3];title='회원별 종목관리';out=securities.memberPage(db,mid,csrf(ctx.token));if(!out)return textError(res,'회원이 없습니다.',404)}
}else if(/^\/admin\/content\/(terms|policy|privacy|guide|company|careers)$/.test(p)){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);title='푸터 문서 관리';out=policyContent.adminView(p.split('/').at(-1),csrf(ctx.token))}else if(p==='/admin/footer-settings'){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);title='푸터 편집';out=footerSettings.adminView(csrf(ctx.token))}else if(p==='/admin/stocks-history'){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);title='종목 변경이력';out=stockHistoryView(url)}else if(p==='/admin/company-logos'){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);title='기업 로고 관리';out=stockLogoAdminView(csrf(ctx.token))}else if(p==='/admin/stock-enrichment'){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);title='종목 정보 수집';out=enrichmentAdminView()}else if(p==='/admin/ipo'){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);title='IPO 정보 수집';out=ipoAdmin.render(ipoEngine.diagnostics())}else if(p==='/admin/password'){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.');title='비밀번호 변경';out=adminPasswordView(ctx)}else if(p.startsWith('/admin/member/')){if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.');const x=db.users.find(y=>y.id===p.split('/')[3]&&y.role==='member');if(!x)return textError(res,'회원이 없습니다.',404);title='회원 상세';out=detailView(x,ctx)}else return textError(res,'찾을 수 없는 페이지입니다.',404);return view(title,out)}
if(req.method!=='POST')return textError(res,'허용되지 않은 요청입니다.',405);
if(!sameOrigin(req))return textError(res,'잘못된 요청 출처입니다.',403);
const footerUpload=p==='/admin/footer-settings';const uploadForm=(/^\/admin\/securities\/(new|[a-f0-9]{24})$/.test(p)||footerUpload||p==='/admin/company-logos')&&String(req.headers['content-type']||'').startsWith('multipart/form-data;');
if(!uploadForm&&!String(req.headers['content-type']||'').startsWith('application/x-www-form-urlencoded'))return textError(res,'지원하지 않는 입력입니다.',415);
let form;try{form=uploadForm?await multipartBody(req,footerUpload?1800000:1100000):await body(req,p==='/admin/reference-import'?800000:p.startsWith('/admin/content/')?110000:16000)}catch(e){return textError(res,uploadForm?e.message:'입력 내용이 너무 깁니다.',413)}
// Re-read the persisted store after the asynchronous body finishes so concurrent requests do not overwrite another member's updates.
try{db=load();ctx=session(req,db)}catch{return textError(res,'저장 정보를 다시 불러올 수 없습니다.',503)}
const grant=(x,where)=>{const token=rnd(32);db.sessions=db.sessions.filter(s=>s.expires>Date.now());db.sessions.push({id:x.id,token:sha(token),expires:Date.now()+7*86400000});save(db);redirect(res,where,cookie(req,token,604800))};
if(p==='/register'){if(!rate(req,'register',10,3600000))return view('회원가입',registerView('잠시 후 다시 시도해 주세요.'),429);const error=validate(form,db);if(error)return view('회원가입',registerView(error,form),400);const x={id:rnd(12),username:form.username.trim(),pass:hash(form.password),name:form.name.trim(),dob:form.dob,phone:form.phone.replace(/\D/g,''),broker:form.broker,account:form.account.replace(/\s/g,''),role:'member',status:'active',created:new Date().toISOString()};db.users.push(x);audit(db,x.username,'회원가입',x.username);return grant(x,'/account')}
if(standalone&&p==='/admin/login'){if(!rate(req,'admin-login',12,900000))return view('관리자 로그인',adminLoginView('잠시 후 다시 시도해 주세요.'),429);const user=db.users.find(u=>u.username.toLowerCase()===String(form.username||'').trim().toLowerCase());if(!user||user.role!=='admin'||user.status!=='active'||!verify(String(form.password||''),user.pass))return view('관리자 로그인',adminLoginView('아이디 또는 비밀번호가 올바르지 않습니다.'),401);audit(db,user.username,'관리자로그인',user.username);return grant(user,'/ADMIN')}
if(p==='/login'){if(!rate(req,'login',12,900000))return view('로그인',loginView('잠시 후 다시 로그인해 주세요.'),429);const x=db.users.find(u=>u.username.toLowerCase()===String(form.username||'').trim().toLowerCase());if(!x||!verify(String(form.password||''),x.pass)||x.status!=='active')return view('로그인',loginView('아이디 또는 비밀번호가 올바르지 않습니다.'),401);audit(db,x.username,'로그인',x.username);return grant(x,x.role==='admin'?'/admin':'/account')}
if(!ctx)return redirect(res,standalone?'/ADMIN':'/login');
if(!checkCsrf(form,ctx))return textError(res,'요청 인증 실패',403);
if(p==='/account/transfer'){if(!rate(req,'transfer-request',12,3600000))return textError(res,'신청이 많습니다. 잠시 후 다시 시도해 주세요.',429);try{memberPage.request(db,ctx.user,form);save(db);return redirect(res,'/account')}catch(e){return view('출고 신청',memberPage.transferForm(db,ctx.user,csrf(ctx.token),e.message),400)}}
if(p==='/logout'){db.sessions=db.sessions.filter(x=>x.token!==sha(ctx.token));save(db);return redirect(res,'/',cookie(req,'',0))}
if(ctx.user.role!=='admin')return textError(res,'관리자 전용 페이지입니다.',403);
const stockTransfer=p.match(/^\/admin\/transfers\/([a-f0-9]{24})$/);
if(stockTransfer){try{memberPage.review(db,ctx.user,stockTransfer[1],String(form.status||''),form.externalConfirmed==='yes');save(db);return redirect(res,'/ADMIN/transfers')}catch(e){return view('출고 신청관리','<p class="auth-error">'+esc(e.message)+'</p>'+memberPage.adminQueue(db,csrf(ctx.token)),400)}}
if(p==='/admin/company-logos'){
 if(!rate(req,'company-logo-change',30,3600000))return textError(res,'잠시 후 다시 시도해 주세요.',429);
 try{
  const code=String(form.code||'').trim().toUpperCase(),name=String(form.name||'').trim();
  if(!/^[A-Z0-9_-]{3,32}$/.test(code))throw Error('종목코드를 확인해 주세요.');
  if(name.length<2||name.length>100)throw Error('기업명을 확인해 주세요.');
  if(!form.logoFile?.bytes?.length)throw Error('로고 이미지 파일을 선택해 주세요.');
  companyLogos.upload(code,name,form.logoFile.bytes,form.logoFile.contentType);
  return redirect(res,'/ADMIN/company-logos');
 }catch(err){return view('기업 로고 관리',stockLogoAdminView(csrf(ctx.token),err.message),400)}
}
if(/^\/admin\/content\/(terms|policy|privacy|guide|company|careers)$/.test(p)){
 if(!rate(req,'content-page-edit',40,3600000))return textError(res,'잠시 후 다시 시도해 주세요.',429);
 const id=p.split('/').at(-1);
 try{policyContent.store.save(id,form);return redirect(res,'/ADMIN/content/'+id)}
 catch(e){return view('푸터 문서 관리',policyContent.adminView(id,csrf(ctx.token),e.message),400)}
}
if(p==='/admin/footer-settings'){if(!rate(req,'footer-settings',18,3600000))return textError(res,'잠시 후 다시 시도해 주세요.',429);try{
 const record={...footerSettings.store.load(),...form};
 if(form.footerBrandFile){footerSettings.imageType(form.footerBrandFile.bytes);record.brandImageUrl='/api/footer-asset/brand'}
 if(form.footerBadgeFile){footerSettings.imageType(form.footerBadgeFile.bytes);record.accreditationImageUrl='/api/footer-asset/badge'}
 const validated=footerSettings.validate(record);
 if(form.footerBrandFile)footerSettings.saveAsset('brand',form.footerBrandFile.bytes);
 if(form.footerBadgeFile)footerSettings.saveAsset('badge',form.footerBadgeFile.bytes);
 footerSettings.store.save(validated);
 return redirect(res,'/ADMIN/footer-settings')}catch(e){return view('푸터 편집',footerSettings.adminView(csrf(ctx.token),e.message),400)}}
if(p==='/admin/reference-import'){if(!rate(req,'reference-import',5,3600000))return textError(res,'잠시 후 다시 시도해 주세요.',429);
try{referenceCatalog.ingest(db,String(form.csv||''),ctx.user);save(db);return redirect(res,'/ADMIN/reference-import')}catch(error){return view('외부 종목 일괄등록',referenceCatalog.view(db,error.message).replaceAll('__CSRF__',csrf(ctx.token)),400)}}
const editSecurity=p.match(/^\/admin\/securities\/(new|[a-f0-9]{24})$/);
if(editSecurity){if(!rate(req,'security-edit',120,3600000))return textError(res,'잠시 후 다시 시도해 주세요.',429);
try{if(form.logoFile){try{companyLogos.validateUpload(form.logoFile.bytes,form.logoFile.contentType)}catch(e){e.status=400;throw e}}const result=securities.upsert(db,form,ctx.user,editSecurity[1]==='new'?null:editSecurity[1]);if(form.logoFile)companyLogos.upload(result.code,result.name,form.logoFile.bytes,form.logoFile.contentType);save(db);return redirect(res,'/ADMIN/securities/'+result.id)}catch(err){if(err.status!==400)throw err;const id=editSecurity[1]==='new'?null:editSecurity[1];const body=securities.editor(db,id,err.message,form);return view('종목 관리',body?.replaceAll('__CSRF__',csrf(ctx.token))||'종목이 없습니다.',400)}}
const holdingAction=p.match(/^\/admin\/member\/([a-f0-9]{24})\/holdings\/action$/);
if(holdingAction){if(!rate(req,'security-ledger',200,3600000))return textError(res,'잠시 후 다시 시도해 주세요.',429);
try{securities.transact(db,holdingAction[1],form,ctx.user);save(db);return redirect(res,'/ADMIN/member/'+holdingAction[1]+'/holdings')}catch(err){if(err.status!==400)throw err;const body=securities.memberPage(db,holdingAction[1],csrf(ctx.token),err.message);return view('종목 지급관리',body||'회원이 없습니다.',400)}}
if(p==='/admin/password'){if(!verify(String(form.current||''),ctx.user.pass))return view('비밀번호 변경',adminPasswordView(ctx,'현재 비밀번호가 올바르지 않습니다.'),400);if(String(form.next||'').length<8||String(form.next||'').length>128||form.next!==form.confirm)return view('비밀번호 변경',adminPasswordView(ctx,'새 비밀번호는 8글자 이상이며 비밀번호확인이 일치해야 합니다.'),400);ctx.user.pass=hash(String(form.next));db.sessions=db.sessions.filter(t=>t.id!==ctx.user.id||t.token===sha(ctx.token));audit(db,ctx.user.username,'관리자비밀번호변경',ctx.user.username);save(db);return redirect(res,standalone?'/ADMIN':'/admin')}
const matched=p.match(/^\/admin\/member\/([a-f0-9]{24})\/(edit|status|reset)$/);if(!matched)return textError(res,'잘못된 요청입니다.',404);
const x=db.users.find(u=>u.id===matched[1]&&u.role==='member');if(!x)return textError(res,'회원이 없습니다.',404);
if(matched[2]==='status'){if(!['active','blocked'].includes(form.status))return textError(res,'상태가 올바르지 않습니다.',400);x.status=form.status;db.sessions=db.sessions.filter(s=>s.id!==x.id);audit(db,ctx.user.username,'상태변경',x.username+' '+x.status);save(db);return redirect(res,(standalone?'/ADMIN':'/admin')+'/member/'+x.id)}
if(matched[2]==='reset'){const password=crypto.randomBytes(12).toString('base64url');x.pass=hash(password);db.sessions=db.sessions.filter(s=>s.id!==x.id);audit(db,ctx.user.username,'비밀번호초기화',x.username);save(db);return view('회원 상세',detailView(x,ctx,'',password))}
if(!validProfile(form))return view('회원 상세',detailView(x,ctx,'수정 정보를 확인해 주세요.'),400);
Object.assign(x,{name:form.name.trim(),dob:form.dob,phone:form.phone.replace(/\D/g,''),broker:form.broker,account:form.account.replace(/\s/g,'')});audit(db,ctx.user.username,'회원정보수정',x.username);save(db);redirect(res,'/admin/member/'+x.id)
}
const css='<style id="member-auth-css">'+
'.auth-nav-placeholder{display:flex;align-items:center;gap:8px;white-space:nowrap;margin-left:14px;font-size:13px}.auth-nav-placeholder a,.auth-nav-placeholder button{font:inherit;color:#161b20;font-weight:650;text-decoration:none;background:none;border:0;cursor:pointer;padding:4px}.auth-nav-placeholder form{margin:0}.auth-nav-divider{color:#bbc1c7}.brand-mini{display:none!important}'+
'.auth-card{box-sizing:border-box;max-width:470px;margin:24px auto 95px;padding:34px 39px;border:1px solid #e5e9ec;border-radius:11px;background:#fff}.auth-card h1,.auth-admin h1{font-size:28px;letter-spacing:-1px;margin:0 0 12px}.auth-subtitle,.auth-footer,.auth-hint{font-size:13px;color:#939da6}.auth-subtitle{margin:0 0 26px}.auth-field{display:flex;flex-direction:column;gap:8px;margin:0 0 17px}.auth-field span{font-size:14px;font-weight:650}.auth-field input,.auth-field select{box-sizing:border-box;width:100%;height:46px;border-radius:6px;border:1px solid #dce2e7;padding:0 12px;font-size:14px;background:white}.auth-field input:focus,.auth-field select:focus{outline:2px solid #cee9df}.auth-hint{line-height:1.7;margin:4px 0 17px}.auth-primary{width:100%;height:48px;background:#252c32;color:white;border:0;border-radius:6px;font-size:15px;font-weight:700;cursor:pointer}.auth-primary:hover{background:#0d9973}.auth-footer{text-align:center;margin:23px 0 0}.auth-footer a,.auth-profile a,.auth-admin a{color:#0f926f;text-decoration:none}.auth-error{color:#b93636;background:#fff3f3;border:1px solid #f1cdcd;padding:13px;border-radius:6px;font-size:13px}'+
'.auth-profile dl div{display:flex;justify-content:space-between;gap:20px;border-bottom:1px solid #edf0f2;padding:15px 0}.auth-profile dt{color:#9099a2;font-size:13px}.auth-profile dd{font-size:13px;margin:0;text-align:right;overflow-wrap:anywhere}'+
'.auth-admin-top{display:flex;align-items:center;justify-content:space-between;gap:20px}.auth-admin-top a{font-size:13px}.auth-admin{max-width:1200px;margin:auto;padding:0 0 100px}.auth-admin>p{color:#87919b;font-size:13px}.auth-admin-search{display:flex;gap:10px;margin:25px 0}.auth-admin-search input{width:min(100%,360px);border:1px solid #e0e5e8;border-radius:5px;padding:12px}.auth-admin-search button{padding:0 20px;background:#2a343b;color:white;border:0;border-radius:5px}.auth-table-wrap{overflow:auto;border:1px solid #e5eaed;border-radius:7px}.auth-table-wrap table{border-collapse:collapse;width:100%;min-width:760px}.auth-table-wrap th{background:#f7f9fa;text-align:left;color:#7e8993;font-size:12px;padding:15px}.auth-table-wrap td{border-top:1px solid #eef0f2;padding:17px 15px;font-size:13px}.auth-admin h2{font-size:18px;margin-top:40px}.auth-log{border-bottom:1px solid #eff2f3;padding:11px 0;color:#9ba3aa;font-size:12px}'+
'.auth-profile{max-width:720px;width:100%;padding:36px 42px}.auth-detail{max-width:650px}.auth-detail h1{margin-top:28px}.auth-detail form{margin-top:25px}.auth-actions{display:flex;gap:12px;margin-top:22px}.auth-actions form{margin:0}.auth-actions button{padding:12px;border:1px solid #d9dfe3;background:#fff;border-radius:5px;cursor:pointer}.auth-temp{padding:18px;background:#f0f9f4;border:1px solid #c5e5d3;border-radius:7px}.auth-temp code{display:block;margin-top:14px;font-size:17px;word-break:break-all}'+
'@media(max-width:1400px){.nav{gap:clamp(8px,1.4vw,23px)!important}.auth-nav-placeholder{font-size:12px;margin-left:5px}}@media(max-width:780px){.auth-card{margin:0 15px 65px;padding:27px 21px}.auth-admin{margin:0 16px}.auth-nav-placeholder{gap:4px;font-size:11px;margin-left:3px}.auth-nav-placeholder a,.auth-nav-placeholder button{font-size:11px}}'+
'</style>';
module.exports={isRoute,handle,decorate,css,load,session,BROKERS,multipartBody};
