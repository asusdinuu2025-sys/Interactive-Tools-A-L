const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {PGlite}=require("@electric-sql/pglite");
test("Batch leaders return stable IDs without changing eligibility or scores",async()=>{
 const db=new PGlite();
 const viewer="00000000-0000-4000-8000-000000000001",daily="00000000-0000-4000-8000-000000000002",weekly="00000000-0000-4000-8000-000000000003",outside="00000000-0000-4000-8000-000000000004",guest="00000000-0000-4000-8000-000000000005";
 try{
 await db.exec(`
 create schema auth;create schema studylab_private;
 create table auth.users(id uuid primary key,is_anonymous boolean);
 create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $f$;
 create function studylab_private.exam_batch_active(text) returns boolean language sql stable as $f$ select $1='2027' $f$;
 create table public.studylab_profiles(id uuid primary key,exam_year text,deleted_at timestamptz);
 create table public.study_room_live(user_id uuid,display_name text,today_date date,week_start date,today_seconds int,week_seconds int,last_heartbeat_at timestamptz,is_studying boolean,session_active boolean,session_presence_state text,session_target_seconds int,session_elapsed_seconds int);
 `);
 for(const [id,year,anon,d,w] of [[viewer,"2027",false,10,20],[daily,"2027",false,100,110],[weekly,"2027",false,90,200],[outside,"2028",false,1000,2000],[guest,"2027",true,5000,5000]]){
  await db.query("insert into auth.users values ($1,$2)",[id,anon]);
  await db.query("insert into public.studylab_profiles values ($1,$2,null)",[id,year]);
  await db.query("insert into public.study_room_live(user_id,display_name,today_date,week_start,today_seconds,week_seconds) values ($1,'Same Name',timezone('Asia/Colombo',now())::date,date_trunc('week',timezone('Asia/Colombo',now()))::date,$2,$3)",[id,d,w]);
 }
 await db.exec(fs.readFileSync("supabase/migrations/20261212230502_batch_leader_profile_ids.sql","utf8"));
 const read=async(id)=>{await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);return (await db.query("select public.studylab_own_batch_leaders() as leaders")).rows[0].leaders;};
 const result=await read(viewer);
 assert.equal(result.daily_leader.user_id,daily);
 assert.equal(result.weekly_leader.user_id,weekly);
 assert.equal(result.daily_leader.seconds,100);
 assert.equal(result.weekly_leader.seconds,200);
 assert.deepEqual(await read(guest),{});
 assert.deepEqual(await read(outside),{});
 assert.deepEqual(await read(""),{});
 }finally{await db.close();}
});
