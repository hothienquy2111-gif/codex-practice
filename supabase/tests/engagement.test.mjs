import { PGlite } from 'npm:@electric-sql/pglite@0.3.14';
import assert from 'node:assert/strict';
import { handle } from '../functions/customer-engagement/index.ts';
import { message, productUrl } from '../../assets/engagement/contact.mjs';
import { csvLine } from '../../assets/engagement/admin.mjs';

Deno.test('contact templates, URL, expiration and CSV',()=>{
  const tv={id:'t32',name:'Tivi',model:'A1',type:'Tivi mới'};
  const url=productUrl(tv.id,'/san-pham/a1.html');
  const offer={expires:100,before:9000000,sale:8800000};
  const msg=(p,source='daily_deal',now=1)=>message(p,source,offer,url,now);
  assert.match(msg(tv),/8\.800\.000đ.*200\.000đ/);
  assert.match(msg(tv),/anhminhstore.io.vn\/san-pham\/a1.html/);
  assert.doesNotMatch(msg(tv,'daily_deal',100),/000đ/);
  assert.match(msg(tv,'catalog',101),/bảo hành/);
  assert.match(msg({...tv,type:'Tivi cũ'}),/tình trạng/);
  assert.match(msg({...tv,appliance:true}),/lắp đặt/);
  assert.match(msg(tv,'tet'),/BOX Tết/);
  assert.match(msg({...tv,type:'Khác'}),/tư vấn thêm/);
  assert(csvLine(['=SUM(A1)','a"b']).includes("'=SUM"));
});

Deno.test('public write only, server enrichment, protected reports, replay and limits',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
   create table products(id text primary key,type text,size text,price text,is_active bool,category text,subcategory text,stock_status text,full_name text,model text,image text,brand text default 'Test');
   create table campaigns(id uuid default gen_random_uuid(),key text);
   create table campaign_items(campaign_id uuid,product_id text,is_active bool);
   insert into campaigns(key) values('tet_2027');
   insert into campaign_items select id,'t32',true from campaigns;
   insert into products select 't'||n,'Tivi mới',n||' inch','9000000',true,'','','available','TV','M'||n,'/test.webp','Test' from unnest(array[32,43,50,55,65]) n;
   insert into products(id,model,is_active,category,subcategory) values ('hidden','Z',false,'',''),('washer','W',true,'san-pham-gia-dinh','may-giat');
   grant select on products,campaigns,campaign_items to service_role;`);
  for(const name of ['202701010001_daily_deal_v31','202701010003_engagement'])
    await db.exec(Deno.readTextFileSync(new URL('../migrations/'+name+'.sql',import.meta.url)));
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   await assert.rejects(db.query('select * from am_engagement.events'),/permission denied/);
   await assert.rejects(db.query("select public.am_engagement_report('{}')"),/permission denied/);
   await assert.rejects(db.query("select public.am_engagement_collect('[]','')"),/permission denied/);
   await db.exec('reset role');
  }
  const actor=crypto.randomUUID();
  await db.exec('set role service_role');
  await db.query("select public.am_daily_deal_v31('auto-set',$1)",[JSON.stringify({actor,revision:1,enabled:true})]);
  const env=new Map([['SUPABASE_URL','https://test.invalid'],['SUPABASE_SERVICE_ROLE_KEY','fixture'],['SUPABASE_ANON_KEY','fixture'],['ENGAGEMENT_RATE_SALT',crypto.randomUUID()]]);
  let admin=false,pin=false;
  const transport=async(url,opts)=>{
   if(url.includes('/auth/'))return Response.json({id:actor});
   if(url.includes('/profiles?'))return Response.json([{role:admin?'admin':'customer'}]);
   if(url.includes('verify-admin-pin'))return Response.json({verified:pin});
   const args=JSON.parse(opts.body);
   const q=url.endsWith('collect')?'select public.am_engagement_collect($1,$2) v':'select public.am_engagement_report($1) v';
   const res=await db.query(q,args.batch?[JSON.stringify(args.batch),args.bucket_key]:[JSON.stringify(args.filters)]);
   return Response.json(res.rows[0].v);
  };
  const post=(body,auth=false)=>handle(new Request('https://test.invalid',{method:'POST',headers:{origin:'https://www.anhminhstore.io.vn',...(auth?{authorization:'Bearer fixture'}:{})},body:JSON.stringify(body)}),env,transport);
  const event=(id='t32',source='daily_deal',event='product_detail_view')=>({key:crypto.randomUUID(),id,event,source,device:'mobile'});
  const events=[event(),event('t32','tet','zalo_contact_click'),event('washer','search','phone_contact_click'),event('hidden'),event('unknown')];
  assert.equal((await post({events:[{...event(),phone:'forbidden'}]})).status,400);
  assert.equal((await post({events:[event('t32','search','invalid')]})).status,400);
  for(let n=0;n<2;n++)assert.equal((await post({events})).status,202);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
  const report=(tab,filters={},auth=true)=>post({op:'report',filters:{from:today,to:today,page:0,tab,...filters}},auth);
  assert.equal((await report('overview',{},false)).status,403);
  assert.equal((await report('overview')).status,403);
  admin=true;assert.equal((await report('overview')).status,403);
  pin=true;
  const rows=async(...args)=>(await (await report(...args)).json()).rows;
  assert.equal((await rows('log')).length,3);
  assert.equal((await rows('daily'))[0].model,'M32');
  assert.equal((await rows('sources')).length,3);
  assert.equal((await rows('products',{model:'M32',size:'32',brand:'Test'}))[0].views,1);
  assert.equal((await rows('overview'))[0].zalo,1);
  assert.equal((await rows('contacts',{category:'may-giat'}))[0].phone,1);
  assert.equal((await rows('log',{id:'t32'})).length,2);
  await db.exec('begin');
  for(let n=0;n<9;n++)await db.query('select public.am_engagement_collect($1,$2)',[JSON.stringify(Array(20).fill(event('hidden'))),'f'.repeat(64)]);
  assert.equal((await db.query('select public.am_engagement_collect($1,$2) v',[JSON.stringify([event()]),'f'.repeat(64)])).rows[0].v,false);
  await db.exec('rollback');
 }finally{await db.close()}
});
