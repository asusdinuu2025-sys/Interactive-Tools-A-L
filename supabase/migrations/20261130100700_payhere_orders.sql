begin;
create table studylab_private.checkout_orders (
  id uuid primary key default gen_random_uuid(),
  buyer uuid not null,
  environment text not null check(environment in ('sandbox','live')),
  product text not null check(product in ('plus','ad','renew')),
  amount_minor integer not null check(amount_minor>0),
  months integer,
  creative jsonb,
  campaign_id bigint references studylab_private.sponsored_campaigns,
  payment_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  unique(environment,payment_id)
);
alter table studylab_private.checkout_orders enable row level security;
revoke all on studylab_private.checkout_orders from public,anon,authenticated;

create function public.studylab_create_checkout(p_buyer uuid,p_environment text,p_product text,p_details jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item studylab_private.checkout_orders%rowtype;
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
    if not exists(select 1 from studylab_private.approved_advertisers where user_id=p_buyer) then
      raise exception 'Eligible advertiser required';
    end if;
    if p_product='renew' then
      select id,c.placement into strict item.campaign_id,placement from studylab_private.sponsored_campaigns c
      where id=(p_details->>'campaign')::bigint and advertiser_id=p_buyer and review_state='published';
    elsif p_product='ad' then
      item.creative:=p_details;
      placement:=p_details->>'placement';
      if not coalesce(char_length(btrim(p_details->>'title')) between 1 and 100 and
         char_length(btrim(p_details->>'body')) between 1 and 250 and
         char_length(btrim(p_details->>'label')) between 1 and 24 and
         char_length(p_details->>'link') <= 1500 and p_details->>'link' ~ '^https://[A-Za-z0-9]' and
         (p_details->>'seconds')::int between 5 and 30,false) then raise exception 'Invalid campaign'; end if;
    end if;
    item.amount_minor:=case placement when 'banner' then 49900 when 'left' then 99900 when 'right' then 99900 when 'center' then 149900 end;
  end if;
  insert into studylab_private.checkout_orders(buyer,environment,product,amount_minor,months,creative,campaign_id)
  values(item.buyer,item.environment,item.product,item.amount_minor,item.months,item.creative,item.campaign_id)
  returning * into item;
  return jsonb_build_object('id',item.id,'amount_minor',item.amount_minor,'product',item.product);
end; $$;

create function public.studylab_capture_checkout(p_order uuid,p_environment text,p_payment text,p_amount integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  o studylab_private.checkout_orders%rowtype;
  ends timestamptz;
begin
  select * into strict o from studylab_private.checkout_orders where id=p_order and environment=p_environment for update;
  if p_amount is distinct from o.amount_minor or coalesce(length(p_payment),0) not between 1 and 128 then
    raise exception 'Payment mismatch';
  end if;
  if o.payment_id=p_payment then return; end if;
  if o.paid_at is not null then raise exception 'Order already paid'; end if;
  update studylab_private.checkout_orders set payment_id=p_payment,paid_at=now() where id=o.id;
  if o.environment='sandbox' then return; end if;
  perform 1 from auth.users where id=o.buyer for update;
  if o.product='plus' then
    select greatest(now(),max(s.paid_until)) + make_interval(months=>o.months) into ends
    from public.studylab_plus_billing_subscriptions s join public.studylab_plus_billing_orders b
    on b.id=s.order_id and b.environment=s.environment
    where b.user_id=o.buyer and b.environment='live' and s.state in ('active','cancelled');
    insert into public.studylab_plus_billing_orders(id,user_id,environment,plan_months,amount_minor)
    values(o.id,o.buyer,'live',o.months,o.amount_minor);
    insert into public.studylab_plus_billing_payments(environment,provider_payment_id,order_id,amount_minor,currency,state)
    values('live',p_payment,o.id,o.amount_minor,'LKR','confirmed');
    insert into public.studylab_plus_billing_subscriptions(order_id,environment,provider_subscription_id,state,paid_until)
    values(o.id,'live','one-time-'||o.id,'active',ends);
  elsif o.product='ad' then
    insert into studylab_private.sponsored_campaigns(placement,title,body,link,label,seconds,advertiser_id)
    values(o.creative->>'placement',o.creative->>'title',o.creative->>'body',o.creative->>'link',
      o.creative->>'label',(o.creative->>'seconds')::int,o.buyer) returning id into o.campaign_id;
    update studylab_private.checkout_orders set campaign_id=o.campaign_id where id=o.id;
  else
    update studylab_private.sponsored_campaigns set expires_at=greatest(now(),expires_at)+interval '168 hours',
      renewal_requested_at=null where id=o.campaign_id and advertiser_id=o.buyer and review_state='published';
    if not found then raise exception 'Campaign removed during checkout'; end if;
  end if;
end; $$;
revoke all on function public.studylab_create_checkout(uuid,text,text,jsonb),
 public.studylab_capture_checkout(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.studylab_create_checkout(uuid,text,text,jsonb),
 public.studylab_capture_checkout(uuid,text,text,integer) to service_role;
revoke execute on function public.studylab_advertiser_submit_popup(text,text,text,text,text,integer)
from authenticated;
create view studylab_private.plus_entitlements as
  select user_id,case when bool_or(expires_at is null) then null else max(expires_at) end as expires_at
  from (
    select user_id,expires_at from public.studylab_plus_grants
    union all
    select b.user_id,s.paid_until from public.studylab_plus_billing_orders b
    join public.studylab_plus_billing_subscriptions s on s.order_id=b.id and s.environment=b.environment
    where b.environment='live' and s.state in ('active','cancelled') and s.paid_until is not null
  ) entries group by user_id;
revoke all on studylab_private.plus_entitlements from public,anon,authenticated;

create or replace function public.studylab_plus_status() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  enabled boolean;
  entitlement studylab_private.plus_entitlements%rowtype;
begin
  if uid is null or not exists(select 1 from auth.users u join public.studylab_profiles p on p.id=u.id
    where u.id=uid and not coalesce(u.is_anonymous,false) and p.deleted_at is null)
  then raise exception 'Registered profile required' using errcode='42501'; end if;
  select s.enabled into enabled from public.studylab_plus_settings s where s.singleton;
  select * into entitlement from studylab_private.plus_entitlements where user_id=uid;
  return jsonb_build_object('enabled',enabled,'active',coalesce(enabled and entitlement.user_id is not null
    and (entitlement.expires_at is null or entitlement.expires_at>now()),false),
    'granted',exists(select 1 from public.studylab_plus_grants where user_id=uid and (expires_at is null or expires_at>now())),
    'expires_at',entitlement.expires_at,'billing_ready',false);
end; $$;
create or replace function public.studylab_plus_public_styles(p_users uuid[]) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or coalesce(cardinality(p_users),0)>100 then return '{}'::jsonb; end if;
 select coalesce(jsonb_object_agg(g.user_id::text,jsonb_build_object('active',true,'cover',coalesce(a.cover,'default'),'frame',coalesce(a.frame,'default'),'effect',coalesce(a.effect,'default'),'bubble',coalesce(a.bubble,'default'),'pattern',coalesce(a.pattern,'default'),'cardPattern',coalesce(a.card_pattern,'default'),'cardGlow',coalesce(a.card_glow,'default'),'chatFont',coalesce(a.chat_font,'default'),'rankDailyColor',coalesce(a.details->>'rankDailyColor','default'),'rankWeeklyColor',coalesce(a.details->>'rankWeeklyColor','default'),'rankPattern',coalesce(a.details->>'rankPattern','default'))),'{}'::jsonb) into result
 from studylab_private.plus_entitlements g join public.studylab_plus_settings s on s.singleton and s.enabled
 join auth.users u on u.id=g.user_id join public.studylab_profiles p on p.id=u.id
 left join public.studylab_plus_appearance a on a.user_id=g.user_id
 where g.user_id=any(p_users) and not coalesce(u.is_anonymous,false) and p.deleted_at is null and (g.expires_at is null or g.expires_at>now());
 return result;
end; $$;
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
    where environment='live' and product in ('ad','renew') and paid_at is not null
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

revoke all on function public.studylab_admin_revenue_periods() from public, anon;
grant execute on function public.studylab_admin_revenue_periods() to authenticated;

commit;


