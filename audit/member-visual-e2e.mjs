import {createRequire} from 'node:module';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url),mypage=require('../member-mypage');
const member={id:'sample',name:'김태선',broker:'키움증권',account:'****1234'};
const sample={users:[member],securities:{items:[{id:'item1',name:'제논',code:'000001',type:'IPO',referenceSell:9700}],events:[{id:'entry1',at:'2026-12-10T10:01:00.000Z',memberId:'sample',userId:'sample',itemId:'item1',code:'000001',action:'GRANT',qty:2000,price:5000}]},stockTransferRequests:[]};
const pageHtml='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>'+mypage.view(sample,member)+'</body></html>';
await mkdir('member-visual-output',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const output={};
for(const [name,w,h] of [['mobile',390,844],['reference',500,835],['desktop',1440,900]]){
 const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,locale:'ko-KR'}),page=await ctx.newPage();
 await page.setContent(pageHtml,{waitUntil:'load'});
 const metrics=await page.evaluate(()=>{const bb=s=>{const r=document.querySelector(s)?.getBoundingClientRect();return r?{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}:null};return {shell:bb('.ipo-my-root'),summary:bb('.ipo-my-summary'),card:bb('.ipo-my-stock'),title:document.querySelector('.ipo-my-title')?.textContent,events:document.querySelectorAll('.ipo-my-event').length,overflow:document.documentElement.scrollWidth>innerWidth}});
 await page.screenshot({path:'member-visual-output/'+name+'.png',fullPage:true});output[name]=metrics;console.log(name,JSON.stringify(metrics));
 if(metrics.events!==1||metrics.overflow)throw Error('Layout check failed '+name);
 await ctx.close();
}
await browser.close();
await writeFile('member-visual-output/metrics.json',JSON.stringify(output,null,2));
