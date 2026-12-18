'use strict';
function render(code){
  const safe=String(code||'').replace(/[^A-Z0-9]/g,'').slice(0,6);
  const css=`<style id="stock-finance-tables">
.rich-finance-snapshot{margin:14px 0 20px;padding:18px 0 8px;min-width:0}
.rich-finance-source{font-size:11px;line-height:1.6;color:#8b969f;margin-top:13px}
.rich-finance-overflow{width:100%;max-width:100%;overflow-x:auto}
.rich-finance-table{border-collapse:collapse;width:100%;min-width:520px;table-layout:fixed}
.rich-finance-table th,.rich-finance-table td{font-family:inherit;padding:13px 8px;font-size:12px;text-align:right;white-space:nowrap;border-bottom:1px solid #edf0f2}
.rich-finance-table thead th{background:#f8f9fa;font-weight:570;color:#7b858f}
.rich-finance-table th:first-child,.rich-finance-table td:first-child{text-align:left;width:106px}
.rich-finance-table tbody th{font-weight:580;color:#58626d}
.rich-finance-table tbody td{font-weight:570;color:#28333d}
.rich-finance-bar-series{display:flex;align-items:flex-end;gap:12px;max-width:100%;height:135px;overflow:hidden;padding:14px 10px 0;border-bottom:1px solid #cad2d8}
.rich-finance-bar-group{position:relative;height:100%;flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
.rich-finance-bar{display:block;min-height:1px;width:min(32px,80%);border-radius:3px 3px 0 0;background:#d65058}
.rich-finance-bar-group time{font-size:11px;color:#81909c;position:absolute;bottom:-22px;left:0;right:0;text-align:center}
.rich-finance-bar-series+div{margin-top:27px}
@media(max-width:780px){.rich-finance-table th,.rich-finance-table td{font-size:11px;padding:10px 7px}.rich-finance-snapshot{padding-top:8px}}
</style>`;
  const script=`<script id="stock-finance-fetch">(function(){
   const code=${JSON.stringify(safe)};
   const panels=[{id:'rich-panel-1',key:'annual',metrics:[['revenue','매출액'],['operatingProfit','영업이익'],['netIncome','순이익']]},{id:'rich-panel-2',key:'balance',metrics:[['assets','자산'],['liabilities','부채'],['equity','자본']]}];
   const sourceNotice=(el,data)=>{const p=document.createElement('p');p.className='rich-finance-source';p.textContent='단위: 억원 · 공개 자료 확인 '+new Date(data.observedAt).toLocaleDateString('ko-KR')+' · 연간 기준';el.appendChild(p)};
   function renderData(panel,rows,data){
    const parent=document.getElementById(panel.id);
    if(!parent||!rows||rows.length<2)return;
    const empty=parent.querySelector('.rich-stock-chart-empty');if(!empty)return;
    const container=document.createElement('div');container.className='rich-finance-snapshot';
    const scroll=document.createElement('div');scroll.className='rich-finance-overflow';
    const table=document.createElement('table');table.className='rich-finance-table';
    const thead=document.createElement('thead'),tr=document.createElement('tr');
    const hd=document.createElement('th');hd.textContent='연간';tr.appendChild(hd);
    rows.forEach(r=>{const th=document.createElement('th');th.textContent=r.year+'년';tr.appendChild(th)});thead.appendChild(tr);table.appendChild(thead);
    const tbody=document.createElement('tbody');
    panel.metrics.forEach(([key,label])=>{const tr=document.createElement('tr'),th=document.createElement('th');th.textContent=label;tr.appendChild(th);rows.forEach(row=>{const td=document.createElement('td'),v=row[key];td.textContent=typeof v==='number'?v.toLocaleString('ko-KR',{maximumFractionDigits:1}):'-';tr.appendChild(td)});tbody.appendChild(tr)});
    table.appendChild(tbody);scroll.appendChild(table);container.appendChild(scroll);
    if(panel.key==='annual'&&rows.some(r=>Number(r.revenue)>0)){
     const values=rows.map(r=>Number(r.revenue)||0),max=Math.max(1,...values.filter(v=>v>0));
     const chart=document.createElement('div');chart.className='rich-finance-bar-series';chart.setAttribute('aria-label','연도별 매출액 막대그래프');
     rows.forEach((r,i)=>{const group=document.createElement('div');group.className='rich-finance-bar-group';const bar=document.createElement('span');bar.className='rich-finance-bar';bar.style.height=Math.max(1,Math.min(100,100*Math.max(0,values[i])/max))+'%';bar.title=r.year+'년 매출액 '+values[i].toLocaleString('ko-KR')+'억원';const year=document.createElement('time');year.textContent=String(r.year);group.append(bar,year);chart.appendChild(group)});
     container.prepend(chart);
    }
    sourceNotice(container,data);
    empty.replaceWith(container);
   }
   function renderFacts(facts){
    if(!facts||typeof facts!=='object')return;
    const box=document.querySelector('#rich-panel-3 .rich-stock-facts');if(!box)return;
    const existing=new Set(Array.from(box.querySelectorAll('dt')).map(x=>x.textContent));
    for(const [label,value] of Object.entries(facts)){
     if(!value||existing.has(label)||!['설립일','대표자','산업','주요산업','기업형태','종업원수','홈페이지','본사주소','계열사'].includes(label))continue;
     const line=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
     dt.textContent=label;dd.textContent=value;line.append(dt,dd);box.append(line);
    }
   }
   function renderNews(news){
    if(!Array.isArray(news)||!news.length)return;
    const box=document.querySelector('#rich-panel-0 .rich-stock-news');
    if(!box)return;
    const links=Array.from(box.querySelectorAll('a')).map(a=>a.href);
    for(const entry of news){
     if(!entry||!entry.title||!entry.url||links.includes(entry.url))continue;
     const a=document.createElement('a');a.className='rich-stock-news-row';a.href=entry.url;a.target='_blank';a.rel='noopener noreferrer';
     const wrap=document.createElement('div'),heading=document.createElement('strong'),small=document.createElement('small');
     const kind=document.createElement('em');kind.textContent='뉴스';heading.append(kind,document.createTextNode(' '+entry.title));
     small.textContent='공개 기업뉴스'+(entry.date?' · '+entry.date:'');
     wrap.append(heading,small);a.append(wrap);box.append(a);links.push(entry.url);
    }
    const empty=box.querySelector('.rich-stock-empty');if(box.querySelector('a'))empty?.remove();
   }
   fetch('/api/stocks/financial?code='+encodeURIComponent(code),{credentials:'same-origin'})
    .then(r=>r.json())
    .then(result=>{
     if(!result.available||!result.data)return;
     for(const panel of panels)renderData(panel,result.data[panel.key],result.data);
     renderNews(result.data.news);
     renderFacts(result.data.companyFacts);
    })
    .catch(()=>{});
  })();</script>`;
  return css+script;
}
module.exports={render};
