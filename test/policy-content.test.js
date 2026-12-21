'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const pages=require('../policy-content');
test('all six footer documents render substantive original service-specific content',()=>{
 for(const id of pages.IDS){
  const doc=pages.publicPage(id);
  assert.ok(doc.title&&doc.body.includes('content-document'));
  assert.ok(doc.body.length>500);
  assert.ok(!doc.body.includes('운영 법인 및 서비스 정책 확정 후 게시됩니다.'));
 }
});
test('document editing persists, preserves other pages and escapes markup',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'content-pages-'));
 try{
  const file=path.join(dir,'docs.json'),db=pages.createStore(file);
  assert.ok(db.get('terms').content.includes('서비스'));
  db.save('terms',{title:'새 이용약관',content:'# 안내\n\n회원 정보 관리 및 <script> 위험 내용을 안전하게 표시합니다.'});
  const reloaded=pages.createStore(file);
  assert.equal(reloaded.get('terms').title,'새 이용약관');
  assert.ok(reloaded.get('privacy').content.includes('개인정보'));
  const html=pages.contentHtml(reloaded.get('terms').content);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
  assert.throws(()=>db.save('terms',{title:'X',content:'짧음'}));
  assert.throws(()=>db.save('random',{title:'X',content:'123456789012345678901234567890'}));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('admin editor includes CSRF and reference comparison links',()=>{
 const html=pages.adminView('policy','csrf_token');
 assert.ok(html.includes('name="_csrf" value="csrf_token"'));
 assert.ok(html.includes('name="content"'));
 assert.ok(html.includes('static.ustockplus.com/policy/ustock.html'));
});
