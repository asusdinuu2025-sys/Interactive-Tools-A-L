const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {PGlite}=require("@electric-sql/pglite");
const migration=fs.readFileSync(path.join(__dirname,"../supabase/migrations/20261212170726_pwa_promotion_settings.sql"),"utf8");
test("PWA migration: config restrictions, daily deduplication and admin-only analytics",async()=>{
 const db=new PGlite();
 const student="00000000-0000-4000-8000-000000000001",admin="00000000-0000-4000-8000-000000000002";
 try{
 await db.exec(`
 create role anon;create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${student}'),('${admin}');
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 grant usage on schema auth to anon,authenticated;
 create function public.studylab_social_is_admin() returns boolean language sql stable as $$ select auth.uid()='${admin}'::uuid $$;
 `);
 await db.exec(migration);
 const query=async(sql)=>(await db.query(sql)).rows;
 const role=async(uid,anonymous=false)=>{await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[uid,JSON.stringify({is_anonymous:anonymous})]);await db.exec("set role authenticated");};
 await db.exec("set role anon");
 assert.equal((await query("select public.studylab_pwa_promotion_settings() as s"))[0].s.enabled,true);
 await assert.rejects(()=>query("select public.studylab_pwa_promotion_event('click')"));
 await role(student);
 assert.equal((await query("update public.studylab_pwa_promotion_config set enabled=false returning enabled")).length,0);
 await query("select public.studylab_pwa_promotion_event('impression')");
 await query("select public.studylab_pwa_promotion_event('impression')");
 await query("select public.studylab_pwa_promotion_event('click')");
 await query("select public.studylab_pwa_promotion_event('installed')");
 assert.equal((await query("select event from public.studylab_pwa_promotion_events")).length,0);
 await assert.rejects(()=>query("select user_id from public.studylab_pwa_promotion_events"));
 await assert.rejects(()=>query("select public.studylab_admin_pwa_promotion_analytics()"));
 await assert.rejects(()=>query("insert into public.studylab_pwa_promotion_events(user_id,event) values ('"+admin+"','click')"));
 await role(admin,true);
 assert.equal((await query("update public.studylab_pwa_promotion_config set enabled=false returning enabled")).length,0);
 await assert.rejects(()=>query("select public.studylab_admin_pwa_promotion_analytics()"));
 await role(admin);
 assert.deepEqual((await query("select public.studylab_admin_pwa_promotion_analytics() as s"))[0].s,{impressions:1,clicks:1,installed:1});
 assert.equal((await query("update public.studylab_pwa_promotion_config set enabled=false returning enabled"))[0].enabled,false);
 await assert.rejects(()=>query("update public.studylab_pwa_promotion_config set delay_seconds=2"));
 await db.exec("reset role");
 await db.query("delete from auth.users where id=$1",[student]);
 await role(admin);
 assert.equal((await query("select public.studylab_admin_pwa_promotion_analytics() as s"))[0].s.clicks,0);
 }finally{await db.close();}
});
