const {PGlite}=require("@electric-sql/pglite");
const assert=require("node:assert/strict");
const fs=require("node:fs");
(async()=>{
  const db=new PGlite();
  const apply=file=>db.exec(fs.readFileSync("supabase/"+file,"utf8"));
  const admin="00000000-0000-0000-0000-000000000010";
  const buyer="00000000-0000-0000-0000-000000000001";
  const guest="00000000-0000-0000-0000-000000000011";
  const setUser=id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  const terms="/advertising-terms.html";
  await db.exec(`create schema auth; create schema studylab_private;
    create schema storage;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
    create function auth.jwt() returns jsonb language sql as $$select '{"is_anonymous":false}'::jsonb$$;
    create role anon; create role authenticated; create role service_role;
    create table auth.users(id uuid primary key,is_anonymous boolean,created_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    grant usage on schema auth to authenticated,service_role;
    create function public.studylab_social_is_admin() returns boolean language sql stable as $$select auth.uid()='${admin}'$$;
    create table public.studylab_profiles(id uuid primary key,deleted_at timestamptz);
    create table studylab_private.activity(actor uuid,action text,target text);
    create table public.studylab_social_posts(created_at timestamptz,author_id uuid,status text);
    create table public.studylab_social_comments(created_at timestamptz,author_id uuid,status text);
    create table public.studylab_social_likes(created_at timestamptz,user_id uuid);
    create table public.studylab_social_post_reactions(created_at timestamptz,user_id uuid);
    insert into auth.users values
      ('${admin}',false,'2024-01-01 18:29Z'),
      ('${buyer}',false,'2024-01-01 18:30Z'),
      ('${guest}',true,'2024-01-01 18:30Z');
    insert into public.studylab_profiles select id,null from auth.users;
    insert into public.studylab_social_posts values('2024-01-01 18:30Z','${buyer}','approved');
  `);
  // Reproduce the installed ad prerequisites with their original SQL before
  // applying the two pending files. Auth, storage and social data are local fixtures.
  await apply("plus-preview/plus_foundation.sql");
  for(const file of [
    "20261130100200_admin_revenue_periods.sql",
    "20261130100400_admin_sponsored_campaigns.sql",
    "20261130100500_sponsored_advertiser_review.sql",
    "20261130100600_sponsored_campaign_renewals.sql",
    "20261130100700_payhere_orders.sql",
    "20261130100000_admin_registration_growth.sql",
    "20261201113000_self_service_ads_and_avatar_ring.sql"
  ])await apply("migrations/"+file);
  await db.exec(`
    insert into storage.objects values('studylab-ad-images','${buyer}/test.jpg');
    update public.studylab_plus_settings set enabled=true;
    insert into studylab_private.sponsored_campaigns(placement,title,body,link,label,seconds)
      values('banner','Existing ad','Existing body','https://example.edu/','View',15);
    insert into studylab_private.checkout_orders(buyer,environment,product,amount_minor,months,payment_id,paid_at)
      values('${buyer}','sandbox','plus',19900,1,'prior-sandbox-receipt',now());
  `);
  const rows=async sql=>(await db.query(sql)).rows;
  const beforeAds=await rows("select to_jsonb(c) ad from studylab_private.sponsored_campaigns c order by id");
  const beforeOrders=await rows("select to_jsonb(o) receipt from studylab_private.checkout_orders o");
  await apply("migrations/20261201180000_advertiser_studio_creatives.sql");
  await apply("migrations/20261201183000_ad_publication_and_reporting.sql");
  await apply("migrations/20261201193000_ad_placement_publication_controls.sql");
  assert.deepEqual(await rows("select to_jsonb(c)-'design' ad from studylab_private.sponsored_campaigns c order by id"),beforeAds);
  assert.deepEqual(await rows("select to_jsonb(o)-'reservation_placement'-'reservation_until' receipt from studylab_private.checkout_orders o"),beforeOrders);
  const rpc=async(name,args="")=>(await rows(`select public.${name}(${args}) data`))[0].data;
  const settings=()=>rpc("studylab_ad_settings");
  const updateSettings=patch=>db.query("select public.studylab_admin_ad_settings($1)",[JSON.stringify(patch)]);
  const publicAds=()=>rpc("studylab_sponsored_campaigns","false");
  await db.exec("set role anon");
  assert.equal((await settings()).terms_url,null);
  assert.equal((await publicAds())[0].title,"Existing ad");
  await assert.rejects(rpc("studylab_popup_availability"),/permission denied/);
  await assert.rejects(updateSettings({publication_enabled:false}),/permission denied/);
  await db.exec("reset role; set role authenticated");
  await setUser(guest);
  assert.equal(await rpc("studylab_advertiser_eligible"),false);
  await assert.rejects(rpc("studylab_advertiser_campaigns"),/Registered account required/);
  await setUser(buyer);
  for(const name of ["studylab_admin_revenue_periods","studylab_admin_ad_stats"]){
    await assert.rejects(rpc(name),/Admin access required/);
  }
  await assert.rejects(rpc("studylab_admin_registration_growth","'365'"),/Admin access required/);
  await assert.rejects(updateSettings({publication_enabled:false}),/Admin access required/);
  await assert.rejects(rows("select * from studylab_private.ad_settings"),/permission denied/);
  const approveAdvertiser=()=>db.query("select public.studylab_admin_allow_advertiser($1)",[buyer]);
  await assert.rejects(approveAdvertiser(),/Admin access required/);
  await setUser(admin);
  await assert.rejects(updateSettings({terms_url:"https://example.edu/terms.html"}),/check constraint/);
  await approveAdvertiser();
  const growth=await rpc("studylab_admin_registration_growth","'custom','2024-01-02','2024-01-02'");
  assert.equal(growth.total,2);assert.equal(growth.added,1);assert.equal(growth.previous,1);
  assert.deepEqual(growth.social.heatmap,[{day:2,hour:0,count:1}]);
  const year=await rpc("studylab_admin_registration_growth","'365'");
  assert.equal(Math.round((Date.parse(year.periods.at(-1).end)-Date.parse(year.periods[0].start))/86400000),364);
  await db.exec("reset role; set role service_role");
  await setUser(buyer);
  const order=async(product,details,environment="live")=>(await db.query(
    "select public.studylab_create_checkout(auth.uid(),$1,$2,$3) o",[environment,product,JSON.stringify(details)])).rows[0].o;
  const capture=(o,receipt,mode="live")=>db.query("select public.studylab_capture_checkout($1,$2,$3,$4)",[o.id,mode,receipt,o.amount_minor]);
  const ads=async()=>(await db.query("select studylab_advertiser_campaigns() a")).rows[0].a;
  const creative={placement:"banner",accepted_terms_url:terms,expected_amount_minor:49900,title:"Revision",body:"",link:"",label:"",seconds:15,accent:"violet",image_path:buyer+"/test.jpg",background_path:buyer+"/test.jpg",darkness:70,blur:3,bg_color:"#162c4e",text_color:"#ffffff",button_color:"#2563eb",image_ratio:"square",image_position:"left",corner_shape:"rounded"};
  await setUser(guest);
  await assert.rejects(order("ad",creative),/Registered account required/);
  await setUser(buyer);
  await assert.rejects(order("ad",creative),/Current advertising terms/);
  await db.exec("reset role; set role authenticated");
  await setUser(admin);
  await updateSettings({terms_url:terms});
  await db.exec("reset role; set role service_role");
  await setUser(buyer);
  await assert.rejects(order("ad",{...creative,accepted_terms_url:"/previous-terms.html"}),/Current advertising terms/);
  await setUser(admin);
  await assert.rejects(order("ad",creative),/Verified adult advertiser required/);
  await setUser(buyer);
  await assert.rejects(order("ad",{...creative,expected_amount_minor:100}),/price changed/);
  await assert.rejects(order("ad",{...creative,background_path:"00000000-0000-0000-0000-000000000002/test.jpg"}),/Invalid background image/);
  await assert.rejects(order("ad",{...creative,darkness:101}),/Invalid creative style/);
  const o=await order("ad",creative);assert.equal(o.amount_minor,49900);
  await capture(o,"ad-paid-1");await capture(o,"ad-paid-1");
  await db.exec("reset role");
  const approveCampaign=async id=>{
    await setUser(admin);
    try{
      await db.query("select public.studylab_admin_review_campaign($1,'approve')",[id]);
    }finally{
      await setUser(buyer);
    }
  };
  const delivered=async()=>(await publicAds()).some(ad=>ad.title!=="Existing ad");
  let campaign=(await ads())[0];assert.equal(campaign.review_state,"pending");assert.equal(campaign.design.darkness,"70");
  assert.equal(await delivered(),false);
  await approveCampaign(campaign.id);
  campaign=(await ads())[0];assert.equal(campaign.review_state,"published");
  const expiry=Date.parse(campaign.expires_at);assert.ok(expiry>Date.now()+167*3600000);
  await db.query("select public.studylab_record_ad_event($1,'impression')",[campaign.id]);
  await db.query("select public.studylab_record_ad_event($1,'impression')",[campaign.id]);
  await db.query("select public.studylab_record_ad_event($1,'click')",[campaign.id]);
  campaign=(await ads())[0];assert.equal(Number(campaign.impressions),1);assert.equal(Number(campaign.clicks),1);
  assert.equal(campaign.daily_stats.length,1);
  await db.query("select public.studylab_advertiser_edit_creative($1,$2)",[campaign.id,JSON.stringify({...creative,title:"Updated creative",darkness:55})]);
  assert.equal((await ads())[0].review_state,"pending");
  await approveCampaign(campaign.id);
  campaign=(await ads())[0];assert.equal(Date.parse(campaign.expires_at),expiry);assert.equal(campaign.title,"Updated creative");
  await db.query("select public.studylab_advertiser_manage($1,'pause')",[campaign.id]);
  assert.equal(await delivered(),false);
  await db.query("select public.studylab_advertiser_manage($1,'resume')",[campaign.id]);
  const renew={campaign:campaign.id,expected_amount_minor:49900};
  await setUser(admin);
  await updateSettings({publication_enabled:false});
  assert.equal((await settings()).publication_enabled,false);
  assert.equal((await settings()).terms_url,terms);
  await setUser(buyer);
  assert.equal(await delivered(),true);
  await assert.rejects(order("ad",creative),/publication temporarily disabled/);
  await assert.rejects(order("renew",renew),/publication temporarily disabled/);
  await assert.rejects(db.query("select public.studylab_advertiser_request_renewal($1)",[campaign.id]),/publication temporarily disabled/);
  const plus=await order("plus",{months:1});
  await capture(plus,"plus-paid");
  await setUser(admin);
  await updateSettings({publication_enabled:true,banner_enabled:false});
  await setUser(buyer);
  await assert.rejects(order("ad",creative),/format unavailable/);
  assert.deepEqual(await publicAds(),[]);
  await setUser(admin);
  await updateSettings({banner_enabled:true,banner_minor:59900});
  await setUser(buyer);
  await assert.rejects(order("ad",creative),/price changed/);
  await db.query("select public.studylab_advertiser_request_renewal($1)",[campaign.id]);
  const renewal=await order("renew",{...renew,expected_amount_minor:59900});
  await capture(renewal,"banner-renewal");
  const renewed=(await ads())[0];
  assert.equal(Date.parse(renewed.expires_at),expiry+168*3600000);
  assert.equal(renewed.renewal_requested_at,null);
  const sandbox=await order("ad",{...creative,expected_amount_minor:59900},"sandbox");await capture(sandbox,"test-ad","sandbox");
  assert.equal((await ads()).length,1);
  // Each popup position has separate inventory. An unpaid order temporarily holds it.
  const left={placement:"left",accepted_terms_url:terms,expected_amount_minor:99900,title:"Left ad",body:"",link:"",label:"",seconds:15};
  const right={...left,placement:"right",title:"Right ad"};
  await setUser(admin);
  await updateSettings({left_publication_enabled:false,banner_publication_enabled:false});
  await setUser(buyer);
  await assert.rejects(order("ad",left),/publication disabled/);
  await assert.rejects(order("renew",{...renew,expected_amount_minor:59900}),/publication disabled/);
  assert.equal((await rpc("studylab_popup_availability")).left.state,"disabled");
  assert.equal((await rpc("studylab_popup_availability")).right.state,"available");
  assert.equal(await delivered(),true);
  await setUser(admin);
  await updateSettings({left_publication_enabled:true,banner_publication_enabled:true,popup_publication_enabled:false});
  await setUser(buyer);
  await assert.rejects(order("ad",right),/publication disabled/);
  await assert.rejects(order("ad",{...left,placement:"center",expected_amount_minor:149900}),/publication disabled/);
  await setUser(admin);await updateSettings({popup_publication_enabled:true});await setUser(buyer);
  const first=await order("ad",left);
  const availability=async()=>(await db.query("select public.studylab_popup_availability() as slots")).rows[0].slots;
  assert.equal((await availability()).left.state,"checkout");
  assert.equal((await availability()).right.state,"available");
  const secondBuyer="00000000-0000-0000-0000-000000000002";
  await db.query("insert into auth.users(id,is_anonymous) values($1,false)",[secondBuyer]);
  await db.query("insert into studylab_private.approved_advertisers values($1)",[secondBuyer]);
  const secondOrder=async details=>(await db.query("select public.studylab_create_checkout($1,'live','ad',$2) as o",[secondBuyer,JSON.stringify(details)])).rows[0].o;
  await assert.rejects(secondOrder(left),/currently in use/);
  const independent=await secondOrder(right);
  assert.equal((await availability()).right.state,"checkout");
  await capture(first,"slot-left-1");
  assert.equal((await availability()).left.state,"review");
  const leftCampaign=(await ads()).find(c=>c.placement==="left");
  await approveCampaign(leftCampaign.id);
  assert.equal((await availability()).left.state,"booked");
  assert.ok(Date.parse((await availability()).left.available_at)>Date.now()+167*3600000);
  await db.query("select public.studylab_advertiser_manage($1,'pause')",[leftCampaign.id]);
  await assert.rejects(secondOrder(left),/currently in use/);
  // Late payment after its checkout hold has expired must never replace the later booking.
  await db.query("update studylab_private.checkout_orders set reservation_until=now()-interval '1 minute' where id=$1",[independent.id]);
  const replacement=await order("ad",right);await capture(replacement,"slot-right-replacement");
  await capture(independent,"slot-right-late");
  const conflicts=await db.query("select id,review_state from studylab_private.sponsored_campaigns where placement='right' order by id");
  assert.equal(conflicts.rows[0].review_state,"pending");
  assert.equal(conflicts.rows[1].review_state,"slot_conflict");
  await assert.rejects(approveCampaign(conflicts.rows[1].id),/currently in use/);
  await approveCampaign(conflicts.rows[0].id);
  assert.equal((await availability()).right.state,"booked");
  await db.query("update studylab_private.sponsored_campaigns set expires_at=now()-interval '1 second' where id=$1",[conflicts.rows[0].id]);
  assert.equal((await availability()).right.state,"waiting");
  await approveCampaign(conflicts.rows[1].id);
  assert.equal((await availability()).right.state,"booked");
  assert.deepEqual(await rpc("studylab_sponsored_campaigns","true"),[],"Plus account is exempt from pop-ups");
  await setUser(secondBuyer);
  assert.equal((await availability()).right.own_campaign_id,conflicts.rows[1].id);
  assert.equal((await availability()).left.own_campaign_id,null);
  assert.deepEqual((await ads()).map(ad=>ad.id),[conflicts.rows[1].id]);
  await assert.rejects(db.query("select public.studylab_advertiser_manage($1,'remove')",[leftCampaign.id]),/Campaign unavailable/);
  await setUser(admin);
  await db.exec("set role authenticated");
  const revenue=await rpc("studylab_admin_revenue_periods");
  assert.equal(revenue.ads_minor,"409500");
  assert.equal(revenue.plus_minor,"19900");
  assert.equal(revenue.lifetime,"429400");
  assert.equal(revenue.today,revenue.lifetime);
  assert.equal(revenue.confirmed_count,6);
  assert.equal(revenue.monthly.length,12);
  assert.equal(revenue.monthly.at(-1).total,revenue.lifetime);
  const stats=await rpc("studylab_admin_ad_stats");
  assert.deepEqual(stats.revenue_by_package,{banner:109800,corner:299700});
  await setUser(buyer);
  await assert.rejects(order("ad",creative),/permission denied/);
  await assert.rejects(rpc("studylab_advertiser_submit_popup","'left','test','test','https://example.edu/','View',15"),/permission denied/);
  await assert.rejects(capture(o,"ad-paid-1"),/permission denied/);
  // Exercise the Plus dashboard's real SQL with a grant/paid overlap and an expired grant.
  await db.exec("reset role");
  await db.exec(`create table if not exists public.study_room_credit_segments(user_id uuid,local_day date,seconds integer,pending boolean);
    create table if not exists studylab_private.admins(user_id uuid);
    create table if not exists public.studylab_verifications(user_id uuid);
    insert into public.studylab_plus_grants(user_id,expires_at) values
      ('${buyer}',null),('${secondBuyer}',now()+interval '1 day'),('${admin}',now()-interval '1 day');`);
  await apply("migrations/20261201190000_admin_plus_membership_breakdown.sql");
  await db.exec("set role authenticated");
  await setUser(buyer);
  await assert.rejects(rpc("studylab_admin_study_metrics"),/Admin access required/);
  await setUser(admin);
  const metrics=await rpc("studylab_admin_study_metrics");
  assert.equal(metrics.active_plus,2);assert.equal(metrics.active_plus_paid,1);assert.equal(metrics.active_plus_granted,1);
  assert.equal(metrics.year_paid,19900);
  await db.exec("reset role");
  await db.exec("update public.studylab_plus_settings set enabled=false");
  const disabledMetrics=await rpc("studylab_admin_study_metrics");
  assert.equal(disabledMetrics.active_plus,0);assert.equal(disabledMetrics.active_plus_paid,0);assert.equal(disabledMetrics.active_plus_granted,0);
  await db.close();
  console.log("PASS: dependency replay and row preservation, role permissions, publication and terms, exclusive bookings, renewals, late receipts, revenue and registration growth.");
})().catch(e=>{console.error(e);process.exitCode=1});
