begin;
-- Independent sales controls preserve delivery of already-purchased campaigns.
alter table studylab_private.ad_settings
 add column if not exists popup_publication_enabled boolean not null default true,
 add column if not exists left_publication_enabled boolean not null default true,
 add column if not exists center_publication_enabled boolean not null default true,
 add column if not exists right_publication_enabled boolean not null default true,
 add column if not exists banner_publication_enabled boolean not null default true;

create function studylab_private.ad_placement_sales_enabled(s studylab_private.ad_settings,p text)
returns boolean language sql immutable set search_path='' as $$
 select coalesce(s.publication_enabled and case p
  when 'banner' then s.banner_enabled and s.banner_publication_enabled
  when 'left' then s.popup_enabled and s.popup_publication_enabled and s.left_publication_enabled
  when 'center' then s.popup_enabled and s.popup_publication_enabled and s.center_publication_enabled
  when 'right' then s.popup_enabled and s.popup_publication_enabled and s.right_publication_enabled
  else false end,false);
$$;
revoke all on function studylab_private.ad_placement_sales_enabled(studylab_private.ad_settings,text) from public,anon,authenticated;
create or replace function public.studylab_admin_ad_settings(p_settings jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required'; end if;
 update studylab_private.ad_settings set
 publication_enabled=coalesce((p_settings->>'publication_enabled')::boolean,publication_enabled),
 terms_url=case when p_settings ? 'terms_url' then nullif(btrim(p_settings->>'terms_url'),'') else terms_url end,
 banner_publication_enabled=coalesce((p_settings->>'banner_publication_enabled')::boolean,banner_publication_enabled),
 popup_publication_enabled=coalesce((p_settings->>'popup_publication_enabled')::boolean,popup_publication_enabled),
 left_publication_enabled=coalesce((p_settings->>'left_publication_enabled')::boolean,left_publication_enabled),
 center_publication_enabled=coalesce((p_settings->>'center_publication_enabled')::boolean,center_publication_enabled),
 right_publication_enabled=coalesce((p_settings->>'right_publication_enabled')::boolean,right_publication_enabled),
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
    if not studylab_private.ad_placement_sales_enabled(settings,placement) then raise exception 'Advertising format unavailable: publication disabled'; end if;
    item.amount_minor:=case
      when placement='banner' then settings.banner_minor
      when placement in ('left','right') then settings.corner_minor
      when placement='center' then settings.center_minor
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
declare settings studylab_private.ad_settings%rowtype; placement text;
begin
  if auth.uid() is null or not exists (
    select 1 from studylab_private.approved_advertisers where user_id=auth.uid()
  ) then
    raise exception 'Approved advertiser account required' using errcode='42501';
  end if;
  select * into settings from studylab_private.ad_settings where singleton for share;
  if settings.publication_enabled is distinct from true then raise exception 'Ad publication temporarily disabled'; end if;
  select c.placement into placement from studylab_private.sponsored_campaigns c
  where c.id=p_id and c.advertiser_id=auth.uid() and c.review_state='published';
  if placement is null then raise exception 'Campaign unavailable for renewal' using errcode='42501'; end if;
  if not studylab_private.ad_placement_sales_enabled(settings,placement) then raise exception 'Advertising format unavailable: publication disabled'; end if;
  if placement in ('left','center','right') then
    perform studylab_private.lock_popup_slot(placement);
    if studylab_private.popup_slot_busy(placement,p_id,true) then raise exception 'This pop-up placement is currently in use'; end if;
  end if;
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
create or replace function public.studylab_popup_availability() returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb:='{}'::jsonb; p text; until_at timestamptz; held_until timestamptz; own_id bigint; state text; settings studylab_private.ad_settings%rowtype;
begin
 select * into settings from studylab_private.ad_settings where singleton;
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
  elsif not studylab_private.ad_placement_sales_enabled(settings,p) then state:='disabled'; until_at:=null;
  else state:='available'; until_at:=null;
  end if;
  result:=result||jsonb_build_object(p,jsonb_build_object('state',state,'available_at',until_at,'own_campaign_id',own_id,'checkout_hold',held_until is not null));
 end loop;
 return result;
end; $$;
revoke all on function public.studylab_popup_availability() from public,anon,authenticated;
grant execute on function public.studylab_popup_availability() to authenticated;


notify pgrst,'reload schema';
commit;
