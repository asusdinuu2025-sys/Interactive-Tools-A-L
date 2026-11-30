begin;

create table studylab_private.approved_advertisers (user_id uuid primary key references auth.users(id) on delete cascade);
alter table studylab_private.approved_advertisers enable row level security;
revoke all on studylab_private.approved_advertisers from public, anon, authenticated;

create function public.studylab_admin_allow_advertiser(p_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  insert into studylab_private.approved_advertisers(user_id)
    select id from auth.users where id = p_user and not coalesce(is_anonymous, false)
    on conflict do nothing;
  if found then
    insert into studylab_private.activity(actor, action, target)
      values (auth.uid(), 'Approve advertiser', p_user::text);
  elsif not exists (select 1 from studylab_private.approved_advertisers where user_id = p_user) then
    raise exception 'Registered advertiser account required' using errcode = '22023';
  end if;
end;
$$;

create function public.studylab_advertiser_campaigns()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (select 1 from studylab_private.approved_advertisers where user_id = auth.uid()) then
    raise exception 'Approved advertiser account required' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(c) order by c.id desc)
    from (select id, title, placement, review_state, paused, expires_at
          from studylab_private.sponsored_campaigns
          where advertiser_id = auth.uid() order by id desc limit 25) c), '[]'::jsonb);
end;
$$;

create function public.studylab_advertiser_submit_popup(
  p_placement text, p_title text, p_body text, p_link text, p_label text, p_seconds integer
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Approved advertiser account required' using errcode = '42501';
  end if;
  perform 1 from studylab_private.approved_advertisers where user_id = auth.uid() for update;
  if not found then
    raise exception 'Approved advertiser account required' using errcode = '42501';
  end if;
  if p_placement is null or p_placement not in ('left','right','center') then
    raise exception 'Choose a pop-up placement' using errcode = '22023';
  end if;
  if (select count(*) from studylab_private.sponsored_campaigns
      where advertiser_id = auth.uid() and review_state = 'pending') >= 5 then
    raise exception 'You already have five submissions awaiting review' using errcode = '22023';
  end if;
  insert into studylab_private.sponsored_campaigns
    (placement,title,body,link,label,seconds,advertiser_id,review_state,paused)
  values (p_placement,btrim(p_title),btrim(p_body),btrim(p_link),btrim(p_label),p_seconds,
    auth.uid(),'pending',true);
end;
$$;

create function public.studylab_admin_review_campaign(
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
    update studylab_private.sponsored_campaigns
    set review_state = 'published', paused = false, published_at = now(), expires_at = now() + interval '168 hours'
    where id = p_id and review_state = 'pending';
  elsif p_action = 'remove' then
    update studylab_private.sponsored_campaigns
    set review_state = 'removed', paused = true where id = p_id and review_state <> 'removed';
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

revoke all on function public.studylab_admin_allow_advertiser(uuid), public.studylab_advertiser_campaigns(),
  public.studylab_advertiser_submit_popup(text,text,text,text,text,integer),
  public.studylab_admin_review_campaign(bigint,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.studylab_admin_allow_advertiser(uuid), public.studylab_advertiser_campaigns(),
  public.studylab_advertiser_submit_popup(text,text,text,text,text,integer),
  public.studylab_admin_review_campaign(bigint,text,text,text,text,text) to authenticated;

commit;
