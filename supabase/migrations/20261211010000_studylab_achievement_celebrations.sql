-- Celebration acknowledgments only. Keep the established achievement criteria.
begin;
create function studylab_xp.achievement_mask(p_user uuid)
returns integer language sql stable set search_path = '' as $$
  with daily as (
    select local_day, subject, sum(seconds) as seconds
    from public.study_room_personal_daily
    where user_id=p_user and local_day>=timezone('Asia/Colombo',now())::date-365
    group by local_day,subject
  ), days as (
    select local_day,sum(seconds) as seconds from daily group by local_day
  ), subjects as (
    select subject,sum(seconds) as seconds from daily where subject<>'Other' group by subject
  )
  select
    (case when exists(select 1 from public.study_room_personal_sessions where user_id=p_user and seconds>0) then 1 else 0 end) |
    (case when (select coalesce(sum(seconds),0) from daily)>=3600 then 2 else 0 end) |
    (case when (select count(*) from studylab_xp.tasks where user_id=p_user and not archived and completed_day is not null)>=10 then 8 else 0 end) |
    (case when (select count(*) from subjects where seconds>=60)>=3 then 16 else 0 end) |
    (case when (select count(*) from days where seconds>=60)>=7 then 32 else 0 end) |
    (case when (select count(*) from subjects where seconds>=3600)>=3 then 256 else 0 end) |
    (case when (select coalesce(sum(seconds),0) from daily)>=36000 then 512 else 0 end);
$$;
revoke all on function studylab_xp.achievement_mask(uuid) from public,anon,authenticated;
alter table studylab_xp.balances add column acknowledged_achievement_mask integer not null default 0
  check (acknowledged_achievement_mask>=0 and (acknowledged_achievement_mask & 827)=acknowledged_achievement_mask);
update studylab_xp.balances b set acknowledged_achievement_mask=studylab_xp.achievement_mask(b.user_id);
create function public.studylab_milestone_celebrations_pending()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); result jsonb;
begin
  if actor is null or not studylab_xp.student_exists(actor) then return null; end if;
  select jsonb_build_object(
    'from_level',case when l.current_level>b.last_acknowledged_level then b.last_acknowledged_level end,
    'to_level',case when l.current_level>b.last_acknowledged_level then l.current_level end,
    'achievement_mask',studylab_xp.achievement_mask(actor) & ~b.acknowledged_achievement_mask
  ) into result from studylab_xp.balances b
  cross join lateral (select studylab_xp.level_for_total(b.total) as current_level) l
  where b.user_id=actor;
  return result;
end;
$$;
create function public.studylab_milestone_celebrations_ack(p_level integer,p_mask integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid:=auth.uid(); result jsonb; verified integer;
begin
  if actor is null or not studylab_xp.student_exists(actor) then raise exception 'Registered profile required'; end if;
  if p_mask is null or p_mask<0 or (p_mask & 827)<>p_mask or (p_level is not null and p_level not between 1 and 20) then raise exception 'Invalid milestone'; end if;
  verified:=studylab_xp.achievement_mask(actor);
  update studylab_xp.balances b set
    last_acknowledged_level=greatest(b.last_acknowledged_level,coalesce(p_level,1)),
    acknowledged_achievement_mask=b.acknowledged_achievement_mask | p_mask
  where b.user_id=actor and (p_level is null or p_level<=studylab_xp.level_for_total(b.total))
    and (p_mask & (verified | b.acknowledged_achievement_mask))=p_mask
  returning jsonb_build_object('level',b.last_acknowledged_level,'achievement_mask',b.acknowledged_achievement_mask) into result;
  if result is null then raise exception 'Milestone not available'; end if;
  return result;
end;
$$;
revoke all on function public.studylab_milestone_celebrations_pending() from public,anon,authenticated;
revoke all on function public.studylab_milestone_celebrations_ack(integer,integer) from public,anon,authenticated;
grant execute on function public.studylab_milestone_celebrations_pending() to authenticated;
grant execute on function public.studylab_milestone_celebrations_ack(integer,integer) to authenticated;
commit;
