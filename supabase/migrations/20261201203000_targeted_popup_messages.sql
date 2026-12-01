begin;
-- Targeting is stored outside the published table. Existing rows remain broadcasts.
create table studylab_private.popup_audiences (
 popup_id uuid primary key references public.studylab_popups(id) on delete cascade,
 audience text not null check (audience in ('registered','guests','free','plus','paid','granted','selected')),
 recipient_ids uuid[] not null default '{}'::uuid[],
 check ((audience='selected' and cardinality(recipient_ids) between 1 and 100)
   or (audience<>'selected' and cardinality(recipient_ids)=0))
);
alter table studylab_private.popup_audiences enable row level security;
revoke all on studylab_private.popup_audiences from public,anon,authenticated;
alter table studylab_private.popup_receipts add column viewed_at timestamptz, add column dismissed_at timestamptz;
-- No old title/body in logical replication DELETE or UPDATE records.
alter table public.studylab_popups replica identity default;

create function public.studylab_popup_eligible(p_id uuid)
returns boolean language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid(); target studylab_private.popup_audiences%rowtype;
 guest boolean; enabled boolean; paid boolean:=false; granted boolean:=false;
begin
 select * into target from studylab_private.popup_audiences where popup_id=p_id;
 if not found then return true; end if;
 if uid is null then return false; end if;
 select coalesce(u.is_anonymous,false) into guest from auth.users u where u.id=uid;
 if not found then return false; end if;
 if target.audience='guests' then return guest; end if;
 if guest then return false; end if;
 if target.audience='registered' then return true; end if;
 if target.audience='selected' then return uid=any(target.recipient_ids); end if;
 select coalesce(s.enabled,false) into enabled from public.studylab_plus_settings s where s.singleton;
 if coalesce(enabled,false) then
  select exists(select 1 from public.studylab_plus_grants g where g.user_id=uid and (g.expires_at is null or g.expires_at>now())) into granted;
  select exists(select 1 from public.studylab_plus_billing_orders o
   join public.studylab_plus_billing_subscriptions s on s.order_id=o.id and s.environment=o.environment
   where o.user_id=uid and o.environment='live' and s.state in ('active','cancelled') and s.paid_until>now()
    and exists(select 1 from public.studylab_plus_billing_payments p where p.order_id=o.id and p.environment='live' and p.state='confirmed' and p.currency='LKR' and p.recorded_at<=now())) into paid;
 end if;
 return case target.audience when 'free' then not(paid or granted) when 'plus' then paid or granted
  when 'paid' then paid when 'granted' then granted and not paid else false end;
end; $$;
revoke all on function public.studylab_popup_eligible(uuid) from public,anon,authenticated;
grant execute on function public.studylab_popup_eligible(uuid) to anon,authenticated;
drop policy "Only active StudyLab popups readable" on public.studylab_popups;
create policy "Only active StudyLab popups readable" on public.studylab_popups for select to anon,authenticated
 using (starts_at<=now() and now()<expires_at and public.studylab_popup_eligible(id));

create or replace function public.studylab_popup_claim(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare claimed integer;
begin
 if auth.uid() is null then return false; end if;
 insert into studylab_private.popup_receipts(popup_id,user_id)
 select p.id,auth.uid() from public.studylab_popups p
 where p.id=p_id and p.starts_at<=now() and now()<p.expires_at and public.studylab_popup_eligible(p.id)
 on conflict do nothing;
 get diagnostics claimed=row_count;
 return claimed=1;
end; $$;

-- Filter before LIMIT so old claimed broadcasts cannot starve new targeted messages.
create function public.studylab_popup_inbox() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then return '[]'::jsonb; end if;
 return coalesce((select jsonb_agg(to_jsonb(t)||jsonb_build_object('tracking_version',1) order by t.starts_at desc,t.id)
 from (select p.id,p.title,p.message,p.variant,p.placement,p.display_seconds,p.link,p.link_label,p.starts_at,p.expires_at
 from public.studylab_popups p where p.starts_at<=now() and now()<p.expires_at and public.studylab_popup_eligible(p.id)
 and not exists(select 1 from studylab_private.popup_receipts r where r.popup_id=p.id and r.user_id=auth.uid())
 order by p.starts_at desc,p.id limit 12)t),'[]'::jsonb);
end; $$;
create function public.studylab_popup_event(p_id uuid,p_event text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_event not in ('viewed','dismissed') then raise exception 'Invalid popup event' using errcode='42501'; end if;
 update studylab_private.popup_receipts set viewed_at=coalesce(viewed_at,now()),
 dismissed_at=case when p_event='dismissed' then coalesce(dismissed_at,now()) else dismissed_at end
 where popup_id=p_id and user_id=auth.uid();
end; $$;
revoke all on function public.studylab_popup_inbox(),public.studylab_popup_event(uuid,text) from public,anon,authenticated;
grant execute on function public.studylab_popup_inbox(),public.studylab_popup_event(uuid,text) to authenticated;

-- Only admins can search registered recipients. No email or private account data is returned.
create function public.studylab_admin_popup_recipients(p_query text default '',p_page integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare q text:=lower(btrim(coalesce(p_query,'')));
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required' using errcode='42501'; end if;
 if length(q)>100 or coalesce(p_page,-1) not between 0 and 1000 then raise exception 'Invalid recipient search'; end if;
 return (select jsonb_build_object('rows',coalesce(jsonb_agg(to_jsonb(t) order by t.display_name,t.id),'[]'::jsonb),'has_more',count(*)>20)
 from (select u.id,coalesce(nullif(p.display_name,''),'Registered account') as display_name,coalesce(p.username,'') as username
 from auth.users u join public.studylab_profiles p on p.id=u.id
 where not coalesce(u.is_anonymous,false) and p.deleted_at is null
 and (q='' or strpos(lower(coalesce(p.display_name,'')||' '||coalesce(p.username,'')),q)>0)
 order by 2,u.id offset p_page*20 limit 21)t);
end; $$;

-- Reuse all existing content validations, expiry computation and audit/undo.
-- The audience is immutable once created so edits cannot inadvertently widen it.
create function public.studylab_admin_popup_create_targeted(p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a text:=p_data->>'audience'; ids uuid[]:='{}'; result jsonb; n integer;
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required' using errcode='42501'; end if;
 if a is null or a not in ('registered','guests','free','plus','paid','granted','selected') then raise exception 'Invalid popup audience'; end if;
 if a='selected' then
  if jsonb_typeof(p_data->'recipient_ids') is distinct from 'array' then raise exception 'Select recipients'; end if;
  if jsonb_array_length(p_data->'recipient_ids') not between 1 and 100 then raise exception 'Select 1–100 recipients'; end if;
  select coalesce(array_agg(distinct x::uuid),'{}'::uuid[]) into ids from jsonb_array_elements_text(p_data->'recipient_ids') x;
  select count(*) into n from auth.users u join public.studylab_profiles p on p.id=u.id
  where u.id=any(ids) and not coalesce(u.is_anonymous,false) and p.deleted_at is null;
  if n<>cardinality(ids) or n=0 then raise exception 'One or more recipients are no longer eligible'; end if;
 end if;
 result:=public.studylab_admin_popup_action_v3('create',p_data);
 insert into studylab_private.popup_audiences(popup_id,audience,recipient_ids) values((result->>'id')::uuid,a,ids);
 return result||jsonb_build_object('audience',a,'recipient_count',cardinality(ids));
end; $$;
revoke all on function public.studylab_admin_popup_recipients(text,integer),public.studylab_admin_popup_create_targeted(jsonb) from public,anon,authenticated;
grant execute on function public.studylab_admin_popup_recipients(text,integer),public.studylab_admin_popup_create_targeted(jsonb) to authenticated;

create or replace function public.studylab_admin_popup_list() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.studylab_social_is_admin(),false) then raise exception 'Admin access required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(t) order by t.starts_at desc) from (
 select p.id,p.title,p.message,p.variant,p.placement,p.display_seconds,p.link,p.link_label,p.starts_at,p.created_at,p.expiry_period,p.expires_at,
 coalesce(a.audience,'all') as audience,coalesce(cardinality(a.recipient_ids),0) as recipient_count,
 (select count(*) from studylab_private.popup_receipts s where s.popup_id=p.id) as delivered,
 (select count(*) from studylab_private.popup_receipts s where s.popup_id=p.id and s.viewed_at is not null) as viewed,
 (select count(*) from studylab_private.popup_receipts s where s.popup_id=p.id and s.dismissed_at is not null) as dismissed
 from public.studylab_popups p left join studylab_private.popup_audiences a on a.popup_id=p.id
 order by p.starts_at desc limit 100)t),'[]'::jsonb);
end; $$;
notify pgrst,'reload schema';
commit;
