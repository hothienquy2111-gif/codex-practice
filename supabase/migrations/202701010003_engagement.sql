begin;
create schema am_engagement;
revoke all on schema am_engagement from public, anon, authenticated;
create table am_engagement.events(
  event_id uuid primary key,
  occurred_at timestamptz not null default statement_timestamp(),
  product_id text not null, model text not null, brand text not null, category text not null,
  size text, campaign_id text,
  source text not null check(source in ('daily_deal','tet','catalog','search','direct','related','seo')),
  device text not null check(device in ('mobile','desktop')),
  event text not null check(event in ('product_impression','product_detail_click','product_detail_view',
    'zalo_contact_click','contact_copy','phone_contact_click','product_share'))
);
create index event_time on am_engagement.events(occurred_at desc,event_id);
create index product_time on am_engagement.events(product_id,occurred_at desc);
create table am_engagement.limits(
  minute timestamptz, bucket text, units int not null, primary key(minute,bucket)
);
alter table am_engagement.events enable row level security;
alter table am_engagement.limits enable row level security;
revoke all on all tables in schema am_engagement from public,anon,authenticated;
grant usage on schema am_engagement to service_role;
grant select,insert on am_engagement.events to service_role;
grant select,insert,update,delete on am_engagement.limits to service_role;

create function public.am_engagement_collect(batch jsonb,bucket_key text) returns boolean
language plpgsql set search_path='' as $$
declare
  t timestamptz:=date_trunc('minute',statement_timestamp());
  k text; used int; offers jsonb;
begin
  if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) not between 1 and 20
    or bucket_key is null or bucket_key !~ '^[0-9a-f]{64}$' then raise exception 'invalid'; end if;
  delete from am_engagement.limits where minute<t-interval '2 minutes';
  foreach k in array array['all',bucket_key] loop
    insert into am_engagement.limits as l values(t,k,jsonb_array_length(batch))
      on conflict(minute,bucket) do update set units=l.units+excluded.units returning units into used;
    if used>(case when k='all' then 6000 else 180 end) then return false; end if;
  end loop;
  if exists(select from jsonb_array_elements(batch) v where v->>'source'='daily_deal') then
    offers:=public.am_daily_deal_v31('active','{}'::jsonb)->'campaign';
  end if;
  with incoming as (
    select * from jsonb_to_recordset(batch) as a(key uuid,id text,event text,source text,device text)
  ), verified as (
    select a.*,p.model,p.brand,p.size,
      case when p.category='san-pham-gia-dinh' or coalesce(p.subcategory,'')<>''
        then coalesce(nullif(p.subcategory,''),'gia-dung') else coalesce(nullif(p.type,''),'khac') end as kind,
      case when a.source='daily_deal' and exists(select from jsonb_array_elements(offers->'groups') g
          where g->'item'->>'id'=p.id and coalesce(g->>'paused','false')='false') then offers->>'id'
        when a.source='tet' then (select c.id::text from public.campaigns c join public.campaign_items i on i.campaign_id=c.id
          where c.key='tet_2027' and i.product_id=p.id and i.is_active limit 1)
      end as campaign
    from incoming a join public.products p on p.id=a.id
    where p.is_active and nullif(trim(p.model),'') is not null
  )
  insert into am_engagement.events(event_id,product_id,model,brand,category,size,campaign_id,source,device,event)
    select key,id,model,coalesce(brand,''),kind,
      case when lower(kind) like 'tivi%' then substring(size from '[0-9]{2,3}') end,
      campaign,case when source in ('daily_deal','tet') and campaign is null then 'direct' else source end,device,event
    from verified on conflict(event_id) do nothing;
  return true;
end $$;

create function public.am_engagement_report(filters jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  d date:=(filters->>'from')::date; e date:=(filters->>'to')::date;
  tab text:=filters->>'tab'; pos int:=coalesce((filters->>'page')::int,0);
  result jsonb;
begin
  if d is null or e is null or e<d or e-d>92 or pos not between 0 and 100000
    or tab is null or tab not in ('overview','products','daily','sources','contacts','log')
    then raise exception 'invalid'; end if;
  with period as materialized (
    select * from am_engagement.events
    where occurred_at>=d::timestamp at time zone 'Asia/Ho_Chi_Minh'
      and occurred_at<(e+1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
  ), filtered as materialized (
    select * from period where
      (nullif(filters->>'category','') is null or category=filters->>'category')
      and (nullif(filters->>'brand','') is null or brand=filters->>'brand')
      and (nullif(filters->>'model','') is null or strpos(lower(model),lower(filters->>'model'))>0)
      and (nullif(filters->>'size','') is null or size=filters->>'size')
      and (nullif(filters->>'id','') is null or product_id=filters->>'id')
      and (tab<>'daily' or source='daily_deal')
      and (tab<>'contacts' or event in ('zalo_contact_click','phone_contact_click','contact_copy'))
  ), summary as (
    select case when tab='sources' then source when tab='overview' then
        to_char(occurred_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD') else product_id end as label,
      case when tab='daily' then campaign_id end as campaign,
      case when tab not in ('sources','overview') then max(model) end as model,
      count(*) filter(where event='product_impression') as impressions,
      count(*) filter(where event='product_detail_click') as clicks,
      count(*) filter(where event='product_detail_view') as views,
      count(*) filter(where event='zalo_contact_click') as zalo,
      count(*) filter(where event='phone_contact_click') as phone,
      count(*) filter(where event='contact_copy') as copies,
      count(*) filter(where event='product_share') as shares
    from filtered where tab<>'log' group by 1,2
  ), ordered as (
    select to_jsonb(s) as item,row_number() over(order by
      case when tab='overview' then label end desc,
      case when tab='contacts' then zalo+phone+copies else views end desc,
      clicks desc,impressions desc,label,campaign) as seq from summary s
    union all
    select to_jsonb(f)-'event_id',row_number() over(order by occurred_at desc,event_id)
    from filtered f where tab='log'
  )
  select jsonb_build_object('total',(select count(*) from ordered),
    'rows',coalesce((select jsonb_agg(item order by seq) from ordered where seq>pos*50 and seq<=pos*50+50),'[]'),
    'categories',(select jsonb_agg(distinct category order by category) from period),
    'brands',(select jsonb_agg(distinct brand order by brand) from period),
    'sizes',(select jsonb_agg(distinct size order by size) from period where size is not null))
    into result;
  return result;
end $$;
revoke all on function public.am_engagement_collect(jsonb,text),public.am_engagement_report(jsonb) from public,anon,authenticated;
grant execute on function public.am_engagement_collect(jsonb,text),public.am_engagement_report(jsonb) to service_role;
commit;
