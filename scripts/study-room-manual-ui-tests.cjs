const assert=require("node:assert/strict"),fs=require("node:fs"),{JSDOM}=require("jsdom");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const dom=new JSDOM('<!doctype html><html><body class="study-room-page" data-room-theme="midnight-blue"><section id="timerSection"><select id="studySubject"><option>Physics</option><option>Chemistry</option></select><div class="room-session-actions"></div></section></body></html>',{url:"https://studylablk.netlify.app/study-room.html",runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document;let active=false,planCalls=0,writes=[],uid="free",history={days:[],sessions:[]},historyError=false;
 try{
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");this.dispatchEvent(new w.Event("close"));};
 w.StudyLabAccount={ready:Promise.resolve(),getUser:()=>({id:uid}),client:{rpc:async(name,args)=>{
  if(name==="studylab_manual_study_history")return historyError?{error:{message:"PGRST202 schema cache"}}:{data:history,error:null};
  assert.equal(name,"studylab_manual_study_change");writes.push(args);return {data:{saved:true,id:"test"},error:null};
 }}};
 w.StudyLabPlus={status:async()=>({active}),open:async(feature)=>{assert.equal(feature,"Missed Study Time Recovery");planCalls++;}};
 w.StudyRoomTimer={getState:()=>({todaySeconds:3600,weekSeconds:7200})};
 w.eval(fs.readFileSync("assets/js/study-room-manual.js","utf8"));await wait(10);
 assert.match(d.querySelector("#slManualOpen").textContent,/Add Missed Study Time/);d.querySelector("#slManualOpen").click();await wait(10);
 const dialog=d.querySelector(".sl-manual-dialog"),form=dialog.querySelector("form");
 assert.equal(dialog.open,true);form.elements.subject.value="Physics";form.elements.task_name.value="My missed class";form.elements.start_time.value="01:00";form.elements.hours.value="2";form.elements.minutes.value="5";form.elements.hours.dispatchEvent(new w.Event("change",{bubbles:true}));
 assert.match(dialog.querySelector("[data-manual-limit=daily]").textContent,/2h 5m/);
 form.dispatchEvent(new w.Event("submit",{cancelable:true}));await wait(15);
 assert.equal(planCalls,1);assert.equal(writes.length,0);assert.equal(form.elements.task_name.value,"My missed class");assert.equal(form.elements.hours.value,"2");
 historyError=true;await w.StudyRoomManual.refresh();assert.match(dialog.querySelector("[data-manual-error]").textContent,/Retry before saving/);assert.ok(!dialog.querySelector("[data-manual-error]").textContent.includes("schema cache"));assert.equal(dialog.querySelector("[data-manual-retry]").hidden,false);historyError=false;await w.StudyRoomManual.refresh();assert.equal(dialog.querySelector("[data-manual-error]").hidden,true);
 const localDay=form.elements.local_day.value;
 active=true;history={days:[{local_day:localDay,subject:"Physics",seconds:7500}],sessions:[{id:"test",local_day:localDay,subject:"Physics",activity:"physical",task_name:"My missed class",started_at:localDay+"T01:00:00+05:30",ended_at:localDay+"T03:05:00+05:30",seconds:7500}]};
 form.dispatchEvent(new w.Event("submit",{cancelable:true}));await wait(15);
 assert.equal(writes.length,1);assert.equal(writes[0].p_data.minutes,125);assert.equal(writes[0].p_action,"create");assert.equal(w.StudyRoomManual.totals().daily,7500);
 assert.match(dialog.querySelector("[data-manual-history]").textContent,/Manual/);assert.match(d.querySelector(".sl-manual-personal").textContent,/3h 5m/);
 uid="other";history={days:[],sessions:[]};await w.StudyRoomManual.refresh();assert.equal(w.StudyRoomManual.totals().daily,0);assert.equal(d.querySelector(".sl-manual-dialog"),null);
 const css=fs.readFileSync("assets/css/study-room-manual.css","utf8");assert.match(css,/var\(--room-text/);assert.match(css,/var\(--room-menu-bg/);assert.match(css,/scrollbar-color:var\(--manual-ink\) var\(--manual-bg\)/);assert.match(css,/@media\(max-width:480px\)/);
 console.log("PASS: Free draft preserved on plan gate, no Free write, Plus save, personal totals, account isolation and responsive theme tokens.");
 }finally{w.close();}})().catch(e=>{console.error(e);process.exitCode=1});
