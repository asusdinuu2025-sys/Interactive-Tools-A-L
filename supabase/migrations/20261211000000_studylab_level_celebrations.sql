-- Account-wide celebration acknowledgment; does not change XP or award rules.
begin;
create function studylab_xp.level_for_total(p_total bigint)
returns integer language sql immutable strict set search_path = '' as $$
  select count(*)::integer from pg_catalog.unnest(array[100,200,350,550,800,1100,1450,1850,2300,2800,3300,3800,4300,4800,5300,5800,6300,6800,7300,7800]::bigint[]) as x(boundary)
  where x.boundary <= p_total;
$$;
revoke all on function studylab_xp.level_for_total(bigint) from public, anon, authenticated;
alter table studylab_xp.balances add column last_acknowledged_level integer not null default 1
  check (last_acknowledged_level between 1 and 20);
-- The ALTER TABLE lock makes the rollout baseline atomic with XP writes.
update studylab_xp.balances set last_acknowledged_level=studylab_xp.level_for_total(total);
create function public.studylab_level_celebration_pending()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  result jsonb;
begin
  if actor is null or not studylab_xp.student_exists(actor) then return null; end if;
  select pg_catalog.jsonb_build_object('from_level',b.last_acknowledged_level,'to_level',studylab_xp.level_for_total(b.total))
  into result from studylab_xp.balances b
  where b.user_id=actor and studylab_xp.level_for_total(b.total)>b.last_acknowledged_level;
  return result;
end;
$$;
create function public.studylab_level_celebration_ack(p_level integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  acknowledged integer;
begin
  if actor is null or not studylab_xp.student_exists(actor) then raise exception 'Registered profile required'; end if;
  if p_level is null or p_level not between 1 and 20 then raise exception 'Invalid level'; end if;
  -- Atomic and idempotent: never acknowledge a level above the current balance,
  -- never reduce the prior high-water mark, and never accept another user ID.
  update studylab_xp.balances b
  set last_acknowledged_level=greatest(b.last_acknowledged_level,p_level)
  where b.user_id=actor and p_level<=studylab_xp.level_for_total(b.total)
  returning b.last_acknowledged_level into acknowledged;
  if acknowledged is null then raise exception 'Level not available'; end if;
  return acknowledged;
end;
$$;
revoke all on function public.studylab_level_celebration_pending() from public, anon, authenticated;
revoke all on function public.studylab_level_celebration_ack(integer) from public, anon, authenticated;
grant execute on function public.studylab_level_celebration_pending() to authenticated;
grant execute on function public.studylab_level_celebration_ack(integer) to authenticated;
commit;
