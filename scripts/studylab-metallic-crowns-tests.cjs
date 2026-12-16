const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const read=p=>fs.readFileSync(p,"utf8");
const pause=()=>new Promise(resolve=>setTimeout(resolve,25));
for(const phone of [false,true]) test("Top three metallic numbers follow daily, weekly and batch ranks on "+(phone?"phone":"wide layout"),async()=>{
 const dom=new JSDOM(read("study-room.html"),{url:"https://studylab.invalid/study-room.html",runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document;
 try{
 if(phone)d.documentElement.dataset.slPhone="true";
 let intersection,animations=[];
 w.IntersectionObserver=class {constructor(callback){intersection=callback;}observe(){}disconnect(){}};
 w.matchMedia=()=>({matches:false});
 w.Element.prototype.animate=function(frames,options){animations.push({node:this,frames,options});return {cancel(){}};};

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
 w.eval(read("assets/js/studylab-avatar-icon.js"));w.eval(read("assets/js/study-room-realtime.js"));
 assert.equal(d.getElementById("leaderboardList").getAttribute("aria-busy"),"true");
 assert.equal(d.querySelectorAll("#leaderboardList .sl-room-skeleton").length,4);
 assert.equal(d.querySelectorAll("#peopleGrid .sl-room-skeleton").length,2);
 await pause();
 assert.equal(d.getElementById("leaderboardList").hasAttribute("aria-busy"),false);
 assert.equal(d.querySelectorAll("[data-sl-room-skeleton]").length,0);

 const card=id=>d.querySelector('.room-person-card[data-user-id="'+id+'"]');
 const rank=id=>d.querySelector('.room-rank[data-user-id="'+id+'"]');
 const rankMetal=node=>node.querySelector(".room-avatar").dataset.slrMedal;
 const rankText=node=>node.querySelector(".room-avatar").dataset.slrRank;
 const movement=id=>rank(id).querySelector(".slr-rank-movement");
 const directions=ids=>ids.map(id=>movement(id).dataset.direction);
 assert.deepEqual(directions(["a","b","c","d","e"]),["steady","steady","steady","steady","steady"]);
 assert.equal(movement("a").textContent,"–");

 assert.deepEqual(["a","b","c","d","e"].map(id=>rankMetal(card(id))),["gold","silver","bronze",undefined,undefined]);
 assert.deepEqual(["a","b","c"].map(id=>rankText(card(id))),["#1","#2","#3"]);
 assert.equal(card("a").querySelector(".room-avatar").dataset.gender,"female");
 assert.equal(card("b").querySelector(".room-person-card-rank").hasAttribute("data-slr-rank-replaced"),true);
 assert.equal(rank("b").querySelector(".room-rank-number").hasAttribute("data-slr-rank-replaced"),true);
 assert.equal(card("d").querySelector(".room-person-card-rank").hasAttribute("data-slr-rank-replaced"),false);
 assert.deepEqual(["a","b","c","d","e"].map(id=>rankMetal(rank(id))),["gold","silver","bronze",undefined,undefined]);
 d.getElementById("weeklyBoardTab").click();
 assert.deepEqual(["c","b","d","a"].map(id=>rankMetal(rank(id))),["gold","silver","bronze",undefined]);
 assert.deepEqual(directions(["a","b","c","d"]),["steady","steady","steady","steady"],"weekly starts with its own baseline");
 assert.equal(rankMetal(card("a")),"gold","attendance remains daily");
 d.getElementById("batchBoardTab").click();await pause();
 assert.deepEqual(["b","d","e"].map(id=>rankMetal(rank(id))),["gold","silver",undefined]);
 assert.equal(rank("c"),null);
 assert.deepEqual(directions(["b","d","e"]),["steady","steady","steady"],"batch starts with its own baseline");
 d.getElementById("islandBoardTab").click();d.getElementById("dailyBoardTab").click();
 const original=card("a");const avatar=original.querySelector(".room-avatar");avatar.dataset.plusFrame="violet";
 rows=rows.map(row=>row.user_id==="a"?{...row,today_seconds:1}:row);
 w.dispatchEvent(new w.Event("online"));await pause();
 assert.equal(card("a"),original);assert.equal(rankMetal(card("a")),undefined);
 assert.equal(avatar.classList.contains("slr-metal-rank-avatar"),false);
 assert.equal(avatar.dataset.plusFrame,"violet");assert.equal(rankMetal(rank("a")),undefined);
 assert.equal(rankText(card("a")),undefined);assert.equal(card("a").querySelector(".room-person-card-rank").hasAttribute("data-slr-rank-replaced"),false);
 assert.equal(rank("a").querySelector(".room-rank-number").hasAttribute("data-slr-rank-replaced"),false);
 assert.deepEqual(["b","c","d"].map(id=>rankMetal(card(id))),["gold","silver","bronze"]);
 assert.deepEqual(directions(["a","b","c","d","e"]),["down","up","up","up","steady"]);
 assert.equal(movement("a").textContent,"↓3");
 assert.equal(movement("b").textContent,"↑1");
 assert.match(movement("b").getAttribute("aria-label"),/Moved up 1 place/);
 // Ordinary UI repaint and an unchanged fresh observation must not erase
 // the last observed movement. It remains until that user's position changes.
 d.getElementById("dailyBoardTab").click();
 assert.deepEqual(directions(["a","b","c","d","e"]),["down","up","up","up","steady"]);
 w.dispatchEvent(new w.Event("online"));await pause();
 assert.deepEqual(directions(["a","b","c","d","e"]),["down","up","up","up","steady"]);
 d.getElementById("weeklyBoardTab").click();
 assert.deepEqual(directions(["a","b","c","d"]),["steady","steady","steady","steady"],"daily movement never leaks into weekly");
 d.getElementById("batchBoardTab").click();await pause();
 d.getElementById("dailyBoardTab").click();
 assert.deepEqual(directions(["b","d","e"]),["steady","steady","steady"],"batch daily first observation");
 d.getElementById("islandBoardTab").click();
 // Offscreen data refresh must preserve the previously seen order.
 const board=d.getElementById("leaderboardList");
 const rect=(top,height)=>({top,bottom:top+height,height,width:400,left:0,right:400});
 board.getBoundingClientRect=()=>rect(0,400);
 for(const row of board.querySelectorAll(".room-rank"))row.getBoundingClientRect=()=>rect([...board.children].indexOf(row)*50,50);
 intersection([{isIntersecting:false}]);animations=[];
 rows=rows.map(row=>row.user_id==="a"?{...row,today_seconds:20000}:row);
 w.dispatchEvent(new w.Event("online"));await pause();
 assert.equal(board.firstElementChild.dataset.userId,"b");
 assert.equal(animations.length,0);
 intersection([{isIntersecting:true}]);
 assert.equal(board.firstElementChild.dataset.userId,"a");
 assert.equal(movement("a").textContent,"↑3");
 assert.ok(animations.some(item=>item.node.dataset.userId==="a"&&item.options.duration===180));
 // Midnight resets daily comparison even if the order changes.
 const RealDate=w.Date;
 const nextDay=new RealDate(RealDate.now()+86400000);
 const nextKey=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"}).format(nextDay);
 w.Date=class extends RealDate {constructor(...args){super(...(args.length?args:[nextDay.getTime()]));}static now(){return nextDay.getTime();}};
 rows=rows.map(row=>({...row,today_date:nextKey,today_seconds:row.user_id==="d"?80000:row.today_seconds,last_heartbeat_at:null,is_studying:false}));
 w.dispatchEvent(new w.Event("online"));await pause();
 assert.deepEqual(directions(["a","b","c","d","e"]),["steady","steady","steady","steady","steady"],"midnight starts a new baseline");

 assert.deepEqual(writes,["study_room_ensure_profile","study_room_record_visit"]);
 }finally{dom.window.close();}
});
test("Approved metallic text styles contain no crown artwork or visible badge",()=>{
 const css=read("assets/css/study-room-illustrated-glass.css");
 assert.match(css,/content:attr\(data-slr-rank\)!important/);
 assert.match(css,/left:-9px;top:-9px/);
 assert.match(css,/font:800 20px\/1 Arial,sans-serif;letter-spacing:-1px/);
 assert.match(css,/--slr-metal-hi:#fff0b2;--slr-metal-mid:#c99b42;--slr-metal-low:#966b21/);
 assert.match(css,/--slr-metal-hi:#ffffff;--slr-metal-mid:#bcc6d3;--slr-metal-low:#758296/);
 assert.match(css,/--slr-metal-hi:#ffe0bf;--slr-metal-mid:#c38b63;--slr-metal-low:#905234/);
 assert.match(css,/background-clip:text/);
 assert.match(css,/border:0;border-radius:0;box-shadow:none/);
 assert.doesNotMatch(css,/metallic-crowns\.svg|content:attr\(data-slr-crown\)/);
 assert.match(read("assets/css/studylab-plus.css"),/not\(\.slr-metal-rank-avatar\)::after/);
 assert.match(css,/pointer-events:none/);
 assert.match(css,/text-shadow:none!important;filter:none!important/);
 assert.match(css,/\.room-rank-number\[data-slr-rank-replaced\]\s*\{\s*display:none!important/);
 assert.equal(fs.existsSync("assets/images/study-room/metallic-crowns.svg"),false);
});

test("Rank movement uses browser state and reduced-motion-aware bounded animation",()=>{
 const js=read("assets/js/study-room-realtime.js"),css=read("assets/css/study-room-illustrated-glass.css");
 const movement=js.slice(js.indexOf("const rankMovementSnapshots"),js.indexOf("function renderBoard()"));
 assert.match(movement,/rankMovementSnapshots=new Map|rankMovementSnapshots = new Map/);
 assert.doesNotMatch(movement,/\.rpc\(|\.from\(|fetch\(|localStorage/);
 assert.match(movement,/sessionStorage/,"rank observations survive a page reload within the same tab");
 assert.match(movement,/prefers-reduced-motion: reduce/);
 assert.match(movement,/previous\.size >= 24/);
 assert.match(css,/\.slr-rank-movement\[data-direction="up"\]/);
 assert.match(css,/\.slr-rank-movement\[data-direction="down"\]/);
});
