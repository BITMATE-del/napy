import {spawn} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';import path from 'node:path';import crypto from 'node:crypto';
const tmp=await mkdtemp(path.join(os.tmpdir(),'napy-auth-test-'));
const env={...process.env,PORT:'4459',AUTH_DATA_KEY:crypto.randomBytes(32).toString('hex'),ADMIN_BOOTSTRAP_PASSWORD:'bootstrap-test-admin-2026',AUTH_DATA_PATH:path.join(tmp,'members.enc'),NODE_ENV:'test'};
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
const cookie=registration.cookie;const prof=await call('/account',{headers:{Cookie:cookie}});check(prof.status===200&&prof.text.includes('tester123')&&prof.text.includes('1234-5678'),'member profile shows own account');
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
const adminPassPage=await call('/admin/password',{headers:{Cookie:ac}});check(adminPassPage.status===200&&adminPassPage.text.includes('관리자 비밀번호 변경'),'administrator can access password-change form');
const adminChange=await post('/admin/password',{_csrf:token,current:env.ADMIN_BOOTSTRAP_PASSWORD,next:'newadminpass123',confirm:'newadminpass123'},ac);check(adminChange.status===303,'administrator can change password without character-class constraints');
const adminOld=await post('/login',{username:'admin',password:env.ADMIN_BOOTSTRAP_PASSWORD});check(adminOld.status===401,'former admin password is rejected');
const adminNew=await post('/login',{username:'admin',password:'newadminpass123'});check(adminNew.status===303,'updated admin password signs in');
const logout=await post('/logout',{_csrf:crypto.createHmac('sha256',env.AUTH_DATA_KEY).update('csrf|'+adminLogin.cookie.split('=')[1]).digest('hex')},ac);check(logout.status===303,'admin logout works');
console.log('ALL PASSED',passed);
}catch(err){console.error('AUTH_E2E_FAILED',err.message,'stderr',stderr.slice(-400));process.exitCode=1}finally{proc.kill();await rm(tmp,{recursive:true,force:true})}
