begin;

alter table public.studylab_plus_appearance
  drop constraint studylab_plus_appearance_cover_check,
  add constraint studylab_plus_appearance_cover_check check (cover in (
    'default', 'mist', 'galaxy', 'forest', 'twilight', 'golden', 'prism',
    'ocean', 'sunset', 'nebula', 'sakura', 'midnight', 'deep-space', 'lavender',
    'paris-gold', 'citrus', 'starlight', 'celebration', 'moonbase', 'fairy-sunset',
    'chalkboard', 'violet-fairy', 'paris-sky', 'arcade', 'aurora', 'crystal',
    'tropical', 'mountains'
  ));

-- Share just the confirmed aggregate for profiles the caller can already see.
-- The underlying session history remains private.
create function public.studylab_profile_study_seconds(p_user_id uuid)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select case when auth.uid() is not null and p_user_id is not null
    and exists (
      select 1
      from public.studylab_public_student_lookup(null, array[p_user_id], 1) as student
      where student.user_id = p_user_id
    )
    then (
      select coalesce(sum(s.seconds), 0)
      from public.study_room_credit_segments as s
      where s.user_id = p_user_id and not s.pending
    )
    else null
  end;
$$;

revoke all on function public.studylab_profile_study_seconds(uuid) from public, anon;
grant execute on function public.studylab_profile_study_seconds(uuid) to authenticated;

commit;
