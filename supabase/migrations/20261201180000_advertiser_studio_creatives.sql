begin;
alter table studylab_private.sponsored_campaigns
  add column design jsonb not null default '{}'::jsonb,
  drop constraint sponsored_campaigns_review_state_check,
  add constraint sponsored_campaigns_review_state_check check (review_state in ('published','pending','slot_conflict','removed')),
  drop constraint sponsored_campaigns_title_check,
  add constraint sponsored_campaigns_title_check check (char_length(btrim(title)) <= 100),
  drop constraint sponsored_campaigns_body_check,
  add constraint sponsored_campaigns_body_check check (char_length(btrim(body)) <= 250),
  drop constraint sponsored_campaigns_label_check,
  add constraint sponsored_campaigns_label_check check (char_length(btrim(label)) <= 24),
  drop constraint sponsored_campaigns_link_check,
  add constraint sponsored_campaigns_link_check check (link='' or (char_length(link)<=1500 and link ~ '^https://[A-Za-z0-9]'));
create table studylab_private.ad_daily_stats (
  campaign_id bigint not null references studylab_private.sponsored_campaigns(id),
  day date not null, impressions bigint not null default 0, clicks bigint not null default 0,
  primary key(campaign_id,day)
);
alter table studylab_private.ad_daily_stats enable row level security;
revoke all on studylab_private.ad_daily_stats from public,anon,authenticated;
-- Short-lived, private deduplication keys; never returned to advertisers.
create table studylab_private.ad_daily_seen (
  campaign_id bigint not null, day date not null, viewer uuid not null, event text not null check(event in ('impression','click')),
  primary key(campaign_id,day,viewer,event)
);
alter table studylab_private.ad_daily_seen enable row level security;
revoke all on studylab_private.ad_daily_seen from public,anon,authenticated;
create index ad_daily_seen_day_idx on studylab_private.ad_daily_seen(day);
create table studylab_private.ad_settings(
 singleton boolean primary key default true check(singleton),
 banner_enabled boolean not null default true, popup_enabled boolean not null default true,
 banner_minor integer not null default 49900 check(banner_minor between 100 and 100000000),
 corner_minor integer not null default 99900 check(corner_minor between 100 and 100000000),
 center_minor integer not null default 149900 check(center_minor between 100 and 100000000),
 min_interval integer not null default 15 check(min_interval between 15 and 1440),
 daily_limit integer not null default 2 check(daily_limit between 1 and 5),
 check(banner_minor<corner_minor and corner_minor<center_minor)
);
alter table studylab_private.ad_settings enable row level security;
revoke all on studylab_private.ad_settings from public,anon,authenticated;
insert into studylab_private.ad_settings(singleton) values(true);
create function public.studylab_ad_settings() returns jsonb
language sql stable security definer set search_path='' as $$
 select to_jsonb(s)-'singleton' from studylab_private.ad_settings s where singleton;
$$;
create function public.studylab_admin_ad_settings(p_settings jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required'; end if;
 update studylab_private.ad_settings set
 banner_enabled=(p_settings->>'banner_enabled')::boolean,popup_enabled=(p_settings->>'popup_enabled')::boolean,
 banner_minor=(p_settings->>'banner_minor')::int,corner_minor=(p_settings->>'corner_minor')::int,center_minor=(p_settings->>'center_minor')::int,
 min_interval=(p_settings->>'min_interval')::int,daily_limit=(p_settings->>'daily_limit')::int where singleton;
 insert into studylab_private.activity(actor,action,target) values(auth.uid(),'Update advertising settings','advertising');
end; $$;
revoke all on function public.studylab_ad_settings(),public.studylab_admin_ad_settings(jsonb) from public,anon,authenticated;
grant execute on function public.studylab_ad_settings() to anon,authenticated;
grant execute on function public.studylab_admin_ad_settings(jsonb) to authenticated;

create function studylab_private.validate_ad_design(buyer uuid,d jsonb)
returns void language plpgsql set search_path='' as $$
begin
  if coalesce(d->>'background_path','')<>'' and (
    d->>'background_path' !~ ('^'||buyer::text||'/[a-z0-9-]+[.](png|jpg|webp)$')
    or not exists(select 1 from storage.objects where bucket_id='studylab-ad-images' and name=d->>'background_path')
  ) then raise exception 'Invalid background image'; end if;
  if coalesce(d->>'bg_color','#172c4e') !~ '^#[0-9a-fA-F]{6}$'
    or coalesce(d->>'text_color','#ffffff') !~ '^#[0-9a-fA-F]{6}$'
    or coalesce(d->>'button_color','#2563eb') !~ '^#[0-9a-fA-F]{6}$'
    or coalesce((d->>'darkness')::int,65) not between 0 and 100
    or coalesce((d->>'blur')::int,0) not between 0 and 12
    or coalesce(d->>'image_position','right') not in ('left','right')
    or coalesce(d->>'image_ratio','square') not in ('square','portrait')
    or coalesce(d->>'corner_shape','rounded') not in ('square','rounded','round')
    then raise exception 'Invalid creative style'; end if;
end; $$;
create function studylab_private.ad_design(d jsonb) returns jsonb
language sql immutable set search_path='' as $$
select jsonb_strip_nulls(jsonb_build_object(
 'background_path',nullif(d->>'background_path',''),'bg_color',d->>'bg_color','text_color',d->>'text_color',
 'button_color',d->>'button_color','darkness',d->>'darkness','blur',d->>'blur',
 'image_position',d->>'image_position','image_ratio',d->>'image_ratio','corner_shape',d->>'corner_shape'));
$$;

-- A separate exclusive inventory slot for each paid/sponsored pop-up placement.
-- Official administrative messages use their original unrelated system.
alter table studylab_private.checkout_orders
 add column reservation_placement text check(reservation_placement in ('left','center','right')),
 add column reservation_until timestamptz;
create index sponsored_slot_lookup on studylab_private.sponsored_campaigns(placement,review_state,expires_at);
create index sponsored_checkout_hold_lookup on studylab_private.checkout_orders(reservation_placement,reservation_until)
 where environment='live' and paid_at is null and reservation_placement is not null;

create function studylab_private.lock_popup_slot(p_placement text) returns void
language plpgsql set search_path='' as $$
begin
 if p_placement in ('left','center','right') then
  perform pg_catalog.pg_advisory_xact_lock(617203,case p_placement when 'left' then 1 when 'center' then 2 else 3 end);
 end if;
end; $$;

create function studylab_private.popup_slot_busy(p_placement text,p_exclude bigint default null,p_waiting boolean default false)
returns boolean language sql volatile set search_path='' as $$
select exists(
 select 1 from studylab_private.sponsored_campaigns c
 where c.placement=p_placement and c.id is distinct from p_exclude and (
  (c.review_state='published' and c.expires_at>clock_timestamp())
  or (c.review_state='pending' and (not (c.design ? 'previous_expiry') or c.expires_at>clock_timestamp()))
  or (p_waiting and c.review_state='slot_conflict')
 ))
 or exists(select 1 from studylab_private.checkout_orders o
 where o.environment='live' and o.paid_at is null and o.reservation_placement=p_placement and o.reservation_until>clock_timestamp());
$$;

create function studylab_private.guard_popup_slot() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.placement not in ('left','center','right') then return new; end if;
 -- Updates that release a slot, or merely pause/edit an existing term, do not acquire inventory.
 if new.review_state not in ('published','pending') then return new; end if;
 if new.review_state='published' and new.expires_at<=clock_timestamp() then return new; end if;
 if new.review_state='pending' and new.design ? 'previous_expiry' and new.expires_at<=clock_timestamp() then return new; end if;
 if tg_op='UPDATE' then
  if new.placement=old.placement and new.expires_at<=old.expires_at and
    ((old.review_state='published' and new.review_state in ('published','pending')) or
     (old.review_state='pending' and new.review_state='pending')) then return new; end if;
 end if;
 perform studylab_private.lock_popup_slot(new.placement);
 if studylab_private.popup_slot_busy(new.placement,new.id,false) then
  raise exception 'This pop-up placement is currently in use' using errcode='P0001';
 end if;
 return new;
end; $$;
create trigger enforce_exclusive_popup_slot before insert or update on studylab_private.sponsored_campaigns
for each row execute function studylab_private.guard_popup_slot();

create function public.studylab_popup_availability() returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb:='{}'::jsonb; p text; until_at timestamptz; held_until timestamptz; own_id bigint; state text;
begin
 foreach p in array array['left','center','right'] loop
  select max(c.expires_at) into until_at from studylab_private.sponsored_campaigns c where c.placement=p and c.expires_at>clock_timestamp()
   and (c.review_state='published' or (c.review_state='pending' and c.design ? 'previous_expiry'));
  select max(c.id) into own_id from studylab_private.sponsored_campaigns c where c.placement=p and c.advertiser_id=auth.uid() and c.review_state='published' and c.expires_at>clock_timestamp();
  select max(o.reservation_until) into held_until from studylab_private.checkout_orders o where o.environment='live' and o.paid_at is null and o.reservation_placement=p and o.reservation_until>clock_timestamp();
  if exists(select 1 from studylab_private.sponsored_campaigns c where c.placement=p and c.review_state='pending' and not(c.design ? 'previous_expiry')) then
   state:='review'; until_at:=null;
  elsif until_at is not null then state:='booked'; until_at:=greatest(until_at,held_until);
  elsif held_until is not null then state:='checkout'; until_at:=held_until;
  elsif exists(select 1 from studylab_private.sponsored_campaigns c where c.placement=p and c.review_state='slot_conflict') then state:='waiting'; until_at:=null;
  else state:='available'; until_at:=null;
  end if;
  result:=result||jsonb_build_object(p,jsonb_build_object('state',state,'available_at',until_at,'own_campaign_id',own_id,'checkout_hold',held_until is not null));
 end loop;
 return result;
end; $$;
revoke all on function public.studylab_popup_availability() from public,anon,authenticated;
grant execute on function public.studylab_popup_availability() to authenticated;

create or replace function public.studylab_create_checkout(p_buyer uuid,p_environment text,p_product text,p_details jsonb)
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
    if p_product not in ('ad','renew') or not exists(select 1 from studylab_private.approved_advertisers where user_id=p_buyer) then
      raise exception 'Verified adult advertiser required';
    end if;
    if p_product='renew' then
      select id,c.placement into strict item.campaign_id,placement from studylab_private.sponsored_campaigns c
      where id=(p_details->>'campaign')::bigint and advertiser_id=p_buyer and review_state='published';
    elsif p_product='ad' then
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
    select case placement when 'banner' then s.banner_minor when 'left' then s.corner_minor when 'right' then s.corner_minor when 'center' then s.center_minor end
    into item.amount_minor from studylab_private.ad_settings s where s.singleton and
      ((placement='banner' and s.banner_enabled) or (placement in ('left','right','center') and s.popup_enabled));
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
create or replace function public.studylab_capture_checkout(p_order uuid,p_environment text,p_payment text,p_amount integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  o studylab_private.checkout_orders%rowtype;
  ends timestamptz;
  slot text;
  campaign_state text;
  original studylab_private.sponsored_campaigns%rowtype;
begin
  select * into strict o from studylab_private.checkout_orders where id=p_order and environment=p_environment for update;
  if p_amount is distinct from o.amount_minor or coalesce(length(p_payment),0) not between 1 and 128 then
    raise exception 'Payment mismatch';
  end if;
  if o.payment_id=p_payment then return; end if;
  if o.paid_at is not null then raise exception 'Order already paid'; end if;
  if o.environment='live' and o.product='ad' then slot:=o.creative->>'placement';
  elsif o.environment='live' and o.product='renew' then select c.placement into slot from studylab_private.sponsored_campaigns c where c.id=o.campaign_id;
  end if;
  perform studylab_private.lock_popup_slot(slot);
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
    campaign_state:='pending';
    if slot in ('left','center','right') and studylab_private.popup_slot_busy(slot,null,false) then campaign_state:='slot_conflict'; end if;
    insert into studylab_private.sponsored_campaigns(placement,title,body,link,label,seconds,advertiser_id,image_path,accent,design,review_state,paused)
    values(o.creative->>'placement',coalesce(o.creative->>'title',''),coalesce(o.creative->>'body',''),coalesce(o.creative->>'link',''),
      coalesce(o.creative->>'label',''),(o.creative->>'seconds')::int,o.buyer,nullif(o.creative->>'image_path',''),coalesce(o.creative->>'accent','blue'),studylab_private.ad_design(o.creative),campaign_state,true) returning id into o.campaign_id;
    update studylab_private.checkout_orders set campaign_id=o.campaign_id where id=o.id;
  else
    select * into strict original from studylab_private.sponsored_campaigns where id=o.campaign_id and advertiser_id=o.buyer;
    if slot in ('left','center','right') and (original.review_state<>'published' or studylab_private.popup_slot_busy(slot,original.id,false)) then
      -- An expired checkout may still be paid at the provider. Record the verified receipt,
      -- but never overlap a booked placement. Admin can resolve or refund this campaign.
      insert into studylab_private.sponsored_campaigns(placement,title,body,link,label,seconds,advertiser_id,image_path,accent,design,review_state,paused)
      values(original.placement,original.title,original.body,original.link,original.label,original.seconds,original.advertiser_id,
       original.image_path,original.accent,original.design-'previous_expiry','slot_conflict',true) returning id into o.campaign_id;
      update studylab_private.checkout_orders set campaign_id=o.campaign_id where id=o.id;
    else
      update studylab_private.sponsored_campaigns set expires_at=greatest(now(),expires_at)+interval '168 hours',
        renewal_requested_at=null where id=o.campaign_id and advertiser_id=o.buyer and review_state='published';
      if not found then raise exception 'Campaign removed during checkout'; end if;
    end if;
  end if;
end; $$;
create or replace function public.studylab_advertiser_campaigns()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id=auth.uid() and not coalesce(is_anonymous,false)) then
    raise exception 'Registered account required' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(c) order by c.id desc)
    from (select id, title, placement, review_state, paused, expires_at, renewal_requested_at, image_path, accent, design, body, link, label, seconds,
          (select coalesce(sum(impressions),0) from studylab_private.ad_daily_stats s where s.campaign_id=sponsored_campaigns.id) impressions,
          (select coalesce(sum(clicks),0) from studylab_private.ad_daily_stats s where s.campaign_id=sponsored_campaigns.id) clicks,
          (select coalesce(jsonb_agg(jsonb_build_object('day',s.day,'impressions',s.impressions,'clicks',s.clicks) order by s.day),'[]'::jsonb) from studylab_private.ad_daily_stats s where s.campaign_id=sponsored_campaigns.id and s.day>=((now() at time zone 'Asia/Colombo')::date-29)) daily_stats
          from studylab_private.sponsored_campaigns
          where advertiser_id = auth.uid() order by id desc limit 25) c), '[]'::jsonb);
end;
$$;
create or replace function public.studylab_sponsored_campaigns(p_popup boolean)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  membership jsonb;
  paid_entitlement boolean;
begin
  if p_popup is null or not exists(select 1 from studylab_private.ad_settings where singleton and case when p_popup then popup_enabled else banner_enabled end) then return '[]'::jsonb; end if;
  if p_popup then
    if auth.uid() is null or to_regprocedure('public.studylab_plus_status()') is null then
      return '[]'::jsonb;
    end if;
    begin
      execute 'select public.studylab_plus_status()' into membership;
      if membership->'active' is distinct from 'false'::jsonb then return '[]'::jsonb; end if;
      if to_regclass('public.studylab_plus_billing_subscriptions') is not null then
        execute $paid$
          select exists (
            select 1 from public.studylab_plus_billing_subscriptions s
            join public.studylab_plus_billing_orders o on o.id = s.order_id and o.environment = s.environment
            where o.user_id = auth.uid() and s.environment = 'live'
              and s.state in ('active', 'cancelled') and s.paid_until > now()
          )
        $paid$ into paid_entitlement;
        if paid_entitlement then return '[]'::jsonb; end if;
      end if;
    exception when insufficient_privilege then
      return '[]'::jsonb;
    end;
  end if;
  return coalesce((select jsonb_agg(to_jsonb(c) order by case when p_popup then md5(c.id::text || current_date::text || coalesce(auth.uid()::text,'')) else '' end, c.published_at desc, c.id desc)
    from (select id, placement, title, body, link, label, seconds, published_at, expires_at, image_path, accent, design
      from studylab_private.sponsored_campaigns
      where review_state = 'published' and not paused and expires_at > now() and (placement <> 'banner') = p_popup
      order by case when p_popup then md5(id::text || (current_date::text) || coalesce(auth.uid()::text,'')) else '' end, published_at desc, id desc limit case when p_popup then 5 else 20 end) c), '[]'::jsonb);
end;
$$;
create or replace function public.studylab_admin_review_campaign(
  p_id bigint, p_action text, p_title text default null, p_body text default null,
  p_link text default null, p_label text default null
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_action = 'edit' then
    update studylab_private.sponsored_campaigns
    set title = btrim(p_title), body = btrim(p_body), link = btrim(p_link), label = btrim(p_label)
    where id = p_id and review_state <> 'removed';
  elsif p_action = 'approve' then
    update studylab_private.sponsored_campaigns set review_state='published',paused=false,
      published_at=now(),expires_at=case when design->>'previous_expiry' is not null then (design->>'previous_expiry')::timestamptz else now()+interval '168 hours' end,
      design=design-'previous_expiry'
    where id=p_id and review_state in ('pending','slot_conflict') and exists(select 1 from studylab_private.approved_advertisers where user_id=advertiser_id);
  elsif p_action = 'remove' then
    update studylab_private.sponsored_campaigns
    set review_state = 'removed', paused = true, renewal_requested_at = null where id = p_id and review_state <> 'removed';
  else
    raise exception 'Unknown review action' using errcode = '22023';
  end if;
  if not found then
    raise exception 'Campaign is unavailable for this action' using errcode = '22023';
  end if;
  insert into studylab_private.activity(actor, action, target)
  values (auth.uid(), initcap(p_action) || ' sponsored campaign', p_id::text);
end;
$$;
grant execute on function public.studylab_admin_allow_advertiser(uuid) to authenticated;

create function public.studylab_advertiser_eligible() returns boolean
language sql stable security definer set search_path='' as $$
select exists(select 1 from studylab_private.approved_advertisers where user_id=auth.uid());
$$;
create function public.studylab_advertiser_manage(p_id bigint,p_action text,p_title text default null,p_body text default null,p_link text default null,p_label text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  if p_action='remove' then
    update studylab_private.sponsored_campaigns set paused=true,review_state='removed' where id=p_id and advertiser_id=auth.uid() and review_state='published';
  elsif p_action in ('pause','resume') then
    update studylab_private.sponsored_campaigns set paused=(p_action='pause') where id=p_id and advertiser_id=auth.uid() and review_state='published' and expires_at>now();
  elsif p_action='edit' then
    if coalesce(p_title,'')='' and coalesce(p_body,'')='' then raise exception 'Enter title or description'; end if;
    if coalesce(p_link,'')<>'' and (p_link !~ '^https://[A-Za-z0-9]' or coalesce(p_label,'')='') then raise exception 'Invalid destination'; end if;
    update studylab_private.sponsored_campaigns set title=coalesce(p_title,''),body=coalesce(p_body,''),link=coalesce(p_link,''),label=coalesce(p_label,''),
      paused=true, review_state='pending', design=design||jsonb_build_object('previous_expiry',expires_at)
      where id=p_id and advertiser_id=auth.uid() and review_state='published' and expires_at>now();
  else raise exception 'Unknown action'; end if;
  if not found then raise exception 'Campaign unavailable'; end if;
end; $$;

create function public.studylab_record_ad_event(p_id bigint,p_event text) returns void
language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'Asia/Colombo')::date;
begin
 if auth.uid() is null or p_event not in ('impression','click') or not exists(select 1 from auth.users where id=auth.uid() and not coalesce(is_anonymous,false)) then return; end if;
 if not exists(select 1 from studylab_private.sponsored_campaigns where id=p_id and review_state='published' and not paused and expires_at>now()) then return; end if;
 insert into studylab_private.ad_daily_seen(campaign_id,day,viewer,event) values(p_id,d,auth.uid(),p_event) on conflict do nothing;
 if not found then return; end if;
 insert into studylab_private.ad_daily_stats(campaign_id,day,impressions,clicks) values(p_id,d,(p_event='impression')::int,(p_event='click')::int)
 on conflict(campaign_id,day) do update set impressions=studylab_private.ad_daily_stats.impressions+excluded.impressions, clicks=studylab_private.ad_daily_stats.clicks+excluded.clicks;
 delete from studylab_private.ad_daily_seen where day<d-1;
end; $$;
create function public.studylab_admin_ad_stats() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required'; end if;
 return jsonb_build_object('impressions',(select coalesce(sum(impressions),0) from studylab_private.ad_daily_stats),'clicks',(select coalesce(sum(clicks),0) from studylab_private.ad_daily_stats),'active',(select count(*) from studylab_private.sponsored_campaigns where review_state='published' and not paused and expires_at>now()),'pending',(select count(*) from studylab_private.sponsored_campaigns where review_state in ('pending','slot_conflict')),
 'daily_stats',(select coalesce(jsonb_agg(to_jsonb(t) order by t.day),'[]'::jsonb) from (select day,sum(impressions) impressions,sum(clicks) clicks from studylab_private.ad_daily_stats where day>=((now() at time zone 'Asia/Colombo')::date-29) group by day)t));
end; $$;
revoke all on function public.studylab_advertiser_eligible(),public.studylab_advertiser_manage(bigint,text,text,text,text,text),public.studylab_record_ad_event(bigint,text),public.studylab_admin_ad_stats() from public,anon,authenticated;
grant execute on function public.studylab_advertiser_eligible(),public.studylab_advertiser_manage(bigint,text,text,text,text,text),public.studylab_record_ad_event(bigint,text),public.studylab_admin_ad_stats() to authenticated;
create function public.studylab_advertiser_edit_creative(p_id bigint,p_details jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare old studylab_private.sponsored_campaigns%rowtype;
begin
 if auth.uid() is null or not exists(select 1 from studylab_private.approved_advertisers where user_id=auth.uid()) then raise exception 'Verified adult advertiser required'; end if;
 select * into strict old from studylab_private.sponsored_campaigns where id=p_id and advertiser_id=auth.uid() and review_state='published' and expires_at>now() for update;
 if p_details->>'placement' is distinct from old.placement then raise exception 'Placement cannot change during a paid campaign'; end if;
 perform studylab_private.validate_ad_design(auth.uid(),p_details);
 if coalesce(p_details->>'image_path','')<>'' and (p_details->>'image_path' !~ ('^'||auth.uid()::text||'/[a-z0-9-]+[.](png|jpg|webp)$') or not exists(select 1 from storage.objects where bucket_id='studylab-ad-images' and name=p_details->>'image_path')) then raise exception 'Invalid campaign image'; end if;
 if coalesce(p_details->>'accent','blue') not in ('blue','violet','green','orange') or not coalesce((p_details->>'seconds')::int between 5 and 30,false) then raise exception 'Invalid campaign design'; end if;
 if char_length(coalesce(p_details->>'title',''))>100 or char_length(coalesce(p_details->>'body',''))>250 or char_length(coalesce(p_details->>'label',''))>24 or char_length(coalesce(p_details->>'link',''))>1500 then raise exception 'Creative text too long'; end if;
 if coalesce(p_details->>'link','')<>'' and (p_details->>'link' !~ '^https://[A-Za-z0-9]' or coalesce(p_details->>'label','')='') then raise exception 'Invalid destination'; end if;
 if coalesce(p_details->>'title','')='' and coalesce(p_details->>'body','')='' and coalesce(p_details->>'image_path','')='' and coalesce(p_details->>'background_path','')='' then raise exception 'Creative must have content'; end if;
 update studylab_private.sponsored_campaigns set title=coalesce(p_details->>'title',''),body=coalesce(p_details->>'body',''),
 link=coalesce(p_details->>'link',''),label=coalesce(p_details->>'label',''),seconds=(p_details->>'seconds')::int,
 image_path=nullif(p_details->>'image_path',''),accent=coalesce(p_details->>'accent','blue'),
 design=studylab_private.ad_design(p_details)||jsonb_build_object('previous_expiry',old.expires_at),review_state='pending',paused=true where id=p_id;
end; $$;
revoke all on function public.studylab_advertiser_edit_creative(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.studylab_advertiser_edit_creative(bigint,jsonb) to authenticated;

notify pgrst,'reload schema';
commit;
