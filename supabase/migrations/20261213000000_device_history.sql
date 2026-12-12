-- Minimal account/device history. No fingerprints, UA strings, IPs or session logs.
create table studylab_private.device_first_seen (
 user_id uuid not null references auth.users(id) on delete cascade,
 audience text not null check(audience in ('registered','guest')),
 device_type text not null check(device_type in ('desktop','mobile','tablet','unknown')),
 first_seen date not null default (timezone('Asia/Colombo',now())::date),
 primary key(user_id,audience,device_type)
);
alter table studylab_private.device_first_seen enable row level security;
revoke all on studylab_private.device_first_seen from public,anon,authenticated;
create index device_first_seen_audience_date on studylab_private.device_first_seen(audience,first_seen);

create function public.studylab_record_device(p_device text) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); cohort text;
begin
 if uid is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_device is null or p_device not in ('desktop','mobile','tablet','unknown') then
  raise exception 'Invalid device category' using errcode='22023';
 end if;
 select case when coalesce(is_anonymous,false) then 'guest' else 'registered' end
 into cohort from auth.users where id=uid and deleted_at is null;
 if cohort is null then return; end if;
 insert into studylab_private.device_first_seen(user_id,audience,device_type)
 values(uid,cohort,p_device) on conflict do nothing;
end;
$$;
revoke all on function public.studylab_record_device(text) from public,anon;
grant execute on function public.studylab_record_device(text) to authenticated;

create function public.studylab_admin_device_history(p_range text default '30',p_audience text default 'registered')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare today date:=timezone('Asia/Colombo',now())::date; result jsonb;
begin
 if auth.uid() is null or not public.studylab_social_is_admin() then
  raise exception 'Admin access required' using errcode='42501';
 end if;
 if p_range is null or p_range not in ('7','30','90','all') or p_audience is null or p_audience not in ('registered','guest') then
  raise exception 'Invalid report filter' using errcode='22023';
 end if;
 with accounts as (
  select id from auth.users where deleted_at is null and coalesce(is_anonymous,false)=(p_audience='guest')
 ), visits as (
  select v.user_id,v.device_type,v.first_seen from studylab_private.device_first_seen v
  join accounts a on a.id=v.user_id where v.audience=p_audience
 ), first_accounts as (
  select user_id,min(first_seen) first_seen from visits group by user_id
 ), totals as (
  select count(*) filter(where device_type='desktop') desktop,
   count(*) filter(where device_type='mobile') mobile,
   count(*) filter(where device_type='tablet') tablet,
   count(*) filter(where device_type='unknown') unknown,
   count(*) filter(where device_type='desktop' and first_seen=today) new_desktop,
   count(*) filter(where device_type='mobile' and first_seen=today) new_mobile,
   count(*) filter(where device_type='tablet' and first_seen=today) new_tablet,
   count(*) filter(where device_type='unknown' and first_seen=today) new_unknown,
   min(first_seen) coverage_start from visits
 ), daily_devices as (
  select first_seen as day,count(*) filter(where device_type='desktop') desktop,
   count(*) filter(where device_type='mobile') mobile,
   count(*) filter(where device_type='tablet') tablet,
   count(*) filter(where device_type='unknown') unknown from visits group by first_seen
 ), daily_accounts as (
  select first_seen as day,count(*) accounts from first_accounts group by first_seen
 ), calendar as (
  select g::date as day from totals cross join lateral generate_series(coverage_start::timestamp,today::timestamp,interval '1 day') g
 ), increments as (
  select c.day,coalesce(d.desktop,0) new_desktop,coalesce(d.mobile,0) new_mobile,
   coalesce(d.tablet,0) new_tablet,coalesce(d.unknown,0) new_unknown,coalesce(a.accounts,0) new_accounts
  from calendar c left join daily_devices d using(day) left join daily_accounts a using(day)
 ), cumulative as (
  select *,sum(new_desktop) over(order by day) desktop,sum(new_mobile) over(order by day) mobile,
   sum(new_tablet) over(order by day) tablet,sum(new_unknown) over(order by day) unknown,
   sum(new_accounts) over(order by day) accounts from increments
 )
 select jsonb_build_object('audience',p_audience,'today',today,'coverage_start',t.coverage_start,
  'desktop',t.desktop,'mobile',t.mobile,'tablet',t.tablet,'unknown',t.unknown,
  'new_desktop',t.new_desktop,'new_mobile',t.new_mobile,'new_tablet',t.new_tablet,'new_unknown',t.new_unknown,
  'total_accounts',(select count(*) from accounts),'tracked_accounts',(select count(*) from first_accounts),
  'unobserved',(select count(*) from accounts)-(select count(*) from first_accounts),
  'new_accounts',(select count(*) from first_accounts where first_seen=today),
  'pwa_installed',(select count(*) from accounts a join public.studylab_profiles p on p.id=a.id where p.deleted_at is null and p.pwa_installed='Yes'),
  'pwa_installed_total',(select count(*) from auth.users u join public.studylab_profiles p on p.id=u.id where u.deleted_at is null and p.deleted_at is null and p.pwa_installed='Yes'),
  'history',coalesce((select jsonb_agg(to_jsonb(c) order by c.day) from cumulative c
   where c.day>=case when p_range='all' then t.coverage_start else today-(p_range::integer-1) end),'[]'::jsonb))
 into result from totals t;
 return result;
end;
$$;
revoke all on function public.studylab_admin_device_history(text,text) from public,anon;
grant execute on function public.studylab_admin_device_history(text,text) to authenticated;
