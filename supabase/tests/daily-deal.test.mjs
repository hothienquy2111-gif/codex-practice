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
    assert.equal((await send('POST',{op:'auto-set',revision:1,enabled:true},auth)).status,403);
    pin=true;
    assert.equal((await send('POST',{op:'roll',at_time:'2090-01-01'},auth)).status,400);
    assert.equal((await send('POST',{op:'auto-set',revision:1,enabled:'false'},auth)).status,400);
    assert.equal((await send('POST',{op:'active'},auth)).status,400);
    assert.equal((await send('POST',{op:'list',padding:'x'.repeat(9000)},auth)).status,413);
    assert.equal(calls,1);
    const draft=await send('POST',{op:'save',title:'Test',actor:'forged',starts_at:'2027-01-01T01:00+07:00',
      ends_at:'2027-01-01T02:00+07:00',groups},auth);
    assert.equal(draft.status,200);
    assert.equal((await draft.json()).mode,'draft');
    assert.equal((await db.query('select actor from am_deal.events')).rows[0].actor,actor);
    const enable=await send('POST',{op:'auto-set',enabled:true,revision:1,at_time:'2090-01-01',actor:'forged'},auth);
    assert.equal(enable.status,200);
    const data=await (await send('GET')).json();
    assert.equal(data.campaign.groups.length,5);
    assert.deepEqual(Object.keys(data).sort(),['campaign','now']);
    assert.equal((await db.query("select actor from am_deal.events where action='auto-set'")).rows[0].actor,actor);
    assert.equal((await db.query("select day=(now() at time zone 'Asia/Ho_Chi_Minh')::date ok from am_deal.runs")).rows[0].ok,true);
  } finally {await db.close();}
});

Deno.test('Auto Mode: 30 Vietnam midnights, repeat jobs, rotation, stock changes, rollback and intervention',async()=>{
  const db=await setup();
  const run=async time=>(await db.query('select am_deal.roll($1) status',[time])).rows[0].status;
  const rows=async sql=>(await db.query(sql)).rows;
  const control=(op,revision,fields)=>rpc(db,op,{actor,revision,...fields});
  try {
    for(const role of ['anon','authenticated']) {
      await db.exec('set role '+role);
      await assert.rejects(run('2090-01-01'),/permission denied/);
      await assert.rejects(rows('select * from am_deal.automation'),/permission denied/);
      await db.exec('reset role');
    }
    for(const size of display) {
      for(const suffix of ['B','C']) {
        const id='t'+size+suffix;
        await db.query("insert into products values($1,'Tivi mới',$2,'7.000.000đ',true,'','','available',$1,$1,'/x.webp')",[id,size+' inch']);
      }
    }
    await db.exec("insert into products values('stop','Tivi mới','43 inch','5.000.000đ',true,'','','discontinued','Stop','Stop','/x.webp')");
    const baseline=await rows('select * from products order by id');
    const start=Date.parse('2090-02-01T00:00:00+07:00');
    const time=i=>new Date(start+i*86400000).toISOString();
    await db.exec('set role service_role');
    assert.equal(await run(time(0)),'off');
    assert.equal((await rpc(db,'auto-state',{actor})).enabled,false);
    await control('exclude',1,{model:'t32C'});
    await assert.rejects(control('auto-set',1,{enabled:true}),/stale revision/);
    await control('auto-set',2,{enabled:true});
    const live=(await rpc(db,'active')).campaign;
    assert.equal(live.groups.filter(g=>g.item).length,5);
    const today=(await rpc(db,'list',{actor}))[0];
    const day=(await rpc(db,'models',ref(today)))[0].day;
    const slot=(await rpc(db,'preview',{...ref(today),day}))[0];
    const alt=slot.options.find(x=>x.id!==slot.item.id);
    const swap=await rpc(db,'replace',{...ref(today),day,size:32,product_id:alt.id});
    assert.equal((await rpc(db,'active')).campaign.groups[0].item.id,alt.id);
    await rpc(db,'toggle',{...ref(swap),day,size:32});
    const changed=(await rpc(db,'auto-state',{actor})).rotation.history.filter(p=>p.size===32);
    assert.deepEqual(changed.map(p=>p.model),[slot.item.model.toUpperCase(),alt.model.toUpperCase()]);
    assert.equal((await rpc(db,'active')).campaign.groups[0].item,null);
    await control('auto-set',3,{enabled:false});
    assert.equal((await rpc(db,'active')).campaign,null);
    await control('auto-set',4,{enabled:true});
    assert.equal((await rpc(db,'active')).campaign.id,today.id);
    assert.equal((await rpc(db,'active')).campaign.groups[0].item,null);
    // Pin the clock only on the private SQL job, never in the public RPC.
    const seen=new Map();
    for(let i=0;i<30;i++) {
      assert.equal(await run(time(i)),'published');
      assert.equal(await run(new Date(start+(i+1)*86400000-1).toISOString()),'already');
      const [entry]=await rows("select c.*,am_deal.offers(c,r.day,false) offers from am_deal.runs r join am_deal.campaigns c on c.id=r.campaign_id order by r.day desc limit 1");
      assert.equal(+entry.starts_at,start+i*86400000);
      assert.equal(+entry.ends_at,start+(i+1)*86400000);
      assert.deepEqual(entry.groups,groups);
      assert.deepEqual(entry.offers.map(g=>g.size),display);
      assert.equal(new Set(entry.offers.map(g=>g.item.id)).size,5);
      for(const {item,size,discount} of entry.offers) {
        assert.match(item.id,new RegExp('^t'+size+'[BC]?$'));
        assert.notEqual(item.id,'t32C');
        assert.notEqual(item.id,seen.get(size));
        seen.set(size,item.id);
        assert.equal(item.before-item.sale,discount);
      }
    }
    assert.equal((await rows('select * from am_deal.campaigns')).length,31);
    assert.equal((await rows('select * from am_deal.picks')).length,155);
    assert.equal((await rows('select * from am_deal.runs')).length,31);
    assert.deepEqual(await rows('select * from products order by id'),baseline);
    await db.exec("reset role; update products set is_active=false where size='65 inch'; set role service_role");
    assert.equal(await run(time(30)),'missing');
    assert.equal((await rows('select * from am_deal.campaigns')).length,31);
    await db.exec("reset role; insert into products values('fresh','Tivi mới','65 inch','6.500.000đ',true,'','','available','Fresh','Fresh','/x.webp'); set role service_role");
    // A newly published TV cannot backfill a failed size until the next Vietnam midnight.
    assert.equal(await run(new Date(start+30*86400000+300000).toISOString()),'already');
    assert.equal(await run(time(31)),'published');
    const [last]=await rows('select * from am_deal.runs order by day desc limit 1');
    assert.equal(last.attempts,1);
    assert.equal((await rpc(db,'models',{actor,id:last.campaign_id}))[4].product_id,'fresh');
    await control('include',5,{model:'T32C'});
    assert.deepEqual((await rpc(db,'auto-state',{actor})).excluded,[]);
    await db.exec('begin');
    assert.equal(await run(time(32)),'published');
    await db.exec('rollback');
    assert.equal((await rows('select * from am_deal.campaigns')).length,32);
  } finally {await db.close();}
});

Deno.test('90 Vietnam midnights: rolling seven days, new releases, LRU fallback, history and coverage', async()=>{
  const db=await setup();
  try {
    await db.exec(`update am_deal.automation set enabled=true;
      insert into products
      select model,'Tivi mới',s||' inch','5000000',true,'','','available',model,model,'/x.webp'
        from unnest(array[32,43,50,55,65]) s cross join generate_series(1,7) n
        cross join lateral (select 'm'||s||'-'||n model) t where s<>32 or n<=2;
      insert into products values ('duplicate','Tivi mới','32 inch','5000000',true,'','','available','Duplicate',' T32 ','/x.webp');
      set role service_role`);
    const [row]=(await db.query("select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text d")).rows;
    const start=Date.parse(row.d+'T00:00:00+07:00')-89*86400000;
    const seen=new Map();
    for(let i=0;i<90;i++){
      const time=new Date(start+i*86400000).toISOString();
      const roll=async()=> (await db.query('select am_deal.roll($1) status',[time])).rows[0].status;
      assert.equal(await roll(),'published');
      const read=async()=> (await db.query(`select p.size,upper(trim(p.model)) model,p.product_id,c.groups
        from am_deal.picks p join am_deal.campaigns c on c.id=p.campaign_id
        where c.starts_at=$1 order by size`,[time])).rows;
      const picks=await read();
      assert.deepEqual(picks.map(p=>p.size),display);
      if(i===39)await db.exec("reset role;insert into products values('new','Tivi mới','55 inch','7900000',true,'','','available','Fresh','Fresh','/x.webp');set role service_role");
      assert.equal(await roll(),'already');
      assert.deepEqual(await read(),picks);
      for(const {size,model,groups:actual} of picks){
        assert.deepEqual(actual,groups);
        assert.match(model,new RegExp('^(T'+size+'|M'+size+'-[1-7]'+(size===55?'|FRESH':'')+')$'));
        if(i===40&&size===55)assert.equal(model,'FRESH');
        if(i<(size===32?3:8))assert(!seen.has(model));
        if(seen.has(model))assert(i-seen.get(model)>=(size===32?3:7));
        if(size===32&&i>=3)assert.equal(i-seen.get(model),3);
        seen.set(model,i);
      }
    }
    const {rotation}=await rpc(db,'auto-state',{actor});
    assert.deepEqual(rotation.sizes.map(r=>r.eligible),[3,8,8,9,8]);
    assert.deepEqual(rotation.sizes.map(r=>r.exceptions),[87,0,0,0,0]);
    assert(rotation.sizes.every(r=>r.never===0&&r.coverage===100&&r.used===r.eligible));
    assert.equal(rotation.history.length,450);
    assert.equal(rotation.history.filter(x=>x.reason==='shortage').length,87);
    assert.equal(rotation.models.length,36);
    for(const m of rotation.models)
      assert.equal(m.last_seen,new Date(start+(seen.get(m.model)+1)*86400000-1).toISOString().slice(0,10));
    const first=(await rpc(db,'active')).campaign;
    assert.deepEqual((await rpc(db,'active')).campaign,first);
    assert(!('rotation' in first));
    assert.equal((await db.query('select * from am_deal.runs')).rows.length,90);
  } finally {await db.close()}
});

Deno.test('Scheduler isolates failures, retries once recovered, respects manual reservations and stops',async()=>{
  const db=await setup();
  try {
    const run=async time=>(await db.query('select am_deal.roll($1) status',[time])).rows[0].status;
    const script=Deno.readTextFileSync(new URL('../daily-deal-cron.sql',import.meta.url));
    await assert.rejects(db.exec(script),/Supabase Cron is not installed/);
    await db.exec('rollback');
    const control=await rpc(db,'auto-set',{actor,enabled:true,revision:1});
    const manual=await rpc(db,'save',{actor,title:'Reserved',groups,starts_at:'2090-04-03T12:00+07:00',ends_at:'2090-04-03T17:00+07:00'});
    await rpc(db,'activate',ref(manual));
    assert.equal(await run('2090-04-03T00:00+07:00'),'reserved');
    await db.exec('revoke insert on am_deal.picks from service_role;set role service_role');
    assert.equal(await run('2090-04-04T00:00+07:00'),'error');
    assert(!('retry_pool' in (await rpc(db,'auto-state',{actor})).runs[0]));
    await db.exec("reset role;insert into products values('late','Tivi mới','32 inch','4000000',true,'','','available','Late','Late','/x.webp');set role service_role");
    assert.equal((await db.query('select count(*)::int n from am_deal.campaigns')).rows[0].n,2);
    await db.exec('reset role;grant insert on am_deal.picks to service_role;set role service_role');
    const recovery=script.split('$job$')[3].replaceAll('statement_timestamp()', "timestamptz '2090-04-04T00:01+07:00'");
    assert.equal((await db.query(recovery)).rows[0].roll,'published');
    assert.equal((await db.query(recovery)).rows.length,0);
    const log=(await rpc(db,'auto-state',{actor})).runs[0];
    assert.equal((await rpc(db,'models',{actor,id:log.campaign_id}))[0].product_id,'t32');
    assert.equal(log.attempts,2);
    assert.match(log.last_error,/42501/);
    await rpc(db,'auto-set',{actor,enabled:false,revision:control.revision});
    assert.equal(await run('2090-04-05T00:00+07:00'),'off');
  } finally {await db.close();}
});
