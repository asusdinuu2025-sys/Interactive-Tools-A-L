const assert=require("node:assert/strict");const fs=require("node:fs");const {PGlite}=require("@electric-sql/pglite");
(async()=>{const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema studylab_private;create schema storage;
 create table studylab_private.activity(actor uuid,action text,target text);
 create table storage.objects(bucket_id text);
 create table auth.users(id uuid primary key,is_anonymous boolean default false);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function public.studylab_social_is_admin() returns boolean language sql stable as $$select auth.uid()='22222222-2222-4222-8222-222222222222'::uuid$$;
 create table public.study_room_members(user_id uuid primary key,session_active boolean,session_started_at timestamptz);
 create table public.study_room_credit_segments(user_id uuid,credited_from timestamptz,credited_until timestamptz);
 create table studylab_private.test_plus(user_id uuid primary key,active boolean);
 create function public.studylab_plus_status() returns jsonb language sql stable security definer set search_path='' as $$select jsonb_build_object('active',coalesce((select active from studylab_private.test_plus where user_id=auth.uid()),false))$$;
 insert into auth.users values('11111111-1111-4111-8111-111111111111',false),('22222222-2222-4222-8222-222222222222',false),('33333333-3333-4333-8333-333333333333',true);
 insert into public.study_room_members values('11111111-1111-4111-8111-111111111111',false,null);
 insert into studylab_private.test_plus values('11111111-1111-4111-8111-111111111111',true);
 `);
 for(const table of ["studylab_chat_messages","studylab_chat_reactions","studylab_social_posts","studylab_social_post_images","studylab_social_comments","studylab_social_likes","studylab_social_post_reactions","studylab_social_reports","studylab_social_notifications"])await db.exec("create table public."+table+"(id integer)");
 await db.exec(fs.readFileSync("supabase/migrations/20261130100100_admin_platform_controls.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261201210000_manual_study_time.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261201220000_manual_study_platform_control.sql","utf8"));
 const paid="11111111-1111-4111-8111-111111111111",free="22222222-2222-4222-8222-222222222222",guest="33333333-3333-4333-8333-333333333333";
 const as=async uid=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[uid]);await db.exec("set role authenticated");};
 const yesterday=(await db.query("select ((now() at time zone 'Asia/Colombo')::date-1)::text as d")).rows[0].d;
 const draft={subject:"Physics",activity:"physical",task_name:"Revision",local_day:yesterday,start_time:"01:00",minutes:300};
 const change=async(a,d)=>(await db.query("select public.studylab_manual_study_change($1,$2) as data",[a,JSON.stringify(d)])).rows[0].data;
 const history=async()=>(await db.query("select public.studylab_manual_study_history() as data")).rows[0].data;
 await as(free);await assert.rejects(change("create",draft),/Active Plus required/);await as(guest);await assert.rejects(change("create",draft),/Registered account required/);
 await as(paid);const entry=await change("create",draft);assert.equal(entry.saved,true);
 await assert.rejects(db.query("select public.studylab_admin_set_feature('manual_study',false,'')"),/Admin access required/);
 await as(free);await db.query("select public.studylab_admin_set_feature('manual_study',false,'Maintenance')");
 await as(paid);await assert.rejects(change("create",{...draft,start_time:"10:00",minutes:5}),/temporarily disabled/);await assert.rejects(change("update",{...draft,id:entry.id,minutes:295}),/temporarily disabled/);assert.equal((await history()).days[0].seconds,18000);
 assert.equal((await db.query("select public.studylab_feature_enabled('chat') as enabled")).rows[0].enabled,true);
 assert.equal((await db.query("select public.studylab_feature_enabled('social') as enabled")).rows[0].enabled,true);
 await as(free);await db.query("select public.studylab_admin_set_feature('manual_study',true,'')");await as(paid);await assert.rejects(change("create",{...draft,start_time:"02:00",minutes:5}),/Overlaps/);await assert.rejects(change("create",{...draft,start_time:"10:00",minutes:125}),/Daily manual allowance/);
 await assert.rejects(change("create",{...draft,start_time:"10:00",minutes:6}),/five-minute/);
 await assert.rejects(change("create",{...draft,local_day:"2099-01-01"}),/seven calendar days/);
 const second=await change("create",{...draft,start_time:"10:00",minutes:120});assert.equal((await history()).days[0].seconds,25200);await assert.rejects(db.query("select * from studylab_private.manual_study_sessions"),/permission denied/);
 await as(free);assert.equal((await history()).sessions.length,0);await assert.rejects(change("delete",{id:entry.id}),/not found/);
 await as(paid);await change("update",{...draft,id:entry.id,minutes:240});assert.equal((await history()).days[0].seconds,21600);
 await db.exec("reset role");await db.query("insert into public.study_room_credit_segments values($1,($2::date+time '15:00') at time zone 'Asia/Colombo',($2::date+time '16:00') at time zone 'Asia/Colombo')",[paid,yesterday]);await as(paid);await assert.rejects(change("create",{...draft,start_time:"15:30",minutes:30}),/tracked study/);
 // Adjacent nonoverlapping intervals remain valid; rejected submissions change nothing.
 const adjacent=await change("create",{...draft,start_time:"16:00",minutes:5});assert.equal(adjacent.saved,true);await change("delete",{id:adjacent.id});assert.equal((await history()).sessions.length,2);
 await db.exec("reset role");await db.exec("update studylab_private.test_plus set active=false");await as(paid);assert.equal((await history()).sessions.length,2);await assert.rejects(change("update",{...draft,id:entry.id,minutes:60}),/Active Plus required/);await change("delete",{id:second.id});assert.equal((await history()).sessions.length,1);
 await db.exec("reset role");assert.equal((await db.query("select count(*)::int as n from public.study_room_credit_segments")).rows[0].n,1);
 // Prior entries in the same Monday week may be older than the editable window.
 // Seed that legitimate persisted history and verify the cap is by study date.
 const target=(await db.query("select case when extract(isodow from (now() at time zone 'Asia/Colombo')::date)=7 then ((now() at time zone 'Asia/Colombo')::date-1)::text else (date_trunc('week',(now() at time zone 'Asia/Colombo'))::date-1)::text end as d")).rows[0].d;
 await db.query("insert into studylab_private.test_plus values($1,true)",[free]);
 await db.query(`insert into studylab_private.manual_study_sessions(user_id,local_day,subject,activity,task_name,started_at,ended_at,seconds)
 select $1,($2::date-n),'Physics','physical','Prior class',(($2::date-n)+time '01:00') at time zone 'Asia/Colombo',(($2::date-n)+time '08:00') at time zone 'Asia/Colombo',25200 from generate_series(1,4)n`,[free,target]);
 await as(free);await assert.rejects(change("create",{...draft,local_day:target,start_time:"09:00",minutes:5}),/Weekly manual allowance/);
 await db.exec("reset role");await db.query("update studylab_private.test_plus set active=true where user_id=$1",[paid]);
 await db.query("update public.study_room_members set session_active=true,session_started_at=($2::date+time '16:00') at time zone 'Asia/Colombo' where user_id=$1",[paid,yesterday]);await as(paid);
 await assert.rejects(change("create",{...draft,start_time:"17:00",minutes:5}),/open timer session/);
 console.log("PASS: private manual history, entitlement, daily and weekly limits, overlap, ownership, expiry, editing and deletion; tracked credits unchanged.");
 }finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1});
