'use strict';
// Read only publicly accessible stock facts. Respect source robots and re-use rules.
// Historical figures may be from third-party data providers; no mass mirroring.
const fs=require('node:fs'),path=require('node:path');
const {createTransport}=require('./ipo-http');
const FILENAME=process.env.STOCK_FACTS_PATH||'/data/stock-facts.json';
const SOURCE='https://ustock.naver.com';
const MAX_STOCKS=4000;
const TTL=48*3600000,FAIL_TTL=6*3600000;
const VALID_CODE=/^[A-Z0-9]{6}$/;
const htmlDecode=s=>String(s||'').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([a-f0-9]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'");
const plain=s=>htmlDecode(String(s||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ')).trim();
const norm=s=>String(s||'').normalize('NFKC').replace(/\s|\(주\)|㈜|주식회사/g,'').toLowerCase();
function money(s){
 const t=plain(s).replace(/,/g,'').replace(/원|억원|백만원/g,'').trim();
 if(!/^-?\d+(?:\.\d+)?$/.test(t))return null;
 const v=Number(t);return Number.isFinite(v)&&Math.abs(v)<1e15?v:null;
}
function extractRows(table){
 const rows=[];
 for(const match of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  const cells=[...match[1].matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m=>plain(m[2]));
  if(cells.length)rows.push(cells);
 }
 return rows;
}
function tableFor(html,title){
 const heads=[...html.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)];
 for(let i=0;i<heads.length;i++){
  if(plain(heads[i][1])!==title)continue;
  const start=heads[i].index+heads[i][0].length;
  const level=Number(heads[i][0].match(/^<h([1-4])/i)?.[1]||2);const next=heads.slice(i+1).find(x=>x.index>start&&Number(x[0].match(/^<h([1-4])/i)?.[1]||4)<=level);
  const area=html.slice(start,Math.min(next?.index||Infinity,start+70000));
  const match=area.match(/<table\b[^>]*>[\s\S]*?<\/table>/i);
  if(match)return extractRows(match[0]);
 }
 return [];
}
function matrix(rows,metrics){
 // Expected public tables contain at least two distinct annual columns.
 const headers=rows.filter(r=>r.filter(c=>/(?:20\d{2}|\d\d)\/12/.test(c)).length>=2).sort((a,b)=>b.length-a.length)[0];
 if(!headers)return [];
 const cols=headers.map((v,i)=>({i,match:String(v).match(/(?:20)?(\d{2})\/12/)})).filter(x=>x.match);
 if(cols.length<2||cols.length>8)return [];
 const candidate=rows.filter(r=>r.length>=cols.length).filter(r=>!r.some(v=>/개별\(IFRS\)|연결\(IFRS\)/.test(v)));
 let measurements=[];
 for(const row of candidate){
  let numbers=row.map(money);
  if(row.length===cols.length+1)numbers=numbers.slice(1);
  if(numbers.length!==cols.length||numbers.some(v=>v===null))continue;
  measurements.push(numbers);
  if(measurements.length===metrics.length)break;
 }
 if(measurements.length!==metrics.length)return [];
 const years=cols.map(x=>{const n=Number(x.match[1]);return n>80?1900+n:2000+n});
 if(new Set(years).size!==years.length)return [];
 return years.map((year,i)=>({year,...Object.fromEntries(metrics.map((label,k)=>[label,measurements[k][i]]))}));
}
function extractNews(html){
 const head=html.search(/<h[1-4][^>]*>\s*뉴스\s*\/\s*공시\s*<\/h[1-4]>/i);
 if(head<0)return [];
 let part=html.slice(head,head+25000);
 const stop=part.slice(70).search(/<h[1-3][^>]*>[^<]*(?:실적|재무상태|기업소개)<\/h[1-3]>/i);
 if(stop>=0)part=part.slice(0,stop+70);
 const seen=new Set(),items=[];
 for(const m of part.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  const title=plain(m[2]);
  if(title.length<9||/^(전체보기|더보기|뒤로)/.test(title))continue;
  let url;try{url=new URL(m[1],SOURCE)}catch{continue}
  if(url.protocol!=='https:'||url.hostname==='ustock.naver.com'||url.username||url.password)continue;
  if(seen.has(url.href))continue;seen.add(url.href);
  const day=title.match(/20\d{2}[.\/-]\d{1,2}[.\/-]\d{1,2}/)?.[0]||null;
  items.push({title:title.slice(0,180),url:url.href,date:day});
  if(items.length>=8)break;
 }
 return items;
}
function sectionUnit(html,title){
 const heading=[...html.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)].find(m=>plain(m[1])===title);
 if(!heading)return null;
 const rest=html.slice(heading.index+heading[0].length,heading.index+heading[0].length+45000);
 const tableEnd=rest.indexOf('</table>');
 if(tableEnd<0)return null;
 const portion=plain(rest.slice(0,tableEnd));
 return /단위\s*:\s*억원/.test(portion)?'억원':null;
}

function sectionMarkup(html,title){
 const heads=[...html.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)];
 const target=heads.find(h=>plain(h[1])===title);
 if(!target)return '';
 const start=target.index+target[0].length;
 const boundary=heads.find(h=>h.index>=start&&Number(h[0].match(/^<h([1-4])/i)?.[1]||4)<=Number(target[0].match(/^<h([1-4])/i)?.[1]||2));
 return html.slice(start,Math.min(boundary?.index??html.length,start+140000));
}
function chartMatrix(html,title,metrics){
 const section=sectionMarkup(html,title);
 if(!section||!/단위\s*:\s*억원/.test(plain(section)))return [];
 // Public charts may render as SVG/HTML text without table cells.
 // Strip scripts, styles, SVG attributes; only use readable text.
 const cleaned=section.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'')
  .replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ');
 const years=[...cleaned.matchAll(/\b(\d{2})\/12\b/g)];
 if(years.length<2||years.length>8)return [];
 const labels=years.map(m=>2000+Number(m[1]));
 if(new Set(labels).size!==labels.length||labels.some(x=>x<2010||x>2100))return [];
 const body=cleaned.slice(years.at(-1).index+years.at(-1)[0].length)
   .replace(/연결\s*\(IFRS\)|개별\s*\(IFRS\)/gi,'')
   .replace(/[\u2212\u2013\u2014]/g,'-');
 const nums=[...body.matchAll(/-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/g)].map(m=>Number(m[0].replace(/,/g,'')));
 if(nums.length!==labels.length*metrics.length||nums.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))return [];
 const groups=metrics.map((_,i)=>nums.slice(i*labels.length,(i+1)*labels.length));
 return labels.map((year,i)=>({year,...Object.fromEntries(metrics.map((metric,k)=>[metric,groups[k][i]]))}));
}

function extractCompanyFacts(html){
 const area=plain(sectionMarkup(html,'기업소개'));
 if(!area)return {};
 const labels=['설립일','대표자','산업','주요산업','기업형태','종업원수','홈페이지','본사주소','계열사'];
 const fields={};
 for(let i=0;i<labels.length;i++){
  const label=labels[i],at=area.indexOf(label);
  if(at<0)continue;
  const start=at+label.length;
  const next=Math.min(area.length,...labels.filter(x=>x!==label).map(x=>{const p=area.indexOf(x,start);return p>=0?p:area.length}));
  const value=area.slice(start,next).trim().slice(0,180);
  if(value)fields[label]=value;
 }
 return fields;
}
function parsePublicStock(html,code,name){
 if(typeof html!=='string'||html.length<100||html.length>7000000)throw Error('원본 응답 형식 오류');
 if(/verify you are human|captcha challenge|web firewall security policies/i.test(html.slice(0,10000)))throw Error('공개자료 접근 제한');
 const pageName=plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||'');
 const pageTitle=plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
 if(!pageName&&!pageTitle)throw Error('종목 식별 항목 없음');
 if(norm(name)&&!norm(pageName).includes(norm(name))&&!norm(pageTitle).includes(norm(name)))throw Error('요청 종목과 기업명 불일치');
 const annual=matrix(tableFor(html,'실적'),['revenue','operatingProfit','netIncome']);
 const graphAnnual=annual.length?annual:chartMatrix(html,'실적',['revenue','operatingProfit','netIncome']);
 const position=matrix(tableFor(html,'재무상태'),['assets','liabilities','equity']);
 const graphBalance=position.length?position:chartMatrix(html,'재무상태',['assets','liabilities','equity']);
 // Do not fabricate missing metric values or infer units from unknown tables.
 const unit=sectionUnit(html,'실적');
 const unitBalance=sectionUnit(html,'재무상태');
 const datedRows=graphAnnual.length&&(unit==='억원'||/단위\s*:\s*억원/.test(plain(sectionMarkup(html,'실적'))))?graphAnnual:[];
 const balanceRows=graphBalance.length&&(unitBalance==='억원'||/단위\s*:\s*억원/.test(plain(sectionMarkup(html,'재무상태'))))?graphBalance:[];
 const news=extractNews(html);
 const companyFacts=extractCompanyFacts(html);
 return {code,name:pageName||name,annual:datedRows,balance:balanceRows,news,companyFacts,unit:'억원',sourceUrl:SOURCE+'/stock/'+code+'?selectedTab=invest_info',source:'Npay 비상장 공개자료 (재무 원천 제공처는 원문 확인)',observedAt:new Date().toISOString(),verified:!!(datedRows.length||balanceRows.length||news.length||Object.keys(companyFacts).length),status:datedRows.length||balanceRows.length||news.length||Object.keys(companyFacts).length?'available':'no_structured_financials'};
}
function createStore({filename=FILENAME,transport=createTransport(),now=Date.now}={}){
 const cache=new Map(),inflight=new Map();let loaded=false;
 function read(){if(loaded)return;loaded=true;try{const x=JSON.parse(fs.readFileSync(filename,'utf8'));for(const [k,v] of Object.entries(x.records||{}))if(VALID_CODE.test(k))cache.set(k,v)}catch(e){if(e.code!=='ENOENT')console.warn('[stock-facts] read failed:',e.message)}}
 function persist(){try{fs.mkdirSync(path.dirname(filename),{recursive:true});const temp=filename+'.'+process.pid+'.tmp';const rows=[...cache.entries()].sort((a,b)=>b[1].checkedAt-a[1].checkedAt).slice(0,MAX_STOCKS);fs.writeFileSync(temp,JSON.stringify({version:1,records:Object.fromEntries(rows)}),{mode:0o600});fs.renameSync(temp,filename)}catch(e){console.warn('[stock-facts] persist failed:',e.message)}}
 function peek(code){read();return cache.get(String(code).toUpperCase())||null}
 function summary(){read();const list=[...cache.values()];return {cached:list.length,withFinancials:list.filter(v=>v.data?.annual?.length||v.data?.balance?.length).length,withNews:list.filter(v=>v.data?.news?.length).length,withCompanyFacts:list.filter(v=>v.data?.companyFacts&&Object.keys(v.data.companyFacts).length).length,unavailable:list.filter(v=>v.status==='source_unavailable').length,lastAttemptAt:list.length?new Date(Math.max(...list.map(x=>x.checkedAt||0))).toISOString():null}}
 function recent(){read();return [...cache.entries()].map(([code,row])=>({code,status:row.status,checkedAt:row.checkedAt,annual:row.data?.annual?.length||0,balance:row.data?.balance?.length||0,news:row.data?.news?.length||0})).sort((a,b)=>b.checkedAt-a.checkedAt).slice(0,40)}
 async function get(code,name){code=String(code||'').toUpperCase();if(!VALID_CODE.test(code))return {available:false,status:'invalid_code'};read();const prior=cache.get(code);
 if(prior&&now()-prior.checkedAt<(prior.available?TTL:FAIL_TTL))return prior;
 if(inflight.has(code))return inflight.get(code);
 const job=(async()=>{let result;try{const response=await transport.get(SOURCE+'/stock/'+code+'?selectedTab=invest_info');const data=parsePublicStock(response.text,code,name);try{require('./stock-company-logos').observePage(code,name,response.text)}catch(e){console.warn('[stock-logos] source',e.message)}result={available:data.verified,status:data.status,data,checkedAt:now()}}catch(e){result={available:!!prior?.data?.verified,status:prior?.data?.verified?'stale_source_unavailable':'source_unavailable',reason:String(e.message||e).slice(0,130),checkedAt:now(),data:prior?.data||null,stale:!!prior?.data?.verified}}cache.set(code,result);persist();return result})();
 inflight.set(code,job);try{return await job}finally{inflight.delete(code)}
 }
 return {get,peek,summary,recent};
}
let singleton;
const current=()=>singleton||(singleton=createStore());
module.exports={parsePublicStock,tableFor,matrix,createStore,get:(code,name)=>current().get(code,name),peek:code=>current().peek(code),summary:()=>current().summary(),recent:()=>current().recent()};
