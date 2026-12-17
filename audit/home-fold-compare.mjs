import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
await fs.mkdir('home-screenshot-audit',{recursive:true});
const proc=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'4498'},stdio:['ignore','pipe','pipe']});let stderr='';proc.stderr.on('data',x=>stderr+=x.toString());
let browser;const output={};try{
 let ready=false;for(let i=0;i<40;i++){try{const r=await fetch('http://localhost:4498/health');if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,250))}if(!ready)throw Error('Local server unavailable '+stderr);
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 for(const [name,url] of [['original','https://ustock.naver.com/'],['napy','http://localhost:4498/']]){
 const context=await browser.newContext({viewport:{width:1440,height:834},deviceScaleFactor:1,locale:'ko-KR'}),page=await context.newPage();
 const issues=[];page.on('pageerror',e=>issues.push(e.message));let response=null;
 try{response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});await page.waitForTimeout(850);await page.screenshot({path:'home-screenshot-audit/'+name+'.png',fullPage:false,animations:'disabled'});
 const metrics=await page.evaluate(()=>{const q=selector=>{const el=document.querySelector(selector);if(!el)return null;const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,color:s.color}};return {header:q('header'),brand:q('header a.brand-blank,header a[aria-label="Npay 비상장 홈"]'),logo:q('header .reference-logo-wordmark, header a[aria-label="Npay 비상장 홈"] svg'),search:q('header .search-wrap,header form'),navFirst:q('header .nav>a:first-child,header a[data-gnb-label]:first-of-type'),appIcon:q('header .reference-app-logo,header button[aria-label="앱 다운로드"]'),title:q('.ranking .sectop h2'),rank:q('.ranking'),table:q('.ranking table'),firstPrice:q('.ranking tbody tr:first-child td:nth-child(2)'),firstRow:q('.ranking tbody tr:first-child'),sidebar:q('.ipo-sidebar'),sidebarTitle:q('.ipo-head h2'),sidebarTab:q('.ipo-switch'),sidebarFirstCard:q('.ipo-entry-card'),tableRows:document.querySelectorAll('.ranking tbody tr').length,sideCards:document.querySelectorAll('.ipo-entry-card').length,overflow:document.documentElement.scrollWidth>innerWidth}});
 output[name]={status:response.status(),metrics,issues};console.log(name,JSON.stringify(output[name]));
 }catch(e){output[name]={status:response?.status(),error:e.message,issues};console.log(name,'FAILED',e.message)}
 await context.close();
 }
 await fs.writeFile('home-screenshot-audit/metrics.json',JSON.stringify(output,null,2));
 if(output.napy?.metrics?.tableRows!==10||output.napy?.issues?.length)throw Error('Homepage rendering failed validation');
}finally{await browser?.close();proc.kill()}
