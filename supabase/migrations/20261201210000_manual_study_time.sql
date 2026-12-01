begin;
-- Private personal-only time ledger; never inserted into timer credit segments.
create table studylab_private.manual_study_sessions(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 local_day date not null,
 subject text not null,
 activity text not null check(activity in ('physical','online','recorded','school','self','paper','other')),
 task_name text not null check(char_length(task_name) between 1 and 120),
 started_at timestamptz not null,
 ended_at timestamptz not null,
 seconds integer not null check(seconds between 300 and 25200 and seconds%300=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(ended_at=started_at+seconds*interval '1 second'),
 check(local_day=(started_at at time zone 'Asia/Colombo')::date),
 check(ended_at<=(local_day+1)::timestamp at time zone 'Asia/Colombo')
);
create index manual_study_owner_day on studylab_private.manual_study_sessions(user_id,local_day desc,started_at);
alter table studylab_private.manual_study_sessions enable row level security;
revoke all on studylab_private.manual_study_sessions from public,anon,authenticated;
create function public.studylab_manual_study_history() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=(now() at time zone 'Asia/Colombo')::date;
begin
 if u is null then raise exception 'Sign in required' using errcode='42501'; end if;
 return jsonb_build_object('days',coalesce((select jsonb_agg(to_jsonb(t) order by t.local_day) from (
 select local_day,subject,sum(seconds)::bigint as seconds from studylab_private.manual_study_sessions where user_id=u group by local_day,subject)t),'[]'::jsonb),
 'sessions',coalesce((select jsonb_agg(to_jsonb(t) order by t.started_at desc) from (
 select id,local_day,subject,activity,task_name,started_at,ended_at,seconds from studylab_private.manual_study_sessions
 where user_id=u and local_day>=d-13 order by started_at desc)t),'[]'::jsonb),
 'today',d);
end; $$;
create function public.studylab_manual_study_change(p_action text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); d date:=(now() at time zone 'Asia/Colombo')::date;
 entry_id uuid:=nullif(p_data->>'id','')::uuid;
 old_row studylab_private.manual_study_sessions%rowtype;
 room public.study_room_members%rowtype;
 plus_active boolean:=false;
 subject_name text:=btrim(coalesce(p_data->>'subject',''));
 task text:=btrim(coalesce(p_data->>'task_name',''));
 kind text:=p_data->>'activity';
 start_at timestamptz; end_at timestamptz; local_date date; monday date;
 secs integer; day_used bigint; week_used bigint;
begin
 if u is null or not exists(select 1 from auth.users where id=u and not coalesce(is_anonymous,false)) then raise exception 'Registered account required' using errcode='42501'; end if;
 if p_action is null or p_action not in ('create','update','delete') or jsonb_typeof(p_data) is distinct from 'object' then raise exception 'Invalid manual study action'; end if;
 -- Serialize manual writes per student; lock the same member row as credit_session_interval.
 perform pg_advisory_xact_lock(hashtextextended('studylab-manual:'||u::text,0));
 select * into room from public.study_room_members where user_id=u for update;
 if p_action<>'create' then
  select * into old_row from studylab_private.manual_study_sessions where id=entry_id and user_id=u for update;
  if not found then raise exception 'Manual session not found' using errcode='42501'; end if;
  if old_row.local_day<d-6 or old_row.local_day>d then raise exception 'Only the last seven calendar days are editable'; end if;
 end if;
 if p_action='delete' then
  delete from studylab_private.manual_study_sessions where id=entry_id and user_id=u;
  return jsonb_build_object('id',entry_id,'deleted',true);
 end if;
 plus_active:=coalesce((public.studylab_plus_status()->>'active')::boolean,false);
 if not plus_active then raise exception 'Active Plus required' using errcode='42501'; end if;
 if subject_name not in ('Combined Mathematics','Physics','Chemistry','Biology','Agricultural Science','Information & Communication Technology (ICT)','General English','General Common Test','Accounting','Business Studies','Economics','Business Statistics','Logic and Scientific Method','Geography','Political Science','History','Home Economics','Communication and Media Studies','Buddhism','Christianity','Hinduism','Islam','Buddhist Civilization','Christian Civilization','Hindu Civilization','Islamic Civilization','Sinhala','Tamil','English','Pali','Sanskrit','Arabic','French','German','Japanese','Korean','Chinese','Russian','Art','Oriental Music','Western Music','Carnatic Music','Dancing (Oriental)','Dancing (Bharatha)','Drama and Theatre','Engineering Technology','Science for Technology','Bio Systems Technology','Agro Technology','Food Technology','Mechanical Technology','Electrical, Electronic and Information Technology','Civil Technology','Design, Electrical and Electronic Technology','Design and Construction Technology','Design and Mechanical Technology','Design, Quantity Surveying and Construction Process','Other') or char_length(task) not between 1 and 120 or kind is null or kind not in ('physical','online','recorded','school','self','paper','other') then raise exception 'Choose a subject, activity and task name'; end if;
 if coalesce(p_data->>'local_day','') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(p_data->>'start_time','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(p_data->>'minutes','') !~ '^[0-9]{1,3}$' then raise exception 'Invalid date, time or duration'; end if;
 local_date:=(p_data->>'local_day')::date; secs:=(p_data->>'minutes')::integer*60;
 if local_date<d-6 or local_date>d then raise exception 'Only the last seven calendar days are allowed'; end if;
 if secs not between 300 and 25200 or secs%300<>0 then raise exception 'Duration must be 5 minutes to 7 hours in five-minute increments'; end if;
 start_at:=(local_date+(p_data->>'start_time')::time) at time zone 'Asia/Colombo'; end_at:=start_at+secs*interval '1 second';
 if end_at>now() then raise exception 'Only completed study sessions can be added'; end if;
 if end_at>(local_date+1)::timestamp at time zone 'Asia/Colombo' then raise exception 'Split sessions that cross midnight into separate dates'; end if;
 if room.session_active and room.session_started_at is not null and end_at>room.session_started_at then raise exception 'Overlaps an open timer session. End the timer before logging that interval'; end if;
 if exists(select 1 from public.study_room_credit_segments c where c.user_id=u and c.credited_from<end_at and c.credited_until>start_at) then raise exception 'Overlaps tracked study time'; end if;
 if exists(select 1 from studylab_private.manual_study_sessions s where s.user_id=u and (p_action='create' or s.id<>entry_id) and s.started_at<end_at and s.ended_at>start_at) then raise exception 'Overlaps a manual session'; end if;
 monday:=date_trunc('week',local_date::timestamp)::date;
 select coalesce(sum(s.seconds) filter(where s.local_day=local_date),0),coalesce(sum(s.seconds),0) into day_used,week_used
 from studylab_private.manual_study_sessions s where s.user_id=u and s.local_day>=monday and s.local_day<monday+7 and (p_action='create' or s.id<>entry_id);
 if day_used+secs>25200 then raise exception 'Daily manual allowance exceeded (7 hours)'; end if;
 if week_used+secs>100800 then raise exception 'Weekly manual allowance exceeded (28 hours)'; end if;
 if p_action='create' then
  insert into studylab_private.manual_study_sessions(user_id,local_day,subject,activity,task_name,started_at,ended_at,seconds)
  values(u,local_date,subject_name,kind,task,start_at,end_at,secs) returning id into entry_id;
 else
  update studylab_private.manual_study_sessions set local_day=local_date,subject=subject_name,activity=kind,task_name=task,started_at=start_at,ended_at=end_at,seconds=secs,updated_at=now()
  where id=entry_id and user_id=u;
 end if;
 return jsonb_build_object('id',entry_id,'saved',true);
end; $$;
revoke all on function public.studylab_manual_study_history(),public.studylab_manual_study_change(text,jsonb) from public,anon,authenticated;
grant execute on function public.studylab_manual_study_history(),public.studylab_manual_study_change(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
