begin;
-- A sales switch independent of public banner/pop-up delivery. Existing receipts and campaigns are unaffected.
alter table studylab_private.ad_settings add column if not exists publication_enabled boolean not null default true,
 add column if not exists terms_url text check(terms_url is null or (char_length(terms_url)<=200 and terms_url ~ '^/[A-Za-z0-9][A-Za-z0-9/_-]*[.]html$'));
create or replace function public.studylab_admin_ad_settings(p_settings jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required'; end if;
 update studylab_private.ad_settings set
 publication_enabled=coalesce((p_settings->>'publication_enabled')::boolean,publication_enabled),
 terms_url=case when p_settings ? 'terms_url' then nullif(btrim(p_settings->>'terms_url'),'') else terms_url end,
 banner_enabled=coalesce((p_settings->>'banner_enabled')::boolean,banner_enabled),
 popup_enabled=coalesce((p_settings->>'popup_enabled')::boolean,popup_enabled),
 banner_minor=coalesce((p_settings->>'banner_minor')::int,banner_minor),
 corner_minor=coalesce((p_settings->>'corner_minor')::int,corner_minor),
 center_minor=coalesce((p_settings->>'center_minor')::int,center_minor),
 min_interval=coalesce((p_settings->>'min_interval')::int,min_interval),
 daily_limit=coalesce((p_settings->>'daily_limit')::int,daily_limit) where singleton;
 if not found then raise exception 'Advertising settings unavailable'; end if;
 insert into studylab_private.activity(actor,action,target) values(auth.uid(),'Update advertising settings','advertising');
end; $$;
create or replace function public.studylab_create_checkout(p_buyer uuid,p_environment text,p_product text,p_details jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item studylab_private.checkout_orders%rowtype;
  settings studylab_private.ad_settings%rowtype;
  placement text;
begin
  if not exists(select 1 from auth.users where id=p_buyer and not coalesce(is_anonymous,false)) then
    raise exception 'Registered account required';
  end if;
  item.environment:=p_environment;
  item.product:=p_product;
  item.buyer:=p_buyer;
  if p_product='plus' then
    if not exists(select 1 from public.studylab_plus_settings where enabled) then raise exception 'Plus unavailable'; end if;
    item.months:=(p_details->>'months')::int;
    item.amount_minor:=case item.months when 1 then 19900 when 3 then 49900 when 12 then 179900 end;
  else
    -- Keep the setting, accepted terms and quote consistent until the order is recorded.
    select * into settings from studylab_private.ad_settings where singleton for share;
    if settings.publication_enabled is distinct from true then raise exception 'Ad publication temporarily disabled'; end if;
    if p_product not in ('ad','renew') or not exists(select 1 from studylab_private.approved_advertisers where user_id=p_buyer) then
      raise exception 'Verified adult advertiser required';
    end if;
    if p_product='renew' then
      select id,c.placement into strict item.campaign_id,placement from studylab_private.sponsored_campaigns c
      where id=(p_details->>'campaign')::bigint and advertiser_id=p_buyer and review_state='published';
    elsif p_product='ad' then
      if settings.terms_url is null or settings.terms_url is distinct from p_details->>'accepted_terms_url' then raise exception 'Current advertising terms must be accepted'; end if;
      if coalesce(p_details->>'image_path','') <> '' and (
        p_details->>'image_path' !~ ('^' || p_buyer::text || '/[a-z0-9-]+[.](png|jpg|webp)$')
        or not exists (select 1 from storage.objects where bucket_id='studylab-ad-images' and name=p_details->>'image_path')
      ) then raise exception 'Invalid campaign image'; end if;
      if coalesce(p_details->>'accent','blue') not in ('blue','violet','green','orange') then
        raise exception 'Invalid campaign accent';
      end if;
      perform studylab_private.validate_ad_design(p_buyer,p_details);
      item.creative:=p_details;
      placement:=p_details->>'placement';
      if not coalesce(char_length(btrim(coalesce(p_details->>'title',''))) between 0 and 100 and
         char_length(btrim(coalesce(p_details->>'body',''))) between 0 and 250 and
         char_length(btrim(coalesce(p_details->>'label',''))) between 0 and 24 and
         (coalesce(p_details->>'link','')='' or (char_length(p_details->>'link') <= 1500 and p_details->>'link' ~ '^https://[A-Za-z0-9]' and coalesce(p_details->>'label','')<>'')) and (coalesce(p_details->>'title','')<>'' or coalesce(p_details->>'body','')<>'' or coalesce(p_details->>'image_path','')<>'' or coalesce(p_details->>'background_path','')<>'') and
         (p_details->>'seconds')::int between 5 and 30,false) then raise exception 'Invalid campaign'; end if;
    end if;
    item.amount_minor:=case
      when placement='banner' and settings.banner_enabled then settings.banner_minor
      when placement in ('left','right') and settings.popup_enabled then settings.corner_minor
      when placement='center' and settings.popup_enabled then settings.center_minor
    end;
    if item.amount_minor is null then raise exception 'Advertising format unavailable'; end if;
    if p_details->>'expected_amount_minor' is null or (p_details->>'expected_amount_minor')::int is distinct from item.amount_minor then raise exception 'Advertising price changed; refresh your quote'; end if;
    if p_environment='live' and placement in ('left','center','right') then
      perform studylab_private.lock_popup_slot(placement);
      if studylab_private.popup_slot_busy(placement,item.campaign_id,true) then raise exception 'This pop-up placement is currently in use'; end if;
      item.reservation_placement:=placement;
      item.reservation_until:=clock_timestamp()+interval '20 minutes';
    end if;
  end if;
  insert into studylab_private.checkout_orders(buyer,environment,product,amount_minor,months,creative,campaign_id,reservation_placement,reservation_until)
  values(item.buyer,item.environment,item.product,item.amount_minor,item.months,item.creative,item.campaign_id,item.reservation_placement,item.reservation_until)
  returning * into item;
  return jsonb_build_object('id',item.id,'amount_minor',item.amount_minor,'product',item.product);
end; $$;

-- Older clients can still request a manually verified renewal. Existing requests
-- can be reconciled by admins even if new sales have been paused.
create or replace function public.studylab_advertiser_request_renewal(p_id bigint)
returns void language plpgsql security definer set search_path='' as $$
declare publication_allowed boolean;
begin
  if auth.uid() is null or not exists (
    select 1 from studylab_private.approved_advertisers where user_id=auth.uid()
  ) then
    raise exception 'Approved advertiser account required' using errcode='42501';
  end if;
  select publication_enabled into publication_allowed
  from studylab_private.ad_settings where singleton for share;
  if publication_allowed is distinct from true then raise exception 'Ad publication temporarily disabled'; end if;
  update studylab_private.sponsored_campaigns
  set renewal_requested_at=coalesce(renewal_requested_at,now())
  where id=p_id and advertiser_id=auth.uid() and review_state='published';
  if not found then raise exception 'Campaign unavailable for renewal' using errcode='42501'; end if;
end;
$$;

revoke all on function public.studylab_create_checkout(uuid,text,text,jsonb),
  public.studylab_capture_checkout(uuid,text,text,integer),
  public.studylab_advertiser_submit_popup(text,text,text,text,text,integer)
from public,anon,authenticated;
grant execute on function public.studylab_create_checkout(uuid,text,text,jsonb),
  public.studylab_capture_checkout(uuid,text,text,integer) to service_role;
revoke all on function public.studylab_advertiser_request_renewal(bigint) from public,anon,authenticated;
grant execute on function public.studylab_advertiser_request_renewal(bigint) to authenticated;
create or replace function public.studylab_admin_ad_stats() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required'; end if;
 return jsonb_build_object('impressions',(select coalesce(sum(impressions),0) from studylab_private.ad_daily_stats),'clicks',(select coalesce(sum(clicks),0) from studylab_private.ad_daily_stats),'active',(select count(*) from studylab_private.sponsored_campaigns where review_state='published' and not paused and expires_at>now()),'pending',(select count(*) from studylab_private.sponsored_campaigns where review_state in ('pending','slot_conflict')),
 'active_advertisers',(select count(distinct advertiser_id) from studylab_private.sponsored_campaigns where review_state='published' and not paused and expires_at>now()),
 'revenue_by_package',(select coalesce(jsonb_object_agg(t.package,t.amount),'{}'::jsonb) from (select case when c.placement in ('left','right') then 'corner' else c.placement end package,sum(o.amount_minor) amount from studylab_private.checkout_orders o join studylab_private.sponsored_campaigns c on c.id=o.campaign_id where o.environment='live' and o.paid_at<=now() and o.product in ('ad','renew') group by 1)t),
 'daily_stats',(select coalesce(jsonb_agg(to_jsonb(t) order by t.day),'[]'::jsonb) from (select day,sum(impressions) impressions,sum(clicks) clicks from studylab_private.ad_daily_stats where day>=((now() at time zone 'Asia/Colombo')::date-29) group by day)t));
end; $$;
create or replace function public.studylab_admin_registration_growth(
  p_range text, p_start date default null, p_end date default null
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Colombo')::date;
  first_day date;
  last_day date := today;
  coverage date;
  width_days integer;
  cutoff timestamptz;
  activity jsonb;
  result jsonb;
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  select (min(created_at) at time zone 'Asia/Colombo')::date into coverage
  from auth.users where not coalesce(is_anonymous, false);

  case p_range
    when 'today' then first_day := today;
    when 'yesterday' then first_day := today - 1; last_day := first_day;
    when '7' then first_day := today - 6;
    when '30' then first_day := today - 29;
    when '90' then first_day := today - 89;
    when '365' then first_day := today - 364;
    when 'week' then first_day := today - (extract(isodow from today)::integer - 1);
    when 'month' then first_day := date_trunc('month', today::timestamp)::date;
    when 'year' then first_day := date_trunc('year', today::timestamp)::date;
    when 'lifetime' then first_day := coalesce(coverage, today);
    when 'custom' then first_day := p_start; last_day := p_end;
    else raise exception 'Unknown reporting period' using errcode = '22023';
  end case;

  if first_day is null or last_day is null or last_day < first_day
     or last_day > today or first_day < date '1900-01-01' then
    raise exception 'Choose valid historical dates' using errcode = '22023';
  end if;

  width_days := greatest(1, ((last_day - first_day + 1) + 29) / 30);
  cutoff := (last_day + 1)::timestamp at time zone 'Asia/Colombo';

  with registrations as (
    select (created_at at time zone 'Asia/Colombo')::date as day
    from auth.users
    where not coalesce(is_anonymous, false) and created_at < cutoff
  ), totals as (
    select count(*) as total, count(*) filter (where day < first_day) as opening,
           count(*) filter (where day >= first_day) as added,
           count(*) filter (where day < first_day and day >= first_day - (last_day - first_day + 1)) as previous
    from registrations
  ), counts as (
    select (day - first_day) / width_days as bucket, count(*) as added
    from registrations where day >= first_day group by 1
  ), points as (
    select first_day + bucket * width_days as start,
           least(last_day, first_day + (bucket + 1) * width_days - 1) as end,
           coalesce(counts.added, 0) as added,
           totals.opening + sum(coalesce(counts.added, 0)) over (order by bucket) as total
    from generate_series(0, (last_day - first_day) / width_days) as bins(bucket)
    left join counts using (bucket) cross join totals
  )
  select jsonb_build_object('total', totals.total, 'added', totals.added,
      'previous', case when p_range <> 'lifetime' then totals.previous end,
      'coverage_start', coverage,
      'periods', (select jsonb_agg(to_jsonb(points) order by points.start) from points))
  into result from totals;

  with retained_events as (
    select created_at, author_id as actor, 'posts' as metric
    from public.studylab_social_posts where status = 'approved'
    union all
    select created_at, author_id, 'comments'
    from public.studylab_social_comments where status = 'approved'
    union all
    select created_at, user_id, 'likes' from public.studylab_social_likes
    union all
    select created_at, user_id, 'reactions' from public.studylab_social_post_reactions
  ), local_events as (
    select created_at at time zone 'Asia/Colombo' as happened, actor, metric
    from retained_events
    where created_at >= first_day::timestamp at time zone 'Asia/Colombo'
      and created_at < cutoff
  ), heatmap as (
    select extract(isodow from happened)::integer as day,
           extract(hour from happened)::integer as hour, count(*) as count
    from local_events group by 1, 2
  )
  select jsonb_build_object(
    'posts', count(*) filter (where metric = 'posts'),
    'comments', count(*) filter (where metric = 'comments'),
    'likes', count(*) filter (where metric = 'likes'),
    'reactions', count(*) filter (where metric = 'reactions'),
    'contributors', count(distinct actor),
    'heatmap', coalesce((select jsonb_agg(to_jsonb(heatmap)) from heatmap), '[]'::jsonb)
  ) into activity from local_events;

  return result || jsonb_build_object('social', activity);
end;
$$;
create or replace function public.studylab_admin_revenue_periods()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  result jsonb;
  local_now timestamp := now() at time zone 'Asia/Colombo';
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if to_regclass('public.studylab_plus_billing_payments') is null then
    return null;
  end if;

  with payments as (
    select 'plus' as source, amount_minor, (recorded_at at time zone 'Asia/Colombo')::date as day
    from public.studylab_plus_billing_payments
    where environment = 'live' and currency = 'LKR' and state = 'confirmed' and recorded_at <= now()
    union all
    select 'ads',amount_minor,(paid_at at time zone 'Asia/Colombo')::date
    from studylab_private.checkout_orders
    where environment='live' and product in ('ad','renew') and paid_at<=now()
  ), monthly as (
    select date_trunc('month', day::timestamp)::date as month, sum(amount_minor) as total
    from payments where day >= (date_trunc('month', local_now) - interval '11 months')::date
    group by 1
  )
  select jsonb_build_object(
    'today', coalesce(sum(amount_minor) filter (where day = local_now::date), 0)::text,
    'week', coalesce(sum(amount_minor) filter (where day >= date_trunc('week', local_now)::date), 0)::text,
    'month', coalesce(sum(amount_minor) filter (where day >= date_trunc('month', local_now)::date), 0)::text,
    'year', coalesce(sum(amount_minor) filter (where day >= date_trunc('year', local_now)::date), 0)::text,
    'lifetime', coalesce(sum(amount_minor), 0)::text,
    'plus_minor',coalesce(sum(amount_minor) filter(where source='plus'),0)::text,
    'ads_minor',coalesce(sum(amount_minor) filter(where source='ads'),0)::text,
    'month_plus_minor',coalesce(sum(amount_minor) filter(where source='plus' and day>=date_trunc('month',local_now)::date),0)::text,
    'month_ads_minor',coalesce(sum(amount_minor) filter(where source='ads' and day>=date_trunc('month',local_now)::date),0)::text,
    'prior_week',coalesce(sum(amount_minor) filter(where day>= (date_trunc('week',local_now)-interval '7 days')::date and day<date_trunc('week',local_now)::date),0)::text,
    'prior_month',coalesce(sum(amount_minor) filter(where day>= (date_trunc('month',local_now)-interval '1 month')::date and day<date_trunc('month',local_now)::date),0)::text,
    'confirmed_count', count(*),
    'monthly', (select coalesce(jsonb_agg(jsonb_build_object('start', starts.month::date,
      'end', least(local_now::date, (starts.month + interval '1 month - 1 day')::date),
      'total', coalesce(monthly.total,0)::text) order by starts.month), '[]'::jsonb)
      from generate_series(date_trunc('month', local_now) - interval '11 months',
                           date_trunc('month', local_now), interval '1 month') starts(month)
      left join monthly on monthly.month = starts.month::date)
  ) into result from payments;

  return result;
end;
$$;
notify pgrst,'reload schema';
commit;
