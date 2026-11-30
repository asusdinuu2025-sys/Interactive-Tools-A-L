begin;

create table studylab_private.sponsored_campaigns (
  id bigint generated always as identity primary key,
  placement text not null check (placement in ('banner','left','right','center')),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 250),
  link text not null check (char_length(link) <= 1500 and link ~ '^https://[A-Za-z0-9]'),
  label text not null check (char_length(btrim(label)) between 1 and 24),
  seconds integer not null check (seconds between 5 and 30),
  published_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '168 hours'),
  advertiser_id uuid,
  renewal_requested_at timestamptz,
  review_state text not null default 'published' check (review_state in ('published','removed')),
  paused boolean not null default false
);

alter table studylab_private.sponsored_campaigns enable row level security;
revoke all on studylab_private.sponsored_campaigns from public, anon, authenticated;

create function public.studylab_sponsored_campaigns(p_popup boolean)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  membership jsonb;
  paid_entitlement boolean;
begin
  if p_popup is null then return '[]'::jsonb; end if;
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
  return coalesce((select jsonb_agg(to_jsonb(c) order by c.published_at desc, c.id desc)
    from (select id, placement, title, body, link, label, seconds, published_at, expires_at
      from studylab_private.sponsored_campaigns
      where review_state = 'published' and not paused and expires_at > now() and (placement <> 'banner') = p_popup
      order by published_at desc, id desc limit case when p_popup then 1 else 20 end) c), '[]'::jsonb);
end;
$$;

create function public.studylab_admin_sponsored_campaigns(p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(c) order by c.id desc)
    from (select * from studylab_private.sponsored_campaigns
          where p_before is null or id < p_before order by id desc limit 25) c), '[]'::jsonb);
end;
$$;

create function public.studylab_admin_publish_campaign(
  p_placement text, p_title text, p_body text, p_link text, p_label text, p_seconds integer
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  campaign_id bigint;
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  insert into studylab_private.sponsored_campaigns(placement,title,body,link,label,seconds)
  values (p_placement,btrim(p_title),btrim(p_body),btrim(p_link),btrim(p_label),p_seconds)
  returning id into campaign_id;
  insert into studylab_private.activity(actor, action, target)
  values (auth.uid(), 'Publish sponsored campaign', campaign_id::text);
end;
$$;

create function public.studylab_admin_pause_campaign(p_id bigint, p_paused boolean)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  update studylab_private.sponsored_campaigns set paused = p_paused
  where id = p_id and review_state = 'published' and expires_at > now() and paused is distinct from p_paused;
  if found then
    insert into studylab_private.activity(actor, action, target)
    values (auth.uid(), case when p_paused then 'Pause sponsored campaign' else 'Resume sponsored campaign' end, p_id::text);
  end if;
end;
$$;

revoke all on function public.studylab_sponsored_campaigns(boolean),
  public.studylab_admin_sponsored_campaigns(bigint),
  public.studylab_admin_publish_campaign(text,text,text,text,text,integer),
  public.studylab_admin_pause_campaign(bigint,boolean) from public, anon, authenticated;
grant execute on function public.studylab_sponsored_campaigns(boolean) to anon, authenticated;
grant execute on function public.studylab_admin_sponsored_campaigns(bigint),
  public.studylab_admin_publish_campaign(text,text,text,text,text,integer),
  public.studylab_admin_pause_campaign(bigint,boolean) to authenticated;

commit;
