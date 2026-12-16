const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const mk=(tag,attrs,body)=>'<'+tag+' '+attrs+'>'+body+'</'+tag+'>';
const monthDays=(y,m)=>new Date(y,m,0).getDate(), firstDay=(y,m)=>new Date(y,m-1,1).getDay();
function calendar(u){
  const n=Number, now=new Date('2026-12-14T12:00:00+09:00');
  const year=Math.min(2030,Math.max(2024,n(u.searchParams.get('year'))||now.getFullYear()));
  const month=Math.min(12,Math.max(1,n(u.searchParams.get('month'))||now.getMonth()+1));
  const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const shift=delta=>{const d=new Date(year,month-1+delta,1);return '/service/ipo?year='+d.getFullYear()+'&month='+(d.getMonth()+1)};
  const phases=[
    ['underwriter','주관사선정','#fff4b2'],['tech','기술평가통과','#f4d6fa'],['review','심사청구','#ffecdc'],
    ['approved','심사승인','#d2f8eb'],['filed','신고서제출','#f8d3eb'],
    ['forecast','수요예측','#dcd9fd'],['offer','공모청약','#ffd9d2'],['listing','상장','#d4eafa'],
    ['refund','환불','#e6e7e8'],['allocation','배정','#dbf8d0']
  ];
  // Demonstration entries: these intentionally do not claim to be current issuer schedules.
  const samples=[
    {id:'demo01',name:'예시기업 A',type:'forecast',start:'2026-12-01',end:'2026-12-04',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo02',name:'예시기업 B',type:'forecast',start:'2026-12-01',end:'2026-12-08',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo03',name:'예시기업 C',type:'listing',start:'2026-12-01',end:'2026-12-01',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo04',name:'예시기업 D',type:'offer',start:'2026-12-02',end:'2026-12-03',price:'미확정',ratio:'미제공',group:'진행'},
    {id:'demo05',name:'예시기업 E',type:'forecast',start:'2026-12-03',end:'2026-12-07',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo06',name:'예시기업 F',type:'forecast',start:'2026-12-07',end:'2026-12-08',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo07',name:'예시기업 G',type:'offer',start:'2026-12-09',end:'2026-12-10',price:'미확정',ratio:'미제공',group:'진행'},
    {id:'demo08',name:'예시기업 H',type:'listing',start:'2026-12-10',end:'2026-12-10',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo09',name:'예시기업 I',type:'refund',start:'2026-12-11',end:'2026-12-11',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo10',name:'예시기업 J',type:'forecast',start:'2026-12-14',end:'2026-12-16',price:'미확정',ratio:'미제공',group:'예정'},
    {id:'demo11',name:'예시기업 K',type:'offer',start:'2026-12-15',end:'2026-12-16',price:'미확정',ratio:'미제공',group:'진행'},
    {id:'demo12',name:'예시기업 L',type:'allocation',start:'2026-12-17',end:'2026-12-17',price:'미확정',ratio:'미제공',group:'예정'}
  ];
  const day=new Date(year,month-1,1);
  const firstMon=new Date(day);firstMon.setDate(1-((day.getDay()+6)%7));
  const last=new Date(year,month,0);
  const weekRows=[];
  const dateVal=d=>iso(d);
  for(let w=new Date(firstMon);w<=last;w.setDate(w.getDate()+7)){
    const monday=new Date(w), friday=new Date(w);friday.setDate(friday.getDate()+4);
    const cells=Array.from({length:5},(_,i)=>{const d=new Date(monday);d.setDate(d.getDate()+i);return '<div class="ipo-day '+(d.getMonth()+1===month?'':'outside')+'"><time datetime="'+dateVal(d)+'">'+d.getDate()+'</time></div>'}).join('');
    const bars=[];
    for(const item of samples){
      if(item.end<dateVal(monday)||item.start>dateVal(friday))continue;
      const slots=[];
      for(let i=0;i<5;i++){const d=new Date(monday);d.setDate(d.getDate()+i);if(dateVal(d)>=item.start&&dateVal(d)<=item.end)slots.push(i+1)}
      if(slots.length)bars.push({item,first:slots[0],last:slots[slots.length-1]});
    }
    let tracks=[0,0,0,0,0],positioned=[];
    for(const bar of bars){
      let track=0;while(track<14&&tracks.slice(bar.first-1,bar.last).some(v=>v>track))track++;
      for(let i=bar.first-1;i<bar.last;i++)tracks[i]=track+1;
      positioned.push({bar,track});
    }
    const events=positioned.map(({bar,track})=>'<button type="button" class="ipo-event" style="--event-bg:'+phases.find(p=>p[0]===bar.item.type)[2]+';grid-column:'+bar.first+' / '+(bar.last+1)+';grid-row:'+(track+1)+'" data-event-id="'+bar.item.id+'" data-event-type="'+bar.item.type+'"><span class="mini-dot">▦</span>'+esc(bar.item.name)+'</button>').join('');
    weekRows.push('<div class="ipo-week-row"><div class="ipo-week-days">'+cells+'</div><div class="ipo-week-events" style="--tracks:'+Math.max(7,Math.max(0,...positioned.map(p=>p.track))+1)+'">'+events+'</div></div>');
  }
  const monthLabel=year+'년 '+month+'월';
  const pills=phases.map(([id,label,color])=>'<button type="button" class="phase-pill" data-filter-type="'+id+'" aria-pressed="true"><i style="background:'+color+'"></i>'+label+'</button>').join('');
  const sidebarEntries=samples.filter(x=>x.group==='진행').slice(0,3);
  const sidebarCards=sidebarEntries.map((e,i)=>'<div class="ipo-side-entry"><div class="side-date"><b>진행중</b> <span>일정 예시</span></div><button type="button" class="ipo-side-card" data-event-id="'+e.id+'"><span class="company-placeholder">▦</span><span class="company-info"><strong>'+e.name+'</strong><small>공모가 '+e.price+'</small><small>기관경쟁률 '+e.ratio+'</small></span><span class="chevron">›</span></button></div>').join('');
  const head='<div class="ipo-workarea"><div class="ipo-calendar-left"><div class="ipo-month-bar"><h2>'+monthLabel+' <span title="IPO 일정 예시입니다">ⓘ</span></h2><div class="ipo-month-nav"><a href="'+shift(-1)+'" aria-label="이전 달">‹</a><a class="today-link" href="/service/ipo">오늘</a><a href="'+shift(1)+'" aria-label="다음 달">›</a></div></div><div class="ipo-legend">'+pills+'</div><div class="ipo-weekdays">'+['월','화','수','목','금'].map(x=>'<div>'+x+'</div>').join('')+'</div><div class="ipo-calendar-weeks">'+weekRows.join('')+'</div></div><aside class="ipo-current-side"><h2>다가오는 청약 종목</h2><div class="ipo-side-tabs"><button type="button" class="selected" data-side-tab="진행">청약진행중 <b>'+samples.filter(x=>x.group==='진행').length+'</b></button><button type="button" data-side-tab="예정">청약예정 <b>'+samples.filter(x=>x.group==='예정').length+'</b></button></div><div id="ipo-side-cards">'+sidebarCards+'</div><p class="side-disclosure">표시된 일정과 기업은 캘린더 기능을 확인하기 위한 예시입니다.</p></aside></div>';
  const detail='<div class="ipo-popover" id="ipo-event-detail" hidden role="dialog" aria-label="일정 상세"><div class="ipo-popover-top"><strong id="ipo-event-name"></strong><button type="button" id="ipo-event-close" aria-label="닫기">×</button></div><p id="ipo-event-phase"></p><p id="ipo-event-period"></p><p>공모가 및 경쟁률은 공식 데이터 연동 전입니다.</p></div>';
  const notices='<p class="ipo-demo-note">디자인·기능 검토를 위한 예시 일정입니다. 실시간 공모주 정보가 아닙니다.</p>';
  const script='<script>(function(){const entries='+JSON.stringify(samples)+';const labels='+JSON.stringify(Object.fromEntries(phases.map(x=>[x[0],x[1]])))+';const enabled=new Set(Object.keys(labels));let sideTab="진행";const side=document.getElementById("ipo-side-cards"),modal=document.getElementById("ipo-event-detail");function showEvent(id){const e=entries.find(x=>x.id===id);if(!e)return;document.getElementById("ipo-event-name").textContent=e.name;document.getElementById("ipo-event-phase").textContent="단계: "+labels[e.type];document.getElementById("ipo-event-period").textContent="일정: "+e.start+" ~ "+e.end;modal.hidden=false;modal.scrollIntoView({block:"nearest",behavior:"smooth"})}function refresh(){document.querySelectorAll(".ipo-event").forEach(el=>{el.hidden=!enabled.has(el.dataset.eventType)});document.querySelectorAll("[data-filter-type]").forEach(el=>{let on=enabled.has(el.dataset.filterType);el.classList.toggle("selected",on);el.setAttribute("aria-pressed",String(on))})}function renderSide(){side.replaceChildren();const matching=entries.filter(x=>x.group===sideTab).slice(0,6);matching.forEach(e=>{const box=document.createElement("div");box.className="ipo-side-entry";const date=document.createElement("div");date.className="side-date";date.textContent=(sideTab==="진행"?"진행중 ":"청약예정 ")+e.start.slice(5)+" 일정 예시";const b=document.createElement("button");b.type="button";b.className="ipo-side-card";b.dataset.eventId=e.id;const icon=document.createElement("span");icon.className="company-placeholder";icon.textContent="▦";const info=document.createElement("span");info.className="company-info";const name=document.createElement("strong");name.textContent=e.name;const price=document.createElement("small");price.textContent="공모가 미확정";const ratio=document.createElement("small");ratio.textContent="기관경쟁률 미제공";info.append(name,price,ratio);const arrow=document.createElement("span");arrow.className="chevron";arrow.textContent="›";b.append(icon,info,arrow);box.append(date,b);side.append(box)})}document.addEventListener("click",e=>{const filter=e.target.closest("[data-filter-type]");if(filter){const type=filter.dataset.filterType;enabled.has(type)?enabled.delete(type):enabled.add(type);refresh();return}const tab=e.target.closest("[data-side-tab]");if(tab){sideTab=tab.dataset.sideTab;document.querySelectorAll("[data-side-tab]").forEach(x=>x.classList.toggle("selected",x===tab));renderSide();return}const bar=e.target.closest("[data-event-id]");if(bar){showEvent(bar.dataset.eventId);return}if(e.target.id==="ipo-event-close"){modal.hidden=true}});refresh()})();</script>';
  return {title:'공모주 IPO 캘린더',body:head+notices+detail+script};
}

function ipoTrade(u){
const tab=u.searchParams.get('selectedTab')||'OFFER_SUBSCRIPTION';
const faqs=[
['IPO, 공모주 청약이 무슨 뜻인가요?','IPO는 기업이 주식을 처음 공개시장에 상장하기 위한 절차이며, 공모주 청약은 신규 발행 주식 등에 투자자가 청약을 신청하는 과정입니다.'],
['기업은 IPO(기업공개)를 왜 하나요?','공개시장에서 자금을 조달하고 주주 기반을 확대하기 위해 진행합니다. 기업마다 목적과 일정은 다릅니다.'],
['IPO 절차는 어떻게 진행되나요?','일반적으로 상장심사, 신고서 제출, 수요예측, 공모청약, 배정, 상장 순서로 진행될 수 있으며 세부 절차는 시장 및 기업에 따라 달라집니다.'],
['공모주 청약으로 배정받기 어렵다면, 해당 주식을 청약 전에도 미리 매수할 수 있나요?','비상장 거래지원 여부와 투자자 자격, 관련 중개사 규정 등을 확인해야 합니다. 모든 청약 예정 종목을 청약 전에 거래할 수 있는 것은 아닙니다.']
];
const qa='<section class="reference-ipo-faq" id="faq"><h2>IPO, 이렇게 궁금해요!</h2><div class="ipo-faq-columns"><div><h3>IPO 공모주 청약의 모든 것</h3><div class="ipo-faq-accordion">'+faqs.map(([q,a])=>'<details><summary>'+esc(q)+'<span>⌄</span></summary><p>'+esc(a)+'</p></details>').join('')+'</div></div><aside><h3>IPO News 모아보기</h3><div class="ipo-related-news">'+['IPO 관련 기업 소식','신규 상장기업 공시 동향','비상장주식 시장 동향','공모주 청약 관련 정보','상장심사 관련 뉴스'].map((x,i)=>'<a href="/news"><span class="ipo-news-circle">'+(i+1)+'</span><span><strong>'+x+'</strong><small>뉴스 연동 준비 중</small></span></a>').join('')+'</div></aside></div></section>';
if(tab==='FAQ')return {title:'IPO FAQ',body:qa};
const volume=[
{name:'무신사',code:'DEMO-F',market:'일반',price:'미제공',change:'미제공',time:'거래 데이터 미연동'},
{name:'노바셀테크놀로지',code:null,market:'전문',price:'미제공',change:'미제공',time:'거래 데이터 미연동'}
];
const cards=[
['메를로랩','전문','심사청구'],['인스페이스','전문','심사청구'],['굿다이글로벌','전문','심사청구'],['패스트파이브','전문','심사청구'],['에버스핀','전문','심사청구'],['세미솔루션','전문','심사청구'],['뱅크샐러드','전문','심사청구']
];
const volumeBox='<section class="ipo-volume-card"><div class="ipo-card-head"><h3>지금 거래 많은 IPO 종목 TOP5</h3><span>데이터 연동 전</span></div><div class="ipo-volume-items">'+volume.map((x,i)=>'<a class="ipo-volume-item" href="'+(x.code?'/stock/'+x.code:'/stock/rank')+'"><span class="ipo-volume-index">'+(i+1)+'</span><span class="ipo-volume-avatar">'+x.name[0]+'</span><span class="ipo-volume-label"><strong>'+x.name+' <small>IPO</small></strong><em>'+x.market+'　'+x.price+'</em></span><span class="ipo-volume-state"><b>거래 여부 확인 필요</b><small>'+x.time+'</small></span></a>').join('')+'</div></section>';
const bars='<div class="ipo-bar-chart"><div class="ipo-chart-plot"><div class="ipo-chart-bar first" style="height:27%"></div><div class="ipo-chart-bar second" style="height:52%"></div><div class="ipo-chart-bar third" style="height:79%"></div></div><div class="ipo-chart-labels"><span>비상장 가격</span><span>공모가</span><span>상장 후 최고가</span></div><div class="ipo-chart-values"><span>미제공</span><span>미제공</span><span>미제공</span></div></div>';
const chartBox='<section class="ipo-comparison-card"><div class="ipo-card-head"><h3>비상장 주식일 때 미리 샀다면?</h3><div class="ipo-carousel-actions"><button type="button" id="ipo-chart-prev" aria-label="이전 기업">‹</button><button type="button" id="ipo-chart-next" aria-label="다음 기업">›</button></div></div><div class="ipo-compare-company"><span class="ipo-volume-avatar" id="ipo-compare-symbol">A</span><strong id="ipo-compare-name">비교 예시 A</strong><small>자료 연동 전</small></div>'+bars+'<div class="ipo-chart-note">* 차트 높이는 디자인 예시이며 실제 가격이나 투자 수익률을 나타내지 않습니다.</div></section>';
const upBox='<section class="ipo-preparing"><div class="ipo-preparing-heading"><h2>이제 막 상장준비를 시작한, 눈여겨 볼 종목</h2><span>예시 종목 · 공식 일정 미연동</span><div class="ipo-carousel-actions"><button type="button" id="ipo-cards-prev" aria-label="이전 종목">‹</button><button type="button" id="ipo-cards-next" aria-label="다음 종목">›</button></div></div><div class="ipo-horizontal-clip"><div class="ipo-horizontal-track" id="ipo-horizontal-track">'+cards.map((x,i)=>'<article class="ipo-preparing-card"><div class="ipo-preparing-main"><span class="ipo-company-icon">'+x[0].slice(0,1)+'</span><strong>'+x[0]+'</strong><small>'+x[1]+'</small></div><div class="ipo-preparing-bottom">일정 미연동 · '+x[2]+'</div></article>').join('')+'</div></div></section>';
const top='<section class="ipo-trade-area"><div class="ipo-trade-inner"><h2>청약 전에도 비상장 주식으로 미리 거래할 수 있어요!</h2><div class="ipo-trade-grid">'+volumeBox+chartBox+'</div>'+upBox+'</div></section>';
const script='<script>(function(){const track=document.getElementById("ipo-horizontal-track"), names=["비교 예시 A","비교 예시 B","비교 예시 C"];let index=0;document.getElementById("ipo-cards-prev")?.addEventListener("click",()=>{track.scrollBy({left:-380,behavior:"smooth"})});document.getElementById("ipo-cards-next")?.addEventListener("click",()=>{track.scrollBy({left:380,behavior:"smooth"})});function setName(n){index=(n+names.length)%names.length;document.getElementById("ipo-compare-name").textContent=names[index];document.getElementById("ipo-compare-symbol").textContent=String.fromCharCode(65+index)}document.getElementById("ipo-chart-prev")?.addEventListener("click",()=>setName(index-1));document.getElementById("ipo-chart-next")?.addEventListener("click",()=>setName(index+1))})();</script>';
return {title:'청약 전 거래',body:top+qa+script};
}
function stock(s,u){
const code=s[1],name=esc(s[0]);
const raw=u.searchParams.get('selectedTab')||u.searchParams.get('tab')||'price';
const tab=raw==='invest_info'?'investment':raw==='discussion'?'discussion':raw==='ipo'?'ipo':raw==='investment'?'investment':'price';
const tabSlug={price:'price',investment:'invest_info',discussion:'discussion',ipo:'ipo'};
const menu=[['price','시세'],['investment','투자정보'],['discussion','토론'],['ipo','IPO']];
const nav='<nav class="detail-tabs original-stock-tabs" aria-label="종목 상세 탭">'+menu.map(([key,label])=>'<a class="'+(tab===key?'selected':'')+'" href="/stock/'+encodeURIComponent(code)+'?selectedTab='+tabSlug[key]+'">'+label+'</a>').join('')+'</nav>';
const empty='<p class="stock-data-empty">해당 자료가 아직 연동되지 않았습니다.</p>';
const source='<div class="stock-source-note">데이터 연결 전 · 표시되지 않은 시세와 재무정보는 임의로 생성하지 않습니다.</div>';
const prices='<div class="detail-layout"><div class="stock-detail-main"><div class="section-head"><h2>시세정보</h2><p>기준가와 거래량 등 최근 시장 데이터를 확인합니다.</p></div><div class="stats">'+[['기준가','미제공'],['거래량','미제공'],['1일 최고가','미제공'],['1일 최저가','미제공'],['52주 최고가','미제공'],['52주 최저가','미제공'],['추정 시가총액','미제공'],['기업가치','미제공']].map(([a,b])=>'<div><span>'+a+'</span><strong>'+b+'</strong></div>').join('')+'</div><div class="section-head"><h2>기준가 및 거래량</h2></div><div class="stock-graph-controls"><div class="stock-segment-group"><button type="button" class="active" data-graph="price">기준가</button><button type="button" data-graph="volume">거래량</button></div><div class="stock-segment-group">'+['1개월','3개월','1년','3년','전체'].map((x,i)=>'<button type="button" data-range="'+x+'" '+(!i?'class="active"':'')+'>'+x+'</button>').join('')+'</div></div><div class="stock-graph-blank" id="stock-graph-blank"><span class="stock-graph-icon">▥</span><strong>차트 데이터 연동 전</strong><p id="stock-range-label">기준가 · 1개월</p></div><div class="section-head"><h2>체결내역</h2></div>'+emptyTable(['체결일시','주문유형','가격(원)','수량(주)'])+'<div class="section-head"><h2>일별시세</h2></div>'+emptyTable(['날짜','기준가(원)','등락률','등락가격(원)','거래량(주)'])+'</div><aside class="detail-aside original-stock-aside"><div class="stock-aside-tabs"><button class="active" data-depth="orders">매물현황</button><button data-depth="market">마켓뎁스</button></div><div class="stock-aside-empty" id="stock-depth-empty">주문 및 마켓뎁스 데이터 연동 전</div><div class="trade-actions"><button type="button" disabled>매도하기</button><button type="button" disabled>매수하기</button></div><small>실거래 및 증권사 계좌 연결 전에는 주문할 수 없습니다.</small></aside></div>';
const investmentNav=['뉴스/공시','실적','재무상태','주요지표','기업소개','주식현황','제품/서비스','투자 유치'].map((x,i)=>'<a href="#stock-section-'+i+'">'+x+'</a>').join('');
const financialCard=(title,id,labels)=>'<section class="stock-finance-panel" id="stock-section-'+id+'"><div class="stock-finance-head"><h2>'+title+'</h2><div class="stock-segment-group"><button type="button" class="active" data-finance-panel="'+id+'" data-period="annual">연간</button><button type="button" data-finance-panel="'+id+'" data-period="semi">반기</button></div></div><div class="stock-finance-keywords">'+labels.map(x=>'<span>'+x+'</span>').join('')+'</div>'+empty+'</section>';
const investment='<div class="stock-investment"><nav class="stock-investment-index">'+investmentNav+'</nav><div class="stock-investment-layout"><div><section class="stock-finance-panel" id="stock-section-0"><div class="stock-finance-head"><h2>뉴스/공시</h2><a href="/news">전체보기 ›</a></div>'+empty+'</section>'+financialCard('실적',1,['매출액','영업이익','순이익'])+financialCard('재무상태',2,['자산','부채','자본'])+financialCard('주요지표',3,['영업이익률','부채비율','ROE'])+'<section class="stock-finance-panel" id="stock-section-4"><h2>기업소개</h2><p>'+name+'</p>'+empty+'</section><section class="stock-finance-panel" id="stock-section-5"><h2>주식현황</h2>'+empty+'</section><section class="stock-finance-panel" id="stock-section-6"><h2>제품/서비스</h2>'+empty+'</section><section class="stock-finance-panel" id="stock-section-7"><h2>투자 유치</h2>'+empty+'</section></div><aside class="detail-aside"><h3>기업 요약</h3><p>'+name+'</p><p>'+esc(s[2])+' · '+esc(s[3])+'종목</p><p>공식 기업 자료 연동 전</p></aside></div></div>';
const discussion='<div class="stock-discussion"><div class="stock-discussion-toolbar"><h2>주주가 쓴 글</h2><a href="/service/guide">운영원칙</a><select aria-label="정렬순서"><option>최신순</option><option>인기순</option></select></div><form class="stock-discussion-search" action="/discussion" method="get"><input name="q" placeholder="토론글 검색" aria-label="종목 토론 검색"><button type="submit">검색</button></form><div class="stock-discussion-empty"><div aria-hidden="true">◌</div><strong>가장 먼저 토론글을 남겨보세요!</strong><p>게시글 등록 기능은 준비 중입니다.</p><button disabled>글쓰기</button></div></div>';
const ipo='<div class="stock-ipo"><div class="stock-ipo-steps"><span>준비</span><span>진행</span><span>상장</span></div><div class="stock-ipo-empty"><span aria-hidden="true">▣</span><strong>아직 소식이 없어요</strong><p>이 종목의 IPO 공식 자료가 연동되지 않았습니다.</p><a href="/service/ipo">전체 공모주 일정 확인하기 ›</a></div></div>';
const content=tab==='investment'?investment:tab==='discussion'?discussion:tab==='ipo'?ipo:prices;
const scripts=tab==='price'?'<script>(function(){let graph="price",range="1개월";const label=document.getElementById("stock-range-label");document.addEventListener("click",e=>{const a=e.target.closest("[data-graph]"),b=e.target.closest("[data-range]"),c=e.target.closest("[data-depth]");if(a){graph=a.dataset.graph;document.querySelectorAll("[data-graph]").forEach(x=>x.classList.toggle("active",x===a))}if(b){range=b.dataset.range;document.querySelectorAll("[data-range]").forEach(x=>x.classList.toggle("active",x===b))}if(a||b)label.textContent=(graph==="price"?"기준가":"거래량")+" · "+range;if(c){document.querySelectorAll("[data-depth]").forEach(x=>x.classList.toggle("active",x===c));document.getElementById("stock-depth-empty").textContent=c.dataset.depth==="market"?"마켓뎁스 데이터 연동 전":"주문 데이터 연동 전"}})})();</script>':tab==='investment'?'<script>document.addEventListener("click",e=>{const b=e.target.closest("[data-finance-panel]");if(!b)return;document.querySelectorAll("[data-finance-panel=\""+b.dataset.financePanel+"\"]").forEach(x=>x.classList.toggle("active",x===b));});</script>':'';
return {title:name,body:'<div class="detail-identity"><span class="detail-logo">'+name[0]+'</span><div><h1>'+name+'</h1><p>'+esc(s[3])+'종목 · '+esc(code)+'</p></div><div class="detail-quote"><strong>시세 미제공</strong><small>실시간 데이터 연동 전</small></div></div>'+nav+source+content+scripts};
}
function emptyTable(columns){return '<table class="subtable empty-table"><thead><tr>'+columns.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody><tr><td colspan="'+columns.length+'">표시할 데이터가 없습니다.</td></tr></tbody></table>'}
const questions=[
['거래','비상장주식 거래는 어떻게 진행되나요?','종목 검색과 주문 절차는 서비스 준비가 완료된 후 안내됩니다.'],
['거래','거래 가능 시간은 언제인가요?','거래 가능 시간은 실제 중개·체결 제휴와 인가 범위에 따라 확정됩니다.'],
['계좌','계좌 연결은 어떻게 하나요?','계좌 연동 기능은 현재 개발 준비 단계입니다.'],
['인증','본인 인증이 필요한가요?','거래 서비스 제공 시 관련 법령과 제휴사 기준에 따른 본인확인이 필요합니다.'],
['회원','회원가입은 언제 가능한가요?','회원가입 서비스는 아직 활성화되지 않았습니다.'],
['수수료/세금','거래 수수료는 얼마인가요?','수수료는 운영 정책 확정 후 공지합니다.'],
['앱 이용','웹에서도 이용할 수 있나요?','현재 웹 디자인과 정보 열람 페이지를 구현 중입니다.'],
['IPO/공모주','공모주 일정은 어디서 확인하나요?','상단 IPO 캘린더에서 볼 수 있으며 실제 일정은 아직 연동되지 않았습니다.'],
['기업','기업정보는 어떤 자료를 사용하나요?','추후 확인된 공시 및 기업정보 공급원을 연결할 예정입니다.'],
['기타','고객센터는 어떻게 이용하나요?','고객센터 연락처는 업체 운영 정보 등록 후 게시됩니다.']];
function faq(u){const cat=u.searchParams.get('category')||'조회TOP', q=(u.searchParams.get('q')||'').trim().toLowerCase(), cats=['조회TOP','거래','계좌','인증','회원','수수료/세금','앱 이용','IPO/공모주','기업','기타'];const filtered=questions.filter(x=>(cat==='조회TOP'||x[0]===cat)&&(!q||x.join(' ').toLowerCase().includes(q)));return {title:'자주하는 질문',body:'<form class="faq-search" method="get" action="/service/faq"><input name="q" value="'+esc(u.searchParams.get('q')||'')+'" placeholder="궁금한 내용을 찾아보세요"><button>검색</button></form><div class="segmented faq-tabs">'+cats.map(c=>'<a href="/service/faq?category='+encodeURIComponent(c)+(q?'&q='+encodeURIComponent(q):'')+'" class="'+(cat===c?'selected':'')+'">'+c+'</a>').join('')+'</div><div class="faq-list">'+(filtered.length?filtered.map(([cat,title,answer])=>'<details><summary><span>Q</span>'+esc(title)+'<small>⌄</small></summary><div class="faq-answer">'+esc(answer)+'</div></details>').join(''):'<p class="empty">검색 결과가 없습니다.</p>')+'</div>'};}
const reportData=[
['비상장 2027년 전망: 정책은 확대, 투자는 선별','2026.11.27','삼성증권'],['비상장 위클리 업데이트: 11월 둘째 주','2026.11.17','삼성증권'],['앤스로픽: 프런티어 AI 기업의 등장','2026.11.17','삼성증권'],['비상장 기업 심층분석 리포트','자료 준비 중','리포트'],['산업별 기업가치 및 시장동향','자료 준비 중','리포트']];
function reports(u){const page=Math.max(1,Math.min(100,Number(u.searchParams.get('page'))||1));return {title:'전문가 리포트',body:'<div class="section-head"><h2>전문가 리포트</h2><p>최근 공개된 보고서 제목의 디자인 예시이며, 원문은 별도 라이선스 연동 전입니다.</p></div><div class="report-list">'+(page===1?reportData:[]).map((r,i)=>'<a href="/reports/'+(i+1)+'"><div class="report-thumb">REPORT</div><div><strong>'+esc(r[0])+'</strong><p>'+r[2]+' | '+r[1]+'</p></div><span>›</span></a>').join('')+(page===1?'':'<p class="empty">추가 등록된 리포트가 없습니다.</p>')+'</div><div class="pagination">'+Array.from({length:5},(_,i)=>'<a class="'+(page===i+1?'selected':'')+'" href="/reports?page='+(i+1)+'">'+(i+1)+'</a>').join('')+'</div>'};}
function reportDetail(id){const r=reportData[Number(id)-1];if(!r)return null;return {title:r[0],body:'<p class="sub-desc">'+r[2]+' | '+r[1]+'</p><a href="/reports" class="backlink">‹ 전체 리포트</a><div class="document-preview">보고서 본문은 제공받은 자료를 연결한 후 표시됩니다.</div>'};}
function news(u){const q=(u.searchParams.get('q')||'').trim().toLowerCase(), entries=[['비상장 기업 투자정보', '기업 뉴스 수집 연동 준비 중'],['IPO·공모주 소식','공시 기반 기사 연동 준비 중'],['업종별 시장 동향','정식 뉴스 공급원 연동 준비 중']].filter(r=>r.join(' ').toLowerCase().includes(q));return {title:'주요 뉴스',body:'<form class="faq-search" action="/news"><input name="q" value="'+esc(u.searchParams.get('q')||'')+'" placeholder="뉴스 검색"><button>검색</button></form><div class="report-list">'+(entries.length?entries.map(r=>'<div class="news-entry"><strong>'+r[0]+'</strong><p>'+r[1]+'</p></div>').join(''):'<p class="empty">뉴스 검색 결과가 없습니다.</p>')+'</div>'};}
function discussion(u,stocks){const q=(u.searchParams.get('q')||'').toLowerCase();const list=stocks.filter(s=>s[0].toLowerCase().includes(q));return {title:'종목 토론',body:'<form class="faq-search" action="/discussion"><input name="q" value="'+esc(u.searchParams.get('q')||'')+'" placeholder="토론 종목 검색"><button>검색</button></form><div class="discussion-grid">'+list.map(s=>'<a href="/stock/'+encodeURIComponent(s[1])+'?tab=discussion"><strong>'+esc(s[0])+'</strong><p>'+esc(s[2])+' · 토론방</p><span>토론 보러가기 ›</span></a>').join('')+'</div>'};}
const styles=`<style>
.ipo-process-strip{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:7px;border:1px solid #f0f1f2;padding:27px 20px;margin:40px 0 30px;border-radius:9px}.ipo-process-strip span{text-align:center;color:#858d94;font-size:12px}.ipo-process-strip b{display:grid;place-items:center;margin:0 auto 10px;width:30px;height:30px;background:#f2f3f5;color:#787f88;border-radius:50%;font-size:12px}.section-head{margin:35px 0 24px}.section-head h2{font-size:22px;letter-spacing:-.6px;margin:0 0 7px}.section-head p,.sub-desc{font-size:13px;color:#8b929b;margin:0}.segmented{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0 26px}.segmented a,.segmented button{background:#f5f6f7;border:0;color:#68717b;border-radius:23px;padding:10px 16px;font-size:13px;text-decoration:none}.segmented .selected{background:#2e343a;color:white}.calendar-header{display:flex;justify-content:center;align-items:center;gap:23px;margin:40px 0 20px}.calendar-header strong{font-size:23px}.calendar-header a{font-size:21px;text-decoration:none;color:#555}.calendar-header a:last-child{font-size:12px;border:1px solid #ddd;padding:7px 12px;border-radius:6px}.calendar-week,.calendar-cells{display:grid;grid-template-columns:repeat(7,1fr)}.calendar-week b{text-align:center;font-size:13px;color:#7d8791;padding:15px 0;background:#f7f8f9}.cal-day,.cal-blank{height:114px;border:1px solid #eceef0;margin:-1px 0 0 -1px;padding:11px;color:#343b43;text-decoration:none}.cal-day b{font-weight:500}.cal-day em{display:block;font-style:normal;font-size:11px;background:#e5effd;color:#2b6ecc;border-radius:4px;margin-top:16px;padding:4px}.cal-day.has-event{background:#f9fbff}.section-card-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}.data-card{padding:20px;border:1px solid #e6e9ec;border-radius:10px}.data-card h3{font-size:17px;margin:10px 0}.data-card p,.data-card a{font-size:13px;color:#78818a}.eyebrow{font-size:12px;color:#3f79af}.process{display:flex;overflow-x:auto;gap:12px;margin:25px 0 45px}.process span{flex:1;white-space:nowrap;text-align:center;border:1px solid #e5e9ed;border-radius:9px;padding:20px;font-size:12px}.process b{display:block;color:#88949e;margin-bottom:8px}.detail-identity{display:flex;align-items:center;gap:16px;margin-bottom:25px}.detail-identity h1{font-size:28px;letter-spacing:-1px;margin:0}.detail-identity p{color:#989ea5;font-size:13px;margin:0}.detail-logo{height:54px;width:54px;display:grid;place-items:center;background:#e8edf1;border-radius:50%;font-size:20px;font-weight:700}.detail-quote{margin-left:auto;text-align:right}.detail-quote strong{display:block;font-size:19px;color:#9ca2aa}.detail-quote small{color:#a0a6ad}.detail-tabs{display:flex;gap:35px;border-bottom:1px solid #e8eaed}.detail-tabs a{padding:13px 0;text-decoration:none;font-weight:600;color:#878d93}.detail-tabs a.selected{border-bottom:2px solid #171c21;color:#171c21}.preview-alert{font-size:12px;color:#7b8792;background:#f6f8fa;padding:12px 16px;margin:23px 0;border-radius:5px}.detail-layout{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(250px,1fr);gap:40px}.stats{display:grid;grid-template-columns:1fr 1fr;gap:0 24px}.stats div{display:flex;justify-content:space-between;border-bottom:1px solid #edf0f2;padding:15px 3px;font-size:14px}.stats div span{color:#838b93}.stats div strong{font-size:14px}.chart-select{margin-bottom:15px}.chart-placeholder{height:280px;display:grid;place-items:center;background:repeating-linear-gradient(to bottom,#fff 0,#fff 49px,#eff1f3 50px);color:#a0a6ad;text-align:center}.chart-placeholder p{font-size:12px}.detail-aside{padding:23px;border-radius:13px;background:#f8f9fb;height:max-content}.detail-aside h3{font-size:17px}.detail-aside p,.detail-aside small{font-size:12px;color:#89929b}.empty-chart{padding:75px 20px;text-align:center;color:#9ca3ab;font-size:13px;background:#f8f9fa;margin:18px 0}.empty-table th,.empty-table td{font-size:12px}.empty-table td{text-align:center;padding:35px;color:#9ca3ab}.trade-actions{display:flex;gap:8px}.trade-actions button{flex:1;padding:12px;border:0;background:#e8eaed;color:#949ba2;border-radius:7px;cursor:not-allowed}.faq-search{display:flex;gap:8px;margin:30px 0}.faq-search input{width:min(480px,75%);border:1px solid #e0e4e7;padding:15px 18px;border-radius:7px}.faq-search button{background:#242a31;color:#fff;border:0;border-radius:7px;padding:0 20px}.faq-tabs{border-bottom:1px solid #e8eaec;padding-bottom:20px}.faq-list{max-width:890px}.faq-list details{border-bottom:1px solid #ebedf0}.faq-list summary{list-style:none;padding:19px 0;font-size:15px;display:flex;align-items:center;gap:16px;cursor:pointer}.faq-list summary::-webkit-details-marker{display:none}.faq-list summary span{color:#218bd0;font-weight:800}.faq-list summary small{margin-left:auto;font-size:18px}.faq-answer{background:#f8f9fa;color:#676f78;padding:20px 28px;line-height:1.8}.report-list{max-width:960px}.report-list>a,.news-entry{display:flex;align-items:center;gap:20px;border-bottom:1px solid #eceef0;padding:19px 4px;text-decoration:none}.report-thumb{width:87px;height:67px;flex-shrink:0;background:#f2f5f8;display:grid;place-items:center;border-radius:6px;color:#acb2bb;font-size:11px;font-weight:700}.report-list strong{font-size:16px}.report-list p{font-size:12px;color:#8b939b}.report-list>a>span{margin-left:auto;color:#a4abb3;font-size:22px}.pagination{display:flex;justify-content:center;gap:15px;padding:35px}.pagination a{padding:8px;text-decoration:none;color:#888}.pagination a.selected{font-weight:750;color:#111}.document-preview{border:1px solid #e5e8eb;padding:110px 20px;text-align:center;color:#8d969f;margin:30px 0}.backlink{display:inline-block;margin:20px 0}.discussion-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:13px}.discussion-grid a{border:1px solid #e8eaed;border-radius:10px;padding:22px;text-decoration:none}.discussion-grid p{font-size:12px;color:#8b949d}.discussion-grid span{font-size:12px;color:#687988}@media(max-width:780px){.ipo-process-strip{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;padding:17px}.ipo-process-strip span{font-size:10px}.calendar-week b{font-size:11px}.cal-day,.cal-blank{height:72px;padding:5px}.cal-day em{font-size:9px;margin-top:8px;padding:2px}.section-card-grid,.discussion-grid{grid-template-columns:1fr}.detail-layout{grid-template-columns:1fr}.detail-identity h1{font-size:21px}.detail-quote strong{font-size:13px}.process span{padding:13px}.stats{grid-template-columns:1fr}.faq-search input{min-width:0;flex:1}}</style>`;
const ipoAuditStyles=`<style id="ipo-structure-audit">
.ipo-disclosure{margin:20px 0 34px;background:#f8f9fa;border-radius:7px;padding:19px 22px;font-size:12px;color:#858d96}
.ipo-disclosure strong{display:block;color:#424951;font-size:13px;margin-bottom:7px}.ipo-disclosure p{margin:0}
.ipo-directory{padding:30px 0 12px}.ipo-filter{display:flex;gap:8px;margin:15px 0 20px}
.ipo-filter a{background:#f4f5f6;color:#7e8690;border-radius:18px;padding:10px 16px;font-size:13px;text-decoration:none}.ipo-filter .selected{background:#30353b;color:#fff}
.ipo-empty{padding:42px 20px;text-align:center;font-size:13px;color:#a0a6ac;border:1px solid #eaeced;border-radius:9px}
.ipo-below{margin:65px 0 50px}.ipo-below h2{font-size:23px}.ipo-info-grid{display:grid;grid-template-columns:1fr 1fr;gap:15px}.ipo-info-block{padding:26px;border-radius:9px;background:#f8f9fa;min-height:180px}.ipo-info-block h3{font-size:17px;margin:0 0 12px}.ipo-info-block p{color:#929aa2;font-size:13px}.ipo-info-block a{font-size:13px;color:#5a6671}
@media(max-width:780px){.ipo-info-grid{grid-template-columns:1fr}.ipo-disclosure{padding:16px}.ipo-below{margin-top:35px}}
</style>`;
const ipoCalendarFidelity=`<style id="ipo-calendar-fidelity">
.service-page{max-width:1201px!important;width:calc(100% - 48px);margin:auto;padding:78px 0 70px!important}
.service-page .service-tabs{margin:0 0 50px!important}
.ipo-workarea{display:grid;grid-template-columns:minmax(0,828px) minmax(0,312px);gap:59px;align-items:start}
.ipo-month-bar{display:flex;align-items:center;justify-content:space-between;margin:0 0 22px}
.ipo-month-bar h2{font-size:23px;font-weight:750;margin:0;letter-spacing:-.8px}
.ipo-month-bar h2 span{color:#a9aeb3;font-size:17px;font-weight:400;vertical-align:2px}
.ipo-month-nav{display:flex;gap:4px;align-items:center}.ipo-month-nav a{width:24px;height:25px;border:1px solid #5b6064;background:white;border-radius:1px;text-align:center;color:#111820;line-height:21px;text-decoration:none;font-size:21px}
.ipo-month-nav a.today-link{width:34px;font-size:11px;line-height:23px;border-color:#82898e}
.ipo-legend{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:21px;max-width:775px}
.phase-pill{border:1px solid #dfe2e5;background:white;padding:6px 12px;display:inline-flex;align-items:center;gap:6px;border-radius:18px;font-size:12px;color:#636b73;white-space:nowrap}
.phase-pill i{display:inline-block;height:12px;width:12px;border-radius:50%}.phase-pill:not(.selected){opacity:.38}.phase-pill.selected[data-filter-type="forecast"]{background:#dcd9fd}.phase-pill.selected[data-filter-type="offer"]{background:#ffd9d2}.phase-pill.selected[data-filter-type="listing"]{background:#d4eafa}
.ipo-weekdays{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid #dfe2e4;border-radius:7px 7px 0 0;overflow:hidden}
.ipo-weekdays div{text-align:center;height:42px;line-height:42px;border-right:1px solid #dfe2e4;font-size:12px;font-weight:650}
.ipo-weekdays div:last-child{border-right:0}
.ipo-calendar-weeks{border-left:1px solid #dfe2e4;border-right:1px solid #dfe2e4;border-bottom:1px solid #dfe2e4;border-radius:0 0 7px 7px;overflow:hidden}
.ipo-week-row{position:relative;min-height:296px;border-bottom:1px solid #dfe2e4}
.ipo-week-row:last-child{border-bottom:0}
.ipo-week-days{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));position:absolute;inset:0}
.ipo-day{border-right:1px solid #dfe2e4;position:relative;min-height:296px}
.ipo-day:last-child{border-right:0}.ipo-day.outside time{color:#b9bdc2}
.ipo-day time{position:absolute;right:12px;top:12px;font-size:11px;color:#0e1115}
.ipo-week-events{position:relative;z-index:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:22px;gap:4px 0;padding-top:39px;pointer-events:none}
.ipo-event{display:flex;align-items:center;min-width:0;text-align:left;background:var(--event-bg);border:0;border-radius:13px;padding:0 9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#242932;font-size:12px;font-weight:600;pointer-events:auto;line-height:22px;margin:0 5px 0 2px;letter-spacing:-.4px}
.ipo-event .mini-dot{height:16px;width:16px;border-radius:50%;background:#ffffffb9;color:#9ba4ae;margin-right:5px;font-size:10px;display:inline-grid;place-items:center;flex-shrink:0}
.ipo-event[hidden]{display:none}
.ipo-current-side h2{font-size:19px;letter-spacing:-.7px;margin:0 0 25px}
.ipo-side-tabs{display:grid;grid-template-columns:1fr 1fr;margin:0 0 34px}
.ipo-side-tabs button{padding:13px 0;font-size:14px;background:white;border:0;border-bottom:1px solid #e6e8ea;color:#858b91;white-space:nowrap}
.ipo-side-tabs button.selected{border-bottom:2px solid #14171b;color:#12171b;font-weight:650}
.ipo-side-entry{margin:0 0 35px}.side-date{font-size:14px;margin-bottom:13px}.side-date span{font-size:12px;color:#74849d}
.ipo-side-card{width:100%;min-height:100px;border:1px solid #dfe2e5;border-radius:7px;background:#fff;text-align:left;padding:16px;display:flex;gap:11px;align-items:center}
.company-placeholder{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#e5e8ea;color:white;font-size:20px;flex-shrink:0}
.company-info{flex:1;min-width:0}.company-info strong{font-size:14px;display:block}.company-info small{display:block;font-size:12px;color:#3f526f}.chevron{font-size:25px;color:#d2d6da}
.side-disclosure,.ipo-demo-note{font-size:11px;color:#a0a6ad}.ipo-demo-note{margin:18px 0 30px}
.ipo-popover{margin:25px 0;max-width:830px;padding:24px;border:1px solid #dfe3e6;border-radius:8px;background:#f9fafb}
.ipo-popover[hidden]{display:none}.ipo-popover-top{display:flex;justify-content:space-between}.ipo-popover-top button{border:0;background:none;font-size:22px;padding:0 8px}.ipo-popover p{font-size:13px;color:#66717d;margin:12px 0}
@media(max-width:1000px){.ipo-workarea{grid-template-columns:minmax(0,1fr) 285px;gap:26px}.service-page{width:calc(100% - 36px)}}
@media(max-width:780px){.ipo-workarea{display:block}.service-page{padding-top:36px!important;width:calc(100% - 30px)}.ipo-current-side{margin-top:38px}.ipo-week-row,.ipo-day{min-height:225px}.ipo-event{font-size:10px;padding:0 4px}.ipo-event .mini-dot{display:none}.ipo-month-bar h2{font-size:20px}.phase-pill{font-size:11px;padding:6px 9px}}
</style>`;
const ipoTradeStyles=`<style id="ipo-trade-reference">
.service-page:has(.ipo-trade-area){max-width:none!important;width:100%!important;padding:0!important;margin:0!important}
.service-page:has(.ipo-trade-area) .service-tabs{width:min(1260px,calc(100% - 48px));margin:0 auto!important;padding:25px 0 20px!important}
.ipo-trade-area{background:#f5f6f8;padding:45px 0 75px}
.ipo-trade-inner{max-width:1260px;margin:auto}
.ipo-trade-inner>h2{margin:0 0 43px;font-size:21px;letter-spacing:-.6px}
.ipo-trade-grid{display:grid;grid-template-columns:minmax(0,760px) minmax(0,380px);gap:60px}
.ipo-volume-card,.ipo-comparison-card{border:1px solid #dde1e4;background:#fff;border-radius:8px;min-height:455px;padding:24px}
.ipo-card-head,.ipo-preparing-heading{display:flex;align-items:center;gap:12px}
.ipo-card-head h3{font-size:19px;letter-spacing:-.6px;margin:0;font-weight:700}
.ipo-card-head>span,.ipo-preparing-heading>span{font-size:12px;color:#afb4ba;margin-left:auto}
.ipo-volume-items{margin-top:33px}
.ipo-volume-item{display:flex;align-items:center;gap:15px;text-decoration:none;color:#11171b;min-height:79px}
.ipo-volume-index{width:13px;text-align:center;font-size:14px}
.ipo-volume-avatar{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#eef1f5;color:#5b7283;font-size:14px;flex-shrink:0;border:1px solid #e6e9ec}
.ipo-volume-label{flex:1;min-width:0}.ipo-volume-label strong{display:block;font-size:15px}.ipo-volume-label strong small{border-radius:10px;background:#f2f3f5;padding:2px 6px;color:#9ba1a8;font-size:10px}.ipo-volume-label em{font-size:12px;color:#9da5ae;font-style:normal;display:block;margin-top:5px}
.ipo-volume-state{text-align:right;font-size:11px}.ipo-volume-state b{color:#db6368;display:block;font-weight:500}.ipo-volume-state small{color:#a5abb1}
.ipo-carousel-actions{display:flex;gap:4px;margin-left:auto}.ipo-carousel-actions button{width:27px;height:26px;padding:0;border:1px solid #cdd2d6;background:#fff;color:#69737d;border-radius:2px;font-size:20px;line-height:20px}
.ipo-compare-company{display:flex;align-items:center;gap:10px;margin:32px 0 10px}.ipo-compare-company .ipo-volume-avatar{width:27px;height:27px;font-size:10px}.ipo-compare-company strong{font-size:15px}.ipo-compare-company small{margin-left:auto;color:#a0a8b0;font-size:11px}
.ipo-bar-chart{margin:20px 12px 0}.ipo-chart-plot{display:flex;align-items:flex-end;justify-content:space-around;border-bottom:1px solid #202429;height:155px}.ipo-chart-bar{background:#f9cbd0;width:48px}
.ipo-chart-labels,.ipo-chart-values{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;gap:8px;font-size:12px;margin-top:10px}.ipo-chart-values{margin-top:2px;font-weight:700}.ipo-chart-note{background:#f4f5f6;color:#9fa7af;border-radius:7px;padding:14px;margin-top:31px;font-size:11px}
.ipo-preparing{margin-top:65px}.ipo-preparing-heading{margin-bottom:25px}.ipo-preparing-heading h2{font-size:19px;letter-spacing:-.5px;margin:0}.ipo-preparing-heading>span{margin-left:0}.ipo-horizontal-clip{overflow-x:auto;scrollbar-width:none}.ipo-horizontal-track{display:flex;gap:16px;width:max-content;padding-bottom:10px}
.ipo-preparing-card{width:166px;height:177px;border:1px solid #e2e6e9;border-radius:9px;background:#fff;overflow:hidden;display:flex;flex-direction:column}
.ipo-preparing-main{padding:16px 16px 12px;flex:1}.ipo-company-icon{display:grid;place-items:center;border-radius:50%;border:1px solid #e4e7ea;width:28px;height:28px;color:#8a939c;font-size:11px}
.ipo-preparing-main strong{display:block;font-size:15px;margin:13px 0 7px}.ipo-preparing-main small{font-size:12px;color:#a0a5ac}.ipo-preparing-bottom{background:#f7f8f9;font-size:12px;padding:12px 15px;white-space:nowrap;color:#666f77}
.reference-ipo-faq{max-width:1260px;margin:auto;padding:75px 0 85px;min-height:620px}
.reference-ipo-faq>h2{font-size:22px;letter-spacing:-.7px;margin:0 0 45px}
.ipo-faq-columns{display:grid;grid-template-columns:minmax(0,760px) minmax(0,380px);gap:60px}
.ipo-faq-columns h3{font-size:19px;letter-spacing:-.5px;margin:0 0 28px}
.ipo-faq-accordion{display:flex;flex-direction:column;gap:16px}.ipo-faq-accordion details{border:1px solid #dfe3e6;border-radius:9px;background:#fff}
.ipo-faq-accordion summary{padding:18px 23px;cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;font-size:15px;font-weight:600;gap:12px}
.ipo-faq-accordion summary::-webkit-details-marker{display:none}.ipo-faq-accordion summary span{font-size:19px}.ipo-faq-accordion details[open] summary span{transform:rotate(180deg)}.ipo-faq-accordion details p{padding:0 23px 20px;color:#6c7680;font-size:13px;line-height:1.7}
.ipo-related-news{display:flex;flex-direction:column;gap:18px}.ipo-related-news a{display:flex;align-items:center;gap:12px;min-height:55px;text-decoration:none;color:#111820}
.ipo-news-circle{display:grid;place-items:center;width:38px;height:38px;flex-shrink:0;border:1px solid #e7e8ea;border-radius:50%;font-size:12px;color:#8798a8}
.ipo-related-news strong{display:block;font-size:14px;max-width:305px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ipo-related-news small{display:block;font-size:12px;color:#9da5ae;margin-top:4px}
.service-page:has(.reference-ipo-faq):not(:has(.ipo-trade-area)){max-width:none!important;width:100%!important;padding:0!important}
.service-page:has(.reference-ipo-faq):not(:has(.ipo-trade-area)) .service-tabs{max-width:1260px;margin:0 auto 30px!important;padding:25px 0}
@media(max-width:1340px){.ipo-trade-inner,.reference-ipo-faq{margin-left:32px;margin-right:32px}.ipo-trade-grid,.ipo-faq-columns{grid-template-columns:minmax(0,1.8fr) minmax(0,1fr);gap:35px}}
@media(max-width:780px){.ipo-trade-inner,.reference-ipo-faq{margin-left:17px;margin-right:17px}.ipo-trade-grid,.ipo-faq-columns{grid-template-columns:1fr;gap:25px}.ipo-trade-area{padding:35px 0}.ipo-volume-card,.ipo-comparison-card{min-height:320px;padding:17px}.ipo-trade-inner>h2{font-size:19px;margin-bottom:24px}.ipo-preparing{margin-top:40px}.ipo-preparing-heading{flex-wrap:wrap}.reference-ipo-faq{padding:45px 0}.service-page:has(.ipo-trade-area) .service-tabs{width:calc(100% - 34px)}}
</style>`;
module.exports={calendar,ipoTrade,stock,faq,reports,reportDetail,news,discussion,styles:styles+ipoAuditStyles+ipoCalendarFidelity+ipoTradeStyles};
