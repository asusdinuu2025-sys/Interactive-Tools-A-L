/* Isolated PGlite fixtures; no live project or student data. */
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {PGlite}=require("@electric-sql/pglite");
(async()=>{
const db=new PGlite(),read=p=>readFileSync(p,"utf8");
const actor="11111111-1111-4111-8111-111111111111";
const ids=Array.from({length:12},(_,i)=>"aaaaaaaa-aaaa-4aaa-8aaa-00000000000"+i);
try{
 await db.exec("create schema auth; create schema studylab_private; create role anon; create role authenticated; create role service_role; create table auth.users(id uuid primary key,raw_app_meta_data jsonb); create function auth.uid() returns uuid language sql stable as $q$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $q$; create table public.studylab_chat_messages(id uuid primary key,user_id uuid,message text,created_at timestamptz default now(),image_paths text[],file_attachments jsonb); create table public.studylab_social_posts(author_id uuid,body text,created_at timestamptz default now()); create table public.studylab_social_comments(author_id uuid,body text,created_at timestamptz default now());");
 await db.exec(read("supabase/guardian-preview/guardian_live.sql"));
 await db.exec(read("supabase/guardian-preview/guardian_custom_words.sql"));
 await db.exec(read("supabase/guardian-preview/guardian_chat_mode.sql"));
 await db.exec(read("supabase/guardian-preview/guardian_post_moderation.sql"));
 await db.exec(read("supabase/guardian-preview/guardian_post_runtime.sql"));
 await db.query("insert into auth.users values($1,jsonb_build_object('role','admin'))",[actor]);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
 await db.exec("select public.studylab_guardian_words(true,array['exampleblocked'],0)");
 const settings=enabled=>db.query("update studylab_private.guardian_settings set settings=jsonb_build_object('enabled',$1::boolean,'chat',true,'posts',true,'comments',true,'ai',true,'spam',true,'links',true)",[enabled]);
 const insertChat=(id,text)=>db.query("insert into public.studylab_chat_messages(id,user_id,message,image_paths,file_attachments) values($1,$2,$3,'{}','[]')",[id,actor,text]);
 const insertPost=text=>db.query("insert into public.studylab_social_posts(author_id,body) values($1,$2)",[actor,text]);
 const insertComment=text=>db.query("insert into public.studylab_social_comments(author_id,body) values($1,$2)",[actor,text]);
 const jobs=async()=>(await db.query("select count(*)::int n from studylab_private.guardian_post_jobs")).rows[0].n;
 const mode=async()=>(await db.query("select public.studylab_guardian_chat_mode() v")).rows[0].v;

 // Guardian OFF: AI/spam/link moderation bypasses, but the independent
 // custom-word filter still applies on selected community surfaces.
 await settings(false);
 await insertChat(ids[0],"Ordinary chat while Guardian is off");
 await insertPost("Ordinary post while Guardian is off");
 await insertComment("Ordinary comment while Guardian is off");
 await assert.rejects(()=>insertChat(ids[1],"exampleblocked"),/community word filter/);
 await assert.rejects(()=>insertPost("exampleblocked"),/community word filter/);
 await assert.rejects(()=>insertComment("exampleblocked"),/community word filter/);
 assert.equal(await jobs(),0);
 const filterState=(await db.query("select public.studylab_guardian_filter_state('chat') v")).rows[0].v;
 assert.equal(filterState.ai,false);
 assert.equal(filterState.spam,false);
 assert.equal(filterState.links,false);
 assert.equal(filterState.custom_words,true);
 await db.exec("update studylab_private.guardian_chat_preferences set mode='public'");
 assert.equal(await mode(),"instant","legacy public preference must never activate the worker lane");
 await assert.rejects(()=>db.query("select public.studylab_guardian_set_chat_mode('public')"),/retired/);
 assert.equal((await db.query("select (public.studylab_guardian_post_status()->>'ready')::boolean v")).rows[0].v,false);

 // Guardian ON: each surface requires the synchronous one-use approval permit.
 await settings(true);
 await assert.rejects(()=>insertChat(ids[1],"Needs approval"),/moderation approval required/);
 await assert.rejects(()=>insertPost("Needs approval"),/moderation approval required/);
 await assert.rejects(()=>insertComment("Needs approval"),/moderation approval required/);
 assert.equal(await jobs(),0,"failed synchronous checks must never enqueue public messages");
 await db.query("select public.studylab_guardian_complete($1,'chat','Approved chat',true)",[actor]);
 await insertChat(ids[2],"Approved chat");
 await db.query("select public.studylab_guardian_complete($1,'posts','Approved post',true)",[actor]);
 await insertPost("Approved post");
 await db.query("select public.studylab_guardian_complete($1,'comments','Approved comment',true)",[actor]);
 await insertComment("Approved comment");
 await assert.rejects(()=>insertChat(ids[3],"exampleblocked"),/community word filter/);
 await assert.rejects(()=>insertPost("exampleblocked"),/community word filter/);
 await assert.rejects(()=>insertComment("exampleblocked"),/community word filter/);
 await assert.rejects(()=>insertChat(ids[4],"https://example.invalid@other.invalid"),/suspicious link structure/);
 assert.equal(await jobs(),0);

 // The former worker entry points are inert, even if called manually.
 assert.equal((await db.query("select studylab_private.guardian_post_dispatch() v")).rows[0].v,null);
 await db.exec("select studylab_private.guardian_post_expire()");
 assert.equal((await db.query("select studylab_private.guardian_post_enqueue($1,$2,'Synthetic') v",[ids[5],actor])).rows[0].v,false);
 assert.equal(await mode(),"instant");
 await db.exec("select public.studylab_guardian_set_chat_mode('strict')");
 assert.equal(await mode(),"strict");
 assert.equal((await db.query("select has_function_privilege('authenticated','public.studylab_guardian_post_claim()','execute') v")).rows[0].v,false);
 assert.equal((await db.query("select has_function_privilege('anon','public.studylab_guardian_post_finish(uuid,uuid,boolean)','execute') v")).rows[0].v,false);
 assert.equal((await db.query("select has_table_privilege('authenticated','studylab_private.guardian_post_jobs','select') v")).rows[0].v,false);
 const scheduler=read("supabase/guardian-preview/guardian_post_scheduler.sql");
 assert.doesNotMatch(scheduler,/cron\.schedule\s*\(/i);
 assert.match(scheduler,/cron\.unschedule/i);
 const migration=read("supabase/migrations/20270101090000_retire_guardian_post_polling.sql");
 assert.match(migration,/jsonb_set\(settings,'\{enabled\}','false'::jsonb,true\)/,"migration must force Guardian OFF during rollout");
 // Execute the actual production migration against isolated Cron fixtures.
 await settings(true);
 await db.exec("update studylab_private.guardian_chat_preferences set mode='public'; create schema cron; create table cron.job(jobid bigint primary key,jobname text); create function cron.unschedule(p_jobid bigint) returns boolean language plpgsql as $q$ begin delete from cron.job where jobid=p_jobid; return found; end $q$; insert into cron.job values(15,'studylab-guardian-post-watchdog'),(16,'studylab-guardian-post-worker');");
 await db.exec(migration);
 assert.equal((await db.query("select count(*)::int n from cron.job")).rows[0].n,0,"migration must unschedule both polling jobs");
 assert.equal(await mode(),"instant","migration must normalize the retired public preference");
 assert.equal((await db.query("select (settings->>'enabled')::boolean v from studylab_private.guardian_settings where singleton")).rows[0].v,false,"migration must force Guardian OFF");
 assert.equal((await db.query("select (settings->>'chat')::boolean v from studylab_private.guardian_settings where singleton")).rows[0].v,true,"migration must preserve per-surface preferences");
 assert.equal((await db.query("select ready from studylab_private.guardian_post_worker_state where singleton")).rows[0].ready,false);
 console.log("PASS: Guardian OFF bypasses AI/spam/link checks while independent custom words remain active; ON requires synchronous approval; migration retires polling and forces Guardian OFF.");
}finally{await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
