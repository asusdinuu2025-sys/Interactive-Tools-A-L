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
 banner_enabled=(p_settings->>'banner_enabled')::boolean,popup_enabled=(p_settings->>'popup_enabled')::boolean,
 banner_minor=(p_settings->>'banner_minor')::int,corner_minor=(p_settings->>'corner_minor')::int,center_minor=(p_settings->>'center_minor')::int,
 min_interval=(p_settings->>'min_interval')::int,daily_limit=(p_settings->>'daily_limit')::int where singleton;
 insert into studylab_private.activity(actor,action,target) values(auth.uid(),'Update advertising settings','advertising');
end; $$;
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
    if not exists(select 1 from studylab_private.ad_settings where singleton and publication_enabled) then raise exception 'Ad publication temporarily disabled'; end if;
    if p_product not in ('ad','renew') or not exists(select 1 from studylab_private.approved_advertisers where user_id=p_buyer) then
      raise exception 'Verified adult advertiser required';
    end if;
    if p_product='renew' then
      select id,c.placement into strict item.campaign_id,placement from studylab_private.sponsored_campaigns c
      where id=(p_details->>'campaign')::bigint and advertiser_id=p_buyer and review_state='published';
    elsif p_product='ad' then
      if not exists(select 1 from studylab_private.ad_settings where singleton and terms_url is not null and terms_url=p_details->>'accepted_terms_url') then raise exception 'Current advertising terms must be accepted'; end if;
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
create or replace function public.studylab_admin_ad_stats() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required'; end if;
 return jsonb_build_object('impressions',(select coalesce(sum(impressions),0) from studylab_private.ad_daily_stats),'clicks',(select coalesce(sum(clicks),0) from studylab_private.ad_daily_stats),'active',(select count(*) from studylab_private.sponsored_campaigns where review_state='published' and not paused and expires_at>now()),'pending',(select count(*) from studylab_private.sponsored_campaigns where review_state in ('pending','slot_conflict')),
 'active_advertisers',(select count(distinct advertiser_id) from studylab_private.sponsored_campaigns where review_state='published' and not paused and expires_at>now()),
 'revenue_by_package',(select coalesce(jsonb_object_agg(t.package,t.amount),'{}'::jsonb) from (select case when c.placement in ('left','right') then 'corner' else c.placement end package,sum(o.amount_minor) amount from studylab_private.checkout_orders o join studylab_private.sponsored_campaigns c on c.id=o.campaign_id where o.environment='live' and o.paid_at is not null and o.product in ('ad','renew') group by 1)t),
 'daily_stats',(select coalesce(jsonb_agg(to_jsonb(t) order by t.day),'[]'::jsonb) from (select day,sum(impressions) impressions,sum(clicks) clicks from studylab_private.ad_daily_stats where day>=((now() at time zone 'Asia/Colombo')::date-29) group by day)t));
end; $$;
notify pgrst,'reload schema';
commit;
