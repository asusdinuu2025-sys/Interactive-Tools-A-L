-- Keep Study Room heartbeat and away detection thresholds coordinated.
-- Profile/follow realtime events are invalidation-only; RLS still controls visibility.
DO $migration$
DECLARE
  view_sql text;
  function_sql text;
BEGIN
  SELECT replace(pg_get_viewdef('public.study_room_live'::regclass, true),
                 '00:01:20', '00:01:30')
    INTO view_sql;
  IF view_sql = pg_get_viewdef('public.study_room_live'::regclass, true) THEN
    RAISE EXCEPTION 'Expected 80-second Study Room view threshold was not found';
  END IF;
  EXECUTE 'CREATE OR REPLACE VIEW public.study_room_live AS ' || view_sql;

  SELECT replace(
    pg_get_functiondef('public.study_room_process_away_sessions_legacy(uuid)'::regprocedure),
    '80 seconds', '90 seconds'
  ) INTO function_sql;
  IF function_sql = pg_get_functiondef('public.study_room_process_away_sessions_legacy(uuid)'::regprocedure) THEN
    RAISE EXCEPTION 'Expected 80-second away-session threshold was not found';
  END IF;
  EXECUTE function_sql;
END
$migration$;

-- Cover the two personal-history aggregation views with filtered indexes.
CREATE INDEX IF NOT EXISTS study_room_credit_user_day_subject_cover_idx
  ON public.study_room_credit_segments (user_id, local_day, subject)
  INCLUDE (seconds)
  WHERE pending = false;

CREATE INDEX IF NOT EXISTS study_room_credit_user_session_subject_cover_idx
  ON public.study_room_credit_segments (user_id, session_id, subject)
  INCLUDE (credited_from, credited_until, seconds)
  WHERE pending = false;

-- These tables already have RLS and SELECT policies. Realtime carries only
-- row-change invalidations; the client still reads data through normal RLS.
ALTER PUBLICATION supabase_realtime
  ADD TABLE public.studylab_profile_avatars, public.studylab_follows;

-- A daily sweep is required to keep a strict 30-day maximum retention.
-- Running every 15 days with a 30-day cutoff would retain records for up to 45 days.
SELECT cron.alter_job(
  job_id := 18,
  schedule := '0 20 * * *'
);

DELETE FROM cron.job_run_details
WHERE COALESCE(end_time, start_time) < now() - interval '30 days';
