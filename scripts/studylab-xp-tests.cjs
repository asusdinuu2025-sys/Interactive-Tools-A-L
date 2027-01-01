"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const { JSDOM } = require("jsdom");
const { compact, progression, thresholds } = require("../assets/js/studylab-xp.js");

const migration = path.resolve(__dirname, "../supabase/migrations/20261128204238_studylab_xp.sql");
const ids = {
  ada: "10000000-0000-4000-8000-000000000001",
  bee: "10000000-0000-4000-8000-000000000002",
  guest: "10000000-0000-4000-8000-000000000003",
  newStudent: "10000000-0000-4000-8000-000000000004",
  other: "10000000-0000-4000-8000-000000000005"
};
const session = "30000000-0000-4000-8000-000000000001";
const second = "30000000-0000-4000-8000-000000000002";

async function checkDatabase() {
  const db = new PGlite();
  const one = async (sql, values) => (await db.query(sql, values)).rows[0]?.value;
  const signed = async (uid, actor = "authenticated") => {
    await db.exec("RESET ROLE");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
    await db.exec("SET ROLE " + actor);
  };
  const totals = async (...users) => one("select public.studylab_xp_totals($1::uuid[]) value", [users]);
  const rank = async (metric, period, limit = 50) => one(
    "select public.studylab_xp_leaderboard($1,$2,$3) value", [metric, period, limit]
  );
  try {
    await db.exec("create role anon; create role authenticated; create schema auth;" +
      "create table auth.users(id uuid primary key, is_anonymous boolean not null default false);" +
      "create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;" +
      "grant usage on schema auth to anon,authenticated;" +
      "create table public.studylab_profiles(id uuid primary key, display_name text, gender text," +
      " profile_completed_at timestamptz default now(), deleted_at timestamptz);" +
      "create table public.study_room_members(user_id uuid primary key, session_id uuid, session_target_seconds integer);" +
      "create table public.study_room_credit_segments(id bigint generated always as identity primary key," +
      " user_id uuid not null, session_id uuid not null, local_day date not null, subject text default 'Maths'," +
      " credited_from timestamptz not null, credited_until timestamptz not null, seconds integer not null," +
      " pending boolean not null default false, created_at timestamptz default now());" +
      "create table public.study_room_personal_daily(user_id uuid, local_day date, subject text, seconds integer);" +
      "create table public.study_room_personal_sessions(user_id uuid, seconds integer);" +
      "create function public.studylab_social_is_admin() returns boolean language sql stable as $$ select false $$;");
    await db.exec(fs.readFileSync(path.resolve(__dirname, "../supabase/plus-preview/plus_foundation.sql"), "utf8"));
    for (const [name, uid] of Object.entries(ids)) {
      await db.query("insert into auth.users values ($1,$2)", [uid, name === "guest"]);
      if (name !== "newStudent") {
        await db.query("insert into public.studylab_profiles(id,display_name,gender) values ($1,$2,'female')", [uid, name]);
      }
    }
    await db.exec(fs.readFileSync(migration, "utf8"));
    await db.query("insert into public.studylab_profiles(id,display_name) values ($1,'New Student')", [ids.newStudent]);

    await signed(ids.ada);
    assert.deepEqual(await totals(ids.ada, ids.bee, ids.newStudent, ids.guest), {
      [ids.ada]: "100", [ids.bee]: "100", [ids.newStudent]: "100"
    });
    const ties = await rank("total", "today", 2);
    assert.equal(ties.entries.length, 2);
    assert.equal(ties.entries[0].rank, "1");
    assert.equal(ties.entries[1].rank, "1");
    assert.equal(ties.own.rank, "1");
    await assert.rejects(db.query("select * from studylab_xp.awards"), /permission denied/i);
    await assert.rejects(db.query("insert into public.studylab_plus_billing_payments (state) values ('confirmed')"), /permission denied/i);
    await assert.rejects(db.query("insert into public.study_room_credit_segments (seconds) values (360)"), /permission denied/i);
    await signed(ids.guest);
    await assert.rejects(db.query("select public.studylab_xp_tasks()"), /Registered profile required/i);
    await signed("", "anon");
    await assert.rejects(db.query("select public.studylab_xp_totals(array[]::uuid[])"), /permission denied/i);

    await db.exec("RESET ROLE");
    await db.query("update auth.users set is_anonymous=false where id=$1", [ids.guest]);
    await db.query("update public.studylab_profiles set deleted_at=now() where id=$1", [ids.guest]);
    await signed(ids.ada);
    assert.deepEqual(await totals(ids.guest), {});
    await db.exec("RESET ROLE");
    assert.equal(await one("select total::text value from studylab_xp.balances where user_id=$1", [ids.guest]), "100");

    const today = await one("select timezone('Asia/Colombo',now())::date::text value");
    const midnight = Date.parse(today + "T00:00:00+05:30");
    const dayLabel = time => new Date(time + 19800000).toISOString().slice(0, 10);
    const credit = (uid, sessionId, start, seconds, pending = false) => {
      const end = start + seconds * 1000;
      return db.query("insert into public.study_room_credit_segments(user_id,session_id,local_day,credited_from,credited_until,seconds,pending) values($1,$2,$3,$4,$5,$6,$7)",
        [uid, sessionId, dayLabel(start), new Date(start), new Date(end), seconds, pending]);
    };
    await db.query("update studylab_xp.launch set launched_at=$1", [new Date(midnight - 7200000)]);
    await credit(ids.ada, session, midnight - 18000000, 1200); // Before the XP cutover.
    await credit(ids.ada, session, midnight - 180000, 180);
    await credit(ids.ada, second, midnight, 179, true);
    await signed(ids.ada);
    assert.equal((await totals(ids.ada))[ids.ada], "100");
    await db.exec("RESET ROLE");
    await db.query("update public.study_room_credit_segments set pending=false where pending");
    await credit(ids.ada, second, midnight + 179000, 1);
    await signed(ids.ada);
    assert.equal((await totals(ids.ada))[ids.ada], "101");
    assert.equal((await rank("study","today")).own.xp, "1");

    await db.exec("RESET ROLE");
    await db.query("insert into public.study_room_members values ($1,$2,5400)", [ids.bee, session]);
    await credit(ids.bee, session, midnight, 900);
    await credit(ids.bee, session, midnight + 900000, 4500, true);
    await signed(ids.bee);
    assert.equal((await totals(ids.bee))[ids.bee], "102");
    await db.exec("RESET ROLE");
    await db.query("update public.study_room_credit_segments set pending=false where pending");
    await db.query("update public.study_room_credit_segments set pending=false where user_id=$1", [ids.bee]);
    await signed(ids.bee);
    assert.equal((await totals(ids.bee))[ids.bee], "125"); // 90 min + goal.
    await db.exec("RESET ROLE");
    await db.query("update public.study_room_members set session_id=$2, session_target_seconds=1800 where user_id=$1", [ids.bee, second]);
    await credit(ids.bee, second, midnight + 5400000, 1800);
    await credit(ids.other, session, midnight, 21600);
    await credit(ids.other, second, midnight + 21600000, 21600);
    await signed(ids.bee);
    assert.equal((await totals(ids.bee))[ids.bee], "130"); // Second goal on same day.
    assert.equal((await totals(ids.other))[ids.other], "220"); // 12 hours, no XP cap.
    await signed(ids.ada);
    const create = id => one("select public.studylab_xp_task_save($1,$2,'',null,'normal',true) value", [id, "Revise vectors " + id]);
    const complete = (id, done = true) => one("select public.studylab_xp_task_complete($1,$2) value", [id, done]);
    const imported = await one("select public.studylab_xp_task_import($1::jsonb) value", [JSON.stringify([
      {id:"old",title:"Earlier task",done:true,doneAt:"2026-01-02"}
    ])]);
    assert.equal(imported.tasks[0].done, true);
    assert.equal(imported.waiting, 0);
    assert.equal((await complete("old", false)).awarded, 0);
    assert.equal((await complete("old")).awarded, 0);
    for (const id of ["a","b","c","d"]) await create(id);
    assert.equal((await complete("a")).awarded, 4);
    assert.equal((await complete("a")).awarded, 0);
    await complete("a", false);
    assert.equal((await complete("a")).reason, "previous_completion");
    assert.equal((await complete("b")).awarded, 4);
    assert.equal((await complete("c")).awarded, 4);
    assert.equal((await complete("d")).reason, "daily_limit");
    await one("select public.studylab_xp_task_delete('b') value");
    const retryImport = await one("select public.studylab_xp_task_import($1::jsonb) value",
      [JSON.stringify([{id:"b",title:"Deleted task",done:false}])]);
    assert(!retryImport.tasks.some(task => task.id === "b"));
    assert.equal((await totals(ids.ada))[ids.ada], "113");
    await signed(ids.bee);
    assert.deepEqual(await one("select public.studylab_xp_tasks() value"), []);
    await assert.rejects(complete("a"), /Task is no longer available/i);

    await db.exec("RESET ROLE");
    for (const [index, months, minor, environment] of [
      [1,1,19900,"live"], [2,3,49900,"live"], [3,3,49900,"live"],
      [4,12,179900,"live"], [5,12,179900,"sandbox"]
    ]) {
      const order = "40000000-0000-4000-8000-" + String(index).padStart(12,"0");
      await db.query("insert into public.studylab_plus_billing_orders(id,user_id,environment,plan_months,amount_minor) values ($1,$2,$3,$4,$5)",
        [order, ids.ada, environment, months, minor]);
      const receipt = [environment,"receipt-"+index,order,minor,"confirmed"];
      for (let retry = 0; retry < 2; retry++) {
        await db.query("insert into public.studylab_plus_billing_payments(environment,provider_payment_id,order_id,amount_minor,currency,state) values($1,$2,$3,$4,'LKR',$5) on conflict(environment,provider_payment_id) do update set state=excluded.state",receipt);
      }
    }
    await signed(ids.ada);
    assert.equal((await totals(ids.ada))[ids.ada],"3109"); // 113 + 199 + 499 + 499 + 1799.
    assert.equal((await rank("total","today")).own.rank,"1");
    assert.equal((await rank("study","today")).own.xp,"13");
    assert.equal((await rank("study","week")).own.xp,"13");
    await db.exec("RESET ROLE");
    await db.exec("update public.studylab_plus_billing_payments set state='refunded' where provider_payment_id='receipt-4'");
    await db.exec("update public.studylab_plus_billing_payments set state='refunded' where provider_payment_id='receipt-4'");
    await signed(ids.ada);
    assert.equal((await totals(ids.ada))[ids.ada],"1310");
    await db.exec("RESET ROLE");
    await db.query("update studylab_xp.balances set total=44198928900233 where user_id=$1",[ids.ada]);
    await db.query("delete from public.study_room_credit_segments where user_id=$1",[ids.ada]);
    await signed(ids.ada);
    assert.equal((await rank("total","today")).own.xp,"44198928900233");
    await db.exec("RESET ROLE");
    await db.exec(fs.readFileSync(path.resolve(__dirname,"../supabase/migrations/20261211000000_studylab_level_celebrations.sql"),"utf8"));
    await signed(ids.ada);
    assert.equal(await one("select public.studylab_level_celebration_pending() value"),null);
    await signed(ids.bee);
    assert.equal(await one("select public.studylab_level_celebration_pending() value"),null);
    await assert.rejects(one("select public.studylab_level_celebration_ack(20) value"),/Level not available/i);
    await db.exec("RESET ROLE");
    await db.query("update studylab_xp.balances set total=550 where user_id=$1",[ids.bee]);
    await signed(ids.bee);
    assert.deepEqual(await one("select public.studylab_level_celebration_pending() value"),{from_level:1,to_level:4});
    assert.equal(await one("select public.studylab_level_celebration_ack(4) value"),4);
    assert.equal(await one("select public.studylab_level_celebration_ack(4) value"),4);
    assert.equal(await one("select public.studylab_level_celebration_pending() value"),null);
    await signed("", "anon");
    await assert.rejects(one("select public.studylab_level_celebration_pending() value"),/permission denied/i);
    await db.exec("RESET ROLE");

    await db.exec(fs.readFileSync(path.resolve(__dirname,"../supabase/migrations/20261211010000_studylab_achievement_celebrations.sql"),"utf8"));
    await db.query("update studylab_xp.balances set total=5000, last_acknowledged_level=14 where user_id=$1", [ids.bee]);
    await db.query("insert into public.study_room_personal_sessions values ($1,360)", [ids.bee]);
    const balanceBefore = await one("select to_jsonb(b) value from studylab_xp.balances b where user_id=$1", [ids.bee]);
    const pendingMilestones = () => one("select public.studylab_milestone_celebrations_pending() value");
    await signed(ids.bee);
    assert.deepEqual(await pendingMilestones(), {from_level:null, to_level:null, achievement_mask:1});
    await db.exec("RESET ROLE");
    await db.exec(fs.readFileSync(path.resolve(__dirname,"../supabase/migrations/20261212072703_studylab_level_emblem_thresholds.sql"),"utf8"));
    const samples = thresholds.flatMap(target => [target - 1, target]);
    const results = await db.query(
      "select studylab_xp.level_for_total(total) as level from unnest($1::bigint[]) with ordinality as samples(total, position) order by position", [samples]
    );
    assert.deepEqual(results.rows.map(row => row.level), samples.map(total => progression(total)?.level ?? 0));
    assert.deepEqual(await one("select to_jsonb(b) value from studylab_xp.balances b where user_id=$1", [ids.bee]), balanceBefore);
    await signed(ids.bee);
    assert.equal((await totals(ids.bee))[ids.bee], "5000");
    assert.deepEqual(await one("select public.studylab_level_celebration_pending() value"), {from_level:14, to_level:20});
    assert.deepEqual(await pendingMilestones(), {from_level:14, to_level:20, achievement_mask:1});
    assert.deepEqual(await one("select public.studylab_milestone_celebrations_ack(20,1) value"), {level:20, achievement_mask:1});
    assert.deepEqual(await pendingMilestones(), {from_level:null, to_level:null, achievement_mask:0});
    await db.exec("RESET ROLE");

    await db.query("delete from auth.users where id=$1",[ids.ada]);
    assert.equal(await one("select count(*)::integer value from studylab_xp.awards where user_id=$1",[ids.ada]),0);
    assert.equal(await one("select count(*)::integer value from studylab_xp.tasks where user_id=$1",[ids.ada]),0);
  } finally {
    await db.close();
  }
}

async function checkUI() {
  const dom = new JSDOM(
    '<main><section id="leaderboardSection"><div class="room-tabs">Today</div><div id="leaderboardList">Study time</div></section>' +
    '<section id="peopleGrid"><article class="room-person-card" data-user-id="' + ids.bee +
    '"><div class="room-person-card-name-row"><span>දිගු ශිෂ්‍ය නම</span><span class="room-person-card-rank">#4</span></div>' +
    '<div class="room-person-card-subject">Combined Mathematics</div></article></section>' +
    '<div id="profileXp" hidden></div><section id="progress"><div class="sl-head">Progress</div></section></main>',
    {url:"https://studylablk.netlify.app/study-room.html",runScripts:"outside-only",pretendToBeVisual:true}
  );
  const w=dom.window, d=w.document;
  // jsdom has no layout engine; model visible, non-hidden elements for the
  // production visibility gate used by XP leaderboard refreshes.
  w.HTMLElement.prototype.getClientRects=function(){return this.hidden?[]:[{}];};
  d.body.classList.add("study-room-page");
  d.documentElement.dataset.slLayout="desktop";
  d.getElementById("progress").classList.add("sl-room-progress-test");
  const waitFor = async callback => {
    for(let i=0; i<50; i++){
      if(callback()) return;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    throw Error("Expected XP UI state did not appear");
  };
  function clickLabel(label) {
    const control = [...d.querySelectorAll("button")].find(item => item.textContent===label);
    assert(control,"Missing " + label);
    control.click();
  }
  let own = "100", acknowledged=1, studying=true, earnedMask=0, ackMask=0;
  let legacyLevel;
  const rpcCalls=[];
  const levelReactions=[];
  w.addEventListener("studylab:pet-action",event=>{
    if(event.detail?.kind==="level-up"){
      assert(d.querySelector(".sl-levelup-dialog[open]"),"Pet reacts when the level dialog opens");
      levelReactions.push(d.documentElement.dataset.slLayout);
    }
  });
  try {
    w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};
    w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");this.dispatchEvent(new w.Event("close"));};
    w.StudyRoomTimer={getState:()=>({ready:true,isStudying:studying,sessionPresenceState:studying?"studying":"paused"})};
    w.StudyLabAccount={
      getUser:()=>({id:ids.ada,is_anonymous:false}),
      ready:Promise.resolve(),
      client:{
        rpc:async(name,args)=>{
          rpcCalls.push({name,args});
          if(name==="studylab_xp_totals")return {data:{
            [ids.ada]:own, [ids.bee]:"44198928900233"
          }};
          if(name==="studylab_xp_leaderboard"||name==="studylab_own_batch_xp_leaderboard")return {data:{
            entries:[{user_id:ids.bee,name:"දිගු ශිෂ්‍ය නම",xp:"44198928900233",rank:"1"},{user_id:ids.ada,name:"Fallback student",xp:own,rank:"2"}],
            own:{xp:own,rank:"2"}
          }};
          if(name==="studylab_milestone_celebrations_pending"){const level=legacyLevel??progression(own).level;return {data:{from_level:level>acknowledged?acknowledged:null,to_level:level>acknowledged?level:null,achievement_mask:earnedMask&~ackMask}};}
          if(name==="studylab_milestone_celebrations_ack"){ackMask|=args.p_mask;acknowledged=Math.max(acknowledged,args.p_level||1);return {data:{level:acknowledged,achievement_mask:ackMask}};}
          if(name==="studylab_level_celebration_pending"){const level=progression(own).level;return {data:level>acknowledged?{from_level:acknowledged,to_level:level}:null};}
          if(name==="studylab_level_celebration_ack"){acknowledged=Math.max(acknowledged,args.p_level);return {data:acknowledged};}
          if(name==="studylab_plus_status")return {data:{enabled:true,active:false}};
          return {data:null};
        },
        auth:{onAuthStateChange(){}}
      }
    };
    w.eval(fs.readFileSync(path.resolve(__dirname,"../assets/js/studylab-avatar-icon.js"),"utf8"));
    const avatarCalls=[];
    w.StudyLabAvatar={decorate(node,id){
      avatarCalls.push(id);node.dataset.slAvatarUser=id;
      if(id===ids.bee){const photo=d.createElement("img");photo.className="sl-avatar-photo";photo.src="/test-avatar.webp";node.replaceChildren(photo);node.classList.add("sl-avatar-has-image");}
    }};
    w.eval(fs.readFileSync(path.resolve(__dirname,"../assets/js/studylab-xp.js"),"utf8"));
    w.StudyLabXP.mountProgress(d.getElementById("progress"));
    await waitFor(()=>d.querySelector(".sl-xp-live-chip")?.textContent==="44.1t XP");
    const chip=d.querySelector(".sl-xp-live-chip");
    assert.equal(chip.parentElement.querySelector(".sl-room-level-emblem"),null);
    assert.equal(chip.parentElement.querySelector(".sl-room-card-level").textContent,"Lv.20");
    chip.click();
    const popup=d.querySelector(".sl-xp-popup");
    assert(popup && !popup.hidden);
    assert.equal(popup.querySelector(".sl-xp-full").textContent.replace(/\u00a0/g," "), "44,198,928,900,233 XP");
    assert.equal(popup.querySelectorAll("wbr").length,4);
    assert.equal(d.querySelector(".room-person-card-rank").textContent,"#4");
    d.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
    assert.equal(chip.getAttribute("aria-expanded"),"false");
    assert(popup.hidden);
    const profile=d.getElementById("profileXp");
    await w.StudyLabXP.showProfile(profile,ids.bee,()=>true);
    assert(!profile.hidden);
    assert.equal(profile.querySelector(".sl-xp-level").textContent,"Lv.20");
    assert.match(profile.textContent,/44,198,928,900,233/);
    clickLabel("Total XP");
    await waitFor(()=>Boolean(d.querySelector(".sl-xp-rank")));
    assert.equal(d.getElementById("leaderboardList").hidden,true);
    assert.match(d.querySelector(".sl-xp-rankings").textContent,/Includes Plus bonuses/);
    assert.match(d.querySelector(".sl-xp-rank").textContent,/44,198,928,900,233/);
    assert.equal(d.querySelector(".sl-xp-rank > .sl-room-level-emblem").dataset.level,"20");
    const checkAvatars=()=>{
      const rows=d.querySelectorAll(".sl-xp-rank");
      assert.equal(rows.length,2);
      assert.equal(rows[0].querySelector(".sl-xp-rank-avatar").dataset.slAvatarUser,ids.bee);
      assert.ok(rows[0].querySelector(".sl-xp-rank-avatar > img.sl-avatar-photo"));
      assert.equal(rows[1].querySelector(".sl-xp-rank-avatar").dataset.slAvatarUser,ids.ada);
      assert.ok(rows[1].querySelector(".sl-xp-rank-avatar > svg[data-sl-avatar-icon]"));
      assert.equal(rows[0].querySelector(".sl-xp-position").textContent,"#1");
    };
    checkAvatars();
    w.dispatchEvent(new w.CustomEvent("studylab:rank-scope",{detail:{scope:"batch"}}));
    await waitFor(()=>Boolean(d.querySelector(".sl-xp-rank")));
    checkAvatars();
    assert.ok(rpcCalls.some(r=>r.name==="studylab_own_batch_xp_leaderboard"));
    w.dispatchEvent(new w.CustomEvent("studylab:rank-scope",{detail:{scope:"island"}}));
    await waitFor(()=>Boolean(d.querySelector(".sl-xp-rank")));
    clickLabel("Study XP");
    clickLabel("This Week");
    await waitFor(()=>rpcCalls.some(r=>r.name==="studylab_xp_leaderboard" && r.args.p_metric==="study" && r.args.p_period==="week"));
    await waitFor(()=>Boolean(d.querySelector(".sl-xp-rank")));
    assert.equal(d.querySelector(".sl-xp-rank > .sl-room-level-emblem"),null);
    checkAvatars();
    w.dispatchEvent(new w.CustomEvent("studylab:rank-scope",{detail:{scope:"batch"}}));
    await waitFor(()=>Boolean(d.querySelector(".sl-xp-rank")));
    checkAvatars();
    assert.ok(avatarCalls.includes(ids.bee)&&avatarCalls.includes(ids.ada));
    clickLabel("Study Time");
    assert.equal(d.getElementById("leaderboardList").hidden,false);
    await waitFor(()=>d.querySelector("#progress .sl-xp-level")?.textContent==="Lv.1");
    assert.equal(d.querySelector("#progress .sl-room-level-emblem").dataset.visualTier,"silver");
    assert.equal(d.querySelector("#progress .sl-room-desktop-level").textContent,"Level 1");
    assert.equal(d.querySelectorAll("#progress .sl-room-collection-card[data-level]").length,20);
    assert.equal(d.querySelector("#progress .sl-room-collection-card[data-level=\"1\"]").dataset.state,"current");
    assert.equal(d.querySelector("#progress .sl-room-collection-card[data-level=\"2\"]").dataset.state,"locked");
    const artwork = [...d.querySelectorAll("#progress .sl-room-collection-card[data-level] .sl-room-level-art")];
    assert.equal(artwork.length,20);
    artwork.forEach((image,index) => {
      const filename = "level-" + String(index+1).padStart(2,"0") + ".jpg";
      assert.equal(new URL(image.src).pathname,"/assets/images/level-emblems/" + filename);
      assert(fs.existsSync(path.resolve(__dirname,"../assets/images/level-emblems",filename)));
    });
    assert.match(d.querySelector('#progress [data-level="3"] .sl-room-collection-meaning').textContent,/open maze/);
    artwork[2].dispatchEvent(new w.Event("error"));
    assert.equal(d.querySelector('#progress [data-level="3"] .sl-room-level-art-fallback').textContent,"Lv. 3");
    own="5000";
    w.StudyLabXP.refreshOwn();
    await waitFor(()=>d.querySelector("#progress .sl-room-desktop-level")?.textContent==="Level 20");
    assert.equal(d.querySelector(".sl-levelup-dialog"),null);
    legacyLevel=14;
    const requests=rpcCalls.filter(call=>call.name==="studylab_milestone_celebrations_pending").length;
    studying=false;
    w.dispatchEvent(new w.CustomEvent("studylab:study-room-timer",{detail:w.StudyRoomTimer.getState()}));
    await waitFor(()=>rpcCalls.filter(call=>call.name==="studylab_milestone_celebrations_pending").length>requests);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(d.querySelector(".sl-levelup-dialog"),null);
    legacyLevel=undefined;
    w.dispatchEvent(new w.Event("studylab:layout-change"));
    await waitFor(()=>d.querySelector(".sl-levelup-dialog[open]"));
    assert.match(d.querySelector(".sl-levelup-title").textContent,/Apex/);
    assert.match(d.querySelector(".sl-levelup-change").textContent,/Lv. 1.*Lv. 20/);
    d.querySelector(".sl-levelup-continue").click();
    await waitFor(()=>!d.querySelector(".sl-levelup-dialog"));
    assert.equal(acknowledged,20);
    w.StudyLabXP.refreshOwn();
    for(const layout of ["tablet","phone"]){
      const html=d.documentElement;
      html.dataset.slLayout=layout;
      html.toggleAttribute("data-sl-tablet",layout==="tablet");
      html.toggleAttribute("data-sl-phone",layout==="phone");
      acknowledged=19;own="5000";
      w.dispatchEvent(new w.Event("studylab:layout-change"));
      await waitFor(()=>d.querySelector(".sl-levelup-dialog[open]"));
      assert.equal(d.querySelector(".sl-levelup-art .sl-room-level-emblem").dataset.level,"20");
      d.querySelector(".sl-levelup-continue").click();
      await waitFor(()=>!d.querySelector(".sl-levelup-dialog"));
      assert.equal(acknowledged,20);
    }
    d.documentElement.dataset.slLayout="desktop";
    d.documentElement.removeAttribute("data-sl-phone");
    d.documentElement.removeAttribute("data-sl-tablet");
    earnedMask=3;
    w.dispatchEvent(new w.Event("studylab:layout-change"));
    await waitFor(()=>d.querySelector('.sl-levelup-dialog[data-achievement-celebration="multiple"][open]'));
    assert.equal(d.querySelectorAll(".sl-achievement-celebration-item").length,2);
    d.querySelector(".sl-levelup-continue").click();
    await waitFor(()=>!d.querySelector(".sl-levelup-dialog"));
    assert.equal(ackMask,3);
    earnedMask=11;acknowledged=19;
    w.dispatchEvent(new w.Event("studylab:layout-change"));
    await waitFor(()=>d.querySelector('.sl-levelup-dialog[data-achievement-celebration="combined"][open]'));
    d.querySelector(".sl-levelup-continue").click();
    await waitFor(()=>!d.querySelector(".sl-levelup-dialog"));
    assert.equal(ackMask,11);assert.equal(acknowledged,20);
    for(const [layout,bit] of [["tablet",16],["phone",32]]){
      const html=d.documentElement;
      html.dataset.slLayout=layout;
      html.toggleAttribute("data-sl-tablet",layout==="tablet");
      html.toggleAttribute("data-sl-phone",layout==="phone");
      earnedMask|=bit;
      w.dispatchEvent(new w.Event("studylab:layout-change"));
      await waitFor(()=>d.querySelector('.sl-levelup-dialog[data-achievement-celebration="single"][open]'));
      assert.ok(d.querySelector(".sl-levelup-art .sl-room-achievement-icon"));
      d.querySelector(".sl-levelup-continue").click();
      await waitFor(()=>!d.querySelector(".sl-levelup-dialog"));
      assert.equal(ackMask&bit,bit);
    }
    d.documentElement.dataset.slLayout="desktop";
    d.documentElement.removeAttribute("data-sl-phone");
    d.documentElement.removeAttribute("data-sl-tablet");
    assert.deepEqual(levelReactions,["desktop","tablet","phone","desktop"],"One reaction per level, including a combined milestone");
    assert.match(d.querySelector("#progress .sl-xp-caption").textContent,/Max level reached/);
    assert.equal(d.querySelectorAll(".sl-xp-celebration").length,1);
    assert.equal(d.querySelector("#progress .sl-room-level-emblem").dataset.visualTier,"gold");
    assert.equal(d.querySelectorAll("#progress .sl-xp-progress > .sl-room-level-emblem").length,1);
    assert.equal(d.querySelectorAll("#progress .sl-room-collection-card[data-state=\"locked\"][data-level]").length,0);
    assert.equal(d.querySelector("#progress .sl-room-collection-card[data-level=\"20\"]").dataset.state,"current");

    w.eval(fs.readFileSync(path.resolve(__dirname,"../assets/js/studylab-plus.js"),"utf8"));
    await w.StudyLabPlus.open();
    const payment=d.querySelector(".sl-plus-plans .is-plus");
    assert(payment,"Missing Plus plans");
    for(const [months,price] of [[1,"199"],[3,"499"],[12,"1,799"]]){
      payment.querySelector('[data-months="' + months + '"]').click();
      assert.match(payment.querySelector(".sl-plus-price").textContent,new RegExp(price));
      assert.equal(payment.querySelector(".sl-plus-xp-note").textContent,
        "This purchase adds " + price + " XP to your total once your payment is confirmed.");
    }
  } finally {
    w.close();
  }
}

async function main() {
  assert.deepEqual(thresholds, [
    100,200,350,550,800,1080,1360,1640,1920,2200,
    2480,2760,3040,3320,3600,3880,4160,4440,4720,5000
  ]);
  thresholds.forEach((xp,i)=>assert.equal(progression(String(xp)).level,i+1));
  assert.equal(progression("99"),null);
  assert.equal(progression("4999").level,19);
  assert.equal(progression("4999").remaining,1);
  assert.equal(progression("5000").target,null);
  assert.equal(progression("9223372036854775807").level,20);
  assert.equal(compact("999999"),"999.9k");
  assert.equal(compact("1000000"),"1m");
  assert.equal(compact("1500"),"1.5k");
  assert.equal(compact("44198928900233"),"44.1t");
  await checkDatabase();
  await checkUI();
  console.log("PASS: XP ledger, timer carry, daily goals, task privacy and limits, repeat payments and refunds, exact rankings and live XP UI.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
