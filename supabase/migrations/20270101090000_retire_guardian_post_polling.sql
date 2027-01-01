-- Retire Guardian's experimental post-check polling lane.
-- Guardian must remain OFF during this rollout. Per-surface preferences are preserved.
begin;

do $retire$
declare job record;
begin
  if to_regclass('cron.job') is not null then
    for job in execute
      'select jobid from cron.job where jobname in ($1, $2)'
      using 'studylab-guardian-post-watchdog', 'studylab-guardian-post-worker'
    loop
      perform cron.unschedule(job.jobid);
    end loop;
  end if;
end
$retire$;

-- Refuse to retire the queue if it contains unresolved work. This prevents
-- silently abandoning any content that was accepted into the experimental lane.
do $queue_guard$
begin
  if to_regclass('studylab_private.guardian_post_jobs') is not null
     and exists(select 1 from studylab_private.guardian_post_jobs) then
    raise exception 'Guardian post queue is not empty. Review queued messages before applying this migration.';
  end if;
end
$queue_guard$;

-- There is no longer an asynchronous post-check lane. These fail-closed
-- compatibility functions prevent stale callers or manually re-created Cron
-- schedules from issuing worker requests or enqueueing public messages.
create or replace function studylab_private.guardian_post_ready()
returns boolean
language sql stable security definer set search_path=''
as $fn$ select false $fn$;

create or replace function studylab_private.guardian_post_enqueue(p_id uuid,p_actor uuid,p_text text)
returns boolean
language sql security definer set search_path=''
as $fn$ select false $fn$;

create or replace function studylab_private.guardian_post_dispatch()
returns bigint
language sql security definer set search_path=''
as $fn$ select null::bigint $fn$;

create or replace function studylab_private.guardian_post_expire()
returns void
language plpgsql security definer set search_path=''
as $fn$
begin
  return;
end
$fn$;

revoke all on function studylab_private.guardian_post_ready() from public,anon,authenticated;
revoke all on function studylab_private.guardian_post_enqueue(uuid,uuid,text) from public,anon,authenticated;
revoke all on function studylab_private.guardian_post_dispatch() from public,anon,authenticated;
revoke all on function studylab_private.guardian_post_expire() from public,anon,authenticated;

-- Legacy rows may still say "public". Treat them as Instant Private and never
-- expose the retired public-post-check mode to clients.
create or replace function public.studylab_guardian_chat_mode()
returns text
language sql stable security definer set search_path=''
as $fn$
  select case
    when mode='public' then 'instant'
    when not coalesce((select settings->>'enabled' from studylab_private.guardian_settings where singleton),'false')::boolean then 'instant'
    else mode
  end
  from studylab_private.guardian_chat_preferences
  where singleton and (select auth.uid()) is not null
$fn$;
revoke all on function public.studylab_guardian_chat_mode() from public,anon,authenticated;
grant execute on function public.studylab_guardian_chat_mode() to authenticated;

create or replace function public.studylab_guardian_set_chat_mode(p_mode text)
returns text
language plpgsql security definer set search_path=''
as $fn$
begin
  if (select auth.uid()) is null
     or not exists(select 1 from auth.users where id=(select auth.uid()) and raw_app_meta_data->>'role'='admin') then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  if p_mode is null or p_mode not in ('instant','strict') then
    raise exception 'Instant Public post-check mode has been retired. Choose Instant Private or Strict.';
  end if;
  update studylab_private.guardian_chat_preferences set mode=p_mode where singleton;
  return p_mode;
end
$fn$;
revoke all on function public.studylab_guardian_set_chat_mode(text) from public,anon,authenticated;
grant execute on function public.studylab_guardian_set_chat_mode(text) to authenticated;

create or replace function public.studylab_guardian_post_status()
returns jsonb
language plpgsql stable security definer set search_path=''
as $fn$
declare requested text;
begin
  if (select auth.uid()) is null
     or not exists(select 1 from auth.users where id=(select auth.uid()) and raw_app_meta_data->>'role'='admin') then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  select mode into requested from studylab_private.guardian_chat_preferences where singleton;
  return jsonb_build_object(
    'requested',requested,
    'effective',case when requested='public' then 'instant' else requested end,
    'ready',false,
    'post_check_mode','retired'
  );
end
$fn$;
revoke all on function public.studylab_guardian_post_status() from public,anon,authenticated;
grant execute on function public.studylab_guardian_post_status() to authenticated;

update studylab_private.guardian_settings
set settings=jsonb_set(settings,'{enabled}','false'::jsonb,true)
where singleton;

update studylab_private.guardian_post_worker_state
set ready=false, ticket_hash=null, ticket_expires=null
where singleton;

update studylab_private.guardian_chat_preferences
set mode='instant'
where singleton and mode='public';

-- The custom-word filter is an independent community rule. It remains active
-- for its selected surfaces even while the Guardian master/AI switch is OFF.
create or replace function studylab_private.guardian_custom_word_check()
returns trigger language plpgsql security definer set search_path='' as $word$
declare surface text; message_body text; cfg jsonb; word_cfg studylab_private.guardian_word_settings%rowtype; clean_body text;
begin
 case tg_table_name
  when 'studylab_chat_messages' then surface:='chat';message_body:=new.message;
  when 'studylab_social_posts' then surface:='posts';message_body:=new.body;
  when 'studylab_social_comments' then surface:='comments';message_body:=new.body;
  else return new;
 end case;
 select settings into cfg from studylab_private.guardian_settings where singleton;
 if not coalesce(cfg->>surface,'false')::boolean then return new; end if;
 select * into word_cfg from studylab_private.guardian_word_settings where singleton;
 if not coalesce(word_cfg.enabled,false) or coalesce(cardinality(word_cfg.words),0)=0 then return new; end if;
 clean_body:=' '||studylab_private.guardian_word_normalize(message_body)||' ';
 if exists(select 1 from unnest(word_cfg.words) as word(term) where strpos(clean_body,' '||word.term||' ')>0) then
   raise exception 'Guardian: this message matches a community word filter. Please revise it or contact a moderator.' using errcode='23514';
 end if;
 return new;
end $word$;
revoke all on function studylab_private.guardian_custom_word_check() from public,anon,authenticated;

-- Tell the client which independent filters are active so it can show the
-- checking preview only when a submission will actually be screened.
create or replace function public.studylab_guardian_filter_state(p_surface text)
returns jsonb language plpgsql stable security definer set search_path='' as $state$
declare cfg jsonb; surface_on boolean; master_on boolean; words_on boolean;
begin
 if (select auth.uid()) is null then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_surface not in ('chat','posts','comments') then raise exception 'Invalid Guardian surface'; end if;
 select settings into cfg from studylab_private.guardian_settings where singleton;
 surface_on:=coalesce((cfg->>p_surface)::boolean,false);
 master_on:=coalesce((cfg->>'enabled')::boolean,false);
 select coalesce(enabled,false) and coalesce(cardinality(words),0)>0 into words_on
 from studylab_private.guardian_word_settings where singleton;
 return jsonb_build_object(
   'ai',master_on and surface_on and coalesce((cfg->>'ai')::boolean,false),
   'spam',master_on and surface_on and coalesce((cfg->>'spam')::boolean,false),
   'links',master_on and surface_on and coalesce((cfg->>'links')::boolean,false),
   'custom_words',surface_on and coalesce(words_on,false)
 );
end
$state$;
revoke all on function public.studylab_guardian_filter_state(text) from public,anon,authenticated;
grant execute on function public.studylab_guardian_filter_state(text) to authenticated;


commit;
