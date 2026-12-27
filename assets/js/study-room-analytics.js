/* Study Room analytics: confirmed cloud study credits and private account tasks. */
(async () => {
"use strict";
// Resolve the account before choosing the local, per-student task key.
try { await window.StudyLabAccount?.ready; } catch (_) {}
const $=id=>document.getElementById(id), status=$("yourStatus"), subject=$("studySubject"), layout=document.querySelector(".room-layout");
if(!status||!subject||!layout||$("slLocalStudyAnalytics"))return;
let uid="";try{uid=window.StudyLabAccount?.getUser?.()?.id||"";}catch(_){}
const key="studylab-local-study-analytics-v1:"+(uid||"this-browser");
const dayKey=date=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
const today=()=>dayKey(new Date());
const dateAgo=n=>{const d=new Date(Date.now()+19800000);d.setUTCHours(12,0,0,0);d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
const fmt=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+"h "+String(m).padStart(2,"0")+"m":m+"m";};
const color=n=>{const i=Math.max(0,[...subject.options].findIndex(o=>o.value===n||o.text===n));return "hsl("+((i*137.508)%360).toFixed(1)+" 72% 62%)";};
const blank=()=>({days:{},tasks:[]});
function read(){try{const d=JSON.parse(localStorage.getItem(key)||"null");return d&&typeof d==="object"?{days:d.days||{},tasks:Array.isArray(d.tasks)?d.tasks:[]}:blank();}catch(_){return blank();}}
let data=read(),period="today",activeSession=null,livePendingSeconds=0,livePendingDay=today(),livePendingSubject="";
const xp = window.StudyLabXP;
const accountTasks = Boolean(xp && uid && !window.StudyLabAccount?.getUser?.()?.is_anonymous);
const importedKey = key + ":account-tasks-imported";
let everSynced = false;
try { everSynced = localStorage.getItem(importedKey) === "1"; } catch (_) {}
let taskMode = accountTasks ? "loading" : "local";
let originalTasks = data.tasks;
let taskSaving = false, taskLoading = false, taskRevision = 0;
const sameOwner = () => window.StudyLabAccount?.getUser?.()?.id === uid;
try{activeSession=JSON.parse(localStorage.getItem(key+":active")||"null");}catch(_){activeSession=null;}
const cursorKey=key+":server-cursor";
 let cloudDays=null,cloudSessions=[],cloudEnabled=false;
 let cloudRefreshQueue=Promise.resolve();
 const trackedDaySource=()=>cloudDays?{...Object.fromEntries(Object.entries(data.days).filter(([day])=>day<"2026-11-14")),...cloudDays}:data.days;
 const manualDays=()=>sameOwner()?(window.StudyRoomManual?.getDays?.()||[]):[];
 const daySource=()=>{const tracked=trackedDaySource(),combined={...tracked};for(const row of manualDays()){if(combined[row.local_day]===tracked[row.local_day])combined[row.local_day]={...(tracked[row.local_day]||{})};combined[row.local_day]||={};combined[row.local_day][row.subject]=(Number(combined[row.local_day][row.subject])||0)+Number(row.seconds||0);}return combined;};
 const manualSeconds=(date,subject)=>manualDays().filter(r=>r.local_day===date&&r.subject===subject).reduce((n,r)=>n+Number(r.seconds||0),0);
function readCursor(){try{return JSON.parse(localStorage.getItem(cursorKey)||"null");}catch(_){return null;}}
let serverCursor=readCursor();
function persistCursor(){try{if(serverCursor)localStorage.setItem(cursorKey,JSON.stringify(serverCursor));else localStorage.removeItem(cursorKey);}catch(_){}}

function save(){try{const cutoff=dateAgo(365);Object.keys(data.days).forEach(k=>{if(k<cutoff)delete data.days[k];});localStorage.setItem(key,JSON.stringify({
  days:data.days, tasks:taskMode === "local" ? data.tasks : originalTasks
}));}catch(e){console.warn("StudyLab tracker storage:",e);notice("Browser storage is unavailable or full.");}}
const panel=document.createElement("section");panel.className="room-panel sl-analytics";panel.id="slLocalStudyAnalytics";
panel.innerHTML=[
'<div class="room-panel-head"><div><h2>My Study Analytics</h2><p class="sl-sub">Personal study history · saved on this device</p></div><span class="sl-local">● LOCAL</span></div>',
'<div class="sl-tabs" role="group" aria-label="Analytics period"><button class="active" data-period="today" aria-pressed="true">Today</button><button data-period="7">7 days</button><button data-period="30">30 days</button><button data-period="all">All time</button></div>',
'<div class="sl-summary"><article><span>Tracked total study time</span><strong id="slTotal">0m</strong></article><article><span>Subjects studied</span><strong id="slSubjects">0</strong></article><article><span>Top subject</span><strong id="slTop">—</strong></article></div>',
'<section class="sl-manual-personal sl-manual-report-summary" id="slManualReport" hidden aria-label="Private report breakdown"><strong>Private report totals</strong><p id="slManualReportText"></p><div class="sl-manual-bar"><i class="sl-manual-tracked"></i><i class="sl-manual-added"></i></div><small>Solid: tracked · striped: manual. Manual time is report-only.</small></section><div class="sl-grid"><article class="sl-card"><div class="sl-head"><h3>Subject distribution</h3><small id="slPiePeriod">Today</small></div><div class="sl-pie-wrap"><div class="sl-pie" id="slPie"><span>0m</span></div><div class="sl-legend" id="slLegend"><p class="sl-empty">Start studying to build your chart.</p></div></div></article>',
'<article class="sl-card"><div class="sl-head"><h3>Daily activity</h3><small id="slBarsPeriod">Today</small></div><div class="sl-bars" id="slBars"><p class="sl-empty">Your daily activity will appear here.</p></div></article></div>',
'<article class="sl-card sl-wide"><div class="sl-head"><h3>Time by subject</h3><small>Hours & minutes</small></div><div id="slRows" class="sl-rows"><p class="sl-empty">No study time recorded yet.</p></div></article>',
'<article class="sl-card sl-wide"><div class="sl-head"><div><h3>My study tasks</h3><p class="sl-sub" id="slTaskSyncNote">Plan today and keep unfinished tasks for later.</p></div><small id="slTaskCount">0 remaining</small></div><form id="slTaskForm" class="sl-form"><input id="slTaskInput" maxlength="90" placeholder="Add a task, e.g. Revise vectors" aria-label="New study task" required><button type="submit">Add task</button></form><div id="slTasks" class="sl-tasks"><p class="sl-empty">Add your first study task.</p></div><section id="slManualTaskList" class="sl-manual-task-list" hidden aria-label="Manual task history"><h4>Manual task history</h4><p class="sl-sub">Private study records only · no task completion or XP rewards</p><div id="slManualTaskRows"></div></section></article>',
'<article class="sl-card sl-wide"><div class="sl-head"><h3>Completed tasks</h3><small>Same selected period</small></div><div class="sl-summary sl-task-summary"><article><span>Completed</span><strong id="slTasksDone">0</strong></article><article><span>Remaining</span><strong id="slTasksPending">0</strong></article><article><span>Completion rate</span><strong id="slTasksRate">0%</strong></article></div><div class="sl-task-history-head"><strong>Daily completions</strong><small>Last 7 days</small></div><div class="sl-bars sl-task-bars" id="slTaskBars"><p class="sl-empty">Completed tasks will appear here.</p></div></article>',
'<article class="sl-card sl-wide"><div class="sl-head"><h3>Recent study sessions</h3></div><div id="slSessionHistory" class="sl-rows"><p class="sl-empty">Loading study history...</p></div></article>',
 '<details class="sl-timer-help"><summary>How StudyLab records time</summary><p>Study time is saved to Supabase while you study. Active clocks refresh locally, and server credits are recorded on heartbeats. After leaving the Study Room, a 60-second grace period applies while the page remains open. If the browser closes without reporting its state, server maintenance detects missed heartbeats. Away time can continue up to your target, but unconfirmed time can be removed after midnight. Personal subject history syncs across devices after cloud recording is enabled; tasks and pre-existing browser history remain on this device.</p></details>',
 '<p class="sl-foot" id="slHistoryStorageNote">Study time history and tasks are saved on this device. Cloud synchronization is not connected yet.</p><p id="slNotice" class="sl-notice" role="status" hidden></p>'
].join("");
const content=document.querySelector(".sl-room-content");
const attendance=document.getElementById("peopleGrid")?.closest(".room-panel");
if(attendance) attendance.insertAdjacentElement("afterend",panel); else (content||layout).append(panel);
const css=[
'.sl-analytics{grid-column:1/-1;margin-top:18px}.sl-sub{margin:5px 0 0;color:var(--text-muted);font-size:.76rem}.sl-local{color:#39d6ad;font-size:.65rem;font-weight:850;letter-spacing:.08em}',
'.sl-tabs{display:flex;flex-wrap:wrap;gap:5px;padding:4px;margin-bottom:15px;border-radius:12px;background:rgba(120,135,160,.1);width:max-content;max-width:100%}.sl-tabs button{border:0;border-radius:9px;padding:8px 11px;background:transparent;color:var(--text-muted);font:inherit;font-size:.75rem;font-weight:750;cursor:pointer}.sl-tabs button.active{background:var(--card-bg);color:var(--text-primary)}',
'.sl-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin-bottom:12px}.sl-summary article,.sl-card{min-width:0;padding:14px;border:1px solid var(--card-border);border-radius:15px;background:var(--card-bg)}.sl-summary span{display:block;color:var(--text-muted);font-size:.7rem}.sl-summary strong{display:block;margin-top:7px;font-size:clamp(1rem,2.5vw,1.4rem);overflow-wrap:anywhere}',
'.sl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.sl-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:13px}.sl-head h3{margin:0;font-size:.9rem}.sl-head small{color:var(--text-muted);font-size:.68rem}.sl-pie-wrap{display:flex;align-items:center;justify-content:center;gap:14px;min-height:180px}.sl-pie{width:140px;height:140px;flex:0 0 140px;display:grid;place-items:center;border-radius:50%;position:relative;background:conic-gradient(rgba(120,135,160,.18) 0 100%)}.sl-pie:before{content:"";position:absolute;inset:22px;border-radius:50%;background:var(--card-bg);border:1px solid var(--card-border)}.sl-pie span{position:relative;font-weight:850;font-size:.9rem}.sl-legend{display:grid;gap:7px;min-width:0;max-height:175px;overflow:auto}.sl-legend-row{display:flex;align-items:center;gap:6px;font-size:.68rem;min-width:0}.sl-legend-row i{width:8px;height:8px;flex:0 0 8px;border-radius:3px}.sl-legend-row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sl-legend-row b{margin-left:auto;white-space:nowrap}',
'.sl-bars{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;align-items:end;min-height:180px}.sl-bars.sl-bars-scroll{display:grid;grid-auto-flow:column;grid-auto-columns:42px;grid-template-columns:none!important;gap:7px;overflow-x:auto;overflow-y:hidden;max-width:100%;width:100%;box-sizing:border-box;padding-bottom:6px;overscroll-behavior-x:contain}.sl-bars.sl-bars-scroll .sl-day{min-width:42px}.sl-day{height:170px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;min-width:0}.sl-stack{width:min(100%,29px);height:135px;display:flex;flex-direction:column-reverse;overflow:hidden;border-radius:6px;background:rgba(120,135,160,.1)}.sl-seg{width:100%;min-height:0}.sl-day small{font-size:.62rem;color:var(--text-muted)}.sl-day b{font-size:.58rem;color:var(--text-muted);white-space:nowrap}.sl-empty{margin:auto;text-align:center;color:var(--text-muted);font-size:.76rem;line-height:1.6}.sl-wide{margin-top:12px}.sl-rows{display:grid;gap:10px}.sl-row{display:grid;grid-template-columns:minmax(100px,1fr) minmax(50px,2fr) auto;gap:9px;align-items:center;font-size:.73rem}.sl-row-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.sl-track{height:8px;border-radius:99px;overflow:hidden;background:rgba(120,135,160,.14)}.sl-track i{display:block;height:100%;border-radius:inherit}.sl-row time{color:var(--text-muted);white-space:nowrap}',
'.sl-task-study{border:1px solid var(--card-border);border-radius:9px;padding:7px 10px;background:var(--card-bg);color:var(--text-primary);font:inherit;font-size:.73rem;cursor:pointer}.sl-timer-help{margin:12px 0 0;padding:12px;border:1px solid var(--card-border);border-radius:12px;color:var(--text-muted);font-size:.75rem}.sl-timer-help summary{cursor:pointer;color:var(--text-primary);font-weight:750}.sl-timer-help p{line-height:1.6}.sl-form{display:flex;gap:8px;margin-bottom:11px}.sl-form input{flex:1;min-width:0;min-height:42px;padding:9px 11px;border:1px solid var(--card-border);border-radius:10px;background:var(--bg-mid);color:var(--text-primary);font:inherit;font-size:.8rem}.sl-form button{border:0;border-radius:10px;padding:0 14px;background:linear-gradient(135deg,#26b98d,#168b78);color:white;font:inherit;font-size:.78rem;font-weight:800;cursor:pointer}.sl-tasks{display:grid;gap:7px}.sl-task{display:flex;align-items:center;gap:8px;padding:9px 10px;border:1px solid var(--card-border);border-radius:10px;font-size:.78rem}.sl-task input{accent-color:#26b98d}.sl-task span{flex:1;min-width:0;overflow-wrap:anywhere}.sl-task.done span{text-decoration:line-through;color:var(--text-muted)}.sl-task button{border:0;background:transparent;color:var(--text-muted);font-size:1.1rem;cursor:pointer}.sl-foot,.sl-notice{margin:12px 0 0;color:var(--text-muted);font-size:.68rem;line-height:1.6}.sl-notice{color:#d49a42}.sl-task-summary{margin:0 0 15px}.sl-task-summary article{padding:11px}.sl-task-history-head{display:flex;justify-content:space-between;gap:8px;margin-bottom:8px;font-size:.75rem}.sl-task-history-head small{color:var(--text-muted)}.sl-task-bars{min-height:150px}.sl-task-bars .sl-day{height:140px}.sl-task-bars .sl-stack{height:105px;background:rgba(120,135,160,.08)}.sl-task-bars .sl-seg{background:linear-gradient(180deg,#39d6ad,#208fbd)}',
'@media(max-width:650px){.sl-grid{grid-template-columns:1fr}.sl-pie{width:125px;height:125px;flex-basis:125px}.sl-pie:before{inset:20px}}@media(max-width:420px){.sl-tabs{width:100%;justify-content:space-between}.sl-tabs button{padding:8px 8px;font-size:.68rem}.sl-summary article{padding:10px}.sl-summary span{font-size:.63rem}.sl-row{grid-template-columns:minmax(82px,1fr) minmax(35px,1fr) auto;gap:6px}}'
].join("");
const style=document.createElement("style");style.textContent=css+[
'.room-layout.sl-room-shell{display:grid;grid-template-columns:76px minmax(0,1fr);gap:14px;align-items:start}.sl-room-nav{position:sticky;top:104px;display:grid;gap:8px;padding:8px;border:1px solid var(--card-border);border-radius:18px;background:var(--card-bg);box-shadow:0 12px 28px rgba(0,0,0,.08)}.sl-nav-link{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:66px;border:1px solid transparent;border-radius:12px;color:var(--text-muted);text-decoration:none;transition:background .2s ease,color .2s ease,border-color .2s ease}.sl-nav-link span{font-size:1.35rem;line-height:1}.sl-nav-link small{font-size:.64rem;font-weight:800}.sl-nav-link:hover,.sl-nav-link.active{background:rgba(57,214,173,.10);border-color:rgba(57,214,173,.22);color:var(--text-primary)}.sl-room-content{display:grid;gap:14px;min-width:0}.sl-room-content>.room-panel{min-width:0}.sl-room-content #leaderboardSection{grid-column:auto!important;margin:0}.sl-room-content .sl-analytics{grid-column:auto;margin:0}.sl-room-content .sl-streak-panel{margin:0}',
'@media(max-width:760px){.room-layout.sl-room-shell{grid-template-columns:1fr;gap:12px}.sl-room-nav{position:sticky;top:8px;z-index:20;grid-template-columns:repeat(4,minmax(0,1fr));padding:5px;gap:5px;backdrop-filter:blur(16px)}.sl-nav-link{min-height:52px;gap:3px}.sl-nav-link span{font-size:1.15rem}.sl-nav-link small{font-size:.61rem}.sl-room-content{gap:12px}}'
].join("");document.head.append(style);
let noticeTimer;
function notice(message){const el=$("slNotice");if(!el)return;el.textContent=message;el.hidden=!message;clearTimeout(noticeTimer);if(message)noticeTimer=setTimeout(()=>el.hidden=true,6000);}
function add(name,seconds,day=today(),session=null){
 if(!name||seconds<1)return;
 const amount=Math.floor(seconds);if(amount<1)return;
 data.days[day]||={};
 data.days[day][name]=(Number(data.days[day][name])||0)+amount;
 if(session){session.credits||={};session.credits[day]||={};session.credits[day][name]=(Number(session.credits[day][name])||0)+amount;}
}
function subtractSessionCredits(session){
 if(!session?.credits)return;
 Object.entries(session.credits).forEach(([day,subjects])=>{
  Object.entries(subjects||{}).forEach(([name,seconds])=>{
   if(!data.days[day])return;
   const remaining=Math.max(0,(Number(data.days[day][name])||0)-(Number(seconds)||0));
   if(remaining)data.days[day][name]=remaining;else delete data.days[day][name];
  });
  if(data.days[day]&&!Object.keys(data.days[day]).length)delete data.days[day];
 });
}
function saveSession(){try{if(activeSession)localStorage.setItem(key+":active",JSON.stringify(activeSession));else localStorage.removeItem(key+":active");}catch(_){}}
function syncRoomSession(state){
 if(!state?.ready)return;
 const day=state.todayDate||today();
 const seconds=Math.max(0,Math.floor(Number(state.todaySeconds)||0));
 const currentSubject=state.subject||subject.value||"Other";
 const stateUpdatedAt=state.updatedAt?new Date(state.updatedAt).getTime():0;
 if(serverCursor&&stateUpdatedAt&&Number(serverCursor.updatedAt||0)>stateUpdatedAt)return;
 livePendingSeconds=Math.max(0,Math.floor(Number(state.pendingTodaySeconds)||0));
 livePendingDay=day;livePendingSubject=currentSubject;
 if(state.sessionExpiredAt){
  if(!activeSession){try{activeSession=JSON.parse(localStorage.getItem(key+":active")||"null");}catch(_){activeSession=null;}}
  subtractSessionCredits(activeSession);
  activeSession=null;saveSession();serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};persistCursor();save();render(false);
  if(typeof renderStreaks==="function")renderStreaks();
  return;
 }
 if(!serverCursor){
  // Establish a baseline without importing old server totals into local history.
  // Existing browser history is retained; future increments follow server credits.
  serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};
  persistCursor();
 }else if(serverCursor.day!==day){
  // Colombo midnight resets the server's daily counter. Never carry yesterday's
  // cursor into the new day or manufacture a negative/duplicate interval.
  serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};
  persistCursor();
 }else{
  const delta=seconds- Math.max(0,Math.floor(Number(serverCursor.seconds)||0));
  if(delta>0&&!cloudEnabled){
   if(!activeSession&&state.sessionActive){
    try{activeSession=JSON.parse(localStorage.getItem(key+":active")||"null");}catch(_){activeSession=null;}
   }
   if(state.sessionActive&&!activeSession)activeSession={subject:serverCursor.subject||currentSubject,credits:{}};
   add(serverCursor.subject||currentSubject,delta,day,state.sessionActive?activeSession:null);
   save();
   if(typeof renderStreaks==="function")renderStreaks();
  }
  serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};
  persistCursor();
 }
 if(!cloudEnabled&&state.sessionActive){
  if(!activeSession)activeSession={subject:currentSubject,credits:{}};
  activeSession.subject=currentSubject;
  saveSession();
 }else if(!cloudEnabled&&activeSession){
  activeSession=null;saveSession();
 }
 render(false);
}
// Plus reports read the existing confirmed daily history; no timer or rank writes.
const report=document.createElement("article");report.className="sl-card sl-wide sl-plus-study-report";report.hidden=true;
const reportHead=document.createElement("div");reportHead.className="sl-head";const reportTitle=document.createElement("h3");reportTitle.textContent="Advanced study report";const reportMark=document.createElement("small");reportMark.textContent="✦ Plus";reportHead.append(reportTitle,reportMark);
const reportNote=document.createElement("p");reportNote.className="sl-sub";
const reportContent=document.createElement("div");reportContent.className="sl-summary sl-plus-report-grid";
const reportUnlock=document.createElement("button");reportUnlock.type="button";reportUnlock.className="slws-button";reportUnlock.textContent="Explore StudyLab Plus";reportUnlock.onclick=()=>void window.StudyLabPlus?.open("advanced study reports");
report.append(reportHead,reportNote,reportContent,reportUnlock);panel.querySelector("#slSessionHistory")?.closest("article")?.before(report);
let reportActive=false,reportGeneration=0;
function renderPlusReport(){
 if(report.hidden||!reportActive)return;
 const source=daySource(),sumDay=day=>Object.values(source[day]||{}).reduce((total,n)=>total+Math.max(0,Number(n)||0),0);
 // Compare two completed seven-day periods, so a partial current day does not distort them.
 const recent=Array.from({length:7},(_,i)=>dateAgo(i+1)),prior=Array.from({length:7},(_,i)=>dateAgo(i+8));
 const total=recent.reduce((n,day)=>n+sumDay(day),0),previous=prior.reduce((n,day)=>n+sumDay(day),0),active=recent.filter(day=>sumDay(day)>0).length,best=Math.max(0,...recent.map(sumDay));
 const change=previous?((total-previous)/previous*100):null;
 const stats=[["Last 7 completed days",fmt(total)],["Previous 7 days",fmt(previous)],["Change",change===null?"No comparison yet":(change>0?"+":"")+Math.round(change)+"%"],["Average per recorded day",active?fmt(total/active):"—"],["Days with recorded study",active+" / 7"],["Longest recorded day",best?fmt(best):"—"]];
 reportContent.replaceChildren();for(const [name,value] of stats){const card=document.createElement("article"),label=document.createElement("span"),number=document.createElement("strong");label.textContent=name;number.textContent=value;card.append(label,number);reportContent.append(card);}
 reportNote.textContent=(cloudEnabled?"Confirmed account history":"Available local history")+" · Excludes today's unfinished activity. Rest days are normal.";
}
async function refreshPlusReport(){
 const api=window.StudyLabPlus,account=window.StudyLabAccount,generation=++reportGeneration;
 if(!api||!uid||account?.getUser?.()?.id!==uid){report.hidden=true;return;}
 const state=await api.ownAppearance(),preview=/^(?:deploy-preview-[0-9]+--studylablk\.netlify\.app|localhost|127\.0\.0\.1)$/.test(location.hostname),available=state.active||preview||(await api.status()).enabled;
 if(generation!==reportGeneration||account.getUser()?.id!==uid)return;
 reportActive=state.active;report.hidden=!available;reportContent.hidden=!reportActive;reportUnlock.hidden=reportActive;
 if(!reportActive)reportNote.textContent="Compare completed weeks and review your own study history with Plus.";else renderPlusReport();
}
document.addEventListener("studylab:plus-changed",()=>void refreshPlusReport());
void refreshPlusReport();
window.addEventListener("studylab:study-room-timer",event=>syncRoomSession(event.detail));
if(window.StudyRoomTimer?.getState)syncRoomSession(window.StudyRoomTimer.getState());
// Subject changes are committed by the server. The subject cursor changes only
// after the server has credited the preceding interval and returned fresh state.
function days(){if(period==="today")return[today()];if(period==="7")return Array.from({length:7},(_,i)=>dateAgo(6-i));if(period==="30")return Array.from({length:30},(_,i)=>dateAgo(29-i));const keys=Object.keys(daySource());if(livePendingSeconds>0)keys.push(livePendingDay);return [...new Set(keys)].sort();}
function totalsFor(list){const out={};list.forEach(day=>Object.entries(daySource()[day]||{}).forEach(([n,s])=>out[n]=(out[n]||0)+(Number(s)||0)));if(livePendingSeconds>0&&list.includes(livePendingDay))out[livePendingSubject]=(out[livePendingSubject]||0)+livePendingSeconds;return Object.entries(out).filter(([,s])=>s>0).sort((a,b)=>b[1]-a[1]);}
function render(includeTasks=true){if(!panel.isConnected)return;const list=days(),totals=totalsFor(list),sum=totals.reduce((a,r)=>a+r[1],0);const manualSum=manualDays().filter(row=>list.includes(row.local_day)).reduce((n,row)=>n+Number(row.seconds||0),0),trackedSum=Math.max(0,sum-manualSum);$("slTotal").textContent=fmt(trackedSum);const reportSummary=$("slManualReport");reportSummary.hidden=!manualSum;$("slManualReportText").textContent=fmt(sum)+" report total · "+fmt(trackedSum)+" tracked · "+fmt(manualSum)+" manual";reportSummary.querySelector(".sl-manual-tracked").style.width=(trackedSum/Math.max(1,sum)*100)+"%";reportSummary.querySelector(".sl-manual-added").style.width=(manualSum/Math.max(1,sum)*100)+"%";renderManualTaskHistory();$("slSubjects").textContent=totals.length;$("slTop").textContent=totals[0]?.[0]||"—";$("slPiePeriod").textContent=period==="today"?"Today":period==="7"?"7 days":period==="30"?"30 days":"All time";
const pie=$("slPie");let cursor=0;const stops=totals.map(([n,s])=>{const start=cursor/Math.max(1,sum)*100;cursor+=s;return color(n)+" "+start+"% "+(cursor/Math.max(1,sum)*100)+"%";});pie.style.background=stops.length?"conic-gradient("+stops.join(",")+")":"conic-gradient(rgba(120,135,160,.18) 0 100%)";pie.querySelector("span").textContent=fmt(sum);
const legend=$("slLegend");legend.replaceChildren();if(!totals.length){legend.innerHTML='<p class="sl-empty">Start studying to build your chart.</p>';}else totals.forEach(([n,s])=>{const row=document.createElement("div");row.className="sl-legend-row";const dot=document.createElement("i");dot.style.background=color(n);const name=document.createElement("span");name.textContent=n;const value=document.createElement("b");value.textContent=fmt(s);row.append(dot,name,value);legend.append(row);});
const rows=$("slRows");rows.replaceChildren();if(!totals.length)rows.innerHTML='<p class="sl-empty">No study time recorded yet.</p>';else totals.forEach(([n,s])=>{const row=document.createElement("div");row.className="sl-row";const name=document.createElement("span");name.className="sl-row-name";name.textContent=n;const track=document.createElement("span");track.className="sl-track";const fill=document.createElement("i");fill.style.width=(s/totals[0][1]*100)+"%";fill.style.background=color(n);track.append(fill);const time=document.createElement("time");time.textContent=fmt(s);row.append(name,track,time);rows.append(row);});
const bars=$("slBars");bars.replaceChildren();const last=list;const scrollBars=period==="30"||period==="all";bars.classList.toggle("sl-bars-scroll",scrollBars);$("slBarsPeriod").textContent=period==="today"?"Today":period==="7"?"Last 7 days":period==="30"?"Last 30 days":"All recorded days";bars.style.gridTemplateColumns=scrollBars?"none":`repeat(${Math.max(1,last.length)}, minmax(28px, 1fr))`;const barValues=last.map(d=>[d,totalsFor([d])]);const max=Math.max(1,...barValues.map(([,values])=>values.reduce((a,r)=>a+r[1],0)));barValues.forEach(([d,values])=>{const total=values.reduce((a,r)=>a+r[1],0);const col=document.createElement("div");col.className="sl-day";const val=document.createElement("b");val.textContent=total?fmt(total):"";const stack=document.createElement("div");stack.className="sl-stack";values.forEach(([n,s])=>{const manual=Math.min(Number(s),manualSeconds(d,n));for(const [amount,isManual] of [[Number(s)-manual,false],[manual,true]]){if(!amount)continue;const seg=document.createElement("i");seg.className="sl-seg"+(isManual?" sl-manual-segment":"");seg.style.height=(amount/max*135)+"px";seg.style.background=color(n);seg.title=n+": "+fmt(amount)+(isManual?" · Manual":" · Tracked");stack.append(seg);}});const label=document.createElement("small");label.textContent=period==="today"?"Today":new Date(d+"T12:00:00+05:30").toLocaleDateString("en-US",{timeZone:"Asia/Colombo",weekday:"short"});col.append(val,stack,label);bars.append(col);});if(includeTasks)renderTasks();renderPlusReport();}
function notifyPetTask(kind) {
  window.dispatchEvent(new CustomEvent("studylab:pet-action", {detail:{kind}}));
}
function renderTasks(){window.dispatchEvent(new Event("studylab:achievement-records"));const list=$("slTasks");list.replaceChildren();$("slTaskCount").textContent=data.tasks.filter(t=>!t.done).length+" remaining";
const completed=data.tasks.filter(t=>t.done&&t.doneAt&&days().includes(t.doneAt)).length;const pending=data.tasks.filter(t=>!t.done).length;const totalForRate=completed+pending;$("slTasksDone").textContent=completed;$("slTasksPending").textContent=pending;$("slTasksRate").textContent=totalForRate?Math.round(completed/totalForRate*100)+"%":"0%";
const taskBars=$("slTaskBars");taskBars.replaceChildren();const taskDays=Array.from({length:7},(_,i)=>dateAgo(6-i));const counts=taskDays.map(day=>data.tasks.filter(t=>t.done&&t.doneAt===day).length);const maxTasks=Math.max(1,...counts);taskDays.forEach((day,i)=>{const col=document.createElement("div");col.className="sl-day";const val=document.createElement("b");val.textContent=counts[i]||"";const stack=document.createElement("div");stack.className="sl-stack";if(counts[i]){const seg=document.createElement("i");seg.className="sl-seg";seg.style.height=(counts[i]/maxTasks*105)+"px";stack.append(seg);}const label=document.createElement("small");label.textContent=new Date(day+"T12:00:00+05:30").toLocaleDateString("en-US",{timeZone:"Asia/Colombo",weekday:"short"});col.append(val,stack,label);taskBars.append(col);});const day=today(),visibleTasks=data.tasks.filter(t=>taskView==="all"||(t.done?t.doneAt===day:!t.due||t.due<=day));const daily=data.tasks.filter(t=>t.done?t.doneAt===day:!t.due||t.due<=day);taskToday.textContent=daily.filter(t=>t.done).length+" / "+daily.length+" completed today";if(!visibleTasks.length){list.innerHTML='<p class="sl-empty">No tasks in this view. Add a task or switch to All tasks.</p>';return;}visibleTasks.forEach(t=>{const row=document.createElement("label");row.className="sl-task"+(t.done?" done":"");const box=document.createElement("input");box.type="checkbox";box.checked=!!t.done;box.disabled=taskSaving||taskMode==="loading";
box.addEventListener("change",()=>{
  const done=box.checked;
  if (taskMode==="account") {
    box.checked=Boolean(t.done);
    void changeAccountTasks("studylab_xp_task_complete",{p_id:t.id,p_done:done});
  } else if (taskMode==="local") {
    t.done=done;t.doneAt=done?today():null;save();renderTasks();
    if (done) notifyPetTask("task-completed");
  }
});const title=document.createElement("span");title.className="slws-task-copy";const titleText=document.createElement("span");titleText.textContent=t.title;title.append(titleText);const details=[t.subject?[...subject.options].find(o=>o.value===t.subject)?.textContent||t.subject:"",t.due?"Due "+t.due:"",t.priority&&t.priority!=="normal"?t.priority+" priority":""].filter(Boolean);if(details.length){const small=document.createElement("small");small.textContent=details.join(" · ");title.append(small);}const edit=document.createElement("button");edit.type="button";edit.className="sl-task-study";edit.textContent="Edit";edit.disabled=taskSaving||taskMode==="loading";edit.addEventListener("click",e=>{e.preventDefault();editTask(t);});const del=document.createElement("button");del.type="button";del.textContent="×";del.setAttribute("aria-label","Delete task");del.disabled=taskSaving||taskMode==="loading";
del.addEventListener("click",e=>{
  e.preventDefault();
  if (taskMode==="account") {
    void changeAccountTasks("studylab_xp_task_delete",{p_id:t.id},()=>{if(editTaskId===t.id)resetTaskDraft();});
  } else if (taskMode==="local") {
    data.tasks=data.tasks.filter(x=>x.id!==t.id);
    if(editTaskId===t.id)resetTaskDraft();
    save();renderTasks();
  }
});const study=document.createElement("button");study.type="button";study.className="sl-task-study";study.textContent="Study";study.setAttribute("aria-label","Use task to prepare study session");study.addEventListener("click",()=>{const available=[...subject.options].filter(o=>o.value&&!o.dataset.legacySubject);const match=available.find(o=>o.value===t.subject)||(t.subject?available.find(o=>o.value==="Other"):available.find(o=>t.title.toLowerCase().includes((o.textContent||"").trim().toLowerCase())));if(match){subject.value=match.value;subject.dispatchEvent(new Event("change",{bubbles:true}));}document.getElementById("timerSection")?.scrollIntoView({behavior:"smooth",block:"start"});});row.append(box,title,study,edit,del);list.append(row);});}
const taskForm=$("slTaskForm"),taskMeta=document.createElement("div");taskMeta.className="slws-task-meta";
let taskView="today";const taskFilter=document.createElement("div");taskFilter.className="slws-task-filter";
const taskToday=document.createElement("small");taskToday.setAttribute("aria-live","polite");
for(const [v,label] of [["today","Today"],["all","All tasks"]]){const b=document.createElement("button");b.type="button";b.className="slws-button";b.textContent=label;b.dataset.taskView=v;b.setAttribute("aria-pressed",String(v===taskView));b.onclick=()=>{taskView=v;taskFilter.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.taskView===v)));renderTasks();};taskFilter.append(b);}
taskFilter.append(taskToday);taskForm.before(taskFilter);
const taskSubject=document.createElement("select"),taskDue=document.createElement("input"),taskPriority=document.createElement("select");
taskDue.type="date";taskSubject.append(new Option("Any subject",""));[...subject.options].filter(o=>o.value&&!o.dataset.legacySubject).forEach(o=>taskSubject.append(new Option(o.textContent,o.value)));
for(const v of ["Normal","High","Low"])taskPriority.append(new Option(v,v.toLowerCase()));
for(const [label,input] of [["Subject",taskSubject],["Due date (optional)",taskDue],["Priority",taskPriority]]){const l=document.createElement("label");l.textContent=label;input.setAttribute("aria-label",label);l.append(input);taskMeta.append(l);}
taskForm.before(taskMeta);
let editTaskId=null, newTaskId=null;const taskSubmit=taskForm.querySelector("button");
const cancelEdit=document.createElement("button");cancelEdit.type="button";cancelEdit.className="slws-button";cancelEdit.textContent="Cancel edit";cancelEdit.hidden=true;taskForm.after(cancelEdit);

taskSubmit.disabled = taskMode === "loading";
const taskSyncNote = $("slTaskSyncNote");
const localTaskMessage = accountTasks
  ? "Account task sync unavailable. Tasks are saved on this device."
  : "Tasks are saved on this device. Sign in to earn task XP.";
taskSyncNote.textContent = accountTasks ? "Loading your tasks…" : localTaskMessage;

async function refreshAccountTasks() {
  if (!accountTasks || taskLoading || taskSaving || document.hidden || !sameOwner()) return;
  const revision = taskRevision;
  taskLoading = true;
  try {
    const local = taskMode === "local" ? data.tasks : originalTasks;
    const shouldImport = !everSynced && local.length > 0;
    const result = shouldImport
      ? await xp.rpc("studylab_xp_task_import", {p_tasks:local.slice(0,100)})
      : await xp.rpc("studylab_xp_tasks");
    const tasks = shouldImport ? result?.tasks : result;
    if (revision !== taskRevision || !sameOwner()) return;
    if (!Array.isArray(tasks)) throw new Error("Account tasks unavailable");
    originalTasks = local;
    taskMode = "account";
    const waiting = shouldImport ? Number(result.waiting) || 0 : 0;
    if (!waiting) {
      everSynced = true;
      try { localStorage.setItem(importedKey,"1"); } catch (_) {}
    }
    taskSyncNote.textContent = waiting
      ? "Some older tasks are saved on this device and will sync when you make space."
      : "Tasks sync across your devices. Your first three new completions each day earn 4 XP.";
    taskSubmit.disabled = false;
    const changed = JSON.stringify(data.tasks) !== JSON.stringify(tasks);
    data.tasks = tasks;
    if (changed || revision === 0) renderTasks();
  } catch (_) {
    if (revision !== taskRevision || !sameOwner()) return;
    if (taskMode === "account" || everSynced) {
      taskSyncNote.textContent = "Couldn’t refresh account tasks. Reconnect to try again.";
      return;
    }
    taskMode = "local";
    taskSyncNote.textContent = localTaskMessage;
    taskSubmit.disabled = false;
    renderTasks();
  } finally {
    taskLoading = false;
  }
}

async function changeAccountTasks(name, args, afterSave) {
  if (taskMode !== "account" || taskSaving || !sameOwner()) return;
  taskSaving = true;
  taskRevision++;
  taskSubmit.disabled = true;
  renderTasks();
  try {
    const response = await xp.rpc(name,args);
    if (!sameOwner()) return;
    const tasks = Array.isArray(response) ? response : response?.tasks;
    if (!Array.isArray(tasks)) throw new Error("Task response unavailable");
    data.tasks = tasks;
    if (name === "studylab_xp_task_save" && args.p_create) notifyPetTask("task-added");
    if (name === "studylab_xp_task_complete" && args.p_done) notifyPetTask("task-completed");
    if (response?.awarded) {
      notice("Task complete · +" + response.awarded + " XP");
      xp.refreshOwn();
    } else if (response?.reason === "daily_limit") {
      notice("Task complete. You’ve reached today’s task XP limit.");
    }
    afterSave?.();
  } catch (error) {
    if (sameOwner()) notice(error?.message || "Couldn’t save your task. Please try again.");
  } finally {
    taskSaving = false;
    taskSubmit.disabled = !sameOwner();
    if (sameOwner()) renderTasks();
  }
}
function resetTaskDraft(){taskSubject.querySelector('option[data-legacy-subject="true"]')?.remove();editTaskId=null;newTaskId=null;$("slTaskInput").value="";taskSubject.value="";taskDue.value="";taskPriority.value="normal";taskSubmit.textContent="Add task";cancelEdit.hidden=true;}
cancelEdit.addEventListener("click",resetTaskDraft);
function editTask(t){taskSubject.querySelector('option[data-legacy-subject="true"]')?.remove();editTaskId=t.id;$("slTaskInput").value=t.title;if(t.subject&&![...taskSubject.options].some(o=>o.value===t.subject)){const o=new Option(t.subject,t.subject);o.hidden=true;o.dataset.legacySubject="true";taskSubject.append(o);}taskSubject.value=t.subject||"";taskDue.value=t.due||"";taskPriority.value=t.priority||"normal";taskSubmit.textContent="Save task";cancelEdit.hidden=false;$("slTaskInput").focus();}
taskForm.addEventListener("submit",e=>{
  e.preventDefault();
  const title=$("slTaskInput").value.trim();
  if (!title || taskSaving || taskMode === "loading") return;
  const meta={title,subject:taskSubject.value,due:taskDue.value,priority:taskPriority.value};
  if (taskMode === "account") {
    const id = editTaskId || (newTaskId ||= crypto.randomUUID());
    void changeAccountTasks("studylab_xp_task_save", {
      p_id:id,p_title:meta.title,p_subject:meta.subject,p_due:meta.due||null,
      p_priority:meta.priority,p_create:!editTaskId
    }, resetTaskDraft);
    return;
  }
  if(editTaskId){
    const old=data.tasks.find(x=>x.id===editTaskId);
    if(old)Object.assign(old,meta);
  }else{
    if(data.tasks.length>=100){notice("Task limit reached. Remove a task before adding another.");return;}
    data.tasks.unshift({id:Date.now().toString(36)+Math.random().toString(36).slice(2),...meta,done:false,doneAt:null,createdAt:today()});
  }
  originalTasks=data.tasks;
  save();
  if (!editTaskId) notifyPetTask("task-added");
  resetTaskDraft();
  renderTasks();
});
$("slTasks").tabIndex=0;
$("slTasks").setAttribute("aria-label","Study tasks");
window.StudyLabWorkspace?.mountRoom(panel,$("slTasks").closest(".sl-card"));
panel.querySelectorAll("[data-period]").forEach(b=>b.addEventListener("click",()=>{period=b.dataset.period;panel.querySelectorAll("[data-period]").forEach(x=>{const on=x===b;x.classList.toggle("active",on);x.setAttribute("aria-pressed",String(on));});render();}));
render();
const streakPanel=document.createElement("section");streakPanel.className="room-panel sl-streak-panel";streakPanel.id="slStreakPanel";
streakPanel.innerHTML='<div class="sl-head"><div><h2>Progress</h2><p class="sl-sub">Your StudyLab level and study consistency</p></div></div><div class="sl-streak-grid"><article><span>Current streak</span><strong id="slCurrentStreak">0 days</strong></article><article><span>Best streak</span><strong id="slBestStreak">0 days</strong></article><article><span>Active days · 7 days</span><strong id="slActiveDays">0 / 7</strong></article><article><span>Weekly focus</span><strong id="slWeeklyFocus">—</strong></article></div><p class="sl-foot" id="slStreakNote"></p>';
const leaderboard=document.getElementById("leaderboardSection");if(leaderboard)leaderboard.insertAdjacentElement("afterend",streakPanel);else panel.insertAdjacentElement("afterend",streakPanel);
style.textContent += '.sl-streak-panel{margin-top:12px}.sl-streak-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.sl-streak-grid article{padding:13px;border:1px solid var(--card-border);border-radius:13px;background:var(--card-bg)}.sl-streak-grid span{display:block;color:var(--text-muted);font-size:.7rem}.sl-streak-grid strong{display:block;margin-top:7px;font-size:1.15rem}@media(max-width:420px){.sl-streak-grid article{padding:10px}.sl-streak-grid strong{font-size:.95rem}}';
function renderStreaks(){
  const summary=getStreakSummary();
  $("slCurrentStreak").textContent=summary.current+" "+(summary.current===1?"day":"days");
  $("slBestStreak").textContent=summary.best+" "+(summary.best===1?"day":"days");
  $("slActiveDays").textContent=summary.activeDays+" / 7";
  $("slStreakNote").textContent=summary.needsToday?"Study today to continue your streak.":"A day counts after one recorded study minute.";
  window.dispatchEvent(new Event("studylab:study-history-updated"));
}
function showWeeklyFocus(state){
  const label=state?.ready?fmt(Number(state.weekSeconds)||0)+" / 7h":"—";
  if ($("slWeeklyFocus").textContent!==label) $("slWeeklyFocus").textContent=label;
}
xp?.mountProgress(streakPanel);
window.StudyLabPreparation?.mount(streakPanel);
showWeeklyFocus(window.StudyRoomTimer?.getState?.());
window.addEventListener("studylab:study-room-timer",event=>showWeeklyFocus(event.detail));

/* Fixed left navigation only. Preserve the baseline content sizing and panel flow. */
const fixedNavStyle=document.createElement("style");
fixedNavStyle.textContent='.room-layout.sl-room-shell{display:block}.sl-room-nav{position:fixed;left:12px;top:50%;transform:translateY(-50%);z-index:1000;width:64px}@media(max-width:760px){.room-layout.sl-room-shell{display:grid;grid-template-columns:1fr;gap:12px}.sl-room-nav{position:sticky;left:auto;top:8px;transform:none;width:auto}}';
document.head.append(fixedNavStyle);

if (!document.documentElement.dataset.slPhone) {
const navLinks=[...document.querySelectorAll("[data-room-nav]")];
const navView={timer:"timer",tracker:"tracker",ranks:"ranks",preparation:"preparation",streaks:"progress"};
navLinks.forEach(link=>link.addEventListener("click",event=>{
  if(document.body.dataset.slPrototypeLayout==="on"){
    event.preventDefault();
    const view=navView[link.dataset.roomNav];
    if(view)document.dispatchEvent(new CustomEvent("studylab:room-view-request",{detail:{view}}));
    return;
  }
  const href=link.getAttribute("href")||"";
  if(href.startsWith("#")&&href.length>1){
    const target=document.getElementById(href.slice(1));
    if(target){
      event.preventDefault();
      const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"});
      if(history.replaceState)history.replaceState(null,"",href);
    }
  }
  navLinks.forEach(x=>x.classList.toggle("active",x===link));
}));const navObserver=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){const id=entry.target.id;navLinks.forEach(link=>link.classList.toggle("active",link.getAttribute("href")==="#"+id));}});},{rootMargin:"-25% 0px -65% 0px"});["timerSection","slLocalStudyAnalytics","leaderboardSection","slPreparationPanel","slStreakPanel"].forEach(id=>{const target=document.getElementById(id);if(target)navObserver.observe(target);});
}
renderStreaks();
// Account readiness can resolve after the mobile navigation has mounted.
window.dispatchEvent(new Event("studylab:study-room-analytics-ready"));

// Cloud daily credit is authoritative for all days with server records.
// Older browser-only days remain visible locally, without being uploaded or
// counted in shared ranks, until they can be independently verified.
function renderManualTaskHistory(){const block=$("slManualTaskList"),list=$("slManualTaskRows");if(!block||!list)return;list.replaceChildren();const rows=sameOwner()?(window.StudyRoomManual?.getSessions?.()||[]):[];block.hidden=!rows.length;for(const row of rows.slice(0,10)){const line=document.createElement("div");line.className="sl-manual-history-row";const text=document.createElement("div"),name=document.createElement("strong"),detail=document.createElement("small"),duration=document.createElement("span");name.textContent=row.task_name;detail.textContent=row.subject+" · "+row.local_day+" · Manual";duration.textContent=fmt(row.seconds);text.append(name,detail);line.append(text,duration);list.append(line);}}
function renderSessionHistory(){
 const target=$("slSessionHistory");if(!target)return;target.replaceChildren();
 const manualRows=sameOwner()?(window.StudyRoomManual?.getSessions?.()||[]).map(s=>({...s,manual:true})):[];const sessions=[...cloudSessions,...manualRows].sort((a,b)=>new Date(b.ended_at)-new Date(a.ended_at));
 if(!sessions.length){const p=document.createElement("p");p.className="sl-empty";p.textContent=cloudEnabled?"No confirmed cloud study sessions yet.":"Cloud history unavailable; your existing local tracking is preserved.";target.append(p);return;}
 // Show only the latest five tracked or manual sessions here.
 for(const row of sessions.slice(0,5)){
  const line=document.createElement("div");line.className="sl-row";
  const name=document.createElement("span");name.className="sl-row-name";name.textContent=row.subject||"Other";if(row.manual){const tag=document.createElement("small");tag.className="sl-manual-history-tag";tag.textContent="Manual · "+row.task_name;name.append(tag);}
  const date=document.createElement("span");date.textContent=new Date(row.ended_at).toLocaleDateString("en-GB",{timeZone:"Asia/Colombo",month:"short",day:"numeric",year:"numeric"});
  const duration=document.createElement("time");duration.textContent=fmt(Number(row.seconds)||0);
  line.append(name,date,duration);target.append(line);
 }
}
function getStreakSummary(){
 const source=trackedDaySource();const activeDays=Object.keys(source).filter(day=>Object.values(source[day]||{}).reduce((sum,seconds)=>sum+(Number(seconds)||0),0)>=60).sort();
 const set=new Set(activeDays);let current=0,best=0,run=0,previous=null;
 const needsToday=!set.has(today())&&set.has(dateAgo(1));
 const offset=needsToday?1:0;
 while(set.has(dateAgo(current+offset)))current++;
 activeDays.forEach(day=>{const stamp=Date.parse(day+"T12:00:00+05:30");run=previous!==null&&stamp-previous===86400000?run+1:1;best=Math.max(best,run);previous=stamp;});
 return {current,best,needsToday,activeDays:Array.from({length:7},(_,i)=>dateAgo(i)).filter(day=>set.has(day)).length};
}
// Read-only facts for the desktop achievement collection. Never infer a
// goal, revision milestone or shared challenge from unrelated XP.
function getAchievementFacts(){
 if(!sameOwner()||!uid||window.StudyLabAccount?.getUser?.()?.is_anonymous)return {};
 const facts={};
 if(cloudEnabled){
  const subjects={};let total=0,days=0;
  for(const day of Object.values(cloudDays||{})){
   let dayTotal=0;
   for(const [name,seconds] of Object.entries(day||{})){
    const amount=Math.max(0,Number(seconds)||0);dayTotal+=amount;total+=amount;
    if(name!=="Other")subjects[name]=(subjects[name]||0)+amount;
   }
   if(dayTotal>=60)days++;
  }
  facts.session=cloudSessions.some(row=>Number(row.seconds)>0);
  facts.hour=total>=3600;facts.subjects=Object.values(subjects).filter(x=>x>=60).length>=3;
  facts.routine=days>=7;facts.balance=Object.values(subjects).filter(x=>x>=3600).length>=3;
  facts.milestone=total>=36000;
 }
 if(taskMode==="account")facts.tasks=data.tasks.filter(t=>t.done).length>=10;
 return facts;
}
window.StudyRoomHistory={getStreakSummary,refresh:refreshCloudHistory,getAchievementFacts};
async function pullCloudHistory(){
 try{
  const account=window.StudyLabAccount;
  if(!account?.ready)return;
  await account.ready;
  const uid=account.getUser?.()?.id;
  if(!uid||!account.client)return;
  const [daily,sessions]=await Promise.all([
   account.client.from("study_room_personal_daily").select("local_day,subject,seconds").eq("user_id",uid).gte("local_day",dateAgo(365)),
   account.client.from("study_room_personal_sessions").select("session_id,subject,started_at,ended_at,seconds").eq("user_id",uid).order("ended_at",{ascending:false}).limit(40)
  ]);
  if(daily.error)throw daily.error;if(sessions.error)throw sessions.error;
  const days={};for(const row of daily.data||[]){days[row.local_day]||={};days[row.local_day][row.subject]=(Number(days[row.local_day][row.subject])||0)+(Number(row.seconds)||0);}
  cloudDays=days;cloudSessions=sessions.data||[];cloudEnabled=true;
  const note=$("slHistoryStorageNote");if(note)note.textContent="Confirmed study time and subject history sync to your StudyLab account. Existing older browser-only study history stays on this device.";
  const marker=panel.querySelector(".sl-local");if(marker)marker.textContent="● CLOUD TIME";
  render(false);renderStreaks();renderSessionHistory();
 }catch(error){console.warn("Study Room cloud history sync:",error?.message||error);const note=$("slHistoryStorageNote");if(note)note.textContent="Couldn’t refresh cloud study history. Your local history is still available.";renderSessionHistory();}
}
// Always enqueue an explicit Pause/End refresh after a request already in flight.
// A dropped request here is what made saved totals appear late even after Pause.
function refreshCloudHistory(){
 cloudRefreshQueue=cloudRefreshQueue.then(pullCloudHistory,pullCloudHistory);
 return cloudRefreshQueue;
}
function refreshAccountData(){
  void refreshCloudHistory();
  void refreshAccountTasks();
}
window.addEventListener("studylab:manual-study-updated",()=>{if(!sameOwner())return;render(false);renderSessionHistory();});
window.addEventListener("online",refreshAccountData);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshAccountData();});
setInterval(refreshAccountData,60000);
refreshAccountData();
})();
