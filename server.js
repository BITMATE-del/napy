const referenceCatalog=require('./reference-catalog');
const stockEngine=require('./stock-catalog-engine').getCatalog();
const securities=require('./securities');
const auth=require('./auth');
const ipoDetail=require('./ipo-detail');
const notices=require('./notices');
const introduction=require('./introduction');
const sections=require('./sections');
const richStockDetail=require('./stock-rich-detail');
const stockMarketPage=require('./stock-market-page');
const stockMarketSource=require('./stock-market-source');
const stockFinanceSource=require('./stock-finance-source');
const stockEnrichment=require('./stock-enrichment-engine').getEngine({catalog:stockEngine,finance:stockFinanceSource,market:stockMarketSource});
const ipoLive=require('./ipo-live');
const ipoEngine=require('./ipo-engine');
const ipoPresentation=require('./ipo-presentation');
const companyLogos=require('./stock-company-logos');
const footerSettings=require('./footer-settings');
const policyContent=require('./policy-content');
const http=require('node:http');const fs=require('node:fs');const path=require('node:path');
const home=fs.readFileSync(path.join(__dirname,'public','index.html'),'utf8');
const headerAccountSlot="<style id=\"auth-header-right-slot\">\n.header-main{display:flex!important;align-items:center!important}\n.header-main>.nav{margin-right:12px!important;gap:clamp(11px,1.8vw,28px)!important}\n.header-main>.auth-nav-placeholder{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:8px!important;white-space:nowrap!important;flex:0 0 auto!important;margin-left:0!important;padding-left:15px!important;border-left:1px solid #e6e9eb!important;min-height:18px!important}\n.header-main>.auth-nav-placeholder a,.header-main>.auth-nav-placeholder button{font-size:13px!important;font-weight:690!important;color:#20262b!important;text-decoration:none!important;padding:2px 0!important;line-height:24px!important;background:transparent!important;border:0!important}\n.header-main>.auth-nav-placeholder a:hover,.header-main>.auth-nav-placeholder button:hover{color:#109774!important}\n.header-main>.auth-nav-placeholder form{display:inline-flex!important;margin:0!important}\n.header-main>.auth-nav-placeholder .auth-nav-divider{font-size:12px;color:#c7cdd0;margin:0 2px}\n@media(max-width:1100px){.header-main>.nav{gap:9px!important;margin-right:9px!important}.header-main>.auth-nav-placeholder{gap:5px!important;padding-left:9px!important}.header-main>.auth-nav-placeholder a,.header-main>.auth-nav-placeholder button{font-size:12px!important}}\n@media(max-width:780px){.header-main>.nav{display:none!important}.header-main>.auth-nav-placeholder{border-left:0!important;padding-left:0!important;margin-left:9px!important;gap:4px!important}.header-main>.auth-nav-placeholder a,.header-main>.auth-nav-placeholder button{font-size:11px!important;line-height:20px!important}}\n</style>";
const homeReferenceFold="<style id=\"home-reference-final-fold\">\n/* Screenshot geometry: 1440px canvas, 65px header, 712px rank / 376px IPO. */\nhtml,body{background:#fff!important}\n.header{height:66px!important;border-top:0!important;border-bottom:1px solid #eceff1!important}\n.header-main{height:65px!important;margin:0 2.2%!important;gap:0!important}\n.header-main .brand-blank{flex:0 0 126px!important;min-width:126px!important;width:126px!important}\n.header-main .search-wrap{margin-left:20px!important;flex:0 0 264px!important;width:264px!important}\n.header-main .nav{height:65px!important}\n.page{max-width:1184px!important;width:calc(100% - 48px)!important;margin:0 auto!important;padding:84px 0 0!important}\n.firstfold{display:grid!important;width:1200px!important;grid-template-columns:712px 384px!important;gap:104px!important;align-items:start!important}\n.firstfold .sectop{height:30px!important;margin-bottom:16px!important;align-items:center!important}\n.firstfold .sectop h2{font-size:22px!important;color:#151c20!important;font-weight:790!important;letter-spacing:-.65px!important}\n.firstfold .sectop time{font-size:12px!important;color:#a0a4a7!important;font-weight:450!important}\n.firstfold .more{font-size:14px!important;color:#a1a5a9!important;font-weight:650!important}\n.rank-switch{display:flex!important;align-items:center!important;gap:8px!important;margin-bottom:23px!important;white-space:nowrap!important;overflow-x:auto;scrollbar-width:none}\n.rank-switch::-webkit-scrollbar{display:none}\n.rank-switch .chip{flex-shrink:0!important;background:#f4f5f6!important;color:#747b81!important;border-radius:18px!important;font-size:12px!important;font-weight:550!important;letter-spacing:-.35px!important;padding:7px 14px!important;min-height:32px!important}\n.rank-switch .chip.active{background:#2e343b!important;color:#fff!important}\n.ranking table{border-top:1px solid #363b40!important;border-bottom:1px solid #363b40!important;width:100%!important;border-collapse:collapse!important;table-layout:fixed!important}\n.ranking table th{height:50px!important;border-bottom:1px solid #e4e6e7!important;color:#252b30!important;font-size:11px!important;font-weight:700!important;vertical-align:middle!important;text-align:right!important;padding:0 13px!important}\n.ranking table th:first-child{width:49%!important;text-align:left!important;padding-left:57px!important}\n.ranking table th:nth-child(2){width:17%!important}.ranking table th:nth-child(3){width:14%!important}.ranking table th:nth-child(4){width:12%!important}.ranking table th:nth-child(5){width:8%!important}\n.ranking table td{height:46.4px!important;border:0!important;padding:0 13px!important;text-align:right!important;vertical-align:middle!important;font-size:14px!important;color:#93999d!important;font-weight:450!important}\n.ranking table td:first-child{text-align:left!important;color:#11191e!important;padding-left:11px!important}\n.ranking table td:nth-child(2){color:#151c20!important;font-weight:760!important;font-size:14px!important;white-space:nowrap!important}\n.ranking table td:nth-child(3){font-weight:690!important;font-size:13px!important;white-space:nowrap!important}\n.ranking table td:nth-child(3).up{color:#ed464c!important}\n.ranking table td:nth-child(3).down{color:#1685d5!important}\n.ranking table td:last-child{color:#969ca2!important;font-size:13px!important}\n.ranking .stockname{gap:9px!important;display:flex!important;align-items:center!important;font-size:14px!important;font-weight:720!important;white-space:nowrap!important;overflow:hidden}\n.ranking .stockname>span:last-child{overflow:hidden;text-overflow:ellipsis}\n.ranking .ranknum{flex:0 0 26px!important;width:26px!important;font-size:14px!important;font-weight:450!important;text-align:center;color:#151d22!important}\n.ranking .coin{width:22px!important;height:22px!important;flex:0 0 22px!important;background:#fff!important;overflow:hidden;border-radius:50%;border:1px solid #edf0f1!important}\n.ranking .coin img{width:100%;height:100%;object-fit:contain}\n.ranking .notice{margin:12px 0 0!important;font-size:11px!important;color:#a8adb2!important}\n.ipo-sidebar{width:100%!important;min-height:699px!important;padding:19px 24px 21px!important;margin:0!important;background:#f8fafb!important;border-radius:17px!important}\n.ipo-head{margin-bottom:0!important;align-items:center!important}\n.ipo-head h2{font-size:19px!important;font-weight:780!important;color:#1b2228!important;letter-spacing:-.65px!important}\n.ipo-head a{color:#979fa4!important;font-weight:690!important;font-size:13px!important}\n.ipo-switch{margin-bottom:22px!important;grid-template-columns:1fr 1fr!important}\n.ipo-switch button{font-size:14px!important;padding:10px 0 12px!important;color:#858d93!important;font-weight:490!important}\n.ipo-switch button.active{color:#11191e!important;font-weight:750!important;border-bottom:2px solid #1f252b!important}\n.ipo-transition-viewport{height:485px!important;overflow-y:auto!important;scrollbar-width:none!important}\n.ipo-transition-panel{min-height:485px!important}\n.ipo-entry{margin:0 0 32px!important}\n.ipo-date{margin:0 0 12px!important;color:#182228!important;font-size:14px!important;font-weight:750!important}\n.ipo-date span{font-size:12px!important;color:#718096!important;font-weight:450!important}\n.ipo-entry-card{height:100px!important;min-height:100px!important;background:#fff!important;border:1px solid #dde2e5!important;border-radius:9px!important;padding:13px 16px!important;gap:12px!important}\n.ipo-symbol{width:41px!important;height:41px!important;flex:0 0 41px!important;border-radius:50%!important;font-size:20px!important;background:#e7e9eb!important;overflow:hidden}\n.ipo-symbol img{width:100%;height:100%;object-fit:contain}\n.ipo-card-info{min-width:0!important;flex:1!important}\n.ipo-card-info strong{font-size:13px!important;font-weight:740!important;line-height:1.4!important;color:#121a20!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}\n.ipo-card-info small{font-size:12px!important;color:#3f4c5b!important;line-height:1.5!important}\n.ipo-arrow{font-size:24px!important;color:#d5dade!important}\n.ipo-more{border:1px solid #dce1e5!important;background:#f9fafb!important;border-radius:7px!important;font-size:14px!important;color:#929ca4!important;padding:13px!important}\n@media(max-width:1250px){.page{width:calc(100% - 48px)!important}.firstfold{width:100%!important;grid-template-columns:minmax(0,1.86fr) minmax(290px,1fr)!important;gap:clamp(24px,5vw,90px)!important}}\n@media(max-width:950px){.header-main .brand-blank{flex:0 0 45px!important;min-width:45px!important;width:45px!important}.header-main .search-wrap{margin-left:12px!important;flex:1 1 auto!important;width:auto!important}.header-main .nav{display:none!important}}\n@media(max-width:780px){.firstfold{width:100%!important}.header{height:65px!important}.header-main{height:64px!important;margin:0 17px!important}.page{width:auto!important;margin:0!important;padding:25px 17px 0!important}.firstfold{display:flex!important;flex-direction:column!important;gap:22px!important}.firstfold>.ranking,.firstfold>.ipo-sidebar{width:100%!important}.rank-switch{margin-bottom:16px!important}.rank-switch .chip{font-size:11px!important;padding:7px 11px!important}.ranking table th:first-child{width:39%!important;padding-left:12px!important}.ranking table th:nth-child(2){width:23%!important}.ranking table th:nth-child(3){width:17%!important}.ranking table th:nth-child(4){width:12%!important}.ranking table th:nth-child(5){width:9%!important}.ranking table th{font-size:10px!important;padding:0 4px!important}.ranking table td{height:44px!important;font-size:11px!important;padding:0 4px!important}.ranking table td:nth-child(2){font-size:11px!important}.ranking table td:nth-child(3){font-size:11px!important}.ranking .ranknum{flex-basis:14px!important;width:14px!important;font-size:12px!important}.ranking .coin{width:18px!important;height:18px!important;flex-basis:18px!important}.ranking .stockname{gap:5px!important;font-size:11px!important}.ipo-sidebar{padding:22px 18px!important;min-height:unset!important}}\n\n.ranking table th:nth-child(2){text-align:left!important;padding-left:22px!important}\n.ranking table th:nth-child(3){text-align:left!important;padding-left:19px!important}\n.ranking table th:nth-child(4){text-align:left!important;padding-left:24px!important}\n.ranking table th:nth-child(5){text-align:left!important;padding-left:10px!important}\n.ranking table td:nth-child(2){padding-right:25px!important}\n.ranking table td:nth-child(3){padding-right:32px!important}\n.ranking table td:nth-child(4){padding-right:24px!important}\n.ranking table td:nth-child(5){padding-right:19px!important}\n@media(max-width:780px){.ranking table th:nth-child(n+2){padding-left:3px!important}.ranking table td:nth-child(n+2){padding-right:3px!important}.ipo-transition-viewport{height:485px!important}}\n</style>";
const referenceBrandComparison="<style id=\"brand-and-gnb-reference-comparison\">\n/* Original Npay public site header reference measurements at 1440x800:\n   header 80px; wordmark x=24 y=28.5 w=120 h=22;\n   search x=176 w=264; IPO menu x=617; app icon x=1360 w=34.\n   Logo is temporarily used for visual comparison, not an affiliation claim. */\n.header{height:80px!important;border-top:0!important;border-bottom:1px solid #eceef0!important;background:#fff!important}\n.header-main{height:79px!important;margin:0 24px!important;padding:0!important;max-width:none!important;display:flex!important;align-items:center!important;gap:0!important}\n.header-main .brand-blank{display:flex!important;align-items:center!important;justify-content:flex-start!important;flex:0 0 120px!important;min-width:120px!important;width:120px!important;height:22px!important;overflow:visible!important}\n.header-main .reference-logo-wordmark{display:block!important;width:120px!important;height:22px!important;max-width:none!important;object-fit:contain!important;flex-shrink:0!important}\n.header-main .search-wrap{margin:0 0 0 32px!important;width:264px!important;min-width:264px!important;max-width:264px!important;flex:0 0 264px!important}\n.header-main .search-wrap input{height:40px!important;font-size:14px!important;border-radius:5px!important;background:#f7f8f9!important;border:1px solid #f1f2f3!important;padding-left:43px!important}\n.header-main .search-icon{font-size:18px!important;left:17px!important;top:8px!important}\n.header-main>.nav{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:32px!important;margin:0 auto 0 240px!important;padding:0!important;flex:1 1 auto!important;min-width:0!important;height:79px!important;white-space:nowrap!important}\n.header-main>.nav a{font-size:14px!important;letter-spacing:-.4px!important;font-weight:650!important;color:#11181e!important;white-space:nowrap!important}\n.header-main>.auth-nav-placeholder{border-left:1px solid #e6e7e8!important;padding-left:13px!important;display:flex!important;align-items:center!important;flex:0 0 auto!important;gap:9px!important;margin:0!important;min-height:18px!important}\n.header-main>.auth-nav-placeholder a,.header-main>.auth-nav-placeholder button{font-size:12px!important;font-weight:650!important;color:#151c22!important;line-height:22px!important}\n.header-main .reference-app-logo{display:block!important;flex:0 0 34px!important;margin:0 22px 0 15px!important;width:34px!important;height:34px!important;border-radius:6px!important;object-fit:contain!important}\n@media(max-width:1400px){.header-main>.nav{margin-left:clamp(28px,8vw,135px)!important;gap:clamp(12px,2.2vw,27px)!important}.header-main>.nav a{font-size:13px!important}.header-main .reference-app-logo{margin-left:10px!important;margin-right:0!important}}\n@media(max-width:1200px){.header-main{margin:0 19px!important}.header-main .search-wrap{margin-left:18px!important;width:210px!important;min-width:210px!important;flex-basis:210px!important}.header-main>.nav{margin-left:28px!important;gap:12px!important}.header-main>.nav a{font-size:12px!important}.header-main>.auth-nav-placeholder{gap:5px!important;padding-left:9px!important}.header-main>.auth-nav-placeholder a,.header-main>.auth-nav-placeholder button{font-size:11px!important}.header-main .reference-app-logo{display:none!important}}\n@media(max-width:1030px){.header-main>.nav{display:none!important}.header-main .search-wrap{flex:1 1 auto!important;max-width:none!important;width:auto!important;min-width:0!important}.header-main>.auth-nav-placeholder{border-left:0!important;padding-left:0!important;margin-left:18px!important}.header-main .brand-blank{flex:0 0 120px!important;min-width:120px!important}}\n@media(max-width:780px){.header{height:65px!important}.header-main{height:64px!important;margin:0 14px!important}.header-main .brand-blank{flex-basis:104px!important;min-width:104px!important;width:104px!important}.header-main .reference-logo-wordmark{width:104px!important;height:20px!important}.header-main .search-wrap{margin-left:9px!important}.header-main>.auth-nav-placeholder{margin-left:9px!important;gap:4px!important}.header-main>.auth-nav-placeholder a,.header-main>.auth-nav-placeholder button{font-size:11px!important}}\n@media(max-width:500px){.header-main .brand-blank{flex:0 0 74px!important;min-width:74px!important;width:74px!important;overflow:hidden!important}.header-main .reference-logo-wordmark{width:104px!important;max-width:none!important}.header-main .search-wrap{margin-left:5px!important}.header-main>.auth-nav-placeholder{margin-left:5px!important}}\n</style>";
const layoutGeometryFix=`<style id="layout-geometry-fix-20261218">
/* Consolidated geometry layer. Keep this last: prior comparison styles conflict. */
html,body{width:100%;max-width:100%;overflow-x:clip}
.header{height:80px!important;border-top:0!important;border-bottom:1px solid #eceef0!important}
.header .header-main{height:79px!important;width:min(1400px,calc(100% - 48px))!important;max-width:1400px!important;margin:0 auto!important;padding:0!important;gap:0!important;display:flex!important;align-items:center!important}
.header-main .brand-blank{height:24px!important;width:120px!important;min-width:120px!important;flex:0 0 120px!important;overflow:visible!important}
.header-main .reference-logo-wordmark{height:22px!important;width:120px!important;object-fit:contain!important}
.header-main .search-wrap{width:264px!important;min-width:264px!important;max-width:264px!important;flex:0 0 264px!important;margin:0 0 0 32px!important}
.header-main .search-wrap input{height:40px!important;width:100%!important;padding:0 14px 0 43px!important;border-radius:5px!important;font-size:14px!important}
.header-main>.nav{height:79px!important;display:flex!important;align-items:center!important;justify-content:flex-end!important;flex:1 1 auto!important;min-width:0!important;margin:0 20px 0 28px!important;gap:clamp(14px,1.5vw,30px)!important}
.header-main>.nav a{font-size:14px!important;font-weight:650!important;letter-spacing:-.4px!important}
.header-main>.auth-nav-placeholder{display:flex!important;align-items:center!important;min-height:20px!important;gap:8px!important;flex-shrink:0!important;padding-left:14px!important;border-left:1px solid #e6e9eb!important;margin:0!important}
.header-main .reference-app-logo{width:34px!important;height:34px!important;flex:0 0 34px!important;margin:0 0 0 16px!important}
main.page.shell,main.page{box-sizing:border-box!important;width:min(1200px,calc(100% - 48px))!important;max-width:1200px!important;margin:0 auto!important;padding:80px 0 0!important}
main.page .firstfold{display:grid!important;grid-template-columns:minmax(0,712px) minmax(0,384px)!important;gap:104px!important;width:100%!important;max-width:100%!important;align-items:start!important}
main.page .firstfold>.ranking,main.page .firstfold>.ipo-sidebar{min-width:0!important;max-width:100%!important}
main.page .reference-news-layout{grid-template-columns:minmax(0,712px) minmax(0,384px)!important;gap:104px!important;width:100%!important;max-width:100%!important}
main.page .reference-banner{width:100%!important;max-width:100%!important}
main.page .rank-switch{max-width:100%!important}
.shell.submain:not(.page){width:min(1200px,calc(100% - 48px))!important;max-width:1200px!important;margin:0 auto!important}
@media(max-width:1350px){
.header-main>.nav{gap:clamp(10px,1.3vw,18px)!important;margin-left:22px!important;margin-right:14px!important}
.header-main>.nav a{font-size:12px!important}
main.page .firstfold,main.page .reference-news-layout{grid-template-columns:minmax(0,1.86fr) minmax(300px,1fr)!important;gap:clamp(26px,5vw,72px)!important}
}
@media(max-width:1100px){
.header .header-main{width:calc(100% - 36px)!important;max-width:1400px!important;margin:0 auto!important}
.header-main .search-wrap{margin-left:18px!important;width:220px!important;min-width:220px!important;flex-basis:220px!important}
.header-main>.nav{gap:10px!important;margin-left:14px!important;margin-right:12px!important}
.header-main>.nav a{font-size:11px!important}
.header-main .reference-app-logo{display:none!important}
}
@media(max-width:960px){
.header-main>.nav{display:none!important}
.header-main .search-wrap{flex:1 1 auto!important;width:auto!important;max-width:none!important;min-width:0!important}
.header-main>.auth-nav-placeholder{border:0!important;margin-left:16px!important;padding-left:0!important}
}
@media(max-width:780px){
.header{height:65px!important}
.header .header-main{height:64px!important;width:calc(100% - 28px)!important;margin:0 auto!important}
.header-main .brand-blank{height:22px!important;width:96px!important;min-width:96px!important;flex-basis:96px!important;overflow:visible!important}
.header-main .reference-logo-wordmark{height:19px!important;width:96px!important}
.header-main .search-wrap{margin-left:10px!important}
.header-main>.auth-nav-placeholder{margin-left:8px!important;gap:5px!important}
.header-main>.auth-nav-placeholder a,.header-main>.auth-nav-placeholder button{font-size:11px!important}
main.page.shell,main.page{width:calc(100% - 34px)!important;padding:26px 0 0!important}
main.page .firstfold,main.page .reference-news-layout{display:flex!important;flex-direction:column!important;gap:24px!important}
main.page .firstfold>.ranking,main.page .firstfold>.ipo-sidebar,main.page .reference-news-left,main.page .reference-news-right{width:100%!important}
.shell.submain:not(.page){width:calc(100% - 34px)!important}
}
@media(max-width:470px){
.header-main .brand-blank{width:82px!important;min-width:82px!important;flex-basis:82px!important}
.header-main .reference-logo-wordmark{width:82px!important}
.header-main .search-wrap{margin-left:6px!important}
.header-main .search-wrap input{font-size:12px!important;padding-left:31px!important}
.header-main .search-icon{left:9px!important}
.header-main>.auth-nav-placeholder{margin-left:5px!important;gap:3px!important}
}
</style>`;
const referenceTypographyAudit=`<style id="reference-typography-audit-20261218">
/* Shared visual system for every public screen and authenticated screen. */
:root{--ui-text:#171c21;--ui-muted:#959da5;--ui-line:#e7eaed;--ui-soft:#f7f9fa}
html,body{font-family:"Pretendard Variable","Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif!important;font-size:15px!important;line-height:1.5!important;color:var(--ui-text)!important;letter-spacing:-.035em!important;-webkit-font-smoothing:antialiased}
body :is(button,input,select,textarea,table){font-family:inherit!important;letter-spacing:inherit}
body :is(h1,h2,h3,h4){letter-spacing:-.045em}
body :is(.sub-title,.sectop h2,.reference-news .sectop h2,.reference-tips h2,.reference-hot h2,.ipo-head h2){color:#151b20!important;font-weight:750!important}
body .sectop h2{font-size:22px!important;line-height:1.35!important}
body .sectop time{font-size:12px!important;color:#a0a6ab!important;font-weight:450!important}
body .more{font-size:14px!important;font-weight:500!important;color:#9ba3aa!important}
body .rank-switch .chip{font-size:12px!important;font-weight:550!important;line-height:18px!important;letter-spacing:-.035em!important}
body .ranking table th{font-size:12px!important;font-weight:700!important;letter-spacing:-.04em!important;color:#252b30!important}
body .ranking table td{font-size:14px!important;line-height:1.45!important;letter-spacing:-.03em!important}
body .ranking table td:nth-child(2){font-size:14px!important;font-weight:730!important}
body .ranking table td:nth-child(3){font-size:14px!important;font-weight:680!important}
body .ranking .stockname{font-size:14px!important;font-weight:690!important;letter-spacing:-.035em!important}
body .ranking .ranknum{font-size:14px!important;font-weight:450!important}
body .ranking .notice{font-size:11px!important;line-height:1.5!important;font-weight:450!important}
body .ipo-head h2{font-size:20px!important}
body .ipo-head a{font-size:14px!important;font-weight:550!important}
body .ipo-switch button{font-size:14px!important;font-weight:500!important}
body .ipo-switch button.active{font-weight:730!important}
body .ipo-date{font-size:14px!important;font-weight:700!important}
body .ipo-date span{font-size:12px!important;font-weight:450!important}
body .ipo-entry-card{min-height:100px!important}
body .ipo-entry-card strong{font-size:14px!important;font-weight:700!important;line-height:1.45!important}
body .ipo-entry-card small{font-size:12px!important;line-height:1.55!important}
body .ipo-more{font-size:14px!important;font-weight:500!important}
body .reference-news .sectop h2,body .reference-tips h2,body .reference-hot h2{font-size:21px!important;font-weight:740!important}
body .reference-news-item .news-copy strong{font-size:16px!important;line-height:1.45!important;font-weight:650!important;letter-spacing:-.04em!important}
body .reference-news-item .news-copy small{font-size:12px!important;line-height:1.45!important;font-weight:450!important}
body .reference-news-item{min-height:72px!important;height:auto!important}
body .reference-tips-card a{min-height:70px!important}
body .reference-tips-card small{font-size:12px!important}
body .reference-tips-card strong{font-size:14px!important;font-weight:700!important}
body .reference-hot-card strong{font-size:15px!important;font-weight:700!important}
body .reference-hot-card small{font-size:12px!important}
body .submain :is(.sub-title,.detail-header h1){font-weight:750!important;letter-spacing:-.045em!important}
body .submain .sub-title{font-size:30px!important}
body .submain :is(.sub-desc,.sub-note){line-height:1.65!important}
body .submain .subtable th{font-size:12px!important;font-weight:700!important}
body .submain .subtable td{font-size:14px!important}
body .submain :is(.sub-card strong,.info-panel h2){font-weight:720!important}
body .service-page .service-tabs a{font-weight:740!important}
body .notices-layout,body .events-reference,body .origin-intro,body .auth-card,body .auth-admin,body .ipo-company-page{font-family:inherit!important}
body .auth-card :is(input,select,button),body .auth-admin :is(input,select,button),body .notices-layout :is(input,select,button){font-family:inherit!important}
@media(max-width:780px){
 body .sectop h2{font-size:20px!important}
 body .ranking table th{font-size:10px!important}
 body .ranking table td,body .ranking table td:nth-child(2),body .ranking table td:nth-child(3){font-size:11px!important}
 body .ranking .stockname{font-size:11px!important}
 body .ranking .ranknum{font-size:12px!important}
 body .reference-news-item .news-copy strong{font-size:14px!important}
 body .reference-news .sectop h2,body .reference-tips h2,body .reference-hot h2{font-size:20px!important}
 body .submain .sub-title{font-size:25px!important}
}
</style>`;
const originalFontPreference='<style id="typography-reference">html,body,button,input,select,textarea{font-family:"Pretendard","Pretendard Variable","Apple SD Gothic Neo","Malgun Gothic",sans-serif!important}</style>';
const webFont="<link rel=\"preconnect\" href=\"https://cdn.jsdelivr.net\" crossorigin><link rel=\"stylesheet\" href=\"https://cdn.jsdelivr.net/gh/orioncactus/pretendard@latest/dist/web/variable/pretendardvariable-dynamic-subset.css\">";
const styles=[...home.matchAll(/<style[^>]*>[\s\S]*?<\/style>/g)].map(x=>x[0]).join('');
const stocks=referenceCatalog.SEED.map(referenceCatalog.stock);
let lastStockReconcile=0;
function reconcileStockCatalog(force=false){
 if(!force&&Date.now()-lastStockReconcile<5*60*1000)return;
 let db;try{db=auth.load()}catch{db={}}
 const ipo=ipoEngine.snapshot(3000).records||[];
 const result=stockEngine.reconcile({
   public:referenceCatalog.FULL,
   theme:referenceCatalog.PUBLIC,
   seed:referenceCatalog.SEED,
   import:referenceCatalog.imported(db),
   ipo
 });
 if(result.saved)lastStockReconcile=Date.now();
 else console.error('[stock-catalog] persistence failed',result.saveError);
 return result;
}
function catalogRows(){
 reconcileStockCatalog();
 const records=stockEngine.list({limit:100,page:1});
 return records;
}
function allStocks(){try{reconcileStockCatalog();return stockEngine.all().map(referenceCatalog.stock)}catch(e){console.warn('[stock-catalog] fallback',e.message);try{return referenceCatalog.all(auth.load()).map(referenceCatalog.stock)}catch{return stocks.slice()}}}
const nav=[['/','홈'],['/stock/rank','종목 순위'],['/service/ipo','공모주 IPO 캘린더'],['/news','주요 뉴스'],['/reports','전문가 리포트'],['/themes','테마별 종목']];
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const urlCode=s=>encodeURIComponent(s);
const card=(title,description,href)=>'<a class="sub-card" href="'+href+'"><strong>'+escape(title)+'</strong><p>'+escape(description)+'</p><span>자세히 보기 ›</span></a>';
function header(current){return '<header class="header"><div class="header-main"><a href="/" class="brand-blank" aria-label="홈"><img class="reference-logo-wordmark" src="/reference-brand/npay-wordmark.svg" width="120" height="22" alt="Npay 비상장 (디자인 비교용)"></a><form class="search-wrap" action="/search" method="get"><span class="search-icon">⌕</span><input id="search" name="q" placeholder="종목명·초성·코드 검색" autocomplete="off" aria-label="종목 검색"><div id="search-results" class="search-results hidden"></div></form><nav class="nav"><a href="/service/ipo">공모주 IPO 캘린더</a><a href="/introduction">서비스소개</a><a href="/service/guide">자주하는 질문</a><a href="/events">이벤트</a><a href="/service/notice">공지사항</a></nav><div class="auth-nav-placeholder"><!--AUTH_LINKS--></div><img class="reference-app-logo" src="/reference-brand/npay-app.svg" width="34" height="34" alt="비상장 앱 아이콘 (디자인 비교용)"></div></header>'}
const footer=()=>footerSettings.publicFooter();
const extra=sections.styles+'<style>.subnav{display:flex;align-items:center;gap:30px;height:63px;border-bottom:1px solid #edeef1;overflow-x:auto;white-space:nowrap}.subnav a{font-size:14px;font-weight:650;color:#6d747e}.subnav a.on{color:#14181b;border-bottom:2px solid #222;padding-top:2px;padding-bottom:17px}.submain{padding-top:60px!important;min-height:68vh}.sub-title{font-size:30px;letter-spacing:-1px;margin:0 0 12px}.sub-desc{color:#939aa3;font-size:14px;margin:0 0 34px}.sub-card-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.sub-card{display:block;border:1px solid #e6e9ec;border-radius:10px;padding:25px;min-height:153px}.sub-card strong{font-size:18px}.sub-card p{font-size:13px;color:#7c8590;margin:12px 0}.sub-card span{color:#949ba4;font-size:12px}.sub-content{max-width:830px}.subtable{border-top:1px solid #262b32}.subtable td,.subtable th{padding:15px 12px}.subtable tr:hover{background:#f7f8fa}.subtable a{font-weight:700}.sub-tabs{display:flex;gap:10px;margin:18px 0 24px;overflow:auto}.sub-tabs a{white-space:nowrap;padding:10px 15px;border:1px solid #eceef0;border-radius:22px;font-size:13px;color:#606871}.sub-tabs a.selected{background:#272c33;color:#fff;border-color:#272c33}.info-panel{border:1px solid #e7eaed;border-radius:11px;padding:30px;margin-bottom:25px}.info-panel h2{font-size:21px;margin:0 0 15px}.info-panel p{color:#7c858e;line-height:1.8}.detail-header{display:flex;align-items:center;gap:16px;margin-bottom:30px}.detail-icon{width:60px;height:60px;border-radius:50%;display:grid;place-items:center;background:#eef2f5;font-size:18px}.detail-meta{font-size:12px;color:#939aa2}.detail-grid{display:grid;grid-template-columns:1.7fr 1fr;gap:28px}.detail-nav{display:flex;gap:30px;border-bottom:1px solid #e6e7e8;padding-bottom:16px;margin-bottom:26px}.detail-nav a{color:#646d77;font-size:13px}.fake-chart{height:270px;background:repeating-linear-gradient(to bottom,#fff 0,#fff 50px,#f0f1f2 51px);display:grid;place-items:center;color:#a4abb2}.sub-search-form{display:flex;gap:12px;margin:10px 0 32px}.sub-search-form input{padding:13px 15px;border:1px solid #e0e4e7;border-radius:6px;min-width:280px}.sub-search-form button{background:#272d35;color:white;border:0;border-radius:6px;padding:12px 20px}.sub-note{background:#f7f9fa;padding:13px 18px;font-size:12px;color:#8a929a;margin-bottom:28px;border-radius:6px}button,a{cursor:pointer}@media(max-width:780px){.subnav{height:50px;gap:18px}.subnav a{font-size:12px}.sub-main{padding-top:32px}.sub-card-grid{grid-template-columns:1fr}.submain{padding-top:32px!important}.sub-title{font-size:24px}.detail-grid{grid-template-columns:1fr}.subtable td,.subtable th{padding:12px 5px;font-size:12px}.sub-search-form input{min-width:0;flex:1}.nav{display:none}}</style>'+`<style id="reference-header-structure">
.header{height:86px!important;border-top:5px solid #f9f9f9!important;border-bottom:1px solid #eef0f1!important;background:#fff!important}
.header-main{height:80px!important;max-width:none!important;margin:0 4.3%!important;padding:0!important;display:flex!important;align-items:center!important;gap:0!important}
.brand-blank{display:block!important;flex:0 0 126px!important;min-width:126px!important;width:126px!important;height:32px!important;border:0!important;background:none!important;border-radius:0!important}
.search-wrap{position:relative!important;margin-left:25px!important;width:264px!important;flex:0 0 264px!important;max-width:264px!important}
.search-wrap input{box-sizing:border-box!important;display:block!important;width:100%!important;height:40px!important;background:#f7f8f9!important;border:1px solid #f0f1f2!important;padding:0 16px 0 43px!important;border-radius:5px!important;font-size:14px!important;outline:0!important;color:#343a40!important}
.search-wrap input:focus{border-color:#d3d8dd!important;background:#fff!important}
.search-icon{position:absolute!important;left:17px!important;right:auto!important;top:8px!important;color:#a3abb2!important;font-size:17px!important;line-height:24px!important;pointer-events:none!important}
.nav{display:flex!important;align-items:center!important;flex:1 1 auto!important;margin:0 27px 0 auto!important;gap:30px!important;justify-content:flex-end!important;height:80px!important;overflow:visible!important;min-width:0!important}
.nav a{font-size:13px!important;font-weight:670!important;letter-spacing:-.35px!important;color:#14181d!important;white-space:nowrap!important;text-decoration:none!important;line-height:24px!important}
.nav a:hover{color:#087b60!important}.nav a:first-child:after,.nav a:first-child:before{display:none!important}
.nav-divider{flex:0 0 1px!important;height:18px!important;border-left:1px solid #e3e6e8!important;margin:0 1px!important}
.brand-mini{display:block!important;flex:0 0 34px!important;width:34px!important;height:34px!important;border:0!important;background:none!important}
.subnav{display:none!important}.submain{padding-top:78px!important}
.service-page .service-tabs{display:flex;align-items:center;gap:0;margin:0 0 55px;border:0}
.service-tabs a{display:inline-block;text-decoration:none;font-size:26px;font-weight:760;letter-spacing:-1.1px;color:#e2e4e6;padding:0 17px 0 0;margin-right:17px;border-right:1px solid #dfe1e3;line-height:28px}
.service-tabs a:last-child{border-right:0}.service-tabs a.active{color:#13181c}
.service-page .section-head:first-of-type{display:none}.service-page .segmented:first-of-type{margin-top:0}
.service-page{max-width:1164px!important}.service-page .calendar-header{margin-top:30px}.service-page .sub-title{display:none}
.service-page .service-tabs+*{margin-top:0}.service-page .calendar-week,.service-page .calendar-cells{max-width:1100px}
@media(max-width:1400px){.header-main{margin:0 3.2%!important}.nav{gap:clamp(12px,1.9vw,27px)!important;margin-right:17px!important}.brand-blank{flex-basis:115px!important;min-width:115px!important;width:115px!important}.search-wrap{margin-left:18px!important}.nav a{font-size:12px!important}}
@media(max-width:1090px){.header-main{margin:0 20px!important}.brand-blank{flex-basis:75px!important;min-width:75px!important;width:75px!important}.search-wrap{flex-basis:210px!important;width:210px!important;margin-left:12px!important}.nav{gap:10px!important;margin-right:10px!important}.nav a{font-size:11px!important}}
@media(max-width:780px){.header{height:65px!important;border-top:0!important}.header-main{margin:0 17px!important;height:64px!important;gap:0!important}.brand-blank{flex:0 0 40px!important;min-width:40px!important;width:40px!important}.search-wrap{flex:1 1 auto!important;width:auto!important;max-width:none!important;margin-left:13px!important}.nav{display:none!important}.brand-mini{display:none!important}.submain{padding-top:36px!important}.service-tabs{flex-wrap:wrap;margin-bottom:30px!important}.service-tabs a{font-size:18px;line-height:25px;padding-right:10px;margin-right:10px}}
</style><style>.intro-hero{padding:65px 0 95px;text-align:center}.intro-hero span{color:#8b9399;font-size:14px}.intro-hero h1{font-size:43px;line-height:1.4;letter-spacing:-1.9px;margin:20px 0 25px}.intro-hero p{color:#747d86;font-size:17px}.intro-row{display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:center;padding:80px 0;min-height:380px}.intro-row:nth-child(even) .intro-copy{order:2}.intro-row:nth-child(even) .intro-picture{order:1}.intro-copy small{color:#8a939c;font-size:15px}.intro-copy h2{font-size:33px;letter-spacing:-1.5px;margin:15px 0}.intro-copy p{color:#7f8892;line-height:1.8}.intro-picture{background:#f3f5f7;border-radius:22px;min-height:300px;display:grid;place-items:center;color:#aeb5bd}.intro-process{text-align:center;padding:100px 0}.intro-process h2{font-size:29px}.intro-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:60px}.intro-steps div{border:1px solid #e8eaec;padding:40px;color:#7d8791}.intro-steps strong{display:block;color:#171b20;margin-top:20px}@media(max-width:780px){.intro-hero h1{font-size:27px}.intro-row{grid-template-columns:1fr;gap:20px;padding:35px 0}.intro-row:nth-child(even) .intro-copy,.intro-row:nth-child(even) .intro-picture{order:initial}.intro-copy h2{font-size:25px}.intro-picture{min-height:180px}}</style>`;
const designV2=`<style id="market-design-v2">
:root{--ui-text:#17191e;--ui-muted:#9b9fa5;--ui-line:#e5e7e9;--ui-soft:#f6f7f8;--ui-active:#292d33}
html,body,button,input{font-family:"Pretendard Variable","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif}
.market-table{border-top:1px solid #2d3135!important;border-bottom:1px solid #2d3135!important;table-layout:fixed;width:100%;margin-top:20px}
.market-table thead{background:#fff}.market-table th{background:#fff!important;border-bottom:1px solid #e1e4e7!important;text-align:right;padding:14px 9px!important;font-size:11px!important;color:#23272a!important;font-weight:700!important}
.market-table th:first-child{text-align:left;padding-left:56px!important;width:43%}
.market-table th:nth-child(2){width:20%}.market-table th:nth-child(3){width:15%}.market-table th:nth-child(4){width:14%}.market-table th:nth-child(5){width:8%}
.market-table td{height:47px;border:0!important;padding:10px 9px!important;font-size:14px;color:#92989f;text-align:right}
.market-table td:first-child{text-align:left;color:#12171b}
.market-name{display:flex;align-items:center;gap:10px;font-weight:680!important}
.market-name strong{font-size:14px;font-weight:680}
.list-index{width:25px;min-width:25px;text-align:center;font-weight:450}
.list-company-icon{height:22px;width:22px;border:1px solid #e4e8ec;border-radius:50%;background:#f1f5f8;display:grid;place-items:center;font-size:9px;color:#60758a}
.price-up{color:#e34d54!important}.price-down{color:#3879bf!important}
.ranking-title{display:flex;align-items:center;gap:12px;margin:0 0 18px}.ranking-title h2{font-size:22px;margin:0;letter-spacing:-.7px}.ranking-title span{font-size:12px;color:#a0a5aa}
.rank-filters{display:flex;gap:8px;overflow-x:auto;margin-bottom:20px;white-space:nowrap}
.rank-filters a{border-radius:22px;background:#f3f4f5;color:#7f858c;padding:9px 14px;font-size:12px}
.rank-filters a.selected{background:#30353c;color:white}
.rank-disclaimer{font-size:11px;color:#9ba1a7;padding:15px 0}
.submain{min-height:65vh}
.sub-title{font-size:25px;font-weight:750;letter-spacing:-.8px}
.service-tabs{margin-bottom:42px!important}
.service-page .section-head:first-of-type{display:block!important;margin-top:20px}
@media(max-width:780px){.market-table th:first-child{width:39%;padding-left:14px!important}.market-table th:nth-child(2){width:23%}.market-table th:nth-child(3){width:15%}.market-table th:nth-child(4){width:14%}.market-table th:nth-child(5){width:9%}.market-table td,.market-table th{font-size:11px!important;padding:11px 3px!important}.market-name{gap:5px}.market-name strong{font-size:11px}.list-index{width:13px;min-width:13px}.list-company-icon{display:none}}
</style>`;
const introV2=`<style id="intro-illustration-v2">
.intro-picture{background:#f5f7f9!important;overflow:hidden;position:relative}
.intro-mock{width:66%;max-width:300px;min-width:210px;background:#fff;border:1px solid #e2e6e9;border-radius:18px;box-shadow:0 22px 46px #2222220e;padding:21px 22px;transform:translateY(32px)}
.intro-mock-top{display:flex;justify-content:space-between;font-size:11px;color:#b2b9c1;padding-bottom:15px;border-bottom:1px solid #eef0f1}
.intro-mock-label{padding:19px 0 9px}.intro-mock-label b{display:block;font-size:16px;letter-spacing:-.5px}.intro-mock-label small{color:#a4aab0;font-size:10px}
.intro-mock-row{display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid #f1f2f4}
.intro-dot{height:27px;width:27px;border-radius:50%;background:#ebf3f6;display:grid;place-items:center;color:#8b9ba8;font-size:11px}
.intro-line{height:9px;flex:1;background:#ecf0f3;border-radius:8px}.intro-line.small{flex:none;width:34px}
@media(max-width:780px){.intro-mock{transform:translateY(20px)}}
</style>`;
const footerStyles=`<style id="ipo-sticky-navigation">
.service-page .service-tabs{position:sticky!important;top:0!important;z-index:30!important;background:#fff!important;box-shadow:0 2px 4px #0000000c;padding-top:20px!important;padding-bottom:18px!important}
.service-page:has(.ipo-trade-area) .service-tabs{margin-bottom:0!important}
.service-page:has(.reference-ipo-faq):not(:has(.ipo-trade-area)) .service-tabs{margin-bottom:0!important}
.service-page:has(.ipo-trade-area) .reference-ipo-faq{scroll-margin-top:90px}
@media(max-width:780px){.service-page .service-tabs{top:0!important;padding-top:14px!important;padding-bottom:14px!important}}
</style><style id="reference-footer-layout">
.reference-footer{background:#f8f9fb!important;border-top:1px solid #e9ecef!important;margin:0!important;padding:59px 0 63px!important;min-height:237px!important;box-sizing:border-box!important;color:#969fa7!important}
.reference-footer-inner{width:calc(100% - 112px)!important;max-width:1120px!important;margin:0 auto!important;display:grid!important;grid-template-columns:160px minmax(0,1fr)!important;column-gap:22px!important;align-items:start!important;justify-content:stretch!important}
.reference-footer.has-footer-badge .reference-footer-inner{grid-template-columns:160px minmax(0,1fr) 250px!important;column-gap:22px!important}
.reference-footer .footer-logo-column{grid-column:1!important;grid-row:1!important;min-width:0!important;margin:0!important;padding:0!important}
.reference-footer .footer-brand-identity{display:inline-flex!important;align-items:center!important;gap:5px!important;white-space:nowrap!important;margin:0!important;color:#11191e!important;text-decoration:none!important;font-weight:770!important;line-height:27px!important}
.reference-footer .footer-brand-emblem{display:grid!important;place-items:center!important;width:20px!important;height:20px!important;flex:0 0 20px!important;border-radius:50%!important;background:#101820!important;color:#fff!important;font-size:12px!important;font-weight:800!important}
.reference-footer .footer-brand-name{font-size:16px!important;letter-spacing:-.5px!important}
.reference-footer .footer-brand-image{width:118px!important;height:27px!important;max-width:118px!important;object-fit:contain!important;object-position:left center!important;flex:0 0 118px!important}
.reference-footer .reference-footer-body{grid-column:2!important;grid-row:1!important;min-width:0!important;width:100%!important;margin:0!important;padding:0!important}
.reference-footer .footer-links{display:flex!important;align-items:center!important;flex-wrap:wrap!important;justify-content:flex-start!important;column-gap:21px!important;row-gap:8px!important;margin:0 0 20px!important;padding:0!important;min-height:27px!important}
.reference-footer .footer-links a{margin:0!important;padding:0!important;color:#20262b!important;font-size:13px!important;font-weight:680!important;letter-spacing:-.35px!important;line-height:26px!important;text-decoration:none!important;white-space:nowrap!important}
.reference-footer .footer-links a:nth-child(3){color:#00ac76!important}
.reference-footer .footer-links a:hover{text-decoration:underline!important}
.reference-footer .footer-company-details{display:flex!important;flex-wrap:wrap!important;align-items:center!important;margin:0 0 6px!important;gap:0!important;color:#9aa3aa!important;font-size:12px!important;line-height:18px!important;letter-spacing:-.25px!important}
.reference-footer .footer-company-details span+span:before{content:""!important;display:inline-block!important;width:1px!important;height:11px!important;background:#ccd2d8!important;margin:0 11px!important;vertical-align:-1px!important}
.reference-footer .footer-company-second-row{display:flex!important;align-items:baseline!important;gap:9px!important;flex-wrap:wrap!important}
.reference-footer .footer-company-address{display:inline!important;color:#9aa3aa!important;font-size:12px!important;line-height:18px!important;margin:0!important}
.reference-footer .reference-footer-copyright{display:inline!important;color:#242b30!important;font-size:12px!important;line-height:18px!important;font-weight:700!important;margin:0!important}
.reference-footer .reference-footer-side{grid-column:3!important;grid-row:1!important;width:250px!important;min-width:0!important;margin:0!important;display:flex!important;align-items:start!important;justify-content:flex-end!important}
.reference-footer .footer-accreditation{display:flex!important;align-items:center!important;justify-content:center!important;width:250px!important;max-width:100%!important;min-height:49px!important;padding:6px!important;background:#fff!important;border:1px solid #e3e7ea!important;border-radius:0!important}
.reference-footer .footer-accreditation a,.reference-footer .footer-accreditation-static{display:flex!important;align-items:center!important;gap:8px!important;text-decoration:none!important;color:#4c5862!important;font-size:12px!important;line-height:1.35!important}
.reference-footer .footer-accreditation img{max-width:220px!important;max-height:33px!important;object-fit:contain!important}
@media(max-width:1160px){.reference-footer-inner{width:calc(100% - 104px)!important}.reference-footer .footer-links{column-gap:17px!important}.reference-footer.has-footer-badge .reference-footer-inner{grid-template-columns:160px minmax(0,1fr) 250px!important;column-gap:22px!important}}
@media(max-width:1040px){.reference-footer-inner{width:calc(100% - 68px)!important;grid-template-columns:145px minmax(0,1fr)!important;column-gap:18px!important}.reference-footer.has-footer-badge .reference-footer-inner{grid-template-columns:145px minmax(0,1fr) 210px!important;column-gap:18px!important}.reference-footer .footer-links{column-gap:13px!important;row-gap:7px!important}.reference-footer .reference-footer-side,.reference-footer .footer-accreditation{width:210px!important}}
@media(max-width:850px){.reference-footer.has-footer-badge .reference-footer-inner{grid-template-columns:145px minmax(0,1fr)!important}.reference-footer .reference-footer-side{grid-column:2!important;grid-row:2!important;width:250px!important;justify-content:flex-start!important}}
@media(max-width:650px){.reference-footer{padding:35px 0 45px!important;min-height:0!important}.reference-footer-inner,.reference-footer.has-footer-badge .reference-footer-inner{width:calc(100% - 36px)!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:17px!important}.reference-footer .footer-links{gap:8px 15px!important;margin:0 0 17px!important}.reference-footer .footer-links a{font-size:12px!important;line-height:22px!important}.reference-footer .reference-footer-side{width:100%!important}.reference-footer .footer-accreditation{width:250px!important}.reference-footer .footer-company-details{row-gap:4px!important}}
</style>`;
const eventsStyle="<style id=\"reference-events-page\">\n.events-reference{max-width:1190px;margin:0 auto;padding:78px 0 140px;min-height:540px}.events-reference h1{font-size:29px;margin:0 0 38px;letter-spacing:-1px}\n.events-reference-tabs{display:flex;border-bottom:1px solid #e5e7e9;gap:48px}.events-reference-tabs a{text-decoration:none;font-weight:700;font-size:18px;color:#a5abb1;padding:0 10px 18px}\n.events-reference-tabs a.active{color:#222830;border-bottom:2px solid #21252a}\n.events-reference-empty{min-height:330px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#9da5ac;font-size:15px}\n.events-reference-empty-icon{width:65px;height:65px;border-radius:50%;background:#f0f3f5;margin-bottom:24px;display:grid;place-items:center;color:#c3c9ce;font-size:26px}\n@media(max-width:1240px){.events-reference{margin:0 28px}}@media(max-width:780px){.events-reference{margin:0 18px;padding:42px 0 85px}.events-reference h1{font-size:25px}}\n</style>";
const calendarFinalGeometry="<style id=\"ipo-calendar-final-geometry\">\nbody:has(.ipo-workarea) header.header{position:sticky!important;top:0!important;z-index:800!important;background:#fff!important}\n\nbody main.service-page:has(.ipo-workarea){display:block!important;box-sizing:border-box!important;max-width:1214px!important;width:calc(100% - 34px)!important;margin:0 auto!important;padding:68px 0 0!important;overflow:visible!important}\nbody main.service-page:has(.ipo-workarea)>.service-tabs{width:100%!important;max-width:none!important;height:56px!important;padding:0!important;margin:0 0 36px!important;display:flex!important;align-items:center!important;gap:0!important;background:#fff!important;position:sticky!important;top:86px!important;z-index:700!important;box-shadow:0 2px 6px #0000000b!important;isolation:isolate!important}\nbody main.service-page:has(.ipo-workarea)>.service-tabs::before{content:\"\";position:absolute;left:50%;top:0;width:100vw;height:100%;transform:translateX(-50%);background:#fff;z-index:-1;pointer-events:none;border-bottom:1px solid #eef0f2}\nbody main.service-page:has(.ipo-workarea)>.service-tabs a{font-size:26px!important;line-height:28px!important}\nbody main.service-page:has(.ipo-workarea)>.ipo-workarea{width:100%!important;display:grid!important;grid-template-columns:minmax(0,828px) minmax(0,312px)!important;gap:60px!important;align-items:start!important;margin:0!important}\nbody main.service-page:has(.ipo-workarea) .ipo-week-row{min-height:270px!important;height:270px!important}\nbody main.service-page:has(.ipo-workarea) .ipo-day{min-height:270px!important;height:270px!important}\nbody main.service-page:has(.ipo-workarea) .ipo-month-bar{margin-bottom:28px!important}\nbody main.service-page:has(.ipo-workarea) .ipo-legend{margin-bottom:22px!important}\nbody main.service-page:has(.ipo-workarea) .ipo-cal-month-spacer{height:0!important}\n@media(max-width:1050px){body main.service-page:has(.ipo-workarea)>.ipo-workarea{grid-template-columns:minmax(0,1fr) 285px!important;gap:25px!important}}\n@media(max-width:780px){body main.service-page:has(.ipo-workarea){width:calc(100% - 28px)!important;padding-top:32px!important}body main.service-page:has(.ipo-workarea)>.service-tabs{height:auto!important;min-height:50px!important;top:65px!important;flex-wrap:wrap!important;margin-bottom:35px!important}body main.service-page:has(.ipo-workarea)>.service-tabs a{font-size:18px!important;line-height:25px!important}body main.service-page:has(.ipo-workarea)>.ipo-workarea{display:block!important}body main.service-page:has(.ipo-workarea) .ipo-week-row,body main.service-page:has(.ipo-workarea) .ipo-day{height:225px!important;min-height:225px!important}}\n</style>";
function page(title,content,current='/',selectedTab=''){const service=current==='/service/ipo';const isNotice=current==='/service/notice';const isEvents=current==='/events';const isRank=current==='/stock/rank';const mainClass=service?'shell submain service-page':current==='/introduction'?'intro-page-main':'shell submain';const top=service?'<div class="service-tabs"><a href="/service/ipo" '+(!selectedTab?'class="active"':'')+'>공모주 IPO 캘린더</a><a href="/service/ipo?selectedTab=OFFER_SUBSCRIPTION" '+(selectedTab==='OFFER_SUBSCRIPTION'?'class="active"':'')+'>청약 전 거래</a><a href="/service/ipo?selectedTab=FAQ" '+(selectedTab==='FAQ'?'class="active"':'')+'>FAQ</a></div>':'';return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(title)+' | 비상장</title>'+webFont+styles+extra+designV2+introV2 +footerStyles+footerSettings.css+auth.css+headerAccountSlot+originalFontPreference+referenceBrandComparison+layoutGeometryFix+referenceTypographyAudit+legibilityPass+editorialRefinement+(isNotice?notices.css:'')+(isEvents?eventsStyle:'')+(current==='/introduction'?introduction.css+'<style id="intro-page-main-reset">.intro-page-main{max-width:none!important;width:100%!important;margin:0!important;padding:0!important;overflow:hidden}.intro-page-main .about-page{width:100%}</style>':'')+(service&&content.includes('ipo-workarea')?calendarFinalGeometry:'')+companyLogos.css+'</head><body>'+header(current)+'<main class="'+mainClass+'">'+(service?top:current==='/introduction'||isRank||isNotice||isEvents||current==='/account'?'':'<h1 class="sub-title">'+escape(title)+'</h1>')+content+'</main>'+footer()+globalSearchScript+'</body></html>'}
const note='';
function stockRows(list,offset=0){return '<table class="subtable market-table"><thead><tr><th>종목명</th><th>체결평균가</th><th>등락률</th><th>전체주문</th><th>구분</th></tr></thead><tbody>'+list.map((item,i)=>'<tr><td><a class="market-name" href="/stock/'+urlCode(item[1])+'"><span class="list-index">'+(i+1+offset)+'</span><span class="list-company-icon">'+(item[8]&&/^https:\/\/static\.ustockplus\.com\//.test(item[8])?'<img src="'+escape(item[8])+'" alt="" loading="lazy">':escape(item[0].slice(0,1)))+'</span><strong>'+escape(item[0])+'</strong></a></td><td>'+escape(item[6]||'미제공')+'</td><td class="'+(item[7]&&item[7].startsWith('+')?'price-up':item[7]&&item[7].startsWith('-')?'price-down':'')+'">'+escape(item[7]||'미제공')+'</td><td>'+escape(item[5])+'</td><td>'+escape(item[3])+'</td></tr>').join('')+'</tbody></table>'}
function rank(query){
 const sort=query.get('sort')||'all';
 const tabs=[['all','전체종목'],['general','일반종목'],['volume','거래많은'],['rise','상승률 높은'],['listing','상장준비 시작'],['cap','예상시총 높은'],['revenue','매출이 상승한']];
 const filter=tabs.some(x=>x[0]===sort)?sort:'all';
 let selected=allStocks();
 const selectedCategory=String(query.get('category')||'').slice(0,60);
 if(selectedCategory&&selectedCategory!=='전체'&&selectedCategory!=='비상장주식')selected=selected.filter(x=>x[2]===selectedCategory);
 if(filter==='general'||filter==='listing')selected=selected.filter(x=>x[3]==='일반');
 if(filter==='volume')selected.sort((a,b)=>(parseInt(b[5])||0)-(parseInt(a[5])||0));
 if(filter==='cap')selected.sort((a,b)=>(parseFloat(String(b[4]).replace(/[^0-9.]/g,''))||0)-(parseFloat(String(a[4]).replace(/[^0-9.]/g,''))||0));
 if(filter==='rise')selected.sort((a,b)=>(parseFloat(b[7])||0)-(parseFloat(a[7])||0));
 const size=50,total=Math.max(1,Math.ceil(selected.length/size));
 const n=Number(query.get('page')||1),pg=Math.min(total,Math.max(1,Number.isInteger(n)?n:1));
 const href=p=>'/stock/rank?sort='+encodeURIComponent(filter)+(selectedCategory?'&category='+encodeURIComponent(selectedCategory):'')+'&page='+p;
 const controls=[];
 if(pg>1)controls.push('<a href="'+href(pg-1)+'">‹ 이전</a>');
 for(let i=Math.max(1,pg-3);i<=Math.min(total,pg+3);i++)controls.push('<a href="'+href(i)+'" class="'+(i===pg?'current':'')+'" aria-current="'+(i===pg?'page':'false')+'">'+i+'</a>');
 if(pg<total)controls.push('<a href="'+href(pg+1)+'">다음 ›</a>');
 const css='<style>.stock-result-count{font-size:13px;color:#8d969e;margin:20px 0}.stock-page-nav{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:29px 0}.stock-page-nav a{text-decoration:none;border:1px solid #dce1e5;border-radius:5px;padding:8px 11px;color:#59656e;font-size:13px}.stock-page-nav a.current{color:#fff;background:#273039;border-color:#273039}.list-company-icon{overflow:hidden}.list-company-icon img{width:100%;height:100%;object-fit:contain}</style>';
 return page('종목 순위',css+note+'<div class="ranking-title"><h2>종목 순위</h2></div>'+
 '<div class="rank-filters">'+tabs.map(([k,t])=>'<a href="/stock/rank?sort='+k+'" class="'+(k===filter?'selected':'')+'">'+t+'</a>').join('')+'</div>'+
 '<p class="stock-result-count">'+(selectedCategory?escape(selectedCategory)+' · ':'')+'종목 '+selected.length.toLocaleString('ko-KR')+'개 · '+pg+' / '+total+'페이지</p>'+
 stockRows(selected.slice((pg-1)*size,pg*size),(pg-1)*size)+
 '<nav class="stock-page-nav" aria-label="종목 목록 페이지">'+controls.join('')+'</nav>'+
 '','/stock/rank')
}
function ipo(){return page('공모주 일정',note+'<div class="sub-tabs"><a class="selected" href="/service/ipo">공모주 IPO 캘린더</a><a href="/service/ipo#before">청약 전 거래</a><a href="/service/faq">FAQ</a></div><div class="info-panel"><h2>IPO 진행 단계</h2><p>주관사 선정　→　기술평가 통과　→　심사청구　→　심사승인　→　신고서 제출　→　수요예측　→　공모청약　→　상장</p></div><div class="info-panel"><h2>다가오는 청약 종목</h2><div class="sub-card-grid">'+['청약 진행중','청약 예정','상장 예정'].map(t=>card(t,'공식 일정 데이터 연동 전','/service/ipo')).join('')+'</div></div><div class="info-panel" id="before"><h2>청약 전 거래 종목</h2><p>비상장 거래지원 여부 및 종목별 투자자 자격을 표시할 예정입니다.</p></div>','/service/ipo')}
function detail(id){let s=allStocks().find(x=>x[1]===id);if(!s)return null;return page(s[0],'<div class="detail-header"><div class="detail-icon">'+escape(s[0].slice(0,1))+'</div><div><strong>'+escape(s[0])+'</strong><div class="detail-meta">'+s[1]+' · '+s[2]+' · '+s[3]+'</div></div></div>'+note+'<div class="detail-nav"><a href="#overview">종목 정보</a><a href="#chart">시세·차트</a><a href="#finance">재무정보</a><a href="#talk">토론</a></div><div class="detail-grid"><div><section class="info-panel" id="overview"><h2>기업 개요</h2><p>기업 개요 및 공시 데이터 연동 전입니다.</p></section><section class="info-panel" id="chart"><h2>시세·차트</h2><div class="fake-chart">실시간 시세 데이터 연동 전</div></section><section class="info-panel" id="finance"><h2>재무정보</h2><p>공식 기업 재무자료가 등록되지 않았습니다.</p></section></div><aside><section class="info-panel"><h2>종목 정보</h2><p>예상시총: '+s[4]+'</p><p>전체주문: '+s[5]+'</p><p>투자자 구분: '+s[3]+'</p></section><section class="info-panel" id="talk"><h2>종목 토론</h2><p>토론 데이터 연동 전</p></section></aside></div>','/stock/rank')}

const legibilityPass=`<style id="legibility-20261218">
/* Single loaded variable font across original and recreated page components. */
html,body,body :is(main,header,footer,nav,section,article,aside,div,p,span,small,strong,b,a,button,input,select,textarea,table,thead,tbody,tr,th,td,h1,h2,h3,h4,dt,dd,label){
  font-family:"Pretendard Variable","Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif!important;
}
body{font-weight:400!important;letter-spacing:-.025em!important;text-rendering:optimizeLegibility;-webkit-font-smoothing:antialiased}
body :is(button,input,select,textarea){font-weight:inherit;letter-spacing:inherit!important}
body :is(.ranking .stockname,.news-copy strong,.ipo-entry-card strong,.reference-hot-card strong){letter-spacing:-.035em!important}
body :is(.ipo-user-card-title strong,.sub-title,.sectop h2,.ipo-head h2){letter-spacing:-.04em!important}

@media(min-width:781px){
body .sectop h2{font-size:23px!important;font-weight:780!important}
body .sectop time{font-size:13px!important;color:#818b94!important}
body .more{font-size:14px!important;color:#687681!important;font-weight:600!important}
body .rank-switch .chip{font-size:13px!important;min-height:34px!important;font-weight:600!important}
body .ranking table th{font-size:12px!important;height:50px!important;color:#303941!important}
body .ranking table td{font-size:15px!important;height:49px!important;color:#717b85!important}
body .ranking table td:nth-child(2){font-size:15px!important;font-weight:760!important}
body .ranking table td:nth-child(3){font-size:15px!important;font-weight:720!important}
body .ranking table td:nth-child(4),body .ranking table td:nth-child(5){font-size:14px!important;color:#7c858d!important}
body .ranking .stockname{font-size:15px!important;font-weight:730!important}
body .ranking .ranknum{font-size:15px!important}
body .ranking .notice{font-size:12px!important;color:#87919a!important}
body .ipo-head h2{font-size:21px!important}
body .ipo-head a{font-size:14px!important;color:#78828c!important}
body .ipo-date{font-size:15px!important}
body .ipo-entry-card strong{font-size:15px!important;font-weight:730!important}
body .ipo-entry-card small{font-size:13px!important;color:#687681!important}
body .ipo-more{font-size:15px!important}
body .reference-news .sectop h2,body .reference-tips h2,body .reference-hot h2{font-size:23px!important}
body .reference-news-item{min-height:77px!important}
body .reference-news-item .news-copy strong{font-size:17px!important;font-weight:690!important;color:#152029!important}
body .reference-news-item .news-copy small{font-size:13px!important;color:#79848e!important}
body .reference-tips-card a{min-height:76px!important}
body .reference-tips-card small{font-size:13px!important}
body .reference-tips-card strong{font-size:15px!important}
body .reference-hot-card strong{font-size:16px!important}
body .reference-hot-card small,body .reference-hot-card .hot-tags span{font-size:13px!important}
body .report-preview-list a{font-size:16px!important}
body .submain .subtable th{font-size:13px!important}
body .submain .subtable td{font-size:15px!important}
}
@media(max-width:780px){
body .ranking .stockname{font-size:12px!important}
body .ranking table td:nth-child(2),body .ranking table td:nth-child(3){font-size:12px!important}
body .reference-news-item .news-copy strong{font-size:15px!important}
body .reference-news-item .news-copy small{font-size:12px!important}
}
</style>`;
const editorialRefinement=`<style id="editorial-refinement-20261218">
/* Target screenshot: lighter typography, natural spacing, news and reports together. */
@media(min-width:781px){
body .reference-news-layout{margin-bottom:42px!important}
body .reference-news{margin-top:74px!important}
body .reference-news .sectop{margin-bottom:16px!important}
body .reference-news .sectop h2,
body .reference-reports .sectop h2,
body .reference-hot h2,
body .reference-tips h2{font-size:21px!important;letter-spacing:-.012em!important;font-weight:650!important}
body .reference-news-items{gap:4px!important}
body .reference-news-item{height:69px!important;min-height:69px!important;gap:14px!important}
body .reference-news-item .news-copy strong{
font-family:"Pretendard Variable","Pretendard",sans-serif!important;
font-size:16px!important;line-height:1.5!important;letter-spacing:-.005em!important;
font-weight:560!important;color:#171c21!important;
-webkit-font-smoothing:auto!important
}
body .reference-news-item .news-copy small{font-size:12px!important;font-weight:420!important;letter-spacing:0!important;color:#90979d!important}
body .reference-news-item .news-circle{width:39px!important;height:39px!important;flex:0 0 39px!important}
body .reference-news .more,body .reference-reports .more{font-size:13px!important;color:#939ba2!important;font-weight:480!important}
body .reference-reports{margin:76px 0 35px!important;padding:0!important;width:100%!important}
body .reference-reports .sectop{margin-bottom:15px!important}
body .reference-reports .report-preview-list a{padding:15px 0!important;font-size:15px!important;letter-spacing:-.005em!important;font-weight:520!important}
body .reference-hot{margin-top:86px!important}
body .reference-hot-card strong{font-size:15px!important;font-weight:590!important;letter-spacing:0!important}
body .reference-hot-card .hot-tags span{font-size:12px!important;font-weight:450!important}
body .reference-tips-card strong{font-size:14px!important;font-weight:600!important}
body .reference-tips-card small{font-size:12px!important;font-weight:420!important}
body .ranking .stockname{font-weight:600!important;letter-spacing:-.005em!important}
body .ranking table td:nth-child(2){font-weight:630!important}
body .ranking table td:nth-child(3){font-weight:630!important}
body .sectop h2{font-weight:680!important;letter-spacing:-.015em!important}
body .ipo-entry-card strong{font-weight:620!important;letter-spacing:0!important}
}
@media(max-width:780px){
body .reference-news{margin-top:34px!important}
body .reference-news-items{gap:5px!important}
body .reference-news-item{height:70px!important;min-height:70px!important}
body .reference-news-item .news-copy strong{font-weight:550!important;letter-spacing:0!important}
body .reference-reports{margin:42px 0 25px!important}
}
</style>`;
const homeAccountCss='<style id="ipo-login-sidebar-card">.ipo-sidebar .ipo-user-card{margin:0 0 24px;background:#fff;border:1px solid #e6e9ec;border-radius:10px;padding:19px 18px}.ipo-user-card-title{display:flex;align-items:center;justify-content:space-between;gap:12px}.ipo-user-card-title strong{font-size:15px;font-weight:760;color:#172026}.ipo-user-card-title a{font-size:12px;color:#16876b;text-decoration:none}.ipo-user-card-info{margin-top:11px;color:#7c8992;font-size:12px;line-height:1.6}.ipo-user-card-info b{color:#19232b;font-size:15px;margin-left:6px}.ipo-user-card-cta{display:block;margin-top:15px;padding:12px;border-radius:6px;background:#188866;text-align:center;color:#fff;font-size:14px;font-weight:700;text-decoration:none}.ipo-user-card-cta:hover{background:#116f52}.ipo-user-card-login{text-align:center;font-size:12px;margin:13px 0 0;color:#78848d}.ipo-user-card-login a{font-weight:700;color:#167d63;text-decoration:none}@media(max-width:780px){.ipo-sidebar .ipo-user-card{margin-bottom:18px;padding:17px}.ipo-user-card-cta{padding:12px}}</style>';
function homeAccountCard(req){
 let db,ctx;try{db=auth.load();ctx=auth.session(req,db)}catch{return ''}
 if(!ctx){
  return '<section class="ipo-user-card" aria-label="회원가입 안내"><div class="ipo-user-card-title"><strong>비상장 주식, 회원가입하고 시작하세요</strong></div><p class="ipo-user-card-info">공모주 일정과 종목 정보를 확인하고, 내 보유 종목도 편리하게 관리해 보세요.</p><a class="ipo-user-card-cta" href="/register">무료 회원가입</a><p class="ipo-user-card-login">이미 회원이신가요? <a href="/login">로그인</a></p></section>';
 }
 if(ctx.user.role==='admin')return '<section class="ipo-user-card" aria-label="관리자 바로가기"><div class="ipo-user-card-title"><strong>관리자 페이지</strong><a href="/ADMIN">관리하기 ›</a></div><p class="ipo-user-card-info">회원과 보유 종목을 관리할 수 있습니다.</p><a class="ipo-user-card-cta" href="/ADMIN">관리자 페이지 열기</a></section>';
 const active=securities.holdings(db,ctx.user.id).filter(x=>x.qty>0);
 return '<section class="ipo-user-card" aria-label="내 마이페이지"><div class="ipo-user-card-title"><strong>'+escape(ctx.user.name||ctx.user.username)+'님의 마이페이지</strong><a href="/account">자세히 보기 ›</a></div><div class="ipo-user-card-info">보유 종목 <b>'+active.length+'개</b></div><a class="ipo-user-card-cta" href="/account">보유 종목 확인하기</a></section>';
}
function publicCatalog(query){
 const q=String(query.get('q')||'').normalize('NFKC').toLocaleLowerCase('ko-KR').trim().slice(0,80);
 const category=String(query.get('category')||query.get('theme')||'').trim().slice(0,60);
 const sort=String(query.get('sort')||'name');
 const limit=Math.min(100,Math.max(1,Number(query.get('limit'))||30));
 const requested=Number(query.get('page'));const pageNumber=Number.isInteger(requested)&&requested>0?requested:1;
 reconcileStockCatalog();
 const ipoMode=category==='공모주'||String(query.get('type')||'').toLowerCase()==='ipo';
 const includeIpo=ipoMode||query.get('includeIpo')==='1';
 const baseStockCount=stockEngine.all().length;
 let data=stockEngine.all({includeIpoOnly:includeIpo});
 if(ipoMode)data=data.filter(x=>x.sourcesAvailable.includes('ipo'));
 const ipoRows=includeIpo?data.filter(x=>x.sourcesAvailable.includes('ipo')):[];
 if(q)data=data.filter(x=>[x.name,x.code,x.englishName||''].some(v=>String(v||'').normalize('NFKC').toLocaleLowerCase('ko-KR').includes(q)));
 if(!ipoMode&&category&&category!=='전체'&&category!=='비상장주식')data=data.filter(x=>x.category===category||(Array.isArray(x.categories)&&x.categories.includes(category)));
 if(sort==='name')data=data.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ko'));
 const count=data.length,pages=Math.max(1,Math.ceil(count/limit)),currentPage=Math.min(pageNumber,pages);
 const items=data.slice((currentPage-1)*limit,currentPage*limit).map(x=>({name:x.name,code:x.code,englishName:x.englishName||null,category:x.category||'미분류',market:x.market||'미확인',price:x.price||'미제공',change:x.change||'미제공',sourceUrl:x.sourceUrl||null,sourceUpdatedAt:x.asOf||null,detailUrl:ipoMode||x.sourcesAvailable.length===1&&x.sourcesAvailable[0]==='ipo'?'/service/ipo/'+encodeURIComponent(x.code):'/stock/'+encodeURIComponent(x.code)}));
 return {count,pages,page:currentPage,limit,category:category||'전체',items,baseStockCount,ipoRecordCount:includeIpo?ipoRows.length:0,asOf:'저장된 공개자료 기준',live:false};
}
function unifiedSearch(q,limit=30){
 const term=String(q||'').normalize('NFKC').trim().toLocaleLowerCase('ko-KR').slice(0,70);
 if(!term)return {items:[],count:0};
 const all=[],seen=new Set();
 const add=(name,code,url,kind,english='')=>{
  name=String(name||'').trim();code=String(code||'').trim();if(!name||!url)return;
  if(![name,code,english].some(v=>String(v||'').normalize('NFKC').toLocaleLowerCase('ko-KR').includes(term)))return;
  const key=(code||name).toUpperCase();if(seen.has(key))return;seen.add(key);
  const n=name.toLocaleLowerCase('ko-KR'),c=code.toLocaleLowerCase('ko-KR');
  all.push({name,code,url,kind,score:n===term||c===term?0:n.startsWith(term)||c.startsWith(term)?1:2});
 };
 reconcileStockCatalog();
 let db=null;try{db=auth.load()}catch{}
 for(const x of stockEngine.all({includeIpoOnly:true})){
  const isIpoOnly=x.sourcesAvailable.every(src=>src==='ipo');
  add(x.name,x.code,isIpoOnly?'/service/ipo/'+encodeURIComponent(x.code):'/stock/'+encodeURIComponent(x.code),isIpoOnly?'공모주':'비상장',x.englishName||'');
 }
 if(db)for(const x of db.securities?.items||[]){if(x.visibility==='PUBLISHED')add(x.name,x.code,'/offerings/'+encodeURIComponent(x.code),'등록 종목')}
 all.sort((a,b)=>a.score-b.score||a.name.localeCompare(b.name,'ko'));
 return {items:all.slice(0,Math.min(100,Math.max(1,Number(limit)||30))).map(({name,code,url,kind})=>({name,code,url,kind})),count:all.length};
}

function search(q){
 const input=String(q||'').trim().slice(0,70),found=unifiedSearch(input,100);
 return page('종목 검색','<form class="sub-search-form" action="/search"><input name="q" value="'+escape(input)+'" placeholder="종목명·영문명·종목코드 검색"><button>검색</button></form>'+
 '<h2>검색 결과 '+found.count.toLocaleString('ko-KR')+'건</h2>'+(found.count>100?'<p class="sub-desc">검색 결과 중 100개를 먼저 표시합니다.</p>':'')+
 '<div class="sub-card-grid">'+found.items.map(x=>card(x.name,x.kind+(x.code?' · '+x.code:''),x.url)).join('')+'</div>','/stock/rank')
}
function themes(){
 const all=allStocks(),groups=[...new Set(all.map(x=>x[2]))];
 return page('테마별 종목',note+'<div class="sub-card-grid">'+groups.map(t=>{
 const names=all.filter(x=>x[2]===t).map(x=>x[0]);return card('#'+t,names.slice(0,5).join(' · ')+(names.length>5?' 외 '+(names.length-5)+'개':''),'/themes/'+urlCode(t))
 }).join('')+'</div>','/themes')
}
function themePage(name){let found=allStocks().filter(s=>s[2]===name);if(!found.length)return null;return page('#'+name,note+'<p class="sub-desc">테마별 종목 정보</p>'+stockRows(found),'/themes')}
function listPage(title,description,items,route){return page(title,note+'<p class="sub-desc">'+description+'</p><div class="sub-card-grid">'+items.map(([t,d])=>card(t,d,route)).join('')+'</div>',route)}
const globalSearchScript="<script id=\"site-unified-search\">(function(){const el=document.querySelector('.search-wrap input'),box=document.getElementById('search-results');if(!el||!box)return;el.oninput=null;let timer=0,stamp=0;function hide(){box.replaceChildren();box.classList.add('hidden')}function paint(list){box.replaceChildren();if(!list.length){const p=document.createElement('p');p.className='empty';p.textContent='검색 결과가 없습니다';box.append(p)}else{list.forEach(x=>{const a=document.createElement('a');a.href=x.url;a.style.cssText='display:block;padding:12px 14px;border-bottom:1px solid #eff1f2;color:#192229;font-size:13px;text-decoration:none';const b=document.createElement('strong');b.textContent=x.name;const c=document.createElement('small');c.style.cssText='color:#87939c;margin-left:6px;font-size:11px';c.textContent=x.code||x.kind;a.append(b,c);box.append(a)})}box.classList.remove('hidden')}el.addEventListener('input',()=>{const q=el.value.trim();clearTimeout(timer);const t=++stamp;if(!q){hide();return}timer=setTimeout(()=>fetch('/api/search?q='+encodeURIComponent(q)).then(r=>r.json()).then(d=>{if(t===stamp)paint(d.items||[])}).catch(()=>{if(t===stamp)hide()}),140)});document.addEventListener('pointerdown',e=>{if(!e.target.closest('.search-wrap'))hide()});el.addEventListener('keydown',e=>{if(e.key==='Escape')hide()})})();</script>";
function relocateHomeReports(html){
 const report=html.match(/<section class="sec" id="reports">[\s\S]*?<\/section>/);
 if(!report)return html;
 const leftEnd='</section>\n</div>\n<aside class="reference-news-right">';
 if(!html.includes(leftEnd))return html;
 const moved=report[0].replace('class="sec" id="reports"','class="reference-reports" id="reports"');
 return html.replace(report[0],'').replace(leftEnd,'</section>\n'+moved+'\n</div>\n<aside class="reference-news-right">');
}

function ipoHomepagePanels(snapshot){
 const rows=(snapshot.records||[]).filter(x=>x&&typeof x.company==='string'&&x.company.trim());
 const names={underwriter:'주관사 선정',tech:'기술평가 통과',review:'상장심사 청구',approved:'상장심사 승인',filed:'증권신고서 제출',forecast:'수요예측',offer:'공모청약',listing:'상장 예정',listed:'상장 완료'};
 const when=x=>x.reviewDate||x.approvalDate||x.approvedDate||x.filingDate||x.forecastStart||x.subscriptionStart||x.listingDate||'';
 const date=x=>/^20\d\d-\d\d-\d\d$/.test(x||'')?x.replaceAll('-','.'):'';
 const href=x=>'/service/ipo/'+encodeURIComponent(x.code||String(x.id||'').replace(/^ipo:/,''));
 const prep=rows.filter(x=>['underwriter','tech','review','approved','filed'].includes(x.phase)||x.reviewDate||x.approvalDate).sort((a,b)=>String(when(b)).localeCompare(String(when(a)))).slice(0,4);
 const picks=prep.length?prep:rows.filter(x=>x.phase!=='listed').slice(0,4);
 const spotlight=picks.length?picks.map(x=>'<a class="ipo-spotlight-card" href="'+href(x)+'"><div style="display:flex;gap:12px;align-items:center">'+companyLogos.icon(x.code||String(x.id||'').replace(/^ipo:/,''),x.company)+'<div><div class="ipo-spotlight-stage">'+escape(names[x.phase]||'상장준비')+'</div><strong>'+escape(x.company)+'</strong><small>'+(date(when(x))?escape(date(when(x)))+' · ':'')+'IPO 기업정보 확인</small></div></div></a>').join(''):'<p class="ipo-spotlight-empty">현재 확인된 상장 준비 정보가 없습니다.</p>';
 const fields={subscriptionStart:'청약 시작일',subscriptionEnd:'청약 종료일',listingDate:'상장 예정일',forecastStart:'수요예측 시작일',forecastEnd:'수요예측 종료일',offeringPrice:'공모가',reviewDate:'상장심사 청구일'};
 const changes=(snapshot.changes||[]).filter(x=>x&&x.company&&['new','updated'].includes(x.kind)).filter(x=>x.kind==='new'||Object.keys(x.fields||{}).some(k=>Object.hasOwn(fields,k))).slice(0,5);
 const watch=changes.length?changes.map(x=>{
  const changed=Object.keys(x.fields||{}).filter(k=>Object.hasOwn(fields,k)).slice(0,2).map(k=>fields[k]).join(' · ');
  const detail=x.kind==='new'?'새로 확인된 기업':changed?'변경 확인 · '+changed:'정보 변경';
  const stamp=String(x.at||'').slice(0,10).replaceAll('-','.');
  return '<a class="ipo-watch-row" href="'+href(x)+'"><span><strong>'+escape(x.company)+'</strong><small>'+escape(detail)+'</small></span><span class="ipo-watch-date">'+escape(stamp)+'</span></a>';
 }).join(''):'<p class="ipo-spotlight-empty">최근 확인된 일정 변경 사항이 없습니다.</p>';
 return {spotlight,watch};
}
function homePage(req){let result=home.replace(/href="#ranking"/g,'href="/stock/rank"').replace(/href="#ipo-calendar"/g,'href="/service/ipo"').replace(/href="#ipo"/g,'href="/service/ipo"').replace(/href="#news"/g,'href="/news"').replace(/href="#reports"/g,'href="/reports"').replace(/href="#themes"/g,'href="/themes"').replace(/href="#discussion"/g,'href="/discussion"').replace(/href="#hot"/g,'href="/discussion"').replace(/href="#tips"/g,'href="/introduction"');result=result.replace('id="all-stock"','id="all-stock" onclick="location.href=\'/stock/rank\'"');result=result.replace("$('#all-stock').onclick=()=>{sort='cap';renderRank();$('#ranking').scrollIntoView({behavior:'smooth'})};","$('#all-stock').onclick=()=>location.assign('/stock/rank');");result=result.replace(/function openDetail\(d\)\{[\s\S]*?\}\s*\$\('#close-detail'\)/,"function openDetail(d){location.assign('/stock/'+encodeURIComponent(d.code))}\n$('#close-detail')");result=result.replace(/<header class="header">[\s\S]*?<\/header>/,header('/'));result=result.replace(/<footer class="footer">[\s\S]*?<\/footer>/,footer());result=result.replace('</head>',webFont+extra+designV2+footerStyles+footerSettings.css+auth.css+securities.css+headerAccountSlot+originalFontPreference+homeReferenceFold+referenceBrandComparison+layoutGeometryFix+referenceTypographyAudit+homeAccountCss+legibilityPass+editorialRefinement+companyLogos.css+'</head>');try{result=result.replace('</main>',securities.teaser(auth.load())+'</main>')}catch{}const ipoSnapshot=ipoEngine.snapshot(3000);const panels=ipoHomepagePanels(ipoSnapshot);
result=result.replace('<div class="ipo-spotlight-items" id="ipo-spotlight-items"><p class="ipo-spotlight-empty">상장 준비 정보를 확인하고 있습니다.</p></div>','<div class="ipo-spotlight-items" id="ipo-spotlight-items">'+panels.spotlight+'</div>');
result=result.replace('<div class="ipo-watch-items" id="ipo-watch-items"><p class="ipo-spotlight-empty">일정 변경 정보를 확인하고 있습니다.</p></div>','<div class="ipo-watch-items" id="ipo-watch-items">'+panels.watch+'</div>');result=result.replace(/<aside class="ipo-sidebar" id="ipo">[\s\S]*?<\/aside>/,ipoPresentation.homeSidebar(ipoSnapshot));result=result.replace('<aside class="ipo-sidebar" id="ipo">','<aside class="ipo-sidebar" id="ipo">'+homeAccountCard(req));result=result.replace(/<section class="sec" id="ipo-calendar">[\s\S]*?<\/section>/,'<section class="sec" id="ipo-calendar"><div class="sectop"><h2>공모주 일정</h2><a class="more" href="/service/ipo">IPO 캘린더 보기 ›</a></div></section>');return relocateHomeReports(result).replace('</body>',globalSearchScript+'</body>')}
function respond(req,res){let u;try{u=new URL(req.url,'http://localhost');decodeURIComponent(u.pathname)}catch{return send(res,400,'Bad request')};if(auth.isRoute(u.pathname))return auth.handle(req,res,u,page).catch(e=>{console.error('Authentication route error',e.code||e.message);if(!res.headersSent)send(res,500,'요청 처리 중 오류가 발생했습니다.');else res.end()});if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'Method Not Allowed');if(u.pathname==='/health')return send(res,200,'ok','text/plain');

if(u.pathname==='/share'){
 const ua=String(req.headers['user-agent']||'');
 if(!/(?:TelegramBot|Twitterbot|facebookexternalhit|Facebot|WhatsApp|Discordbot|Slackbot-LinkExpanding|KakaoTalk-Scrap)/i.test(ua)){
  res.writeHead(302,{'Location':'https://ustock.enterprise.it.kr/','Cache-Control':'no-store'});
  return res.end();
 }
 const html='<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>Npay비상장-국내1위</title></head><body><h1>Npay비상장</h1><p>비상장주식 전문거래사이트</p><a href="https://ustock.enterprise.it.kr/">홈페이지 이동</a></body></html>';
 return send(res,200,html,'text/html; charset=utf-8',req.method==='HEAD');
}


// Link-preview crawlers receive a compact, static HTML document with the
// same public title, description, and image as the normal site.
// Keep it small so crawlers do not need to parse the full app HTML/CSS bundle.
if((u.pathname==='/'||u.pathname==='') && /(?:TelegramBot|Twitterbot|facebookexternalhit|Facebot|WhatsApp|Discordbot|Slackbot-LinkExpanding|KakaoTalk-Scrap)/i.test(String(req.headers['user-agent']||''))){
 const previewHtml='<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Npay비상장-국내1위</title></head><body><h1>Npay비상장</h1><p>비상장주식 전문거래사이트</p><a href="https://ustock.enterprise.it.kr/">사이트 바로가기</a></body></html>';
 return send(res,200,previewHtml,'text/html; charset=utf-8',req.method==='HEAD');
}

const footerAsset=u.pathname.match(/^\/api\/footer-asset\/(brand|badge)$/);if(footerAsset)return footerSettings.serveAsset(req,res,footerAsset[1]);
const logoRoute=u.pathname.match(/^\/api\/company-logo\/([A-Z0-9_-]{3,32})$/);if(logoRoute)return companyLogos.serve(req,res,logoRoute[1]);
if(u.pathname==='/api/search'){const result=unifiedSearch(u.searchParams.get('q'),30);return send(res,200,JSON.stringify(result),'application/json; charset=utf-8',req.method==='HEAD')}
if(u.pathname==='/api/stocks'){return send(res,200,JSON.stringify(publicCatalog(u.searchParams)),'application/json; charset=utf-8',req.method==='HEAD')}
if(u.pathname==='/api/stocks/enrichment/status'){
 let user=null;try{user=auth.session(req,auth.load())?.user}catch{}
 if(user?.role!=='admin')return send(res,403,JSON.stringify({error:'관리자 권한 필요'}),'application/json; charset=utf-8',req.method==='HEAD');
 return send(res,200,JSON.stringify(stockEnrichment.status()),'application/json; charset=utf-8',req.method==='HEAD');
}
if(u.pathname==='/api/stocks/market'){
 const code=String(u.searchParams.get('code')||'').toUpperCase();
 if(!/^[A-Z0-9]{6}$/.test(code))return send(res,400,JSON.stringify({available:false,status:'invalid_code'}),'application/json; charset=utf-8',req.method==='HEAD');
 const item=stockEngine.projection(code),ipo=ipoEngine.find(code);
 const company=item?.name||ipo?.company;
 if(!company)return send(res,404,JSON.stringify({available:false,status:'unknown_stock'}),'application/json; charset=utf-8',req.method==='HEAD');
 return stockMarketSource.get(code,company).then(value=>send(res,200,JSON.stringify(value),'application/json; charset=utf-8',req.method==='HEAD')).catch(()=>send(res,502,JSON.stringify({available:false,status:'source_unavailable'}),'application/json; charset=utf-8',req.method==='HEAD'));
}
if(u.pathname==='/api/stocks/market/status'){
 let context;try{context=auth.session(req,auth.load())}catch{}
 if(context?.user?.role!=='admin')return send(res,403,JSON.stringify({error:'관리자 권한 필요'}),'application/json; charset=utf-8',req.method==='HEAD');
 return send(res,200,JSON.stringify(stockMarketSource.status()),'application/json; charset=utf-8',req.method==='HEAD');
}
if(u.pathname==='/api/stocks/financial'){
 const code=String(u.searchParams.get('code')||'').trim().toUpperCase();
 if(!/^[A-Z0-9]{6}$/.test(code))return send(res,400,JSON.stringify({available:false,status:'invalid_code'}),'application/json; charset=utf-8',req.method==='HEAD');
 const record=stockEngine.projection(code);
 const ipo=ipoEngine.find(code);
 const company=record?.name||ipo?.company;
 if(!company)return send(res,404,JSON.stringify({available:false,status:'unknown_stock'}),'application/json; charset=utf-8',req.method==='HEAD');
 return stockFinanceSource.get(code,company).then(result=>send(res,200,JSON.stringify(result),'application/json; charset=utf-8',req.method==='HEAD')).catch(e=>send(res,502,JSON.stringify({available:false,status:'source_unavailable'}),'application/json; charset=utf-8',req.method==='HEAD'));
}
if(u.pathname==='/api/stocks/status'){reconcileStockCatalog();return send(res,200,JSON.stringify(stockEngine.status()),'application/json; charset=utf-8',req.method==='HEAD')}
if(u.pathname==='/api/stocks/history'){let ctx;try{ctx=auth.session(req,auth.load())}catch{}if(ctx?.user?.role!=='admin')return send(res,403,JSON.stringify({error:'관리자 권한 필요'}),'application/json; charset=utf-8',req.method==='HEAD');reconcileStockCatalog();const code=u.searchParams.get('code')||'';const result=stockEngine.history(code,100);return send(res,result?200:404,JSON.stringify(result||{error:'종목 없음'}),'application/json; charset=utf-8',req.method==='HEAD')}

if(u.pathname==='/api/ipo/health')return send(res,200,JSON.stringify(ipoEngine.health()),'application/json; charset=utf-8',req.method==='HEAD');
if(u.pathname==='/api/ipo/status')return send(res,200,JSON.stringify(ipoEngine.health()),'application/json; charset=utf-8',req.method==='HEAD');
if(u.pathname==='/api/ipo/calendar'){const snapshot=ipoEngine.snapshot(3000),data=ipoPresentation.project(snapshot.records);return send(res,200,JSON.stringify({updatedAt:snapshot.updatedAt,today:data.today,events:data.events,ongoing:data.ongoing,upcoming:data.upcoming}),'application/json; charset=utf-8',req.method==='HEAD')}
if(u.pathname==='/api/ipo/disclosures'&&u.searchParams.get('source')!=='official'){const data=ipoEngine.snapshot(1);return send(res,200,JSON.stringify({available:!!data.sources['dart-rss']?.lastSuccess,source:'dart-rss',updatedAt:data.sources['dart-rss']?.lastSuccess||null,items:data.disclosures.map(d=>({...d,report:d.title,reportUrl:d.sourceUrl,filingDate:d.publishedAt?.slice(0,10)}))}),'application/json; charset=utf-8',req.method==='HEAD')}
if(u.pathname==='/api/ipo/offers'&&u.searchParams.get('source')!=='official'){const data=ipoEngine.snapshot(3000);const begin=(u.searchParams.get('begin')||'').replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3'),end=(u.searchParams.get('end')||'').replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');return send(res,200,JSON.stringify({available:!!data.total,source:'public-collection',updatedAt:data.latestDataAt,items:data.records.filter(r=>r.subscriptionStart&&(!begin||r.subscriptionStart>=begin)&&(!end||r.subscriptionStart<=end)).map(r=>({...r,subscriptionDate:r.subscriptionStart}))}),'application/json; charset=utf-8',req.method==='HEAD')}
if(u.pathname.startsWith('/api/ipo/company/')){const record=ipoEngine.find(decodeURIComponent(u.pathname.slice('/api/ipo/company/'.length)));return send(res,record?200:404,JSON.stringify(record||{error:'Not found'}),'application/json; charset=utf-8',req.method==='HEAD')}
if(u.pathname==='/api/ipo/keyless')return send(res,200,JSON.stringify(ipoEngine.snapshot(u.searchParams.get('limit'))),'application/json; charset=utf-8',req.method==='HEAD');
if(u.pathname.startsWith('/api/ipo/'))return ipoLive.serve(u).then(data=>data?send(res,200,JSON.stringify(data),'application/json; charset=utf-8',req.method==='HEAD'):send(res,404,JSON.stringify({error:'Not found'}),'application/json; charset=utf-8')).catch(e=>{console.error('IPO API:',e.message);return send(res,502,JSON.stringify({available:false,reason:'공식 데이터 조회 실패'}),'application/json; charset=utf-8')});
if(u.pathname==='/reference-brand/npay-wordmark.svg'||u.pathname==='/reference-brand/npay-app.svg'){
 try{const name=u.pathname.endsWith('npay-wordmark.svg')?'npay-wordmark.svg':'npay-app.svg';const data=fs.readFileSync(path.join(__dirname,'public','reference-brand',name));res.writeHead(200,{'Content-Type':'image/svg+xml; charset=utf-8','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});return res.end(req.method==='HEAD'?'':data)}catch{return send(res,404,'Logo not available')}
}
if(u.pathname.startsWith('/source-media/')){
 const filename=u.pathname.slice('/source-media/'.length);
 if(!/^[a-f0-9]{24}\.(?:png|jpe?g|webp|gif|svg|avif|mp4|webm|woff2?|bin)$/i.test(filename))return send(res,404,'Not Found');
 try{
  const binary=fs.readFileSync(path.join(__dirname,'public','source-media',filename));
  const ext=path.extname(filename).slice(1).toLowerCase(),mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',gif:'image/gif',avif:'image/avif',mp4:'video/mp4',webm:'video/webm',woff:'font/woff',woff2:'font/woff2'}[ext]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime,'Cache-Control':'public, max-age=604800, immutable','X-Content-Type-Options':'nosniff'});
  return res.end(req.method==='HEAD'?'':binary);
 }catch{return send(res,404,'Not Found')}
}
let p=u.pathname.replace(/\/$/,'')||'/';let html=null;
if(p==='/')html=homePage(req);
else if(p==='/offerings'){let data;try{data=auth.load()}catch{return send(res,503,'종목정보 서비스 준비 중','text/plain; charset=utf-8')}html=page('비상장·공모주',securities.css+securities.publicList(data),'/offerings')}
else if(p.startsWith('/offerings/')){let data;try{data=auth.load()}catch{return send(res,503,'종목정보 서비스 준비 중','text/plain; charset=utf-8')}const body=securities.publicDetail(data,decodeURIComponent(p.slice('/offerings/'.length)));if(body)html=page('종목 상세',securities.css+body,'/offerings')}
else if(p==='/stock/rank')html=rank(u.searchParams);
else if(p==='/service/ipo') {const tab=u.searchParams.get('selectedTab')||'';const v=tab==='FAQ'||tab==='OFFER_SUBSCRIPTION'?sections.ipoTrade(u,ipoEngine.snapshot(3000)):sections.calendar(u,ipoEngine.snapshot(3000));let custom='';try{custom=securities.teaser(auth.load())}catch{}html=page(v.title,v.body+securities.css+custom,p,tab)}
else if(p.startsWith('/service/ipo/')){const code=decodeURIComponent(p.slice('/service/ipo/'.length));const v=ipoDetail.render(code,ipoEngine.find(code));if(v)html=page(v.title,v.body,'/service/ipo')}
else if(p==='/search')html=search(u.searchParams.get('q')||'');
else if(p.startsWith('/stock/')){const id=decodeURIComponent(p.slice(7));const aliases={"DEMO-D":"389930","DEMO-B":"408480","DEMO-C":"341650","DEMO-F":"458860","DEMO-E":"419350","DEMO-A":"350920","DEMO-G":"416920","DEMO-H":"323530","DEMO-J":"238930"};const resolved=aliases[id]||id,ipoRecord=ipoEngine.find(resolved),item=allStocks().find(x=>x[1]===resolved)||(ipoRecord?.code&&ipoRecord.company?[ipoRecord.company,ipoRecord.code,'공모주','IPO','미제공','미제공','미제공','미제공',null]:null);if(item){const mode=u.searchParams.get('selectedTab')||u.searchParams.get('tab');const v=mode==='price'?stockMarketPage.render(item,stockMarketSource.peek(item[1])):richStockDetail.render(item,u,ipoRecord,ipoEngine.snapshot(3000));html=page(v.title,v.body,'/stock/rank')}}
else if(p==='/themes')html=themes();
else if(p.startsWith('/themes/'))html=themePage(decodeURIComponent(p.slice(8)));
else if(p==='/news'){const v=sections.news(u);html=page(v.title,v.body,p)}
else if(p==='/reports'){const v=sections.reports(u);html=page(v.title,v.body,p)}
else if(p.startsWith('/reports/')){const v=sections.reportDetail(p.slice(9));if(v)html=page(v.title,v.body,'/reports')}
else if(p==='/discussion'){res.writeHead(302,{Location:'/stock/rank','Cache-Control':'no-store'});return res.end()}
else if(p==='/introduction'||p==='/service/intro')html=page('서비스소개',introduction.content,'/introduction');
else if(p==='/service/guide'){const v=policyContent.publicPage('guide');html=page(v.title,v.body,p)}
else if(p==='/service/faq'){const v=sections.faq(u);html=page(v.title,v.body,p)}
else if(p==='/terms'){const v=policyContent.publicPage('terms');html=page(v.title,v.body,p)}
else if(p==='/policy'){const v=policyContent.publicPage('policy');html=page(v.title,v.body,p)}
else if(p==='/privacy'){const v=policyContent.publicPage('privacy');html=page(v.title,v.body,p)}
else if(p==='/company'){const v=policyContent.publicPage('company');html=page(v.title,v.body,p)}
else if(p==='/careers'){const v=policyContent.publicPage('careers');html=page(v.title,v.body,p)}
else if(p==='/events'||p==='/service/promotion')html=page('이벤트','<section class="events-reference"><h1>이벤트</h1><div class="events-reference-tabs"><a href="/events" class="'+(u.searchParams.get('status')==='ended'?'':'active')+'">진행중</a><a href="/events?status=ended" class="'+(u.searchParams.get('status')==='ended'?'active':'')+'">종료</a></div><div class="events-reference-empty"><div class="events-reference-empty-icon">◌</div><p>'+(u.searchParams.get('status')==='ended'?'종료된 이벤트 정보가 없습니다.':'진행중인 이벤트가 없어요.')+'</p></div></section>','/events');
else if(p==='/notices'||p==='/service/notice'){const v=notices.list(u);html=page(v.title,v.body,'/service/notice')}
else if(p.startsWith('/service/notice/')){const v=notices.detail(p.slice('/service/notice/'.length));if(v)html=page(v.title,v.body,'/service/notice')}
return html?send(res,200,auth.decorate(html,req),'text/html; charset=utf-8',req.method==='HEAD'):send(res,404,'페이지를 찾을 수 없습니다.','text/plain; charset=utf-8')}
let imageLookup=null;
function loadOriginalMedia(){
 if(imageLookup)return imageLookup;
 imageLookup=new Map();
 try{
  const m=JSON.parse(fs.readFileSync(path.join(__dirname,'public','source-media','manifest.json'),'utf8'));
  for(const rec of m.records||[]){
   if(!rec.original||!rec.path)continue;
   imageLookup.set(rec.original,rec.path);
  }
 }catch{}
 return imageLookup;
}
function localizeOriginalImages(html){
 const lookup=loadOriginalMedia();
 if(!lookup.size||typeof html!=='string')return html;
 return html.replace(/(\b(?:src|poster))="(https:\/\/[^"]+)"/g,(whole,attr,uri)=>{
  try{
   const value=uri.replace(/&amp;/g,'&');
   const url=new URL(value);
   const actual=url.pathname==='/_next/image'&&url.searchParams.has('url')?new URL(url.searchParams.get('url'),url.origin).href:url.href;
   const file=lookup.get(actual);
   if(file)return attr+'="'+file+'"';
  }catch{}
  return whole;
 });
}
const sharedPreview={
 siteName:'Npay비상장',
 title:'Npay비상장-국내1위',
 description:'비상장주식 전문거래사이트',
 keywords:'인기, 비상장주식, 공모주대주주물량, IPO일정, 토론, 사전매수, 조합거래',
 url:'https://ustock.enterprise.it.kr/'
};
function addSharePreview(html){
 if(typeof html!=='string'||!/<head(?:\s|>)/i.test(html))return html;
 const v=sharedPreview;
 const tags='<meta name="description" content="'+escape(v.description)+'">'+
 '<meta name="keywords" content="'+escape(v.keywords)+'">'+
 '<meta property="og:type" content="website">'+
 '<meta property="og:site_name" content="'+escape(v.siteName)+'">'+
 '<meta property="og:title" content="'+escape(v.title)+'">'+
 '<meta property="og:description" content="'+escape(v.description+' · '+v.keywords)+'">'+
 '<meta property="og:url" content="'+escape(v.url)+'">'+
 '<meta property="og:image" content="https://ustock.enterprise.it.kr/source-media/a9a48639ea4a6ea0639e9e22.png">'+
 '<meta property="og:image:secure_url" content="https://ustock.enterprise.it.kr/source-media/a9a48639ea4a6ea0639e9e22.png">'+
 '<meta property="og:image:type" content="image/png">'+
 '<meta property="og:image:width" content="640">'+
 '<meta property="og:image:height" content="469">'+
 '<meta name="twitter:card" content="summary_large_image">'+
 '<meta name="twitter:image" content="https://ustock.enterprise.it.kr/source-media/a9a48639ea4a6ea0639e9e22.png">'+
 '<meta name="twitter:title" content="'+escape(v.title)+'">'+
 '<meta name="twitter:description" content="'+escape(v.description+' · '+v.keywords)+'">';
 return html.replace(/<title>[^<]*<\/title>/i,'<title>'+escape(v.title)+'</title>').replace(/<head(\s[^>]*)?>/i,match=>match+tags);
}
function send(res,status,body,type='text/plain; charset=utf-8',head=false){if(type.startsWith('text/html'))body=addSharePreview(localizeOriginalImages(body));res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(head?'':body)}
ipoEngine.start();
try{reconcileStockCatalog(true)}catch(e){console.error('[stock-catalog] initial reconcile',e.message)}
const catalogTimer=setInterval(()=>{try{reconcileStockCatalog(true)}catch(e){console.error('[stock-catalog] periodic reconcile',e.message)}},15*60*1000);catalogTimer.unref();
companyLogos.start(()=>{const snap=ipoEngine.snapshot(3000),up=ipoPresentation.project(snap.records).upcoming,ongoing=ipoPresentation.project(snap.records).ongoing;return [...up,...ongoing].map(e=>({code:e.code,company:e.name})).concat(snap.records||[])});
console.info('[stock-logos] '+JSON.stringify({event:'seeded',...companyLogos.status()}));
stockEnrichment.start();
// Warm the most commonly viewed public charts without delaying the web server.
// Every request uses the same source-policy-aware transport and persisted cache.
if(process.env.STOCK_MARKET_WARMUP_DISABLED!=='1'){
 const warmup=setTimeout(async()=>{
  for(const [code,name] of [['458860','무신사'],['389930','두나무'],['408480','컬리']]){
   try{const r=await stockMarketSource.get(code,name);
    console.info('[stock-market] '+JSON.stringify({event:'warmup',code,status:r.status,days:r.data?.daily?.length||0,trades:r.data?.trades?.length||0,stale:r.stale||false}));
   }catch(e){console.warn('[stock-market] warmup failed',code,e.message)}
  }
 },18000);
 warmup.unref();
}

try{const m=stockMarketSource.status();console.info('[stock-market] '+JSON.stringify({event:'coverage',tracked:m.tracked,withDaily:m.withDaily,withTrades:m.withTrades,points:m.points,persisted:m.persisted,priority:['458860','389930','408480','341650'].map(code=>{const x=stockMarketSource.peek(code);return {code,status:x?.status||'pending',days:x?.data?.daily?.length||0,trades:x?.data?.trades?.length||0}})}))}catch(e){console.warn('[stock-market] coverage unavailable',e.message)}
http.createServer(respond).listen(process.env.PORT||3000,'0.0.0.0');
