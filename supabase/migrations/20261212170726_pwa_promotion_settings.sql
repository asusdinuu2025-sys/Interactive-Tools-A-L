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
commit;
