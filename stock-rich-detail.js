'use strict';
// Stock detail presentation built from verified public-catalog and IPO sources.
// This view never places orders, mutates holdings or synthesizes financial statements.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const fmt=v=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'-';
const empty=v=>v===undefined||v===null||v===''?'-':String(v);
const date=v=>/^20\d{2}-\d{2}-\d{2}$/.test(v||'')?v.replaceAll('-','.'):'-';
const href=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
function render(stock,u,ipoRecord,snapshot={}){
 const name=String(stock?.[0]||'').trim(),code=String(stock?.[1]||''),category=stock?.[2]||'',market=stock?.[3]||'';
 const raw=u.searchParams.get('selectedTab')||u.searchParams.get('tab')||'invest_info';
 const tab=['discussion','ipo','price'].includes(raw)?raw:'invest_info';
 const nav=[['invest_info','투자정보'],['discussion','토론'],['ipo','IPO']];
 const item=(snapshot.records||[]).find(x=>x.code===code)||ipoRecord||null;
 const descriptions=[item?.intro,item?.description].filter(Boolean);
 const description=descriptions[0]||'';
 const source=href(item?.sourceUrl);
 const filing=href(item?.filingUrl);
 const sourceLabel=source?'공개 기업정보 출처 확인':'공개 종목 정보';
 const head='<div class="rich-stock-top"><div><h1>'+esc(name)+'</h1><div class="rich-stock-muted">'+esc(category)+(market?' · '+esc(market):'')+' · 종목코드 '+esc(code)+' <a class="rich-price-link" href="/stock/'+encodeURIComponent(code)+'?selectedTab=price">시세정보 ›</a></div></div><div class="rich-stock-status"><strong>'+esc(empty(stock?.[6]))+'</strong><small>'+ (stock?.[6]&&stock[6]!=='미제공'?'공개 참고가격':'체결평균가 정보 없음') +'</small></div></div>';
 const topTabs='<nav class="rich-stock-tabs" aria-label="종목 상세 탭">'+nav.map(([key,title])=>'<a href="/stock/'+encodeURIComponent(code)+'?selectedTab='+key+'" class="'+(tab===key?'active':'')+'">'+title+'</a>').join('')+'</nav>';
 const pills=['뉴스/공시','실적','재무','기업개요','주식현황','IPO정보'].map((t,i)=>'<a href="#rich-panel-'+i+'">'+t+'</a>').join('');
 const same=x=>x?.code===code||(x?.company&&x.company.replace(/\s/g,'')===name.replace(/\s/g,''));
 const matchesNews=(snapshot.news||[]).filter(x=>x&&typeof x.title==='string'&&((x.title.includes(name)&&name.length>=2)||same(x))).slice(0,8);
 const matchesFiles=(snapshot.disclosures||[]).filter(x=>x&&((x.company&&x.company.replace(/\s/g,'')===name.replace(/\s/g,''))||x.code===code)).slice(0,8);
 const list=[];
 for(const x of matchesNews){const link=href(x.url),title=x.title;if(!link)continue;list.push({url:link,title,sub:(x.publisher||'뉴스')+' · '+date(String(x.publishedAt||'').slice(0,10)),kind:'뉴스'})}
 for(const x of matchesFiles){const link=href(x.sourceUrl||x.reportUrl),title=x.title||x.report;if(!link)continue;list.push({url:link,title,sub:'DART 공시 · '+date(String(x.publishedAt||x.filingDate||'').slice(0,10)),kind:'공시'})}
 if(filing&&!list.some(x=>x.url===filing))list.push({url:filing,title:'공식 증권신고서 확인',sub:'DART 전자공시',kind:'공시'});
 const newsHtml=list.length?list.slice(0,10).map(x=>'<a class="rich-stock-news-row" target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'"><div><strong><em>'+esc(x.kind)+'</em> '+esc(x.title)+'</strong><small>'+esc(x.sub)+'</small></div><span aria-hidden="true">›</span></a>').join(''):'<p class="rich-stock-empty">현재 확인된 뉴스 또는 공시가 없습니다.</p>';
 const financial=(title,num,subtitle,labels)=>'<section class="rich-stock-panel" id="rich-panel-'+num+'"><div class="rich-stock-panel-head"><h2>'+title+'</h2><span>'+subtitle+'</span></div><div class="rich-stock-legend">'+labels.map((x,i)=>'<span><i class="rich-dot rich-dot-'+i+'"></i>'+x+'</span>').join('')+'</div><div class="rich-stock-chart-empty"><div class="rich-chart-graphic"><span></span><span></span><span></span><span></span></div><p>확인된 기간별 '+title+' 자료가 없습니다.</p></div></section>';
 const rows=[['기업명',name],['종목코드',code],['구분',category||'미확인'],['시장',market||'미확인'],['주요 사업',description||'공개된 기업소개가 없습니다.']];
 const overview='<section class="rich-stock-panel" id="rich-panel-3"><div class="rich-stock-panel-head"><h2>기업개요</h2></div><dl class="rich-stock-facts">'+rows.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl></section>';
 const shareData=[['공모주식수',item?.offeredShares!=null?fmt(item.offeredShares)+'주':'-'],['상장주식수',item?.listedShares!=null?fmt(item.listedShares)+'주':'-'],['유통가능 비율',item?.floatPercent!=null?fmt(item.floatPercent)+'%':'-'],['의무보유확약 비율',item?.lockupPromisePercent!=null?fmt(item.lockupPromisePercent)+'%':'-']];
 const share='<section class="rich-stock-panel" id="rich-panel-4"><div class="rich-stock-panel-head"><h2>주식현황</h2></div><dl class="rich-stock-facts">'+shareData.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl></section>';
 const getPrice=item?.offeringPrice!=null?fmt(item.offeringPrice)+'원':item?.priceMin!=null?fmt(item.priceMin)+(item.priceMax!=null?' ~ '+fmt(item.priceMax):'')+'원':'-';
 const ipoRows=[['수요예측',item?.forecastStart?date(item.forecastStart)+' ~ '+date(item.forecastEnd||item.forecastStart):'-'],['청약일',item?.subscriptionStart?date(item.subscriptionStart)+' ~ '+date(item.subscriptionEnd||item.subscriptionStart):'-'],['공모가',getPrice],['상장 예정일',date(item?.listingDate)],['기관경쟁률',item?.institutionalCompetition||'-']];
 const ipoSection='<section class="rich-stock-panel" id="rich-panel-5"><div class="rich-stock-panel-head"><h2>IPO 정보</h2><a href="/service/ipo/'+encodeURIComponent(code)+'">공모주 상세 보기 ›</a></div><dl class="rich-stock-facts">'+ipoRows.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl></section>';
 const summary='<aside class="rich-stock-side"><h3>기업 정보</h3><strong>'+esc(name)+'</strong><p>'+esc(description||'공개 기업정보를 확인해 보세요.')+'</p><div class="rich-stock-side-links">'+(source?'<a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">기업정보 원문 보기 ›</a>':'')+(filing?'<a href="'+esc(filing)+'" target="_blank" rel="noopener noreferrer">전자공시 원문 보기 ›</a>':'')+'<a href="/service/ipo">IPO 캘린더 ›</a></div><small>정보는 수집 시점 이후 변경될 수 있습니다.</small></aside>';
 const investment='<div class="rich-stock-subtabs"><strong>뉴스/공시</strong><span>실적</span><span>재무</span><span>기업분석</span></div><div class="rich-stock-pills">'+pills+'</div><div class="rich-stock-columns"><div><section class="rich-stock-panel" id="rich-panel-0"><div class="rich-stock-panel-head"><h2>뉴스/공시</h2><a href="/news">전체보기 ›</a></div><div class="rich-stock-news">'+newsHtml+'</div></section>'+financial('실적',1,'연간 · 반기',['매출액','영업이익','순이익'])+financial('재무상태',2,'공개 재무자료',['자산','부채','자본'])+overview+share+ipoSection+'</div>'+summary+'</div>';
 const discussion='<div class="rich-stock-empty-state"><h2>종목 토론</h2><p>현재 제공되는 종목 토론 게시글이 없습니다.</p></div>';
 const ipoContent='<div class="rich-stock-columns"><div>'+ipoSection+'</div>'+summary+'</div>';
 const content=tab==='discussion'?discussion:tab==='ipo'?ipoContent:investment;
 const style=`<style id="rich-stock-detail-20261218">
.rich-stock-top{display:flex;align-items:flex-start;justify-content:space-between;gap:24px;padding:0 0 24px}.rich-stock-top h1{font-size:26px;font-weight:730;letter-spacing:-.65px;margin:0 0 8px}.rich-stock-muted{font-size:13px;color:#89939b}.rich-price-link{color:#178b70;margin-left:12px;font-size:12px;text-decoration:none}.rich-stock-status{text-align:right}.rich-stock-status strong{display:block;font-size:19px}.rich-stock-status small{font-size:12px;color:#a1a8af;display:block;margin-top:7px}
.rich-stock-tabs{display:grid;grid-template-columns:repeat(3,1fr);border-bottom:1px solid #e4e6e9;margin:0 0 0}.rich-stock-tabs a{text-align:center;text-decoration:none;border-bottom:2px solid transparent;color:#77818b;font-size:17px;font-weight:560;padding:18px 8px}.rich-stock-tabs a.active{color:#151b22;border-color:#171e25;font-weight:700}
.rich-stock-subtabs{display:flex;gap:9px;align-items:center;border-bottom:1px solid #edf0f2;padding:19px 0}.rich-stock-subtabs>*{background:#f6f7f8;border-radius:20px;padding:7px 15px;font-size:13px;color:#747c85;font-weight:500}.rich-stock-subtabs>strong{background:#323b44;color:white}
.rich-stock-pills{display:flex;gap:8px;flex-wrap:wrap;padding:18px 0}.rich-stock-pills a{background:#f5f6f7;border-radius:16px;padding:7px 12px;color:#65707a;font-size:12px;text-decoration:none}
.rich-stock-columns{display:grid;grid-template-columns:minmax(0,1fr) 295px;gap:40px;align-items:start}
.rich-stock-panel{padding:33px 0 38px;border-bottom:1px solid #edf0f2;scroll-margin-top:90px}.rich-stock-panel-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:19px}.rich-stock-panel-head h2{font-size:19px;font-weight:710;letter-spacing:-.4px;margin:0}.rich-stock-panel-head>a,.rich-stock-panel-head>span{font-size:12px;color:#969da5;text-decoration:none}
.rich-stock-news-row{padding:13px 0;display:flex;align-items:center;justify-content:space-between;gap:15px;text-decoration:none;border-bottom:1px solid #edf0f1;color:#222b33}.rich-stock-news-row strong{font-size:14px;font-weight:580;line-height:1.5}.rich-stock-news-row strong em{font-style:normal;color:#159673;margin-right:4px;font-size:12px}.rich-stock-news-row small{display:block;color:#9ba3aa;font-size:12px;margin-top:6px}.rich-stock-news-row>span{font-size:24px;color:#cbd1d6}
.rich-stock-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:12px;color:#8b949b}.rich-stock-legend span{display:inline-flex;align-items:center;gap:5px}.rich-dot{width:7px;height:7px;border-radius:50%;background:#e64a4a}.rich-dot-1{background:#53b78d}.rich-dot-2{background:#8595ac}
.rich-stock-chart-empty{min-height:230px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#9ba3aa;font-size:13px}.rich-chart-graphic{display:flex;gap:7px;align-items:end;opacity:.4;height:55px}.rich-chart-graphic span{width:13px;background:#cbd5db;border-radius:3px 3px 0 0;height:26px}.rich-chart-graphic span:nth-child(2){height:38px}.rich-chart-graphic span:nth-child(3){height:21px}.rich-chart-graphic span:nth-child(4){height:46px}
.rich-stock-facts{margin:0}.rich-stock-facts>div{padding:15px 0;border-bottom:1px solid #eff1f2;display:flex;justify-content:space-between;gap:22px}.rich-stock-facts dt{font-size:13px;color:#83909a;min-width:100px}.rich-stock-facts dd{margin:0;font-size:13px;color:#26313b;text-align:right;line-height:1.55}
.rich-stock-side{border:1px solid #e5eaed;background:#fafbfc;border-radius:9px;padding:22px;margin-top:22px}.rich-stock-side h3{font-size:17px;margin:0 0 23px}.rich-stock-side strong{font-size:15px}.rich-stock-side p{font-size:13px;color:#707b84;line-height:1.8}.rich-stock-side small{font-size:11px;color:#9aa3aa;line-height:1.6}.rich-stock-side-links{border-top:1px solid #e7eaed;margin:15px 0;padding-top:11px}.rich-stock-side-links a{display:block;text-decoration:none;color:#187b62;font-size:13px;padding:9px 0}
.rich-stock-empty{font-size:13px;color:#97a0a8;margin:20px 0}.rich-stock-empty-state{min-height:400px;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#8e99a1}.rich-stock-empty-state h2{font-size:20px;color:#26313a}
@media(max-width:900px){.rich-stock-columns{grid-template-columns:1fr}.rich-stock-side{margin-top:0}}
@media(max-width:600px){.rich-stock-top h1{font-size:23px}.rich-stock-status strong{font-size:16px}.rich-stock-tabs a{font-size:14px}.rich-stock-columns{gap:18px}.rich-stock-pills{overflow:auto;flex-wrap:nowrap}.rich-stock-pills a{white-space:nowrap}.rich-stock-facts dt{min-width:90px}.rich-stock-subtabs{gap:5px}.rich-stock-subtabs>*{font-size:11px;padding:7px 9px}}
</style>`;
 return {title:name,body:style+head+topTabs+content};
}
module.exports={render};
