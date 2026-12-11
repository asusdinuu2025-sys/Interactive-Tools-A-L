-- Private academic preparation records. No XP or study timer writes.
begin;
create schema if not exists studylab_preparation;
revoke all on schema studylab_preparation from public,anon,authenticated;
create table studylab_preparation.preferences(
  user_id uuid primary key references auth.users(id) on delete cascade,
  option_subject text not null check(option_subject in ('Chemistry','Information & Communication Technology (ICT)','Physics','Agricultural Science')),
  updated_at timestamptz not null default now()
);
create table studylab_preparation.plans(
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check(subject in ('Combined Mathematics','Physics','Chemistry','Biology','Agricultural Science','Information & Communication Technology (ICT)')),
  weekly_minutes integer not null check(weekly_minutes between 0 and 600),
  units jsonb not null check(jsonb_typeof(units)='array' and jsonb_array_length(units) between 2 and 100),
  revision integer not null default 1,
  primary key(user_id,subject)
);
alter table studylab_preparation.preferences enable row level security;
alter table studylab_preparation.plans enable row level security;
revoke all on all tables in schema studylab_preparation from public,anon,authenticated;
create function studylab_preparation.subjects(p_user uuid)
returns text[] language sql stable set search_path='' as $$
 select case p.study_stream
   when 'Physical Science' then array['Combined Mathematics','Physics',case when f.option_subject='Information & Communication Technology (ICT)' then f.option_subject else 'Chemistry' end]
   when 'Biological Science' then array['Biology','Chemistry',case when f.option_subject='Agricultural Science' then f.option_subject else 'Physics' end]
   else array[]::text[] end
 from public.studylab_profiles p left join studylab_preparation.preferences f on f.user_id=p.id
 where p.id=p_user and p.deleted_at is null
$$;
create function studylab_preparation.require_plus()
returns uuid language plpgsql stable set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not studylab_xp.student_exists(actor) or not coalesce((public.studylab_plus_status()->>'active')::boolean,false)
 then raise exception 'Active StudyLab Plus required' using errcode='42501'; end if;
 return actor;
end;
$$;
-- Linear freshness over 30 days; neither coverage nor past records is deleted.
create function studylab_preparation.freshness(p_date date,p_today date)
returns numeric language sql immutable set search_path='' as $$
 select case when p_date is null or p_date>p_today then 0::numeric else greatest(0::numeric,1-(p_today-p_date)::numeric/30) end
$$;
create function studylab_preparation.subject_snapshot(p_user uuid,p_subject text,p_today date)
returns jsonb language plpgsql stable set search_path='' as $$
declare plan studylab_preparation.plans%rowtype; total_weight numeric; coverage numeric; review numeric; practice numeric;
  minutes numeric; tasks_total integer; tasks_done integer; study_score numeric; task_score numeric; total_score numeric;
begin
 select * into plan from studylab_preparation.plans where user_id=p_user and subject=p_subject;
 select coalesce(sum(seconds),0)::numeric/60 into minutes from public.study_room_personal_daily
 where user_id=p_user and subject=p_subject and local_day between p_today-6 and p_today;
 select count(*)::integer,count(*) filter(where completed_day between p_today-6 and p_today)::integer into tasks_total,tasks_done
 from studylab_xp.tasks where user_id=p_user and subject=p_subject and not archived
 and (completed_day between p_today-6 and p_today or (completed_day is null and created_day<=p_today and (due is null or due<=p_today)));
 if plan.user_id is null then return jsonb_build_object('subject',p_subject,'configured',false,'minutes',round(minutes,1),'tasks_done',tasks_done,'tasks_total',tasks_total); end if;
 select sum((u->>'weight')::numeric),
 sum(case when (u->>'done')::boolean then (u->>'weight')::numeric else 0 end),
 sum(case when (u->>'done')::boolean then (u->>'weight')::numeric*studylab_preparation.freshness((u->>'reviewed')::date,p_today) else 0 end),
 sum(case when (u->>'done')::boolean then (u->>'weight')::numeric*least(1::numeric,coalesce((u->>'mark')::numeric,0)/100)*studylab_preparation.freshness((u->>'practiced')::date,p_today) else 0 end)
 into total_weight,coverage,review,practice from jsonb_array_elements(plan.units) u;
 coverage:=100*coverage/total_weight; review:=100*review/total_weight; practice:=100*practice/total_weight;
 study_score:=case when plan.weekly_minutes>0 then least(100,100*minutes/plan.weekly_minutes) else 0 end;
 task_score:=case when tasks_total>0 then 100* tasks_done::numeric/tasks_total else 0 end;
 total_score:=coverage*.40+review*.25+practice*.20+study_score*.10+task_score*.05;
 return jsonb_build_object('subject',p_subject,'configured',true,'units',plan.units,'revision',plan.revision,
 'weekly_minutes',plan.weekly_minutes,'minutes',round(minutes,1),'tasks_done',tasks_done,'tasks_total',tasks_total,
 'components',jsonb_build_array(round(coverage,1),round(review,1),round(practice,1),round(study_score,1),round(task_score,1)),
 'score',floor(total_score*10)/10);
end;
$$;
create function public.studylab_preparation_get()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); names text[]; rows jsonb; today date:=timezone('Asia/Colombo',now())::date; stream text;
begin
 select study_stream into stream from public.studylab_profiles where id=actor;
 names:=studylab_preparation.subjects(actor);
 select coalesce(jsonb_agg(studylab_preparation.subject_snapshot(actor,s,today) order by ord),'[]'::jsonb) into rows from unnest(names) with ordinality t(s,ord);
 return jsonb_build_object('stream',stream,'subjects',rows,'today',today,'basis','student-confirmed checklist; self-reported revision and marked practice; server-recorded time and tasks');
end;
$$;
create function public.studylab_preparation_option(p_subject text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); stream text;
begin
 select study_stream into stream from public.studylab_profiles where id=actor;
 if p_subject is null or not coalesce((stream='Physical Science' and p_subject in ('Chemistry','Information & Communication Technology (ICT)')) or (stream='Biological Science' and p_subject in ('Physics','Agricultural Science')),false) then raise exception 'Subject combination unavailable'; end if;
 insert into studylab_preparation.preferences(user_id,option_subject) values(actor,p_subject)
 on conflict(user_id) do update set option_subject=excluded.option_subject,updated_at=now();
 return public.studylab_preparation_get();
end;
$$;
create function public.studylab_preparation_setup(p_subject text,p_minutes integer,p_units jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); u jsonb; clean jsonb:='[]'::jsonb; title text; weight integer;
begin
 if not coalesce(p_subject=any(studylab_preparation.subjects(actor)),false) or p_minutes is null or p_minutes not between 0 and 600
 or p_units is null or jsonb_typeof(p_units)<>'array' then raise exception 'Invalid plan'; end if;
 if jsonb_array_length(p_units) not between 2 and 100 then raise exception 'Enter 2–100 syllabus units'; end if;
 for u in select value from jsonb_array_elements(p_units) loop
   title:=btrim(u->>'title'); weight:=(u->>'weight')::integer;
   if title is null or length(title) not between 2 and 120 or weight is null or weight not between 1 and 500
   or exists(select 1 from jsonb_array_elements(clean) x where lower(x->>'title')=lower(title))
   then raise exception 'Invalid or duplicate syllabus unit'; end if;
   clean:=clean||jsonb_build_array(jsonb_build_object('title',title,'weight',weight,'done',false,'reviewed',null,'practiced',null,'mark',null));
 end loop;
 insert into studylab_preparation.plans(user_id,subject,weekly_minutes,units) values(actor,p_subject,p_minutes,clean)
 on conflict(user_id,subject) do nothing;
 if not found then raise exception 'Plan already configured; records preserved'; end if;
 return public.studylab_preparation_get();
end;
$$;
create function public.studylab_preparation_record(p_subject text,p_revision integer,p_index integer,p_action text,p_value integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); plan studylab_preparation.plans%rowtype; unit jsonb; today date:=timezone('Asia/Colombo',now())::date;
begin
 if not coalesce(p_subject=any(studylab_preparation.subjects(actor)),false) then raise exception 'Subject unavailable'; end if;
 select * into plan from studylab_preparation.plans where user_id=actor and subject=p_subject for update;
 if not found or p_revision is distinct from plan.revision then raise exception 'Record changed; refresh and retry'; end if;
 if p_action='weekly_target' then
  if p_value is null or p_value not between 0 and 600 then raise exception 'Invalid weekly target'; end if;
  update studylab_preparation.plans set weekly_minutes=p_value,revision=revision+1 where user_id=actor and subject=p_subject;
 else
  if p_index is null or p_index<0 or p_index>=jsonb_array_length(plan.units) then raise exception 'Invalid unit'; end if;
  unit:=plan.units->p_index;
  case p_action
   when 'complete' then
    if p_value is null or p_value not in (0,1) then raise exception 'Invalid completion'; end if;
    unit:=unit||jsonb_build_object('done',p_value=1);
   when 'review' then
    if not (unit->>'done')::boolean then raise exception 'Complete the unit first'; end if;
    unit:=unit||jsonb_build_object('reviewed',today);
   when 'practice' then
    if not (unit->>'done')::boolean or p_value is null or p_value not between 0 and 100 then raise exception 'Enter a marked practice result from 0 to 100'; end if;
    unit:=unit||jsonb_build_object('practiced',today,'mark',p_value);
   else raise exception 'Invalid record action';
  end case;
  update studylab_preparation.plans set units=jsonb_set(plan.units,array[p_index::text],unit,false),revision=revision+1 where user_id=actor and subject=p_subject;
 end if;
 return public.studylab_preparation_get();
end;
$$;
revoke all on all functions in schema studylab_preparation from public,anon,authenticated;
revoke all on function public.studylab_preparation_get(),public.studylab_preparation_option(text),public.studylab_preparation_setup(text,integer,jsonb),public.studylab_preparation_record(text,integer,integer,text,integer) from public,anon,authenticated;
grant execute on function public.studylab_preparation_get(),public.studylab_preparation_option(text),public.studylab_preparation_setup(text,integer,jsonb),public.studylab_preparation_record(text,integer,integer,text,integer) to authenticated;
commit;
