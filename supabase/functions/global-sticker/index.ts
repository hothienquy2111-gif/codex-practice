import decode,{init} from 'npm:@jsquash/webp@1.5.0/decode.js'
import {Buffer} from 'node:buffer'

const base=Deno.env.get('SUPABASE_URL')!
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const anon=Deno.env.get('SUPABASE_ANON_KEY')!
let decoder:Promise<unknown>|undefined
export async function validWebp(data:string){
 if(typeof data!=='string'||data.length>266668||!/^[\w+/]+={0,2}$/.test(data))return false
 const b=Buffer.from(data,'base64')
 if(b.length<30||b.length>=200000||b.toString('base64')!==data||
  b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||b.toString('ascii',8,12)!=='WEBP')return false
 let types='',width=0,height=0,offset=12
 while(offset+8<=b.length){
  const tag=b.toString('ascii',offset,offset+4),n=b.readUInt32LE(offset+4)
  offset+=8
  if(!['VP8X','ALPH','VP8 ','VP8L'].includes(tag)||!n||offset+n>b.length||types.length>=12)return false
  types+=tag
  if(tag==='VP8X'&&(n!==10||b[offset]!==16||b.readUIntLE(offset+4,3)>=1024||b.readUIntLE(offset+7,3)>=1024))return false
  if(tag==='VP8 '){
   if(n<10)return false
   width=b.readUInt16LE(offset+6)&16383;height=b.readUInt16LE(offset+8)&16383
  }
  if(tag==='VP8L'){
   if(n<5)return false
   const bits=b.readUInt32LE(offset+1)
   width=1+(bits&16383);height=1+((bits>>>14)&16383)
  }
  offset+=n+(n%2)
 }
 if(offset!==b.length||!['VP8XALPHVP8 ','VP8L','VP8XVP8L'].includes(types)||Math.min(width,height)<1||Math.max(width,height)>1024)return false
 decoder??=Deno.readFile(new URL('./webp_dec.wasm',import.meta.url)).then(bytes=>WebAssembly.compile(bytes)).then(m=>init(m))
 await decoder
 const pixels=await decode(Uint8Array.from(b).buffer)
 if(pixels.width!==width||pixels.height!==height)return false
 let visible=false,transparent=false
 for(let i=3;i<pixels.data.length;i+=4){
  if(pixels.data[i]>0)visible=true
  if(pixels.data[i]<255)transparent=true
 }
 return visible&&transparent
}

export async function handle(req:Request){
 const origin=req.headers.get('origin')||''
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store','Vary':'Origin'}
 const reply=(body:unknown,status=200)=>Response.json(body,{status,headers})
 if(origin&&!['https://www.anhminhstore.io.vn','https://anhminhstore.io.vn'].includes(origin))return reply({},403)
 if(req.method==='OPTIONS')return new Response(null,{headers})
 try{
  let op='active',args:Record<string,unknown>={}
  if(req.method!=='GET'){
   const auth=req.headers.get('authorization')||''
   if(req.method!=='POST'||!/^Bearer [\w.-]+$/.test(auth))return reply({},403)
   const session={Authorization:auth,apikey:anon,'Content-Type':'application/json'}
   const user=await fetch(base+'/auth/v1/user',{headers:session})
   const id=user.ok&&(await user.json()).id
   if(!id)return reply({},403)
   const profile=await fetch(base+'/rest/v1/profiles?select=role&id=eq.'+encodeURIComponent(id),{headers:session})
   if(!profile.ok||(await profile.json())[0]?.role!=='admin')return reply({},403)
   const pin=await fetch(base+'/functions/v1/verify-admin-pin',{method:'POST',headers:session,body:'{"action":"status"}'})
   if(!pin.ok||(await pin.json()).verified!==true)return reply({},403)
   if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length')??Infinity)>270000)return reply({},413)
   args=await req.json()
   op=String(args.op)
   if(!['list','add','rename','replace','delete','apply','batch'].includes(op))return reply({},400)
   if(['add','rename'].includes(op)&&(typeof args.name!=='string'||!args.name.trim()||args.name.length>80))return reply({},400)
   if(['add','replace'].includes(op)&&!await validWebp(args.data as string).catch(()=>false))return reply({},422)
   if(op==='apply'||op==='batch'){
    const bounds={angle:[-180,180],x:[0,100],y:[0,100],scale:[10,65]}
    if(!Object.hasOwn(args,'id'))return reply({},400)
    let layouts=[args]
    if(op==='batch'){
     if(!args.groups||typeof args.groups!=='object'||Array.isArray(args.groups))return reply({},400)
     const entries=Object.entries(args.groups)
     const ids=new Set<string>()
     if(!entries.length)return reply({},400)
     for(const [scope,g] of entries){
      if(!['tv','home'].includes(scope)||!Array.isArray(g?.ids)||!g.ids.length||typeof g.revision!=='string')return reply({},400)
      for(const id of g.ids){
       if(typeof id!=='string'||!id.trim()||ids.has(id))return reply({},400)
       ids.add(id)
      }
     }
     layouts=entries.map(([,group])=>group)
    }
    for(const layout of layouts)for(const [key,[min,max]] of Object.entries(bounds)){
     const n=layout[key]
     if(op==='apply'&&key!=='angle'&&n===undefined)continue // Older clients retain saved positioning.
     if(typeof n!=='number'||!Number.isInteger(n)||n<min||n>max)return reply({},400)
    }
   }
  }
  const response=await fetch(base+'/rest/v1/rpc/am_sticker_v1',{method:'POST',headers:{
   apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},body:JSON.stringify({op,args})})
  if(!response.ok)return reply({error:'CONFLICT'},409)
  return reply(await response.json())
 }catch{return reply({},503)}
}
if(import.meta.main)Deno.serve(handle)
