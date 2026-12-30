begin;
set local lock_timeout='3s';
alter table am_sticker.assignment
 drop constraint assignment_angle_check,
 add constraint assignment_angle_check check (angle between -180 and 180),
 add column x smallint not null default 100 check (x between 0 and 100),
 add column y smallint not null default 0 check (y between 0 and 100),
 add column scale smallint not null default 26 check (scale between 10 and 65);

-- Retain the existing RPC owner, grants, selection lock and optimistic revision.
create or replace function public.am_sticker_v1(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,am_sticker as $$
declare target uuid; v uuid; image_id uuid; query_text text; page_no int; result jsonb;
begin
 if op='active' then
  return (select coalesce(jsonb_object_agg(a.scope,jsonb_build_object('angle',a.angle,'x',a.x,'y',a.y,'scale',a.scale,
   'data',replace(encode(l.webp,'base64'),chr(10),''))),'{}'::jsonb)
   from assignment a join library l on a.asset=l.id);
 end if;
 if op='list' then
  query_text:=lower(left(coalesce(args->>'search',''),80));
  page_no:=greatest(0,least(100000,coalesce((args->>'page')::int,0)));
  select jsonb_build_object('scopes',(select jsonb_object_agg(a.scope,jsonb_build_object(
   'id',a.asset,'angle',a.angle,'x',a.x,'y',a.y,'scale',a.scale,'revision',a.revision,'name',l.name,'version',l.revision,
   'data',replace(encode(l.webp,'base64'),chr(10),''))) from assignment a left join library l on a.asset=l.id),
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
 if op='apply' then
  update assignment set asset=target,angle=(args->>'angle')::int,
   x=coalesce((args->>'x')::int,x), y=coalesce((args->>'y')::int,y),
   scale=coalesce((args->>'scale')::int,scale),revision=gen_random_uuid()
   where scope=args->>'scope' and revision=(args->>'revision')::uuid;
  if not found then raise exception 'STALE';end if;
 elsif target is null then raise exception 'INVALID';
 elsif op='rename' then
  update library set name=btrim(args->>'name'),revision=gen_random_uuid() where id=target;
 elsif op in ('delete','replace') then
  if exists(select from assignment where asset=target) then raise exception 'IN_USE';end if;
  if op='delete' then delete from library where id=target;
  else update library set webp=decode(args->>'data','base64'),revision=gen_random_uuid() where id=target;
  end if;
 else raise exception 'INVALID';end if;
 return '{"ok":true}';
end $$;
commit;
