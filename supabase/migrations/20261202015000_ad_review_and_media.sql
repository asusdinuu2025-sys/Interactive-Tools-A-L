begin;

alter table studylab_private.ad_settings
  add column review_required boolean not null default true;

create function studylab_private.ad_review_required()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((select review_required from studylab_private.ad_settings where singleton), true)
$$;

-- Admin search accepts a name or username; an email must match exactly.
create function public.studylab_admin_advertiser_lookup(p_query text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  needle text := lower(btrim(coalesce(p_query, '')));
  exact_email boolean := strpos(needle, '@') > 1;
begin
  perform studylab_private.require_ad_admin();
  if left(needle, 1) = '@' then needle := substr(needle, 2); end if;
  if length(needle) not between 2 and 254 then
    raise exception 'Enter a name, username or registered email.';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(matches)) from (
    select u.id, p.display_name, p.username,
      case when exact_email then u.email end as matched_email,
      exists (select 1 from studylab_private.approved_advertisers a where a.user_id = u.id) as verified
    from auth.users u
    left join public.studylab_profiles p on p.id = u.id and p.deleted_at is null
    where not coalesce(u.is_anonymous, false)
      and case when exact_email then lower(u.email) = needle
        else strpos(lower(coalesce(p.display_name, '')), needle) > 0
          or strpos(lower(coalesce(p.username, '')), needle) > 0 end
    order by (lower(p.username) = needle) desc nulls last, p.display_name, u.id
    limit 20
  ) matches), '[]'::jsonb);
end;
$$;

-- Imported references are limited to existing artwork in this project's public buckets.
create function studylab_private.admin_ad_image_exists(p_ref text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from storage.objects where
      (p_ref ~ '^[a-f0-9-]+/[a-z0-9-]+[.](png|jpg|webp)$'
        and bucket_id = 'studylab-ad-images' and name = p_ref)
      or (p_ref ~ '^admin-media:uploads/[a-zA-Z0-9_-]+[.](png|jpe?g|webp)$'
        and bucket_id = 'studylab-admin-media' and name = substr(p_ref, 13))
  )
$$;

create function public.studylab_admin_ad_media()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform studylab_private.require_ad_admin();
  return coalesce((select jsonb_agg(to_jsonb(images) order by images.created_at desc, images.path) from (
    select name as path, created_at
    from storage.objects
    where bucket_id = 'studylab-ad-images' and name ~ '^[a-f0-9-]+/[a-z0-9-]+[.](png|jpg|webp)$'
    order by created_at desc, name limit 100
  ) images), '[]'::jsonb);
end;
$$;

create or replace function public.studylab_admin_ad_settings(p_settings jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required'; end if;
 update studylab_private.ad_settings set
 review_required=coalesce((p_settings->>'review_required')::boolean,review_required),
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
    campaign_state:=case when studylab_private.ad_review_required() then 'pending' else 'published' end;
    if slot in ('left','center','right') and studylab_private.popup_slot_busy(slot,null,true) then campaign_state:='slot_conflict'; end if;
    insert into studylab_private.sponsored_campaigns(placement,title,body,link,label,seconds,advertiser_id,image_path,accent,design,review_state,paused)
    values(o.creative->>'placement',coalesce(o.creative->>'title',''),coalesce(o.creative->>'body',''),coalesce(o.creative->>'link',''),
      coalesce(o.creative->>'label',''),(o.creative->>'seconds')::int,o.buyer,nullif(o.creative->>'image_path',''),coalesce(o.creative->>'accent','blue'),studylab_private.ad_design(o.creative),campaign_state,campaign_state <> 'published') returning id into o.campaign_id;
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

create or replace function public.studylab_admin_save_ad_creative(p_id bigint, p_details jsonb)
returns void language plpgsql security definer set search_path = '' as $$
<<creative_values>>
declare
  campaign studylab_private.sponsored_campaigns%rowtype;
  placement text := p_details->>'placement';
  title text := btrim(coalesce(p_details->>'title',''));
  body text := btrim(coalesce(p_details->>'body',''));
  link text := btrim(coalesce(p_details->>'link',''));
  label text := btrim(coalesce(p_details->>'label',''));
  image_path text := nullif(p_details->>'image_path','');
  background_path text := nullif(p_details->>'background_path','');
  seconds integer := (p_details->>'seconds')::integer;
  accent text := coalesce(p_details->>'accent','blue');
  design jsonb;
begin
  perform studylab_private.require_ad_admin();
  if not coalesce(placement in ('banner','left','right','center') and seconds between 5 and 30
    and accent in ('blue','violet','green','orange')
    and length(title) <= 100 and length(body) <= 250 and length(label) <= 24 and length(link) <= 1500
    and (link = '' or (link ~ '^https://[A-Za-z0-9][^/?#@[:space:]]*([/?#]|$)' and label <> ''))
    and (title <> '' or body <> '' or image_path is not null or background_path is not null), false) then
    raise exception 'Invalid ad creative' using errcode = '22023';
  end if;

  if p_id is not null then
    select * into campaign from studylab_private.sponsored_campaigns c
    where c.id = p_id and c.deleted_at is null and c.review_state <> 'removed' for update;
    if not found then raise exception 'Campaign is unavailable for editing'; end if;
    if placement <> campaign.placement then raise exception 'Campaign placement cannot change'; end if;
  else
    if not exists (select 1 from studylab_private.ad_settings where singleton
      and case when placement = 'banner' then banner_enabled else popup_enabled end) then
      raise exception 'This ad format has been disabled in advertising controls';
    end if;
    if placement <> 'banner' then
      perform studylab_private.lock_popup_slot(placement);
      if studylab_private.popup_slot_busy(placement,null,true) then
        raise exception 'This pop-up placement is currently in use';
      end if;
    end if;
  end if;

  if image_path is not null and image_path is distinct from campaign.image_path
    and not studylab_private.admin_ad_image_exists(image_path) then
    raise exception 'Invalid campaign artwork';
  end if;
  if background_path is not null and background_path is distinct from (campaign.design->>'background_path')
    and not studylab_private.admin_ad_image_exists(background_path) then
    raise exception 'Invalid background image';
  end if;
  perform studylab_private.validate_ad_design(auth.uid(),p_details - 'background_path');
  design := studylab_private.ad_design(p_details);

  if p_id is null then
    insert into studylab_private.sponsored_campaigns
      (placement,title,body,link,label,seconds,image_path,accent,design,publisher_id)
    values (placement,title,body,link,label,seconds,image_path,accent,design,auth.uid())
    returning id into p_id;
  else
    update studylab_private.sponsored_campaigns c
    set title = creative_values.title, body = creative_values.body,
        link = creative_values.link, label = creative_values.label,
        seconds = creative_values.seconds, image_path = creative_values.image_path,
        accent = creative_values.accent,
        design = creative_values.design ||
          jsonb_strip_nulls(jsonb_build_object('previous_expiry', campaign.design->'previous_expiry'))
    where c.id = p_id;
  end if;
  insert into studylab_private.activity(actor, action, target)
  values (auth.uid(), case when campaign.id is null then 'Publish sponsored campaign'
    else 'Edit sponsored campaign' end, p_id::text);
end;
$$;

create or replace function public.studylab_advertiser_edit_creative(p_id bigint,p_details jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 old studylab_private.sponsored_campaigns%rowtype;
 needs_review boolean := studylab_private.ad_review_required();
begin
 if auth.uid() is null or not exists(select 1 from studylab_private.approved_advertisers where user_id=auth.uid()) then raise exception 'Verified adult advertiser required'; end if;
 select * into strict old from studylab_private.sponsored_campaigns where id=p_id and advertiser_id=auth.uid() and review_state='published' and expires_at>now() for update;
 if p_details->>'placement' is distinct from old.placement then raise exception 'Placement cannot change during a paid campaign'; end if;
 perform studylab_private.validate_ad_design(auth.uid(),case when (p_details->>'background_path') is not distinct from (old.design->>'background_path') then p_details - 'background_path' else p_details end);
 if coalesce(p_details->>'image_path','')<>'' and (p_details->>'image_path') is distinct from old.image_path and (p_details->>'image_path' !~ ('^'||auth.uid()::text||'/[a-z0-9-]+[.](png|jpg|webp)$') or not exists(select 1 from storage.objects where bucket_id='studylab-ad-images' and name=p_details->>'image_path')) then raise exception 'Invalid campaign image'; end if;
 if coalesce(p_details->>'accent','blue') not in ('blue','violet','green','orange') or not coalesce((p_details->>'seconds')::int between 5 and 30,false) then raise exception 'Invalid campaign design'; end if;
 if char_length(coalesce(p_details->>'title',''))>100 or char_length(coalesce(p_details->>'body',''))>250 or char_length(coalesce(p_details->>'label',''))>24 or char_length(coalesce(p_details->>'link',''))>1500 then raise exception 'Creative text too long'; end if;
 if coalesce(p_details->>'link','')<>'' and (p_details->>'link' !~ '^https://[A-Za-z0-9]' or coalesce(p_details->>'label','')='') then raise exception 'Invalid destination'; end if;
 if coalesce(p_details->>'title','')='' and coalesce(p_details->>'body','')='' and coalesce(p_details->>'image_path','')='' and coalesce(p_details->>'background_path','')='' then raise exception 'Creative must have content'; end if;
 update studylab_private.sponsored_campaigns set title=coalesce(p_details->>'title',''),body=coalesce(p_details->>'body',''),
 link=coalesce(p_details->>'link',''),label=coalesce(p_details->>'label',''),seconds=(p_details->>'seconds')::int,
 image_path=nullif(p_details->>'image_path',''),accent=coalesce(p_details->>'accent','blue'),
 design=studylab_private.ad_design(p_details)||case when needs_review then jsonb_build_object('previous_expiry',old.expires_at) else '{}'::jsonb end,
 review_state=case when needs_review then 'pending' else 'published' end,paused=needs_review or old.paused where id=p_id;
end; $$;

revoke all on function studylab_private.ad_review_required(), studylab_private.admin_ad_image_exists(text),
  public.studylab_admin_advertiser_lookup(text), public.studylab_admin_ad_media() from public, anon, authenticated;
grant execute on function public.studylab_admin_advertiser_lookup(text), public.studylab_admin_ad_media() to authenticated;

notify pgrst, 'reload schema';
commit;
