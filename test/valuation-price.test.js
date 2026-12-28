'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const securities=require('../securities');
const actor={username:'regression-admin'};
const form={name:'신규 평가 테스트 종목',code:'VAL2026',type:'PRE_IPO',stage:'OFFERING',visibility:'DRAFT',priceMin:'17500',priceMax:'20200',referenceBuy:'12500',referenceSell:'0',start:'',end:'',underwriter:'',description:''};
test('new security saves independent valuation price without changing IPO price range',()=>{
 const db={};
 const item=securities.upsert(db,{...form,valuationPrice:'17500'},actor);
 assert.equal(item.priceMin,17500);
 assert.equal(item.priceMax,20200);
 assert.equal(item.valuationPrice,17500);
 assert.match(securities.editor(db,item.id),/name="valuationPrice"/);
 assert.match(securities.editor(db,item.id),/value="17500"/);
 const updated=securities.upsert(db,{...form,valuationPrice:'20000'},actor,item.id);
 assert.equal(updated.valuationPrice,20000);
 assert.equal(updated.priceMin,17500);
 assert.equal(updated.priceMax,20200);
});
test('blank valuation is backwards compatible and invalid values are rejected',()=>{
 const db={};
 const item=securities.upsert(db,form,actor);
 assert.equal(item.valuationPrice,null);
 assert.throws(()=>securities.upsert(db,{...form,valuationPrice:'abc'},actor,item.id),/평가기준가/);
 assert.equal(item.valuationPrice,null);
});
