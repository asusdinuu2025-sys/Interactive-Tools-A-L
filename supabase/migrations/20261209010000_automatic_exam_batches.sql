-- Date-derived A/L lifecycle, with no scheduled jobs or profile/history rewrites.
begin;
create table if not exists studylab_private.exam_batch_overrides (
  exam_year integer primary key check (exam_year between 2000 and 2199),
  exam_date date,
  status_override text not null default 'auto' check (status_override in ('auto','active','archived')),
  modified_at timestamptz not null default now(),
  modified_by uuid,
  check (exam_date is null or (exam_date >= make_date(exam_year-1,1,1) and exam_date < make_date(exam_year+2,1,1)))
);
alter table studylab_private.exam_batch_overrides enable row level security;
revoke all on studylab_private.exam_batch_overrides from public, anon, authenticated;

create or replace function studylab_private.exam_batch(p_year integer,p_today date)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'year',p_year,'introduced_on',make_date(p_year-3,12,1),
    'exam_date',coalesce(o.exam_date,make_date(p_year,8,1)),
    'date_overridden',o.exam_date is not null,'status_override',coalesce(o.status_override,'auto'),
    'status',case when o.status_override in ('active','archived') then o.status_override
      when p_today < make_date(p_year-3,12,1) then 'upcoming'
      when p_today >= coalesce(o.exam_date,make_date(p_year,8,1)) then 'archived'
      else 'active' end)
  from (select 1) seed left join studylab_private.exam_batch_overrides o on o.exam_year=p_year;
$$;
revoke all on function studylab_private.exam_batch(integer,date) from public,anon,authenticated;

create or replace function studylab_private.exam_batch_active(p_year text)
returns boolean language plpgsql stable security definer set search_path='' as $$
begin
  if p_year is null or p_year !~ '^[0-9]{4}$' then return false; end if;
  if p_year::integer not between 2000 and 2199 then return false; end if;
  return studylab_private.exam_batch(p_year::integer,timezone('Asia/Colombo',now())::date)->>'status'='active';
end;
$$;
revoke all on function studylab_private.exam_batch_active(text) from public,anon,authenticated;

-- Calendar metadata only; no student information.
create or replace function public.studylab_exam_batches()
returns jsonb language sql stable security definer set search_path='' as $$
  with d as (select timezone('Asia/Colombo',now())::date as today),
  years as (
    select generate_series(extract(year from today)::integer-1,extract(year from today)::integer+4) as y from d
    union select exam_year from studylab_private.exam_batch_overrides
  )
  select jsonb_build_object('as_of',d.today,'batches',coalesce(
    (select jsonb_agg(studylab_private.exam_batch(y,d.today) order by y) from years),'[]'::jsonb))
  from d;
$$;
revoke all on function public.studylab_exam_batches() from public,anon,authenticated;
grant execute on function public.studylab_exam_batches() to anon,authenticated;

create or replace function public.studylab_admin_set_exam_batch(p_year integer,p_exam_date date,p_status text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  if p_year is null or p_year not between 2000 and 2199 or p_status is null or p_status not in ('auto','active','archived') then
    raise exception 'Invalid batch setting' using errcode='22023';
  end if;
  if p_exam_date is not null and (p_exam_date < make_date(p_year-1,1,1) or p_exam_date >= make_date(p_year+2,1,1)) then
    raise exception 'Exam date must be within one calendar year of the batch year' using errcode='22023';
  end if;
  if p_exam_date is null and p_status='auto' then
    delete from studylab_private.exam_batch_overrides where exam_year=p_year;
  else
    insert into studylab_private.exam_batch_overrides(exam_year,exam_date,status_override,modified_at,modified_by)
    values(p_year,p_exam_date,p_status,now(),auth.uid())
    on conflict(exam_year) do update set exam_date=excluded.exam_date,status_override=excluded.status_override,
      modified_at=excluded.modified_at,modified_by=excluded.modified_by;
  end if;
  insert into studylab_private.activity(actor,action,target)
    values(auth.uid(),'Update exam batch',p_year::text||' · '||p_status||' · '||coalesce(p_exam_date::text,'default date'));
  return public.studylab_exam_batches();
end;
$$;
revoke all on function public.studylab_admin_set_exam_batch(integer,date,text) from public,anon,authenticated;
grant execute on function public.studylab_admin_set_exam_batch(integer,date,text) to authenticated;

-- Existing year survives unrelated edits, including the INSERT phase of UPSERT.
create or replace function studylab_private.validate_exam_batch()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' then
    if new.exam_year is not distinct from old.exam_year then return new; end if;
  elsif exists(select 1 from public.studylab_profiles p where p.id=new.id and p.exam_year is not distinct from new.exam_year) then
    return new;
  end if;
  if new.exam_year is null or new.exam_year='Other' or studylab_private.exam_batch_active(new.exam_year::text) then return new; end if;
  raise exception 'Choose an active A/L examination year' using errcode='22023';
end;
$$;
revoke all on function studylab_private.validate_exam_batch() from public,anon,authenticated;
drop trigger if exists studylab_validate_exam_batch on public.studylab_profiles;
create trigger studylab_validate_exam_batch before insert or update of exam_year on public.studylab_profiles
for each row execute function studylab_private.validate_exam_batch();

-- Only active batch rank/leader views exclude archived and Other profiles.
create or replace function public.studylab_own_batch_study_ranks()
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (
    select p.id,p.exam_year::text as exam_year
    from public.studylab_profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and not coalesce(u.is_anonymous,false)
      and p.exam_year is not null and p.deleted_at is null
      and studylab_private.exam_batch_active(p.exam_year::text)
  ), boundaries as (
    select timezone('Asia/Colombo',now())::date as today,
      date_trunc('week',timezone('Asia/Colombo',now()))::date as monday
  ), scores as (
    select m.user_id,coalesce(m.display_name,'') as display_name,
      (case when m.today_date=b.today then greatest(0,coalesce(m.today_seconds,0)) else 0 end)
       + (case when m.last_heartbeat_at is not null and (m.is_studying or (m.session_active and m.session_presence_state='away'))
          then least(greatest(0,floor(extract(epoch from now()-greatest(m.last_heartbeat_at,b.today::timestamp at time zone 'Asia/Colombo')))),
            case when m.session_presence_state='away' then greatest(0,coalesce(m.session_target_seconds,43200)-coalesce(m.session_elapsed_seconds,0)) else 86400 end)
          else 0 end) as daily,
      (case when m.week_start=b.monday then greatest(0,coalesce(m.week_seconds,0)) else 0 end)
       + (case when m.last_heartbeat_at is not null and (m.is_studying or (m.session_active and m.session_presence_state='away'))
          then least(greatest(0,floor(extract(epoch from now()-greatest(m.last_heartbeat_at,b.monday::timestamp at time zone 'Asia/Colombo')))),
            case when m.session_presence_state='away' then greatest(0,coalesce(m.session_target_seconds,43200)-coalesce(m.session_elapsed_seconds,0)) else 604800 end)
          else 0 end) as weekly
    from public.study_room_live m join public.studylab_profiles p on p.id=m.user_id
      join auth.users u on u.id=p.id join viewer v on v.exam_year=p.exam_year::text cross join boundaries b
    where p.deleted_at is null and not coalesce(u.is_anonymous,false)
  ), daily_ranks as (
    select user_id,row_number() over(order by daily desc,lower(display_name),user_id) as pos from scores where daily>0
  ), weekly_ranks as (
    select user_id,row_number() over(order by weekly desc,lower(display_name),user_id) as pos from scores where weekly>0
  )
  select coalesce((select jsonb_build_object('exam_year',v.exam_year,
    'daily_rank',(select pos from daily_ranks where user_id=v.id),
    'weekly_rank',(select pos from weekly_ranks where user_id=v.id)) from viewer v),'{}'::jsonb);
$$;
revoke all on function public.studylab_own_batch_study_ranks() from public,anon;
grant execute on function public.studylab_own_batch_study_ranks() to authenticated;

create or replace function public.studylab_own_batch_leaders()
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (
    select p.id,p.exam_year::text as exam_year
    from public.studylab_profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and not coalesce(u.is_anonymous,false)
      and p.exam_year is not null and p.deleted_at is null
      and studylab_private.exam_batch_active(p.exam_year::text)
  ), boundaries as (
    select timezone('Asia/Colombo',now())::date as today,
      date_trunc('week',timezone('Asia/Colombo',now()))::date as monday
  ), scores as (
    select m.user_id,coalesce(nullif(btrim(m.display_name),''),'Student') as display_name,
      (case when m.today_date=b.today then greatest(0,coalesce(m.today_seconds,0)) else 0 end)
       + (case when m.last_heartbeat_at is not null and (m.is_studying or (m.session_active and m.session_presence_state='away'))
          then least(greatest(0,floor(extract(epoch from now()-greatest(m.last_heartbeat_at,b.today::timestamp at time zone 'Asia/Colombo')))),
            case when m.session_presence_state='away' then greatest(0,coalesce(m.session_target_seconds,43200)-coalesce(m.session_elapsed_seconds,0)) else 86400 end)
          else 0 end) as daily,
      (case when m.week_start=b.monday then greatest(0,coalesce(m.week_seconds,0)) else 0 end)
       + (case when m.last_heartbeat_at is not null and (m.is_studying or (m.session_active and m.session_presence_state='away'))
          then least(greatest(0,floor(extract(epoch from now()-greatest(m.last_heartbeat_at,b.monday::timestamp at time zone 'Asia/Colombo')))),
            case when m.session_presence_state='away' then greatest(0,coalesce(m.session_target_seconds,43200)-coalesce(m.session_elapsed_seconds,0)) else 604800 end)
          else 0 end) as weekly
    from public.study_room_live m join public.studylab_profiles p on p.id=m.user_id
      join auth.users u on u.id=p.id join viewer v on v.exam_year=p.exam_year::text cross join boundaries b
    where p.deleted_at is null and not coalesce(u.is_anonymous,false)
  )
  select coalesce((select jsonb_build_object('exam_year',v.exam_year,
    'daily_leader',(select jsonb_build_object('display_name',display_name,'seconds',daily) from scores where daily>0 order by daily desc,lower(display_name),user_id limit 1),
    'weekly_leader',(select jsonb_build_object('display_name',display_name,'seconds',weekly) from scores where weekly>0 order by weekly desc,lower(display_name),user_id limit 1)
  ) from viewer v),'{}'::jsonb);
$$;
revoke all on function public.studylab_own_batch_leaders() from public,anon;
grant execute on function public.studylab_own_batch_leaders() to authenticated;

-- Own active batch membership, limited to public Study Room members.
-- No arbitrary exam year or unrestricted profile lookup.
create or replace function public.studylab_own_batch_room_members()
returns jsonb language sql stable security definer set search_path='' as $$
  with viewer as (
    select p.exam_year from public.studylab_profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and not coalesce(u.is_anonymous,false) and p.deleted_at is null
      and studylab_private.exam_batch_active(p.exam_year::text)
  )
  select coalesce((select jsonb_build_object('year',v.exam_year,'members',coalesce(
    (select jsonb_agg(m.user_id order by m.user_id)
     from public.study_room_live m join public.studylab_profiles p on p.id=m.user_id
     join auth.users u on u.id=p.id
     where p.exam_year=v.exam_year and p.deleted_at is null and not coalesce(u.is_anonymous,false)),'[]'::jsonb))
    from viewer v),'{}'::jsonb);
$$;
revoke all on function public.studylab_own_batch_room_members() from public,anon,authenticated;
grant execute on function public.studylab_own_batch_room_members() to authenticated;

create or replace function public.studylab_own_batch_xp_leaderboard(
  p_metric text, p_period text default 'today', p_limit integer default 50
)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  viewer uuid := (select auth.uid());
  today date := timezone('Asia/Colombo', now())::date;
  first_day date;
  row_limit integer := greatest(1, least(100, coalesce(p_limit, 50)));
  entries jsonb := '[]'::jsonb;
  own_score bigint;
  own_rank bigint;
  viewer_year text;
begin
  if viewer is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select p.exam_year::text into viewer_year from public.studylab_profiles p join auth.users u on u.id=p.id
    where p.id=viewer and p.deleted_at is null and not coalesce(u.is_anonymous,false)
    and studylab_private.exam_batch_active(p.exam_year::text);
  if viewer_year is null then return jsonb_build_object('entries','[]'::jsonb,'own',null,'batch_eligible',false); end if;
  if p_metric = 'total' then
    with top_rows as (
      select b.user_id, p.display_name, p.gender, b.total as score
      from studylab_xp.balances b
      join public.studylab_profiles p on p.id = b.user_id
      where p.deleted_at is null and p.profile_completed_at is not null and p.exam_year::text=viewer_year
      and exists(select 1 from auth.users u where u.id=p.id and not coalesce(u.is_anonymous,false))
      order by b.total desc, b.user_id
      limit row_limit
    ), ranked as (
      select *, rank() over (order by score desc) as position from top_rows
    )
    select coalesce(jsonb_agg(
      jsonb_build_object('user_id', user_id, 'name', display_name, 'gender', gender,
        'xp', score::text, 'rank', position::text) order by position, user_id
    ), '[]'::jsonb) into entries from ranked;

    select b.total into own_score
    from studylab_xp.balances b join public.studylab_profiles p on p.id = b.user_id
    where b.user_id = viewer and p.deleted_at is null and p.profile_completed_at is not null and p.exam_year::text=viewer_year
      and exists(select 1 from auth.users u where u.id=p.id and not coalesce(u.is_anonymous,false));
    if found then
      select 1 + count(*) into own_rank from studylab_xp.balances b
      join public.studylab_profiles p on p.id = b.user_id
      where b.total > own_score and p.deleted_at is null and p.profile_completed_at is not null and p.exam_year::text=viewer_year
      and exists(select 1 from auth.users u where u.id=p.id and not coalesce(u.is_anonymous,false));
    end if;
  elsif p_metric = 'study' and p_period in ('today','week') then
    first_day := case when p_period = 'week'
      then today - (extract(isodow from today)::integer - 1) else today end;
    with earned as (
      select d.user_id, sum(d.points)::bigint as score
      from studylab_xp.study_by_day d
      where d.local_day between first_day and today
      group by d.user_id
    ), ranked as (
      select e.user_id, p.display_name, p.gender, e.score,
             rank() over (order by e.score desc) as position
      from earned e join public.studylab_profiles p on p.id = e.user_id
      where p.deleted_at is null and p.profile_completed_at is not null and p.exam_year::text=viewer_year
      and exists(select 1 from auth.users u where u.id=p.id and not coalesce(u.is_anonymous,false))
    ), top_rows as (
      select * from ranked order by position, user_id limit row_limit
    )
    select coalesce((select jsonb_agg(
      jsonb_build_object('user_id', user_id, 'name', display_name, 'gender', gender,
        'xp', score::text, 'rank', position::text) order by position, user_id
    ) from top_rows), '[]'::jsonb),
      (select score from ranked where user_id = viewer),
      (select position from ranked where user_id = viewer)
    into entries, own_score, own_rank;
  else
    raise exception 'Choose Total XP or a Study XP period' using errcode = '22023';
  end if;

  return jsonb_build_object('entries', entries, 'batch_eligible',true,'own',
    case when own_rank is not null then jsonb_build_object('xp', own_score::text, 'rank', own_rank::text) else null end);
end;
$$;

revoke all on function public.studylab_own_batch_xp_leaderboard(text,text,integer) from public,anon,authenticated;
grant execute on function public.studylab_own_batch_xp_leaderboard(text,text,integer) to authenticated;
commit;
