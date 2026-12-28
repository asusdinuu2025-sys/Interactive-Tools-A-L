/* Personal manual time only. Never writes the timer, ranking or XP ledgers. */
(function(){
"use strict";
const $=id=>document.getElementById(id),subject=$("studySubject"),anchor=$("timerSection")?.querySelector(".room-session-actions"),existingOpen=$("addMissedSessionBtn");
if(!subject||(!anchor&&!existingOpen)||$("slManualOpen"))return;
const phoneLayout=document.documentElement.hasAttribute("data-sl-phone");
const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const fmt=s=>{const m=Math.max(0,Math.floor(Number(s||0)/60));return Math.floor(m/60)+"h "+(m%60)+"m";};
const day=n=>{const d=new Date(Date.now()+19800000);d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
const monday=d=>{const v=new Date(d+"T12:00:00Z");v.setUTCDate(v.getUTCDate()-(v.getUTCDay()+6)%7);return v.toISOString().slice(0,10);};
const nextWeek=d=>{const v=new Date(monday(d)+"T12:00:00Z");v.setUTCDate(v.getUTCDate()+7);return v.toISOString().slice(0,10);};
const activity={physical:"Physical class",online:"Online class",recorded:"Recorded lesson",school:"School lesson",self:"Self-study",paper:"Past paper practice",other:"Other"};
let state={days:[],sessions:[]},owner="",loaded=false,request=0,dialog=null,editorOwner="",editId=null,writing=false,historyFailed=false;
const account=()=>window.StudyLabAccount;
function current(){return account()?.getUser?.()?.id||"";}
function safeState(){return owner===current()?state:{days:[],sessions:[]};}
function sum(predicate){return safeState().days.filter(predicate).reduce((n,s)=>n+Math.max(0,Number(s.seconds)||0),0);}
function totals(d=day(0)){return {daily:sum(s=>s.local_day===d),weekly:sum(s=>s.local_day>=monday(d)&&s.local_day<nextWeek(d))};}
window.StudyRoomManual=Object.freeze({getDays:()=>safeState().days.slice(),getSessions:()=>safeState().sessions.slice(),totals,refresh});
const open=existingOpen||E("button",null,"sl-manual-open");open.id="slManualOpen";open.type="button";if(!existingOpen){open.classList.add("sl-manual-open");open.append(E("span","＋ Add Missed Study Time"),E("small","✦ Plus"));anchor.after(open);}
const unavailable="This service is temporarily disabled.",unknown="Checking service availability. Please try again.";
const note=E("div",null,"sl-manual-maintenance-note");note.id="slManualMaintenanceNote";note.setAttribute("role","status");note.setAttribute("aria-live","polite");note.hidden=true;open.after(note);open.setAttribute("aria-describedby",note.id);
let availability=null,availabilityRequest=null,noticeTimer=null;
function notifyMaintenance(message){
 clearTimeout(noticeTimer);
 note.hidden=false;
 if(note.textContent!==message)note.textContent=message;
 if(phoneLayout)note.scrollIntoView?.({block:"nearest"});
 else noticeTimer=setTimeout(()=>{note.hidden=true;},3600);
}
function applyAvailability(enabled){availability=enabled;open.setAttribute("aria-disabled",String(enabled!==true));open.classList.toggle("is-unavailable",enabled!==true);if(enabled===true){note.hidden=true;if(dialog?.open&&dialog.querySelector("[data-manual-error]")?.textContent===unavailable)showError("");}else if(dialog?.open)showError(enabled===false?unavailable:unknown);}
async function checkAvailability(){if(availabilityRequest)return availabilityRequest;availabilityRequest=Promise.resolve().then(async()=>{try{const a=account();if(!a?.client)throw Error("Account client unavailable");const result=await a.client.rpc("studylab_platform_status");const setting=Array.isArray(result.data)&&result.data.find(s=>s.feature==="manual_study");if(result.error||typeof setting?.enabled!=="boolean")throw Error("Service setting unavailable");applyAvailability(setting.enabled);return setting.enabled;}catch(_){applyAvailability(null);return null;}}).finally(()=>{availabilityRequest=null;});return availabilityRequest;}
applyAvailability(null);
function publish(){window.dispatchEvent(new Event("studylab:manual-study-updated"));if(dialog?.open){paintAllowance();paintHistory();}}
async function refresh(){
 const a=account();await a?.ready;const id=current(),version=++request;
 if(!id){if(dialog?.open&&editorOwner)dialog.close();owner="";state={days:[],sessions:[]};loaded=false;publish();return false;}
 if(owner!==id){if(dialog?.open&&editorOwner!==id)dialog.close();owner=id;state={days:[],sessions:[]};loaded=false;publish();}
 try{
  const result=await a.client.rpc("studylab_manual_study_history");
  if(version!==request||id!==current())return false;
  if(result.error)throw Error(result.error.message||"Manual study history unavailable.");
  if(!Array.isArray(result.data?.days)||!Array.isArray(result.data?.sessions))throw Error("Invalid manual study history response.");
  state=result.data;loaded=true;historyFailed=false;publish();if(dialog?.querySelector("[data-manual-error]")?.dataset.historyError==="true")showError("");return true;
 }catch(e){if(version===request&&id===current()){historyFailed=true;if(dialog?.open){paintAllowance();showError("Could not load your study history. Retry before saving.",true);}console.warn("StudyLab manual history:",e?.message||e);}return false;}
}
function showError(s,historyError=false){if(dialog){const e=dialog.querySelector("[data-manual-error]");e.textContent=s||"";e.hidden=!s;e.dataset.historyError=String(historyError);const retry=dialog.querySelector("[data-manual-retry]");if(retry)retry.hidden=!historyError;}}
function field(form,name,label,type,values){
 const wrap=E("label",label),input=E(values?"select":"input");input.name=name;input.required=true;
 if(values){for(const [v,t] of values){const option=E("option",t);option.value=v;input.append(option);}}else input.type=type;
 wrap.append(input);form.append(wrap);return input;
}
function readDraft(){
 const f=dialog.querySelector("form"),d=new FormData(f);
 const hour=String(d.get("start_hour")||""),minute=String(d.get("start_minute")||""),period=String(d.get("start_period")||"");
 const start=hour&&minute&&["AM","PM"].includes(period)?String(Number(hour)%12+(period==="PM"?12:0)).padStart(2,"0")+":"+minute:"";
 return {id:editId,subject:String(d.get("subject")||""),activity:String(d.get("activity")||""),task_name:String(d.get("task_name")||"").trim(),local_day:String(d.get("local_day")||""),start_time:start,minutes:Number(d.get("hours"))*60+Number(d.get("minutes"))};
}
const timeLabel=value=>new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Colombo",hour:"numeric",minute:"2-digit",second:"2-digit",hour12:true}).format(new Date(value));
function describeInterval(start,end){return timeLabel(start)+" – "+timeLabel(end)+" (Sri Lanka time)";}
async function explainConflict(error,draft,uid){
 const message=String(error?.message||"");
 if(/overlaps an open timer session/i.test(message))return "This period intersects an unfinished timer session. End the timer first, then choose a genuinely untracked interval. No time was added.";
 if(/overlaps a manual session/i.test(message)){
  const start=Date.parse(draft.local_day+"T"+draft.start_time+":00+05:30"),end=start+draft.minutes*60000;
  const row=safeState().sessions.find(s=>s.id!==draft.id&&Date.parse(s.started_at)<end&&Date.parse(s.ended_at)>start);
  return "This period overlaps a previously added manual session."+(row?" Recorded: "+describeInterval(row.started_at,row.ended_at)+".":"")+" Choose a different interval; no time was added.";
 }
 if(!/overlaps tracked study time/i.test(message))return message||"Unable to save study time.";
 const base="Your selected period includes time already recorded by the normal timer. Choose a genuinely untracked interval; no time was added.";
 try{
  const start=new Date(draft.local_day+"T"+draft.start_time+":00+05:30"),end=new Date(start.getTime()+draft.minutes*60000);
  const result=await account().client.from("study_room_credit_segments").select("credited_from,credited_until").eq("user_id",uid).lt("credited_from",end.toISOString()).gt("credited_until",start.toISOString()).order("credited_from",{ascending:true}).limit(1);
  if(uid!==current())return base;
  const row=!result.error&&result.data?.[0];
  if(row)return base+" A conflicting timer interval: "+describeInterval(row.credited_from,row.credited_until)+".";
 }catch(_){}
 return base;
}
function paintAllowance(){
 if(!dialog)return;const draft=readDraft(),date=draft.local_day||day(0),base=totals(date),old=safeState().sessions.find(s=>s.id===editId);
 const subtractDay=old?.local_day===date?Number(old.seconds):0,subtractWeek=old&&monday(old.local_day)===monday(date)?Number(old.seconds):0;
 const secs=Math.max(0,draft.minutes*60),daily=Math.max(0,base.daily-subtractDay),weekly=Math.max(0,base.weekly-subtractWeek);
 for(const [name,used,limit] of [["daily",daily,25200],["weekly",weekly,100800]]){
  const box=dialog.querySelector("[data-manual-limit='"+name+"']"),text=box.querySelector("span"),meter=box.querySelector("i");
  text.textContent=(loaded&&!historyFailed?fmt(used+secs):"—")+" / "+fmt(limit)+(loaded&&!historyFailed?" · "+fmt(Math.max(0,limit-used-secs))+" remaining":historyFailed?" · unavailable":" · checking history");
  meter.style.width=Math.min(100,(used+secs)/limit*100)+"%";box.classList.toggle("is-over",used+secs>limit);
 }
}
function paintHistory(){
 if(!dialog)return;const list=dialog.querySelector("[data-manual-history]");list.replaceChildren();
 const rows=safeState().sessions.filter(s=>s.local_day>=day(6)&&s.local_day<=day(0));
 if(!rows.length)list.append(E("p","No recent manual sessions.","sl-manual-muted"));
 for(const row of rows){const line=E("div",null,"sl-manual-history-row"),label=E("div");label.append(E("strong",row.subject+" · "+row.task_name),E("small",row.local_day+" · "+activity[row.activity]+" · Manual · "+fmt(row.seconds)));const actions=E("div",null,"sl-manual-history-actions");
  for(const [name,fn] of [["Edit",()=>loadEdit(row)],["Delete",()=>void remove(row)]]){const b=E("button",name);b.type="button";b.onclick=fn;actions.append(b);}line.append(label,actions);list.append(line);}
}
function loadEdit(row){
 editId=row.id;const f=dialog.querySelector("form"),picker=f.elements.subject;picker.querySelector('option[data-legacy-subject="true"]')?.remove();if(row.subject&&![...picker.options].some(o=>o.value===row.subject)){const o=new Option(row.subject,row.subject);o.hidden=true;o.dataset.legacySubject="true";picker.append(o);}for(const key of ["subject","activity","task_name","local_day"])f.elements[key].value=row[key];
 const local=new Date(new Date(row.started_at).getTime()+19800000).toISOString();const hour=Number(local.slice(11,13));f.elements.start_hour.value=String(hour%12||12);f.elements.start_minute.value=local.slice(14,16);f.elements.start_period.value=hour>=12?"PM":"AM";
 f.elements.hours.value=String(Math.floor(row.seconds/3600));f.elements.minutes.value=String(row.seconds%3600/60);dialog.querySelector("[data-manual-submit]").textContent="Save changes";dialog.querySelector("[data-manual-cancel-edit]").hidden=false;paintAllowance();showError("");
}
function clearEdit(){
 editId=null;const f=dialog.querySelector("form");f.elements.subject.querySelector('option[data-legacy-subject="true"]')?.remove();f.reset();f.elements.local_day.value=day(0);if(subject.value&&[...f.elements.subject.options].some(o=>o.value===subject.value))f.elements.subject.value=subject.value;dialog.querySelector("[data-manual-submit]").textContent="Add Missed Study Time";dialog.querySelector("[data-manual-cancel-edit]").hidden=true;paintAllowance();
}
async function remove(row){
 if(writing||editorOwner!==current()||!confirm("Delete this manual study session?"))return;
 const id=current();writing=true;try{const result=await account().client.rpc("studylab_manual_study_change",{p_action:"delete",p_data:{id:row.id}});if(id!==current())return;if(result.error)throw Error(result.error.message);if(editId===row.id)clearEdit();await refresh();showError("");}catch(e){showError(e.message);}finally{writing=false;}
}
async function submit(event){
 event.preventDefault();if(writing)return;const draft=readDraft(),id=current(),button=dialog.querySelector("[data-manual-submit]");showError("");if(editorOwner!==id){dialog.close();return;}
 // Check membership before any database write; the open form is kept below the plans dialog.
 writing=true;button.disabled=true;
 try{
  const available=await checkAvailability();if(id!==current())return;if(available!==true){showError(available===false?unavailable:unknown);return;}
  const plus=window.StudyLabPlus;if(!plus?.status||!plus?.open)throw Error("Plus is temporarily unavailable.");
  const status=await plus.status();if(id!==current())return;
  if(!status.active){await plus.open("Missed Study Time Recovery");return;}
  if(!loaded||historyFailed){if(!(await refresh())){showError("Could not load your study history. Retry before saving.",true);return;}}
  if(!draft.task_name||!draft.start_time||!Number.isInteger(draft.minutes)||draft.minutes<5||draft.minutes>420||draft.minutes%5!==0)throw Error("Enter a task, start time and duration from 5 minutes to 7 hours.");
  const result=await account().client.rpc("studylab_manual_study_change",{p_action:editId?"update":"create",p_data:draft});if(id!==current())return;
  if(result.error){if(/This service is temporarily disabled/i.test(result.error.message)){applyAvailability(false);showError(unavailable);return;}if(/Active Plus required/i.test(result.error.message)){await plus.open("Missed Study Time Recovery");return;}throw Error(await explainConflict(result.error,draft,id));}
  if(result.data?.saved!==true)throw Error("The server did not confirm the save.");clearEdit();await refresh();showError("Manual study time saved to your private report.");
 }catch(e){showError(e.message||"Unable to save study time.");}finally{writing=false;button.disabled=false;}
}
function editor(){
 if(dialog?.open)return;
 const d=E("dialog",null,"sl-manual-dialog");d.setAttribute("aria-label","Add Missed Study Time");dialog=d;editorOwner=current();editId=null;
 const header=E("header"),title=E("div");title.append(E("small","✦ STUDYLAB PLUS"),E("h2","Add Missed Study Time"));const close=E("button","×");close.type="button";close.setAttribute("aria-label","Close manual study editor");close.onclick=()=>{if(!writing)d.close();};d.addEventListener("cancel",e=>{if(writing)e.preventDefault();});header.append(title,close);
 const form=E("form");const sub=E("p","Record a completed class or study session you missed.","sl-manual-muted");const warning=E("p","Important: Manually added time does not count toward ranks, tracked total study time, live attendance, study cards, XP, levels or task-completion rewards. It only updates your private study report and manual task history.","sl-manual-warning");
 const subjects=[["","Select subject"],...Array.from(subject.options).filter(o=>o.value&&!o.dataset.legacySubject).map(o=>[o.value,o.text])];
 field(form,"subject","Subject","",subjects);field(form,"activity","Activity type","",Object.entries(activity));const task=field(form,"task_name","Task / lesson name","text");task.maxLength=120;
 const date=field(form,"local_day","Study date (Sri Lanka)","date");date.min=day(6);date.max=day(0);date.value=day(0);const time=E("fieldset",null,"sl-manual-start-time");time.append(E("legend","Session start time (Sri Lanka)"));field(time,"start_hour","Hour","",[["","Hour"],...Array.from({length:12},(_,i)=>[String(i+1),String(i+1)])]);field(time,"start_minute","Minute","",[["","Minute"],...Array.from({length:60},(_,i)=>[String(i).padStart(2,"0"),String(i).padStart(2,"0")])]);field(time,"start_period","AM / PM","",[["","AM / PM"],["AM","AM"],["PM","PM"]]);form.append(time);
 field(form,"hours","Hours","",Array.from({length:8},(_,i)=>[String(i),String(i)]));field(form,"minutes","Minutes","",Array.from({length:12},(_,i)=>[String(i*5),String(i*5)]));
 for(const [key,label] of [["daily","Daily manual allowance"],["weekly","Weekly manual allowance"]]){const box=E("div",null,"sl-manual-limit");box.dataset.manualLimit=key;const meter=E("div",null,"sl-manual-bar");meter.append(E("i",null,"sl-manual-added"));box.append(E("strong",label),E("span"),meter);form.append(box);}
 const error=E("p",null,"sl-manual-status");error.dataset.manualError="";error.setAttribute("role","status");error.hidden=true;form.append(error);const retry=E("button","Retry loading history","sl-manual-retry");retry.type="button";retry.dataset.manualRetry="";retry.hidden=true;retry.onclick=()=>void refresh();form.append(retry);
 const actions=E("div",null,"sl-manual-actions"),save=E("button","Add Missed Study Time","sl-manual-primary"),cancel=E("button","Cancel edit");save.type="submit";save.dataset.manualSubmit="";cancel.type="button";cancel.dataset.manualCancelEdit="";cancel.hidden=true;cancel.onclick=clearEdit;actions.append(cancel,save);form.append(actions);
 form.addEventListener("input",paintAllowance);form.addEventListener("change",paintAllowance);form.addEventListener("submit",submit);
 const list=E("div",null,"sl-manual-history");list.dataset.manualHistory="";d.append(header,sub,warning,form,E("h3","Recent manual sessions"),list,E("p","Entries can be edited or deleted within the last seven calendar days. Split sessions at midnight.","sl-manual-muted"));document.body.append(d);
 d.addEventListener("close",()=>{if(dialog===d)dialog=null;d.remove();},{once:true});d.showModal();clearEdit();paintHistory();void refresh();
}
open.onclick=async()=>{if(availability===false&&note.hidden)notifyMaintenance(unavailable);const available=await checkAvailability();if(available===true){note.hidden=true;editor();}else notifyMaintenance(available===false?unavailable:unknown);};
window.addEventListener("online",()=>{void checkAvailability();void refresh();});window.addEventListener("focus",()=>{if(!document.hidden){void checkAvailability();void refresh();}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)void checkAvailability();});
// Low-frequency status check only while visible; save always rechecks and the database is authoritative.
setInterval(()=>{if(!document.hidden)void checkAvailability();},60000);
void checkAvailability();
document.addEventListener("studylab:plus-changed",()=>{if(dialog?.open)void refresh();});
void refresh();
})();
