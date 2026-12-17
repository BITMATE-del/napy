import fs from 'node:fs/promises';
await fs.mkdir('ustock-search-probe',{recursive:true});
const terms=['','U00020','389930','퓨리오사','가'];
const results=[];
for(const keyword of terms){
 const url='https://api.ustockplus.com/v2/stocks/search?keyword='+encodeURIComponent(keyword);
 try{const response=await fetch(url,{signal:AbortSignal.timeout(18000),headers:{Accept:'application/json','x-app-device':'WEB',Origin:'https://ustock.naver.com',Referer:'https://ustock.naver.com/'}});
 const raw=await response.text();let json=null;try{json=JSON.parse(raw)}catch{}
 results.push({keyword,status:response.status,bytes:raw.length,keys:json?Object.keys(json):[],count:json?.count,listCount:json?.searchResultList?.length,sample:(json?.searchResultList||[]).slice(0,3),head:json?null:raw.slice(0,400)});
 console.log(JSON.stringify(results.at(-1)));
 }catch(e){results.push({keyword,error:e.message})}
 await new Promise(r=>setTimeout(r,1200));
}
await fs.writeFile('ustock-search-probe/report.json',JSON.stringify(results,null,2));
