import {SITE} from '../../assets/guides/content.mjs';

export function target(env=process.env){
 const raw=env.GUIDES_CMS_URL;
 if(!raw)throw Error('Set GUIDES_CMS_URL to the approved local or deployed CMS endpoint.');
 const url=new URL(raw);
 const local=/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/.test(url.origin);
 const production=url.origin==='https://urmpvtwmjsdptvhuains.supabase.co';
 if((!local&&!production)||url.username||url.password||url.search||url.hash||!['/functions/v1/guides-cms','/api/guides'].includes(url.pathname))
   throw Error('Invalid CMS endpoint.');
 if(production&&env.GUIDES_PRODUCTION_TARGET!==SITE)throw Error('Production disabled; verify target explicitly.');
 return url.href;
}
export function connector(kind,env=process.env) {
 const endpoint=target(env), key=env['GUIDES_'+kind.toUpperCase()+'_SECRET'];
 if(typeof key!=='string'||key.length<32)throw Error('A scoped CMS credential is required.');
 return async(op,data={})=>{
   const r=await fetch(endpoint,{method:'POST',headers:{['x-guides-'+kind]:key,'Content-Type':'application/json'},
     body:JSON.stringify({op,...data}),redirect:'error',signal:AbortSignal.timeout(25000)});
   if(!r.ok)throw Error(op+' rejected (HTTP '+r.status+')');
   return r.headers.get('content-type')?.includes('image/webp')?
    new Uint8Array(await r.arrayBuffer()):await r.json();
 };
}
