begin;

alter table public.studylab_plus_appearance
  drop constraint studylab_plus_appearance_frame_check,
  add constraint studylab_plus_appearance_frame_check check (
    frame in ('default','violet','cyan','gold','rose','mint','silver','rainbow','violet-cyan','gold-rose','mint-silver','cyan-rose') or frame ~ '^#[0-9a-fA-F]{6}$'
  );

alter table public.studylab_plus_appearance
  drop constraint studylab_plus_appearance_details_check,
  add constraint studylab_plus_appearance_details_check check (
    jsonb_typeof(details) = 'object'
    and details ?& array['shape','eyes','glow','mouth','eyeColor','timerAccent','workspace','rankDailyColor','rankWeeklyColor','rankPattern']
    and details - array['shape','eyes','glow','mouth','eyeColor','timerAccent','workspace','rankDailyColor','rankWeeklyColor','rankPattern','petModel','bodyColor','trimColor'] = '{}'::jsonb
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
    and (not (details ? 'petModel') or coalesce(details->>'petModel','') in ('default','codex','desk','orbit','rover'))
    and (not (details ? 'bodyColor') or coalesce(details->>'bodyColor','') ~ '^(default|#[0-9a-fA-F]{6})$')
    and (not (details ? 'trimColor') or coalesce(details->>'trimColor','') ~ '^(default|#[0-9a-fA-F]{6})$')
  );

commit;
