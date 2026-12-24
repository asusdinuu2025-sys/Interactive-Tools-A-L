begin;

-- The Home hero is a single shared placement. Persist its selected content source
-- separately from paid-campaign publication controls.
create table if not exists studylab_private.home_banner_settings (
  singleton boolean primary key default true check (singleton),
  mode text not null default 'announcements'
    check (mode in ('announcements','monetag')),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table studylab_private.home_banner_settings
  add column if not exists enabled boolean not null default false;

insert into studylab_private.home_banner_settings(singleton,mode)
values (true,'announcements')
on conflict (singleton) do nothing;

alter table studylab_private.home_banner_settings enable row level security;
revoke all on table studylab_private.home_banner_settings from public, anon, authenticated;

create or replace function public.studylab_home_banner_mode()
returns text
language sql
stable
security definer
set search_path=''
as $$
  select coalesce(
    (select mode from studylab_private.home_banner_settings where singleton),
    'announcements'
  );
$$;

create or replace function public.studylab_home_banner_enabled()
returns boolean
language sql
stable
security definer
set search_path=''
as $$
  select coalesce(
    (select enabled from studylab_private.home_banner_settings where singleton),
    false
  );
$$;
create or replace function public.studylab_admin_set_home_banner_enabled(p_enabled boolean)
returns boolean
language plpgsql
security definer
set search_path=''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then
    raise exception 'Admin access required' using errcode='42501';
  end if;

  insert into studylab_private.home_banner_settings(singleton,enabled,updated_at,updated_by)
  values (true,coalesce(p_enabled,false),now(),auth.uid())
  on conflict (singleton) do update
    set enabled=excluded.enabled,updated_at=excluded.updated_at,updated_by=excluded.updated_by;

  insert into studylab_private.activity(actor,action,target)
  values(auth.uid(),'Update Home banner ad status',case when p_enabled then 'enabled' else 'disabled' end);

  return coalesce(p_enabled,false);
end;
$$;
create or replace function public.studylab_admin_set_home_banner_mode(p_mode text)
returns text
language plpgsql
security definer
set search_path=''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  if p_mode is null or p_mode not in ('announcements','monetag') then
    raise exception 'Unsupported Home banner source';
  end if;

  insert into studylab_private.home_banner_settings(singleton,mode,updated_at,updated_by)
  values (true,p_mode,now(),auth.uid())
  on conflict (singleton) do update
    set mode=excluded.mode,updated_at=excluded.updated_at,updated_by=excluded.updated_by;

  insert into studylab_private.activity(actor,action,target)
  values(auth.uid(),'Update Home banner source',p_mode);

  return p_mode;
end;
$$;

revoke all on function public.studylab_home_banner_mode() from public;
grant execute on function public.studylab_home_banner_mode() to anon,authenticated;
revoke all on function public.studylab_home_banner_enabled() from public;
grant execute on function public.studylab_home_banner_enabled() to anon,authenticated;
revoke all on function public.studylab_admin_set_home_banner_enabled(boolean) from public,anon;
grant execute on function public.studylab_admin_set_home_banner_enabled(boolean) to authenticated;
revoke all on function public.studylab_admin_set_home_banner_mode(text) from public,anon;
grant execute on function public.studylab_admin_set_home_banner_mode(text) to authenticated;

notify pgrst,'reload schema';
commit;
