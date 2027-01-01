import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {mediaReferences} from '../../assets/guides/content.mjs';
import {connector} from './transport.mjs';

const [op,folder,baseline]=process.argv.slice(2);
if(op==='pending'){
 const {due}=await connector('worker')('pending');
 if(typeof due!=='boolean')throw Error('Invalid pending job response.');
 console.log(due?'true':'false');
}else await publish(op,folder,baseline);
async function publish(op,folder,baseline){
if(!['build','confirm'].includes(op)||!folder||op==='build'&&!baseline)
 throw Error('Usage: node scripts/guides/worker.mjs pending | build NEW_JOB_FOLDER BASELINE_SITEMAP | confirm EXISTING_JOB_FOLDER');
const call=connector('worker');
const out=path.join(folder,'artifact');
if(op==='build'){
 await mkdir(folder);
 const snapshot=await call('snapshot');
 const images=path.join(folder,'private-media');await mkdir(images);
 const manifest=path.join(folder,'manifest.json');
 await writeFile(manifest,JSON.stringify(snapshot));
 for(const id of new Set(snapshot.rows.flatMap(a=>mediaReferences(a.doc)))){
   await writeFile(path.join(images,id+'.webp'),await call('read-image',{id}));
 }
 execFileSync(process.execPath,[fileURLToPath(new URL('./build.mjs',import.meta.url)),manifest,images,out,baseline],{stdio:'inherit'});
 const receipts=JSON.parse(await readFile(out+'.receipts.json','utf8'));
 for(const receipt of receipts)await call('built',receipt);
 console.log('Artifact built; '+receipts.length+' job(s) now await deployment evidence.');
}else{
 const receipts=JSON.parse(await readFile(out+'.receipts.json','utf8'));
 let failed=false;
 for(const {id,slug} of receipts){
   try{await call('confirm',{id});console.log('Verified live:',slug);}
   catch(error){failed=true;console.error('Not verified:',slug,error.message);}
 }
 if(failed)process.exitCode=1;
}
}
