-- Desktop preview dependency. Returns only two public leaderboard display names and study totals within the signed-in viewer's own exam batch. No arbitrary batch parameter, raw profile rows or student IDs exposed. Review and apply separately before production release.
begin;
create or replace function public.studylab_own_batch_leaders()
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (
    select p.id,p.exam_year::text as exam_year
    from public.studylab_profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and not coalesce(u.is_anonymous,false)
      and p.exam_year is not null and p.deleted_at is null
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
commit;
