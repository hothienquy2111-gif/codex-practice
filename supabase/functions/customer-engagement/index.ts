const origins=['https://www.anhminhstore.io.vn','https://anhminhstore.io.vn'];
const names=['product_impression','product_detail_click','product_detail_view','zalo_contact_click','contact_copy','phone_contact_click','product_share'];
const sources=['daily_deal','tet','catalog','search','direct','related','seo'];
const uuid=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
function valid(e:Record<string,string>){
  return e && Object.keys(e).sort().join(',')==='device,event,id,key,source' &&
    typeof e.id==='string' && /^[\p{L}\p{N}()._ +/-]{1,180}$/u.test(e.id) &&
    names.includes(e.event) && sources.includes(e.source) && ['desktop','mobile'].includes(e.device)
    && typeof e.key==='string' && uuid.test(e.key);
}
async function read(req:Request){
  const reader=req.body?.getReader();
  if(!reader)return;
  const decoder=new TextDecoder();
  let body='',size=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>12288){await reader.cancel();return}
    body+=decoder.decode(value,{stream:true});
  }
  try{return JSON.parse(body+decoder.decode())}catch{return}
}

export async function handle(req:Request,env=Deno.env,send=fetch){
  const origin=req.headers.get('origin')||'';
  const headers={'Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0],
    'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization,apikey,x-client-info,content-type',
    'Cache-Control':'no-store','Vary':'Origin'};
  const reply=(status:number,data:unknown={})=>Response.json(data,{status,headers});
  if(origin&&!origins.includes(origin))return reply(403);
  if(req.method==='OPTIONS')return new Response(null,{headers,status:204});
  if(req.method!=='POST')return reply(405);
  const body=await read(req);
  if(!body||typeof body!=='object')return reply(400);
  const base=env.get('SUPABASE_URL'),key=env.get('SUPABASE_SERVICE_ROLE_KEY'),anon=env.get('SUPABASE_ANON_KEY');
  if(!base||!key||!anon)return reply(503);
  const request=(path:string,opts:RequestInit)=>send(base+path,{...opts,redirect:'error',signal:AbortSignal.timeout(8000)});
  const rpc=(name:string,args:unknown)=>request('/rest/v1/rpc/am_engagement_'+name,{method:'POST',
    headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args)});
  try{
    if(body.op==='report'){
      const auth=req.headers.get('authorization')||'';
      if(!/^Bearer [\w.-]+$/.test(auth))return reply(403);
      const session={Authorization:auth,apikey:anon,'Content-Type':'application/json'};
      const user=await request('/auth/v1/user',{headers:session});
      const id=user.ok&&(await user.json()).id;
      if(!id||!/^[0-9a-f-]{36}$/i.test(id))return reply(403);
      const role=await request('/rest/v1/profiles?select=role&id=eq.'+id,{headers:session});
      if(!role.ok||(await role.json())[0]?.role!=='admin')return reply(403);
      const pin=await request('/functions/v1/verify-admin-pin',{method:'POST',headers:session,body:'{"action":"status"}'});
      if(!pin.ok||(await pin.json()).verified!==true)return reply(403);
      const f=body.filters;
      if(!f||!['overview','products','daily','sources','contacts','log'].includes(f.tab)||
        ![f.from,f.to].every(x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x))||
        !Number.isInteger(f.page)||f.page<0||f.page>100000||
        ['brand','category','model','size','id'].some(k=>k in f&&(typeof f[k]!=='string'||f[k].length>180)))return reply(400);
      const result=await rpc('report',{filters:f});
      return result.ok?reply(200,await result.json()):reply(422);
    }
    const batch=body.events;
    if(!origin||req.headers.has('authorization')||req.headers.get('sec-gpc')==='1'||req.headers.get('dnt')==='1')return reply(403);
    if(Object.keys(body).join()!=='events'||!Array.isArray(batch)||!batch.length||batch.length>20||!batch.every(valid))return reply(400);
    // Minute-scoped abuse bucket only. No client IP or device identifier in event storage.
    const secret=env.get('ENGAGEMENT_RATE_SALT');
    if(!secret||secret.length<32)return reply(503);
    const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'unknown';
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret+':'+Math.floor(Date.now()/60000)+':'+ip));
    const bucket_key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    const result=await rpc('collect',{batch,bucket_key});
    if(!result.ok)return reply(503);
    return reply((await result.json())===true?202:429);
  }catch{return reply(503)}
}
if(import.meta.main)Deno.serve(req=>handle(req));
