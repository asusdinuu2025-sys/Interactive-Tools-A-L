const assert=require("node:assert/strict");
const fs=require("node:fs");
const {PGlite}=require("@electric-sql/pglite");
const {JSDOM}=require("jsdom");

const admin="10000000-0000-4000-8000-000000000001",member="10000000-0000-4000-8000-000000000002",free="10000000-0000-4000-8000-000000000003",guest="10000000-0000-4000-8000-000000000004";
const details={shape:"orb",eyes:"focused",glow:"neon",mouth:"smile",eyeColor:"#aabbcc",timerAccent:"default",workspace:"default",rankDailyColor:"#a78bfa",rankWeeklyColor:"#22d3ee",rankPattern:"books"};
async function sqlTest(){
 const db=new PGlite();
 try{
 await db.exec("create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key,is_anonymous boolean default false); create table public.studylab_profiles(id uuid primary key,deleted_at timestamptz);");
 await db.exec("create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;");
 await db.exec("create function public.studylab_social_is_admin() returns boolean language sql stable as $$select auth.uid()='10000000-0000-4000-8000-000000000001'::uuid$$;");
 for(const id of [admin,member,free,guest]){await db.query("insert into auth.users(id,is_anonymous) values($1,$2)",[id,id===guest]);await db.query("insert into studylab_profiles(id) values($1)",[id]);}
 await db.exec(fs.readFileSync("supabase/plus-preview/plus_foundation.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261128210024_studylab_plus_public_ranks.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261130180241_studylab_plus_pet_models.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261201090000_studio_backgrounds.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261201101000_plus_rings_rank_doodles.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261201152000_plus_pet_shells.sql","utf8"));
 await db.exec(fs.readFileSync("supabase/migrations/20261201160000_plus_pet_character_models.sql","utf8"));
 const ghostMigration=fs.readdirSync("supabase/migrations").find(name=>name.endsWith("_plus_ghost_customizations.sql"));
 await db.exec(fs.readFileSync("supabase/migrations/"+ghostMigration,"utf8"));
 async function as(id,role="authenticated"){await db.exec("reset role");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec("set role "+role);}
 const data=async(q,args=[]) => (await db.query(q,args)).rows[0].data;
 const save=(d=details)=>data("select studylab_plus_save_appearance('galaxy','#abcdef','aurora','mint','nebula','micro',$1::jsonb,'science','books','halo','mono') as data",[JSON.stringify(d)]);
 await as(free);
 assert.equal((await data("select studylab_plus_status() as data")).active,false);
 await assert.rejects(save(),/Active Plus required/);
 await assert.rejects(db.query("select studylab_plus_admin_enable(true)"),/Admin access required/);
 await assert.rejects(db.query("select * from studylab_plus_grants"),/permission denied/);
 await as(admin);await data("select studylab_plus_admin_enable(true) as data");
 await data("select studylab_plus_admin_grant($1,30) as data",[member]);
 await assert.rejects(db.query("select studylab_plus_admin_grant($1,30)",[guest]),/Registered profile required/);
 await as(member);
 assert.equal((await data("select studylab_plus_status() as data")).active,true);
 const wallpaper=await data("select studylab_plus_save_appearance('math-sky','cyan-rose','neon-science','default','default','standard',$1::jsonb,'default','none','none','default') as data",[JSON.stringify({...details,workspace:"prism",petModel:"cloud",bodyColor:"none",rankPattern:"ocean"})]);
 assert.equal(wallpaper.effect,"neon-science");assert.equal(wallpaper.frame,"cyan-rose");assert.equal(wallpaper.details.rankPattern,"ocean");assert.equal(wallpaper.details.workspace,"prism");assert.equal(wallpaper.details.petModel,"cloud");assert.equal(wallpaper.details.bodyColor,"none");
 await db.exec("reset role");await db.query("delete from studylab_plus_appearance where user_id=$1",[member]);await as(member);
 const legacy = {
   shape: "capsule", eyes: "diamond", glow: "neon", mouth: "smile",
   eyeColor: "#aabbcc", timerAccent: "default", workspace: "default"
 };
 const legacyFirstSave = await save(legacy);
 assert.deepEqual(legacyFirstSave.details, {
   ...legacy, shape: "teardrop", eyes: "default",
   rankDailyColor: "default", rankWeeklyColor: "default", rankPattern: "default"
 });
 const saved=await save();assert.equal(saved.cover,"galaxy");assert.deepEqual(saved.details,details);
 const legacyUpdate = await save({ ...legacy, eyes: "star", mouth: "dot" });
 assert.deepEqual(legacyUpdate.details, { ...details, shape: "teardrop", eyes: "default", mouth: "dot" });
 await assert.rejects(save({...details,eyeColor:"url(unsafe)"}),/check constraint/);
 await assert.rejects(save({...details,extra:"unexpected"}),/check constraint/);
 const codex={...details,petModel:"codex",bodyColor:"#112233",trimColor:"#ddeeff"};
 assert.deepEqual((await save(codex)).details,codex);
 assert.equal((await save(legacy)).details.petModel,"codex");
 await assert.rejects(save({...codex,petModel:"unavailable"}),/check constraint/);
 await assert.rejects(save({...codex,bodyColor:"url(unsafe)"}),/check constraint/);
 const ghost={...details,petModel:"ghost",cap:"on",eyeColor:"#fffaf4",mouth:"dot",bodyColor:"default",trimColor:"default"};
 assert.deepEqual((await save(ghost)).details,ghost);
 assert.equal((await save(legacy)).details.cap,"on");
 await assert.rejects(save({...ghost,cap:"invalid"}),/check constraint/);
 for(const petModel of ["hood","tempo"]){
  const settings={...details,petModel,cap:"default",bodyColor:"default",trimColor:"default"};
  assert.deepEqual((await save(settings)).details,settings);
 }
 const accessorizedGhost={...ghost,cap:"witch",bodyColor:"#ffffff",eyeColor:"#111111",sunglasses:"on"};
 assert.deepEqual((await save(accessorizedGhost)).details,accessorizedGhost);
 assert.deepEqual((await data("select studylab_plus_profile_state($1) as data",[member])).details,accessorizedGhost);
 assert.equal((await save(legacy)).details.sunglasses,"on");
 await assert.rejects(save({...accessorizedGhost,sunglasses:"invalid"}),/check constraint/);
 assert.equal((await save({...accessorizedGhost,sunglasses:"default"})).details.sunglasses,"default");
 await as(free);
 const publicStyle=await data("select studylab_plus_profile_state($1) as data",[member]);
 assert.deepEqual(publicStyle,{active:true,cover:"galaxy",frame:"#abcdef",effect:"aurora",bubble:"mint",pattern:"science",cardPattern:"books",cardGlow:"halo",chatFont:"mono",rankDailyColor:"#a78bfa",rankWeeklyColor:"#22d3ee",rankPattern:"books"});
 await assert.rejects(save(),/Active Plus required/);
 await as(guest);assert.deepEqual(await data("select studylab_plus_profile_state($1) as data",[member]),publicStyle);
 await as(admin);await data("select studylab_plus_admin_grant($1,0) as data",[member]);
 await as(member);assert.deepEqual(await data("select studylab_plus_profile_state($1) as data",[member]),{active:false});await assert.rejects(save(),/Active Plus required/);
 await as(admin);await data("select studylab_plus_admin_grant($1,30) as data",[member]);await db.exec("reset role");await db.query("update studylab_plus_grants set expires_at=now()-interval '1 second' where user_id=$1",[member]);
 await as(free);assert.deepEqual(await data("select studylab_plus_profile_state($1) as data",[member]),{active:false});
 // The billing ledger is read-only to users and never grants membership.
 await assert.rejects(db.query("select studylab_plus_admin_billing_summary('live')"),/Admin access required/);
 await assert.rejects(db.query("select * from studylab_plus_billing_orders"),/permission denied/);
 await db.exec("reset role");
 const order="10000000-0000-4000-8000-000000000010";
 await db.query("insert into studylab_plus_billing_orders(id,user_id,environment,plan_months,amount_minor) values($1,$2,'sandbox',3,49900)",[order,member]);
 await db.query("insert into studylab_plus_billing_subscriptions(order_id,environment,provider_subscription_id,state,paid_until,next_billing_at) values($1,'sandbox','test-sub','active',now()+interval '3 months',now()+interval '3 months')",[order]);
 await db.query("insert into studylab_plus_billing_payments(environment,provider_payment_id,order_id,amount_minor,currency,state) values('sandbox','test-pay',$1,49900,'LKR','confirmed')",[order]);
 await assert.rejects(db.query("insert into studylab_plus_billing_payments(environment,provider_payment_id,order_id,amount_minor,currency,state) values('sandbox','test-pay',$1,49900,'LKR','confirmed')",[order]),/duplicate key/);
 await as(admin);const sandbox=await data("select studylab_plus_admin_billing_summary('sandbox') as data"),live=await data("select studylab_plus_admin_billing_summary('live') as data");
 assert.equal(sandbox.billing_ready,false);assert.equal(sandbox.confirmed_receipts_minor,49900);assert.equal(sandbox.plans[1].paid_members,1);assert.equal(sandbox.recent_payments[0].user_id,member);assert.equal(live.confirmed_receipts_minor,0);assert.equal(live.recent_payments.length,0);
 await as(member);assert.equal((await data("select studylab_plus_status() as data")).active,false);
 console.log("PASS: isolated migration, default off, permissions, validation, public/private styles, revoke and expiry; sandbox records never grant live access.");
 }finally{await db.close();}
}
async function domTest(){
 const dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"https://deploy-preview-119--studylablk.netlify.app/",runScripts:"outside-only"});
 const w=dom.window,d=w.document;
 const wait=async(fn)=>{for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error("UI state not reached");};
 try{
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};
 w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");this.dispatchEvent(new w.Event("close"));};
 let writes=0;
 w.StudyLabAccount={ready:Promise.resolve(),getUser:()=>({id:member,is_anonymous:false}),getProfile:async()=>({display_name:"Test student",username:"teststudent"}),client:{rpc:async(name)=>{if(name==="studylab_plus_save_appearance")writes++;return {error:{message:"not installed"}};},auth:{onAuthStateChange(){}}}};
 w.eval(fs.readFileSync("assets/js/studylab-plus.js","utf8"));
 const api=w.StudyLabPlus;
 await api.openStudio("cover");
 const studio=d.querySelector(".sl-plus-studio");
 await wait(()=>studio.querySelector(".sl-plus-appearance-sample strong").textContent.includes("Test student"));
 assert.ok(studio?.open);assert.equal(studio.querySelector(".sl-plus-appearance-sample strong").textContent.includes("Test student"),true);assert.equal(studio.querySelector("[data-category=timer]"),null);assert.equal(studio.querySelector(".sl-plus-studio-layout").firstElementChild.className,"sl-plus-studio-controls");assert.equal((await api.ownAppearance()).active,false);
 studio.querySelector('[data-option-key="cover"][data-choice="galaxy"]').click();assert.equal(studio.querySelector('[data-option-key="pattern"]'),null);assert.equal(studio.querySelector(".sl-plus-appearance-sample").dataset.plusMotifs,"none");studio.querySelector("[data-category=frame]").click();assert.equal(studio.querySelector('[data-option-key="frame"][data-choice="custom"]'),null);assert.equal(studio.querySelector('[data-option-key="frame"][data-choice="rainbow"]'),null);studio.querySelector('[data-option-key="frame"][data-choice="cyan"]').click();assert.equal(studio.querySelector(".sl-plus-sample-avatar").dataset.plusFrame,"cyan");
 studio.querySelector("[data-category=effect]").click();studio.querySelector('[data-option-key="effect"][data-choice="space-blue"]').click();assert.equal(studio.querySelector(".sl-plus-live-sample").dataset.plusCover,"space-blue");assert.equal(studio.querySelector("[data-option-key=cardGlow]"),null);studio.querySelector("[data-category=rank]").click();assert.equal(studio.querySelector("[data-option-key=\"details.rankDailyColor\"]"),null);studio.querySelector('[data-option-key="details.rankPattern"][data-choice="science"]').click();assert.equal(studio.querySelectorAll('.sl-plus-ranking-preview > .room-rank .sl-plus-floats svg').length,12);studio.querySelector("[data-category=bubble]").click();studio.querySelector('[data-option-key="chatFont"][data-choice="italic"]').click();assert.equal(studio.querySelector(".sl-plus-chat-sample").dataset.plusChatFont,"italic");assert.equal(studio.querySelector("[data-category=workspace]"),null);assert.equal(studio.querySelectorAll(".sl-plus-ranking-preview .room-avatar svg").length,2);assert.equal(studio.querySelector(".sl-plus-appearance-sample").dataset.plusCover,"galaxy");
 assert.equal((await api.ownAppearance()).cover,"default");
 studio.querySelector(".sl-plus-apply").click();
 await wait(()=>d.querySelector(".sl-plus-plans")?.open);
 assert.equal(d.querySelector(".sl-plus-grid").firstElementChild.classList.contains("is-plus"),false);
 d.querySelector(".sl-plus-plans .sl-plus-close").click();
 d.documentElement.dataset.slPhone="true";
 studio.querySelector(".sl-plus-apply").click();
 await wait(()=>d.querySelector(".sl-plus-grid"));
 const plan=d.querySelector(".sl-plus-plans");
 assert.equal(plan.querySelector(".sl-plus-grid").firstElementChild.classList.contains("is-plus"),true);
 delete d.documentElement.dataset.slPhone;
 plan.querySelector('[data-months="12"]').click();
 assert.match(plan.querySelector(".is-plus .sl-plus-price").textContent,/1,799/);
 plan.querySelector(".is-plus .sl-plus-action").click();
 await wait(()=>!d.querySelector(".sl-plus-plans"));
 assert.equal((await api.ownAppearance()).active,true);
 for (const tab of ["cover","effect","rank","bubble"]) {
  studio.querySelector('[data-category="'+tab+'"]').click();
  studio.querySelector(".sl-plus-apply").click();
  await wait(()=>!studio.querySelector(".sl-plus-apply").disabled);
  assert.ok(studio.open);
  assert.equal(studio.querySelector(".sl-plus-apply").textContent,"Applied");
  assert.match(studio.querySelector(".sl-plus-studio-message").textContent,/applied successfully/);
 }
 studio.querySelector('[data-category="cover"]').click();
 assert.equal(studio.querySelector(".sl-plus-apply").textContent,"Applied");
 studio.querySelector('[data-option-key="cover"][data-choice="mist"]').click();
 assert.equal(studio.querySelector(".sl-plus-apply").textContent,"Apply style");
 studio.querySelector(".sl-plus-close").click();
 await wait(()=>!d.querySelector(".sl-plus-studio"));
 assert.equal((await api.ownAppearance()).cover,"galaxy");assert.equal((await api.ownAppearance()).pattern,"default");assert.equal((await api.ownAppearance()).effect,"space-blue");assert.equal((await api.ownAppearance()).chatFont,"italic");assert.equal((await api.ownAppearance()).details.workspace,"default");assert.equal((await api.ownAppearance()).details.rankPattern,"science");assert.equal(d.body.dataset.plusWorkspace,undefined);const card=d.createElement("article");card.className="room-person-card";card.innerHTML='<div class="room-person-card-name">Student</div>';d.body.append(card);api.decorateName(card.querySelector(".room-person-card-name"),member);assert.equal(card.dataset.plusCover,"space-blue");assert.equal(card.querySelector(".sl-plus-floats"),null);
 assert.equal(writes,0);

 // Phone Home and its embedded room share session storage within one tab.
 const phoneRoom=d.createElement("iframe");
 phoneRoom.className="sl-phone-room-frame";
 phoneRoom.src="/study-room.html?phoneEmbed=1";
 d.body.append(phoneRoom);
 const room=phoneRoom.contentWindow;
 room.document.open();
 room.document.write("<!doctype html><body></body>");
 room.document.close();
 room.StudyLabAccount=w.StudyLabAccount;
 room.eval(fs.readFileSync("assets/js/studylab-plus.js","utf8"));
 assert.equal((await room.StudyLabPlus.ownAppearance()).effect,"space-blue");
 const roomCard=room.document.createElement("article");
 roomCard.className="room-person-card";
 roomCard.innerHTML='<strong class="room-person-card-name">Test student</strong>';
 room.document.body.append(roomCard);
 room.StudyLabPlus.decorateName(roomCard.firstElementChild,member);
 await api.openStudio("effect");
 const studyStudio=d.querySelector(".sl-plus-studio");
 studyStudio.querySelector('[data-option-key="effect"][data-choice="space-mint"]').click();
 studyStudio.querySelector(".sl-plus-apply").click();
 await wait(()=>!studyStudio.querySelector(".sl-plus-apply").disabled);
 assert.equal((await room.StudyLabPlus.ownAppearance()).effect,"space-mint");
 assert.equal(roomCard.dataset.plusCover,"space-mint");
 studyStudio.querySelector(".sl-plus-close").click();
 await wait(()=>!d.querySelector(".sl-plus-studio"));
 assert.equal(writes,0);
 await api.openStudio("pet");const pet=d.querySelector(".sl-plus-studio");pet.querySelector('[data-option-key="details.shape"][data-choice="orb"]').click();
 assert.equal(pet.querySelector(".sl-plus-pet-sample").dataset.plusShape,"orb");pet.querySelector('[data-option-key="details.eyes"][data-choice="focused"]').click();assert.equal(pet.querySelector(".sl-plus-pet-sample").dataset.plusEyes,"focused");
 pet.querySelector(".sl-plus-apply").click();await wait(()=>!pet.querySelector(".sl-plus-apply").disabled);assert.ok(pet.open);pet.querySelector(".sl-plus-close").click();await wait(()=>!d.querySelector(".sl-plus-studio"));
 assert.equal((await api.ownAppearance()).details.shape,"orb");
 await api.openStudio("pet");
 const models=d.querySelector(".sl-plus-studio");
 const choice=model=>models.querySelector('[data-option-key="details.petModel"][data-choice="'+model+'"]');
 assert.equal(choice("default").getAttribute("aria-pressed"),"true");
 assert.equal(models.querySelectorAll('[data-option-key="details.petModel"]').length,9);
 const codexTile=choice("codex").querySelector(".sl-plus-pet-thumbnail-robot");
 assert.equal(codexTile.style.getPropertyValue("--sl-plus-pet-body"),"#5de7ff");
 assert.equal(codexTile.style.getPropertyValue("--sl-plus-pet-trim"),"#5de7ff");
 assert.equal(codexTile.style.getPropertyValue("--sl-plus-eye-color"),"#5de7ff");
 const sample=models.querySelector(".sl-plus-pet-sample");
 const mouthOption=value=>models.querySelector('[data-option-key="details.mouth"][data-choice="'+value+'"]');
 const petBubble=models.querySelector(".sl-plus-pet-bubble");
 for(const model of ["default","desk","rover","ghost","tempo"]){
  choice(model).click();
  for(const mouth of ["default","smile","dot","none"]){
   mouthOption(mouth).click();
   assert.equal(sample.dataset.plusMouth,mouth,model+" previews "+mouth);
   assert.equal(mouthOption(mouth).getAttribute("aria-pressed"),"true");
   assert.equal(petBubble.hidden,false);
   if(mouth==="none")assert.match(petBubble.textContent,/I want a mouth/);
  }
 }
 assert.ok(sample.querySelector(".sl-pet-visual > .sl-pet-face > .sl-pet-mouth"));
 for(const [model,available,unavailable] of [
  ["desk","mouth","bodyColor"],["orbit","glow","trimColor"],["rover","bodyColor","glow"],
  ["cloud","eyeColor","glow"],["hood","eyeColor","cap"],["tempo","mouth","cap"],["codex","trimColor","shape"]
 ]){
  choice(model).click();
  assert.equal(sample.dataset.plusModel,model);
  assert.ok(models.querySelector('[data-option-key="details.'+available+'"]'));
  assert.equal(models.querySelector('[data-option-key="details.'+unavailable+'"]'),null);
 }
 assert.equal(sample.dataset.plusShape,"default");
 models.querySelector('[data-option-key="details.bodyColor"][data-choice="none"]').click();
 assert.equal(sample.dataset.plusShell,"none");
 models.querySelector('[data-option-key="details.bodyColor"][data-choice="#bba0ff"]').click();
 assert.equal(sample.style.getPropertyValue("--sl-plus-pet-body"),"#bba0ff");
 models.querySelector(".sl-plus-apply").click();
 await wait(()=>!models.querySelector(".sl-plus-apply").disabled);
 models.querySelector(".sl-plus-close").click();
 await wait(()=>!d.querySelector(".sl-plus-studio"));
 assert.equal((await api.ownAppearance()).details.petModel,"codex");
 assert.equal((await api.ownAppearance()).details.bodyColor,"#bba0ff");
 await api.openStudio("pet");
 const ghostStudio=d.querySelector(".sl-plus-studio");
 ghostStudio.querySelector('[data-option-key="details.petModel"][data-choice="ghost"]').click();
 const ghostSample=ghostStudio.querySelector(".sl-plus-pet-sample");
 assert.equal(ghostSample.dataset.plusCap,"default");
 assert.equal(ghostSample.style.getPropertyValue("--sl-plus-eye-color"),"#fffaf4");
 const ghostChoice=(studio,key,value)=>studio.querySelector('[data-option-key="details.'+key+'"][data-choice="'+value+'"]');
 ghostChoice(ghostStudio,"cap","on").click();
 ghostStudio.querySelector('[data-option-key="details.mouth"][data-choice="dot"]').click();
 assert.equal(ghostSample.dataset.plusCap,"on");
 ghostChoice(ghostStudio,"cap","witch").click();
 ghostChoice(ghostStudio,"bodyColor","#ffffff").click();
 const whiteGhost=ghostChoice(ghostStudio,"bodyColor","#ffffff").querySelector(".sl-plus-pet-thumbnail-robot");
 assert.equal(whiteGhost.querySelectorAll(".sl-pet-eye").length,2);
 assert.equal(whiteGhost.style.getPropertyValue("--sl-plus-eye-color"),"#111111");
 ghostChoice(ghostStudio,"eyeColor","#111111").click();
 ghostChoice(ghostStudio,"sunglasses","on").click();
 assert.equal(ghostSample.dataset.plusCap,"witch");
 assert.equal(ghostSample.dataset.plusSunglasses,"on");
 ghostStudio.querySelector(".sl-plus-apply").click();
 await wait(()=>ghostStudio.querySelector(".sl-plus-apply").textContent==="Applied");
 assert.equal((await api.ownAppearance()).details.cap,"witch");
 assert.equal((await api.ownAppearance()).details.sunglasses,"on");
 ghostStudio.querySelector(".sl-plus-close").click();
 await wait(()=>!d.querySelector(".sl-plus-studio"));
 await api.openStudio("pet");
 const savedGhost=d.querySelector(".sl-plus-studio");
 assert.equal(savedGhost.querySelector(".sl-plus-pet-sample").dataset.plusMouth,"dot");
 const restoredGhost=savedGhost.querySelector(".sl-plus-pet-sample");
 assert.equal(restoredGhost.dataset.plusShell,"#ffffff");
 assert.equal(restoredGhost.dataset.plusSunglasses,"on");
 assert.equal(restoredGhost.style.getPropertyValue("--sl-plus-eye-color"),"#111111");
 ghostChoice(savedGhost,"sunglasses","default").click();
 assert.equal(restoredGhost.dataset.plusSunglasses,"default");
 assert.equal(restoredGhost.style.getPropertyValue("--sl-plus-eye-color"),"#111111");
 savedGhost.querySelector('[data-option-key="details.cap"][data-choice="default"]').click();
 savedGhost.querySelector(".sl-plus-apply").click();
 await wait(()=>savedGhost.querySelector(".sl-plus-apply").textContent==="Applied");
 assert.equal((await api.ownAppearance()).details.cap,"default");
 assert.equal((await api.ownAppearance()).details.sunglasses,"default");
 savedGhost.querySelector(".sl-plus-close").click();
 await wait(()=>!d.querySelector(".sl-plus-studio"));
 await api.open();d.querySelector(".is-plus .sl-plus-action").click();assert.equal((await api.ownAppearance()).active,false);
 await api.openStudio("cover");d.querySelector(".sl-plus-apply").click();await wait(()=>d.querySelector(".sl-plus-plans")?.open);assert.ok(d.querySelector(".sl-plus-studio")?.open);d.querySelector(".sl-plus-plans .sl-plus-close").click();d.querySelector(".sl-plus-studio .sl-plus-close").click();const menu=d.createElement("div");menu.innerHTML='<button data-account-action="profile">Edit</button>';d.body.append(menu);await api.attachMenu(menu,()=>{},()=>{});const menuEntry=menu.querySelector(".sl-plus-menu-entry");assert.match(menuEntry.textContent,/Explore StudyLab Plus/);assert.match(menuEntry.textContent,/Explore membership plans/);menuEntry.click();await wait(()=>d.querySelector(".sl-plus-plans")?.open);d.querySelector(".sl-plus-plans .sl-plus-close").click();
 console.log("PASS: Free draft preview, gated Apply, demo activation, retained draft, pet preview/save, reset and zero database writes.");
 }finally{w.close();}
}
async function slowStudioTest(){
 const dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"https://studylablk.netlify.app/",runScripts:"outside-only"});
 const w=dom.window,d=w.document;
 try{
  w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};
  let resolveSaved,writes=0,statusCalls=0;
  w.StudyLabAccount={ready:Promise.resolve(),getUser:()=>({id:free}),getProfile:()=>new Promise(()=>{}),client:{rpc(name){
   if(name==="studylab_plus_profile_state"&&!resolveSaved)return new Promise(resolve=>{resolveSaved=resolve;});
   if(name==="studylab_plus_status"){statusCalls++;return Promise.resolve({data:{enabled:true,active:false}});}
   if(name==="studylab_plus_save_appearance")writes++;
   return Promise.resolve({data:{active:false}});
  }}};
  w.eval(fs.readFileSync("assets/js/studylab-plus.js","utf8"));
  const opened=w.StudyLabPlus.openStudio("pet");
  const studio=d.querySelector(".sl-plus-studio");
  assert.equal(studio.open,true);
  assert.equal(statusCalls,0);
  assert.equal(studio.querySelector(".sl-plus-apply").disabled,true);
  studio.querySelector('[data-option-key="details.petModel"][data-choice="ghost"]').click();
  resolveSaved({data:{active:false}});
  await opened;
  assert.equal(studio.querySelector(".sl-plus-pet-sample").dataset.plusModel,"ghost");
  assert.equal(statusCalls,0);
  await studio.querySelector(".sl-plus-apply").onclick();
  assert.equal(d.querySelector(".sl-plus-plans").open,true);
  assert.equal(writes,0);
  console.log("PASS: Studio opens with pending account requests and Free Apply opens plans without saving.");
 }finally{w.close();}
}
(async()=>{await sqlTest();await domTest();await slowStudioTest();})().catch(e=>{console.error(e);process.exitCode=1;});
