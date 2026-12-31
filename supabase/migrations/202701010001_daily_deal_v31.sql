-- Local/owner review only. No campaigns are seeded or activated.
begin;
create schema am_deal;
revoke all on schema am_deal from public, anon, authenticated;
grant usage on schema am_deal to service_role;

create function am_deal.valid_groups(groups jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare g jsonb; sizes int[] := '{}'; s int; d bigint;
begin
  if jsonb_typeof(groups) is distinct from 'array' then return false; end if;
  if jsonb_array_length(groups) <> 5 then return false; end if;
  for g in select value from jsonb_array_elements(groups) loop
    if jsonb_typeof(g->'size') is distinct from 'number'
      or jsonb_typeof(g->'discount') is distinct from 'number'
      or g->>'size' !~ '^[0-9]{2,3}$'
      or g->>'discount' !~ '^[1-9][0-9]{0,8}$' then return false; end if;
    s := (g->>'size')::int; d := (g->>'discount')::bigint;
    if s not between 15 and 200 or s = any(sizes) or d <= 0 then return false; end if;
    sizes := array_append(sizes,s);
  end loop;
  return true;
end $$;

create table am_deal.campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  groups jsonb not null check (am_deal.valid_groups(groups)),
  mode text not null default 'draft' check (mode in ('draft','enabled','paused','ended')),
  revision int not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&) where (mode = 'enabled')
);
create table am_deal.events (
  id bigint generated always as identity primary key,
  campaign_id uuid not null,
  actor uuid not null,
  action text not null,
  before_state jsonb,
  after_state jsonb,
  at timestamptz not null default now()
);
create index deal_events_campaign on am_deal.events (campaign_id, id desc);
alter table am_deal.campaigns enable row level security;
alter table am_deal.events enable row level security;
revoke all on all tables in schema am_deal from public, anon, authenticated, service_role;
grant select, insert, update, delete on am_deal.campaigns to service_role;
grant select, insert on am_deal.events to service_role;

-- Same group calculation drives both Admin preview and public offers.
create function am_deal.offers(groups jsonb, selected_size int, detail boolean) returns jsonb
language sql stable set search_path = '' as $$
  with tv as (
    select p.id, p.full_name, p.model, p.image,
      regexp_match(trim(p.size), '(?i)^([0-9]{2,3})\s*(inch|in|")?$') as inches,
      regexp_replace(trim(p.price), '(?i)\s*(đ|₫|VND)$', '') as price_text
    from public.products p
    where p.is_active
      and lower(trim(p.type)) in ('tivi mới','tv mới','mới','new','tivi moi','tv moi')
      and coalesce(to_jsonb(p)->>'category','') not in ('san-pham-gia-dinh')
      and coalesce(to_jsonb(p)->>'subcategory','') = ''
      and lower(trim(coalesce(to_jsonb(p)->>'stock_status',''))) not in ('sold','hidden','coming_soon')
  ), priced as (
    select id, full_name, model, image, (inches[1])::int as size,
      case when price_text ~ '^([0-9]{1,10}|[0-9]{1,3}(\.[0-9]{3}){1,3})$'
        then replace(price_text,'.','')::bigint end as price
    from tv where inches is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object('size',grp.size,'discount',grp.discount,
    'count',coalesce(o.count,0),'first',o.items->0,
    'items',case when detail or selected_size = grp.size then coalesce(o.items,'[]') end)
    order by grp.size),'[]')
  from jsonb_to_recordset(groups) as grp(size int, discount bigint)
  left join lateral (
    select count(*) as count, jsonb_agg(
      jsonb_build_object('id',p.id,'name',p.full_name,'model',p.model,'image',p.image,
        'before',p.price,'sale',p.price-grp.discount,
        'percent',round(100.0*grp.discount/p.price))
      order by p.price, p.id
    ) as items
    from priced p where p.size=grp.size and p.price>grp.discount
  ) o on true;
$$;

-- Invoker rights: only the dedicated Edge Function calls this RPC.
create function public.am_daily_deal_v31(op text, args jsonb default '{}') returns jsonb
language plpgsql set search_path = '' as $$
declare c am_deal.campaigns; previous jsonb; who uuid; cid uuid;
  title_value text; groups_value jsonb; start_value timestamptz; end_value timestamptz;
  selected int; at_time timestamptz := statement_timestamp(); r int;
begin
  if op = 'active' then
    selected := (args->>'size')::int;
    select * into c from am_deal.campaigns
      where mode='enabled' and starts_at<=at_time and ends_at>at_time;
    if not found then return jsonb_build_object('campaign',null,'now',at_time); end if;
    return jsonb_build_object('campaign', jsonb_build_object('id',c.id,'ends_at',c.ends_at,
      'groups',am_deal.offers(c.groups,selected,false)), 'now',at_time);
  end if;
  who := (args->>'actor')::uuid;
  if who is null then raise exception 'actor required' using errcode='42501'; end if;
  if op = 'list' then
    return (select coalesce(jsonb_agg(to_jsonb(q) order by q.updated_at desc,q.id),'[]')
      from (select * from am_deal.campaigns order by updated_at desc,id limit 50) q);
  end if;
  if op in ('preview','save') then
    groups_value := args->'groups';
    if not am_deal.valid_groups(groups_value) then raise exception 'invalid groups' using errcode='22023'; end if;
    if op='preview' then return am_deal.offers(groups_value,null,true); end if;
    title_value := trim(args->>'title');
    start_value := (args->>'starts_at')::timestamptz;
    end_value := (args->>'ends_at')::timestamptz;
  end if;
  cid := (args->>'id')::uuid;
  if op='history' then
    return (select coalesce(jsonb_agg(to_jsonb(q) order by q.id desc),'[]') from
      (select id,action,at,before_state,after_state from am_deal.events where campaign_id=cid order by id desc limit 50) q);
  end if;
  if cid is not null then
    select * into c from am_deal.campaigns where id=cid for update;
    r := (args->>'revision')::int;
    if not found or c.revision is distinct from r then raise exception 'stale revision' using errcode='40001'; end if;
    previous := to_jsonb(c);
  end if;
  if op='save' and cid is null then
    insert into am_deal.campaigns(title,starts_at,ends_at,groups)
      values(title_value,start_value,end_value,groups_value) returning * into c;
  elsif op='save' and c.mode in ('draft','paused') then
    update am_deal.campaigns set title=title_value, starts_at=start_value, ends_at=end_value,
      groups=groups_value, revision=revision+1,updated_at=at_time where id=cid returning * into c;
  elsif op='activate' and c.mode in ('draft','paused') and c.ends_at>at_time then
    if exists(select 1 from jsonb_array_elements(am_deal.offers(c.groups,null,false)) g where (g->>'count')::int=0)
      then raise exception 'empty group' using errcode='22023'; end if;
    update am_deal.campaigns set mode='enabled', revision=revision+1,updated_at=at_time where id=cid returning * into c;
  elsif (op='pause' and c.mode='enabled') or (op='end' and c.mode in ('enabled','paused')) then
    update am_deal.campaigns set mode=case op when 'pause' then 'paused' else 'ended' end,
      revision=revision+1,updated_at=at_time where id=cid returning * into c;
  elsif op='delete-draft' and c.mode='draft' then
    delete from am_deal.campaigns where id=cid;
    insert into am_deal.events(campaign_id,actor,action,before_state) values(cid,who,op,previous);
    return jsonb_build_object('deleted',cid);
  else
    raise exception 'invalid operation' using errcode='22023';
  end if;
  insert into am_deal.events(campaign_id,actor,action,before_state,after_state)
    values(c.id,who,op,previous,to_jsonb(c));
  return to_jsonb(c);
end $$;

revoke all on function public.am_daily_deal_v31(text,jsonb) from public, anon, authenticated;
grant execute on function public.am_daily_deal_v31(text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
