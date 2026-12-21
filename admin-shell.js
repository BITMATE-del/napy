const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=`<style>
*{box-sizing:border-box}body{margin:0;background:#f6f8fa;color:#192229;font-family:"Pretendard","Pretendard Variable","Apple SD Gothic Neo","Malgun Gothic",sans-serif}
.admin-root{min-height:100vh}
.admin-head{height:70px;padding:0 max(25px,calc((100vw - 1320px)/2));border-bottom:1px solid #e8ebee;background:#fff;display:flex;align-items:center;justify-content:space-between;gap:18px}
.admin-head>a{font-size:19px;font-weight:800;letter-spacing:-.5px;text-decoration:none;color:#1c282d}
.admin-head nav{display:flex;align-items:center;gap:22px}.admin-head nav a{font-size:13px;text-decoration:none;color:#66737b}.admin-head nav a:hover{color:#078b6e}
.admin-head form{margin:0}.admin-head form button{border:0;background:none;color:#66737b;font-size:13px;cursor:pointer}
.admin-main{max-width:1320px;padding:42px 25px 100px;margin:0 auto}
.admin-main.login{display:grid;place-items:center;min-height:calc(100vh - 70px);padding:24px}
.admin-login{width:min(420px,100%);background:white;padding:40px;border:1px solid #e4e9ed;border-radius:13px;box-shadow:0 15px 50px #142d360a}
.admin-login>span{display:grid;place-items:center;width:42px;height:42px;border-radius:12px;background:#ebf7f2;color:#12876c;margin-bottom:24px}
.admin-login h1{font-size:25px;letter-spacing:-.7px;margin:0 0 10px}
.admin-login>p{color:#909ca4;font-size:13px;margin:0 0 27px}
.auth-field{display:flex;flex-direction:column;gap:8px;margin:0 0 17px}.auth-field span{font-size:13px;font-weight:650}
.auth-field input,.auth-field select{background:#fff;border:1px solid #dce3e8;border-radius:6px;padding:0 13px;width:100%;height:47px;font-size:14px}
.auth-field input:focus,.auth-field select:focus{outline:2px solid #c7eadf}
.auth-primary{width:100%;height:47px;background:#202c32;color:white;border:0;border-radius:6px;font-size:14px;font-weight:700;cursor:pointer}
.auth-primary:hover{background:#0d8e70}
.admin-login>.back{display:block;margin-top:24px;text-align:center;color:#87939b;font-size:13px;text-decoration:none}
.auth-error{background:#fff2f2;color:#bd3939;border:1px solid #edc9c9;border-radius:6px;padding:12px;font-size:13px;margin-bottom:18px}
.auth-admin{max-width:none!important;margin:0!important;padding:0!important}
.auth-admin h1{font-size:27px;margin:0 0 8px}.auth-admin>p{font-size:13px;color:#87949d}
.auth-admin-top{display:flex;justify-content:space-between;align-items:center;gap:15px}
.auth-admin a{color:#088e6d;text-decoration:none}
.auth-admin-top a{font-size:13px}
.auth-admin-search{display:flex;gap:9px;margin:25px 0}
.auth-admin-search input{border:1px solid #dce3e8;border-radius:5px;padding:12px;width:min(350px,100%)}
.auth-admin-search button{background:#242f36;color:#fff;border:0;padding:0 18px;border-radius:5px}
.auth-table-wrap{overflow:auto;background:#fff;border:1px solid #e5e9ed;border-radius:8px}
.auth-table-wrap table{border-collapse:collapse;min-width:750px;width:100%}
.auth-table-wrap th{background:#f9fafb;text-align:left;font-size:12px;color:#83909a;padding:16px}
.auth-table-wrap td{border-top:1px solid #edf1f3;padding:17px 16px;font-size:13px}
.auth-admin h2{font-size:18px;margin-top:36px}.auth-log{color:#87929b;border-bottom:1px solid #e7ecee;font-size:12px;padding:11px 0}
.auth-detail{max-width:710px!important;background:white;border:1px solid #e5e9ed;border-radius:11px;padding:30px!important;margin:auto!important}
.auth-detail h1{margin:25px 0 8px}.auth-detail>p{font-size:13px;color:#82909a}
.auth-detail form{margin-top:25px}.auth-actions{display:flex;gap:10px;margin-top:22px}.auth-actions form{margin:0}
.auth-actions button{border:1px solid #dce2e7;border-radius:6px;padding:11px 15px;background:#fff;cursor:pointer}
.auth-temp{border:1px solid #bfe2d1;background:#f3faf6;padding:16px;border-radius:7px}
.auth-temp code{display:block;font-size:17px;word-break:break-all;margin-top:12px}
.auth-card{width:min(470px,100%);margin:0 auto;background:#fff;border:1px solid #e5e9ed;border-radius:11px;padding:35px}
.auth-card h1{font-size:25px;margin:0 0 10px}
.auth-subtitle{font-size:13px;color:#8c979f;margin:0 0 27px}
.auth-hint{font-size:12px;color:#9da5ac}.auth-footer{text-align:center;font-size:13px;color:#8c979f;margin:23px 0 0}
@media(max-width:700px){.admin-head{height:64px;padding:0 17px}.admin-head>a{font-size:16px}.admin-head nav{gap:12px}.admin-head nav a,.admin-head form button{font-size:11px}.admin-main{padding:26px 16px 75px}.admin-login{padding:29px 22px}.auth-detail{padding:22px!important}}
</style>`;
const refinement="<style id=\"napy-admin-refinement\">\n:root{--admin-text:#1c2730;--admin-muted:#7d8b96;--admin-line:#e7ebef;--admin-green:#168e70}\nbody{background:#f7f9fa!important;color:var(--admin-text)!important}\n.admin-head{height:66px!important;border-bottom:1px solid var(--admin-line)!important;box-shadow:none!important;padding:0 max(24px,calc((100vw - 1300px)/2))!important}\n.admin-head>a{font-size:17px!important;font-weight:760!important;letter-spacing:-.5px!important}\n.admin-head nav{gap:20px!important}.admin-head nav a{font-size:12px!important}\n.admin-main{max-width:1320px!important;padding:34px 25px 95px!important}\n.admin-main.login{min-height:calc(100vh - 66px)}\n.admin-workspace{display:grid;grid-template-columns:204px minmax(0,1fr);gap:27px;align-items:start}\n.admin-side{background:#fff;border:1px solid #e7eaed;border-radius:9px;padding:20px 10px 14px;position:sticky;top:87px}\n.admin-side-label{font-size:11px;letter-spacing:.9px;text-transform:uppercase;color:#a5aeb5;margin:0 12px 15px;font-weight:700}\n.admin-side a{display:flex;align-items:center;gap:10px;margin-bottom:5px;padding:12px 13px;text-decoration:none;color:#56636c;font-size:13px;font-weight:650;border-radius:6px}\n.admin-side a:hover{background:#f5f8f7;color:#118365}.admin-side a.selected{background:#eaf6f1;color:#087b5c}\n.admin-side a .side-number{display:grid;place-items:center;width:19px;height:19px;border-radius:5px;background:#f0f2f4;color:#7d8b92;font-size:10px}\n.admin-side a.selected .side-number{background:#d2eddf;color:#138264}\n.admin-pane{min-width:0;background:#fff;border:1px solid var(--admin-line);border-radius:10px;padding:28px 29px 35px;min-height:410px}\n.admin-pane .sec-menu,.admin-pane .auth-admin>nav.sec-menu{display:none!important}\n.admin-pane h1,.admin-pane .sec-admin h1,.admin-pane .auth-admin h1{font-size:22px!important;font-weight:760!important;letter-spacing:-.7px!important;margin:0 0 10px!important}\n.admin-pane .sec-head{margin:0 0 20px}.admin-pane .auth-admin-top{margin-bottom:6px}\n.admin-pane .auth-admin-top>a{font-size:12px!important}\n.admin-pane .sec-admin>p,.admin-pane .auth-admin>p{font-size:12px!important;line-height:1.6!important;color:var(--admin-muted)!important}\n.admin-pane .sec-notice{border:0!important;border-radius:6px!important;background:#f7f9f9!important;margin:19px 0!important;padding:10px 13px!important;font-size:11px!important;color:#8a959a!important}\n.admin-pane .sec-table,.admin-pane .auth-table-wrap{border:1px solid #e6ebef!important;box-shadow:none!important}\n.admin-pane .sec-table th,.admin-pane .auth-table-wrap th{background:#f8fafb!important;color:#82909b!important;font-size:12px!important}\n.admin-pane .sec-table td,.admin-pane .auth-table-wrap td{font-size:12px!important}\n.admin-pane .sec-button,.admin-pane .auth-primary{background:#25343a!important;font-size:13px!important}\n.admin-pane .sec-action-form{box-shadow:none!important;border:1px solid #e5eaee!important;background:#fcfdfd!important;padding:24px!important;margin:29px 0!important}\n.admin-pane .sec-section-title{margin-bottom:18px}.admin-pane .sec-section-title h2{font-size:17px!important;margin:0 0 5px!important}\n.admin-pane .sec-section-title p{font-size:12px;color:#8b979d;margin:0}\n.admin-pane .sec-fields{gap:14px 18px!important}\n.admin-pane .sec-field{font-size:12px!important;color:#4b5963!important}\n.admin-pane .sec-field input,.admin-pane .sec-field select,.admin-pane .sec-field textarea{border-radius:5px!important;background:#fff!important}\n.admin-pane .auth-detail{max-width:none!important;padding:0!important;border:0!important}\n.admin-pane .auth-audit,.admin-pane .auth-admin h2{border-top:1px solid var(--admin-line);padding-top:22px}\n.admin-pane .sec-error{margin:15px 0}\n@media(max-width:940px){.admin-workspace{grid-template-columns:170px minmax(0,1fr);gap:15px}.admin-pane{padding:22px 18px}.admin-side{padding:17px 7px}.admin-side a{padding:11px 8px;font-size:12px}}\n@media(max-width:700px){.admin-head{padding:0 16px!important}.admin-main{padding:18px 12px 65px!important}.admin-workspace{display:block}.admin-side{position:static;display:flex;overflow-x:auto;gap:5px;margin-bottom:14px;padding:9px}.admin-side-label{display:none}.admin-side a{margin:0;white-space:nowrap;padding:10px;font-size:12px}.admin-side a .side-number{display:none}.admin-pane{padding:21px 15px}.admin-pane .sec-action-form{padding:18px!important}.admin-pane .sec-fields{grid-template-columns:1fr!important}.admin-pane .sec-head{align-items:flex-start}}\n</style>";
function render(title,contents,user,token,csrf){
const nav=user?'<a href="/ADMIN">회원관리</a><a href="/ADMIN/reference-import">종목 일괄등록</a><a href="/ADMIN/password">비밀번호 변경</a><a href="/">홈페이지</a><form method="post" action="/logout"><input type="hidden" name="_csrf" value="'+csrf+'"><button type="submit">로그아웃</button></form>':'<a href="/">홈페이지로 이동</a>';
const body=String(contents).replaceAll('href="/admin','href="/ADMIN').replaceAll('action="/admin','action="/ADMIN');
const sideItems=[
 ['/ADMIN','회원관리','01',title==='회원관리'||title==='회원 상세'],
 ['/ADMIN/securities','종목관리','02',['종목관리','새 종목 등록','종목 수정','종목 정보 수정'].includes(title)],
 ['/ADMIN/allocations','지급·보유관리','03',['회원별 지급관리','회원별 종목관리','종목 지급관리'].includes(title)],
 ['/ADMIN/transfers','출고 신청관리','04',title==='출고 신청관리'],
 ['/ADMIN/reference-import','종목 일괄등록','05',title==='외부 종목 일괄등록'],
 ['/ADMIN/ipo','IPO 정보 수집','06',title==='IPO 정보 수집'],
 ['/ADMIN/company-logos','기업 로고관리','07',title==='기업 로고 관리'],
 ['/ADMIN/footer-settings','푸터 설정','08',title==='푸터 편집'],
 ['/ADMIN/stocks-history','종목 변경이력','09',title==='종목 변경이력'],
 ['/ADMIN/stock-enrichment','수집 현황','10',title==='종목 정보 수집'],
 ['/ADMIN/content/terms','푸터 문서관리','11',title==='푸터 문서 관리']
];
const sidebar=user?'<aside class="admin-side"><p class="admin-side-label">MANAGEMENT</p>'+sideItems.map(([href,text,number,active])=>'<a href="'+href+'" class="'+(active?'selected':'')+'"><span class="side-number">'+number+'</span> '+text+'</a>').join('')+'</aside>':'';
return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+escape(title)+' | 관리자</title>'+css+refinement+'</head><body><div class="admin-root"><header class="admin-head"><a href="/ADMIN">관리자 페이지</a><nav>'+nav+'</nav></header><main class="admin-main '+(user?'':'login')+'">'+(user?'<div class="admin-workspace">'+sidebar+'<section class="admin-pane">'+body+'</section></div>':body)+'</main></div></body></html>'
}
module.exports={render};
