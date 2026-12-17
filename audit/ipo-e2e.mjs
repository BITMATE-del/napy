import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'4319'},stdio:['ignore','pipe','pipe']});
let err='';server.stderr.on('data',x=>{err+=x.toString()});
async function ready(){for(let i=0;i<40;i++){try{const r=await fetch('http://127.0.0.1:4319/health');if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw Error('Server did not start: '+err)}
const results=[];const assert=(cond,label)=>{results.push({label,pass:!!cond});if(!cond)throw Error(label)};
let browser;
try{
await ready();browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1440,height:900},locale:'ko-KR'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
let res=await page.goto('http://127.0.0.1:4319/service/ipo?year=2026&month=12',{waitUntil:'domcontentloaded'});
assert(res.status()===200,'December calendar returns HTTP 200');
const geometry=await page.evaluate(()=>{const rect=selector=>{const r=document.querySelector(selector)?.getBoundingClientRect();return r?{x:r.x,y:r.y,width:r.width}:null};return {calendar:rect(".ipo-calendar-left"),month:rect(".ipo-month-bar h2"),sidebar:rect(".ipo-current-side")}});console.log('CALENDAR_GEOMETRY',JSON.stringify(geometry));assert(geometry.calendar&&geometry.calendar.x>95&&geometry.calendar.x<150,'Calendar aligns to centered page width');assert(geometry.month&&geometry.month.y>225&&geometry.month.y<290,'Calendar month row matches reference vertical position');assert(geometry.sidebar&&geometry.sidebar.x>950&&geometry.sidebar.x<1050,'IPO sidebar aligns next to calendar');
await page.evaluate(()=>window.scrollTo(0,650));await page.waitForTimeout(180);const sticky=await page.evaluate(()=>({header:document.querySelector('header.header')?.getBoundingClientRect().top,tabs:document.querySelector('.service-tabs')?.getBoundingClientRect().top}));console.log('IPO_STICKY',JSON.stringify(sticky));assert(Math.abs(sticky.header)<3,'Global header stays fixed while calendar scrolls');assert(sticky.tabs>=83&&sticky.tabs<=90,'IPO tabs stick immediately under header');await page.evaluate(()=>window.scrollTo(0,0));
assert(await page.locator('.ipo-week-row').count()>=5,'Week-row grid has at least five weeks');
assert(await page.locator('[data-filter-type]').count()===10,'Ten IPO stage filters render');
assert(await page.locator('[data-calendar-date]').count()===25,'Five weekdays per week');
let pill=page.locator('[data-filter-type="forecast"]');
const bar=page.locator('.ipo-event[data-event-type="forecast"]').first();
assert(await bar.count()>0,'Demand forecast bars render');
await pill.click();assert(await bar.isHidden(),'Forecast filter hides matching event bars');
await pill.click();assert(await bar.isVisible(),'Forecast filter restores matching bars');
await page.locator('[data-calendar-date="2026-12-03"] time').click();assert(await page.locator('#ipo-day-selected').isVisible(),'Calendar day displays event list');
await page.locator('.ipo-event').first().click();assert(await page.locator('#ipo-event-detail').isVisible(),'Event bar opens issuer detail dialog');
assert((await page.locator('#ipo-event-name').textContent()).trim().length>0,'Event dialog displays issuer name');
await page.locator('#ipo-event-close').click();assert(await page.locator('#ipo-event-detail').isHidden(),'Event dialog close works');
await page.locator('[data-side-tab="진행"]').click();assert(await page.getByText('현재 진행중인 청약이 없어요').isVisible(),'Ongoing tab displays correct empty state');
await page.locator('[data-side-tab="예정"]').click();assert(await page.locator('.ipo-side-card').count()===5,'Upcoming tab renders first five issuer cards');await page.getByRole("button",{name:"2",exact:true}).click();assert(await page.locator('.ipo-side-card').count()===2,'Second page renders two remaining issuer cards');await page.getByRole("button",{name:"1",exact:true}).click();assert(await page.locator('.ipo-side-card').count()===5,'Pagination returns to first page');
await page.locator('.ipo-side-card').first().click();assert(await page.locator('#ipo-event-detail').isVisible(),'Upcoming issuer card opens detail dialog');
const href=await page.locator('#ipo-event-direct').getAttribute('href');assert(href.includes('/service/ipo/0259N0'),'Issuer detail link uses original verified security code');
await page.locator('#ipo-event-direct').click();assert(page.url().includes('/service/ipo/0259N0'),'Issuer detail route navigates correctly');
assert(await page.getByText('7,810,000주').count()>0,'Issuer detailed share information renders');
await page.goto('http://127.0.0.1:4319/service/ipo?year=2027&month=1');
assert(await page.locator('.ipo-event').count()>=10,'January includes forecast and subscription ranges');
await page.locator('a[aria-label="다음 달"]').click();
assert(await page.locator('.ipo-month-bar h2').textContent().then(x=>x.includes('2027년 2월')),'Month navigation reaches February');
assert(errors.length===0,'No browser JavaScript errors');
const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
await mobile.goto('http://127.0.0.1:4319/service/ipo?year=2027&month=1');
assert(await mobile.locator('.ipo-month-bar h2').isVisible(),'Mobile calendar heading renders');
assert(await mobile.locator('[data-filter-type]').count()===10,'Mobile retains full filter set');
await fs.writeFile('ipo-e2e-results.json',JSON.stringify({results,errors},null,2));
console.log(JSON.stringify({total:results.length,passed:results.filter(x=>x.pass).length,errors}));
}catch(e){console.error('E2E FAIL:',e.message);await fs.writeFile('ipo-e2e-results.json',JSON.stringify({results,error:e.message},null,2));process.exitCode=1}
finally{await browser?.close();server.kill('SIGTERM')}
