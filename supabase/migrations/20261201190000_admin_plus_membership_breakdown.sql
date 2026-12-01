begin;

-- Membership counts: complimentary and paid are mutually exclusive; paid wins on overlap.
create or replace function public.studylab_admin_study_metrics()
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
    ), paid_members as (
      select distinct o.user_id
      from public.studylab_plus_billing_orders o
      join public.studylab_plus_billing_subscriptions s on s.order_id=o.id and s.environment=o.environment
      where o.environment='live' and s.state in ('active','cancelled') and s.paid_until>now()
        and exists(select 1 from public.studylab_plus_settings where singleton and enabled)
        and exists(select 1 from public.studylab_plus_billing_payments p
          where p.order_id=o.id and p.environment='live' and p.state='confirmed'
            and p.currency='LKR' and p.recorded_at<=now())
    ), complimentary_members as (
      select distinct g.user_id from public.studylab_plus_grants g
      where (g.expires_at is null or g.expires_at>now())
        and exists(select 1 from public.studylab_plus_settings where singleton and enabled)
        and not exists(select 1 from paid_members p where p.user_id=g.user_id)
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
      'active_plus_paid',(select count(*) from paid_members),
      'active_plus_granted',(select count(*) from complimentary_members),
      'active_plus',(select count(*) from paid_members)+(select count(*) from complimentary_members),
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
