begin;
create function public.studylab_sandbox_latest_checkout()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object('created_at', o.created_at, 'paid_at', o.paid_at)
  from studylab_private.checkout_orders o
  where o.buyer = auth.uid()
    and o.environment = 'sandbox'
    and o.product = 'plus'
  order by o.created_at desc, o.id desc
  limit 1
$$;
revoke all on function public.studylab_sandbox_latest_checkout() from public, anon, authenticated;
grant execute on function public.studylab_sandbox_latest_checkout() to authenticated;
notify pgrst, 'reload schema';
commit;
