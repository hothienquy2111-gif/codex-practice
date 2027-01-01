import {createRequire} from 'node:module';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {validWebp} from '../../assets/guides/content.mjs';

const local='http://127.0.0.1:1';
const moduleFiles=new Map([
 ['/image.mjs',new URL('../../assets/guides/image.mjs',import.meta.url)],
 ['/content.mjs',new URL('../../assets/guides/content.mjs',import.meta.url)],
]);
const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif'};

export function imageOptimizer(env=process.env){
 let browser,context,page;
 async function open(){
   if(page)return page;
   const load=createRequire(import.meta.url);
   let playwright;
   try{playwright=load(env.GUIDES_PLAYWRIGHT_MODULE||'playwright');}
   catch{throw Error('Set GUIDES_PLAYWRIGHT_MODULE to the installed Playwright package to compress source images.');}
   browser=await playwright.chromium.launch(env.GUIDES_BROWSER_EXECUTABLE?{executablePath:env.GUIDES_BROWSER_EXECUTABLE}:{});
   context=await browser.newContext({serviceWorkers:'block'});
   await context.route('**/*',async route=>{
     const u=new URL(route.request().url()),module=moduleFiles.get(u.pathname);
     if(u.origin!==local)return route.abort();
     if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Local image conversion</title>'});
     if(module)return route.fulfill({contentType:'text/javascript',body:await readFile(module,'utf8')});
     return route.abort();
   });
   page=await context.newPage();
   await page.goto(local+'/');
   return page;
 }
 return {
   async webp(file){
     const ext=path.extname(file).toLowerCase();
     if(!mime[ext]||(await stat(file)).size>15e6)throw Error('Use PNG, JPEG, WebP or AVIF images no larger than 15 MB.');
     const original=await readFile(file);
     if(ext==='.webp'&&validWebp(original))return {data:original,before:original.length};
     const p=await open();
     const optimized=await p.evaluate(async ({b64,type})=>{
       const {compressWebp}=await import('/image.mjs');
       const input=new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],{type});
       const image=await compressWebp(input);
       const output=new Uint8Array(await image.arrayBuffer());
       let raw='';
       for(let i=0;i<output.length;i+=8192)raw+=String.fromCharCode(...output.subarray(i,i+8192));
       return btoa(raw);
     },{b64:original.toString('base64'),type:mime[ext]});
     const data=Buffer.from(optimized,'base64');
     if(!validWebp(data))throw Error('Conversion did not produce a valid WebP below 200,000 bytes.');
     return {data,before:original.length};
   },
   async close(){await browser?.close();}
 };
}
