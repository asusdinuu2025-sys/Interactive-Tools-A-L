-- Store each student's three selected A/L subjects on their profile.
alter table public.studylab_profiles
  add column if not exists study_subjects text[] not null default '{}';
alter table public.studylab_profiles
  add constraint studylab_profiles_study_subjects_three_check
  check (cardinality(study_subjects) in (0, 3));
comment on column public.studylab_profiles.study_subjects is
  'The student-selected three G.C.E. A/L subjects, displayed as Study Room subject pills.';
