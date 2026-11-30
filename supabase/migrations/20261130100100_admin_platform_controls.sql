begin;

create table studylab_private.platform_features (
  feature text primary key,
  enabled boolean not null default true,
  maintenance_message text not null default '' check (char_length(maintenance_message) <= 300),
  modified_at timestamptz,
  modified_by uuid
);

alter table studylab_private.platform_features enable row level security;
revoke all on studylab_private.platform_features from public, anon, authenticated;

insert into studylab_private.platform_features(feature) values ('chat'), ('social');

create function public.studylab_feature_enabled(p_feature text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select coalesce((select enabled from studylab_private.platform_features where feature = p_feature), false);
$$;

create function public.studylab_platform_status()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object(
    'feature', feature, 'enabled', enabled,
    'message', case when not enabled then maintenance_message else '' end,
    'modified_at', modified_at,
    'modified_by', case when public.studylab_social_is_admin() then modified_by end
  ) order by feature)
  from studylab_private.platform_features;
$$;

create function public.studylab_admin_set_feature(p_feature text, p_enabled boolean, p_message text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.studylab_social_is_admin(), false) then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  update studylab_private.platform_features
  set enabled = p_enabled, maintenance_message = case when p_enabled then '' else btrim(coalesce(p_message, '')) end,
      modified_at = now(), modified_by = auth.uid()
  where feature = p_feature;
  if not found then
    raise exception 'Unknown feature' using errcode = '22023';
  end if;
  insert into studylab_private.activity (actor, action, target)
  values (auth.uid(), case when p_enabled then 'Enable feature' else 'Disable feature' end, p_feature);
end;
$$;

revoke all on function public.studylab_feature_enabled(text),
  public.studylab_platform_status(), public.studylab_admin_set_feature(text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.studylab_feature_enabled(text),
  public.studylab_platform_status() to anon, authenticated;
grant execute on function public.studylab_admin_set_feature(text, boolean, text) to authenticated;

do $$
declare
  relation text;
  feature_name text;
begin
  for relation, feature_name in
    select * from (values
      ('studylab_chat_messages', 'chat'),
      ('studylab_chat_reactions', 'chat'),
      ('studylab_social_posts', 'social'),
      ('studylab_social_post_images', 'social'),
      ('studylab_social_comments', 'social'),
      ('studylab_social_likes', 'social'),
      ('studylab_social_post_reactions', 'social'),
      ('studylab_social_reports', 'social'),
      ('studylab_social_notifications', 'social')
    ) as resources(relation, feature_name)
  loop
    execute format(
      'create policy platform_feature_enabled on public.%I as restrictive for all to anon, authenticated using ((select public.studylab_feature_enabled(%L))) with check ((select public.studylab_feature_enabled(%L)))',
      relation, feature_name, feature_name
    );
  end loop;
end;
$$;

create policy platform_feature_storage_enabled on storage.objects
as restrictive for all to anon, authenticated
using (case bucket_id
  when 'studylab-chat-files' then (select public.studylab_feature_enabled('chat'))
  when 'studylab-chat-images' then (select public.studylab_feature_enabled('chat'))
  when 'studylab-social' then (select public.studylab_feature_enabled('social'))
  else true end)
with check (case bucket_id
  when 'studylab-chat-files' then (select public.studylab_feature_enabled('chat'))
  when 'studylab-chat-images' then (select public.studylab_feature_enabled('chat'))
  when 'studylab-social' then (select public.studylab_feature_enabled('social'))
  else true end);

commit;
