begin;

create function public.studylab_public_blue_badges(p_users uuid[])
returns uuid[] language sql stable security definer set search_path='' as $$
  select case when cardinality(p_users) <= 100 then coalesce(array(
    select user_id from public.studylab_verifications where user_id=any(p_users)
    union
    select e.user_id from studylab_private.plus_entitlements e
    where e.user_id=any(p_users) and (e.expires_at is null or e.expires_at>now())
      and exists(select 1 from public.studylab_plus_settings where enabled)
  ),'{}'::uuid[]) else '{}'::uuid[] end;
$$;
revoke all on function public.studylab_public_blue_badges(uuid[]) from public,anon;
grant execute on function public.studylab_public_blue_badges(uuid[]) to authenticated;

create function public.studylab_admin_study_metrics()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  today date := (now() at time zone 'Asia/Colombo')::date;
  week_start date := date_trunc('week',today::timestamp)::date;
  month_start date := date_trunc('month',today::timestamp)::date;
  year_start date := date_trunc('year',today::timestamp)::date;
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then
    raise exception 'Admin access required' using errcode='42501';
  end if;
  return (
    with attendance as (
      select user_id,local_day,seconds from public.study_room_credit_segments
      where not pending and local_day between today-59 and today
    ), participation as (
      select count(distinct user_id) filter(where local_day=today) as today_students,
        count(distinct user_id) filter(where local_day>=today-6) as week_students,
        count(distinct user_id) filter(where local_day>=today-29) as month_students,
        count(distinct user_id) filter(where local_day<today-29) as prior_students,
        coalesce(sum(seconds) filter(where local_day>=today-29),0) as month_seconds
      from attendance
    ), revenue as (
      select coalesce(sum(amount_minor) filter(where day>=week_start),0) as week_paid,
        coalesce(sum(amount_minor) filter(where day>=month_start),0) as month_paid,
        coalesce(sum(amount_minor),0) as year_paid
      from (
        select amount_minor,(recorded_at at time zone 'Asia/Colombo')::date as day
        from public.studylab_plus_billing_payments
        where environment='live' and state='confirmed' and currency='LKR'
          and recorded_at>=year_start::timestamp at time zone 'Asia/Colombo' and recorded_at<=now()
      ) p
    )
    select to_jsonb(participation)||to_jsonb(revenue)||jsonb_build_object(
      'profiles',(select count(*) from public.studylab_profiles),
      'registered',(select count(*) from auth.users where not coalesce(is_anonymous,false)),
      'admins',(select count(*) from studylab_private.admins),
      'blue_badges',(select count(*) from (
        select user_id from public.studylab_verifications
        union
        select e.user_id from studylab_private.plus_entitlements e
        where (e.expires_at is null or e.expires_at>now())
          and exists(select 1 from public.studylab_plus_settings where enabled)
      ) badges)
    ) from participation cross join revenue
  );
end;
$$;
revoke all on function public.studylab_admin_study_metrics() from public,anon;
grant execute on function public.studylab_admin_study_metrics() to authenticated;
notify pgrst,'reload schema';
commit;
