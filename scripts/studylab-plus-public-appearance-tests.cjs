"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const plusId="10000000-0000-4000-8000-000000000002";
const freeId="10000000-0000-4000-8000-000000000003";
const guestId="10000000-0000-4000-8000-000000000004";
const cosmetics={active:true,cover:"galaxy",frame:"#abcdef",effect:"aurora",bubble:"mint",pattern:"science",cardPattern:"books",cardGlow:"halo",chatFont:"italic",rankDailyColor:"#a78bfa",rankWeeklyColor:"#22d3ee",rankPattern:"science"};
async function check(viewer,anonymous){
 const roomHead=fs.readFileSync("study-room.html","utf8").match(/<head>[\s\S]*?<\/head>/i)[0];
 const dom=new JSDOM("<!doctype html><html>"+roomHead+"<body></body></html>",{url:"https://studylablk.netlify.app/study-room.html",runScripts:"outside-only"});
 const w=dom.window,d=w.document;let reads=0;
 const wait=async fn=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error("Shared cosmetic state was never rendered");};
 try{
  w.StudyLabAccount={ready:Promise.resolve(),getUser:()=>({id:viewer,is_anonymous:anonymous}),client:{
   rpc:async name=>{if(name==="studylab_plus_public_styles"){reads++;return {data:{[plusId]:cosmetics}};}if(name==="studylab_plus_profile_state")return {data:cosmetics};return {error:{message:"No state mutation supported"}};},
   auth:{onAuthStateChange(){}}
  }};
  w.eval(fs.readFileSync("assets/js/studylab-plus.js","utf8"));
  const api=w.StudyLabPlus;
  assert.ok(d.head.querySelector('link[href*=studylab-plus-ranks]'),
   "The Study Room declares the rank styles in its first render");
  const panel=d.createElement("section");
  panel.className="sl-pv-dialog";
  panel.innerHTML='<div class="sl-pv-cover"><div class="sl-pv-avatar"></div><h2>Student</h2></div><div class="sl-pv-actions"></div>';
  d.body.append(panel);
  const cover=panel.querySelector(".sl-pv-cover"),photo=cover.querySelector(".sl-pv-avatar");
  await api.refreshProfile(panel,photo,cover.querySelector("h2"),plusId,false,()=>true);
  assert.equal(cover.dataset.plusCover,"galaxy");
  assert.equal(panel.dataset.plusCover,undefined);
  assert.equal(panel.querySelector(".sl-pv-actions").dataset.plusCover,undefined);
  api.clearProfile(panel,photo);
  assert.equal(cover.dataset.plusCover,undefined);
  assert.equal(cover.querySelector(".sl-plus-floats"),null);
  const card=d.createElement("article");card.className="room-person-card";
  card.innerHTML='<div class="room-avatar"></div><div class="room-person-card-name">Student</div>';
  d.body.append(card);api.decorateName(card.querySelector(".room-person-card-name"),plusId);
  assert.equal(card.dataset.plusAppearancePending,"true");
  await wait(()=>card.dataset.plusCover==="sky-lagoon"&&card.querySelector(".room-avatar").dataset.plusFrame==="violet");
  assert.equal(card.dataset.plusAppearancePending,undefined);
  assert.equal(card.querySelector(".room-avatar").dataset.plusActive,"true");
  assert.equal(card.querySelector(".room-avatar").style.getPropertyValue("--sl-plus-ring"),"");
  assert.equal(card.dataset.plusCardGlow,"none");assert.equal(card.dataset.plusMotifs,"none");
  assert.ok(card.querySelector(".sl-plus-inline-badge"));
  for(const [period,color] of [["daily","#a78bfa"],["weekly","#22d3ee"]]){
   const rank=d.createElement("article");rank.className="room-rank";rank.dataset.plusRankPeriod=period;
   rank.innerHTML='<div class="room-avatar"></div><div class="room-rank-info"><strong>Student</strong></div>';
   d.body.append(rank);api.decorateName(rank.querySelector("strong"),plusId);
   assert.equal(rank.dataset.plusRankColor,undefined);
   assert.equal(rank.style.getPropertyValue("--sl-plus-rank-color"),"");
   assert.equal(rank.dataset.plusMotifs,"science");
   assert.equal(rank.querySelectorAll(".sl-plus-floats svg").length,6);
   assert.equal(rank.querySelector(".room-avatar").dataset.plusActive,"true");
  }
  const msg=d.createElement("article");msg.className="study-chat-message";
  msg.innerHTML='<span class="study-chat-message-avatar"></span><span class="study-chat-message-name">Student</span><p class="study-chat-message-text">Hello</p>';
  d.body.append(msg);api.decorateName(msg.querySelector(".study-chat-message-name"),plusId);
  assert.equal(msg.dataset.plusBubble,"mint");assert.equal(msg.dataset.plusChatFont,"italic");
  assert.equal(msg.querySelector(".study-chat-message-avatar").dataset.plusFrame,"violet");
  const freeRank=d.createElement("article");freeRank.className="room-rank";freeRank.dataset.plusRankPeriod="daily";
  freeRank.innerHTML='<div class="room-avatar"></div><div class="room-rank-info"><strong>Free</strong></div>';
  d.body.append(freeRank);api.decorateName(freeRank.querySelector("strong"),freeId);
  await wait(()=>reads>=2);
  const now=w.Date.now.bind(w.Date);
  w.Date.now=()=>now()+31*60*1000;
  api.decorateName(card.querySelector(".room-person-card-name"),plusId);
  assert.equal(card.dataset.plusCover,"sky-lagoon");
  assert.equal(card.dataset.plusAppearancePending,undefined);
  await wait(()=>reads>=3);
  assert.equal(freeRank.dataset.plusRankColor,undefined);
  assert.equal(freeRank.querySelector(".room-avatar").dataset.plusActive,"false");
  assert.equal(freeRank.querySelector(".sl-plus-inline-badge"),null);
 }finally{w.close();}
}
(async()=>{await check(freeId,false);await check(guestId,true);console.log("PASS: other students and authenticated guests see Plus chat, cards, rings and daily/weekly ranking cosmetics; Free appearance preserved.");})().catch(e=>{console.error(e);process.exitCode=1;});
