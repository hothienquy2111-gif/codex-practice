import { PGlite } from 'npm:@electric-sql/pglite@0.3.14'
import assert from 'node:assert/strict'

// Data-layer test only. Edge separately decodes and checks alpha before insert.
Deno.test('one slot per stream, guarded replacement, library survives disable', async()=>{
 const db=new PGlite()
 try{
  await db.exec('create role anon;create role authenticated;create role service_role;')
  await db.exec(Deno.readTextFileSync(new URL('../migrations/202612310001_global_sticker.sql',import.meta.url)))
  await db.exec(Deno.readTextFileSync(new URL('../migrations/202612310002_sticker_position.sql',import.meta.url)))
  const rpc=async(op,args={})=>(await db.query('select public.am_sticker_v1($1,$2) result',[op,JSON.stringify(args)])).rows[0].result
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role)
   await assert.rejects(rpc('list'),/permission denied/)
   await assert.rejects(db.query('select * from am_sticker.library'),/permission denied/)
   await db.exec('reset role')
  }
  await db.exec('set role service_role')
  assert.deepEqual(await rpc('active'),{})
  for(const name of 'ABC')await rpc('add',{name,data:btoa('RIFF0000WEBP'+name.repeat(25))})
  const {rows,scopes}=await rpc('list')
  const apply=async(scope,name)=>{
   const {revision}=(await rpc('list')).scopes[scope]
   const asset=rows.find(row=>row.name===name)
   await rpc('apply',{scope,id:asset?.id??null,version:asset?.version,revision,angle:45})
   assert.equal((await rpc('active'))[scope]?.data,asset?.data)
  }
  await apply('home','C')
  const set=async patch=>{
   const {revision,id,version}=(await rpc('list')).scopes.home
   return rpc('apply',{scope:'home',revision,id,version,angle:0,...patch})
  }
  await set({x:77,y:14,scale:39,angle:-137})
  for(const invalid of [{angle:181},{angle:-181},{angle:0.5},{x:-1},{y:101},{scale:66}]){
   await assert.rejects(set(invalid))
  }
  assert.equal((await rpc('active')).home.angle,-137)
  await apply('home','B')
  const {x,y,scale}= (await rpc('active')).home
  assert.deepEqual([x,y,scale],[77,14,39])
  await apply('home','C')
  for(const name of ['A','B','C',null,'A']){
   await apply('tv',name)
   assert.equal((await rpc('active')).home.x,77)
   assert.equal((await rpc('active')).home.data,rows.find(row=>row.name==='C').data)
  }
  await assert.rejects(rpc('delete',rows.find(row=>row.name==='A')),/IN_USE/)
  await assert.rejects(rpc('apply',{scope:'tv',revision:scopes.tv.revision,id:null,angle:45}),/STALE/)
  await apply('home',null)
  assert.deepEqual(Object.keys(await rpc('active')),['tv'])
  assert.equal((await rpc('list')).total,3)
  await db.exec('reset role; revoke execute on function public.am_sticker_v1(text,jsonb) from service_role; set role service_role')
  await assert.rejects(rpc('active'),/permission denied/)
  await db.exec('reset role; grant execute on function public.am_sticker_v1(text,jsonb) to service_role; set role service_role')
  assert.equal((await rpc('list')).total,3)
 }finally{await db.close()}
})
