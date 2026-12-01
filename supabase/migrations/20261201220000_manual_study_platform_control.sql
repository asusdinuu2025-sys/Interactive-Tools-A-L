begin;
-- Default enabled on upgrade; never overwrite an administrator's existing choice.
insert into studylab_private.platform_features(feature,enabled)
values ('manual_study',true) on conflict(feature) do nothing;
-- Private trigger protects every write path, including older cached RPC clients.
-- The shared row lock serializes writes against the administrator's switch.
-- Deletes and reads remain available to owners via the existing private RPCs.
create function studylab_private.guard_manual_study_platform()
returns trigger language plpgsql security definer set search_path='' as $$
declare available boolean;
begin
 select enabled into available from studylab_private.platform_features
 where feature='manual_study' for share;
 if not coalesce(available,false) then
  raise exception 'This service is temporarily disabled.' using errcode='55000';
 end if;
 return new;
end; $$;
revoke all on function studylab_private.guard_manual_study_platform() from public,anon,authenticated;
create trigger guard_manual_study_platform
 before insert or update on studylab_private.manual_study_sessions
 for each row execute function studylab_private.guard_manual_study_platform();
notify pgrst,'reload schema';
commit;
