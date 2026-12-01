begin;

alter table studylab_private.sponsored_campaigns
  add column publisher_id uuid,
  add column first_published_at timestamptz,
  add column deleted_at timestamptz;

with audit as (
  select target, min(actor::text) filter (where action = 'Publish sponsored campaign') as official_publisher,
    min(created_at) as first_publication
  from studylab_private.activity
  where action in ('Publish sponsored campaign','Approve sponsored campaign')
  group by target
), history as (
  select c.id, coalesce(c.advertiser_id,a.official_publisher::uuid) as publisher_id,
    coalesce(a.first_publication, case when c.review_state = 'published' or c.design ? 'previous_expiry'
      then c.published_at end) as first_published_at
  from studylab_private.sponsored_campaigns c left join audit a on a.target = c.id::text
)
update studylab_private.sponsored_campaigns c
set publisher_id = h.publisher_id, first_published_at = h.first_published_at
from history h where h.id = c.id;

create index sponsored_first_publication_idx
  on studylab_private.sponsored_campaigns(first_published_at)
  where first_published_at is not null;

create function studylab_private.note_ad_publication()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.review_state = 'published' then
    new.first_published_at := coalesce(new.first_published_at, new.published_at);
    new.publisher_id := coalesce(new.publisher_id, new.advertiser_id, auth.uid());
  end if;
  return new;
end;
$$;

create trigger note_ad_publication before insert or update of review_state
on studylab_private.sponsored_campaigns for each row
execute function studylab_private.note_ad_publication();

create function studylab_private.require_ad_admin()
returns void language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
end;
$$;

create function studylab_private.ad_publisher(p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'display_name', p.display_name, 'username', p.username,
    'bio', p.bio)
  from public.studylab_profiles p
  where p.id = p_id and p.deleted_at is null;
$$;

create or replace function public.studylab_admin_sponsored_campaigns(p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform studylab_private.require_ad_admin();
  return coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object(
    'publisher', studylab_private.ad_publisher(coalesce(c.publisher_id,c.advertiser_id)),
    'publisher_known', coalesce(c.publisher_id,c.advertiser_id) is not null
  ) order by c.id desc)
  from (select * from studylab_private.sponsored_campaigns
    where deleted_at is null and (p_before is null or id < p_before)
    order by id desc limit 25) c), '[]'::jsonb);
end;
$$;

create function public.studylab_admin_ad_publication_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform studylab_private.require_ad_admin();
  return (with recent as (
    select placement, first_published_at, publisher_id
    from studylab_private.sponsored_campaigns
    where first_published_at > now() - interval '365 days' and first_published_at <= now()
  ), periods(days) as (values (7), (30), (365)), counts as (
    select days, count(first_published_at) as total,
      count(*) filter (where placement = 'banner') as banners,
      count(*) filter (where placement <> 'banner') as popups
    from periods left join recent on first_published_at > now() - make_interval(days => days)
    group by days
  ), leaders as (
    select publisher_id, count(*) as total
    from recent
    where publisher_id is not null and studylab_private.ad_publisher(publisher_id) is not null
    group by publisher_id order by total desc, publisher_id limit 5
  )
  select jsonb_build_object('periods', (select jsonb_agg(to_jsonb(counts) order by days) from counts),
    'top_advertisers', (select coalesce(jsonb_agg(jsonb_build_object(
      'profile', studylab_private.ad_publisher(publisher_id), 'total', total
    ) order by total desc, publisher_id), '[]'::jsonb) from leaders)));
end;
$$;

create function public.studylab_admin_ad_slots()
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  perform studylab_private.require_ad_admin();
  return (select jsonb_object_agg(placement, jsonb_build_object('state', case
    when not exists (select 1 from studylab_private.ad_settings where singleton and popup_enabled) then 'disabled'
    when studylab_private.popup_slot_busy(placement,null,true) then 'booked'
    else 'available' end))
    from (values ('left'), ('center'), ('right')) slots(placement));
end;
$$;

create function public.studylab_admin_save_ad_creative(p_id bigint, p_details jsonb)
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

  if image_path is not null and image_path is distinct from campaign.image_path and (
    image_path !~ ('^' || auth.uid()::text || '/[a-z0-9-]+[.](png|jpg|webp)$')
    or not exists (select 1 from storage.objects where bucket_id = 'studylab-ad-images' and name = image_path)
  ) then raise exception 'Invalid campaign artwork'; end if;
  if background_path is not distinct from (campaign.design->>'background_path') then
    perform studylab_private.validate_ad_design(auth.uid(),p_details - 'background_path');
  else
    perform studylab_private.validate_ad_design(auth.uid(),p_details);
  end if;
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

-- Serialize renewal creation with permanent campaign removal. The original
-- campaign ID and placement remain available for billing and aggregate reports.
create function studylab_private.check_renewal_campaign()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.product = 'renew' and new.environment = 'live' then
    perform 1 from studylab_private.sponsored_campaigns
    where id = new.campaign_id and deleted_at is null and review_state = 'published' for share;
    if not found then raise exception 'Campaign unavailable for renewal'; end if;
  end if;
  return new;
end;
$$;

create trigger check_renewal_campaign before insert on studylab_private.checkout_orders
for each row execute function studylab_private.check_renewal_campaign();

create function public.studylab_admin_delete_ad(p_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform studylab_private.require_ad_admin();
  perform 1 from studylab_private.sponsored_campaigns
    where id = p_id and deleted_at is null for update;
  if not found then raise exception 'Campaign is no longer available'; end if;
  if exists (select 1 from studylab_private.checkout_orders
    where campaign_id = p_id and product = 'renew' and environment = 'live' and paid_at is null)
    or exists (select 1 from studylab_private.sponsored_campaigns
      where id = p_id and renewal_requested_at is not null) then
    raise exception 'Resolve the outstanding renewal before permanently deleting this ad';
  end if;
  update studylab_private.sponsored_campaigns
  set deleted_at = now(), review_state = 'removed', paused = true,
    title = '', body = '', link = '', label = '', image_path = null, design = '{}'::jsonb, accent = 'blue'
  where id = p_id;
  -- Paid order receipts retain their identifiers and amounts, independent of creative content.
  update studylab_private.checkout_orders set creative = '{}'::jsonb
  where campaign_id = p_id and product = 'ad' and paid_at is not null;
  insert into studylab_private.activity(actor, action, target)
  values (auth.uid(), 'Permanently delete sponsored campaign', p_id::text);
end;
$$;

revoke all on function studylab_private.ad_publisher(uuid), studylab_private.require_ad_admin()
  from public, anon, authenticated;

revoke all on function public.studylab_admin_ad_publication_stats(),
  public.studylab_admin_ad_slots(), public.studylab_admin_save_ad_creative(bigint,jsonb),
  public.studylab_admin_delete_ad(bigint) from public, anon, authenticated;
grant execute on function public.studylab_admin_ad_publication_stats(),
  public.studylab_admin_ad_slots(), public.studylab_admin_save_ad_creative(bigint,jsonb),
  public.studylab_admin_delete_ad(bigint) to authenticated;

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
          where advertiser_id = auth.uid() and deleted_at is null order by id desc limit 25) c), '[]'::jsonb);
end;
$$;

notify pgrst, 'reload schema';
commit;
