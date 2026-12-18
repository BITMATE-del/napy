'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const footer=require('../footer-settings');
test('reference footer keeps three zones, six policy links and no foreign company credentials',()=>{
 const rendered=footer.publicFooter();
 assert.match(rendered,/footer-logo-column/);assert.match(rendered,/reference-footer-body/);assert.match(rendered,/reference-footer-side/);
 assert.equal((rendered.match(/class="footer-links"/g)||[]).length,1);
 assert.equal((rendered.match(/<nav class="footer-links"[\s\S]*?<\/nav>/g)?.[0].match(/<a /g)||[]).length,6);
 assert.doesNotMatch(rendered,/696-86-03457|금융위원회 혁신금융서비스 사업자|네이버페이비상장/);
});
test('admin footer config persists and renders only configured business fields',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'footer-config-'));
 try{
  const file=path.join(dir,'settings.json'),store=footer.createStore(file);
  const body=store.save({brandName:'테스트비상장',brandMark:'T',companyName:'테스트컴퍼니',representative:'테스트대표',registration:'000-00-00000',phone:'1234-5678',address:'서울시 테스트로',copyright:'© 테스트컴퍼니'});
  assert.equal(body.companyName,'테스트컴퍼니');
  assert.equal(footer.createStore(file).load().address,'서울시 테스트로');
  assert.throws(()=>store.save({brandName:'X',brandImageUrl:'javascript:alert(1)'}),/HTTPS/);
  assert.throws(()=>store.save({brandName:'X',accreditationImageUrl:'https://example.com/evil.html'}),/PNG/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('footnote editor includes every identity and optional certification input',()=>{
 const html=footer.adminView('token');
 for(const field of ['brandName','brandImageUrl','companyName','representative','registration','phone','address','copyright','accreditationTitle','accreditationUrl','accreditationImageUrl']){
  assert.ok(html.includes('name="'+field+'"'),field+' missing');
 }
 assert.match(html,/name="_csrf" value="token"/);
});
