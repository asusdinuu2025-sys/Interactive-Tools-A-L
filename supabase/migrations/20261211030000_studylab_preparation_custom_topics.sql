-- Add personal topic labels and supplemental lessons without replacing existing records.
begin;
create or replace function studylab_preparation.snapshot(p_user uuid,p_subject text,p_today date) returns jsonb
language plpgsql stable set search_path='' as $$
declare plan studylab_preparation.plans%rowtype; units jsonb; n integer; mins numeric; days integer; tasks_total integer; tasks_done integer; coverage numeric; review numeric; practice numeric; study_score numeric; task_score numeric;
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
 coalesce(100*avg(case when (u->>'done')::boolean then studylab_preparation.freshness((u->>'reviewed')::date,p_today) else 0 end),0),
 coalesce(100*avg(case when jsonb_array_length(u->'questions')>0 then
   (select avg(case when (q->>'done')::boolean then studylab_preparation.freshness((q->>'completed')::date,p_today) else 0 end) from jsonb_array_elements(u->'questions') q)
   else 0 end),0)
 into coverage,review,practice from jsonb_array_elements(units) u
 where not coalesce((u->>'extra')::boolean,false) or jsonb_array_length(studylab_preparation.catalog(p_subject))=0;
 -- A capped activity measure, not an hours quota or streak.
 study_score:=least(100,100*days::numeric/3);task_score:=case when tasks_total>0 then 100*tasks_done::numeric/tasks_total else 0 end;
 return jsonb_build_object('subject',p_subject,'configured',n>0,'custom',jsonb_array_length(studylab_preparation.catalog(p_subject))=0,
 'units',units,'revision',coalesce(plan.revision,0),'minutes',round(mins,1),'days',days,'tasks_total',tasks_total,'tasks_done',tasks_done,
 'components',jsonb_build_array(round(coverage,1),round(review,1),round(practice,1),round(study_score,1),round(task_score,1)),
 'score',floor((coverage*.40+review*.25+practice*.20+study_score*.10+task_score*.05)*10)/10);
end;
$$;
create or replace function public.studylab_preparation_change(p_subject text,p_revision integer,p_index integer,p_action text,p_kind text default null,p_item integer default null,p_text text default null,p_done boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=studylab_preparation.require_plus(); plan studylab_preparation.plans%rowtype; u jsonb; items jsonb; item jsonb; title text:=btrim(p_text); today date:=timezone('Asia/Colombo',now())::date; idx text[];
begin
 if not coalesce(p_subject=any(studylab_preparation.subjects(actor)),false) then raise exception 'Subject unavailable'; end if;
 insert into studylab_preparation.plans(user_id,subject,units,revision) values(actor,p_subject,studylab_preparation.catalog(p_subject),0) on conflict do nothing;
 select * into plan from studylab_preparation.plans where user_id=actor and subject=p_subject for update;
 if p_revision is distinct from plan.revision then raise exception 'Records changed; refresh and retry'; end if;
 if p_action='lesson_add' then
  if jsonb_array_length(plan.units)>=100 or title is null or length(title) not between 1 and 180 or title ~ '[[:cntrl:]]' then raise exception 'Invalid custom lesson'; end if;
  if exists(select 1 from jsonb_array_elements(plan.units) x where lower(x->>'title')=lower(title) or lower(x->>'display_title')=lower(title)) then raise exception 'Duplicate lesson'; end if;
  plan.units:=plan.units||jsonb_build_array(jsonb_build_object('id',jsonb_array_length(plan.units)+1,'title',title,'extra',true,'weight',1,'done',false,'reviewed',null,'subtopics','[]'::jsonb,'questions','[]'::jsonb));
 else
  if p_index is null or p_index<0 or p_index>=jsonb_array_length(plan.units) then raise exception 'Invalid lesson'; end if;
  u:=plan.units->p_index;
  if p_action='lesson_rename' then
   if title is null or length(title) not between 1 and 180 or title ~ '[[:cntrl:]]' then raise exception 'Invalid lesson name'; end if;
   if exists(select 1 from jsonb_array_elements(plan.units) with ordinality t(x,k) where k<>p_index+1 and (lower(x->>'title')=lower(title) or lower(x->>'display_title')=lower(title))) then raise exception 'Duplicate lesson'; end if;
   u:=u||jsonb_build_object('display_title',title);
  elsif p_action in ('item_add','item_toggle','item_remove','item_rename') then
   if p_kind is null or p_kind not in ('subtopics','questions') then raise exception 'Invalid checklist'; end if;
   items:=u->p_kind;
   if p_action='item_add' then
    if title is null or length(title) not between 1 and 180 or title ~ '[[:cntrl:]]' or jsonb_array_length(items)>=100 then raise exception 'Invalid checklist entry'; end if;
    if exists(select 1 from jsonb_array_elements(items) x where lower(x->>'title')=lower(title)) then raise exception 'Duplicate entry'; end if;
    items:=items||jsonb_build_array(jsonb_build_object('title',title,'done',false,'completed',null));
    u:=u||jsonb_build_object('done',false);
   else
    if p_item is null or p_item<0 or p_item>=jsonb_array_length(items) then raise exception 'Invalid entry'; end if;
    if p_action='item_remove' then items:=items-p_item;u:=u||jsonb_build_object('done',false);
    elsif p_action='item_rename' then
     if title is null or length(title) not between 1 and 180 or title ~ '[[:cntrl:]]' then raise exception 'Invalid entry name'; end if;
     if exists(select 1 from jsonb_array_elements(items) with ordinality t(x,k) where k<>p_item+1 and lower(x->>'title')=lower(title)) then raise exception 'Duplicate entry'; end if;
     item:=(items->p_item)||jsonb_build_object('title',title);
     items:=jsonb_set(items,array[p_item::text],item);
    else
     if p_done is null then raise exception 'Invalid completion'; end if;
     item:=items->p_item;
     item:=item||jsonb_build_object('done',p_done,'completed',case when p_done then today else null end);
     items:=jsonb_set(items,array[p_item::text],item);
     if not p_done then u:=u||jsonb_build_object('done',false); end if;
    end if;
   end if;
   u:=jsonb_set(u,array[p_kind],items);
  elsif p_action='lesson_complete' then
   if p_done is null then raise exception 'Invalid completion'; end if;
   if p_done and (jsonb_array_length(u->'subtopics')=0 or jsonb_array_length(u->'questions')=0
    or exists(select 1 from jsonb_array_elements((u->'subtopics')||(u->'questions')) x where not coalesce((x->>'done')::boolean,false))) then raise exception 'Complete both checklists first'; end if;
   u:=u||jsonb_build_object('done',p_done);
  elsif p_action='review' then
   if not (u->>'done')::boolean then raise exception 'Complete the lesson first'; end if;
   u:=u||jsonb_build_object('reviewed',today);
  else raise exception 'Invalid action';
  end if;
  plan.units:=jsonb_set(plan.units,array[p_index::text],u);
 end if;
 update studylab_preparation.plans set units=plan.units,revision=revision+1 where user_id=actor and subject=p_subject;
 return public.studylab_preparation_get();
end;
$$;
revoke all on function public.studylab_preparation_change(text,integer,integer,text,text,integer,text,boolean) from public,anon;
grant execute on function public.studylab_preparation_change(text,integer,integer,text,text,integer,text,boolean) to authenticated;
commit;
