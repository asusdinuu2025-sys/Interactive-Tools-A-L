const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const read=p=>fs.readFileSync(p,"utf8");
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
for(const phone of [false,true]) test("Top three crowns follow daily, weekly and batch ranks on "+(phone?"phone":"wide layout"),async()=>{
 const dom=new JSDOM(read("study-room.html"),{url:"https://studylab.invalid/study-room.html",runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document;
 try{
 if(phone)d.documentElement.dataset.slPhone="true";
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const monday=new Date(today+"T00:00:00Z");monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
 const week=monday.toISOString().slice(0,10),future=new Date(Date.now()+60000).toISOString();
 const person=(id,name,gender,daily,weekly,active=true)=>({user_id:id,display_name:name,gender,subject:"Physics",today_seconds:daily,today_date:today,week_seconds:weekly,week_start:week,is_studying:active,last_heartbeat_at:active?future:null});
 let rows=[person("a","Asha","female",9000,10000),person("b","Bimal","male",8000,13000),person("c","C","unknown",7000,14000),person("d","D","male",6000,11000),person("e","E","female",0,0),person("own","Student","male",0,0,false)];
 const writes=[];
 Object.assign(w,{STUDYLAB_SUPABASE_URL:"https://studylab.invalid",STUDYLAB_SUPABASE_ANON_KEY:"fixture",supabase:{},StudyLabAccount:{
 ready:Promise.resolve(),getUser:()=>({id:"own"}),getProfile:async()=>({display_name:"Student",profile_completed_at:today,school:"Test School",phone:"0000000000",exam_year:2027,study_stream:"Physical Science",gender:"male"}),
 client:{auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},rpc:async name=>{if(name==="studylab_own_batch_room_members")return {data:{year:2027,members:["b","d","e"]}};writes.push(name);return {data:true};},from:table=>({select:()=>table==="study_room_live"?Promise.resolve({data:rows}):{limit:async()=>({data:[]})}}),channel:()=>({on(){return this;},subscribe(){}})}
 }});
 w.eval(read("assets/js/studylab-avatar-icon.js"));w.eval(read("assets/js/study-room-realtime.js"));await pause();
 const card=id=>d.querySelector('.room-person-card[data-user-id="'+id+'"]');
 const rank=id=>d.querySelector('.room-rank[data-user-id="'+id+'"]');
 const crown=node=>node.querySelector(".room-avatar").dataset.slrCrown;
 const shape=node=>node.querySelector(".room-avatar").dataset.slrCrownShape;
 assert.deepEqual(["a","b","c","d","e"].map(id=>crown(card(id))),["gold","silver","bronze",undefined,undefined]);
 assert.deepEqual(["a","b","c"].map(id=>shape(card(id))),["queen","king","neutral"]);
 assert.equal(card("a").querySelector(".room-avatar").dataset.gender,"female");
 assert.equal(card("b").querySelector(".room-person-card-rank").dataset.slrMedal,"silver");
 assert.deepEqual(["a","b","c","d","e"].map(id=>crown(rank(id))),["gold","silver","bronze",undefined,undefined]);
 d.getElementById("weeklyBoardTab").click();
 assert.deepEqual(["c","b","d","a"].map(id=>crown(rank(id))),["gold","silver","bronze",undefined]);
 assert.equal(crown(card("a")),"gold","attendance remains daily");
 d.getElementById("batchBoardTab").click();await pause();
 assert.deepEqual(["b","d","e"].map(id=>crown(rank(id))),["gold","silver",undefined]);
 assert.equal(rank("c"),null);
 d.getElementById("islandBoardTab").click();d.getElementById("dailyBoardTab").click();
 const original=card("a");const avatar=original.querySelector(".room-avatar");avatar.dataset.plusFrame="violet";
 rows=rows.map(row=>row.user_id==="a"?{...row,today_seconds:1}:row);
 w.dispatchEvent(new w.Event("online"));await pause();
 assert.equal(card("a"),original);assert.equal(crown(card("a")),undefined);
 assert.equal(avatar.classList.contains("slr-crown-avatar"),false);
 assert.equal(avatar.dataset.plusFrame,"violet");assert.equal(crown(rank("a")),undefined);
 assert.deepEqual(["b","c","d"].map(id=>crown(card(id))),["gold","silver","bronze"]);
 assert.deepEqual(writes,["study_room_ensure_profile","study_room_record_visit"]);
 }finally{dom.window.close();}
});
test("Metal sprite and compact crown CSS preserve ring and card geometry",()=>{
 const svg=read("assets/images/study-room/metallic-crowns.svg");
 const xml=new JSDOM(svg,{contentType:"image/svg+xml"});
 try{assert.equal(xml.window.document.querySelectorAll("g").length,6);assert.equal(xml.window.document.querySelectorAll("linearGradient").length,9);}finally{xml.window.close();}
 const css=read("assets/css/study-room-illustrated-glass.css");
 assert.match(css,/background-size:300% 200%/);assert.match(css,/width:24px;height:18px/);
 assert.match(css,/width:18px;height:13.5px/);assert.doesNotMatch(css,/content:attr\(data-slr-crown\)/);
 assert.match(css,/pointer-events:none/);
});
