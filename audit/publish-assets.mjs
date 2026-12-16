import fs from 'node:fs/promises';
import path from 'node:path';
const root='visual-audit-results', directory=path.join('public','source-media');
await fs.mkdir(directory,{recursive:true});
const manifest=JSON.parse(await fs.readFile(path.join(root,'asset-download-manifest.json'),'utf8'));
const records=[];
for(const item of manifest.results||[]){
 if(!item.ok||!item.file)continue;
 const source=path.join(root,'assets',item.file), dest=path.join(directory,item.file);
 await fs.copyFile(source,dest);
 const original=new URL(item.url);
 const underlying=original.searchParams.get('url');
 const rawUrl=underlying?new URL(underlying,original.origin).href:item.url;
 records.push({url:item.url,original:rawUrl,path:'/source-media/'+item.file,bytes:item.bytes});
}
await fs.writeFile(path.join(directory,'manifest.json'),JSON.stringify({capturedAt:new Date().toISOString(),note:'Captured only from seven reviewed pages, not a comprehensive site crawl',count:records.length,records},null,2));
console.log('Published',records.length,'media binaries to',directory);
