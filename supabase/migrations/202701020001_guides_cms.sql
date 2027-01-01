begin;
create schema am_guides;
revoke all on schema am_guides from public,anon,authenticated;
grant usage on schema am_guides to service_role;

create table am_guides.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=100),
  name text not null check (length(trim(name)) between 1 and 90),
  position integer not null default 0,
  archived boolean not null default false
);
insert into am_guides.categories(slug,name,position) values
  ('kinh-nghiem-mua-tivi','Kinh nghiệm mua Tivi',10),('cong-nghe-tivi','Công nghệ Tivi',20),
  ('tivi-cu-thu-doi','Tivi cũ và thu cũ đổi mới',30),('may-giat','Máy giặt',40),('tu-lanh','Tủ lạnh',50),
  ('su-dung-bao-duong','Sử dụng và bảo dưỡng',60),('sua-chua-dien-tu','Sửa chữa điện tử',70),
  ('tin-tuc-cong-nghe','Tin tức công nghệ',80);
create table am_guides.articles (
  id uuid primary key default gen_random_uuid(),
  state text not null check(state in ('draft','review','rejected','trash')),
  current_rev int not null default 0,
  live_rev int,
  first_published timestamptz,
  last_published timestamptz,
  live_slug text,
  updated_at timestamptz not null default now(),
  batch_id uuid
);
create table am_guides.routes (
  slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=100 and slug not in ('media','index','sitemap')),
  article_id uuid not null references am_guides.articles(id),
  public_once boolean not null default false
);
create table am_guides.revisions (
  article_id uuid not null references am_guides.articles(id),
  rev int not null check(rev>0),
  doc jsonb not null,
  fingerprint bytea not null,
  actor uuid,
  created_at timestamptz not null default now(),
  primary key(article_id,rev)
);
create index guides_duplicate on am_guides.revisions(fingerprint,article_id);
create table am_guides.products (
  article_id uuid not null,
  rev int not null,
  product_id text not null,
  position int not null,
  primary key(article_id,rev,product_id),
  foreign key(article_id,rev) references am_guides.revisions(article_id,rev)
);
create table am_guides.media (
  id uuid primary key,
  kind text not null check(kind='ai_illustration'),
  file_name text not null check(length(file_name) between 1 and 180),
  bytes int not null check(bytes between 16 and 199999),
  sha text not null check(sha ~ '^[0-9a-f]{64}$'),
  alt text not null default '',
  caption text not null default '',
  created_at timestamptz not null default now()
);
create table am_guides.jobs (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references am_guides.articles(id),
  rev int not null,
  slug text not null,
  action text not null check(action in ('publish','withdraw')),
  phase text not null check(phase in ('waiting','built','confirmed','cancelled')),
  target_at timestamptz not null,
  actor uuid not null,
  sha text,
  confirmed_at timestamptz,
  foreign key(article_id,rev) references am_guides.revisions(article_id,rev)
);
create unique index guides_one_active_job on am_guides.jobs(article_id) where phase in ('waiting','built');
create table am_guides.intake (
  key uuid primary key,
  digest text not null,
  result jsonb not null
);
create table am_guides.audit (
  id bigint generated always as identity primary key,
  article_id uuid,
  actor uuid,
  action text not null,
  at timestamptz not null default now()
);
do $locked$
declare t text;
begin
  foreach t in array array['categories','articles','routes','revisions','products','media','jobs','intake','audit'] loop
    execute format('alter table am_guides.%I enable row level security',t);
  end loop;
end $locked$;
revoke all on all tables in schema am_guides from public,anon,authenticated;
grant select,insert,update on all tables in schema am_guides to service_role;
grant select,usage on all sequences in schema am_guides to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('guide-assets-private','guide-assets-private',false,199999,array['image/webp']);

create function am_guides.save_revision(id uuid, expected int, payload jsonb, actor uuid, intake_id uuid default null)
returns jsonb language plpgsql set search_path='' as $$
declare
  a am_guides.articles;
  v_slug text:=payload->>'slug';
  fp bytea:=sha256(convert_to(regexp_replace(lower(payload->>'body'),'[^[:alnum:]]+','','g'),'UTF8'));
  media_id text;
  proposed jsonb;
  c uuid;
  r int;
begin
  if jsonb_typeof(payload) is distinct from 'object' or length(payload->>'title') not between 1 and 160
    or length(payload->>'body')>120000 or v_slug is null then raise exception 'Invalid document' using errcode='22023'; end if;
  if intake_id is not null and (id is not null or nullif(trim(payload->>'body'),'') is null) then
    raise exception 'Invalid intake' using errcode='22023';
  end if;
  if id is not null then
    select * into a from am_guides.articles where articles.id=save_revision.id for update;
    if not found or a.current_rev<>expected or a.state in ('trash','rejected') then raise exception 'Stale revision' using errcode='40001'; end if;
  end if;
  if nullif(trim(payload->>'body'),'') is not null then
    perform pg_advisory_xact_lock(hashtextextended(encode(fp,'hex'),34231));
    if exists(select from am_guides.revisions v join am_guides.articles x on x.id=v.article_id and x.current_rev=v.rev
      where fingerprint=fp and x.id is distinct from a.id and x.state not in ('rejected','trash')) then
        raise exception 'Duplicate content' using errcode='23505';
    end if;
  end if;
  if intake_id is not null and payload->>'category_id' is null then
    proposed:=payload->'proposed_category';
    if proposed is not null and proposed<>'null'::jsonb then
      insert into am_guides.categories(slug,name,position,archived) values(proposed->>'slug',proposed->>'name',9999,true)
      on conflict(slug) do nothing;
      select categories.id into c from am_guides.categories where slug=proposed->>'slug';
      payload:=jsonb_set(payload,'{category_id}',to_jsonb(c));
    end if;
  end if;
  if intake_id is not null then
    if jsonb_array_length(payload->'products')=0 then
      payload:=jsonb_set(payload,'{products}',coalesce((select jsonb_agg(q.id) from (
        select p.id from public.products p where p.is_active and length(trim(p.model)) between 5 and 100
          and strpos(' '||regexp_replace(lower(coalesce(payload->>'body','')),'[^[:alnum:]]+',' ','g')||' ',
            ' '||regexp_replace(lower(trim(p.model)),'[^[:alnum:]]+',' ','g')||' ')>0
          order by p.id limit 8) q),'[]'));
    end if;
    if jsonb_array_length(payload->'links')=0 then
      payload:=jsonb_set(payload,'{links}',coalesce((select jsonb_agg(jsonb_build_object('label',q.title,'url','/cam-nang/'||q.live_slug||'/')) from (
        select b.live_slug,v.doc->>'title' title from am_guides.articles b join am_guides.revisions v
          on v.article_id=b.id and v.rev=b.live_rev where length(v.doc->>'title')>=12
          and strpos(lower(payload->>'body'),lower(v.doc->>'title'))>0
          order by b.last_published desc,b.id limit 5) q),'[]'));
    end if;
  end if;
  for media_id in
    select x from unnest(array[payload->>'cover_id',payload->>'og_id']) x where x is not null
    union select (regexp_matches(coalesce(payload->>'body',''),'/cam-nang/media/([a-f0-9-]{36})[.]webp','g'))[1]
  loop
    if not exists(select from am_guides.media where media.id=media_id::uuid) then raise exception 'Unknown image' using errcode='22023'; end if;
  end loop;
  if exists(select from jsonb_array_elements_text(payload->'products') p
    where not exists(select from public.products x where x.id=p and x.is_active)) then raise exception 'Unknown product' using errcode='22023'; end if;
  if a.id is null then
    if (select count(*) from am_guides.articles where state not in ('trash','rejected'))>=500 then raise exception 'Article limit' using errcode='22023'; end if;
    insert into am_guides.articles(state,batch_id) values(case when intake_id is null then 'draft' else 'review' end,intake_id) returning * into a;
  end if;
  insert into am_guides.routes(slug,article_id) values(v_slug,a.id) on conflict(slug) do nothing;
  if not exists(select from am_guides.routes where slug=v_slug and article_id=a.id)
    then raise exception 'Duplicate slug' using errcode='23505'; end if;
  r:=a.current_rev+1;
  insert into am_guides.revisions values(a.id,r,payload,fp,actor,now());
  insert into am_guides.products select a.id,r,v.value,v.ordinality::int
    from jsonb_array_elements_text(payload->'products') with ordinality v;
  update am_guides.articles set current_rev=r,updated_at=now() where articles.id=a.id;
  insert into am_guides.audit(article_id,actor,action) values(a.id,actor,case when intake_id is null then 'save' else 'intake' end);
  return jsonb_build_object('id',a.id,'rev',r,'slug',v_slug,'state',a.state);
end $$;

create function am_guides.snapshot() returns jsonb language sql stable set search_path='' as $$
  with target as (
    select a.id,a.live_rev,a.live_slug,a.first_published,a.last_published,j.id job_id,j.action,j.rev,j.slug,j.target_at
      from am_guides.articles a left join am_guides.jobs j on j.article_id=a.id and j.phase in ('waiting','built') and j.target_at<=now()
  ), projected as (
    select id,job_id,coalesce(rev,live_rev) rev,coalesce(slug,live_slug) slug,coalesce(first_published,target_at) published_at,
       coalesce(target_at,last_published) updated_at
       from target where coalesce(action,'publish')<>'withdraw' and coalesce(rev,live_rev) is not null
  )
  select jsonb_build_object('rows',coalesce((
    select jsonb_agg(jsonb_build_object('article_id',p.id,'doc',v.doc,'category',c.name,'category_slug',c.slug,
      'published_at',p.published_at,'updated_at',p.updated_at,'job_id',p.job_id) order by p.slug)
      from projected p join am_guides.revisions v on v.article_id=p.id and v.rev=p.rev
       join am_guides.categories c on c.id=(v.doc->>'category_id')::uuid),'[]'),
    'retired',coalesce((select jsonb_agg(jsonb_build_object('slug',r.slug,'to_slug',p.slug,'job_id',
        case when t.action='withdraw' and r.slug=t.slug then t.job_id end) order by r.slug)
      from am_guides.routes r left join projected p on p.id=r.article_id join target t on t.id=r.article_id
      where r.public_once and r.slug is distinct from p.slug),'[]'));
$$;

create function public.am_guides_cms(op text,args jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  actor uuid:=(args->>'actor')::uuid;
  aid uuid:=(args->>'id')::uuid;
  a am_guides.articles;
  j am_guides.jobs;
  d jsonb;
  x jsonb;
  hits jsonb;
  skip int:=greatest(0,least(coalesce((args->>'page')::int,0),500))*25;
  batch_key uuid;
  prev am_guides.intake;
  stamp timestamptz;
begin
  if op='intake' then
    batch_key:=(args->>'key')::uuid;
    if batch_key is null or args->>'digest' is null or jsonb_typeof(args->'items') is distinct from 'array'
      or jsonb_array_length(args->'items') not between 1 and 20 then raise exception 'Invalid batch' using errcode='22023'; end if;
    perform pg_advisory_xact_lock(hashtextextended(batch_key::text,34232));
    select * into prev from am_guides.intake where intake.key=batch_key;
    if found then
      if prev.digest<>args->>'digest' then raise exception 'Batch key already used' using errcode='23505'; end if;
      return prev.result;
    end if;
    hits:='[]';
    for x in select value from jsonb_array_elements(args->'items') loop
      hits:=hits||jsonb_build_array(am_guides.save_revision(null,0,x,null,batch_key));
    end loop;
    insert into am_guides.intake values(batch_key,args->>'digest',hits);
    return hits;
  elsif op='pending' then
    return jsonb_build_object('due',exists(select from am_guides.jobs where phase in ('waiting','built') and target_at<=now()));
  elsif op='snapshot' then return am_guides.snapshot();
  elsif op='media-meta' then
    return (select to_jsonb(m) from am_guides.media m where id=aid);
  elsif op='media-add' then
    insert into am_guides.media(id,kind,file_name,bytes,sha,alt,caption) values(aid,args->>'kind',args->>'name',(args->>'bytes')::int,args->>'sha',
      left(coalesce(args->>'alt',''),240),left(coalesce(args->>'caption',''),240));
    return jsonb_build_object('id',aid);
  elsif op='media' then
    return coalesce((select jsonb_agg(to_jsonb(q)) from (select * from am_guides.media
      where strpos(lower(file_name),lower(coalesce(args->>'q','')))>0 or strpos(lower(alt),lower(coalesce(args->>'q','')))>0 or
        ((args->>'q') is null or args->>'q'='')
      order by created_at desc,id limit 25 offset skip) q),'[]');
  elsif op in ('job','built','confirm') then
    select * into j from am_guides.jobs where id=aid for update;
    if not found then raise exception 'Unknown job' using errcode='22023'; end if;
    if op='job' then return to_jsonb(j); end if;
    if op='built' and j.target_at<=now() and j.phase in ('waiting','built') and args->>'sha'~'^[0-9a-f]{64}$' then
      update am_guides.jobs set phase='built',sha=args->>'sha' where id=aid returning * into j;
      return to_jsonb(j);
    elsif op='confirm' and j.phase='built' and j.sha=args->>'sha' then
      stamp:=now();
      update am_guides.jobs set phase='confirmed',confirmed_at=stamp where id=aid;
      if j.action='publish' then
        update am_guides.articles set live_rev=j.rev,live_slug=j.slug,first_published=coalesce(first_published,j.target_at),last_published=j.target_at where id=j.article_id;
        update am_guides.routes set public_once=true where slug=j.slug and article_id=j.article_id;
      else
        update am_guides.articles set live_rev=null,live_slug=null where id=j.article_id;
      end if;
      insert into am_guides.audit(article_id,actor,action) values(j.article_id,j.actor,'confirmed:'||j.action);
      return jsonb_build_object('confirmed',stamp,'action',j.action);
    end if;
    raise exception 'Invalid job state' using errcode='40001';
  end if;

  if actor is null then raise exception 'Admin required' using errcode='42501'; end if;
  if op='categories' then
    return coalesce((select jsonb_agg(to_jsonb(c) order by position,name) from am_guides.categories c),'[]');
  elsif op='category-save' then
    if aid is null then
      insert into am_guides.categories(name,slug,position,archived)
        values(args->>'name',args->>'slug',coalesce((args->>'position')::int,0),coalesce((args->>'archived')::boolean,false));
    else
      update am_guides.categories set name=args->>'name',slug=args->>'slug',position=(args->>'position')::int,
       archived=(args->>'archived')::boolean where id=aid;
    end if;
    return jsonb_build_object('ok',true);
  elsif op='products' then
    return coalesce((select jsonb_agg(to_jsonb(q)) from (select id,model,brand,full_name from public.products where is_active
      and (strpos(lower(coalesce(model,'')),lower(coalesce(args->>'q','')))>0 or
        strpos(lower(coalesce(full_name,'')),lower(coalesce(args->>'q','')))>0) order by full_name,id limit 20) q),'[]');
  elsif op='list' then
    return (with all_rows as (
      select art.*,v.doc->>'title' title,v.doc->>'slug' slug,v.doc->>'category_id' category_id,
       pending.id job_id,pending.phase job_phase,pending.action job_action,pending.target_at
       from am_guides.articles art join am_guides.revisions v on art.id=v.article_id and art.current_rev=v.rev
       left join am_guides.jobs pending on pending.article_id=art.id and pending.phase in ('waiting','built')
    ), filtered as (
       select * from all_rows x where (nullif(args->>'state','') is null or
         (args->>'state')=x.state or (args->>'state')='live' and x.live_rev is not null or
         (args->>'state')='queued' and x.job_id is not null)
        and (nullif(args->>'category','') is null or x.category_id=args->>'category')
        and (coalesce(args->>'q','')='' or strpos(lower(title),lower(args->>'q'))>0 or strpos(lower(slug),lower(args->>'q'))>0)
        and (nullif(args->>'since','') is null or coalesce(first_published,updated_at)>=(args->>'since')::date)
        and (nullif(args->>'until','') is null or coalesce(first_published,updated_at)<(args->>'until')::date+1)
    ) select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(q)) from
       (select * from filtered order by updated_at desc,id desc limit 25 offset skip) q),'[]'),
       'count',(select count(*) from filtered),'stats',(select jsonb_build_object('all',count(*),'live',count(live_rev),
        'draft',count(*) filter(where state='draft' and live_rev is null and job_id is null),
        'queued',count(*) filter(where job_id is not null),'review',count(*) filter(where state='review'),
        'categories',(select coalesce(jsonb_object_agg(category_id,n),'{}') from
          (select category_id,count(*) n from filtered where category_id is not null group by category_id) c))
        from filtered)));
  elsif op='approve' then
    if jsonb_typeof(args->'items') is distinct from 'array' or jsonb_array_length(args->'items') not between 1 and 100 then
      raise exception 'Invalid selection' using errcode='22023'; end if;
    for x in select value from jsonb_array_elements(args->'items') order by value->>'id' loop
      update am_guides.articles set state='draft',updated_at=now()
        where id=(x->>'id')::uuid and current_rev=(x->>'rev')::int and state='review';
      if not found then raise exception 'Stale approval' using errcode='40001'; end if;
      insert into am_guides.audit(article_id,actor,action) values((x->>'id')::uuid,actor,'approved');
    end loop;
    return jsonb_build_object('approved',jsonb_array_length(args->'items'));
  elsif op='save' then
    return am_guides.save_revision(aid,coalesce((args->>'rev')::int,0),args->'doc',actor);
  end if;

  select * into a from am_guides.articles where id=aid for update;
  if not found then raise exception 'Unknown article' using errcode='22023'; end if;
  if op='get' then
    return to_jsonb(a)||jsonb_build_object('doc',(select doc from am_guides.revisions where article_id=aid and rev=a.current_rev),
      'revisions',(select jsonb_agg(to_jsonb(q) order by rev desc) from (select rev,created_at,doc->>'title' title from am_guides.revisions where article_id=aid order by rev desc limit 50) q),
      'job',(select to_jsonb(job_row) from am_guides.jobs job_row where article_id=aid and phase in ('waiting','built')));
  end if;
  if a.current_rev is distinct from (args->>'rev')::int then raise exception 'Stale revision' using errcode='40001'; end if;
  if op='cancel' then
    update am_guides.jobs set phase='cancelled' where article_id=aid and phase='waiting';
    if not found then raise exception 'Already building' using errcode='40001'; end if;
  elsif op in ('publish','withdraw') then
    if a.state<>'draft' then raise exception 'Approve first' using errcode='22023'; end if;
    if op='publish' then
      select doc into d from am_guides.revisions where article_id=aid and rev=a.current_rev;
      if coalesce(d->>'author','')='' or coalesce(d->>'description','')='' or coalesce(d->>'body','')='' or coalesce(d->>'cover_alt','')='' or
        d->>'cover_id' is null or not exists(select from am_guides.categories where id=(d->>'category_id')::uuid and not archived)
        then raise exception 'Incomplete article' using errcode='22023'; end if;
      if coalesce(jsonb_array_length(d->'sources'),0)=0 then raise exception 'Research sources required' using errcode='22023'; end if;
      perform pg_advisory_xact_lock(hashtextextended(encode(sha256(convert_to(regexp_replace(lower(d->>'body'),'[^[:alnum:]]+','','g'),'UTF8')),'hex'),34231));
      if exists(select from am_guides.revisions v join am_guides.articles b on b.id=v.article_id
        where b.id<>aid and v.fingerprint=sha256(convert_to(regexp_replace(lower(d->>'body'),'[^[:alnum:]]+','','g'),'UTF8'))
         and (v.rev=b.live_rev or exists(select from am_guides.jobs jx where jx.article_id=b.id and jx.rev=v.rev and jx.action='publish' and jx.phase in ('waiting','built'))))
       then raise exception 'Duplicate public content' using errcode='23505'; end if;
      insert into am_guides.jobs(article_id,rev,slug,action,phase,target_at,actor)
        values(aid,a.current_rev,d->>'slug','publish','waiting',greatest(now(),coalesce((args->>'at')::timestamptz,now())),actor);
    else
      if a.live_rev is null then raise exception 'Not public' using errcode='22023'; end if;
      insert into am_guides.jobs(article_id,rev,slug,action,phase,target_at,actor)
        values(aid,a.live_rev,a.live_slug,'withdraw','waiting',now(),actor);
    end if;
  elsif op='restore-revision' then
    select doc into d from am_guides.revisions where article_id=aid and rev=(args->>'from')::int;
    if not found then raise exception 'Unknown revision' using errcode='22023'; end if;
    return am_guides.save_revision(aid,a.current_rev,d,actor);
  elsif op='duplicate' then
    select doc into d from am_guides.revisions where article_id=aid and rev=a.current_rev;
    d:=d||jsonb_build_object('title',left(d->>'title',149)||' - bản sao','slug',left(d->>'slug',88)||'-'||substr(gen_random_uuid()::text,1,8),
      'canonical','','body','');
    -- Duplication copies the content without overriding the duplicate check on later edits/publish.
    hits:=am_guides.save_revision(null,0,d,actor);
    update am_guides.revisions r set doc=jsonb_set(r.doc,'{body}',v.doc->'body'),fingerprint=v.fingerprint
     from am_guides.revisions v where v.article_id=aid and v.rev=a.current_rev and r.article_id=(hits->>'id')::uuid and r.rev=1;
    return hits;
  elsif op='trash' and a.state in ('draft','review','rejected') and a.live_rev is null and
       not exists(select from am_guides.jobs where article_id=aid and phase in ('waiting','built')) then
    update am_guides.articles set state='trash',updated_at=now() where id=aid;
  elsif op='reject' and a.state='review' then
    update am_guides.articles set state='rejected',updated_at=now() where id=aid;
  elsif op='restore' and a.state in ('trash','rejected') then
    update am_guides.articles set state=case when batch_id is null then 'draft' else 'review' end,updated_at=now() where id=aid;
  else raise exception 'Invalid action for article state' using errcode='22023';
  end if;
  insert into am_guides.audit(article_id,actor,action) values(aid,actor,op);
  return jsonb_build_object('ok',true);
end $$;
revoke execute on all functions in schema am_guides from public,anon,authenticated;
revoke execute on function public.am_guides_cms(text,jsonb) from public,anon,authenticated;
grant execute on all functions in schema am_guides to service_role;
grant execute on function public.am_guides_cms(text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
