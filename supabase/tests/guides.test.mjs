import {PGlite} from 'npm:@electric-sql/pglite@0.3.14';
import assert from 'node:assert/strict';
import {handle} from '../functions/guides-cms/index.ts';
import {renderRelease,appendSitemap} from '../../scripts/guides/build.mjs';
import {slugify,normalizeArticle,renderMarkdown,SITE} from '../../assets/guides/content.mjs';
const actor='11111111-1111-4111-8111-111111111111';
const cover='22222222-2222-4222-8222-222222222222';
const key='33333333-3333-4333-8333-333333333333';
const infile=new URL('../migrations/202701020001_guides_cms.sql',import.meta.url);
const article={title:'Màn hình thử nghiệm',slug:'man-hinh-thu-nghiem',description:'Bài kiểm thử CMS',author:'Nhóm QA',
 body:'## Điểm chính\n\nDemo chỉ dùng local model TvDemo43.\n\n<script>alert(1)</script>\n\n| Cột | Nội dung |\n| --- | --- |\n| A | B |',
 cover_id:cover,cover_alt:'Ảnh minh họa local',sources:[{label:'Tài liệu đối chiếu',url:'https://example.com/reference'}]};

Deno.test('escaped Markdown, stable headings and CSP-safe links',()=>{
 assert.equal(slugify('Điện tử Anh Minh'), 'dien-tu-anh-minh');
 assert.throws(()=>normalizeArticle({...article,canonical:'https://example.com/other'}));
 const {html,toc}=renderMarkdown('## Đọc thử\n## Đọc thử\n[Click](javascript:alert(1))\n<script>danger</script>\n'+article.body);
 assert.deepEqual(toc.slice(0,2).map(x=>x.id),['m-doc-thu','m-doc-thu-2']);
 assert(!html.includes('href="javascript'));
 assert(!html.includes('<script>'));
 assert(html.includes('&lt;script&gt;'));
 assert(html.includes('<table>'));
 assert.throws(()=>normalizeArticle({...article,links:[{label:'Không',url:'//example.com'}]}));
});

Deno.test('AI staging → Admin approval → build evidence → public → withdraw and restore',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema storage;
   create table storage.buckets(id text primary key,name text,public bool,file_size_limit int,allowed_mime_types text[]);
   create table public.products(id text primary key,model text,brand text,full_name text,is_active bool);
   insert into products values('local-tv','TvDemo43','Local','Local title',true);
   grant select on products to service_role;`);
  await db.exec(Deno.readTextFileSync(infile));
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role);
   await assert.rejects(db.query("select public.am_guides_cms('snapshot','{}')"),/permission denied/);
   await assert.rejects(db.query('select * from am_guides.revisions'),/permission denied/);
   await db.exec('reset role');
  }
  await db.exec('set role service_role');
  const call=async(op,args={})=>(await db.query('select public.am_guides_cms($1,$2) v',[op,JSON.stringify(args)])).rows[0].v;
  await call('media-add',{id:cover,kind:'ai_illustration',name:'fixture.webp',bytes:1024,sha:'0'.repeat(64)});
  const categories=await call('categories',{actor});
  assert.equal(categories.length,8);
  const category_id=categories[0].id;
  const d=normalizeArticle({...article,category_id});
  const env=new Map([['SUPABASE_URL','https://fixture.invalid'],['SUPABASE_SERVICE_ROLE_KEY','fixture-service'],['SUPABASE_ANON_KEY','fixture-anon'],
   ['GUIDES_INGEST_SECRET','i'.repeat(40)],['GUIDES_WORKER_SECRET','w'.repeat(40)]]);
  let admin=false,pin=false,publicFiles=null;
  const media=new Map();
  const send=async(u,opts)=>{
   const p=new URL(u).pathname;
   if(p==='/auth/v1/user')return Response.json({id:actor});
   if(p==='/rest/v1/profiles')return Response.json([{role:admin?'admin':'staff'}]);
   if(p==='/functions/v1/verify-admin-pin')return Response.json({verified:pin});
   if(p.startsWith('/storage/v1/object/')){
    if(opts.method==='POST'){media.set(p,opts.body);return Response.json({key:p}, {status:201});}
    if(opts.method==='DELETE'){media.delete(p);return Response.json({});}
    return media.has(p)?new Response(media.get(p),{headers:{'content-type':'image/webp'}}):new Response(null,{status:404});
   }
   if(p==='/rest/v1/rpc/am_guides_cms'){
    assert.equal(opts.headers.Authorization,'Bearer fixture-service');
    const {op,args}=JSON.parse(opts.body);
    try{return Response.json(await call(op,args));}
    catch(error){
     if(!['22023','23505','40001'].includes(error.code)) console.error(error.code,error.message);
     return Response.json({code:error.code,message:error.message},{status:400});
    }
   }
   let file=p.slice(1);if(file.endsWith('/'))file+='index.html';
   if(publicFiles?.has(file))return new Response(publicFiles.get(file),{headers:{'content-type':file.endsWith('.xml')?'application/xml':'text/html'}});
   return new Response(null,{status:404});
  };
  const edge=(op,args={},headers={})=>handle(new Request('https://fixture.invalid/cms',{method:'POST',headers,
   body:JSON.stringify({...args,op})}),env,send);
  const signed={Authorization:'Bearer fixture-account',Origin:SITE};
  const intake={'x-guides-ingest':'i'.repeat(40)},worker={'x-guides-worker':'w'.repeat(40)};
  assert.equal((await edge('list')).status,403);
  assert.equal((await edge('list',{},signed)).status,403);
  admin=true;
  assert.equal((await edge('list',{},signed)).status,403);
  pin=true;
  assert.equal((await edge('snapshot',{},signed)).status,403);
  assert.equal((await edge('pending',{},intake)).status,403);
  assert.deepEqual(await (await edge('pending',{},worker)).json(),{due:false});
  assert.equal((await edge('approve',{items:[]},intake)).status,403);
  assert.equal((await edge('intake',{key,items:[d]},{...intake,Origin:SITE})).status,403);
  assert.equal((await edge('upload',{name:'fake',data:btoa('not a webp')},intake)).status,422);
  const webp=Deno.readFileSync(new URL('../../assets/v3/banners/repair.webp',import.meta.url));
  const image=btoa(Array.from(webp,b=>String.fromCharCode(b)).join(''));
  assert.equal((await edge('upload',{name:'catalog.webp',kind:'catalog',data:image},intake)).status,422);
  const upload=await edge('upload',{kind:'ai_illustration',name:'demo.webp',alt:'Ảnh thử',data:image},intake);
  assert.equal(upload.status,201);
  assert.equal(media.size,1);
  const newImage=(await upload.json()).id;
  const reuse=await edge('upload',{kind:'ai_illustration',name:'reused.webp',data:image},intake);
  assert.equal(reuse.status,200);
  assert.equal((await reuse.json()).id,newImage);
  assert.equal(media.size,1);
  assert.equal((await edge('read-image',{id:newImage},intake)).status,403);
  assert.equal((await edge('read-image',{id:newImage},signed)).status,200);
  const batch=await edge('intake',{key,items:[d,{...d,title:'Kiểm thử gia dụng',category_id:null,category_proposal:'Gia dụng thử',slug:'gia-dung-thu',body:'Nội dung riêng cho gia dụng.',cover_id:newImage}]},intake);
  assert.equal(batch.status,200,await batch.clone().text());
  const batchRows=await batch.json(),{id,rev}=batchRows[0];
  assert.equal(batchRows.length,2);
  assert.deepEqual(await (await edge('intake',{key,items:[d,{...d,title:'Kiểm thử gia dụng',category_id:null,category_proposal:'Gia dụng thử',slug:'gia-dung-thu',body:'Nội dung riêng cho gia dụng.',cover_id:newImage}]},intake)).json(),batchRows);
  assert.equal((await edge('intake',{key,items:[d]},intake)).status,409);
  assert.equal((await edge('intake',{key:crypto.randomUUID(),items:[{...d,slug:'duplicate-content'}]},intake)).status,409);
  assert.equal((await call('snapshot')).rows.length,0);
  const saved=await (await edge('get',{id},signed)).json();
  assert.deepEqual(saved.doc.products,['local-tv']);
  assert.equal((await edge('publish',{id,rev},signed)).status,422);
  assert.equal((await edge('approve',{items:batchRows.map(({id,rev})=>({id,rev}))},signed)).status,200);
  assert.equal((await edge('approve',{items:[{id,rev}]},signed)).status,409);
  const duplic=await edge('duplicate',{id,rev},signed);
  assert.equal(duplic.status,200,await duplic.clone().text());
  assert.equal((await edge('publish',{id,rev,at:'2099-03-01T00:00:00+07:00'},signed)).status,200);
  assert.equal((await call('snapshot')).rows.length,0);
  assert.deepEqual(await call('pending'),{due:false});
  assert.equal((await edge('cancel',{id,rev},signed)).status,200);
  assert.equal((await edge('publish',{id,rev},signed)).status,200);
  assert.deepEqual(await (await edge('pending',{},worker)).json(),{due:true});
  const snapshot=await (await edge('snapshot',{},worker)).json(), stage=renderRelease(snapshot);
  const receipt=stage.receipts[0];
  assert.equal(stage.receipts.length,1);
  assert.match(stage.files.get('cam-nang/man-hinh-thu-nghiem/index.html'),/<h1>Màn hình thử nghiệm<\/h1>/);
  assert.match(stage.files.get('cam-nang/sitemap.xml'),/man-hinh-thu-nghiem/);
  assert.match(appendSitemap('<sitemapindex xmlns="x"></sitemapindex>'),/cam-nang\/sitemap.xml/);
  assert.equal((await edge('confirm',{id:receipt.id},worker)).status,409);
  assert.equal((await edge('built',receipt,worker)).status,200);
  assert.equal((await call('get',{actor,id})).live_rev,null);
  assert.equal((await edge('confirm',{id:receipt.id},worker)).status,409);
  publicFiles=stage.files;
  assert.equal((await edge('confirm',{id:receipt.id},worker)).status,200);
  assert.deepEqual(await call('pending'),{due:false});
  assert.equal((await call('get',{actor,id})).live_rev,1);
  const copied=await duplic.json();
  assert.equal((await edge('publish',{id:copied.id,rev:1},signed)).status,409);
  const edited=await edge('save',{id,rev,doc:{...saved.doc,slug:'man-hinh-doi-slug',body:saved.doc.body+'\n\nNội dung cập nhật.'}},signed);
  assert.equal(edited.status,200,await edited.clone().text());
  assert.equal((await edge('publish',{id,rev},signed)).status,409);
  assert.equal((await edge('publish',{id,rev:2},signed)).status,200);
  const rename=renderRelease(await call('snapshot'));
  assert.match(rename.files.get('cam-nang/man-hinh-thu-nghiem/index.html'),/noindex/);
  assert.match(rename.files.get('cam-nang/man-hinh-thu-nghiem/index.html'),/man-hinh-doi-slug/);
  assert(!rename.files.get('cam-nang/sitemap.xml').includes('man-hinh-thu-nghiem'));
  await edge('built',rename.receipts[0],worker);
  publicFiles=rename.files;
  assert.equal((await edge('confirm',{id:rename.receipts[0].id},worker)).status,200);
  assert.equal((await edge('withdraw',{id,rev:2},signed)).status,200);
  const retired=renderRelease(await call('snapshot'));
  assert.equal(retired.receipts.length,1);
  assert(!retired.files.get('cam-nang/sitemap.xml').includes('man-hinh-doi-slug'));
  await edge('built',retired.receipts[0],worker);publicFiles=retired.files;
  assert.equal((await edge('confirm',{id:retired.receipts[0].id},worker)).status,200);
  const restored=await edge('restore-revision',{id,rev:2,from:1},signed);
  assert.equal(restored.status,409,'Cannot restore to an identical body in another draft');
  assert.equal((await edge('trash',{id:copied.id,rev:1},signed)).status,200);
  assert.equal((await edge('restore-revision',{id,rev:2,from:1},signed)).status,200);
  assert.equal((await edge('trash',{id,rev:3},signed)).status,200);
  assert.equal((await edge('restore',{id,rev:3},signed)).status,200);
  assert.equal((await call('get',{id,actor})).live_rev,null);
  assert.equal((await (await edge('list',{},signed)).json()).count,3);
 }finally{await db.close()}
});
