'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createCatalog}=require('../stock-catalog-engine');
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'stock-catalog-'));
const filename=path.join(directory,'history.json');
let at=Date.parse('2026-12-18T00:00:00Z');
const engine=createCatalog({filename,clock:()=>new Date(at).toISOString()});
try {
 const first=engine.reconcile({
  public:[{code:'abc123',name:'가상기업',category:'기타',price:'미제공'},{code:'ABC123',name:'중복된 행'}],
  theme:[{code:'ABC123',name:'가상기업',category:'핀테크'}],
  seed:[],import:[],
  ipo:[{code:'ABC123',company:'가상기업',offeringPrice:10000},{code:'000001',company:'공모주전용',subscriptionStart:'2026-12-18'}]
 });
 assert.equal(first.stored,2);
 assert.equal(first.duplicateInputs.public,1);
 assert.equal(engine.all().length,1);
 assert.equal(engine.all({includeIpoOnly:true}).length,2);
 assert.equal(engine.projection('abc123').name,'가상기업');
 assert.equal(engine.projection('ABC123').category,'핀테크');
 assert.equal(engine.projection('ABC123').offeringPrice,10000);
 assert.equal(engine.list({category:'핀테크'}).count,1);
 const priorChanges=engine.status().changeCount;
 at+=1000;
 const unchanged=engine.reconcile({public:[{code:'ABC123',name:'가상기업',category:'기타',price:'미제공'}],theme:[{code:'ABC123',name:'가상기업',category:'핀테크'}],seed:[],import:[],ipo:[{code:'ABC123',company:'가상기업',offeringPrice:10000},{code:'000001',company:'공모주전용',subscriptionStart:'2026-12-18'}]});
 assert.equal(unchanged.changes,0);
 assert.equal(engine.status().changeCount,priorChanges);
 at+=1000;
 engine.reconcile({public:[],theme:[],seed:[],import:[],ipo:[{code:'ABC123',company:'가상기업',offeringPrice:11000}]});
 assert.equal(engine.history('ABC123').changes[0].before,10000);
 assert.equal(engine.history('ABC123').changes[0].after,11000);
 assert.equal(engine.all().length,1,'partial sources may not erase known stocks');
 const persisted=createCatalog({filename,clock:()=>new Date(at).toISOString()});
 assert.equal(persisted.status().total,2);
 assert.equal(persisted.projection('abc123').category,'핀테크');
 console.log('stock catalog tests passed');
} finally { fs.rmSync(directory,{recursive:true,force:true}) }
