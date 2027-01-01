import {readdir,readFile,writeFile,mkdir,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {appendSitemap} from './build.mjs';
import {articlePath,uid} from '../../assets/guides/content.mjs';

export async function overlay(generated,site){
 const source=await realpath(generated),dest=await realpath(site);
 const repo=fileURLToPath(new URL('../../',import.meta.url));
 if(path.basename(dest)!=='_site'||path.resolve(dest)===path.resolve(repo)||source===dest)
   throw Error('Only an isolated GitHub Pages _site directory can be updated.');
 const files=[];
 async function visit(dir){
   for(const ent of await readdir(path.join(source,dir),{withFileTypes:true})){
     const f=path.posix.join(dir,ent.name);
     if(ent.isDirectory())await visit(f);
     else{
       const parts=f.split('/');
       const approved=f==='sitemap.xml'||['cam-nang/index.html','cam-nang/index.json','cam-nang/search.json','cam-nang/sitemap.xml'].includes(f)||
         (parts.length===3&&parts[0]==='cam-nang'&&parts[1]==='media'&&parts[2].endsWith('.webp')&&uid(parts[2].slice(0,-5)))||
         (parts.length===3&&parts[0]==='cam-nang'&&articlePath(parts[1])&&parts[2]==='index.html');
       if(!ent.isFile()||!approved)throw Error('Unexpected publication file: '+f);
       if(f!=='sitemap.xml')files.push(f);
     }
   }
 }
 await visit('');
 if(!files.includes('cam-nang/index.html')||!files.includes('cam-nang/sitemap.xml'))throw Error('Incomplete article artifact.');
 const xml=appendSitemap(await readFile(path.join(dest,'sitemap.xml'),'utf8'));
 for(const f of files){
   const output=path.join(dest,f);
   await mkdir(path.dirname(output),{recursive:true});
   if(!(await realpath(path.dirname(output))).startsWith(dest+path.sep))throw Error('Output escapes Pages directory.');
   try{if(path.resolve(await realpath(output))!==path.resolve(output))throw Error('Unsafe artifact link.');}
   catch(err){if(err.code!=='ENOENT')throw err}
   await writeFile(output,await readFile(path.join(source,f)));
 }
 const sitemap=path.join(dest,'sitemap.xml');
 if(path.resolve(await realpath(sitemap))!==path.resolve(sitemap))throw Error('Unsafe artifact sitemap.');
 await writeFile(sitemap,xml);
 return files.length;
}
if(process.argv[1]&&pathToFile()===path.resolve(process.argv[1])){
 const [source,site]=process.argv.slice(2);
 if(!source||!site)throw Error('Usage: node scripts/guides/pages-artifact.mjs GENERATED_ARTIFACT _site');
 console.log('Pages guide files:',await overlay(source,site));
}
function pathToFile(){return path.resolve(fileURLToPath(import.meta.url));}
