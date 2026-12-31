/* StudyLab workspace: local settings, notes and existing resource dashboard integration. */
(function(root){
"use strict";
function deviceType(n={}){
 const u=String(n.userAgent||""),p=String(n.platform||"");
 if(/iPad|Tablet|PlayBook|Silk/i.test(u)||(/Mac/i.test(p)&&Number(n.maxTouchPoints)>1)||(/Android/i.test(u)&&!/Mobile/i.test(u)))return "tablet";
 if(n.userAgentData?.mobile===true||/iPhone|iPod|Windows Phone|Android.*Mobile|Mobile/i.test(u))return "mobile";
 if(n.userAgentData?.mobile===false||/Windows|Macintosh|MacIntel|Linux|CrOS|X11/i.test(u+" "+p))return "desktop";
 return "unknown";
}
function aggregatePresence(state){const counts={desktop:0,mobile:0,tablet:0,unknown:0};for(const a of Object.values(state||{})){if(!Array.isArray(a)||!a.length)continue;const k=a[a.length-1]?.device_type;counts[["desktop","mobile","tablet"].includes(k)?k:"unknown"]++;}return counts;}
if(typeof module!=="undefined"&&module.exports){module.exports={deviceType,aggregatePresence};return;}
if(/\/admin\.html$/i.test(root.location.pathname)){root.StudyLabWorkspace=Object.freeze({deviceType,aggregatePresence});return;}
const d=root.document,KEY="studylab-workspace-settings-v1",PREFIX="studylab-workspace-note-v1:";
function read(k,f){try{return JSON.parse(localStorage.getItem(k))??f;}catch(_){return f;}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(_){return false;}}
let prefs=read(KEY,{});
function apply(){d.documentElement.dataset.slLite=prefs.lite===true?"on":"off";root.dispatchEvent(new Event("studylab-workspace-settings"));}
function setPreference(name,value){if(name!=="lite")return false;prefs={lite:!!value};const ok=write(KEY,prefs);apply();return ok;}
apply();root.addEventListener("storage",e=>{if(e.key===KEY){prefs=read(KEY,{});apply();}});
const E=(tag,text,cls)=>{const x=d.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
const B=(label,fn)=>{const b=E("button",label,"slws-button");b.type="button";b.addEventListener("click",fn);return b;};
function url(value){try{const u=new URL(value,location.href);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch(_){return null;}}
function resources(host,items,remove=false){
 host.replaceChildren();if(!items.length){host.append(E("p",remove?"Save learning resources with their favorite star or the Save button in Recent.":"No learning resources opened yet.","slws-muted"));return;}
 for(const item of items){const href=url(item.url);if(!href)continue;const row=E("div",null,"slws-resource"),a=E("a",null,"slws-resource-link");a.href=href;a.append(E("strong",item.title||"Learning resource"),E("small",item.subject||"StudyLab","slws-muted"));a.addEventListener("click",()=>root.StudyLabResourceDashboard?.record(item));row.append(a);if(remove)row.append(B("Remove",()=>root.StudyLabResourceDashboard?.removeFavorite(item.url)));else{const saved=(root.StudyLabResourceDashboard?.favorites()||[]).some(x=>x.url===item.url);row.append(B(saved?"Saved":"Save",()=>root.StudyLabResourceDashboard?.saveFavorite(item)));}host.append(row);}
}
function notes(host){
 const n=E("textarea"),status=E("p","Loading local note…","slws-muted");n.rows=5;n.maxLength=12000;n.placeholder="Write a study reminder or idea…";n.setAttribute("aria-label","Personal quick notes");n.disabled=true;status.setAttribute("role","status");host.append(n,status);
 let key=null;const current=()=>PREFIX+(root.StudyLabAccount?.getUser?.()?.id||"this-browser");
 Promise.resolve(root.StudyLabAccount?.ready).catch(()=>{}).then(()=>{if(!host.isConnected)return;key=current();n.value=String(read(key,""));n.disabled=false;status.textContent="Saved on this device. Not shared or cloud-synced.";});
 n.addEventListener("input",()=>{if(!key)return;if(current()!==key){n.disabled=true;status.textContent="Account changed. Reload before editing.";return;}const ok=write(key,n.value);status.textContent=ok?"Saved on this device":"Storage unavailable. Copy your note before leaving.";if(ok)root.dispatchEvent(new CustomEvent("studylab-note-change",{detail:key}));});
 function sync(e){if(key&&(e.key===key||e.detail===key)&&d.activeElement!==n)n.value=String(read(key,""));}root.addEventListener("storage",sync);root.addEventListener("studylab-note-change",sync);
}
function settings(host){
 const status=E("p","Settings are saved on this device.","slws-muted");
 const name="lite";
 const row=E("label",null,"slws-setting"),copy=E("span"),input=E("input");copy.append(E("strong","Lite Mode"),E("small","Reduce decorative blur, animation and background effects.","slws-muted"));input.type="checkbox";input.setAttribute("role","switch");input.checked=prefs[name]===true;input.addEventListener("change",()=>{status.textContent=setPreference(name,input.checked)?"Saved on this device":"Applied temporarily; local storage unavailable.";});root.addEventListener("studylab-workspace-settings",()=>{input.checked=prefs[name]===true;});row.append(copy,input);host.append(row);
 const fluid=root.StudyLabFluidUI;
 if(fluid){
  const trow=E("label",null,"slws-setting"),tcopy=E("span"),tinput=E("input");
  tcopy.append(E("strong","Reduce transparency"),E("small","Use solid navigation and dialog surfaces. System preference is always respected.","slws-muted"));
  tinput.type="checkbox";tinput.setAttribute("role","switch");
  const sync=()=>{tinput.checked=fluid.transparencyEnabled();tinput.disabled=fluid.systemReducedTransparency();};
  sync();tinput.addEventListener("change",()=>{status.textContent=fluid.setTransparency(tinput.checked)?"Saved on this device":"Storage unavailable";sync();});
  root.addEventListener("studylab:transparency-change",sync);
  trow.append(tcopy,tinput);host.append(trow);
 }
 const feedback=root.StudyLabDeviceFeedback;
 if(feedback){
  const srow=E("label",null,"slws-setting"),scopy=E("span"),sinput=E("input");
  scopy.append(E("strong","Visual error feedback"),E("small","Brief shake for invalid entries or rejected actions. Available on every device.","slws-muted"));
  sinput.type="checkbox";sinput.setAttribute("role","switch");sinput.checked=feedback.shakeEnabled();
  sinput.addEventListener("change",()=>{status.textContent=feedback.setShake(sinput.checked)?"Saved on this device":"Storage unavailable";sinput.checked=feedback.shakeEnabled();});
  root.addEventListener("studylab:shake-change",()=>{sinput.checked=feedback.shakeEnabled();});
  srow.append(scopy,sinput);host.append(srow);
 }
 if(feedback?.hapticsSupported()){
  const hrow=E("label",null,"slws-setting"),hcopy=E("span"),hinput=E("input");
  hcopy.append(E("strong","Haptic feedback"),E("small","Optional vibration for switches, errors and pull-to-refresh. Off by default.","slws-muted"));
  hinput.type="checkbox";hinput.setAttribute("role","switch");hinput.checked=feedback.hapticsEnabled();
  hinput.addEventListener("change",()=>{status.textContent=feedback.setHaptics(hinput.checked)?"Saved on this device":"Storage unavailable";hinput.checked=feedback.hapticsEnabled();});
  root.addEventListener("studylab:haptics-change",()=>{hinput.checked=feedback.hapticsEnabled();});
  hrow.append(hcopy,hinput);host.append(hrow);
 }
 const keys=E("details",null,"slws-shortcuts");keys.append(E("summary","Keyboard shortcuts"));for(const [k,v] of [["Ctrl/⌘ + K","Search"],["Alt + Q","Quick Access / Workspace"],["Alt + C","Chat"],["Alt + N","Notes"],["Alt + L","Lite Mode"],["Esc","Existing panel close controls"]]){const line=E("div",null,"slws-key");line.append(E("kbd",k),E("span",v));keys.append(line);}keys.append(E("p","Some browser-reserved shortcuts may take priority.","slws-muted"));host.append(keys,status);
}
const activityRoutes={
 "study-room.html":["Live Study Room","/study-room.html?completeProfile=1&returnTo=%2Fstudy-room.html"],
 "maths.html":["Mathematics","/maths.html"],"physics.html":["Physics","/physics.html"],"chemistry.html":["Chemistry","/chemistry.html"],"biology.html":["Biology","/biology.html"],"exam-hub.html":["Past Papers","/exam-hub.html"],"lesson-packs.html":["Free Lesson Packs","/lesson-packs.html"],"Telegram_Channels.html":["A/L Telegram Channels","/Telegram_Channels.html"],"Audio_Books.html":["Audio Books","/Audio_Books.html"],"study-tools.html":["Study Tools","/study-tools.html"],"generalenglish.html":["General English","/generalenglish.html"],"generalknowledge.html":["General Knowledge","/generalknowledge.html"],"git.html":["General Information Technology","/git.html"],"smk-physics-lessons.html":["Physics Lessons","/smk-physics-lessons.html"]
};
const activityKey=()=> "studylab-last-activity-v1:"+(root.StudyLabAccount?.getUser?.()?.id||"this-browser");
function recordActivity(title,path,kind="page"){const href=url(path);if(!href||new URL(href).origin!==location.origin)return;const data={title,url:href,savedAt:Date.now(),kind};write(activityKey(),data);refreshContinue();}
function refreshContinue(){
 const recent=(root.StudyLabResourceDashboard?.recent()||[])[0],activity=read(activityKey(),null),last=activity&&(!recent||activity.savedAt>=Number(recent.savedAt||0))?activity:recent;
 for(const host of d.querySelectorAll("[data-slws-continue]")){
  host.hidden=!last;if(!last)continue;
  if(last.kind){
   host.replaceChildren();const a=E("a",null,"slws-resource slws-activity-link"),href=url(last.url);if(!href||new URL(href).origin!==location.origin){host.hidden=true;continue;}
   a.href=href;const copy=E("span",null,"slws-resource-link");copy.append(E("strong",last.title),E("small","Last visited activity","slws-muted"));const arrow=E("span",null,"slws-activity-arrow");arrow.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';a.append(copy,arrow);
   a.addEventListener("click",event=>{
    const target=new URL(href);
    if(!d.documentElement.dataset.slPhone&&target.hash==="#study-social"&&d.querySelector(".sl-feed-toggle")){event.preventDefault();const b=d.querySelector(".sl-feed-toggle");if(b.getAttribute("aria-expanded")!=="true")b.click();}
    else if(!d.documentElement.dataset.slPhone&&target.hash==="#study-chat"&&(/\/study-room(?:\.html)?$/.test(target.pathname)===/\/study-room(?:\.html)?$/.test(location.pathname))&&d.querySelector("[data-chat-button]")){event.preventDefault();const b=d.querySelector("[data-chat-button]");if(b.getAttribute("aria-expanded")!=="true")b.click();}
    else if(!d.documentElement.dataset.slPhone&&target.hash==="#study-ai"&&(/\/study-room(?:\.html)?$/.test(target.pathname)===/\/study-room(?:\.html)?$/.test(location.pathname))&&d.querySelector("[data-ai-launcher]")){event.preventDefault();const b=d.querySelector("[data-ai-launcher]");if(b.getAttribute("aria-expanded")!=="true")b.click();}
   });host.append(a);
  }else resources(host,[last]);
 }
}
Promise.resolve(root.StudyLabAccount?.ready).catch(()=>{}).then(()=>{const path=location.pathname.split("/").pop(),r=activityRoutes[path]||activityRoutes[path+".html"];if(r)recordActivity(...r);else refreshContinue();});
root.addEventListener("studylab:social-visibility",e=>{if(e.detail?.open)recordActivity("StudyLab Social","/#study-social","social");});
root.addEventListener("studylab-chat-open",()=>recordActivity("StudyLab Chat",/\/study-room(?:\.html)?$/.test(location.pathname)?"/study-room.html#study-chat":"/#study-chat","chat"));
root.addEventListener("studylab-ai-open",()=>recordActivity("AI Tutor",/\/study-room(?:\.html)?$/.test(location.pathname)?"/study-room.html#study-ai":"/#study-ai","ai"));
function resumePanel(){
 if(d.documentElement.dataset.slPhone && d.getElementById("studyLabHomeLayout"))return;
 const hash=location.hash,selector=hash==="#study-chat"?"[data-chat-button]":hash==="#study-ai"?"[data-ai-launcher]":null;
 if(!selector)return;
 const b=d.querySelector(selector);if(!b)return;
 history.replaceState(null,"",location.pathname+location.search);if(b.getAttribute("aria-expanded")!=="true")b.click();
}
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",resumePanel,{once:true});else setTimeout(resumePanel,0);

function mountQuick(panel){if(panel.querySelector(".slws-quick-extra"))return;const c=E("section",null,"study-quick-section slws-continue"),list=E("div");list.dataset.slwsContinue="";c.append(E("div","Continue activity","study-quick-section-title"),list);panel.insertBefore(c,panel.querySelector(".study-quick-progress"));const extra=E("section",null,"study-quick-section slws-quick-extra"),s=E("details"),n=E("details");s.append(E("summary","Workspace settings"));settings(s);n.dataset.slwsNotes="";n.append(E("summary","Quick Notes"));notes(n);extra.append(s,n);panel.append(extra);refreshContinue();}
function mountHome(){
 // Home no longer shows Continue activity on any device. Keep the public
 // hook for older callers and clean up any previous Home instance on resize.
 d.querySelectorAll(".slws-home-continue").forEach(host=>host.remove());
}
function mountRoom(panel,tasks){
 if(!panel||!tasks||panel.querySelector("#slStudyWorkspace"))return;
 const w=E("section",null,"sl-card sl-wide slws-room");w.id="slStudyWorkspace";const head=E("div",null,"sl-head");head.append(E("h3","My Study Workspace"),E("small","Tasks, notes and resources"));const nav=E("div",null,"slws-tabs");nav.setAttribute("role","group");nav.setAttribute("aria-label","Workspace sections");w.append(head,nav);tasks.before(w);
 const bodies=["Tasks","Library","Recent","Notes"].map(label=>[label,E("div",null,"slws-tab-body")]);for(const [,body] of bodies)w.append(body);bodies[0][1].append(tasks);notes(bodies[3][1]);
 const refresh=()=>{resources(bodies[1][1],root.StudyLabResourceDashboard?.favorites()||[],true);resources(bodies[2][1],root.StudyLabResourceDashboard?.recent()||[]);};
 function select(name,focus=false){if(!bodies.some(([label])=>label===name))name="Tasks";for(const [label,body] of bodies){body.hidden=label!==name;nav.querySelector('[data-tab="'+label+'"]')?.setAttribute("aria-pressed",String(label===name));}if(name==="Library"||name==="Recent")refresh();if(focus){w.scrollIntoView?.({block:"start",behavior:"auto"});if(name==="Notes")bodies[3][1].querySelector("textarea")?.focus();}}
 for(const [label] of bodies){const b=B(label,()=>select(label));b.dataset.tab=label;nav.append(b);}select("Tasks");root.addEventListener("studylab-resource-dashboard-change",refresh);w.addEventListener("studylab-workspace-open",e=>select(e.detail||"Tasks",true));
}
function openQuick(note=false){const w=d.getElementById("slStudyWorkspace");if(w){w.dispatchEvent(new CustomEvent("studylab-workspace-open",{detail:note?"Notes":"Tasks"}));return true;}const p=d.getElementById("studyQuickAccessPanel"),b=d.getElementById("studyQuickButton");if(!p||!b)return false;if(p.hidden)b.click();if(note){const n=p.querySelector("[data-slws-notes]");if(n){n.open=true;requestAnimationFrame(()=>{n.scrollIntoView?.({block:"nearest"});n.querySelector("textarea")?.focus();});}}return true;}
d.addEventListener("keydown",e=>{if(e.defaultPrevented||e.repeat||e.isComposing||e.shiftKey||e.target?.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])"))return;const k=String(e.key).toLowerCase();let handled=false;if((e.ctrlKey||e.metaKey)&&!e.altKey&&k==="k"){const b=d.getElementById("studyHeaderSearchButton");if(b){if(b.getAttribute("aria-expanded")!=="true")b.click();else d.querySelector("#studyHeaderSearchPanel input")?.focus();handled=true;}else handled=!!root.StudyLabResourceDashboard?.focusSearch();}else if(e.altKey&&!e.ctrlKey&&!e.metaKey){if(k==="q")handled=openQuick();if(k==="n")handled=openQuick(true);if(k==="c"){const b=d.querySelector("[data-chat-button]");if(b){if(b.getAttribute("aria-expanded")!=="true")b.click();handled=true;}}if(k==="l"){setPreference("lite",!prefs.lite);handled=true;}}if(handled)e.preventDefault();});
root.addEventListener("studylab-resource-dashboard-change",refreshContinue);
root.addEventListener("studylab:layout-change",mountHome);
root.StudyLabWorkspace=Object.freeze({deviceType,aggregatePresence,mountQuick,mountHome,mountRoom,setPreference});
})(typeof window!=="undefined"?window:globalThis);
