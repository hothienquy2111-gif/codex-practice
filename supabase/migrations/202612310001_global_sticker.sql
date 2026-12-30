begin;
create schema am_sticker;
revoke all on schema am_sticker from public,anon,authenticated;
create table am_sticker.library (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(btrim(name)) between 1 and 80),
 webp bytea not null check (octet_length(webp) between 30 and 199999
   and substring(webp from 1 for 4)='RIFF'::bytea and substring(webp from 9 for 4)='WEBP'::bytea),
 revision uuid not null default gen_random_uuid(),
 created_at timestamptz not null default now()
);
create table am_sticker.assignment (
 scope text primary key check(scope in ('tv','home')),
 asset uuid references am_sticker.library(id) on delete restrict,
 angle int not null default 45 check(angle in (0,45)),
 revision uuid not null default gen_random_uuid()
);
insert into am_sticker.assignment(scope) values ('tv'),('home');
alter table am_sticker.library enable row level security;
alter table am_sticker.assignment enable row level security;
revoke all on all tables in schema am_sticker from public,anon,authenticated;

-- Only the PIN-verifying Edge function calls this RPC. Never expose a library URL.
create function public.am_sticker_v1(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,am_sticker as $$
declare target uuid; v uuid; image_id uuid; query_text text; page_no int; result jsonb;
begin
 if op='active' then
  return (select coalesce(jsonb_object_agg(a.scope,jsonb_build_object('angle',a.angle,
   'data',replace(encode(l.webp,'base64'),chr(10),''))),'{}'::jsonb)
   from assignment a join library l on a.asset=l.id);
 end if;
 if op='list' then
  query_text:=lower(left(coalesce(args->>'search',''),80));
  page_no:=greatest(0,least(100000,coalesce((args->>'page')::int,0)));
  select jsonb_build_object('scopes',(select jsonb_object_agg(a.scope,jsonb_build_object(
   'id',a.asset,'angle',a.angle,'revision',a.revision,'name',l.name,'version',l.revision,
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
  update assignment set asset=target,angle=(args->>'angle')::int,revision=gen_random_uuid()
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
revoke all on function public.am_sticker_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.am_sticker_v1(text,jsonb) to service_role;
commit;
