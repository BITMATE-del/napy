'use strict';
// Historical stock market facts from public, robots-permitted HTML only.
// Never call private endpoints, bypass access control, or fabricate chart points.
const fs=require('node:fs'),path=require('node:path');
const {createTransport}=require('./ipo-http');
const FILE=process.env.STOCK_MARKET_DATA_PATH||'/data/stock-market-history.json';
const BASE='https://ustock.naver.com';
const CODE=/^[A-Z0-9]{6}$/;
const TTL=4*3600000,FAIL_TTL=90*60000,MAX_STOCKS=4000,MAX_DAYS=1130;
const plain=v=>String(v||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|#160);/gi,' ').replace(/&amp;/gi,'&').replace(/&#(\d+);/g,(_,s)=>String.fromCharCode(Number(s))).replace(/\s+/g,' ').trim();
const n=v=>{let s=plain(v).replace(/[,\s원주%]/g,'').replace(/\u2212/g,'-');return /^[-+]?\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(Number(s))?Number(s):null};
function date(v){
 const str=String(v||'');const m=str.match(/(?:(20\d{2})|(\d{2}))[.\-/](\d{1,2})[.\-/](\d{1,2})/)||str.match(/\b(20\d{2})(\d{2})(\d{2})\b/)||str.match(/\b(\d{2})(\d{2})(\d{2})\b/);if(!m)return null;
 const compact=!!(!m[4]);const year=Number(compact?(m[1]||('20'+m[1])):(m[1]||('20'+m[2]))),mon=Number(compact?m[2]:m[3]),day=Number(compact?m[3]:m[4]);
 const d=new Date(Date.UTC(year,mon-1,day));return d.getUTCFullYear()===year&&d.getUTCMonth()===mon-1&&d.getUTCDate()===day?d.toISOString().slice(0,10):null;
}
function tableRows(html){
 const tables=[];
 for(const t of String(html||'').matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
  const rows=[];
  for(const tr of t[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
   const cells=[...tr[1].matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)].map(c=>plain(c[1]));
   if(cells.length>=3)rows.push(cells);
  }
  if(rows.length>=2)tables.push(rows);
 }
 return tables;
}
function headerMatch(row,pred){return row.findIndex(x=>pred(String(x).replace(/\s/g,'')))}
function dailySeries(html){
 const matched=[];
 for(const rows of tableRows(html)){
  const idx=rows.findIndex(r=>headerMatch(r,x=>x==='날짜')>=0&&headerMatch(r,x=>x.includes('기준가'))>=0&&headerMatch(r,x=>x.includes('거래량'))>=0);
  if(idx<0)continue;
  const h=rows[idx],a=headerMatch(h,x=>x==='날짜'),b=headerMatch(h,x=>x.includes('기준가')),c=headerMatch(h,x=>x.includes('등락률')),d=headerMatch(h,x=>x.includes('등락가격')),e=headerMatch(h,x=>x.includes('거래량'));
  for(const row of rows.slice(idx+1)){
   const day=date(row[a]),base=n(row[b]),volume=n(row[e]);if(!day||base===null||base<0||volume===null||volume<0)continue;
   const rate=c>=0?n(row[c]):null,priceChange=d>=0?n(row[d]):null;
   matched.push({date:day,referencePrice:base,volume,...(rate!==null?{changeRate:rate}:{}),...(priceChange!==null?{changeAmount:priceChange}:{})});
  }
 }
 const seen=new Set();return matched.filter(r=>!seen.has(r.date)&&seen.add(r.date)).sort((a,b)=>a.date.localeCompare(b.date)).slice(-MAX_DAYS);
}

function marketFromHydration(html){
 let objects=[];
 try{objects=require('./ipo-sources').flightObjects(html)}catch{}
 // Prefer keyed records with explicit dates and prices; never infer points by
 // index from unlabeled chart coordinates.
 const dateFields=['date','tradingDate','tradeDate','baseDate','priceDate','recordDate','tradeAt','trdDt','tradingDay','baseDateTime','tradingDt'];
 const priceFields=['referencePrice','basePrice','standardPrice','refPrice','closePrice','closingPrice','avgTradePrice','averagePrice','price','basePrc'];
 const volumeFields=['volume','tradeVolume','tradingVolume','tradeQty','tradeQuantity','totalVolume','volumeQty','tradeVol'];
 const lookup=(row,fields)=>fields.map(k=>row?.[k]).find(x=>x!==undefined&&x!==null);
 const parseNumeric=x=>typeof x==='number'?Number.isFinite(x)?x:null:n(x);
 const results=[];
 let searched=0;
 const queue=objects.slice();
 while(queue.length&&searched++<120000){
  const val=queue.shift();if(!val||typeof val!=='object')continue;
  if(Array.isArray(val)){
   if(val.length>=2&&val.length<=3000&&val.every(x=>x&&typeof x==='object'&&!Array.isArray(x))){
    const daily=[];
    for(const row of val){
     const rawDate=lookup(row,dateFields),rawPrice=lookup(row,priceFields),rawVolume=lookup(row,volumeFields);
     const d=date(typeof rawDate==='string'?rawDate:String(rawDate||'')),p=parseNumeric(rawPrice),v=parseNumeric(rawVolume);
     if(!d||p===null||p<0)continue;
     daily.push({date:d,referencePrice:p,...(v!==null&&v>=0?{volume:v}:{})});
    }
    if(daily.length>=2&&daily.length>=Math.ceil(val.length*.65))results.push(daily);
   }
   if(val.length<350)queue.push(...val.filter(x=>x&&typeof x==='object'));
  }else queue.push(...Object.values(val).filter(x=>x&&typeof x==='object'));
 }
 if(!results.length)return [];
 results.sort((a,b)=>b.length-a.length);
 const byDay=new Map(results[0].map(x=>[x.date,x]));
 return [...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-MAX_DAYS);
}
function marketDiagnostics(html){
 const out={bytes:html.length,tableTags:(html.match(/<table\b/gi)||[]).length,hasDailyHeading:/일별시세/.test(html),hasFlight:html.includes('self.__next_f.push'),hasNextData:html.includes('__NEXT_DATA__')};
 try{
  const objs=require('./ipo-sources').flightObjects(html);
  const keys=new Set();const queue=objs.slice();let checked=0;
  while(queue.length&&checked++<60000){const v=queue.shift();if(!v||typeof v!=='object')continue;if(Array.isArray(v)){if(v.length<150)queue.push(...v)}else{for(const [key,value] of Object.entries(v)){if(/price|volume|trade|chart|daily|date|sise|stock/i.test(key))keys.add(key.slice(0,45));if(value&&typeof value==='object')queue.push(value)}}}
  out.fields=[...keys].slice(0,35);
  const targets=new Set(['dailyPriceHistories','tradeCompleteHistories','todayMarketPriceInformation','price']);
  const sample=[],queue2=objs.slice();let checked2=0;
  while(queue2.length&&checked2++<65000&&sample.length<12){
   const value=queue2.shift();if(!value||typeof value!=='object')continue;
   if(Array.isArray(value)){if(value.length<200)queue2.push(...value);continue}
   for(const [key,v] of Object.entries(value)){
    if(targets.has(key)&&v!=null){
     const kind=Array.isArray(v)?'array':typeof v;
     const first=Array.isArray(v)?v.find(row=>row&&typeof row==='object'):v;
     sample.push({key,kind,length:Array.isArray(v)?v.length:null,keys:first&&typeof first==='object'?Object.keys(first).slice(0,30):[]});
    }
    if(v&&typeof v==='object')queue2.push(v);
   }
  }
  out.shapes=sample;
 }catch(e){out.flightError=String(e.message).slice(0,65)}
 return out;
}
function findFlightValue(html,key){
 let objects;try{objects=require('./ipo-sources').flightObjects(html)}catch{return null}
 const queue=objects.slice();let checked=0;
 while(queue.length&&checked++<90000){
  const v=queue.shift();if(!v||typeof v!=='object')continue;
  if(Array.isArray(v)){if(v.length<400)queue.push(...v);continue}
  if(Object.hasOwn(v,key))return v[key];
  queue.push(...Object.values(v).filter(x=>x&&typeof x==='object'));
 }
 return null;
}
function marketStatsFromHydration(html){
 const value=findFlightValue(html,'todayMarketPriceInformation');if(!value||typeof value!=='object'||Array.isArray(value))return {};
 const map={referencePrice:'price',dayHigh:'todayHighestPrice',dayLow:'todayLowestPrice',volume:'todayTradingVolume',yearHigh:'highestPrice52Week',yearLow:'lowestPrice52Week'};
 const out={};const rawBase=findFlightValue(html,'baseDate');const d=date(String(rawBase||''));if(d)out.asOf=d;
 for(const [to,from]of Object.entries(map)){
  const v=typeof value[from]==='number'?value[from]:n(value[from]);
  if(v!==null&&Number.isFinite(v)&&v>=0&&((to==='volume')||v>0))out[to]=v;
 }
 return out;
}
function tradesFromHydration(html){
 const source=findFlightValue(html,'tradeCompleteHistories');if(!Array.isArray(source))return [];
 const dateKeys=['tradeCompleteAt','tradeCompletedAt','tradedAt','tradingDate','tradeDate','baseDate','datetime','createdAt','completedAt','tradeAt','date'];
 const priceKeys=['price','tradePrice','tradingPrice','completedPrice','contractPrice','transactionPrice','marketPrice'];
 const qtyKeys=['volume','tradeVolume','quantity','tradeQty','tradeQuantity','contractQuantity','stockCount','stockQuantity'];
 const typeKeys=['tradeType','orderType','tradingType','transactionType'];
 const first=(row,keys)=>keys.map(k=>row?.[k]).find(x=>x!==undefined&&x!==null);
 const out=[];
 for(const row of source){
  if(!row||typeof row!=='object')continue;
  const rawDate=String(first(row,dateKeys)||''),day=date(rawDate),time=rawDate.match(/(?:T|\s)([012]?\d):([0-5]\d)/),pr=first(row,priceKeys),vol=first(row,qtyKeys);
  const p=typeof pr==='number'?pr:n(pr),q=typeof vol==='number'?vol:n(vol);
  if(!day||!time||p===null||q===null||p<=0||q<=0)continue;
  out.push({date:day,time:time[1].padStart(2,'0')+':'+time[2],price:p,quantity:q,orderType:String(first(row,typeKeys)||'체결').slice(0,40)});
 }
 return out.sort((a,b)=>(b.date+' '+b.time).localeCompare(a.date+' '+a.time)).slice(0,40);
}
function recentTrades(html){
 const list=[];
 for(const rows of tableRows(html)){
  const idx=rows.findIndex(r=>headerMatch(r,x=>x.includes('체결일시'))>=0&&headerMatch(r,x=>x.includes('가격'))>=0&&headerMatch(r,x=>x.includes('수량'))>=0);
  if(idx<0)continue;
  const h=rows[idx],d=headerMatch(h,x=>x.includes('체결일시')),t=headerMatch(h,x=>x.includes('주문유형')),p=headerMatch(h,x=>x.includes('가격')),q=headerMatch(h,x=>x.includes('수량'));
  for(const r of rows.slice(idx+1)){
   const day=date(r[d]),time=String(r[d]||'').match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/),price=n(r[p]),qty=n(r[q]);
   if(!day||!time||price===null||price<0||qty===null||qty<=0)continue;
   list.push({date:day,time:time[1].padStart(2,'0')+':'+time[2],price,quantity:qty,orderType:String(r[t]||'').slice(0,30)});
  }
 }
 const uniq=new Map(list.map(x=>[x.date+' '+x.time+' '+x.price+' '+x.quantity,x]));return [...uniq.values()].sort((a,b)=>(b.date+' '+b.time).localeCompare(a.date+' '+a.time)).slice(0,40);
}
function quotedStats(html){
 const match=html.match(/<h[1-3]\b[^>]*>\s*시세정보\s*<\/h[1-3]>/i);
 if(!match)return {};
 const start=match.index+match[0].length,rest=html.slice(start,start+15000);
 const end=rest.search(/<h[1-3]\b[^>]*>[^<]*(?:기준가\s*및\s*거래량|체결내역|일별시세)<\/h[1-3]>/i);
 const section=plain(end>=0?rest.slice(0,end):rest);
 const labels=[['referencePrice','기준가'],['volume','거래량'],['dayHigh','1일 최고가'],['dayLow','1일 최저가'],['yearHigh','52주 최고가'],['yearLow','52주 최저가']];
 const out={},allLabels=labels.map(x=>x[1]);
 for(const [key,label] of labels){
  const startAt=section.indexOf(label);if(startAt<0)continue;
  const restText=section.slice(startAt+label.length);
  const num=restText.match(/^\s*([+-]?\d[\d,]*(?:\.\d+)?)/);
  if(!num)continue;
  const value=n(num[1]);if(value!==null&&value>=0)out[key]=value;
 }
 const asOf=section.match(/(?:20)?\d{2}[.\-/]\d{1,2}[.\-/]\d{1,2}\s+\d{1,2}:\d{2}/);
 if(asOf){const day=date(asOf[0]);if(day)out.asOf=day+' '+asOf[0].match(/(\d{1,2}:\d{2})/)[1]}
 return out;
}
function parseMarketPage(html,code,expectedName=''){
 if(typeof html!=='string'||html.length<200||html.length>8*1024*1024)throw Error('원본 형식 또는 크기 이상');
 if(/web firewall|access denied|captcha challenge|verify you are human/i.test(html.slice(0,8000)))throw Error('접근 제한');
 const title=plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
 const h1=plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
 const normalize=s=>String(s).replace(/주식회사|\(주\)|㈜|\s/g,'').toLowerCase();
 if(expectedName&&!normalize(title).includes(normalize(expectedName))&&!normalize(h1).includes(normalize(expectedName)))throw Error('기업 식별 불일치');
 const htmlDaily=dailySeries(html),flightDaily=htmlDaily.length?[]:marketFromHydration(html),daily=htmlDaily.length?htmlDaily:flightDaily,tableTrades=recentTrades(html),trades=tableTrades.length?tableTrades:tradesFromHydration(html),stats={...marketStatsFromHydration(html),...quotedStats(html)};
 if(!daily.length&&!trades.length&&!Object.keys(stats).length)return {code,verified:false,status:'no_market_data',daily:[],trades:[],stats:{},sourceUrl:BASE+'/stock/'+code,source:'Npay 비상장 공개 일별시세'};
 return {code,verified:true,status:'available',daily,trades,stats,sourceUrl:BASE+'/stock/'+code,source:'Npay 비상장 공개 일별시세',observedAt:new Date().toISOString()};
}
function createStore({filename=FILE,transport=createTransport(),now=Date.now}={}){
 let loaded=false,records=new Map(),inflight=new Map(),changes=[],saveError=null;
 function read(){if(loaded)return;loaded=true;try{const d=JSON.parse(fs.readFileSync(filename,'utf8'));if(d.version===1&&d.records)records=new Map(Object.entries(d.records).filter(([c])=>CODE.test(c)));changes=Array.isArray(d.changes)?d.changes.slice(-10000):[]}catch(e){if(e.code!=='ENOENT'){saveError=e.message;console.error('[stock-market] load failed',e.message)}}}
 function save(){try{fs.mkdirSync(path.dirname(filename),{recursive:true});const temp=filename+'.'+process.pid+'.tmp',rows=[...records].sort((a,b)=>b[1].checkedAt-a[1].checkedAt).slice(0,MAX_STOCKS);fs.writeFileSync(temp,JSON.stringify({version:1,records:Object.fromEntries(rows),changes:changes.slice(-10000)}),{mode:0o600});fs.renameSync(temp,filename);saveError=null;return true}catch(e){saveError=e.message;console.error('[stock-market] save failed',e.message);return false}}
 const peek=code=>{read();return records.get(String(code).toUpperCase())||null};
 function status(){read();const all=[...records.values()];return {tracked:all.length,withDaily:all.filter(r=>r.data?.daily?.length).length,withTrades:all.filter(r=>r.data?.trades?.length).length,points:all.reduce((n,r)=>n+(r.data?.daily?.length||0),0),lastFetchedAt:all.length?new Date(Math.max(...all.map(x=>x.checkedAt||0))).toISOString():null,changeCount:changes.length,persisted:!saveError,saveError};}
 function history(code,limit=50){read();return changes.filter(x=>x.code===String(code).toUpperCase()).slice(-Math.max(1,Math.min(limit,100))).reverse()}
 async function get(code,name){code=String(code||'').toUpperCase();if(!CODE.test(code))return {available:false,status:'invalid_code'};read();
  const previous=records.get(code),ttl=previous?.available?TTL:FAIL_TTL;
  if(previous&&previous.parserVersion===2&&now()-previous.checkedAt<ttl)return previous;
  if(inflight.has(code))return inflight.get(code);
  const promise=(async()=>{
   try{
    const response=await transport.get(BASE+'/stock/'+code+'?selectedTab=price');
    const fetched=parseMarketPage(response.text,code,name);
    try{require('./stock-company-logos').observePage(code,name,response.text)}catch(e){console.warn('[stock-logos] observe',code,e.message)}
    if(!fetched.daily.length&&Number(process.env.MARKET_DIAGNOSTICS||'0')===1){const detail=marketDiagnostics(response.text);console.info('[stock-market] '+JSON.stringify({code,foundDays:0,...detail}))}
    const merged=new Map((previous?.data?.daily||[]).map(x=>[x.date,x]));
    const seenAt=new Date(now()).toISOString();
    for(const row of fetched.daily){
     const old=merged.get(row.date);
     if(old&&['referencePrice','volume','changeRate','changeAmount'].some(k=>old[k]!==row[k]))changes.push({at:seenAt,code,date:row.date,before:old,after:row});
     merged.set(row.date,row);
    }
    const data={...fetched,daily:[...merged.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-MAX_DAYS),trades:fetched.trades.length?fetched.trades:previous?.data?.trades||[],stats:Object.keys(fetched.stats).length?fetched.stats:previous?.data?.stats||{},observedAt:seenAt};
    // Historical points are accumulated from original dated observations only.
    const record={parserVersion:2,available:fetched.verified||!!previous?.data?.daily?.length,status:fetched.status,data,checkedAt:now(),stale:!fetched.verified};
    records.set(code,record);changes=changes.slice(-10000);save();return record;
   }catch(e){
    const record={parserVersion:2,available:!!previous?.data?.daily?.length||!!previous?.data?.stats?.referencePrice,status:'source_unavailable',reason:String(e.message||e).slice(0,180),checkedAt:now(),stale:true,data:previous?.data||null};
    records.set(code,record);save();return record;
   }
  })();
  inflight.set(code,promise);try{return await promise}finally{inflight.delete(code)}
 }
 return {get,peek,status,history};
}
let shared;
const current=()=>shared||(shared=createStore());
module.exports={parseMarketPage,dailySeries,marketFromHydration,recentTrades,quotedStats,createStore,get:(c,n)=>current().get(c,n),peek:c=>current().peek(c),status:()=>current().status(),history:c=>current().history(c)};
