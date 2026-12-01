const {PGlite}=require("@electric-sql/pglite");
const assert=require("node:assert/strict");
const fs=require("node:fs");
(async()=>{
  const db=new PGlite();
  await db.exec(`create schema auth; create schema studylab_private;
    create schema storage;
    create table storage.buckets(id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
    create function auth.jwt() returns jsonb language sql as $$select '{"is_anonymous":false}'::jsonb$$;
    create table public.studylab_plus_appearance(frame text constraint studylab_plus_appearance_frame_check check(frame='default'));
    create function public.studylab_admin_allow_advertiser(uuid) returns void language sql as $$select$$;
    create role anon; create role authenticated; create role service_role;
    create table auth.users(id uuid primary key,is_anonymous boolean);
    create function auth.uid() returns uuid language sql as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$;
    create table public.studylab_profiles(id uuid primary key,deleted_at timestamptz);
    create table public.studylab_plus_settings(singleton boolean,enabled boolean);
    create table public.studylab_plus_grants(user_id uuid,expires_at timestamptz);
    create table public.studylab_plus_billing_orders(id uuid primary key,user_id uuid,environment text,plan_months int,amount_minor int);
    create table public.studylab_plus_billing_subscriptions(order_id uuid,environment text,provider_subscription_id text,state text,paid_until timestamptz);
    create table public.studylab_plus_billing_payments(environment text,provider_payment_id text,order_id uuid,amount_minor int,currency text,state text);
    create table studylab_private.approved_advertisers(user_id uuid);
    create table studylab_private.sponsored_campaigns(id bigint generated always as identity primary key,placement text,title text,body text,
      link text,label text,seconds int,advertiser_id uuid,review_state text default 'published',expires_at timestamptz default now()+interval '168 hours',renewal_requested_at timestamptz,paused boolean default false,published_at timestamptz default now());
    create function public.studylab_advertiser_submit_popup(text,text,text,text,text,integer) returns void language sql as $$select$$;
    insert into auth.users values(auth.uid(),false);
    insert into public.studylab_profiles values(auth.uid(),null);
    insert into public.studylab_plus_settings values(true,true);
    insert into storage.objects values('studylab-ad-images',auth.uid()::text || '/test.jpg');`);
  await db.exec(fs.readFileSync("supabase/migrations/20261130100700_payhere_orders.sql","utf8"));
  await db.exec(fs.readFileSync("supabase/migrations/20261201113000_self_service_ads_and_avatar_ring.sql","utf8"));
  await db.exec(`
    alter table studylab_private.sponsored_campaigns
      add constraint sponsored_campaigns_review_state_check check(review_state in ('published','removed')),
      add constraint sponsored_campaigns_title_check check(char_length(btrim(title)) between 1 and 100),
      add constraint sponsored_campaigns_body_check check(char_length(btrim(body)) between 1 and 250),
      add constraint sponsored_campaigns_label_check check(char_length(btrim(label)) between 1 and 24),
      add constraint sponsored_campaigns_link_check check(link ~ '^https://[A-Za-z0-9]');
    create table studylab_private.activity(actor uuid,action text,target text);
    create function public.studylab_social_is_admin() returns boolean language sql as $$select true$$;
  `);
  await db.exec(fs.readFileSync("supabase/migrations/20261201180000_advertiser_studio_creatives.sql","utf8"));
  const order=async(product,details,environment="live")=>(await db.query(
    "select public.studylab_create_checkout(auth.uid(),$1,$2,$3) o",[environment,product,JSON.stringify(details)])).rows[0].o;
  const capture=(o,receipt,mode="live")=>db.query("select public.studylab_capture_checkout($1,$2,$3,$4)",[o.id,mode,receipt,o.amount_minor]);
  const ads=async()=>(await db.query("select studylab_advertiser_campaigns() a")).rows[0].a;
  const creative={placement:"banner",expected_amount_minor:49900,title:"Revision",body:"",link:"",label:"",seconds:15,accent:"violet",image_path:"00000000-0000-0000-0000-000000000001/test.jpg",background_path:"00000000-0000-0000-0000-000000000001/test.jpg",darkness:70,blur:3,bg_color:"#162c4e",text_color:"#ffffff",button_color:"#2563eb",image_ratio:"square",image_position:"left",corner_shape:"rounded"};
  await assert.rejects(order("ad",creative),/Verified adult advertiser required/);
  await db.exec("insert into studylab_private.approved_advertisers values(auth.uid())");
  await assert.rejects(order("ad",{...creative,expected_amount_minor:100}),/price changed/);
  await assert.rejects(order("ad",{...creative,background_path:"00000000-0000-0000-0000-000000000002/test.jpg"}),/Invalid background image/);
  await assert.rejects(order("ad",{...creative,darkness:101}),/Invalid creative style/);
  const o=await order("ad",creative);assert.equal(o.amount_minor,49900);
  await capture(o,"ad-paid-1");await capture(o,"ad-paid-1");
  let campaign=(await ads())[0];assert.equal(campaign.review_state,"pending");assert.equal(campaign.design.darkness,"70");
  assert.equal((await db.query("select public.studylab_sponsored_campaigns(false) s")).rows[0].s.length,0);
  await db.query("select public.studylab_admin_review_campaign($1,'approve')",[campaign.id]);
  campaign=(await ads())[0];assert.equal(campaign.review_state,"published");
  const expiry=Date.parse(campaign.expires_at);assert.ok(expiry>Date.now()+167*3600000);
  await db.query("select public.studylab_record_ad_event($1,'impression')",[campaign.id]);
  await db.query("select public.studylab_record_ad_event($1,'impression')",[campaign.id]);
  await db.query("select public.studylab_record_ad_event($1,'click')",[campaign.id]);
  campaign=(await ads())[0];assert.equal(Number(campaign.impressions),1);assert.equal(Number(campaign.clicks),1);
  assert.equal(campaign.daily_stats.length,1);
  await db.query("select public.studylab_advertiser_edit_creative($1,$2)",[campaign.id,JSON.stringify({...creative,title:"Updated creative",darkness:55})]);
  assert.equal((await ads())[0].review_state,"pending");
  await db.query("select public.studylab_admin_review_campaign($1,'approve')",[campaign.id]);
  campaign=(await ads())[0];assert.equal(Date.parse(campaign.expires_at),expiry);assert.equal(campaign.title,"Updated creative");
  await db.query("select public.studylab_advertiser_manage($1,'pause')",[campaign.id]);
  assert.equal((await db.query("select public.studylab_sponsored_campaigns(false) s")).rows[0].s.length,0);
  await db.query("select public.studylab_advertiser_manage($1,'resume')",[campaign.id]);
  const settings=(await db.query("select public.studylab_ad_settings() s")).rows[0].s;
  await db.query("select public.studylab_admin_ad_settings($1)",[JSON.stringify({...settings,banner_enabled:false})]);
  await assert.rejects(order("ad",creative),/format unavailable/);
  assert.equal((await db.query("select public.studylab_sponsored_campaigns(false) s")).rows[0].s.length,0);
  await db.query("select public.studylab_admin_ad_settings($1)",[JSON.stringify({...settings,banner_minor:59900})]);
  await assert.rejects(order("ad",creative),/price changed/);
  const sandbox=await order("ad",{...creative,expected_amount_minor:59900},"sandbox");await capture(sandbox,"test-ad","sandbox");
  assert.equal((await ads()).length,1);
  await db.exec("set role authenticated");
  await assert.rejects(capture(o,"ad-paid-1"),/permission denied/);
  await db.close();
  console.log("PASS: ad eligibility, price authority, review, creative revision, expiry, aggregate deduplication and delivery controls.");
})().catch(e=>{console.error(e);process.exitCode=1});
