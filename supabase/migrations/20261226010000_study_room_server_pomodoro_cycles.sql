-- Server-authoritative Pomodoro cycles. Target Time credit and ranking logic remain unchanged.
create table if not exists study_room_private.pomodoro_runs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid,
  cycle_count integer not null check (cycle_count between 1 and 10),
  completed_cycles integer not null default 0 check (completed_cycles between 0 and 10),
  phase text not null check (phase in ('focus','break','focus_paused','complete','stopped')),
  status text not null check (status in ('running','complete','stopped')),
  phase_started_at timestamptz,
  phase_ends_at timestamptz,
  paused_remaining_seconds integer not null default 0 check (paused_remaining_seconds between 0 and 1500),
  updated_at timestamptz not null default now(),
  constraint pomodoro_phase_deadline_check check (
    (phase in ('focus','break') and phase_ends_at is not null)
    or (phase in ('focus_paused','complete','stopped') and phase_ends_at is null)
  )
);
revoke all on table study_room_private.pomodoro_runs from public, anon, authenticated;
alter table study_room_private.pomodoro_runs enable row level security;

create or replace function study_room_private.process_pomodoro_cycles(p_user_id uuid default null)
returns void language plpgsql security definer set search_path to ''
as $function$
declare
  reference_now timestamptz := now();
  run_row study_room_private.pomodoro_runs%rowtype;
  member_row public.study_room_members%rowtype;
  credit_from timestamptz;
  credit_until timestamptz;
  next_phase_end timestamptz;
begin
  for run_row in
    select * from study_room_private.pomodoro_runs
    where status = 'running' and phase in ('focus','break')
      and phase_ends_at <= reference_now
      and (p_user_id is null or user_id = p_user_id)
    order by phase_ends_at, user_id
    for update skip locked
  loop
    select * into member_row from public.study_room_members
    where user_id = run_row.user_id for update;

    if not found or not member_row.session_active or run_row.session_id is distinct from member_row.session_id then
      update study_room_private.pomodoro_runs
      set phase='stopped',status='stopped',phase_started_at=null,phase_ends_at=null,
          paused_remaining_seconds=0,updated_at=reference_now
      where user_id=run_row.user_id;
      continue;
    end if;

    -- Catch up every overdue phase in schedule order after long device/server downtime.
    while run_row.status='running' and run_row.phase in ('focus','break')
      and run_row.phase_ends_at <= reference_now
    loop
      if run_row.phase='focus' then
        credit_from := greatest(coalesce(member_row.last_heartbeat_at,run_row.phase_started_at),run_row.phase_started_at);
        credit_until := run_row.phase_ends_at;
        if member_row.is_studying and credit_from < credit_until then
          perform study_room_private.credit_session_interval(
            run_row.user_id,credit_from,credit_until,
            member_row.session_presence_state='away'
          );
        end if;

        update public.study_room_members
        set is_studying=false,session_active=true,session_presence_state='auto_paused',
            session_started_at=null,session_target_seconds=1500,session_elapsed_seconds=1500,
            session_target_reached_at=run_row.phase_ends_at,session_away_since_at=null,
            session_away_pending_seconds=0,
            session_away_pending_date=timezone('Asia/Colombo',run_row.phase_ends_at)::date,
            session_away_pending_week_start=public.study_room_local_week_start(
              timezone('Asia/Colombo',run_row.phase_ends_at)::date),
            last_heartbeat_at=null,updated_at=run_row.phase_ends_at
        where user_id=run_row.user_id;

        update public.study_room_credit_segments set pending=false
        where user_id=run_row.user_id and session_id=member_row.session_id and pending=true;

        if run_row.completed_cycles+1 >= run_row.cycle_count then
          update study_room_private.pomodoro_runs
          set completed_cycles=run_row.completed_cycles+1,phase='complete',status='complete',
              phase_started_at=null,phase_ends_at=null,paused_remaining_seconds=0,
              updated_at=run_row.phase_ends_at
          where user_id=run_row.user_id;
        else
          next_phase_end := run_row.phase_ends_at + interval '5 minutes';
          update study_room_private.pomodoro_runs
          set completed_cycles=run_row.completed_cycles+1,phase='break',
              phase_started_at=run_row.phase_ends_at,phase_ends_at=next_phase_end,
              paused_remaining_seconds=0,updated_at=run_row.phase_ends_at
          where user_id=run_row.user_id;
        end if;
      else
        -- Breaks are not credited. Next focus begins at the scheduled break deadline.
        update public.study_room_members
        set is_studying=true,session_active=true,session_presence_state='away',
            session_started_at=run_row.phase_ends_at,session_target_seconds=1500,
            session_elapsed_seconds=0,session_target_reached_at=null,
            session_away_since_at=run_row.phase_ends_at,session_away_pending_seconds=0,
            session_away_pending_date=timezone('Asia/Colombo',run_row.phase_ends_at)::date,
            session_away_pending_week_start=public.study_room_local_week_start(
              timezone('Asia/Colombo',run_row.phase_ends_at)::date),
            last_heartbeat_at=run_row.phase_ends_at,session_expired_at=null,
            updated_at=run_row.phase_ends_at
        where user_id=run_row.user_id;

        next_phase_end := run_row.phase_ends_at + interval '25 minutes';
        update study_room_private.pomodoro_runs
        set phase='focus',phase_started_at=run_row.phase_ends_at,
            phase_ends_at=next_phase_end,paused_remaining_seconds=0,
            updated_at=run_row.phase_ends_at
        where user_id=run_row.user_id;
      end if;

      select * into run_row from study_room_private.pomodoro_runs where user_id=run_row.user_id;
      select * into member_row from public.study_room_members where user_id=run_row.user_id for update;
    end loop;
  end loop;
end;
$function$;
revoke all on function study_room_private.process_pomodoro_cycles(uuid) from public, anon, authenticated;

-- Keep the established presence and away logic intact, but run Pomodoro
-- deadline transitions before it can credit a heartbeat beyond a focus deadline.
alter function public.study_room_process_away_sessions(uuid) rename to study_room_process_away_sessions_legacy;
alter function public.study_room_presence_at(boolean,timestamptz) rename to study_room_presence_at_legacy;
revoke all on function public.study_room_process_away_sessions_legacy(uuid) from public,anon,authenticated;
revoke all on function public.study_room_presence_at_legacy(boolean,timestamptz) from public,anon,authenticated;

create or replace function public.study_room_process_away_sessions(p_user_id uuid default null)
returns void language plpgsql security definer set search_path to ''
as $function$
begin
  perform study_room_private.process_pomodoro_cycles(p_user_id);
  perform public.study_room_process_away_sessions_legacy(p_user_id);
end;
$function$;

create or replace function public.study_room_presence_at(p_is_present boolean,p_transition_at timestamptz default null)
returns void language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  perform study_room_private.process_pomodoro_cycles(uid);
  perform public.study_room_presence_at_legacy(p_is_present,p_transition_at);
end;
$function$;
grant execute on function public.study_room_process_away_sessions(uuid) to authenticated;
grant execute on function public.study_room_presence_at(boolean,timestamptz) to authenticated;

create or replace function public.study_room_pomodoro_state()
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); result jsonb;
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  perform public.study_room_process_away_sessions(uid);
  select jsonb_build_object(
    'cycle_count',cycle_count,'completed_cycles',completed_cycles,'phase',phase,'status',status,
    'phase_started_at',phase_started_at,'phase_ends_at',phase_ends_at,
    'paused_remaining_seconds',r.paused_remaining_seconds,'updated_at',r.updated_at
  ) into result
  from study_room_private.pomodoro_runs r
  join public.study_room_members m on m.user_id=r.user_id and m.session_id=r.session_id
  where r.user_id=uid and m.session_active=true;
  return coalesce(result,jsonb_build_object(
    'cycle_count',1,'completed_cycles',0,'phase','idle','status','stopped',
    'phase_started_at',null,'phase_ends_at',null,'paused_remaining_seconds',1500,'updated_at',null
  ));
end;
$function$;

create or replace function public.study_room_pomodoro_start(p_cycle_count integer)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid := auth.uid();
  local_now timestamptz := now();
  run_row study_room_private.pomodoro_runs%rowtype;
  member_row public.study_room_members%rowtype;
  remaining integer;
  inserted_rows integer;
  new_session_id uuid;
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  if p_cycle_count is null or p_cycle_count<1 or p_cycle_count>10 then
    raise exception 'Choose between 1 and 10 Pomodoro cycles.';
  end if;
  perform public.study_room_ensure_profile();
  perform public.study_room_process_away_sessions(uid);

  insert into study_room_private.pomodoro_runs(
    user_id,cycle_count,completed_cycles,phase,status,phase_started_at,phase_ends_at,paused_remaining_seconds
  ) values(uid,p_cycle_count,0,'complete','stopped',null,null,0)
  on conflict(user_id) do nothing;
  get diagnostics inserted_rows = row_count;

  select * into run_row from study_room_private.pomodoro_runs where user_id=uid for update;
  select * into member_row from public.study_room_members where user_id=uid for update;
  if not found then raise exception 'Study Room profile is not ready'; end if;

  if run_row.status='running'
     and (not member_row.session_active or run_row.session_id is distinct from member_row.session_id) then
    update study_room_private.pomodoro_runs
    set phase='stopped',status='stopped',phase_started_at=null,phase_ends_at=null,
        paused_remaining_seconds=0,updated_at=local_now
    where user_id=uid;
    run_row.status := 'stopped';
    run_row.phase := 'stopped';
  end if;

  if run_row.status='running' and run_row.phase in ('focus','break') then
    return public.study_room_pomodoro_state();
  end if;

  if run_row.status='running' and run_row.phase='focus_paused' then
    remaining := greatest(1,least(1500,run_row.paused_remaining_seconds));
    update public.study_room_members
    set is_studying=true,session_active=true,session_presence_state='present',
        session_started_at=local_now,session_target_seconds=1500,session_target_reached_at=null,
        session_away_since_at=null,session_away_pending_seconds=0,last_heartbeat_at=local_now,
        updated_at=local_now
    where user_id=uid;
    update study_room_private.pomodoro_runs
    set phase='focus',phase_started_at=local_now,
        phase_ends_at=local_now+make_interval(secs=>remaining),
        paused_remaining_seconds=0,updated_at=local_now
    where user_id=uid;
    return public.study_room_pomodoro_state();
  end if;

  if member_row.session_active and (inserted_rows=1 or run_row.status not in ('complete','stopped') or run_row.session_id is distinct from member_row.session_id) then
    raise exception 'End the current Target Time session before starting Pomodoro.';
  end if;

  if member_row.session_active then
    update public.study_room_credit_segments set pending=false where user_id=uid and pending=true;
  end if;

  update public.study_room_members
  set is_studying=true,session_active=true,session_presence_state='present',
      session_id=gen_random_uuid(),session_started_at=local_now,session_target_seconds=1500,
      session_elapsed_seconds=0,session_date=timezone('Asia/Colombo',local_now)::date,
      session_today_seconds=0,session_today_date=timezone('Asia/Colombo',local_now)::date,
      session_week_seconds=0,session_week_start=public.study_room_local_week_start(timezone('Asia/Colombo',local_now)::date),
      session_target_reached_at=null,session_away_since_at=null,
      session_away_pending_seconds=0,
      session_away_pending_date=timezone('Asia/Colombo',local_now)::date,
      session_away_pending_week_start=public.study_room_local_week_start(timezone('Asia/Colombo',local_now)::date),
      last_heartbeat_at=local_now,session_expired_at=null,updated_at=local_now
  where user_id=uid;

  select session_id into new_session_id from public.study_room_members where user_id=uid;
  update study_room_private.pomodoro_runs
  set session_id=new_session_id,cycle_count=p_cycle_count,completed_cycles=0,
      phase='focus',status='running',phase_started_at=local_now,
      phase_ends_at=local_now+interval '25 minutes',
      paused_remaining_seconds=0,updated_at=local_now
  where user_id=uid;

  return public.study_room_pomodoro_state();
end;
$function$;

create or replace function public.study_room_pomodoro_pause()
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid:=auth.uid();
  run_row study_room_private.pomodoro_runs%rowtype;
  member_row public.study_room_members%rowtype;
  remaining integer;
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  perform public.study_room_process_away_sessions(uid);
  select * into run_row from study_room_private.pomodoro_runs where user_id=uid for update;
  select * into member_row from public.study_room_members where user_id=uid for update;
  if not found or not member_row.session_active
     or run_row.session_id is distinct from member_row.session_id then
    raise exception 'No active Pomodoro session is available to pause.';
  end if;
  if run_row.status<>'running' or run_row.phase<>'focus' then
    return public.study_room_pomodoro_state();
  end if;
  remaining:=greatest(0,least(1500,ceil(extract(epoch from (run_row.phase_ends_at-now())))::integer));
  if remaining=0 then
    perform study_room_private.process_pomodoro_cycles(uid);
    return public.study_room_pomodoro_state();
  end if;
  perform public.study_room_pause();
  update study_room_private.pomodoro_runs
  set phase='focus_paused',phase_started_at=null,phase_ends_at=null,
      paused_remaining_seconds=remaining,updated_at=now()
  where user_id=uid;
  return public.study_room_pomodoro_state();
end;
$function$;

create or replace function public.study_room_pomodoro_end()
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  uid uuid:=auth.uid();
  run_row study_room_private.pomodoro_runs%rowtype;
  member_row public.study_room_members%rowtype;
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  select * into run_row from study_room_private.pomodoro_runs where user_id=uid for update;
  if not found or run_row.status='stopped' then return public.study_room_pomodoro_state(); end if;
  select * into member_row from public.study_room_members where user_id=uid for update;
  if member_row.session_active and run_row.session_id is distinct from member_row.session_id then
    raise exception 'The active Study Room session is not a Pomodoro session.';
  end if;
  perform public.study_room_end();
  update study_room_private.pomodoro_runs
  set phase='stopped',status='stopped',phase_started_at=null,phase_ends_at=null,
      paused_remaining_seconds=0,updated_at=now()
  where user_id=uid;
  return public.study_room_pomodoro_state();
end;
$function$;

revoke all on function public.study_room_pomodoro_state() from public,anon;
revoke all on function public.study_room_pomodoro_start(integer) from public,anon;
revoke all on function public.study_room_pomodoro_pause() from public,anon;
revoke all on function public.study_room_pomodoro_end() from public,anon;
grant execute on function public.study_room_pomodoro_state() to authenticated;
grant execute on function public.study_room_pomodoro_start(integer) to authenticated;
grant execute on function public.study_room_pomodoro_pause() to authenticated;
grant execute on function public.study_room_pomodoro_end() to authenticated;