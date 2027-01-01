-- Retired: Guardian now uses synchronous pre-publication checks when enabled.
-- Do not create recurring polling jobs. Remove any legacy schedules if present.
do $retire$
declare job record;
begin
  if to_regclass('cron.job') is not null then
    for job in execute
      'select jobid from cron.job where jobname in ($1, $2)'
      using 'studylab-guardian-post-watchdog', 'studylab-guardian-post-worker'
    loop
      perform cron.unschedule(job.jobid);
    end loop;
  end if;
end
$retire$;
