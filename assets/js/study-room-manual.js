/* Personal manual time only. Never writes the timer, ranking or XP ledgers. */
(function(){
"use strict";
const $=id=>document.getElementById(id),subject=$("studySubject"),anchor=$("timerSection")?.querySelector(".room-session-actions");
if(!subject||!anchor||$("slManualOpen"))return;
const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const fmt=s=>{const m=Math.max(0,Math.floor(Number(s||0)/60));return Math.floor(m/60)+"h "+(m%60)+"m";};
const day=n=>{const d=new Date(Date.now()+19800000);d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
const monday=d=>{const v=new Date(d+"T12:00:00Z");v.setUTCDate(v.getUTCDate()-(v.getUTCDay()+6)%7);return v.toISOString().slice(0,10);};
const nextWeek=d=>{const v=new Date(monday(d)+"T12:00:00Z");v.setUTCDate(v.getUTCDate()+7);return v.toISOString().slice(0,10);};
const activity={physical:"Physical class",online:"Online class",recorded:"Recorded lesson",school:"School lesson",self:"Self-study",paper:"Past paper practice",other:"Other"};
let state={days:[],sessions:[]},owner="",loaded=false,request=0,dialog=null,editorOwner="",editId=null,lastTimer=null,writing=false,historyFailed=false;
const account=()=>window.StudyLabAccount;
function current(){return account()?.getUser?.()?.id||"";}
function safeState(){return owner===current()?state:{days:[],sessions:[]};}
function sum(predicate){return safeState().days.filter(predicate).reduce((n,s)=>n+Math.max(0,Number(s.seconds)||0),0);}
function totals(d=day(0)){return {daily:sum(s=>s.local_day===d),weekly:sum(s=>s.local_day>=monday(d)&&s.local_day<nextWeek(d))};}
window.StudyRoomManual=Object.freeze({getDays:()=>safeState().days.slice(),getSessions:()=>safeState().sessions.slice(),totals,refresh});
const open=E("button",null,"sl-manual-open");open.id="slManualOpen";open.type="button";open.append(E("span","＋ Add Missed Study Time"),E("small","✦ Plus"));anchor.after(open);
const progress=E("section",null,"sl-manual-personal");progress.setAttribute("aria-label","Personal study progress");
const progressTitle=E("strong","Personal study progress"),dailyText=E("p"),weeklyText=E("p"),bar=E("div",null,"sl-manual-bar"),tracked=E("i",null,"sl-manual-tracked"),manual=E("i",null,"sl-manual-added");
bar.append(tracked,manual);progress.append(progressTitle,dailyText,weeklyText,bar,E("small","Weekly personal focus · solid: tracked · striped: manual. Manual time never earns XP or ranks."));open.after(progress);
function paintProgress(){
 const own=totals(),t=lastTimer||{};const td=Math.max(0,Number(t.todaySeconds)||0)+Math.max(0,Number(t.pendingTodaySeconds)||0),tw=Math.max(0,Number(t.weekSeconds)||0)+Math.max(0,Number(t.pendingWeekSeconds)||0);
 dailyText.textContent="Today: "+fmt(td+own.daily)+" · "+fmt(own.daily)+" manual";
 weeklyText.textContent="This week: "+fmt(tw+own.weekly)+" · "+fmt(own.weekly)+" manual";
 const max=Math.max(25200,tw+own.weekly);tracked.style.width=(tw/max*100)+"%";manual.style.width=(own.weekly/max*100)+"%";
 progress.hidden=!own.daily&&!own.weekly;
}
window.addEventListener("studylab:study-room-timer",e=>{lastTimer=e.detail;paintProgress();});
lastTimer=window.StudyRoomTimer?.getState?.()||null;paintProgress();
function publish(){paintProgress();window.dispatchEvent(new Event("studylab:manual-study-updated"));if(dialog?.open){paintAllowance();paintHistory();}}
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
function readDraft(){const f=dialog.querySelector("form"),d=new FormData(f);return {id:editId,subject:String(d.get("subject")||""),activity:String(d.get("activity")||""),task_name:String(d.get("task_name")||"").trim(),local_day:String(d.get("local_day")||""),start_time:String(d.get("start_time")||""),minutes:Number(d.get("hours"))*60+Number(d.get("minutes"))};}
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
 editId=row.id;const f=dialog.querySelector("form");for(const key of ["subject","activity","task_name","local_day"])f.elements[key].value=row[key];
 const local=new Date(new Date(row.started_at).getTime()+19800000).toISOString();f.elements.start_time.value=local.slice(11,16);
 f.elements.hours.value=String(Math.floor(row.seconds/3600));f.elements.minutes.value=String(row.seconds%3600/60);dialog.querySelector("[data-manual-submit]").textContent="Save changes";dialog.querySelector("[data-manual-cancel-edit]").hidden=false;paintAllowance();showError("");
}
function clearEdit(){
 editId=null;const f=dialog.querySelector("form");f.reset();f.elements.local_day.value=day(0);if(subject.value)f.elements.subject.value=subject.value;dialog.querySelector("[data-manual-submit]").textContent="Add Missed Study Time";dialog.querySelector("[data-manual-cancel-edit]").hidden=true;paintAllowance();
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
  const plus=window.StudyLabPlus;if(!plus?.status||!plus?.open)throw Error("Plus is temporarily unavailable.");
  const status=await plus.status();if(id!==current())return;
  if(!status.active){await plus.open("Missed Study Time Recovery");return;}
  if(!loaded||historyFailed){if(!(await refresh())){showError("Could not load your study history. Retry before saving.",true);return;}}
  if(!draft.task_name||!Number.isInteger(draft.minutes)||draft.minutes<5||draft.minutes>420||draft.minutes%5!==0)throw Error("Enter a task and 5 minutes to 7 hours.");
  const result=await account().client.rpc("studylab_manual_study_change",{p_action:editId?"update":"create",p_data:draft});if(id!==current())return;
  if(result.error){if(/Active Plus required/i.test(result.error.message)){await plus.open("Missed Study Time Recovery");return;}throw Error(result.error.message);}
  if(result.data?.saved!==true)throw Error("The server did not confirm the save.");clearEdit();await refresh();showError("Manual study time saved to your personal progress.");
 }catch(e){showError(e.message||"Unable to save study time.");}finally{writing=false;button.disabled=false;}
}
function editor(){
 if(dialog?.open)return;
 const d=E("dialog",null,"sl-manual-dialog");d.setAttribute("aria-label","Add Missed Study Time");dialog=d;editorOwner=current();editId=null;
 const header=E("header"),title=E("div");title.append(E("small","✦ STUDYLAB PLUS"),E("h2","Add Missed Study Time"));const close=E("button","×");close.type="button";close.setAttribute("aria-label","Close manual study editor");close.onclick=()=>{if(!writing)d.close();};d.addEventListener("cancel",e=>{if(writing)e.preventDefault();});header.append(title,close);
 const form=E("form");const sub=E("p","Record a completed class or study session you missed. Only personal progress is affected.","sl-manual-muted");
 const subjects=[["","Select subject"],...Array.from(subject.options).filter(o=>o.value).map(o=>[o.value,o.text])];
 field(form,"subject","Subject","",subjects);field(form,"activity","Activity type","",Object.entries(activity));const task=field(form,"task_name","Task / lesson name","text");task.maxLength=120;
 const date=field(form,"local_day","Study date (Sri Lanka)","date");date.min=day(6);date.max=day(0);date.value=day(0);field(form,"start_time","Session start time (Sri Lanka)","time");
 field(form,"hours","Hours","",Array.from({length:8},(_,i)=>[String(i),String(i)]));field(form,"minutes","Minutes","",Array.from({length:12},(_,i)=>[String(i*5),String(i*5)]));
 for(const [key,label] of [["daily","Daily manual allowance"],["weekly","Weekly manual allowance"]]){const box=E("div",null,"sl-manual-limit");box.dataset.manualLimit=key;const meter=E("div",null,"sl-manual-bar");meter.append(E("i",null,"sl-manual-added"));box.append(E("strong",label),E("span"),meter);form.append(box);}
 const error=E("p",null,"sl-manual-status");error.dataset.manualError="";error.setAttribute("role","status");error.hidden=true;form.append(error);const retry=E("button","Retry loading history","sl-manual-retry");retry.type="button";retry.dataset.manualRetry="";retry.hidden=true;retry.onclick=()=>void refresh();form.append(retry);
 const actions=E("div",null,"sl-manual-actions"),save=E("button","Add Missed Study Time","sl-manual-primary"),cancel=E("button","Cancel edit");save.type="submit";save.dataset.manualSubmit="";cancel.type="button";cancel.dataset.manualCancelEdit="";cancel.hidden=true;cancel.onclick=clearEdit;actions.append(cancel,save);form.append(actions);
 form.addEventListener("input",paintAllowance);form.addEventListener("change",paintAllowance);form.addEventListener("submit",submit);
 const list=E("div",null,"sl-manual-history");list.dataset.manualHistory="";d.append(header,sub,form,E("h3","Recent manual sessions"),list,E("p","Entries can be edited or deleted within the last seven calendar days. Split sessions at midnight.","sl-manual-muted"));document.body.append(d);
 d.addEventListener("close",()=>{if(dialog===d)dialog=null;d.remove();},{once:true});d.showModal();clearEdit();paintHistory();void refresh();
}
open.onclick=editor;
window.addEventListener("online",()=>void refresh());window.addEventListener("focus",()=>{if(!document.hidden)void refresh();});
document.addEventListener("studylab:plus-changed",()=>{if(dialog?.open)void refresh();});
void refresh();
})();
