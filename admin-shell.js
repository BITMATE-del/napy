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
function render(title,contents,user,token,csrf){
const nav=user?'<a href="/ADMIN">회원관리</a><a href="/ADMIN/password">비밀번호 변경</a><a href="/">홈페이지</a><form method="post" action="/logout"><input type="hidden" name="_csrf" value="'+csrf+'"><button type="submit">로그아웃</button></form>':'<a href="/">홈페이지로 이동</a>';
const body=String(contents).replaceAll('href="/admin','href="/ADMIN').replaceAll('action="/admin','action="/ADMIN');
return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+escape(title)+' | 관리자</title>'+css+'</head><body><div class="admin-root"><header class="admin-head"><a href="/ADMIN">관리자 페이지</a><nav>'+nav+'</nav></header><main class="admin-main '+(user?'':'login')+'">'+body+'</main></div></body></html>'
}
module.exports={render};
