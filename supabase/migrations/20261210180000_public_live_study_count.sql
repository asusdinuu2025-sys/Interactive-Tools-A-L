-- Public welcome-screen aggregate only; do not grant access to student rows.
begin;
create or replace function public.studylab_public_live_study_count()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint
  from public.study_room_live
  where (is_studying and last_heartbeat_at is not null)
     or (session_active and session_presence_state = 'away');
$$;
revoke all on function public.studylab_public_live_study_count() from public, anon, authenticated;
grant execute on function public.studylab_public_live_study_count() to anon, authenticated;
commit;
