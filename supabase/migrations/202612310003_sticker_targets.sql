begin;
set local lock_timeout='3s';
-- NULL asset is an explicit opt-out, different from inheriting a scope.
create table am_sticker.product_override (
 product_id text primary key,
 scope text not null references am_sticker.assignment(scope),
 asset uuid references am_sticker.library(id),
 angle int not null check(angle between -180 and 180),
 x smallint not null check(x between 0 and 100),
 y smallint not null check(y between 0 and 100),
 scale smallint not null check(scale between 10 and 65)
);
alter table am_sticker.product_override enable row level security;
revoke all on am_sticker.product_override from public,anon,authenticated;

-- Retain the existing RPC owner, grants, selection lock and optimistic revision.
create or replace function public.am_sticker_v1(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,am_sticker as $$
declare target uuid; v uuid; image_id uuid; query_text text; page_no int; result jsonb;
 stream text; cfg jsonb; ids text[]; updated int;
begin
 if op='active' then
  select coalesce(jsonb_object_agg(a.scope,jsonb_build_object('angle',a.angle,'x',a.x,'y',a.y,'scale',a.scale,
   'data',replace(encode(l.webp,'base64'),chr(10),''))),'{}'::jsonb)
   into result from assignment a join library l on a.asset=l.id;
  -- Only disclose active product IDs. Encode each override image once.
  with visible as (
   select o.* from product_override o join public.products p on p.id=o.product_id and p.is_active
   where o.scope=case when p.category='san-pham-gia-dinh' or coalesce(p.subcategory,'')<>'' then 'home' else 'tv' end
  )
  select result || case when exists(select from visible) then jsonb_build_object(
   'items',(select jsonb_object_agg(product_id,to_jsonb(entry)-'product_id') from visible entry),
   'images',(select jsonb_object_agg(id,replace(encode(webp,'base64'),chr(10),'')) from library
     where id in (select asset from visible))) else '{}'::jsonb end into result;
  return result;
 end if;
 if op='list' then
  query_text:=lower(left(coalesce(args->>'search',''),80));
  page_no:=greatest(0,least(100000,coalesce((args->>'page')::int,0)));
  select jsonb_build_object('scopes',(select jsonb_object_agg(a.scope,jsonb_build_object(
   'id',a.asset,'angle',a.angle,'x',a.x,'y',a.y,'scale',a.scale,'revision',a.revision,'name',l.name,'version',l.revision,
   'data',replace(encode(l.webp,'base64'),chr(10),''))) from assignment a left join library l on a.asset=l.id),
   'items',coalesce((select jsonb_object_agg(o.product_id,jsonb_build_object('asset',o.asset,'scope',o.scope,'name',l.name,
     'angle',o.angle,'x',o.x,'y',o.y,'scale',o.scale)) from product_override o left join library l on o.asset=l.id),'{}'::jsonb),
   'total',(select count(*) from library where strpos(lower(name),query_text)>0),
   'rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'version',revision,
   'data',replace(encode(webp,'base64'),chr(10),'')) order by created_at desc,id)
   from (select * from library where strpos(lower(name),query_text)>0 order by created_at desc,id limit 8 offset page_no*8) page),'[]'::jsonb))
   into result;
  return result;
 end if;
 target:=(args->>'id')::uuid;
 if op='add' then
  insert into library(name,webp) values(btrim(args->>'name'),decode(args->>'data','base64')) returning id into image_id;
  return jsonb_build_object('id',image_id);
 end if;
 if target is not null then
  select revision into v from library where id=target for update;
  if v is null or v is distinct from (args->>'version')::uuid then raise exception 'STALE';end if;
 end if;
 if op='batch' then
  if not args ? 'id' or jsonb_typeof(args->'groups') is distinct from 'object'
    or args->'groups'='{}'::jsonb or (args->'groups')-'tv'-'home'<>'{}'::jsonb then raise exception 'INVALID';end if;
  -- Same lock order for both streams. A stale revision or invalid ID aborts the entire RPC.
  foreach stream in array array['tv','home'] loop
   if not (args->'groups') ? stream then continue;end if;
   cfg:=args->'groups'->stream;
   if jsonb_typeof(cfg->'ids') is distinct from 'array' then raise exception 'INVALID';end if;
   select array_agg(value) into ids from jsonb_array_elements_text(cfg->'ids');
   if ids is null then raise exception 'INVALID';end if;
   update assignment set revision=gen_random_uuid()
    where scope=stream and revision=(cfg->>'revision')::uuid;
   if not found then raise exception 'STALE';end if;
   insert into product_override(product_id,scope,asset,angle,x,y,scale)
    select p.id,stream,target,(cfg->>'angle')::int,(cfg->>'x')::int,(cfg->>'y')::int,(cfg->>'scale')::int
    from public.products p where p.id=any(ids) and p.is_active
     and stream=case when p.category='san-pham-gia-dinh' or coalesce(p.subcategory,'')<>'' then 'home' else 'tv' end
    order by p.id
    on conflict(product_id) do update set scope=excluded.scope,asset=excluded.asset,
     angle=excluded.angle,x=excluded.x,y=excluded.y,scale=excluded.scale;
   get diagnostics updated=row_count;
   if updated<>cardinality(ids) then raise exception 'INVALID_PRODUCT';end if;
  end loop;
 elsif op='apply' then
  update assignment set asset=target,angle=(args->>'angle')::int,
   x=coalesce((args->>'x')::int,x), y=coalesce((args->>'y')::int,y),
   scale=coalesce((args->>'scale')::int,scale),revision=gen_random_uuid()
   where scope=args->>'scope' and revision=(args->>'revision')::uuid;
  if not found then raise exception 'STALE';end if;
  delete from product_override where scope=args->>'scope';
 elsif target is null then raise exception 'INVALID';
 elsif op='rename' then
  update library set name=btrim(args->>'name'),revision=gen_random_uuid() where id=target;
 elsif op in ('delete','replace') then
  if exists(select from assignment where asset=target) or exists(select from product_override where asset=target) then raise exception 'IN_USE';end if;
  if op='delete' then delete from library where id=target;
  else update library set webp=decode(args->>'data','base64'),revision=gen_random_uuid() where id=target;
  end if;
 else raise exception 'INVALID';end if;
 return '{"ok":true}';
end $$;
commit;
