import {SITE,articlePath,mediaPath,normalizeArticle,slugify,uid,validWebp,suggestDraft,AI_IMAGE_KIND} from "../../../assets/guides/content.mjs";

const adminOps=new Set(['list','get','save','publish','withdraw','cancel','duplicate','restore-revision',
 'reject','trash','restore','approve','categories','category-save','products','media','upload','read-image']);
const ingestOps=new Set(['intake','upload']);
const workerOps=new Set(['pending','snapshot','built','confirm','read-image']);
const encoder=new TextEncoder();
const hex=async(bytes:BufferSource)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
 b=>b.toString(16).padStart(2,'0')).join('');
const asText=(value:unknown,max:number)=>typeof value==='string'?value.trim().slice(0,max):'';
const bucket='/storage/v1/object/guide-assets-private/';
const validTime=(v:unknown)=>typeof v==='string'&&v.length<40&&Number.isFinite(Date.parse(v));

async function read(req:Request,max:number){
 const r=req.body?.getReader();
 if(!r)return null;
 const chunks:Uint8Array[]=[];let n=0;
 for(;;){
   const {done,value}=await r.read(); if(done)break;
   n+=value.byteLength;
   if(n>max){await r.cancel();throw new RangeError('Request too large');}
   chunks.push(value);
 }
 const all=new Uint8Array(n);let at=0;
 for(const chunk of chunks){all.set(chunk,at);at+=chunk.byteLength;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));}catch{return null;}
}

async function matches(value:string|null,secret:string|undefined){
 if(!value||!secret||secret.length<32||value.length>256)return false;
 const [x,y]=await Promise.all([hex(encoder.encode(value)),hex(encoder.encode(secret))]);
 let diff=0;
 for(let i=0;i<x.length;i++)diff|=x.charCodeAt(i)^y.charCodeAt(i);
 return diff===0;
}

export async function handle(req:Request,env=Deno.env,transport=fetch) {
 const origin=req.headers.get('origin')||'';
 const local=env.get('GUIDES_LOCAL_ORIGIN')||'';
 const origins=[SITE,'https://anhminhstore.io.vn',...(/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(local)?[local]:[])];
 const headers={'Access-Control-Allow-Origin':origins.includes(origin)?origin:SITE,
  'Access-Control-Allow-Headers':'authorization,apikey,x-client-info,content-type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
 const reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
 if(origin&&!origins.includes(origin))return reply({},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({},405);
 const base=env.get('SUPABASE_URL'),anon=env.get('SUPABASE_ANON_KEY'),key=env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!base||!anon||!key)return reply({},503);
 const reqAt=(p:string,opts:RequestInit)=>transport(base+p,{...opts,redirect:'error',signal:AbortSignal.timeout(12000)});
 const server={apikey:key,Authorization:'Bearer '+key};
 const json={...server,'Content-Type':'application/json'};
 const rpc=(op:string,args:unknown)=>reqAt('/rest/v1/rpc/am_guides_cms',{method:'POST',headers:json,body:JSON.stringify({op,args})});
 const expose=async(r:Response)=>{
   if(r.ok)return reply(await r.json());
   const {code,message}=await r.json().catch(()=>({}));
   if(code==='40001'||code==='23505')return reply({error:asText(message,100)||'Dữ liệu trùng hoặc đã thay đổi.'},409);
   if(['22023','22P02','22007','23514','23502','22008'].includes(code))return reply({error:code==='22023'?asText(message,100):'Dữ liệu không hợp lệ.'},422);
   return reply({},code==='42501'?403:503);
 };
 let input;
 try{input=await read(req,2850000);}catch(err){return reply({},err instanceof RangeError?413:400);}
 if(!input||typeof input!=='object'||Array.isArray(input))return reply({},400);
 const {op}=input;
 try {
   const ingest=req.headers.get('x-guides-ingest'),worker=req.headers.get('x-guides-worker');
   let actor:string|undefined;
   if(ingest||worker){
     if(origin||Boolean(ingest)===Boolean(worker))return reply({},403);
     if(ingest&&(!ingestOps.has(op)||!await matches(ingest,env.get('GUIDES_INGEST_SECRET'))))return reply({},403);
     if(worker&&(!workerOps.has(op)||!await matches(worker,env.get('GUIDES_WORKER_SECRET'))))return reply({},403);
   }else{
     if(!adminOps.has(op))return reply({},403);
     const auth=req.headers.get('authorization')||'';
     if(!/^Bearer [\w.-]+$/.test(auth))return reply({},403);
     const session={Authorization:auth,apikey:anon,'Content-Type':'application/json'};
     const u=await reqAt('/auth/v1/user',{headers:session});
     actor=u.ok?(await u.json()).id:undefined;
     if(!actor||!uid(actor))return reply({},403);
     const r=await reqAt('/rest/v1/profiles?select=role&id=eq.'+actor,{headers:session});
     if(!r.ok||(await r.json())[0]?.role!=='admin')return reply({},403);
     const p=await reqAt('/functions/v1/verify-admin-pin',{method:'POST',headers:session,body:'{"action":"status"}'});
     if(!p.ok||(await p.json()).verified!==true)return reply({},403);
   }
   const {id,rev}=input;
   if(id!=null&&!uid(id))return reply({},422);
   if(rev!=null&&(!Number.isInteger(rev)||rev<1||rev>2000000000))return reply({},422);
   if(op==='upload'){
     if(input.kind!==AI_IMAGE_KIND)return reply({error:'Chỉ nhận ảnh minh họa do AI tạo. Ảnh đúng model phải lấy từ catalog.'},422);
     const name=asText(input.name,180),b64=input.data;
     if(!name||typeof b64!=='string'||b64.length>266668||!/^[a-zA-Z0-9+/]+={0,2}$/.test(b64))return reply({},422);
     const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
     if(!validWebp(bytes))return reply({},422);
     const sha=await hex(bytes);
     const id=sha.slice(0,8)+'-'+sha.slice(8,12)+'-4'+sha.slice(13,16)+'-8'+sha.slice(17,20)+'-'+sha.slice(20,32);
     const meta=await rpc('media-meta',{id});
     if(!meta.ok)return expose(meta);
     const existing=await meta.json();
     if(existing?.sha===sha)return reply({id,bytes:bytes.length},200);
     if(existing)return reply({},409);
     const f=await reqAt(bucket+id+'.webp',{method:'POST',headers:{...server,'Content-Type':'image/webp','x-upsert':'false'},body:bytes});
     if(!f.ok)return reply({},f.status===409||f.status===400?409:503);
     const saved=await rpc('media-add',{id,actor,kind:AI_IMAGE_KIND,name,bytes:bytes.length,sha,alt:asText(input.alt,240),caption:asText(input.caption,240)});
     if(!saved.ok){
       await reqAt(bucket+id+'.webp',{method:'DELETE',headers:server});
       return expose(saved);
     }
     return reply({id,bytes:bytes.length},201);
   }
   if(op==='read-image'){
     if(!mediaPath(id))return reply({},422);
     const r=await reqAt(bucket+id+'.webp',{headers:server});
     if(!r.ok)return reply({},404);
     if(worker)return new Response(r.body,{headers:{...headers,'Content-Type':'image/webp','X-Content-Type-Options':'nosniff'}});
     const bytes=new Uint8Array(await r.arrayBuffer());
     let raw='';
     for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
     return reply({image:btoa(raw)});
   }
   if(op==='intake'){
     if(!uid(input.key)||!Array.isArray(input.items)||input.items.length<1||input.items.length>20)return reply({},422);
     const items=input.items.map((raw:Record<string,unknown>)=>{
       const name=asText(raw.category_proposal,90);
       const doc=normalizeArticle(suggestDraft(raw));
       if(!doc.sources.length)throw new TypeError('Research sources required');
       return {...doc,proposed_category:name?{name,slug:slugify(name)}:null};
     });
     return expose(await rpc(op,{key:input.key,digest:await hex(encoder.encode(JSON.stringify(items))),items}));
   }
   if(op==='confirm'){
     const r=await rpc('job',{id});
     if(!r.ok)return expose(r);
     const job=await r.json();
     if(job.phase==='confirmed')return reply({confirmed:job.confirmed_at,action:job.action});
     const p=articlePath(job.slug);
     if(job.phase!=='built'||!p||!job.sha)return reply({},409);
     const origin=env.get('GUIDES_VERIFY_TEST_ORIGIN')||SITE;
     const verifyOrigin=/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(origin)&&local===origin?origin:SITE;
     const page=await transport(verifyOrigin+p+'?guide_job='+id,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});
     if(!page.ok||!page.headers.get('content-type')?.includes('text/html'))return reply({},409);
     const html=new Uint8Array(await page.arrayBuffer());
     if(html.length>900000||await hex(html)!==job.sha)return reply({},409);
     const map=await transport(verifyOrigin+'/cam-nang/sitemap.xml?guide_job='+id,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(9000)});
     const noindex=new TextDecoder().decode(html).includes('<meta name="robots" content="noindex,follow">');
     if(!map.ok|| (await map.text()).includes('<loc>'+SITE+p+'</loc>')===(job.action==='withdraw'||noindex))return reply({},409);
     return expose(await rpc('confirm',{id,sha:job.sha}));
   }
   if(op==='pending'||op==='snapshot'||op==='built')return expose(await rpc(op,{id,sha:input.sha}));
   const args:Record<string,unknown>={actor,id,rev};
   if(op==='save')args.doc=normalizeArticle(input.doc);
   if(op==='approve'){
     if(!Array.isArray(input.items)||input.items.length>100||input.items.some((x:Record<string,unknown>)=>!uid(x?.id)||!Number.isInteger(x.rev)))return reply({},422);
     args.items=input.items;
   }
   if(op==='publish'&&input.at){
     if(!validTime(input.at))return reply({},422);
     args.at=input.at;
   }
   if(op==='restore-revision'){
     if(!Number.isInteger(input.from)||input.from<1)return reply({},422);
     args.from=input.from;
   }
   if(['list','products','media'].includes(op)){
     args.q=asText(input.q,100);
     args.page=Number.isInteger(input.page)?Math.min(500,Math.max(0,input.page)):0;
   }
   if(op==='list'){
     args.category=uid(input.category)?input.category:null;
     args.state=['draft','review','rejected','trash','live','queued'].includes(input.state)?input.state:'';
     for(const k of ['since','until']){if(/^\d{4}-\d\d-\d\d$/.test(input[k]||'')&&validTime(input[k]))args[k]=input[k];}
   }
   if(op==='category-save'){
     const name=asText(input.name,90),slug=input.slug||slugify(name);
     if(!name||!articlePath(slug)||!Number.isInteger(input.position)||Math.abs(input.position)>99999)return reply({},422);
     Object.assign(args,{name,slug,position:input.position,archived:input.archived===true});
   }
   return expose(await rpc(op,args));
 }catch(error){
   if(error instanceof TypeError||error instanceof RangeError||error instanceof SyntaxError||error instanceof DOMException&&error.name==='InvalidCharacterError')
     return reply({error:'Tệp hoặc dữ liệu gửi chưa hợp lệ.'},422);
   return reply({},503);
 }
}
if(import.meta.main) Deno.serve(req=>handle(req));
