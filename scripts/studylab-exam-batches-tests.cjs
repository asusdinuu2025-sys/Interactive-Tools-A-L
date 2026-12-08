const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {PGlite}=require("@electric-sql/pglite");
const {JSDOM}=require("jsdom");
(async()=>{
 const dom=new JSDOM("",{runScripts:"outside-only"});
 dom.window.eval(readFileSync("assets/js/studylab-batches.js","utf8"));
 const B=dom.window.StudyLabBatches;
 const years=d=>Array.from(B.defaults(d).batches.filter(b=>b.status==="active"),b=>b.year);
 assert.deepEqual(years("2026-11-30"),[2027,2028]);
 assert.deepEqual(years("2026-12-01"),[2027,2028,2029]);
 assert.deepEqual(years("2027-08-01"),[2028,2029]);
 assert.deepEqual(years("2027-12-01"),[2028,2029,2030]);
 assert.equal(B.localDate(new Date("2026-11-30T18:29:59Z")),"2026-11-30");
 assert.equal(B.localDate(new Date("2026-11-30T18:30:00Z")),"2026-12-01");
 dom.window.close();
 const db=new PGlite();
 await db.exec(`
 create role anon;create role authenticated;
 create schema auth;create schema studylab_private;
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create function public.studylab_social_is_admin() returns boolean language sql stable as $$ select auth.uid()='00000000-0000-0000-0000-000000000001'::uuid $$;
 create table studylab_private.activity(actor uuid,action text,target text);
 create table auth.users(id uuid,is_anonymous boolean);
 create schema studylab_xp;
 create table studylab_xp.balances(user_id uuid,total bigint);
 create table studylab_xp.study_by_day(user_id uuid,local_day date,points bigint);
 create table public.studylab_profiles(id uuid primary key,exam_year text,deleted_at timestamptz,display_name text,gender text,profile_completed_at timestamptz);
 create table public.study_room_live(user_id uuid,display_name text,today_date date,today_seconds bigint,week_start date,week_seconds bigint,last_heartbeat_at timestamptz,is_studying boolean,session_active boolean,session_presence_state text,session_target_seconds bigint,session_elapsed_seconds bigint);
 insert into public.studylab_profiles(id,exam_year,deleted_at,display_name) values('00000000-0000-0000-0000-000000000002','2000',null,'Old');
 `);
 const migration=readFileSync("supabase/migrations/20261209010000_automatic_exam_batches.sql","utf8");
 assert.equal((migration.match(/ as \$\$$/gm)||[]).length,9,"all SQL functions use valid dollar quoting");
 await db.exec(migration);
 const q=async(sql)=> (await db.query(sql)).rows[0];
 assert.equal((await q("select studylab_private.exam_batch(2029,'2026-11-30')->>'status' s")).s,"upcoming");
 assert.equal((await q("select studylab_private.exam_batch(2029,'2026-12-01')->>'status' s")).s,"active");
 assert.equal((await q("select studylab_private.exam_batch(2027,'2027-08-01')->>'status' s")).s,"archived");
 assert.equal((await q("select has_function_privilege('anon','public.studylab_exam_batches()','execute') ok")).ok,true);
 assert.equal((await q("select has_function_privilege('anon','public.studylab_admin_set_exam_batch(integer,date,text)','execute') ok")).ok,false);
 assert.equal((await q("select has_table_privilege('authenticated','studylab_private.exam_batch_overrides','insert') ok")).ok,false);
 await db.exec("set role authenticated;set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002'");
 await assert.rejects(db.query("select public.studylab_admin_set_exam_batch(2029,null,'active')"),/Admin access required/);
 await db.exec("reset role");
 await db.exec("insert into public.studylab_profiles(id,exam_year,deleted_at,display_name) values('00000000-0000-0000-0000-000000000002','2000',null,'Updated') on conflict(id) do update set display_name=excluded.display_name,exam_year=excluded.exam_year");
 assert.equal((await q("select exam_year from public.studylab_profiles")).exam_year,"2000");
 await assert.rejects(db.query("insert into public.studylab_profiles(id,exam_year,deleted_at,display_name) values('00000000-0000-0000-0000-000000000003','2000',null,'New')"),/Choose an active/);
 await db.exec("set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001'");
 await db.query("select public.studylab_admin_set_exam_batch(2027,'2027-11-01','auto')");
 assert.equal((await q("select studylab_private.exam_batch(2027,'2027-08-01')->>'status' s")).s,"active");
 assert.equal((await q("select studylab_private.exam_batch(2027,'2027-11-01')->>'status' s")).s,"archived");
 await db.query("select public.studylab_admin_set_exam_batch(2027,null,'archived')");
 assert.equal((await q("select studylab_private.exam_batch(2027,'2027-01-01')->>'status' s")).s,"archived");
 // Test the own-batch API with two forced-active batches regardless of CI date.
 await db.query("select public.studylab_admin_set_exam_batch(2100,null,'active')");
 await db.query("select public.studylab_admin_set_exam_batch(2101,null,'active')");
 await db.exec(`
 insert into auth.users values ('00000000-0000-0000-0000-000000000011',false),('00000000-0000-0000-0000-000000000012',false),('00000000-0000-0000-0000-000000000013',false);
 insert into public.studylab_profiles(id,exam_year,display_name,profile_completed_at) values
 ('00000000-0000-0000-0000-000000000011','2100','Viewer',now()),
 ('00000000-0000-0000-0000-000000000012','2100','Peer',now()),
 ('00000000-0000-0000-0000-000000000013','2101','Other batch',now());
 insert into public.study_room_live(user_id) select id from auth.users;
 insert into studylab_xp.balances values ('00000000-0000-0000-0000-000000000011',10),('00000000-0000-0000-0000-000000000012',20),('00000000-0000-0000-0000-000000000013',100);
 insert into studylab_xp.study_by_day select user_id,timezone('Asia/Colombo',now())::date,total from studylab_xp.balances;
 set role authenticated;set request.jwt.claim.sub='00000000-0000-0000-0000-000000000011';
 `);
 const member=(await q("select public.studylab_own_batch_room_members() data")).data;
 assert.equal(member.year,"2100");assert.equal(member.members.length,2);
 for(const metric of ["total","study"]){
   const board=(await q("select public.studylab_own_batch_xp_leaderboard('"+metric+"','today',50) data")).data;
   assert.equal(board.entries.length,2);assert.equal(board.entries[0].name,"Peer");assert.equal(board.own.rank,"2");
 }
 await db.exec("reset role;set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001'");
 await db.query("select public.studylab_admin_set_exam_batch(2100,null,'archived')");
 await db.exec("set role authenticated;set request.jwt.claim.sub='00000000-0000-0000-0000-000000000011'");
 assert.deepEqual((await q("select public.studylab_own_batch_room_members() data")).data,{});
 assert.equal((await q("select public.studylab_own_batch_xp_leaderboard('total','today',50) data")).data.batch_eligible,false);
 await db.close();console.log("PASS: Colombo boundaries, calendar overrides, admin permissions, archived profile preservation and new-year validation.");
})().catch(e=>{console.error(e);process.exitCode=1});
