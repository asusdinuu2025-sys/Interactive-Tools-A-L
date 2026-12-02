begin;

-- These settings control Home card visibility. No service policies use them.
insert into studylab_private.platform_features (feature)
values ('home_countdown'), ('home_study_room'), ('home_live_now'), ('home_student_growth')
on conflict (feature) do nothing;

commit;
