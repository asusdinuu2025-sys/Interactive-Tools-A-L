begin;

create function public.studylab_admin_revenue_periods()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  result jsonb;
  local_now timestamp := now() at time zone 'Asia/Colombo';
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if to_regclass('public.studylab_plus_billing_payments') is null then
    return null;
  end if;

  with payments as (
    select amount_minor, (recorded_at at time zone 'Asia/Colombo')::date as day
    from public.studylab_plus_billing_payments
    where environment = 'live' and currency = 'LKR' and state = 'confirmed' and recorded_at <= now()
  ), monthly as (
    select date_trunc('month', day::timestamp)::date as month, sum(amount_minor) as total
    from payments where day >= (date_trunc('month', local_now) - interval '11 months')::date
    group by 1
  )
  select jsonb_build_object(
    'today', coalesce(sum(amount_minor) filter (where day = local_now::date), 0)::text,
    'week', coalesce(sum(amount_minor) filter (where day >= date_trunc('week', local_now)::date), 0)::text,
    'month', coalesce(sum(amount_minor) filter (where day >= date_trunc('month', local_now)::date), 0)::text,
    'year', coalesce(sum(amount_minor) filter (where day >= date_trunc('year', local_now)::date), 0)::text,
    'lifetime', coalesce(sum(amount_minor), 0)::text,
    'confirmed_count', count(*),
    'monthly', (select coalesce(jsonb_agg(jsonb_build_object('start', starts.month::date,
      'end', least(local_now::date, (starts.month + interval '1 month - 1 day')::date),
      'total', coalesce(monthly.total,0)::text) order by starts.month), '[]'::jsonb)
      from generate_series(date_trunc('month', local_now) - interval '11 months',
                           date_trunc('month', local_now), interval '1 month') starts(month)
      left join monthly on monthly.month = starts.month::date)
  ) into result from payments;

  return result;
end;
$$;

revoke all on function public.studylab_admin_revenue_periods() from public, anon;
grant execute on function public.studylab_admin_revenue_periods() to authenticated;

commit;
