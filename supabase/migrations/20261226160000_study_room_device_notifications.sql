-- Device-level Study Room notifications.
-- The timer state machine remains authoritative; triggers only enqueue immutable events.
create table if not exists public.study_room_notification_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expiration_time bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint study_room_notification_endpoint_length check (length(endpoint) between 20 and 4096),
  constraint study_room_notification_p256dh_length check (length(p256dh) between 20 and 256),
  constraint study_room_notification_auth_length check (length(auth) between 8 and 256)
);

alter table public.study_room_notification_subscriptions enable row level security;
revoke all on table public.study_room_notification_subscriptions from public, anon;
grant select, insert, update, delete on table public.study_room_notification_subscriptions to authenticated;

drop policy if exists "Students read own device notification subscriptions" on public.study_room_notification_subscriptions;
create policy "Students read own device notification subscriptions"
on public.study_room_notification_subscriptions for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Students create own device notification subscriptions" on public.study_room_notification_subscriptions;
create policy "Students create own device notification subscriptions"
on public.study_room_notification_subscriptions for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Students update own device notification subscriptions" on public.study_room_notification_subscriptions;
create policy "Students update own device notification subscriptions"
on public.study_room_notification_subscriptions for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Students delete own device notification subscriptions" on public.study_room_notification_subscriptions;
create policy "Students delete own device notification subscriptions"
on public.study_room_notification_subscriptions for delete to authenticated
using ((select auth.uid()) = user_id);

create index if not exists study_room_notification_subscriptions_user_idx
on public.study_room_notification_subscriptions(user_id);

create table if not exists study_room_private.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null unique,
  event_type text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  locked_at timestamptz,
  processed_at timestamptz,
  attempts integer not null default 0 check (attempts between 0 and 20),
  last_error text
);
create index if not exists study_room_notification_outbox_pending_idx
on study_room_private.notification_outbox(created_at)
where processed_at is null;
alter table study_room_private.notification_outbox enable row level security;
revoke all on table study_room_private.notification_outbox from public, anon, authenticated;

create or replace function study_room_private.enqueue_study_target_notification()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if old.session_target_reached_at is null and new.session_target_reached_at is not null
     and new.session_id is not null
     and not exists (
       select 1
       from study_room_private.pomodoro_runs r
       where r.user_id = new.user_id
         and r.session_id = new.session_id
         and r.status = 'running'
     ) then
    insert into study_room_private.notification_outbox(
      user_id,event_key,event_type,title,body,created_at
    ) values (
      new.user_id,
      'target:' || new.session_id::text || ':' || new.session_target_reached_at::text,
      'target_reached',
      'Daily study target reached',
      'You completed your selected Study Room target. Nice work.',
      new.session_target_reached_at
    ) on conflict (event_key) do nothing;
  end if;
  return new;
end;
$function$;

drop trigger if exists study_room_target_notification_enqueue on public.study_room_members;
create trigger study_room_target_notification_enqueue
after update of session_target_reached_at on public.study_room_members
for each row execute function study_room_private.enqueue_study_target_notification();

create or replace function study_room_private.enqueue_pomodoro_notification()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  event_kind text;
  event_title text;
  event_body text;
  event_time timestamptz;
begin
  -- INSERT creates the first Pomodoro row, so handle it as well as updates.
  if tg_op = 'UPDATE' and old.phase is not distinct from new.phase then return new; end if;
  if new.status <> 'running' and new.phase not in ('complete') then return new; end if;

  if new.phase = 'focus' and new.status = 'running'
     and (tg_op = 'INSERT' or old.phase in ('idle','complete','stopped','focus_paused')) then
    if tg_op = 'INSERT' or old.phase in ('idle','complete','stopped') then
      event_kind := 'pomodoro_focus_started';
      event_title := 'Focus session started';
      event_body := 'Your 25-minute focus session has begun.';
    else
      event_kind := 'pomodoro_focus_resumed';
      event_title := 'Focus session resumed';
      event_body := 'Your paused focus session has resumed.';
    end if;
    event_time := coalesce(new.phase_started_at,new.updated_at);
  elsif old.phase = 'focus' and new.phase = 'break' then
    event_kind := 'pomodoro_break_started';
    event_title := 'Focus complete. Break started';
    event_body := 'You finished a focus cycle. Take a 5-minute break.';
    event_time := coalesce(new.phase_started_at,new.updated_at);
  elsif old.phase = 'break' and new.phase = 'focus' and new.status = 'running' then
    event_kind := 'pomodoro_focus_resumed';
    event_title := 'Break finished. Back to focus';
    event_body := 'Your next 25-minute focus session has started.';
    event_time := coalesce(new.phase_started_at,new.updated_at);
  elsif old.phase = 'focus' and new.phase = 'complete' then
    event_kind := 'pomodoro_complete';
    event_title := 'Pomodoro complete';
    event_body := 'You finished all your selected focus cycles.';
    event_time := coalesce(new.updated_at,now());
  else
    return new;
  end if;

  insert into study_room_private.notification_outbox(
    user_id,event_key,event_type,title,body,created_at
  ) values (
    new.user_id,
    'pomodoro:' || coalesce(new.session_id::text,'no-session') || ':' ||
      event_kind || ':' || event_time::text || ':' || new.completed_cycles::text,
    event_kind,event_title,event_body,event_time
  ) on conflict (event_key) do nothing;

  return new;
end;
$function$;

drop trigger if exists study_room_pomodoro_notification_enqueue on study_room_private.pomodoro_runs;
create trigger study_room_pomodoro_notification_enqueue
after insert or update of phase on study_room_private.pomodoro_runs
for each row execute function study_room_private.enqueue_pomodoro_notification();

create or replace function public.study_room_claim_notification_events(p_limit integer default 25)
returns table(id uuid,user_id uuid,event_type text,title text,body text)
language plpgsql
security definer
set search_path to ''
as $function$
begin
  return query
  with candidates as (
    select e.id
    from study_room_private.notification_outbox e
    where e.processed_at is null
      and e.attempts < 8
      and (e.locked_at is null or e.locked_at < now() - interval '5 minutes')
    order by e.created_at
    limit greatest(1,least(coalesce(p_limit,25),100))
    for update skip locked
  )
  update study_room_private.notification_outbox e
  set locked_at=now(), attempts=e.attempts+1
  from candidates c
  where e.id=c.id
  returning e.id,e.user_id,e.event_type,e.title,e.body;
end;
$function$;

create or replace function public.study_room_finish_notification_event(
  p_event_id uuid,p_success boolean,p_error text default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  update study_room_private.notification_outbox
  set processed_at=case when p_success or attempts >= 8 then now() else null end,
      locked_at=null,
      last_error=case when p_success then null else left(coalesce(p_error,'Delivery failed'),1000) end
  where id=p_event_id;
end;
$function$;

revoke all on function public.study_room_claim_notification_events(integer) from public,anon,authenticated;
revoke all on function public.study_room_finish_notification_event(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.study_room_claim_notification_events(integer) to service_role;
grant execute on function public.study_room_finish_notification_event(uuid,boolean,text) to service_role;

-- The job is dormant until the owner stores the service-role key in Vault.
-- It checks Vault on every run, so no secret is embedded in this migration.
do $schedule$
begin
  if not exists (
    select 1 from cron.job where jobname='studylab-study-room-push-dispatch'
  ) then
    perform cron.schedule(
      'studylab-study-room-push-dispatch',
      '* * * * *',
      $job$
        select net.http_post(
          url := 'https://zpvatyxdbshjuqgtexzw.supabase.co/functions/v1/study-room-push-dispatch',
          headers := jsonb_build_object(
            'Content-Type','application/json',
            'apikey','sb_publishable_zd8S3PcyicJX6Cgyh0ez8A_sUSTCuiB',
            'Authorization','Bearer ' || (
              select decrypted_secret
              from vault.decrypted_secrets
              where name='studylab_study_room_push_service_role'
              limit 1
            )
          ),
          body := '{}'::jsonb
        )
        where exists (
          select 1 from vault.decrypted_secrets
          where name='studylab_study_room_push_service_role'
        );
      $job$
    );
  end if;
end
$schedule$;
