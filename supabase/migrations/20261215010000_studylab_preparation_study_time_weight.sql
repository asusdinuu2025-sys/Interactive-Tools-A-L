begin;

create or replace function studylab_preparation.snapshot(p_user uuid,p_subject text,p_today date) returns jsonb
language plpgsql stable set search_path='' as $$
declare plan studylab_preparation.plans%rowtype; units jsonb; n integer; mins numeric; days integer; tasks_total integer; tasks_done integer; coverage numeric; practice numeric; study_score numeric; task_score numeric;
begin
 if p_subject is null then return jsonb_build_object('subject',null,'configured',false,'units','[]'::jsonb); end if;
 select * into plan from studylab_preparation.plans where user_id=p_user and subject=p_subject;
 units:=coalesce(plan.units,studylab_preparation.catalog(p_subject)); n:=jsonb_array_length(units);
 select coalesce(sum(seconds),0)::numeric/60,count(distinct local_day) filter(where seconds>0)::integer into mins,days
 from public.study_room_personal_daily where user_id=p_user and subject=p_subject and local_day between p_today-6 and p_today;
 select count(*)::integer,count(*) filter(where completed_day between p_today-6 and p_today)::integer into tasks_total,tasks_done
 from studylab_xp.tasks where user_id=p_user and subject=p_subject and not archived
 and (completed_day between p_today-6 and p_today or (completed_day is null and created_day<=p_today and (due is null or due<=p_today)));
 select coalesce(100*avg(case when (u->>'done')::boolean then 1::numeric else 0 end),0),
 coalesce(100*avg(case when jsonb_array_length(u->'questions')>0 then
   (select avg(case when (q->>'done')::boolean then studylab_preparation.freshness((q->>'completed')::date,p_today) else 0 end) from jsonb_array_elements(u->'questions') q)
   else 0 end),0)
 into coverage,practice from jsonb_array_elements(units) u
 where not coalesce((u->>'extra')::boolean,false) or jsonb_array_length(studylab_preparation.catalog(p_subject))=0;
 -- Study activity has a 35% weight and remains capped at three study days in the rolling week.
 study_score:=least(100,100*days::numeric/3);task_score:=case when tasks_total>0 then 100*tasks_done::numeric/tasks_total else 0 end;
 return jsonb_build_object('subject',p_subject,'configured',n>0,'custom',jsonb_array_length(studylab_preparation.catalog(p_subject))=0,
 'units',units,'revision',coalesce(plan.revision,0),'minutes',round(mins,1),'days',days,'tasks_total',tasks_total,'tasks_done',tasks_done,
 'components',jsonb_build_array(round(coverage,1),round(practice,1),round(study_score,1),round(task_score,1)),
 'score',floor((coverage*.40+practice*.20+study_score*.35+task_score*.05)*10)/10);
end;
$$;

commit;
