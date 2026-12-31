import { PGlite } from 'npm:@electric-sql/pglite@0.3.14';
import assert from 'node:assert/strict';
import { handle } from '../functions/daily-deal-v31/index.ts';

const display = [32,43,50,55,65];
const groups = display.map((size,i)=>({size,discount:[100,150,200,250,250][i]*1000}));
const actor = '00000000-0000-4000-8000-000000000001';
const fixtures = [
  ...display.map((size,i)=>['t'+size, 'Tivi mới', size+' inch', String(4000000+i*2000000), true, '','', 'available']),
  ['used','Tivi cũ','32 inch','2000000',true,'','','available'],
  ['appliance','Tivi mới','32 inch','2000000',true,'san-pham-gia-dinh','may-giat','available'],
  ['hidden','Tivi mới','32 inch','2000000',false,'','','available'],
  ['sold','Tivi mới','32 inch','2000000',true,'','','sold'],
  ['pending','Tivi mới','32 inch','2000000',true,'','','coming_soon'],
  ['wrong-size','Tivi mới','320 inch','2000000',true,'','','available'],
  ['invalid-price','Tivi mới','32 inch','2000 Giá bán 4000',true,'','','available'],
  ['negative-deal','Tivi mới','32 inch','99.000đ',true,'','','available'],
];
async function setup() {
  const db=new PGlite();
  await db.exec("create role anon;create role authenticated;create role service_role bypassrls;"+
    "create table public.products(id text primary key,type text,size text,price text,is_active bool,category text,subcategory text,stock_status text,full_name text,model text,image text,brand text default 'Test');"+
    "grant select on public.products to service_role");
  for(const row of fixtures) await db.query("insert into products values($1,$2,$3,$4,$5,$6,$7,$8,$1,$1,'/assets/demo-test.webp')",row);
  await db.exec(Deno.readTextFileSync(new URL('../migrations/202701010001_daily_deal_v31.sql',import.meta.url)));
  return db;
}
const rpc=async (db,op,args={})=>(await db.query('select public.am_daily_deal_v31($1,$2) x',[op,JSON.stringify(args)])).rows[0].x;
const ref=c=>({actor,id:c.id,revision:c.revision});
const window=(starts=-60e3, ends=36e5)=>({starts_at:new Date(Date.now()+starts),ends_at:new Date(Date.now()+ends)});
Deno.test('transactional lifecycle, live eligibility, group pricing, scheduling and permission boundaries',async()=>{
  const db=await setup();
  try {
    const baseline=(await db.query('select * from products order by id')).rows;
    for(const role of ['anon','authenticated']) {
      await db.exec('set role '+role);
      await assert.rejects(rpc(db,'active'),/permission denied/);
      await assert.rejects(db.query('select * from am_deal.campaigns'),/permission denied/);
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
    assert.equal((await rpc(db,'active')).campaign,null);
    const cfg={actor,title:'Bản test',...window(),groups};
    const future={...cfg,...window(259200000,262800000)};
    await assert.rejects(rpc(db,'save',{...cfg,groups:groups.slice(1)}),/invalid groups/);
    await assert.rejects(rpc(db,'save',{...cfg,groups:groups.map(g=>({...g,size:32}))}),/invalid groups/);
    await assert.rejects(rpc(db,'save',{...cfg,groups:groups.map(g=>({...g,discount:-100}))}),/invalid groups/);
    const draft=await rpc(db,'save',cfg);
    const updated=await rpc(db,'save',{...cfg,...ref(draft),title:'Đã sửa'});
    assert.equal(updated.revision,2);
    await assert.rejects(rpc(db,'activate',ref(draft)),/stale revision/);
    const scheduled=await rpc(db,'save',future);
    await rpc(db,'activate',ref(scheduled));
    assert.equal((await rpc(db,'active')).campaign,null);
    const enabled=await rpc(db,'activate',ref(updated));
    const active=(await rpc(db,'active')).campaign;
    assert.equal(active.groups.length,5);
    assert.deepEqual(active.groups.map(g=>g.item.sale),[3900000,5850000,7800000,9750000,11750000]);
    assert.deepEqual(active.groups.map(g=>g.item.id),display.map(s=>'t'+s));
    assert.ok(active.groups.every(g=>!('options' in g)));
    const day=(await db.query("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text d")).rows[0].d;
    await assert.rejects(rpc(db,'replace',{...ref(enabled),day,size:32,product_id:'t32'}),/already started/);
    const conflict=await rpc(db,'save',cfg);
    await assert.rejects(rpc(db,'activate',ref(conflict)),/conflicting key/);
    assert.equal((await rpc(db,'history',ref(conflict))).length,1);
    assert.equal((await rpc(db,'delete-draft',ref(conflict))).deleted,conflict.id);
    assert.equal((await rpc(db,'history',ref(conflict))).length,2);
    await db.exec('reset role');
    await db.query("insert into products values('later','Tivi mới','32 inch','3.900.000đ',true,'','','available','Later','L','/x.webp')");
    await db.exec('set role service_role');
    const newRow=(await rpc(db,'active',{size:32})).campaign.groups[0];
    assert.deepEqual(newRow,active.groups[0]);
    const slot=await rpc(db,'toggle',{...ref(enabled),day,size:32});
    const partial=(await rpc(db,'active')).campaign.groups;
    assert.equal(partial[0].item,null);
    assert.deepEqual(partial.slice(1),active.groups.slice(1));
    assert.deepEqual((await db.query("select * from products where id<>'later' order by id")).rows,baseline);
    const paused=await rpc(db,'pause',ref(slot));
    assert.equal((await rpc(db,'active')).campaign,null);
    const repriced=await rpc(db,'save',{...cfg,...ref(paused),groups:groups.map(g=>({...g,discount:120000}))});
    const held=await rpc(db,'preview',{...ref(repriced),day});
    assert.equal(held[0].paused,true);
    assert.equal(held[0].item.id,'t32');
    assert.equal(held[0].item.sale,3880000);
    const ended=await rpc(db,'end',ref(repriced));
    assert.equal(ended.mode,'ended');
    await assert.rejects(rpc(db,'activate',ref(ended)),/invalid operation/);
    const past=await rpc(db,'save',{...cfg,...window(-60e3,-1000)});
    await assert.rejects(rpc(db,'activate',ref(past)),/invalid operation/);
    assert.equal((await rpc(db,'history',ref(ended))).length,7);
    await assert.rejects(db.exec('delete from am_deal.events'),/permission denied/);
  } finally {await db.close();}
});

Deno.test('Vietnam day boundary, rotation, manual swaps, missing slots and stale revisions',async()=>{
  const db=await setup();
  try {
    const cfg={actor,title:'Lịch',starts_at:'2090-01-01T00:00+07:00', ends_at:'2090-01-03T00:00+07:00',groups};
    await db.exec("update products set is_active=false where id='t32'");
    const empty=await rpc(db,'save',cfg);
    const day='2090-01-01';
    assert.equal((await rpc(db,'preview',{...ref(empty),day}))[0].item,null);
    await assert.rejects(rpc(db,'activate',ref(empty)),/empty group/);
    await db.exec("update products set is_active=true where id='t32'; insert into products values('alt','Tivi mới','32 inch','3.900.000đ',true,'','','available','Alt','A','/x.webp')");
    const c=await rpc(db,'save',cfg);
    const plan=await rpc(db,'models',ref(c));
    assert.equal(plan.length,10);
    const first=await rpc(db,'preview',{...ref(c),day});
    const second=await rpc(db,'preview',{...ref(c),day:'2090-01-02'});
    assert.equal(first[0].options.length,2);
    assert.notEqual(first[0].item.id,second[0].item.id);
    const args={...ref(c),day,size:32};
    await assert.rejects(rpc(db,'replace',{...args,product_id:'used'}),/not eligible/);
    const swapped=await rpc(db,'replace',{...args,product_id:second[0].item.id});
    await assert.rejects(rpc(db,'toggle',args),/stale revision/);
    const updated=await rpc(db,'preview',{...ref(swapped),day});
    assert.equal(updated[0].item.id,second[0].item.id);
    assert.deepEqual(updated.slice(1),first.slice(1));
    const edited=await rpc(db,'save',{...cfg,...ref(swapped),title:'Lịch đã sửa'});
    assert.equal((await rpc(db,'preview',{...ref(edited),day}))[0].item.id,second[0].item.id);
    await db.query("update products set is_active=false where id=$1",[second[0].item.id]);
    assert.equal((await rpc(db,'preview',{...ref(edited),day}))[0].item,null);
  } finally {await db.close();}
});

Deno.test('Edge only allows public GET; Admin writes require user, role and verified PIN',async()=>{
  const db=await setup();
  try {
    await db.exec('set role service_role');
    const env=new Map([['SUPABASE_URL','https://fixture.invalid'],['SUPABASE_SERVICE_ROLE_KEY','fixture-service'],['SUPABASE_ANON_KEY','fixture-anon']]);
    let valid=true, admin=true, pin=true, calls=0;
    const transport=async (u,opts)=>{
      const p=new URL(u).pathname;
      if(p==='/auth/v1/user')return Response.json({id:actor},{status:valid?200:401});
      if(p==='/rest/v1/profiles')return Response.json([{role:admin?'admin':'staff'}]);
      if(p==='/functions/v1/verify-admin-pin')return Response.json({verified:pin});
      assert.equal(p,'/rest/v1/rpc/am_daily_deal_v31');
      calls++;
      const {op,args}=JSON.parse(opts.body);
      assert.equal(opts.headers.Authorization,'Bearer fixture-service');
      return Response.json(await rpc(db,op,args));
    };
    const send=(method,body,headers={})=>handle(new Request('https://fixture.invalid/deal',{method,
      headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)}),env,transport);
    assert.equal((await send('GET')).status,200);
    assert.equal((await send('POST',{op:'list'})).status,403);
    const auth={Authorization:'Bearer fixture-admin'};
    valid=false; assert.equal((await send('POST',{op:'list'},auth)).status,403);
    valid=true; admin=false; assert.equal((await send('POST',{op:'list'},auth)).status,403);
    admin=true; pin=false; assert.equal((await send('POST',{op:'list'},auth)).status,403);
    pin=true;
    assert.equal((await send('POST',{op:'active'},auth)).status,400);
    assert.equal((await send('POST',{op:'list',padding:'x'.repeat(9000)},auth)).status,413);
    assert.equal(calls,1);
    const draft=await send('POST',{op:'save',title:'Test',actor:'forged',starts_at:'2027-01-01T01:00+07:00',
      ends_at:'2027-01-01T02:00+07:00',groups},auth);
    assert.equal(draft.status,200);
    assert.equal((await draft.json()).mode,'draft');
    assert.equal((await db.query('select actor from am_deal.events')).rows[0].actor,actor);
  } finally {await db.close();}
});
