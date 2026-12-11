-- Prefer the explicitly selected elective; otherwise infer from confirmed study seconds.
begin;
create or replace function studylab_preparation.subjects(p_user uuid) returns text[]
language plpgsql stable set search_path='' as $$
declare stream text; pref studylab_preparation.preferences%rowtype; options text[]; chosen text; candidates text[];
begin
 select study_stream into stream from public.studylab_profiles where id=p_user and deleted_at is null;
 select * into pref from studylab_preparation.preferences where user_id=p_user;
 if stream='Physical Science' then options:=array['Chemistry','Information & Communication Technology (ICT)'];
 elsif stream='Biological Science' then options:=array['Physics','Agricultural Science'];
 else return coalesce(pref.custom_subjects,array[null,null,null]::text[]); end if;
 if pref.option_subject=any(options) then chosen:=pref.option_subject;
 else
   with totals as (
     select subject,sum(seconds) as studied_seconds
     from public.study_room_personal_daily
     where user_id=p_user and subject=any(options) and seconds>0
     group by subject
   )
   select array_agg(subject order by subject) into candidates from totals
   where studied_seconds=(select max(studied_seconds) from totals);
   if cardinality(candidates)=1 then chosen:=candidates[1]; end if;
 end if;
 return case when stream='Physical Science' then array['Combined Mathematics','Physics',chosen] else array['Biology','Chemistry',chosen] end;
end;
$$;
revoke all on function studylab_preparation.subjects(uuid) from public,anon,authenticated;
commit;
