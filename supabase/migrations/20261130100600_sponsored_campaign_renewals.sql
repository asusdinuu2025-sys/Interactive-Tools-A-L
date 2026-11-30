begin;

create table studylab_private.sponsored_campaign_renewals (
  payment_reference text primary key check (char_length(payment_reference) between 4 and 128),
  campaign_id bigint not null references studylab_private.sponsored_campaigns(id),
  recorded_by uuid not null,
  recorded_at timestamptz not null default now(),
  paid_through timestamptz not null
);
alter table studylab_private.sponsored_campaign_renewals enable row level security;
revoke all on studylab_private.sponsored_campaign_renewals from public, anon, authenticated;

create function public.studylab_advertiser_request_renewal(p_id bigint)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from studylab_private.approved_advertisers where user_id = auth.uid()
  ) then
    raise exception 'Approved advertiser account required' using errcode = '42501';
  end if;
  update studylab_private.sponsored_campaigns
  set renewal_requested_at = coalesce(renewal_requested_at, now())
  where id = p_id and advertiser_id = auth.uid() and review_state = 'published';
  if not found then
    raise exception 'Campaign unavailable for renewal' using errcode = '42501';
  end if;
end;
$$;

create function public.studylab_admin_record_campaign_renewal(p_id bigint, p_payment_reference text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  paid_through timestamptz;
  owner_id uuid;
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select advertiser_id into owner_id from studylab_private.sponsored_campaigns where id = p_id;
  perform 1 from studylab_private.approved_advertisers where user_id = owner_id for update;
  if not found then
    raise exception 'Approved advertiser account required' using errcode = '22023';
  end if;
  if (select count(*) from studylab_private.sponsored_campaigns
      where advertiser_id = owner_id and id <> p_id and review_state = 'published'
        and expires_at > now()) >= 5 then
    raise exception 'Advertiser already has five other unexpired campaigns' using errcode = '22023';
  end if;

  update studylab_private.sponsored_campaigns
  set expires_at = greatest(expires_at, now()) + interval '168 hours', renewal_requested_at = null
  where id = p_id and review_state = 'published' and renewal_requested_at is not null
  returning expires_at into paid_through;
  if not found then
    raise exception 'No eligible renewal request' using errcode = '22023';
  end if;
  insert into studylab_private.sponsored_campaign_renewals (payment_reference, campaign_id, recorded_by, paid_through)
  values (lower(btrim(p_payment_reference)), p_id, auth.uid(), paid_through);
  insert into studylab_private.activity(actor, action, target)
  values (auth.uid(), 'Record externally verified ad renewal', p_id::text);
end;
$$;

revoke all on function public.studylab_advertiser_request_renewal(bigint),
  public.studylab_admin_record_campaign_renewal(bigint,text) from public, anon, authenticated;
grant execute on function public.studylab_advertiser_request_renewal(bigint),
  public.studylab_admin_record_campaign_renewal(bigint,text) to authenticated;

commit;
