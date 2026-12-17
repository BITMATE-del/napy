import {chromium} from 'playwright';import fs from 'node:fs/promises';
await fs.mkdir('header-reference-inspection',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1440,height:800},locale:'ko-KR'});
await page.goto('https://ustock.naver.com/',{waitUntil:'domcontentloaded',timeout:45000});await page.waitForTimeout(500);
const data=await page.evaluate(()=>{
const nodes=[...document.querySelectorAll('header,header a,header img,header svg,header button,header input')].slice(0,90);
return nodes.map((x,i)=>{const r=x.getBoundingClientRect(),c=getComputedStyle(x);return {i,tag:x.tagName,className:typeof x.className==='string'?x.className:'',outer:x.outerHTML.slice(0,4500),text:x.textContent.trim().slice(0,65),rect:{x:r.x,y:r.y,w:r.width,h:r.height},style:{fontFamily:c.fontFamily,fontWeight:c.fontWeight,fontSize:c.fontSize,color:c.color}}});
});
await fs.writeFile('header-reference-inspection/dom.json',JSON.stringify(data,null,2));
const logo=data.find(x=>x.tag.toLowerCase()==='svg'&&Math.round(x.rect.w)===120)?.outer;
const app=data.find(x=>x.tag.toLowerCase()==='svg'&&Math.round(x.rect.w)===34)?.outer;
if(!logo?.startsWith('<svg')||!logo.endsWith('</svg>')||!app?.startsWith('<svg')||!app.endsWith('</svg>'))throw Error('Original public SVG assets not accessible');
await fs.mkdir('public/reference-brand',{recursive:true});
await fs.writeFile('public/reference-brand/npay-wordmark.svg',logo.replace('width="120"','width="120"')+'\n');
await fs.writeFile('public/reference-brand/npay-app.svg',app+'\n');
console.log(data.filter(x=>x.tag==='SVG'||x.tag==='IMG'||x.tag==='HEADER').map(x=>({tag:x.tag,rect:x.rect,outer:x.outer.slice(0,320)})));await browser.close();