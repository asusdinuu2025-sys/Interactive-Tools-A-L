begin;

alter table public.studylab_plus_appearance
  drop constraint studylab_plus_appearance_frame_check,
  add constraint studylab_plus_appearance_frame_check check (
    frame in ('default','violet','cyan','gold','rose','mint','silver','rainbow','violet-cyan','gold-rose','mint-silver','cyan-rose','blue-gold')
    or frame ~ '^#[0-9a-fA-F]{6}$'
  );

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('studylab-ad-images','studylab-ad-images',true,2097152,array['image/png','image/jpeg','image/webp']);

create policy "Advertisers upload images to their own folder"
on storage.objects for insert to authenticated with check (
  bucket_id='studylab-ad-images'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and name ~ '^[a-f0-9-]+/[a-z0-9-]+[.](png|jpg|webp)$'
  and coalesce((select auth.jwt())->>'is_anonymous','false')='false'
);

alter table studylab_private.sponsored_campaigns
  add column image_path text,
  add column accent text not null default 'blue' check (accent in ('blue','violet','green','orange'));

create or replace function public.studylab_create_checkout(p_buyer uuid,p_environment text,p_product text,p_details jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item studylab_private.checkout_orders%rowtype;
  placement text;
begin
  if not exists(select 1 from auth.users where id=p_buyer and not coalesce(is_anonymous,false)) then
    raise exception 'Registered account required';
  end if;
  item.environment:=p_environment;
  item.product:=p_product;
  item.buyer:=p_buyer;
  if p_product='plus' then
    if not exists(select 1 from public.studylab_plus_settings where enabled) then raise exception 'Plus unavailable'; end if;
    item.months:=(p_details->>'months')::int;
    item.amount_minor:=case item.months when 1 then 19900 when 3 then 49900 when 12 then 179900 end;
  else
    if p_product='renew' then
      select id,c.placement into strict item.campaign_id,placement from studylab_private.sponsored_campaigns c
      where id=(p_details->>'campaign')::bigint and advertiser_id=p_buyer and review_state='published';
    elsif p_product='ad' then
      if coalesce(p_details->>'image_path','') <> '' and (
        p_details->>'image_path' !~ ('^' || p_buyer::text || '/[a-z0-9-]+[.](png|jpg|webp)$')
        or not exists (select 1 from storage.objects where bucket_id='studylab-ad-images' and name=p_details->>'image_path')
      ) then raise exception 'Invalid campaign image'; end if;
      if coalesce(p_details->>'accent','blue') not in ('blue','violet','green','orange') then
        raise exception 'Invalid campaign accent';
      end if;
      item.creative:=p_details;
      placement:=p_details->>'placement';
      if not coalesce(char_length(btrim(p_details->>'title')) between 1 and 100 and
         char_length(btrim(p_details->>'body')) between 1 and 250 and
         char_length(btrim(p_details->>'label')) between 1 and 24 and
         char_length(p_details->>'link') <= 1500 and p_details->>'link' ~ '^https://[A-Za-z0-9]' and
         (p_details->>'seconds')::int between 5 and 30,false) then raise exception 'Invalid campaign'; end if;
    end if;
    item.amount_minor:=case placement when 'banner' then 49900 when 'left' then 99900 when 'right' then 99900 when 'center' then 149900 end;
  end if;
  insert into studylab_private.checkout_orders(buyer,environment,product,amount_minor,months,creative,campaign_id)
  values(item.buyer,item.environment,item.product,item.amount_minor,item.months,item.creative,item.campaign_id)
  returning * into item;
  return jsonb_build_object('id',item.id,'amount_minor',item.amount_minor,'product',item.product);
end; $$;

create or replace function public.studylab_capture_checkout(p_order uuid,p_environment text,p_payment text,p_amount integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  o studylab_private.checkout_orders%rowtype;
  ends timestamptz;
begin
  select * into strict o from studylab_private.checkout_orders where id=p_order and environment=p_environment for update;
  if p_amount is distinct from o.amount_minor or coalesce(length(p_payment),0) not between 1 and 128 then
    raise exception 'Payment mismatch';
  end if;
  if o.payment_id=p_payment then return; end if;
  if o.paid_at is not null then raise exception 'Order already paid'; end if;
  update studylab_private.checkout_orders set payment_id=p_payment,paid_at=now() where id=o.id;
  if o.environment='sandbox' then return; end if;
  perform 1 from auth.users where id=o.buyer for update;
  if o.product='plus' then
    select greatest(now(),max(s.paid_until)) + make_interval(months=>o.months) into ends
    from public.studylab_plus_billing_subscriptions s join public.studylab_plus_billing_orders b
    on b.id=s.order_id and b.environment=s.environment
    where b.user_id=o.buyer and b.environment='live' and s.state in ('active','cancelled');
    insert into public.studylab_plus_billing_orders(id,user_id,environment,plan_months,amount_minor)
    values(o.id,o.buyer,'live',o.months,o.amount_minor);
    insert into public.studylab_plus_billing_payments(environment,provider_payment_id,order_id,amount_minor,currency,state)
    values('live',p_payment,o.id,o.amount_minor,'LKR','confirmed');
    insert into public.studylab_plus_billing_subscriptions(order_id,environment,provider_subscription_id,state,paid_until)
    values(o.id,'live','one-time-'||o.id,'active',ends);
  elsif o.product='ad' then
    insert into studylab_private.sponsored_campaigns(placement,title,body,link,label,seconds,advertiser_id,image_path,accent)
    values(o.creative->>'placement',o.creative->>'title',o.creative->>'body',o.creative->>'link',
      o.creative->>'label',(o.creative->>'seconds')::int,o.buyer,nullif(o.creative->>'image_path',''),coalesce(o.creative->>'accent','blue')) returning id into o.campaign_id;
    update studylab_private.checkout_orders set campaign_id=o.campaign_id where id=o.id;
  else
    update studylab_private.sponsored_campaigns set expires_at=greatest(now(),expires_at)+interval '168 hours',
      renewal_requested_at=null where id=o.campaign_id and advertiser_id=o.buyer and review_state='published';
    if not found then raise exception 'Campaign removed during checkout'; end if;
  end if;
end; $$;

create or replace function public.studylab_advertiser_campaigns()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id=auth.uid() and not coalesce(is_anonymous,false)) then
    raise exception 'Registered account required' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(c) order by c.id desc)
    from (select id, title, placement, review_state, paused, expires_at, renewal_requested_at, image_path, accent
          from studylab_private.sponsored_campaigns
          where advertiser_id = auth.uid() order by id desc limit 25) c), '[]'::jsonb);
end;
$$;

create or replace function public.studylab_sponsored_campaigns(p_popup boolean)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  membership jsonb;
  paid_entitlement boolean;
begin
  if p_popup is null then return '[]'::jsonb; end if;
  if p_popup then
    if auth.uid() is null or to_regprocedure('public.studylab_plus_status()') is null then
      return '[]'::jsonb;
    end if;
    begin
      execute 'select public.studylab_plus_status()' into membership;
      if membership->'active' is distinct from 'false'::jsonb then return '[]'::jsonb; end if;
      if to_regclass('public.studylab_plus_billing_subscriptions') is not null then
        execute $paid$
          select exists (
            select 1 from public.studylab_plus_billing_subscriptions s
            join public.studylab_plus_billing_orders o on o.id = s.order_id and o.environment = s.environment
            where o.user_id = auth.uid() and s.environment = 'live'
              and s.state in ('active', 'cancelled') and s.paid_until > now()
          )
        $paid$ into paid_entitlement;
        if paid_entitlement then return '[]'::jsonb; end if;
      end if;
    exception when insufficient_privilege then
      return '[]'::jsonb;
    end;
  end if;
  return coalesce((select jsonb_agg(to_jsonb(c) order by c.published_at desc, c.id desc)
    from (select id, placement, title, body, link, label, seconds, published_at, expires_at, image_path, accent
      from studylab_private.sponsored_campaigns
      where review_state = 'published' and not paused and expires_at > now() and (placement <> 'banner') = p_popup
      order by published_at desc, id desc limit case when p_popup then 1 else 20 end) c), '[]'::jsonb);
end;
$$;

revoke execute on function public.studylab_admin_allow_advertiser(uuid) from authenticated;
notify pgrst, 'reload schema';

commit;
