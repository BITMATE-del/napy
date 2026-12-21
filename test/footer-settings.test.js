'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const footer=require('../footer-settings');
test('footer shows brand and links without the unused right-side accreditation placeholder',()=>{
 const rendered=footer.publicFooter();
 assert.match(rendered,/footer-logo-column/);assert.match(rendered,/reference-footer-body/);assert.doesNotMatch(rendered,/reference-footer-side|footer-accreditation-placeholder|footer-company-details-placeholder|footer-address-placeholder/);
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
test('footer editor exposes editable logo, company details and all navigation fields',()=>{
 const html=footer.adminView('token');
 for(const field of ['brandName','companyName','representative','registration','phone','address','copyright','nav1Label','nav1Url','nav6Label','nav6Url']){
  assert.ok(html.includes('name="'+field+'"'),field+' missing');
 }
 assert.match(html,/name="_csrf" value="token"/);
});

test('footer editor supports uploaded brand logo, while no longer displaying badge picker',()=>{
 const form=footer.adminView('testtoken');
 assert.match(form,/enctype="multipart\/form-data"/);
 assert.match(form,/name="footerBrandFile"/);
 assert.doesNotMatch(form,/name="footerBadgeFile"/);
 assert.doesNotMatch(form,/name="brandImageUrl"/);
 assert.match(form,/푸터 로고 이미지 변경 \(파일 찾기\)/);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR8cAAAAASUVORK5CYII=','base64');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'footer-art-test-'));
 try{
  assert.equal(footer.saveAsset('brand',png,dir),'/api/footer-asset/brand');
  assert.equal(footer.saveAsset('badge',png,dir),'/api/footer-asset/badge');
  const result=[];
  footer.serveAsset({method:'GET'},{writeHead:(status,headers)=>result.push({status,headers}),end:bytes=>result.push(bytes)},'brand',dir);
  assert.equal(result[0].status,200);
  assert.equal(result[0].headers['Content-Type'],'image/png');
  assert.deepEqual(result[1],png);
  assert.throws(()=>footer.imageType(Buffer.from('<svg></svg>')),/이미지만/);
  const valid=footer.validate({brandImageUrl:'/api/footer-asset/brand',accreditationImageUrl:'/api/footer-asset/badge'});
  assert.equal(valid.brandImageUrl,'/api/footer-asset/brand');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
