-- Additive PWA promotion settings. Apply to staging and verify RLS before live rollout.
begin;
create table if not exists public.studylab_pwa_promotion_config (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default true,
  delay_seconds integer not null default 15 check (delay_seconds in (5,15,30,60)),
  cooldown_days integer not null default 7 check (cooldown_days in (0,1,3,7)),
  audience text not null default 'all' check (audience in ('all','guest','registered'))
);
alter table public.studylab_pwa_promotion_config enable row level security;
revoke all on public.studylab_pwa_promotion_config from public, anon, authenticated;
grant select on public.studylab_pwa_promotion_config to anon, authenticated;
grant update (enabled,delay_seconds,cooldown_days,audience) on public.studylab_pwa_promotion_config to authenticated;
drop policy if exists pwa_promotion_read on public.studylab_pwa_promotion_config;
create policy pwa_promotion_read on public.studylab_pwa_promotion_config for select to anon, authenticated using (true);
drop policy if exists pwa_promotion_admin_update on public.studylab_pwa_promotion_config;
create policy pwa_promotion_admin_update on public.studylab_pwa_promotion_config for update to authenticated
using ((select auth.uid()) is not null and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and (select public.studylab_social_is_admin()) is true)
with check ((select auth.uid()) is not null and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and (select public.studylab_social_is_admin()) is true);
insert into public.studylab_pwa_promotion_config(singleton) values(true) on conflict do nothing;

create or replace function public.studylab_pwa_promotion_settings()
returns jsonb language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object('enabled',enabled,'delay_seconds',delay_seconds,'cooldown_days',cooldown_days,'audience',audience)
  from public.studylab_pwa_promotion_config where singleton
$$;
revoke all on function public.studylab_pwa_promotion_settings() from public, anon, authenticated;
grant execute on function public.studylab_pwa_promotion_settings() to anon, authenticated;

-- Daily deduplicated telemetry. No device fingerprint, IP, or personal profile data.
-- The dashboard exposes aggregates only. Signals are not independently verified.
create table if not exists public.studylab_pwa_promotion_events (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_day date not null default ((now() at time zone 'Asia/Colombo')::date),
  event text not null check (event in ('impression','click','installed')),
  primary key (user_id,event_day,event)
);
alter table public.studylab_pwa_promotion_events enable row level security;
revoke all on public.studylab_pwa_promotion_events from public, anon, authenticated;
grant insert (event) on public.studylab_pwa_promotion_events to authenticated;
grant select (event_day,event) on public.studylab_pwa_promotion_events to authenticated;
create policy pwa_promotion_event_insert on public.studylab_pwa_promotion_events for insert to authenticated
with check ((select auth.uid()) = user_id and event_day = ((now() at time zone 'Asia/Colombo')::date));
create policy pwa_promotion_event_read on public.studylab_pwa_promotion_events for select to authenticated
using ((select auth.uid()) is not null and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and (select public.studylab_social_is_admin()) is true);
create index if not exists studylab_pwa_promotion_events_day_idx on public.studylab_pwa_promotion_events(event_day);

create or replace function public.studylab_pwa_promotion_event(p_event text)
returns void language sql security invoker set search_path = ''
as $$
  insert into public.studylab_pwa_promotion_events(event)
  select p_event where auth.uid() is not null
  on conflict do nothing
$$;
revoke all on function public.studylab_pwa_promotion_event(text) from public, anon, authenticated;
grant execute on function public.studylab_pwa_promotion_event(text) to authenticated;

create or replace function public.studylab_admin_pwa_promotion_analytics()
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
declare result jsonb;
begin
  if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' or public.studylab_social_is_admin() is distinct from true then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  select jsonb_build_object(
    'impressions',count(*) filter(where event='impression'),
    'clicks',count(*) filter(where event='click'),
    'installed',count(*) filter(where event='installed')
  ) into result
  from public.studylab_pwa_promotion_events
  where event_day >= ((now() at time zone 'Asia/Colombo')::date)-29;
  return result;
end
$$;
revoke all on function public.studylab_admin_pwa_promotion_analytics() from public, anon, authenticated;
grant execute on function public.studylab_admin_pwa_promotion_analytics() to authenticated;
commit;
