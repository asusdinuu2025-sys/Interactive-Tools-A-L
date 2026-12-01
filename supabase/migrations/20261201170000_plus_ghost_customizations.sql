begin;

create or replace function studylab_private.plus_ranking_details(p_details jsonb, p_previous jsonb)
returns jsonb
language sql immutable set search_path = '' as $details$
  select case when jsonb_typeof(p_details) = 'object' then
    jsonb_build_object(
      'rankDailyColor', coalesce(p_previous->>'rankDailyColor', 'default'),
      'rankWeeklyColor', coalesce(p_previous->>'rankWeeklyColor', 'default'),
      'rankPattern', coalesce(p_previous->>'rankPattern', 'default')
    ) || jsonb_strip_nulls(jsonb_build_object(
      'petModel', p_previous->'petModel',
      'bodyColor', p_previous->'bodyColor',
      'trimColor', p_previous->'trimColor',
      'cap', p_previous->'cap',
      'sunglasses', p_previous->'sunglasses'
    )) || p_details
      || case when p_details->>'shape' = 'capsule' then '{"shape":"teardrop"}'::jsonb else '{}'::jsonb end
      || case when p_details->>'eyes' in ('star', 'diamond') then '{"eyes":"default"}'::jsonb else '{}'::jsonb end
  else p_details end;
$details$;

alter table public.studylab_plus_appearance
  drop constraint studylab_plus_appearance_details_check,
  add constraint studylab_plus_appearance_details_check check (
    jsonb_typeof(details) = 'object'
    and details ?& array['shape','eyes','glow','mouth','eyeColor','timerAccent','workspace','rankDailyColor','rankWeeklyColor','rankPattern']
    and details - array['shape','eyes','glow','mouth','eyeColor','timerAccent','workspace','rankDailyColor','rankWeeklyColor','rankPattern','petModel','bodyColor','trimColor','cap','sunglasses'] = '{}'::jsonb
    and coalesce(details->>'shape','') in ('default','teardrop','square','orb')
    and coalesce(details->>'eyes','') in ('default','round','pixel','arc','visor','softsquare','droplet','focused','sleepy','happy')
    and coalesce(details->>'glow','') in ('default','none','soft','neon','galaxy','spark')
    and coalesce(details->>'mouth','') in ('default','smile','dot','none')
    and coalesce(details->>'eyeColor','') ~ '^(default|#[0-9a-fA-F]{6})$'
    and coalesce(details->>'timerAccent','') = 'default'
    and coalesce(details->>'workspace','') in ('default','aurora','ocean','galaxy','forest','sunset','prism')
    and coalesce(details->>'rankDailyColor','') ~ '^(default|#[0-9a-fA-F]{6})$'
    and coalesce(details->>'rankWeeklyColor','') ~ '^(default|#[0-9a-fA-F]{6})$'
    and coalesce(details->>'rankPattern','') in ('default','none','science','space','nature','music','books','ocean','botanical','creative','messages','playful')
    and (not (details ? 'petModel') or coalesce(details->>'petModel','') in ('default','codex','desk','orbit','rover','cloud','ghost','hood','tempo'))
    and (not (details ? 'bodyColor') or coalesce(details->>'bodyColor','') ~ '^(default|none|#[0-9a-fA-F]{6})$')
    and (not (details ? 'cap') or coalesce(details->>'cap','') in ('default','on','witch'))
    and (not (details ? 'sunglasses') or coalesce(details->>'sunglasses','') in ('default','on'))
    and (not (details ? 'trimColor') or coalesce(details->>'trimColor','') ~ '^(default|#[0-9a-fA-F]{6})$')
  );

commit;
