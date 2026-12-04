begin;
insert into studylab_private.platform_features(feature, enabled)
values ('entry_account_prompt', true), ('entry_profile_prompt', true)
on conflict (feature) do nothing;
commit;
