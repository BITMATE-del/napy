'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const logos=require('../stock-company-logos');
const presentation=require('../ipo-presentation');

test('uses actual known company logo by canonical stock code',()=>{
 const url=logos.get('450550','제이앤티지');
 assert.ok(url&&url.startsWith('https://static.ustockplus.com/'));
 assert.ok(logos.icon('450550','제이앤티지').includes('<img '));
 assert.ok(logos.status().seeded>=400);
});
test('shows readable initials without pretending an unknown SPAC has an official logo',()=>{
 const html=logos.icon('0259N0','비엔케이제4호기업인수목적');
 assert.ok(html.includes('data-stock-code="0259N0"'));
 assert.ok(html.includes('비엔'));
 assert.ok(!html.includes('▦'));
});
test('rejects mismatching stock logo and non-image paths',()=>{
 const payload='0:'+JSON.stringify({stock:{stockCode:'450550',stockName:'제이앤티지',logoUrl:'https://static.ustockplus.com/admin/2026-10/company.jpg'}})+'\n';
 const html='<html><title>제이앤티지</title><script>self.__next_f.push([1,'+JSON.stringify(payload)+'])</script></html>';
 assert.equal(logos.logoFromPublicPage(html,'제이앤티지'),'https://static.ustockplus.com/admin/2026-10/company.jpg');
 assert.equal(logos.logoFromPublicPage(html,'다른기업'),null);
 assert.equal(logos.logoFromPublicPage(html.replace('company.jpg','company.html'),'제이앤티지'),null);
});
test('homepage IPO cards reuse central icon markup',()=>{
 const now=new Date('2026-12-18T00:00:00Z');
 const snapshot={records:[{id:'ipo:450550',code:'450550',company:'제이앤티지',subscriptionStart:'2026-12-29',subscriptionEnd:'2026-12-30'}]};
 const out=presentation.homeSidebar(snapshot,now);
 assert.ok(out.includes('ipo-company-mark'));
 assert.ok(out.includes('static.ustockplus.com'));
});
test('registry saves verified manual image overrides and survives restart',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stock-logo-'));
 try{
  const filename=path.join(dir,'logos.json');
  const store=logos.createStore({filename,transport:{get:async()=>{throw Error('offline')}}});
  store.set('0259N0','비엔케이제4호기업인수목적','https://static.ustockplus.com/logo/company/81.png');
  const again=logos.createStore({filename,transport:{get:async()=>{throw Error('offline')}}});
  assert.ok(again.get('0259N0').endsWith('/81.png'));
  assert.throws(()=>again.set('0259N0','test','https://evil.example/test.png'),/Invalid/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
