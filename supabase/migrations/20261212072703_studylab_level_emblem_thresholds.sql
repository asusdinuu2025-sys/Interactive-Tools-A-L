begin;

-- Calculate eligibility from lifetime XP, including balances earned before this release.
create or replace function studylab_xp.level_for_total(p_total bigint)
returns integer
language sql
immutable
strict
set search_path = ''
as $$
  select count(*)::integer
  from pg_catalog.unnest(array[
    100, 200, 350, 550, 800, 1080, 1360, 1640, 1920, 2200,
    2480, 2760, 3040, 3320, 3600, 3880, 4160, 4440, 4720, 5000
  ]::bigint[]) as thresholds(xp)
  where thresholds.xp <= p_total;
$$;

commit;
