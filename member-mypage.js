'use strict';
const crypto=require('node:crypto');
const securities=require('./securities');
const ipoEngine=require('./ipo-engine');
const css=require('./member-page-style');
const companyLogos=require('./stock-company-logos');
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>Number(x||0).toLocaleString('ko-KR',{maximumFractionDigits:6});
const won=x=>Math.round(Number(x||0)).toLocaleString('ko-KR')+'원';
const signed=x=>(x>=0?'+':'')+won(x);
const dt=x=>String(x||'').slice(0,16).replace('T',' ').replaceAll('-','.');
const labels={PENDING:'접수',REVIEWING:'검토중',REJECTED:'반려',COMPLETED:'외부처리 확인'};
function requests(db){if(!Array.isArray(db.stockTransferRequests))db.stockTransferRequests=[];return db.stockTransferRequests}
function pending(db,userId,itemId){return requests(db).filter(x=>x.userId===userId&&x.itemId===itemId&&['PENDING','REVIEWING'].includes(x.status)).reduce((n,x)=>n+x.qty,0)}
function request(db,user,form){
 const item=securities.find(db,String(form.itemId||''));
 if(!item)throw Error('신청 종목을 확인해 주세요.');
 const qty=Number(form.qty);
 if(!Number.isFinite(qty)||qty<=0||qty>100000000||String(form.qty||'').trim()==='')throw Error('신청 수량을 확인해 주세요.');
 const pos=securities.position(db,user.id,item.id);
 if(qty>pos.qty-pending(db,user.id,item.id)+1e-8)throw Error('신청 가능한 보유수량보다 많습니다.');
 if(requests(db).filter(x=>x.userId===user.id&&['PENDING','REVIEWING'].includes(x.status)).length>=10)throw Error('진행 중인 신청을 먼저 확인해 주세요.');
 const entry={id:crypto.randomBytes(12).toString('hex'),userId:user.id,itemId:item.id,name:item.name,code:item.code,qty,broker:user.broker,accountLast4:String(user.account||'').slice(-4),status:'PENDING',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),reviewer:null};
 requests(db).unshift(entry);
 return entry;
}
function review(db,admin,id,status,externalConfirmed){
 const r=requests(db).find(x=>x.id===id);
 if(!r)throw Error('신청을 찾지 못했습니다.');
 if(!['PENDING','REVIEWING'].includes(r.status))throw Error('이미 종료된 신청입니다.');
 if(!['REVIEWING','REJECTED','COMPLETED'].includes(status))throw Error('처리 상태를 확인해 주세요.');
 if(status==='COMPLETED'&&!externalConfirmed)throw Error('실제 외부 처리 증빙을 확인한 경우에만 완료로 기록하세요.');
 if(status==='COMPLETED'){
 const pos=securities.position(db,r.userId,r.itemId);
 if(pos.qty<r.qty)throw Error('외부 확인 수량이 현재 기록된 보유수량보다 많습니다.');
 }
 r.status=status;r.reviewer=admin.username;r.updatedAt=new Date().toISOString();
 db.logs??=[];db.logs.unshift({at:r.updatedAt,actor:admin.username,action:'출고 신청 '+labels[status],target:r.code+' / '+r.qty+'주'});
 if(status==='COMPLETED'){
 const item=securities.find(db,r.itemId),pos=securities.position(db,r.userId,r.itemId);
 const dbStore=securities.store(db);
 const entry={id:crypto.randomBytes(12).toString('hex'),at:r.updatedAt,memberId:r.userId,userId:r.userId,itemId:r.itemId,code:item.code,action:'TRANSFER_OUT',qty:r.qty,price:pos.avg,reason:'증빙 확인된 외부 출고 · 신청 '+r.id,actor:admin.username};
 dbStore.events.push(entry);
 dbStore.audit.unshift({at:r.updatedAt,actor:admin.username,action:'증빙 확인 출고',target:r.code+' / '+r.qty+'주',requestId:r.id});
 }
 return r;
}
const header=body=>companyLogos.css+css+'<section class="ipo-my-root"><header class="ipo-my-top"><div><span class="ipo-my-brand">비상장</span><span class="ipo-my-bar"></span><span class="ipo-my-name">공모주 마이페이지</span></div><a href="/">← 홈으로</a></header><div class="ipo-my-content">'+body+'</div></section>';
function view(db,user){
 const records=securities.holdings(db,user.id).filter(x=>x.qty>0||x.reserved>0),active=records.filter(x=>x.qty>0);
 const cost=active.reduce((s,x)=>s+x.qty*x.avg,0);
 const ipoRecords=ipoEngine.snapshot(3000).records||[];
 const normalizeName=v=>String(v||'').normalize('NFKC').replace(/\s|\(주\)|㈜|주식회사/g,'').toLowerCase();
 const offer=x=>{const custom=x.item.valuationPrice;if(custom!==null&&custom!==undefined&&String(custom).trim()!==''){const val=Number(custom);if(Number.isFinite(val)&&val>0)return val}const row=ipoEngine.find(x.item.code)||ipoRecords.find(r=>normalizeName(r.company)===normalizeName(x.item.name));const price=Number(row?.offeringPrice);if(Number.isFinite(price)&&price>0)return price;const min=Number(x.item.priceMin),max=Number(x.item.priceMax);return min>0&&min===max?min:null};
 const hasQuotes=active.every(x=>offer(x)!==null);
 const marketValue=hasQuotes?active.reduce((s,x)=>s+x.qty*offer(x),0):null;
 const pnl=marketValue===null?null:marketValue-cost;
 const percentage=pnl!==null&&cost>0?pnl/cost*100:null;
 const tone=v=>v===null?'ipo-my-flat':v>0?'ipo-my-up':v<0?'ipo-my-down':'ipo-my-flat';
 const summary='<div class="ipo-my-summary"><div class="ipo-my-kpis"><div><small>보유 종목수</small><strong>'+active.length+'개</strong></div><div><small>총 평가금액</small><strong>'+(marketValue===null?'미제공':won(marketValue))+'</strong></div></div><div class="ipo-my-return"><small>평가손익</small><strong class="'+tone(pnl)+'">'+(pnl===null?'미제공':signed(pnl)+' <b>('+(percentage===null?'—':(percentage>=0?'+':'')+percentage.toFixed(2)+'%')+')</b>')+'</strong></div></div>';
 const cards=records.map(x=>{
 const p=x.qty>0?offer(x):null,profit=p===null?null:(p-x.avg)*x.qty;
 const rate=p!==null&&x.avg>0?(p-x.avg)/x.avg*100:null;
 const type=x.item.type==='IPO'?'공모주':x.item.type==='PRE_IPO'?'상장예정주':'일반';
 return '<article class="ipo-my-stock"><div class="ipo-my-stock-top">' + companyLogos.icon(x.item.code,x.item.name,{cssClass:'ipo-company-mark ipo-my-icon'}) + '<div class="ipo-my-identity"><strong>'+esc(x.item.name)+'</strong><small>'+esc(type)+'</small></div><div class="ipo-my-gain '+tone(profit)+'"><span>'+(rate===null?'평가 미제공':(rate>=0?'+':'')+rate.toFixed(2)+'%')+'</span><span>'+(profit===null?'—':signed(profit))+'</span></div></div><div class="ipo-my-metrics"><div class="ipo-my-metric"><span>보유수량</span><strong>'+fmt(x.qty)+'주</strong></div><div class="ipo-my-metric"><span>'+(x.item.valuationPrice!==null&&x.item.valuationPrice!==undefined&&Number(x.item.valuationPrice)>0?'평가기준가':'공모가')+'</span><strong>'+(p===null?'미제공':won(p))+'</strong></div><div class="ipo-my-metric"><span>매입단가</span><strong>'+won(x.avg)+'</strong></div><div class="ipo-my-metric"><span>평가금액</span><strong>'+(p===null?'미제공':won(x.qty*p))+'</strong></div></div>'+(x.reserved?'<div class="ipo-my-pending">상장예정 예약수량 '+fmt(x.reserved)+'주</div>':'')+'</article>'
 }).join('');
 const movements=(db.securities?.events||[]).filter(x=>x.memberId===user.id&&['GRANT','CONFIRM','BUY','SELL','RECALL','TRANSFER_OUT'].includes(x.action)).slice().reverse().slice(0,30);
 const movementHtml=movements.map(x=>{
 const inbound=['GRANT','CONFIRM','BUY'].includes(x.action),item=securities.find(db,x.itemId);
 // Entry totals use that event's actual unit price. The blended holdings
 // average must never be retroactively applied to an individual grant.
 const recordedPrice=x.price===null||x.price===undefined?null:Number(x.price);
 const historicalAverage=x.before?.avg===null||x.before?.avg===undefined?null:Number(x.before.avg);
 const unitPrice=['GRANT','CONFIRM','BUY','SELL'].includes(x.action)
   ?recordedPrice
   :Number.isFinite(historicalAverage)&&historicalAverage>=0?historicalAverage:recordedPrice;
 const quantity=Number(x.qty);
 const total=Number.isFinite(unitPrice)&&unitPrice>=0&&Number.isFinite(quantity)&&quantity>=0?quantity*unitPrice:null;
 return '<article class="ipo-my-event"><div class="ipo-my-event-head"><span class="ipo-my-pill '+(inbound?'':'out')+'">'+(inbound?'입고':'출고')+'</span>' + companyLogos.icon(x.code,item?.name||x.code,{cssClass:'ipo-company-mark ipo-my-icon-small'}) + '<div class="ipo-my-event-name"><strong>'+esc(item?.name||x.code)+'</strong><small>'+dt(x.at)+'</small></div><div class="ipo-my-event-right"><strong>'+fmt(x.qty)+'주</strong></div></div><div class="ipo-my-event-bottom"><span>'+(inbound?'입고금액 (해당 지급단가 기준)':'출고금액 (처리단가 기준)')+'</span><strong>'+(total===null?'미제공':won(total))+'</strong></div></article>';
 }).join('');
 const applications=requests(db).filter(x=>x.userId===user.id).slice(0,25).map(x=>'<div class="ipo-my-request"><div><strong>'+esc(x.name)+' · '+fmt(x.qty)+'주</strong><small>'+dt(x.createdAt)+' · '+esc(x.broker)+' (····'+esc(x.accountLast4)+')</small></div><span class="ipo-my-state">'+esc(labels[x.status]||x.status)+'</span></div>').join('');
 const content='<h1 class="ipo-my-title">'+esc(user.name)+'님의 보유 종목</h1>'+summary+
 '<div class="ipo-my-list">'+(cards||'<div class="ipo-my-empty">현재 지급되거나 예약된 종목이 없습니다.</div>')+'</div>'+
 '<div class="ipo-my-cta"><a href="/account/transfer" onclick="alert(&quot;공모주는 상장당일 오전 8시 이후 본인 증권계좌로 이전 가능합니다&quot;)">⇄ &nbsp; 출고 신청</a></div>'+
 '<hr class="ipo-my-divider"><h2 class="ipo-my-section-title">입고/출고 내역</h2>'+(movementHtml||'<p class="ipo-my-none">입고/출고 내역이 없습니다.</p>')+
 '<hr class="ipo-my-divider"><h2 class="ipo-my-section-title">◷ 출고 신청 목록</h2>'+(applications||'<p class="ipo-my-none">출고 신청 내역이 없습니다.</p>')+
 '<p class="ipo-my-foot">표시된 보유내역은 실제 증권사 계좌 잔고와 다를 수 있습니다.</p><nav class="ipo-my-links"><a href="/account/settings">회원정보</a><a href="/service/ipo">IPO 캘린더</a></nav>';
 return header(content);
}
function transferForm(db,user,csrf,error){
 const eligible=securities.holdings(db,user.id).filter(x=>x.qty-pending(db,user.id,x.item.id)>0);
 const opts=eligible.map(x=>'<option value="'+esc(x.item.id)+'">'+esc(x.item.name)+' · 신청가능 '+fmt(x.qty-pending(db,user.id,x.item.id))+'주</option>').join('');
 return header('<h1 class="ipo-my-title">내 계좌로 옮기기</h1>'+(error?'<div class="ipo-my-error">'+esc(error)+'</div>':'')+
 '<form method="post" action="/account/transfer" class="ipo-my-form"><input type="hidden" name="_csrf" value="'+esc(csrf)+'">'+
 '<label class="ipo-my-field"><span>신청 종목</span><select name="itemId" required>'+opts+'</select></label>'+
 '<label class="ipo-my-field"><span>신청 수량</span><input name="qty" type="number" min="0.000001" step="any" required></label>'+
 '<label class="ipo-my-field"><span>등록 증권사</span><input value="'+esc(user.broker)+'" readonly></label>'+
 '<label class="ipo-my-field"><span>등록 계좌</span><input value="····'+esc(String(user.account||'').slice(-4))+'" readonly></label>'+
 '<p class="ipo-my-info">공모주는 상장당일 오전 8시 이후 본인 증권계좌로 이전 가능합니다. 신청 접수만으로 이전이 완료되지는 않습니다.</p>'+
 '<button '+(eligible.length?'':'disabled')+'>출고 검토 신청</button></form><div class="ipo-my-cta"><a href="/account">‹ 마이페이지 돌아가기</a></div>');
}
function adminQueue(db,csrf){
 const users=new Map(db.users.map(x=>[x.id,x]));
 const buttons=(x)=>['PENDING','REVIEWING'].includes(x.status)?'<form method="post" action="/ADMIN/transfers/'+x.id+'"><input type="hidden" name="_csrf" value="'+esc(csrf)+'"><select name="status"><option value="REVIEWING">검토중</option><option value="REJECTED">반려</option><option value="COMPLETED">외부처리 확인</option></select><label style="font-size:11px"><input type="checkbox" name="externalConfirmed" value="yes"> 외부처리 증빙 확인</label><button type="submit" class="sec-button">저장</button></form>':'—';
 const rows=requests(db).map(x=>'<tr><td>'+dt(x.createdAt)+'</td><td>'+esc(users.get(x.userId)?.username||'—')+'</td><td>'+esc(x.name)+'</td><td>'+fmt(x.qty)+'주</td><td>'+esc(x.broker)+' (····'+esc(x.accountLast4)+')</td><td>'+esc(labels[x.status]||x.status)+'</td><td>'+buttons(x)+'</td></tr>');
 return '<div class="sec-admin"><h1>출고 신청 관리</h1><p>회원의 출고 검토 신청입니다. 외부 처리 확인 전에는 실제 주식 이전을 완료로 표시할 수 없습니다.</p><div class="sec-table"><table style="min-width:950px"><thead><tr><th>신청일</th><th>아이디</th><th>종목</th><th>수량</th><th>등록 계좌</th><th>상태</th><th>처리</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>'+(rows.length?'':'<p class="sec-empty">접수된 신청이 없습니다.</p>')+'</div></div>';
}
module.exports={view,transferForm,request,review,requests,adminQueue,css};
