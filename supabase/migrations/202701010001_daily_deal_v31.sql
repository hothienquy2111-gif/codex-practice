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
    if s not in (32,43,50,55,65) or s = any(sizes) or d <= 0 then return false; end if;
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
  created_at timestamptz not null default now(),
  automatic boolean not null default false,
  activated boolean not null default false,
  check (isfinite(starts_at) and isfinite(ends_at) and ends_at-starts_at <= interval '366 days'),
  exclude using gist (daterange((starts_at at time zone 'Asia/Ho_Chi_Minh')::date,
    ((ends_at at time zone 'Asia/Ho_Chi_Minh') - interval '1 microsecond')::date, '[]') with &&) where (activated)
);
create table am_deal.events (
  id bigint generated always as identity primary key,
  campaign_id uuid,
  check (campaign_id is not null or action in ('auto-set','include','exclude')),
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


create table am_deal.picks (
  campaign_id uuid not null references am_deal.campaigns on delete cascade,
  day date not null,
  size int not null check(size in (32,43,50,55,65)),
  product_id text,
  model text,
  drawn_model text, -- Immutable automatic choice, even after an Admin swap or pause.
  paused boolean not null default false,
  primary key(campaign_id,day,size),
  unique(campaign_id,day,product_id)
);
alter table am_deal.picks enable row level security;
revoke all on am_deal.picks from public,anon,authenticated;
grant select,insert,update,delete on am_deal.picks to service_role;

-- One private switch, disabled on install. A retry updates the same run, not a second campaign.
create table am_deal.automation (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false,
  revision int not null default 1,
  excluded text[] not null default '{}'
);
insert into am_deal.automation default values;
create table am_deal.runs (
  day date primary key,
  campaign_id uuid unique references am_deal.campaigns,
  status text not null check(status in ('published','missing','reserved','error')),
  attempts int not null,
  attempted_at timestamptz not null,
  retry_pool jsonb,
  last_error text
);
alter table am_deal.automation enable row level security;
alter table am_deal.runs enable row level security;
revoke all on am_deal.automation,am_deal.runs from public,anon,authenticated,service_role;
grant select,update on am_deal.automation to service_role;
grant select,insert,update on am_deal.runs to service_role;

create view am_deal.eligible with (security_invoker=true) as
  with tv as (
    select p.id, p.brand, p.full_name, p.model, p.image,
      regexp_match(trim(p.size), '(?i)^([0-9]{2,3})\s*(inch|in|")?$') as inches,
      regexp_replace(trim(p.price), '(?i)\s*(đ|₫|VND)$', '') as price_text
    from public.products p
    where p.is_active
      and lower(trim(p.type)) in ('tivi mới','tv mới','mới','new','tivi moi','tv moi')
      and lower(coalesce(to_jsonb(p)->>'category','')) in ('','tivi','tv')
      and coalesce(to_jsonb(p)->>'subcategory','') = ''
      and lower(trim(coalesce(to_jsonb(p)->>'stock_status',''))) in ('','available')
      and not exists(select from am_deal.automation a where upper(trim(p.model))=any(a.excluded))
  )
  select id, brand, full_name, model, image, (inches[1])::int as size,
    case when price_text ~ '^([0-9]{1,10}|[0-9]{1,3}(\.[0-9]{3}){1,3})$'
      then replace(price_text,'.','')::bigint end as price
  from tv where inches is not null and nullif(trim(model),'') is not null;
grant select on am_deal.eligible to service_role;

create function am_deal.fixed_groups() returns jsonb language sql immutable set search_path='' as $$
  select '[{"size":32,"discount":100000},{"size":43,"discount":150000},
    {"size":50,"discount":200000},{"size":55,"discount":250000},{"size":65,"discount":250000}]'::jsonb;
$$;
revoke all on function am_deal.fixed_groups() from public,anon,authenticated;
grant execute on function am_deal.fixed_groups() to service_role;

-- One ticket per normalized model. Ambiguous sizes are not safe to advertise.
create view am_deal.rotation_pool with (security_invoker=true) as
  with pool as (
    select e.*,upper(trim(e.model)) code
    from am_deal.eligible e join jsonb_to_recordset(am_deal.fixed_groups()) g(size int,discount bigint)
      using(size) where e.price>g.discount
  )
  select distinct on(code) code,id,model,size,price from pool
  where code not in (select code from pool group by code having min(size)<>max(size))
  order by code,id;

-- Preserve every published automatic choice, including intervening manual replacements.
create view am_deal.rotation_log with (security_invoker=true) as
  with entries as (
    select p.day,p.size,upper(trim(p.drawn_model)) model,'auto' kind
      from am_deal.picks p where p.drawn_model is not null
    union all
    select (e.after_state->>'day')::date,(e.after_state->>'size')::int,
      upper(trim(e.after_state->>'model')),'override'
      from am_deal.events e join am_deal.campaigns c on e.campaign_id=c.id
      where e.action='replace' and c.automatic
    union all
    select p.day,p.size,upper(trim(p.model)),'manual'
      from am_deal.picks p join am_deal.campaigns c on c.id=p.campaign_id
      where c.activated and not c.automatic and p.model is not null and not p.paused
        and (c.mode='enabled' or c.updated_at>greatest(c.starts_at,p.day::timestamp at time zone 'Asia/Ho_Chi_Minh'))
  ), daily as (
    select day,size,model,min(kind) kind from entries group by day,size,model
  ), history as (
    select *,lag(day) over(partition by model order by day) previous_day from daily
  )
  select *,case when day-previous_day<7 then
    case when kind='auto' then 'shortage' else 'manual' end end reason
  from history;
grant select on am_deal.rotation_pool,am_deal.rotation_log to service_role;

create function am_deal.rotation_stats(d date) returns jsonb language sql stable set search_path='' as $$
  with history as materialized (
    select * from am_deal.rotation_log where day<=d
  ), models as (
    select p.size,p.code as model,max(h.day) last_seen from am_deal.rotation_pool p
      left join history h on h.model=p.code group by p.size,p.code
  ), totals as (
    select g.size,count(m.model) eligible,count(m.last_seen) used,
      count(m.model)-count(m.last_seen) never,
      round(100.0*count(m.last_seen)/nullif(count(m.model),0),1) coverage,
      (select count(*) from history h where h.size=g.size and h.reason is not null) exceptions
    from jsonb_to_recordset(am_deal.fixed_groups()) g(size int)
      left join models m on m.size=g.size group by g.size
  )
  select jsonb_build_object(
    'sizes',(select jsonb_agg(t order by size) from totals t),
    'models',coalesce((select jsonb_agg(m order by size,last_seen nulls first,model) from models m),'[]'),
    'history',coalesce((select jsonb_agg(h order by day desc,size,kind,model) from history h where day>d-90),'[]')
  );
$$;
revoke all on function am_deal.rotation_stats(date) from public,anon,authenticated;
grant execute on function am_deal.rotation_stats(date) to service_role;

-- Generate once on draft save. Public reads never select another model.
create function am_deal.plan(c am_deal.campaigns, automatic_pool jsonb default null) returns void
language plpgsql set search_path='' as $$
declare
  d date := (c.starts_at at time zone 'Asia/Ho_Chi_Minh')::date;
  last_day date := ((c.ends_at - interval '1 microsecond') at time zone 'Asia/Ho_Chi_Minh')::date;
  pool jsonb;
  recent jsonb;
  g record;
  item jsonb;
begin
  if c.automatic then
    pool:=automatic_pool;
  else
    select coalesce(jsonb_agg(jsonb_build_object('id',id,'model',model,'size',size,'price',price)),'[]')
      into pool from am_deal.eligible where price>0;
  end if;
  select coalesce(jsonb_object_agg(model,last_seen),'{}') into recent from (
    select model,max(day) last_seen from am_deal.rotation_log where day<d group by model
  ) seen;
  delete from am_deal.picks where campaign_id=c.id and (day<d or day>last_day);
  while d<=last_day loop
    for g in select * from jsonb_to_recordset(c.groups) as x(size int,discount bigint) loop
      -- A discount edit must not discard a valid owner selection or pause.
      select x into item from jsonb_array_elements(pool) x
        cross join lateral (select (recent->>upper(trim(x->>'model')))::date as last_seen) h
        left join am_deal.picks p on p.campaign_id=c.id and p.day=d and p.size=g.size
        where (x->>'size')::int=g.size and (x->>'price')::bigint>g.discount
        order by (p.product_id=x->>'id' and p.model=x->>'model') desc nulls last,
          case when h.last_seen is null then 1 when h.last_seen<=d-7 then 2 else 3 end,
          h.last_seen, case when c.automatic then random() end, md5(d::text||':'||(x->>'id')) limit 1;
      insert into am_deal.picks(campaign_id,day,size,product_id,model,drawn_model)
        values(c.id,d,g.size,item->>'id',item->>'model',case when c.automatic then item->>'model' end)
        on conflict(campaign_id,day,size) do update set product_id=excluded.product_id,model=excluded.model;
      if item is not null then recent:=recent||jsonb_build_object(upper(trim(item->>'model')),d); end if;
    end loop;
    d:=d+1;
  end loop;
end $$;

create function am_deal.offers(c am_deal.campaigns,d date,internal boolean) returns jsonb
language sql stable set search_path='' as $$
  with candidates as materialized (
    select e.size,e.id,e.model,jsonb_build_object('id',e.id,'brand',e.brand,'name',e.full_name,
      'model',e.model,'image',e.image,'before',e.price,'sale',e.price-g.discount) item
    from am_deal.eligible e join jsonb_to_recordset(c.groups) g(size int,discount bigint) using(size)
    where e.price>g.discount
  )
  select jsonb_agg(jsonb_build_object('size',p.size,'discount',g.discount,
    'item',case when internal or not p.paused then a.item end)
    || case when internal then jsonb_build_object('model',p.model,'paused',p.paused,
      'options',(select coalesce(jsonb_agg(z.item order by z.model,z.id),'[]') from candidates z where z.size=p.size))
    else '{}'::jsonb end order by p.size)
  from am_deal.picks p join jsonb_to_recordset(c.groups) g(size int,discount bigint) using(size)
    left join candidates a on a.size=p.size and a.id=p.product_id and a.model=p.model
  where p.campaign_id=c.id and p.day=d;
$$;

-- Only the scheduler and the authenticated control path can invoke this private routine.
-- The browser cannot supply a time or request a fresh draw.
create function am_deal.roll(at_time timestamptz) returns text
language plpgsql set search_path='' as $$
declare
  d date := (at_time at time zone 'Asia/Ho_Chi_Minh')::date;
  midnight timestamptz := d::timestamp at time zone 'Asia/Ho_Chi_Minh';
  tomorrow timestamptz := (d+1)::timestamp at time zone 'Asia/Ho_Chi_Minh';
  c am_deal.campaigns;
  result text;
  reason text;
  missing text;
  frozen jsonb;
  candidates jsonb;
  fixed constant jsonb := am_deal.fixed_groups();
begin
  if (select enabled from am_deal.automation where singleton for update) is not true then return 'off'; end if;
  if exists(select from am_deal.runs where day=d and status in ('published','reserved','missing')) then return 'already'; end if;
  -- Preserve an explicit manual reservation (including a deliberate stop).
  if exists(select from am_deal.campaigns where activated and starts_at<tomorrow and ends_at>midnight) then
    result:='reserved';
  else
    select retry_pool into frozen from am_deal.runs where day=d;
    begin
      -- Retrying may drop unavailable TVs, never introduce a newly listed one.
      select coalesce(jsonb_agg(p),'[]') into candidates from am_deal.rotation_pool p
        where frozen is null or frozen->p.id=jsonb_build_array(p.code,p.size);
      if frozen is null then
        select coalesce(jsonb_object_agg(x->>'id',jsonb_build_array(x->>'code',x->'size')),'{}')
          into frozen from jsonb_array_elements(candidates) x;
      end if;
      insert into am_deal.campaigns(title,starts_at,ends_at,groups,mode,activated,automatic,created_at,updated_at)
        values('Daily Deal '||d,midnight,tomorrow,fixed,'enabled',true,true,at_time,at_time) returning * into c;
      perform am_deal.plan(c,candidates);
      select string_agg(size::text,', ' order by size) into missing from am_deal.picks
        where campaign_id=c.id and product_id is null;
      if missing is not null then raise exception 'missing size' using errcode='DD001'; end if;
      result:='published';
    exception
      when sqlstate 'DD001' then result:='missing'; reason:='Thiếu Tivi hợp lệ (inch): '||missing;
      when others then result:='error'; reason:='SQLSTATE '||sqlstate;
    end;
  end if;
  insert into am_deal.runs as r(day,campaign_id,status,attempts,attempted_at,last_error,retry_pool)
    values(d,case when result='published' then c.id end,result,1,at_time,reason,case when result='error' then frozen end)
    on conflict(day) do update set campaign_id=excluded.campaign_id,status=excluded.status,
      retry_pool=excluded.retry_pool,
      attempts=r.attempts+1,attempted_at=at_time,last_error=coalesce(excluded.last_error,r.last_error);
  return result;
end $$;
revoke all on function am_deal.roll(timestamptz) from public,anon,authenticated;
grant execute on function am_deal.roll(timestamptz) to service_role;

-- Invoker rights: only the dedicated Edge Function calls this RPC.
create function public.am_daily_deal_v31(op text, args jsonb default '{}') returns jsonb
language plpgsql set search_path = '' as $$
declare settings am_deal.automation; target_model text:=upper(trim(args->>'model'));
  c am_deal.campaigns; previous jsonb; who uuid; cid uuid;
  title_value text; groups_value jsonb; start_value timestamptz; end_value timestamptz;
  d date; slot int; chosen record; last_pick jsonb; change jsonb; at_time timestamptz := statement_timestamp(); r int;
begin
  if op = 'active' then
    d:=(at_time at time zone 'Asia/Ho_Chi_Minh')::date;
    select * into c from am_deal.campaigns
      where mode='enabled' and starts_at<=at_time and ends_at>at_time
        and (not automatic or (select enabled from am_deal.automation));
    if not found then return jsonb_build_object('campaign',null,'now',at_time); end if;
    return jsonb_build_object('campaign', jsonb_build_object('id',c.id,'ends_at',least(c.ends_at,(d+1)::timestamp at time zone 'Asia/Ho_Chi_Minh'),
      'groups',am_deal.offers(c,d,false)), 'now',at_time);
  end if;
  who := (args->>'actor')::uuid;
  if who is null then raise exception 'actor required' using errcode='42501'; end if;
  if op='auto-state' then
    return (select to_jsonb(a)||jsonb_build_object(
      'rotation',am_deal.rotation_stats((at_time at time zone 'Asia/Ho_Chi_Minh')::date),
      'runs',(select coalesce(jsonb_agg(to_jsonb(log)-'retry_pool' order by log.day desc),'[]')
        from (select * from am_deal.runs order by day desc limit 60) log),
      'models',(select coalesce(jsonb_agg(distinct upper(trim(model)) order by upper(trim(model))),'[]')
        from am_deal.eligible where size in (32,43,50,55,65) and price>0)
    ) from am_deal.automation a);
  end if;
  if op in ('auto-set','include','exclude') then
    select * into settings from am_deal.automation where singleton for update;
    if settings.revision is distinct from (args->>'revision')::int then
      raise exception 'stale revision' using errcode='40001';
    end if;
    previous:=to_jsonb(settings);
    if op='auto-set' then
      if jsonb_typeof(args->'enabled') is distinct from 'boolean' then raise exception 'missing switch' using errcode='22023'; end if;
      settings.enabled:=(args->>'enabled')::boolean;
    elsif op='exclude' and exists(select from am_deal.eligible where upper(trim(model))=target_model and size in (32,43,50,55,65)) then
      settings.excluded:=array_append(settings.excluded,target_model);
    elsif op='include' and target_model=any(settings.excluded) then
      settings.excluded:=array_remove(settings.excluded,target_model);
    else raise exception 'invalid model' using errcode='22023';
    end if;
    update am_deal.automation set enabled=settings.enabled,excluded=settings.excluded,revision=revision+1
      where singleton returning * into settings;
    insert into am_deal.events(campaign_id,actor,action,before_state,after_state)
      values(null,who,op,previous,to_jsonb(settings));
    if settings.enabled then perform am_deal.roll(at_time); end if;
    return to_jsonb(settings);
  end if;
  if op = 'list' then
    return (select coalesce(jsonb_agg(to_jsonb(q) order by q.updated_at desc,q.id),'[]')
      from (select * from am_deal.campaigns order by updated_at desc,id limit 50) q);
  end if;
  if op='save' then
    groups_value := args->'groups';
    if not am_deal.valid_groups(groups_value) then raise exception 'invalid groups' using errcode='22023'; end if;

    title_value := trim(args->>'title');
    start_value := (args->>'starts_at')::timestamptz;
    end_value := (args->>'ends_at')::timestamptz;
  end if;
  cid := (args->>'id')::uuid;
  if op='models' then
    return (select coalesce(jsonb_agg(to_jsonb(p) order by day desc,size),'[]') from am_deal.picks p where campaign_id=cid);
  end if;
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
  elsif op='save' and c.mode='draft' then
    update am_deal.campaigns set title=title_value, starts_at=start_value, ends_at=end_value,
      groups=groups_value, revision=revision+1,updated_at=at_time where id=cid returning * into c;
  elsif op='save' and c.mode='paused' and not c.automatic and start_value=c.starts_at and end_value=c.ends_at and c.ends_at>at_time then
    -- Never re-plan a campaign that was live, even when the owner adjusts the discount.
    update am_deal.campaigns set groups=groups_value, revision=revision+1,updated_at=at_time where id=cid returning * into c;
  elsif op in ('preview','replace','toggle') and c.id is not null then
    d := (args->>'day')::date;
    if d is null or not exists(select from am_deal.picks p where p.campaign_id=cid and p.day=d)
      then raise exception 'invalid date' using errcode='22023'; end if;
    if op='preview' then return am_deal.offers(c,d,true); end if;
    slot:=(args->>'size')::int;
    select to_jsonb(p) into last_pick from am_deal.picks p where campaign_id=cid and day=d and size=slot;
    if not found or c.mode='ended' or at_time>=least(c.ends_at,(d+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
      then raise exception 'closed slot' using errcode='22023'; end if;
    if op='replace' then
      if c.activated and not c.automatic and at_time>=greatest(c.starts_at,d::timestamp at time zone 'Asia/Ho_Chi_Minh')
        then raise exception 'already started' using errcode='22023'; end if;
      select e.id,e.model into chosen from am_deal.eligible e
        join jsonb_to_recordset(c.groups) g(size int,discount bigint) using(size)
        where e.id=args->>'product_id' and e.size=slot and e.price>g.discount;
      if not found then raise exception 'not eligible' using errcode='22023'; end if;
      update am_deal.picks set product_id=chosen.id, model=chosen.model where campaign_id=cid and day=d and size=slot;
    else
      update am_deal.picks set paused=not paused where campaign_id=cid and day=d and size=slot;
    end if;
    select to_jsonb(p) into change from am_deal.picks p where campaign_id=cid and day=d and size=slot;
    update am_deal.campaigns set revision=revision+1,updated_at=at_time where id=cid returning * into c;
  elsif op='activate' and c.mode in ('draft','paused') and c.ends_at>at_time then
    d:=(greatest(at_time,c.starts_at) at time zone 'Asia/Ho_Chi_Minh')::date;
    if exists(select from jsonb_array_elements(am_deal.offers(c,d,true)) g where g->>'item' is null)
      then raise exception 'empty group' using errcode='22023'; end if;
    update am_deal.campaigns set mode='enabled', activated=true,revision=revision+1,updated_at=at_time where id=cid returning * into c;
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
  if op='save' and not c.activated then perform am_deal.plan(c); end if;
  insert into am_deal.events(campaign_id,actor,action,before_state,after_state)
    values(c.id,who,op,coalesce(last_pick,previous),coalesce(change,to_jsonb(c)));
  return to_jsonb(c);
end $$;

revoke all on function public.am_daily_deal_v31(text,jsonb) from public, anon, authenticated;
grant execute on function public.am_daily_deal_v31(text,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
