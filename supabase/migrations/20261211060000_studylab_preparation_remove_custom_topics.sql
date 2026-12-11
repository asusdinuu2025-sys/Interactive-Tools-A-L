-- Remove only user-created supplemental lessons; preserve all base lesson records.
begin;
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
  plan.units:=plan.units||jsonb_build_array(jsonb_build_object('id',coalesce((select max((x->>'id')::integer) from jsonb_array_elements(plan.units) x),0)+1,'title',title,'extra',true,'weight',1,'done',false,'reviewed',null,'subtopics','[]'::jsonb,'questions','[]'::jsonb));
 else
  if p_index is null or p_index<0 or p_index>=jsonb_array_length(plan.units) then raise exception 'Invalid lesson'; end if;
  u:=plan.units->p_index;
  if p_action='lesson_remove' then
   if not coalesce((u->>'extra')::boolean,false) or p_index<jsonb_array_length(studylab_preparation.catalog(p_subject)) then raise exception 'Only custom topics can be removed'; end if;
   update studylab_preparation.plans set units=plan.units-p_index,revision=revision+1 where user_id=actor and subject=p_subject;
   return public.studylab_preparation_get();
  elsif p_action='lesson_rename' then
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
   if p_done and exists(select 1 from jsonb_array_elements((u->'subtopics')||(u->'questions')) x where not coalesce((x->>'done')::boolean,false)) then raise exception 'Complete any unfinished checklist entries first'; end if;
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
