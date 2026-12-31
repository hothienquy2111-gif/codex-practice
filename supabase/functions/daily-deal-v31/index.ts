// The API gateway can be deployed with --no-verify-jwt for public GET.
// POST still verifies the actual user, Admin role and bound PIN on every call.
export async function handle(req: Request, env = Deno.env, transport = fetch) {
  const origin = req.headers.get('origin') ?? '';
  const origins = ['https://www.anhminhstore.io.vn','https://anhminhstore.io.vn'];
  const local = env.get('DAILY_DEAL_LOCAL_ORIGIN');
  if (local && /^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(local)) origins.push(local);
  const headers = {
    ...(origins.includes(origin) ? {'Access-Control-Allow-Origin':origin} : {}),
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
    'Cache-Control':'no-store', 'Vary':'Origin',
  };
  const reply = (body: unknown,status=200) => Response.json(body,{status,headers});
  if (origin && !origins.includes(origin)) return reply({},403);
  if (req.method==='OPTIONS') return new Response(null,{status:204,headers});
  if (!['GET','POST'].includes(req.method)) return reply({},405);
  const base=env.get('SUPABASE_URL'), key=env.get('SUPABASE_SERVICE_ROLE_KEY'), anon=env.get('SUPABASE_ANON_KEY');
  if (!base || !key || !anon) return reply({error:'UNAVAILABLE'},503);
  const request = (path:string, opts:RequestInit={}) =>
    transport(base+path,{...opts,redirect:'error',signal:AbortSignal.timeout(8000)});
  let op='active', args: Record<string,unknown>={};
  try {
    if (req.method==='POST') {
      const auth=req.headers.get('authorization')??'';
      if (!/^Bearer [\w.-]+$/.test(auth)) return reply({},403);
      const session={Authorization:auth,apikey:anon,'Content-Type':'application/json'};
      const user=await request('/auth/v1/user',{headers:session});
      if (!user.ok) return reply({},403);
      const id=(await user.json()).id;
      if (typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id)) return reply({},403);
      const role=await request('/rest/v1/profiles?select=role&id=eq.'+encodeURIComponent(id),{headers:session});
      if (!role.ok||(await role.json())[0]?.role!=='admin') return reply({},403);
      const pin=await request('/functions/v1/verify-admin-pin',{method:'POST',headers:session,body:'{"action":"status"}'});
      if (!pin.ok||(await pin.json()).verified!==true) return reply({},403);
      if (!req.headers.get('content-type')?.startsWith('application/json')) return reply({},415);
      if (!req.body) return reply({},400);
      const reader=req.body.getReader();
      let length=0, body='';
      const decoder=new TextDecoder();
      while (true) {
        const next=await reader.read();
        if (next.done) break;
        length+=next.value.byteLength;
        if (length>8192) { await reader.cancel(); return reply({},413); }
        body+=decoder.decode(next.value,{stream:true});
      }
      let input;
      try {input=JSON.parse(body+decoder.decode());} catch {return reply({},400);}
      if (!input || typeof input!=='object' || Array.isArray(input) ||
          !['auto-state','auto-set','exclude','include','list','history','models','replace','toggle','preview','save','activate','pause','end','delete-draft'].includes(input.op)) return reply({},400);
      op=input.op;
      const {id:cid,revision,title,starts_at,ends_at,groups,day,size,product_id,model,enabled}=input;
      if (['auto-set','include','exclude'].includes(op) && !Number.isSafeInteger(revision)) return reply({},400);
      if (op==='auto-set' && typeof enabled!=='boolean') return reply({},400);
      if (['include','exclude'].includes(op) && (typeof model!=='string'||!model.trim()||model.length>150)) return reply({},400);
      if (['activate','pause','end','delete-draft','history','models','replace','toggle','preview'].includes(op) && !cid) return reply({},400);
      if (cid && (typeof cid!=='string'||!/^[0-9a-f-]{36}$/i.test(cid) || (!['history','models'].includes(op) && !Number.isSafeInteger(revision)))) return reply({},400);
      if (op==='save' && (typeof title!=='string'||!title.trim()||title.length>100||
          [starts_at,ends_at].some(d=>typeof d!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?\+07:00$/.test(d)||!Number.isFinite(Date.parse(d)))||
          Date.parse(ends_at)<=Date.parse(starts_at))) return reply({},422);
      args={id:cid,revision,title,starts_at,ends_at,groups,day,size,product_id,model,enabled,actor:id};
    }
    const result=await request('/rest/v1/rpc/am_daily_deal_v31',{method:'POST',headers:{
      apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',
    },body:JSON.stringify({op,args})});
    if (!result.ok) {
      const code=(await result.json().catch(()=>({}))).code;
      if (['23P01','40001'].includes(code)) return reply({error:'CONFLICT'},409);
      if (['22023','22P02','23502','23514','22007','22008'].includes(code)) return reply({error:'INVALID_CAMPAIGN'},422);
      return reply({error:'UNAVAILABLE'},503);
    }
    return reply(await result.json());
  } catch { return reply({error:'UNAVAILABLE'},503); }
}
if (import.meta.main) Deno.serve(req=>handle(req));
