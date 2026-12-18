'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {makeEngine}=require('../stock-enrichment-engine');
test('entire-catalog scanner keeps cursor, tracks changes and survives restart',async()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'stock-enrich-test-'));
 let now=Date.parse('2026-12-18T00:00:00Z'),hit=0;
 const catalog={all:()=>Array.from({length:7},(_,i)=>({code:String(i+1).padStart(6,'0'),name:'Test '+i}))};
 const cache=new Map(),rawData=new Map();
 const finance={
  peek:code=>cache.get(code)||null,
  summary:()=>({cached:cache.size}),
  get:async code=>{hit++;const old=cache.get(code);const data={annual:[{year:2025,revenue:rawData.get(code)||100}],balance:[],news:[],companyFacts:{}};
   const value={available:true,status:'available',checkedAt:now,data};cache.set(code,value);return value}
 };
 try{
  const file=path.join(folder,'enrich.json');
  const engine=makeEngine({catalog,finance,filename:file,now:()=>now,options:{batchSize:3,intervalMs:15*60000,successTtl:12*60000}});
  const first=await engine.run();assert.equal(first.processed,3);assert.equal(engine.status().coverage.partial,3);assert.equal(first.pendingBefore,7);
  const second=await engine.run();assert.equal(second.processed,3);
  const third=await engine.run();assert.equal(third.processed,1);
  assert.equal(hit,7);assert.equal(engine.status().coverage.pending,0);
  const restarted=makeEngine({catalog,finance,filename:file,now:()=>now,options:{batchSize:3,intervalMs:15*60000,successTtl:12*60000}});
  assert.equal(restarted.status().total,7);assert.equal(restarted.status().coverage.partial,7);
  now+=15*60000;rawData.set('000001',120);
  const fourth=await restarted.run();
  assert.equal(fourth.changed,1);assert.equal(restarted.status().latestChanges[0].fields[0].before,100);
  assert.equal(restarted.status().latestChanges[0].fields[0].after,120);
 }finally{fs.rmSync(folder,{recursive:true,force:true})}
});
test('source restriction pauses requests instead of repeatedly polling',async()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'stock-block-test-'));
 let now=Date.parse('2026-12-18T00:00:00Z'),hits=0;
 const finance={peek:()=>null,get:async()=>{hits++;return {available:false,status:'source_unavailable',reason:'HTTP 403',checkedAt:now}},summary:()=>({cached:0})};
 try{
 const engine=makeEngine({catalog:{all:()=>[{code:'111111',name:'Test'}]},finance,filename:path.join(folder,'state.json'),now:()=>now,options:{batchSize:5,intervalMs:60000}});
 const first=await engine.run();assert.equal(first.blocked,1);assert.equal(hits,1);
 const second=await engine.run();assert.equal(second.status,'paused');assert.equal(hits,1);
 }finally{fs.rmSync(folder,{recursive:true,force:true})}
});
