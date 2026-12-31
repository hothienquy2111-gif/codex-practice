-- Separate installation step after approval. Run as the job owner, never from the browser.
-- Supabase Cron must already be enabled. Installation does not enable Auto Mode.
begin;
do $guard$
begin
  if not exists(select 1 from pg_extension where extname='pg_cron') then
    raise exception 'Supabase Cron is not installed';
  end if;
  if coalesce(current_setting('cron.timezone',true),'') not in ('UTC','GMT','Etc/UTC') then
    raise exception 'Verify UTC cron.timezone before scheduling Daily Deal';
  end if;
  if to_regprocedure('am_deal.roll(timestamptz)') is null then
    raise exception 'Install the Daily Deal migration first';
  end if;
end $guard$;

-- Midnight Vietnam. Named schedules can be re-installed without adding jobs.
select cron.schedule('am-deal-v31-midnight','0 17 * * *',
  $job$select am_deal.roll(statement_timestamp());$job$);

-- Catch up a missed run / transient error. No HTTP calls, secrets, or product writes.
select cron.schedule('am-deal-v31-recovery','1-59/5 * * * *',$job$
  select am_deal.roll(statement_timestamp())
  where (select enabled from am_deal.automation)
    and not exists (
      select from am_deal.runs
       where day=(statement_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date
         and status in ('published','reserved','missing')
    );
$job$);
commit;
