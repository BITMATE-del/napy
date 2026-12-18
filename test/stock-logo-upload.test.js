'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {PassThrough}=require('node:stream');
const logos=require('../stock-company-logos');
const securities=require('../securities');
const auth=require('../auth');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR8cAAAAASUVORK5CYII=','base64');

test('admin security editor exposes native file picker with multipart encoding',()=>{
 const html=securities.editor({securities:{items:[],events:[],audit:[]}},null);
 assert.match(html,/enctype="multipart\/form-data"/);
 assert.match(html,/name="logoFile"/);
 assert.match(html,/type="file"/);
 assert.match(html,/accept="image\/png,image\/jpeg,image\/webp,image\/gif/);
});

test('uploaded PNG is saved to disk and served using internal company logo URL',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'napy-logo-upload-'));
 try{
  const store=logos.createStore({filename:path.join(dir,'map.json'),imageDir:path.join(dir,'images')});
  assert.throws(()=>store.validateUpload(Buffer.from('<svg><script>alert(1)</script></svg>'),'image/svg+xml'),/이미지|형식/);
  assert.throws(()=>store.validateUpload(Buffer.alloc(800001), 'image/png'),/800KB/);
  assert.equal(store.upload('OWN-IPO-T1','새 종목',png,'image/png'),'/api/company-logo/OWN-IPO-T1');
  assert.equal(store.get('OWN-IPO-T1'),'\/api/company-logo/OWN-IPO-T1');
  const html=store.icon('OWN-IPO-T1','새 종목');
  assert.match(html,/src="\/api\/company-logo\/OWN-IPO-T1"/);
  const restarted=logos.createStore({filename:path.join(dir,'map.json'),imageDir:path.join(dir,'images')});
  assert.equal(restarted.get('OWN-IPO-T1'),'/api/company-logo/OWN-IPO-T1');
  const parts=[];
  const res={writeHead:(code,headers)=>parts.push({code,headers}),end:bytes=>parts.push(bytes)};
  await restarted.serve({method:'GET'},res,'OWN-IPO-T1');
  assert.equal(parts[0].code,200);
  assert.equal(parts[0].headers['Content-Type'],'image/png');
  assert.deepEqual(parts[1],png);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});

test('multipart decoder preserves uploaded bytes and Korean stock name',async()=>{
 const boundary='----NapytEstx004';
 const header=Buffer.from('--'+boundary+'\r\nContent-Disposition: form-data; name="_csrf"\r\n\r\nsecret\r\n--'+boundary+'\r\nContent-Disposition: form-data; name="name"\r\n\r\n새 공모주\r\n--'+boundary+'\r\nContent-Disposition: form-data; name="logoFile"; filename="logo.png"\r\nContent-Type: image/png\r\n\r\n','utf8');
 const ending=Buffer.from('\r\n--'+boundary+'--\r\n');
 const req=new PassThrough();
 req.headers={'content-type':'multipart/form-data; boundary='+boundary};
 const result=auth.multipartBody(req);
 req.end(Buffer.concat([header,png,ending]));
 const form=await result;
 assert.equal(form.name,'새 공모주');
 assert.equal(form._csrf,'secret');
 assert.equal(form.logoFile.contentType,'image/png');
 assert.deepEqual(form.logoFile.bytes,png);
});
