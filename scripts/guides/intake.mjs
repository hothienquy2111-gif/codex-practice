import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {normalizeArticle,uid,mediaPath,suggestDraft,AI_IMAGE_KIND} from '../../assets/guides/content.mjs';
import {connector} from './transport.mjs';
import {imageOptimizer} from './image-optimizer.mjs';

export function prepare(doc,uploads={}){
 const values=suggestDraft(doc);
 for(const key of ['cover_id','og_id'])if(uploads[values[key]])values[key]=uploads[values[key]].id;
 values.body=String(values.body??'').replace(/cms-media:([a-z0-9_-]+)/g,(_,key)=>{
   if(!uploads[key])throw Error('Unknown attachment '+key);
   return mediaPath(uploads[key].id);
 });
 const a=normalizeArticle(values);
 if(!a.sources.length)throw Error('At least one verified research source is required.');
 return {...a,category_proposal:String(values.category_proposal??'').slice(0,90)};
}

async function main(){
 const [file,mode]=process.argv.slice(2);
 if(!file||!['--check','--submit'].includes(mode))throw Error('Usage: node scripts/guides/intake.mjs BATCH.json --check|--submit');
 const content=JSON.parse(await readFile(file,'utf8'));
 if(!uid(content.key)||!Array.isArray(content.items)||content.items.length<1||content.items.length>20)throw Error('Use a unique batch UUID with 1–20 articles.');
 const media=content.media||{};
 if(Object.keys(media).length>80)throw Error('Too many images.');
 const assets={};
 const optimizer=imageOptimizer();
 try{
  for(const [id,a] of Object.entries(media)){
   if(!/^[a-z0-9_-]{1,50}$/.test(id)||typeof a?.file!=='string'||a.kind!==AI_IMAGE_KIND)
     throw Error('All editorial attachments must declare kind: ai_illustration.');
   const {data,before}=await optimizer.webp(path.resolve(path.dirname(file),a.file));
   assets[id]={id:'01234567-89ab-4cde-8f01-'+String(Object.keys(assets).length).padStart(12,'0'),
     name:path.basename(a.file,path.extname(a.file))+'.webp',alt:String(a.alt??''),caption:String(a.caption??''),data:data.toString('base64')};
   console.log(id+': '+before+' -> '+data.length+' bytes WebP');
  }
 }finally{
   await optimizer.close();
 }
 const docs=content.items.map(doc=>prepare(doc,assets));
 if(new Set(docs.map(d=>d.slug)).size!==docs.length)throw Error('Duplicate slug within batch.');
 if(mode==='--check'){console.log({articles:docs.length,images:Object.keys(assets).length,submitted:false});return;}
 const call=connector('ingest');
 for(const a of Object.values(assets)){
   const {id}=await call('upload',{kind:AI_IMAGE_KIND,name:a.name,alt:a.alt,caption:a.caption,data:a.data});
   a.id=id;
 }
 const result=await call('intake',{key:content.key,items:content.items.map(doc=>prepare(doc,assets))});
 console.log(JSON.stringify(result.map(({id,rev,slug,state})=>({id,rev,slug,state})),null,2));
}
if(process.argv[1]&&process.argv[1].endsWith('intake.mjs'))await main();
