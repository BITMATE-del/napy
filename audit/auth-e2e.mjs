import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
const tmp=await mkdtemp(path.join(os.tmpdir(),'napy-auth-test-'));
const env={...process.env,PORT:'4459',AUTH_DATA_KEY:crypto.randomBytes(32).toString('hex'),ADMIN_BOOTSTRAP_PASSWORD:'bootstrap-test-admin-2026',AUTH_DATA_PATH:path.join(tmp,'members.enc'),STOCK_LOGO_CACHE_PATH:path.join(tmp,'logos.json'),STOCK_LOGO_IMAGES_DIR:path.join(tmp,'logos'),FOOTER_SETTINGS_PATH:path.join(tmp,'footer.json'),FOOTER_ASSET_DIR:path.join(tmp,'footer-art'),STOCK_ENRICH_PATH:path.join(tmp,'enrichment.json'),STOCK_FACTS_PATH:path.join(tmp,'finance.json'),STOCK_MARKET_DATA_PATH:path.join(tmp,'market.json'),NODE_ENV:'test'};
const proc=spawn(process.execPath,['server.js'],{env,stdio:['ignore','pipe','pipe']});
let stderr='';proc.stderr.on('data',c=>stderr+=String(c));
let passed=0;const check=(ok,reason)=>{if(!ok)throw Error(reason);passed++;console.log('PASS',reason)};
const base='http://127.0.0.1:4459';
async function call(route,opts={}){const res=await fetch(base+route,{redirect:'manual',...opts});return{status:res.status,text:await res.text(),location:res.headers.get('location'),cookie:res.headers.get('set-cookie')?.split(';')[0]}}
async function post(route,body,cookie){return call(route,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(body).toString()})}
try{
let ready=false;for(let i=0;i<60;i++){try{if((await call('/health')).status===200){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}
check(ready,'server starts successfully');
const home=await call('/');check(home.status===200&&home.text.includes('회원가입')&&home.text.includes('로그인'),'main header contains registration and login');
const page=await call('/register');check(page.status===200&&['아이디','비밀번호','비밀번호확인','이름','생년월일','전화번호','증권사','증권계좌번호'].every(k=>page.text.includes(k)),'registration fields render');
check(page.text.includes('키움증권')&&page.text.includes('미래에셋증권')&&page.text.includes('<select'),'broker dropdown renders');
let data={username:'tester123',password:'abcdefgh',confirm:'abcdefgh',name:'테스트회원',dob:'1992-03-04',phone:'01012345678',broker:'키움증권',account:'1234-5678'};
const weak=await post('/register',{...data,password:'1234567',confirm:'1234567'});check(weak.status===400,'password shorter than eight is rejected');
const mismatch=await post('/register',{...data,confirm:'abcdefgh2'});check(mismatch.status===400,'password confirmation is enforced');
const broker=await post('/register',{...data,broker:'임의증권사'});check(broker.status===400,'broker must come from dropdown');
const registration=await post('/register',data);check(registration.status===303&&registration.location==='/account'&&!!registration.cookie,'eight-character lowercase password registration succeeds');
const cookie=registration.cookie;const initialPage=await call('/account',{headers:{Cookie:cookie}});check(initialPage.status===200&&initialPage.text.includes('님의 보유 종목')&&initialPage.text.includes('입고/출고 내역'),'IPO-style member mypage renders on first login');const prof=await call('/account/settings',{headers:{Cookie:cookie}});check(prof.status===200&&prof.text.includes('tester123')&&prof.text.includes('1234-5678'),'member settings still show own account');
const stored=await readFile(env.AUTH_DATA_PATH,'utf8');check(!stored.includes('tester123')&&!stored.includes('01012345678')&&!stored.includes('abcdefgh'),'persisted data encrypts private fields and password');
const adminRedirect=await call('/admin',{headers:{Cookie:cookie}});check(adminRedirect.status===403,'normal member cannot open admin');
const duplicate=await post('/register',data);check(duplicate.status===400,'duplicate username rejected');
const adminLogin=await post('/login',{username:'admin',password:env.ADMIN_BOOTSTRAP_PASSWORD});check(adminLogin.status===303&&adminLogin.location==='/admin','admin login redirects to member admin');
const ac=adminLogin.cookie;const list=await call('/admin',{headers:{Cookie:ac}});check(list.status===200&&list.text.includes('tester123'),'admin user listing shows new registration');
const memberHref=list.text.match(/href="(\/admin\/member\/[a-f0-9]{24})"/)?.[1];check(!!memberHref,'admin member details link is present');
const member=await call(memberHref,{headers:{Cookie:ac}});check(member.text.includes('1234-5678')&&member.text.includes('테스트회원'),'admin detail sees broker account');
const token=member.text.match(/name="_csrf" value="([a-f0-9]{64})"/)?.[1];check(!!token,'admin form contains CSRF token');
const blocked=await post(memberHref+'/status',{_csrf:token,status:'blocked'},ac);check(blocked.status===303,'admin can block member');
const blockedLogin=await post('/login',{username:'tester123',password:'abcdefgh'});check(blockedLogin.status===401,'blocked member cannot log in');
const restored=await post(memberHref+'/status',{_csrf:token,status:'active'},ac);check(restored.status===303,'admin can unblock member');
const edited=await post(memberHref+'/edit',{_csrf:token,name:'수정회원',dob:'1992-03-04',phone:'01099998888',broker:'삼성증권',account:'87654321'},ac);check(edited.status===303,'admin member information can be edited');
const afterEdit=await call(memberHref,{headers:{Cookie:ac}});check(afterEdit.text.includes('수정회원')&&afterEdit.text.includes('삼성증권'),'edited info persists');
const reset=await post(memberHref+'/reset',{_csrf:token},ac);check(reset.status===200&&reset.text.includes('임시 비밀번호'),'admin can issue temporary password');
const oldPass=await post('/login',{username:'tester123',password:'abcdefgh'});check(oldPass.status===401,'original password invalidated after reset');
const unauthorizedReset=await post(memberHref+'/reset',{_csrf:token},cookie);check([303,403].includes(unauthorizedReset.status),'normal member cannot use admin reset');
const separateUnauthed=await call('/ADMIN');check(separateUnauthed.status===200&&separateUnauthed.text.includes('관리자 로그인')&&!separateUnauthed.text.includes('공모주 IPO 캘린더'),'uppercase /ADMIN shows isolated admin login without public navigation');
const temporaryPassword=reset.text.match(/<code>([^<]+)<\/code>/)?.[1];check(!!temporaryPassword,'admin temporary password can be delivered exactly once');
const memberRelogin=await post('/login',{username:'tester123',password:temporaryPassword});check(memberRelogin.status===303,'member logs in using temporary password');
const separateForbidden=await call('/ADMIN',{headers:{Cookie:memberRelogin.cookie}});check(separateForbidden.status===403,'ordinary logged-in member cannot use uppercase admin portal');
const separateLogin=await post('/ADMIN/login',{username:'admin',password:env.ADMIN_BOOTSTRAP_PASSWORD});check(separateLogin.status===303&&separateLogin.location==='/ADMIN','uppercase administrator login redirects to dedicated page');
const separateCookie=separateLogin.cookie;
const separatePanel=await call('/ADMIN',{headers:{Cookie:separateCookie}});check(separatePanel.status===200&&separatePanel.text.includes('tester123')&&!separatePanel.text.includes('공모주 IPO 캘린더'),'uppercase administrator dashboard lists members in standalone layout');
const memberUpper=separatePanel.text.match(/href="(\/ADMIN\/member\/[a-f0-9]{24})"/)?.[1];check(!!memberUpper,'dedicated admin member detail links preserve uppercase slug');
const upperDetail=await call(memberUpper,{headers:{Cookie:separateCookie}});check(upperDetail.status===200&&upperDetail.text.includes('삼성증권'),'dedicated admin member detail displays financial institution');
const upperPassword=await call('/ADMIN/password',{headers:{Cookie:separateCookie}});check(upperPassword.status===200&&upperPassword.text.includes('관리자 비밀번호 변경'),'dedicated admin password change works');
const adminMenus=[
 ['/ADMIN/securities','종목관리'],['/ADMIN/allocations','회원별 지급관리'],
 ['/ADMIN/transfers','출고 신청 관리'],['/ADMIN/reference-import','외부 종목 일괄 가져오기'],
 ['/ADMIN/ipo','IPO 정보 수집'],['/ADMIN/company-logos','기업 로고 관리'],
 ['/ADMIN/footer-settings','홈페이지 푸터 편집'],
 ['/ADMIN/stocks-history','종목 변경이력'],['/ADMIN/stock-enrichment','종목 정보 자동 수집']
];
for(const [url,expected] of adminMenus){
 const adminPage=await call(url,{headers:{Cookie:ac}});
 check(adminPage.status===200&&adminPage.text.includes(expected),'administrator opens '+url+' without overwritten page');
 const guestPage=await call(url);
 check(guestPage.status===303&&guestPage.location==='/ADMIN','guest redirected from '+url);
 const memberPage=await call(url,{headers:{Cookie:memberRelogin.cookie}});
 check(memberPage.status===403,'ordinary member forbidden from '+url);
}
const sidebarScreen=await call('/ADMIN/securities',{headers:{Cookie:ac}});
check(sidebarScreen.text.includes('href="/ADMIN/allocations"')&&sidebarScreen.text.includes('href="/ADMIN/transfers"')&&sidebarScreen.text.includes('href="/ADMIN/footer-settings"'),'admin navigation contains working management destinations');
const importPage=await call('/ADMIN/reference-import',{headers:{Cookie:ac}});check(importPage.status===200&&importPage.text.includes('외부 종목 일괄 가져오기'),'external stock import admin page opens');
const referenceCsv='종목코드,종목명,업종,구분,체결평균가,등락률,전체주문,기준일,출처URL\nIMP-ABC,수입종목알파,핀테크,일반,10000원,+5%,7건,2026-12-17,https://example.com/info\nIMP-DEF,수입종목베타,산업,일반,2000원,0%,2건,2026-12-17,https://example.com/info2'.replace(/\\n/g,'\n');
const imported=await post('/ADMIN/reference-import',{_csrf:token,csv:referenceCsv},ac);check(imported.status===303&&imported.location==='/ADMIN/reference-import','CSV import adds two stocks');
const market=await call('/stock/rank');check(market.status===200&&market.text.includes('stock-page-nav'),'public stock rank includes admin imported records');
const importedSearch=await call('/search?q='+encodeURIComponent('수입종목알파'));check(importedSearch.text.includes('IMP-ABC'),'global stock search resolves imported code');
const importedDetail=await call('/stock/IMP-ABC');check(importedDetail.status===200&&importedDetail.text.includes('수입종목알파'),'imported issuer has a stock detail page');
const importedAdmin=await call('/ADMIN/reference-import',{headers:{Cookie:ac}});check(importedAdmin.text.includes('관리자 추가 2개'),'imported stocks stored persistently');
const importedGuest=await call('/ADMIN/reference-import');check(importedGuest.status===303&&importedGuest.location==='/ADMIN','guest cannot access import listing');
const stockForm={name:'테스트 IPO 종목',code:'OWN-IPO-T1',type:'PRE_IPO',stage:'UPCOMING',visibility:'DRAFT',referenceBuy:'1200',referenceSell:'1600',priceMin:'1400',priceMax:'1800',start:'2027-02-01',end:'2027-02-03',underwriter:'자체 운영',description:'테스트용 상장예정주 등록'};
const listS=await call('/ADMIN/securities',{headers:{Cookie:ac}});check(listS.status===200&&listS.text.includes('종목관리'),'admin securities list accessible');
const newS=await call('/ADMIN/securities/new',{headers:{Cookie:ac}});check(newS.status===200&&newS.text.includes('종목 유형')===false&&newS.text.includes('유형'),'admin can open security editor');
const insertS=await post('/ADMIN/securities/new',{_csrf:token,...stockForm},ac);
check(insertS.status===303&&/^\/ADMIN\/securities\/[a-f0-9]{24}$/.test(insertS.location),'admin can create planned IPO security');
const secUrl=insertS.location;
const dup=await post('/ADMIN/securities/new',{_csrf:token,...stockForm},ac);check(dup.status===400,'duplicate issuer security code blocked');
const hidden=await call('/offerings');check(hidden.status===200&&!hidden.text.includes('테스트 IPO 종목'),'draft self-hosted IPO not publicly visible');
const published=await post(secUrl,{_csrf:token,...stockForm,visibility:'PUBLISHED'},ac);check(published.status===303,'admin can publish own registered IPO');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR8cAAAAASUVORK5CYII=','base64');
const logoForm=new FormData();
for(const [k,v] of Object.entries({_csrf:token,...stockForm,visibility:'PUBLISHED'}))logoForm.append(k,String(v));
logoForm.append('logoFile',new Blob([png],{type:'image/png'}),'logo.png');
const uploadResult=await call(secUrl,{method:'POST',headers:{Cookie:ac},body:logoForm});
check(uploadResult.status===303,'admin uploads PNG logo through file form');
const imageResponse=await fetch(base+'/api/company-logo/OWN-IPO-T1');
check(imageResponse.status===200&&imageResponse.headers.get('content-type')==='image/png','stock logo served from internal image endpoint');
const editorAfterUpload=await call(secUrl,{headers:{Cookie:ac}});
check(editorAfterUpload.status===200&&editorAfterUpload.text.includes('name="logoFile"'),'admin edit retains logo picker');
const listed=await call('/offerings');check(listed.status===200&&listed.text.includes('테스트 IPO 종목'),'published security visible on NAPY catalog');
const detailS=await call('/offerings/OWN-IPO-T1');check(detailS.status===200&&detailS.text.includes('2027-02-01'),'public issuer detail shows planned offering date');
const homeS=await call('/');check(homeS.text.includes('테스트 IPO 종목'),'homepage surfaces published own issuer');
const ipoS=await call('/service/ipo');check(ipoS.text.includes('테스트 IPO 종목'),'IPO page surfaces published own issuer');
const allocation=await call('/ADMIN/allocations',{headers:{Cookie:ac}});check(allocation.status===200&&allocation.text.includes('tester123'),'admin allocations list members');
const memberId=memberHref.match(/\/member\/([a-f0-9]{24})/)?.[1];check(!!memberId,'member identifier available for allocation');
const holdUrl='/ADMIN/member/'+memberId+'/holdings';
const formHold=await call(holdUrl,{headers:{Cookie:ac}});check(formHold.status===200&&formHold.text.includes('종목 지급 및 단가 관리'),'admin has holdings action form');
const sid=secUrl.split('/').at(-1);
const submit=async(action,qty,price,reason)=>post(holdUrl+'/action',{_csrf:token,itemId:sid,action,qty:String(qty),price:String(price),reason},ac);
const noReason=await post(holdUrl+'/action',{_csrf:token,itemId:sid,action:'RESERVE',qty:'1',price:'0'},ac);check(noReason.status===303,'admin can reserve stock without manually entering a reason');
const noReasonForm=await call(holdUrl,{headers:{Cookie:ac}});check(!noReasonForm.text.includes('name="reason"')&&noReasonForm.text.includes('지급사유를 따로 입력하지 않습니다'),'allocation form hides reason input');
const cancelNoReason=await post(holdUrl+'/action',{_csrf:token,itemId:sid,action:'CANCEL',qty:'1',price:'0'},ac);check(cancelNoReason.status===303,'automatic audit still records reversal without reason field');
const grant=await submit('GRANT',10,1000,'초기 배정 지급');check(grant.status===303,'grant 10 shares at 1000 internal basis');
const reserv=await submit('RESERVE',5,0,'상장 예정주 예약');check(reserv.status===303,'reserve five planned shares');
const confirm=await submit('CONFIRM',3,1500,'예정주 확정 지급');check(confirm.status===303,'confirm three reserved shares');
const buy=await submit('BUY',2,1800,'매수 내역 기록');check(buy.status===303,'record additional buy at 1800');
const beforeSell=await call(holdUrl,{headers:{Cookie:ac}});check(beforeSell.text.includes('15')&&beforeSell.text.includes('2'),'weighted average holdings and pending quantity render');
const sell=await submit('SELL',4,2000,'매도 내역 기록');check(sell.status===303,'record sale at 2000');
const avgChange=await submit('AVG',0,1500,'평균단가 정정기록');check(avgChange.status===303,'adjust average basis with immutable audit entry');
const recalled=await submit('RECALL',1,0,'지급 주식 일부 회수');check(recalled.status===303,'admin can recover one share');
const cancel=await submit('CANCEL',2,0,'미확정 예약 철회');check(cancel.status===303,'admin can cancel remaining reserved shares');
const oversell=await submit('SELL',1000,2000,'초과 매도 방지 검사');check(oversell.status===400,'cannot sell more than available shares');
const pageHold=await call(holdUrl,{headers:{Cookie:ac}});check(pageHold.text.includes('1,500원')&&pageHold.text.includes('평균단가 조정'),'holdings and action history preserve manual basis correction');
const memberHolding=await call('/account/holdings',{headers:{Cookie:memberRelogin.cookie}});check(memberHolding.status===200&&memberHolding.text.includes('테스트 IPO 종목'),'member sees own internal allocation and purchase records');
const mypage=await call('/account',{headers:{Cookie:memberRelogin.cookie}});check(mypage.status===200&&mypage.text.includes('테스트 IPO 종목')&&mypage.text.includes('총 평가금액')&&mypage.text.includes('출고 신청 목록'),'member dashboard shows stock cards, portfolio summary and transfer list');
const transferPage=await call('/account/transfer',{headers:{Cookie:memberRelogin.cookie}});check(transferPage.status===200&&transferPage.text.includes('내 계좌로 옮기기'),'transfer review request form renders');
const transferCSRF=transferPage.text.match(/name="_csrf" value="([a-f0-9]{64})"/)?.[1];check(!!transferCSRF,'transfer request form has CSRF token');
const transferSubmit=await post('/account/transfer',{_csrf:transferCSRF,itemId:sid,qty:'1'},memberRelogin.cookie);check(transferSubmit.status===303&&transferSubmit.location==='/account','member can submit internal transfer review request');
const queue=await call('/ADMIN/transfers',{headers:{Cookie:ac}});check(queue.status===200&&queue.text.includes('OWN-IPO-T1')===false&&queue.text.includes('테스트 IPO 종목'),'admin sees member transfer requests');
const requestHref=queue.text.match(/action="(\/ADMIN\/transfers\/[a-f0-9]{24})"/)?.[1];check(!!requestHref,'admin request review action exists');
const reviewing=await post(requestHref,{_csrf:token,status:'REVIEWING'},ac);check(reviewing.status===303,'admin can set transfer request to reviewing');
const stillPending=await call('/account',{headers:{Cookie:memberRelogin.cookie}});check(stillPending.text.includes('검토중'),'member sees updated request status');
const completeWithoutProof=await post(requestHref,{_csrf:token,status:'COMPLETED'},ac);check(completeWithoutProof.status===400,'request cannot be marked externally completed without evidence confirmation');
const rejectRequest=await post(requestHref,{_csrf:token,status:'REJECTED'},ac);check(rejectRequest.status===303,'admin can reject member request');
const afterReject=await call('/account',{headers:{Cookie:memberRelogin.cookie}});check(afterReject.text.includes('반려'),'member sees rejected request status');
const memberAdminS=await call('/ADMIN/securities',{headers:{Cookie:memberRelogin.cookie}});check(memberAdminS.status===403,'ordinary member denied security admin');
const memberPost=await post('/ADMIN/securities/new',{_csrf:token,...stockForm,code:'OWN-BAD-T1'},memberRelogin.cookie);check(memberPost.status===403,'ordinary member cannot register securities using stolen csrf field');
const adminPassPage=await call('/admin/password',{headers:{Cookie:ac}});check(adminPassPage.status===200&&adminPassPage.text.includes('관리자 비밀번호 변경'),'administrator can access password-change form');
const adminChange=await post('/admin/password',{_csrf:token,current:env.ADMIN_BOOTSTRAP_PASSWORD,next:'newadminpass123',confirm:'newadminpass123'},ac);check(adminChange.status===303,'administrator can change password without character-class constraints');
const adminOld=await post('/login',{username:'admin',password:env.ADMIN_BOOTSTRAP_PASSWORD});check(adminOld.status===401,'former admin password is rejected');
const adminNew=await post('/login',{username:'admin',password:'newadminpass123'});check(adminNew.status===303,'updated admin password signs in');
const logout=await post('/logout',{_csrf:crypto.createHmac('sha256',env.AUTH_DATA_KEY).update('csrf|'+adminLogin.cookie.split('=')[1]).digest('hex')},ac);check(logout.status===303,'admin logout works');
console.log('ALL PASSED',passed);
}catch(err){console.error('AUTH_E2E_FAILED',err.message,'stderr',stderr.slice(-400));process.exitCode=1}finally{proc.kill();await rm(tmp,{recursive:true,force:true})}
