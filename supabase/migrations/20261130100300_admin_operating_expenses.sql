begin;

create table studylab_private.operating_expenses (
  id bigint generated always as identity primary key,
  supersedes bigint unique references studylab_private.operating_expenses(id),
  category text not null check (category in ('Netlify', 'Supabase', 'Domain', 'AI provider', 'Other')),
  amount_minor bigint not null check (amount_minor > 0),
  incurred_on date not null,
  note text not null check (char_length(note) <= 300),
  actor uuid not null,
  created_at timestamptz not null default now()
);
alter table studylab_private.operating_expenses enable row level security;
revoke all on studylab_private.operating_expenses from public, anon, authenticated;

create function public.studylab_admin_expenses(p_before bigint default null)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(row) order by row.id::bigint desc)
    from (
      select e.id::text as id, e.supersedes::text as supersedes, e.category, e.amount_minor::text as amount_minor,
        e.incurred_on, e.note, e.created_at, e.actor, exists (
          select 1 from studylab_private.operating_expenses correction where correction.supersedes = e.id
        ) as corrected
      from studylab_private.operating_expenses e
      where p_before is null or e.id < p_before order by e.id desc limit 25
    ) row), '[]'::jsonb);
end;
$$;

create function public.studylab_admin_record_expense(
  p_category text, p_amount_minor bigint, p_incurred_on date, p_note text, p_supersedes bigint default null
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  entry_id bigint;
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_incurred_on > (now() at time zone 'Asia/Colombo')::date
    or (p_supersedes is not null and coalesce(btrim(p_note), '') = '') then
    raise exception 'Use a past or current date and include a note for corrections' using errcode = '22023';
  end if;
  insert into studylab_private.operating_expenses(supersedes, category, amount_minor, incurred_on, note, actor)
  values (p_supersedes, p_category, p_amount_minor, p_incurred_on, btrim(coalesce(p_note, '')), auth.uid())
  returning id into entry_id;
  insert into studylab_private.activity(actor, action, target)
  values (auth.uid(), case when p_supersedes is null then 'Record expense' else 'Correct expense' end, entry_id::text);
end;
$$;

revoke all on function public.studylab_admin_expenses(bigint),
  public.studylab_admin_record_expense(text, bigint, date, text, bigint) from public, anon;
grant execute on function public.studylab_admin_expenses(bigint),
  public.studylab_admin_record_expense(text, bigint, date, text, bigint) to authenticated;

commit;
