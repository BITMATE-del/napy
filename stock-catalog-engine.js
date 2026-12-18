'use strict';
// Public stock-catalog reconciliation. Never edits member balances or holdings.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const DEFAULT_PATH=process.env.STOCK_CATALOG_DATA_PATH||'/data/stock-catalog-revisions.json';
const KEYS=['name','englishName','category','market','stockType','logoUrl','price','change','orders','asOf','sourceUrl','ipoStage','subscriptionStart','subscriptionEnd','listingDate','offeringPrice'];
const norm=v=>String(v??'').normalize('NFKC').trim().toUpperCase();
const codeOK=x=>/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(x);
const clone=x=>JSON.parse(JSON.stringify(x));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sha=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function fields(item,source){
 const out={};
 if(source==='ipo'){const mapping={company:'name',phase:'ipoStage',offeringPrice:'offeringPrice',subscriptionStart:'subscriptionStart',subscriptionEnd:'subscriptionEnd',listingDate:'listingDate',sourceUrl:'sourceUrl'};for(const [from,to] of Object.entries(mapping)){const v=item?.[from];if(v!==undefined&&v!==null&&v!=='')out[to]=v}}
 else for(const k of KEYS)if(Object.prototype.hasOwnProperty.call(item||{},k)&&item[k]!==undefined&&item[k]!==null&&item[k]!=='')out[k]=item[k];
 return out;
}
function createCatalog(opts={}){
 const filename=opts.filename||DEFAULT_PATH,clock=opts.clock||(()=>new Date().toISOString());
 let state={version:1,updatedAt:null,records:{},changes:[],checks:{},lastSavedAt:null},loaded=false,saveError=null;
 const logs=[];
 const read=()=>{if(loaded)return;loaded=true;try{let d=JSON.parse(fs.readFileSync(filename,'utf8'));if(d.version===1&&d.records&&typeof d.records==='object')state={...state,...d}}catch(e){if(e.code!=='ENOENT'){saveError=e.message;logs.push({at:clock(),error:'read: '+e.message})}}};
 const persist=()=>{try{fs.mkdirSync(path.dirname(filename),{recursive:true});const tmp=filename+'.'+process.pid+'.tmp';const fd=fs.openSync(tmp,'w',0o600);try{fs.writeFileSync(fd,JSON.stringify({...state,lastSavedAt:clock()}));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(tmp,filename);state.lastSavedAt=clock();saveError=null;return true}catch(e){saveError=e.message;logs.push({at:clock(),error:e.message});return false}};
 function reconcile(sources,options={}){
  read();const now=clock();const changes=[],invalid=[],repeated={},seen={};
  const authorized=new Set(['public','theme','seed','import','ipo']);
  for(const [source,items] of Object.entries(sources||{})){
   if(!authorized.has(source)||!Array.isArray(items))continue;
   let updated=0,duplicates=0,accepted=0;const ids=new Set();
   for(const item of items){
    const code=norm(item?.code);
    if(!codeOK(code)){invalid.push({source,code:code.slice(0,40)});continue}
    const payload=fields(item,source);
    if(!payload.name&&source!=='ipo'){invalid.push({source,code,reason:'no name'});continue}
    if(ids.has(code)){duplicates++;continue}
    ids.add(code);accepted++;
    const row=state.records[code]||(state.records[code]={code,firstSeenAt:now,sources:{}});
    const old=row.sources[source];
    if(!old){changes.push({at:now,code,source,kind:Object.keys(row.sources).length?'source_added':'first_seen'});}
    const oldFields=old?.fields||{};
    for(const [key,value] of Object.entries(payload)){
     if(Object.prototype.hasOwnProperty.call(oldFields,key)&&!equal(oldFields[key],value))changes.push({at:now,code,source,kind:'field_updated',field:key,before:oldFields[key],after:value});
    }
    const nextFields={...oldFields,...payload};
    if(!equal(oldFields,nextFields))updated++;
    row.sources[source]={fields:nextFields,firstSeenAt:old?.firstSeenAt||now,lastSeenAt:now,lastChangedAt:!old||!equal(oldFields,nextFields)?now:old.lastChangedAt,sourceUrl:item.sourceUrl||old?.sourceUrl||null};
    row.lastSeenAt=now;
   }
   repeated[source]=duplicates;
   seen[source]=accepted;
   state.checks[source]={lastCheckedAt:now,received:items.length,accepted,duplicates,invalid:invalid.filter(x=>x.source===source).length};
  }
  // Never infer delisting or delete a row from an absent or partial upstream snapshot.
  state.changes.push(...changes);state.changes=state.changes.slice(-10000);
  state.updatedAt=now;
  return {stored:Object.keys(state.records).length,changes:changes.length,duplicateInputs:repeated,accepted:seen,invalid:invalid.slice(0,30),saved:persist(),saveError};
 }
 const priority=['public','theme','seed','ipo','import'];
 function projection(code){
  read();const row=state.records[norm(code)];if(!row)return null;const data={code:row.code};
  const provenance={};
  for(const source of priority){const src=row.sources[source];if(!src)continue;for(const [field,value] of Object.entries(src.fields||{})){
   // IPO feed only contributes IPO-specific attributes; it never replaces
   // an existing registered stock name, price or classification.
   if(source==='ipo'&&!['ipoStage','subscriptionStart','subscriptionEnd','listingDate','offeringPrice','sourceUrl','name'].includes(field))continue;
   if(source==='ipo'&&['name','sourceUrl'].includes(field)&&data[field])continue;
   if(source==='import'&&['ipoStage','subscriptionStart','subscriptionEnd','listingDate','offeringPrice'].includes(field))continue;
   data[field]=value;provenance[field]=source;
  }}
  return {...data,sourceProvenance:provenance,sourcesAvailable:Object.keys(row.sources),firstSeenAt:row.firstSeenAt,lastObservedAt:row.lastSeenAt,sourceCount:Object.keys(row.sources).length};
 }
 function all(options={}){read();return Object.keys(state.records).map(projection).filter(x=>x?.name&&(options.includeIpoOnly||x.sourcesAvailable.some(s=>s!=='ipo')))}
 function list({q='',category='',limit=30,page=1,source='' }={}){
  read();const needle=String(q).normalize('NFKC').toLocaleLowerCase('ko-KR'),filtered=[];
  for(const code of Object.keys(state.records)){const item=projection(code);if(!item?.name)continue;if(category&&category!=='전체'&&category!=='비상장주식'&&item.category!==category&&!(category==='공모주'&&item.sourceProvenance.ipoStage))continue;if(source&&!state.records[code].sources[source])continue;if(needle&&![item.name,item.code,item.englishName||''].some(v=>String(v).toLocaleLowerCase('ko-KR').includes(needle)))continue;filtered.push(item)}
  filtered.sort((a,b)=>a.name.localeCompare(b.name,'ko'));const take=Math.max(1,Math.min(100,Number(limit)||30)),pages=Math.max(1,Math.ceil(filtered.length/take)),pg=Math.min(pages,Math.max(1,Number(page)||1));return {count:filtered.length,pages,page:pg,limit:take,items:filtered.slice((pg-1)*take,pg*take)};
 }
 function history(code,limit=100){read();const id=norm(code),row=state.records[id];if(!row)return null;return {code:id,record:projection(id),sources:row.sources,changes:state.changes.filter(x=>x.code===id).slice(-Math.min(300,Math.max(1,Number(limit)||100))).reverse()}}
 function recent(limit=50){read();return state.changes.slice(-Math.min(200,Math.max(1,Number(limit)||50))).reverse()}
 function status(){read();const codes=Object.keys(state.records);const bySource={};for(const r of Object.values(state.records))for(const key of Object.keys(r.sources))bySource[key]=(bySource[key]||0)+1;return {total:codes.length,updatedAt:state.updatedAt,persistedAt:state.lastSavedAt,persisted:!saveError,saveError,bySource,checks:state.checks,changeCount:state.changes.length,duplicateCodes:0,errors:logs.slice(-5)}}
 return {reconcile,all,list,history,recent,status,projection,read};
}
let singleton;
const getCatalog=()=>singleton||(singleton=createCatalog());
module.exports={createCatalog,getCatalog,codeOK,fields};
