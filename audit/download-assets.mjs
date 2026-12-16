import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
const root='visual-audit-results';
const data=JSON.parse(await fs.readFile(path.join(root,'report.json'),'utf8'));
const links=new Set();
for(const page of data.pages){const original=page.original?.metrics;if(!original)continue;for(const image of original.images||[])if(image.src)links.add(image.src);for(const src of original.videos||[])if(src)links.add(src);for(const src of original.resources||[])if(src)links.add(src)}
const urls=[...links].filter(x=>/^https:\/\//.test(x)&&/(?:png|jpg|jpeg|webp|gif|svg|avif|mp4|webm|woff|woff2)(?:[?#]|$)/i.test(x)).slice(0,500);
const output=path.join(root,'assets');await fs.mkdir(output,{recursive:true});
const results=[];let totalBytes=0;
for(let i=0;i<urls.length;i++){const url=urls[i],name=crypto.createHash('sha256').update(url).digest('hex').slice(0,24),ext=String(url.split('?')[0].match(/\.(png|jpe?g|webp|gif|svg|avif|mp4|webm|woff2?)$/i)?.[1]||'bin').toLowerCase();
try{const response=await fetch(url,{signal:AbortSignal.timeout(14000)});if(!response.ok)throw Error('HTTP '+response.status);const len=Number(response.headers.get('content-length')||0);if(len>25e6)throw Error('file too large');const body=Buffer.from(await response.arrayBuffer());if(body.length>25e6||totalBytes+body.length>300e6)throw Error('archive size budget reached');await fs.writeFile(path.join(output,name+'.'+ext),body);results.push({url,file:name+'.'+ext,bytes:body.length,ok:true});totalBytes+=body.length}catch(e){results.push({url,ok:false,error:e.message})}
if(i%20===0)console.log('downloaded',i+1,'of',urls.length)}
await fs.writeFile(path.join(root,'asset-download-manifest.json'),JSON.stringify({totalFound:links.size,attempted:urls.length,downloaded:results.filter(x=>x.ok).length,totalBytes,results},null,2));
console.log('files captured:',results.filter(x=>x.ok).length,'/',urls.length);
