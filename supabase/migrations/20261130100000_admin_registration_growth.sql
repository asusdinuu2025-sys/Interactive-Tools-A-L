begin;

create function public.studylab_admin_registration_growth(
  p_range text, p_start date default null, p_end date default null
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Colombo')::date;
  first_day date;
  last_day date := today;
  coverage date;
  width_days integer;
  cutoff timestamptz;
  activity jsonb;
  result jsonb;
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  select (min(created_at) at time zone 'Asia/Colombo')::date into coverage
  from auth.users where not coalesce(is_anonymous, false);

  case p_range
    when 'today' then first_day := today;
    when 'yesterday' then first_day := today - 1; last_day := first_day;
    when '7' then first_day := today - 6;
    when '30' then first_day := today - 29;
    when '90' then first_day := today - 89;
    when 'week' then first_day := today - (extract(isodow from today)::integer - 1);
    when 'month' then first_day := date_trunc('month', today::timestamp)::date;
    when 'year' then first_day := date_trunc('year', today::timestamp)::date;
    when 'lifetime' then first_day := coalesce(coverage, today);
    when 'custom' then first_day := p_start; last_day := p_end;
    else raise exception 'Unknown reporting period' using errcode = '22023';
  end case;

  if first_day is null or last_day is null or last_day < first_day
     or last_day > today or first_day < date '1900-01-01' then
    raise exception 'Choose valid historical dates' using errcode = '22023';
  end if;

  width_days := greatest(1, ((last_day - first_day + 1) + 29) / 30);
  cutoff := (last_day + 1)::timestamp at time zone 'Asia/Colombo';

  with registrations as (
    select (created_at at time zone 'Asia/Colombo')::date as day
    from auth.users
    where not coalesce(is_anonymous, false) and created_at < cutoff
  ), totals as (
    select count(*) as total, count(*) filter (where day < first_day) as opening,
           count(*) filter (where day >= first_day) as added,
           count(*) filter (where day < first_day and day >= first_day - (last_day - first_day + 1)) as previous
    from registrations
  ), counts as (
    select (day - first_day) / width_days as bucket, count(*) as added
    from registrations where day >= first_day group by 1
  ), points as (
    select first_day + bucket * width_days as start,
           least(last_day, first_day + (bucket + 1) * width_days - 1) as end,
           coalesce(counts.added, 0) as added,
           totals.opening + sum(coalesce(counts.added, 0)) over (order by bucket) as total
    from generate_series(0, (last_day - first_day) / width_days) as bins(bucket)
    left join counts using (bucket) cross join totals
  )
  select jsonb_build_object('total', totals.total, 'added', totals.added,
      'previous', case when p_range <> 'lifetime' then totals.previous end,
      'coverage_start', coverage,
      'periods', (select jsonb_agg(to_jsonb(points) order by points.start) from points))
  into result from totals;

  with retained_events as (
    select created_at, author_id as actor, 'posts' as metric
    from public.studylab_social_posts where status = 'approved'
    union all
    select created_at, author_id, 'comments'
    from public.studylab_social_comments where status = 'approved'
    union all
    select created_at, user_id, 'likes' from public.studylab_social_likes
    union all
    select created_at, user_id, 'reactions' from public.studylab_social_post_reactions
  ), local_events as (
    select created_at at time zone 'Asia/Colombo' as happened, actor, metric
    from retained_events
    where created_at >= first_day::timestamp at time zone 'Asia/Colombo'
      and created_at < cutoff
  ), heatmap as (
    select extract(isodow from happened)::integer as day,
           extract(hour from happened)::integer as hour, count(*) as count
    from local_events group by 1, 2
  )
  select jsonb_build_object(
    'posts', count(*) filter (where metric = 'posts'),
    'comments', count(*) filter (where metric = 'comments'),
    'likes', count(*) filter (where metric = 'likes'),
    'reactions', count(*) filter (where metric = 'reactions'),
    'contributors', count(distinct actor),
    'heatmap', coalesce((select jsonb_agg(to_jsonb(heatmap)) from heatmap), '[]'::jsonb)
  ) into activity from local_events;

  return result || jsonb_build_object('social', activity);
end;
$$;

revoke all on function public.studylab_admin_registration_growth(text, date, date) from public, anon;
grant execute on function public.studylab_admin_registration_growth(text, date, date) to authenticated;

commit;
