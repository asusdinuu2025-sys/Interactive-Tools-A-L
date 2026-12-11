/* Desktop-only 3A academic preparation. No XP, ranking or timer changes. */
(()=>{
"use strict";
const d=document,w=window,account=()=>w.StudyLabAccount;
const eligible=()=>["desktop","laptop"].includes(d.documentElement.dataset.slLayout)&&!d.documentElement.hasAttribute("data-sl-phone")&&!d.documentElement.hasAttribute("data-sl-tablet");
const labels=["Syllabus coverage","Revision freshness","Marked practice","Weekly study plan","Subject tasks"],weights=[40,25,20,10,5],colors=["#67a9f7","#42c9a5","#b39af2"];
const name=s=>s==="Information & Communication Technology (ICT)"?"ICT":s==="Combined Mathematics"?"Combined Maths":s;
const E=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
const B=(txt,fn)=>{const b=E("button","sl-prep-button",txt);b.type="button";b.addEventListener("click",fn);return b;};
const field=(caption,input)=>{const l=E("label","sl-prep-field");l.append(E("span","",caption),input);return l;};
// Isolated sample data on deploy previews; production never enters demo mode.
const isPreview=/^deploy-preview-\d+--studylablk\.netlify\.app$/i.test(w.location.hostname);
const isDemo=isPreview&&new URLSearchParams(w.location.search).get("prepDemo")!=="0";
const demoSubject=(subject,i)=>({subject,configured:true,score:0,components:[0,0,0,0,0],minutes:[90,125,45][i],weekly_minutes:150,tasks_done:[2,3,1][i],tasks_total:4,revision:1,units:[
 {title:"Example unit 1",weight:20,done:true,reviewAge:2,practiceAge:3,reviewed:"2 days ago (demo)",mark:80},
 {title:"Example unit 2",weight:30,done:i!==2,reviewAge:i===1?1:8,practiceAge:5,reviewed:i===2?null:i===1?"1 day ago (demo)":"8 days ago (demo)",mark:i===2?null:72},
 {title:"Example unit 3",weight:50,done:i===1,reviewAge:9,practiceAge:7,reviewed:i===1?"9 days ago (demo)":null,mark:i===1?65:null}
]});
function calculateDemo(s){
 const total=s.units.reduce((sum,u)=>sum+u.weight,0),fresh=age=>Number.isFinite(age)?Math.max(0,1-age/30):0;
 const factor=f=>100*s.units.reduce((sum,u)=>sum+(u.done?u.weight*f(u):0),0)/total;
 const values=[factor(()=>1),factor(u=>u.reviewed?fresh(u.reviewAge):0),factor(u=>u.mark==null?0:u.mark/100*fresh(u.practiceAge)),s.weekly_minutes>0?Math.min(100,100*s.minutes/s.weekly_minutes):0,s.tasks_total?100*s.tasks_done/s.tasks_total:0];
 s.score=Math.floor(values.reduce((sum,v,i)=>sum+v*weights[i]/100,0)*10)/10;s.components=values.map(v=>Math.round(v*10)/10);return s;
}
function mount(progress){
 if(!progress||d.getElementById("slPreparationPanel"))return;
 const panel=E("section","room-panel sl-prep-panel");panel.id="slPreparationPanel";panel.hidden=true;progress.before(panel);
 const nav=d.querySelector(".sl-preparation-nav");
 let state=null,owner=null,mode="loading",selected=0,busy=false,version=0,last=0,demoPlus=true,demoStream="Physical Science",demoOption="Chemistry",dirty=false;
 const uid=()=>account()?.getUser?.()?.id||null;
 const protectedUser=()=>{const u=account()?.getUser?.();return u&&!u.is_anonymous?u.id:null;};
 const rpc=async(fn,args={})=>{const a=account();await a.ready;const before=protectedUser();if(!before)throw Error("Sign in required");const r=await a.client.rpc(fn,args);if(protectedUser()!==before)throw Error("Account changed");if(r.error)throw Error(r.error.message||"Request unavailable");return r.data;};
 const sampleRecords=new Map();
 const demoState=()=>({stream:demoStream,subjects:(demoStream==="Physical Science"?["Combined Mathematics","Physics",demoOption]:["Biology","Chemistry",demoOption]).map((subject,i)=>{if(!sampleRecords.has(subject))sampleRecords.set(subject,demoSubject(subject,i));return calculateDemo(sampleRecords.get(subject));})});
 function letter(score,color){
  const ns="http://www.w3.org/2000/svg",svg=d.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 110 140");svg.setAttribute("aria-hidden","true");
  const path="M39 12H71L105 126H78L71 101H39L32 126H5Z M46 79H64L55 43Z";
  const make=(tag,attrs)=>{const n=d.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  const id="sl-prep-clip-"+Math.random().toString(36).slice(2),defs=make("defs",{}),clip=make("clipPath",{id});clip.append(make("path",{d:path,"clip-rule":"evenodd"}));defs.append(clip);svg.append(defs,make("path",{d:path,"fill-rule":"evenodd",fill:"var(--room-input)",stroke:color,"stroke-width":"1.2"}));
  const y=126-Math.max(0,Math.min(100,score))*1.14;svg.append(make("path",{d:score>=100?"M0 0H110V140H0Z":score<=0?"M0 140H110V140H0Z":"M0 "+y+" Q28 "+(y-5)+" 55 "+y+" T110 "+y+" V140H0Z",fill:color,"clip-path":"url(#"+id+")",opacity:".9"}));return svg;
 }
 function locked(){
  const wrap=E("div","sl-prep-locked");const row=E("div","sl-prep-emblems");
  for(const [i,s] of ["Subject 1","Subject 2","Subject 3"].entries()){const c=E("div","sl-prep-emblem");c.append(letter([76,57,32][i],"#89919f"),E("span","",s));row.append(c);}
  const graph=E("div","sl-prep-trailer");for(const h of [30,65,48,82,60,92,74]){const bar=E("i");bar.style.height=h+"%";graph.append(bar);}
  const btn=B("Explore StudyLab Plus",()=>w.StudyLabPlus?.open?.());
  wrap.append(row,graph,E("p","sl-prep-muted","Illustrative preview only · Subject selection and detailed records are locked."),btn);return wrap;
 }
 function render(){
  if(!eligible()){panel.hidden=true;if(nav)nav.hidden=true;panel.replaceChildren();return;}
  panel.hidden=false;if(nav)nav.hidden=false;panel.replaceChildren();
  const head=E("header","sl-prep-head"),copy=E("div");copy.append(E("h2","","3A Preparation"),E("p","sl-prep-muted","Your academic preparation, not predicted exam grades"));head.append(copy,E("span","sl-prep-plus","PLUS"));panel.append(head);
  if(isDemo){const controls=E("div","sl-prep-toolbar");controls.append(E("span","sl-prep-muted","Preview only · sample records"),B(demoPlus?"Show Free preview":"Show Plus preview",()=>{demoPlus=!demoPlus;mode=demoPlus?"active":"locked";render();}));if(demoPlus){controls.append(B("Simulate 7 days without new records",()=>{for(const s of sampleRecords.values()){for(const u of s.units){if(u.reviewed){u.reviewAge+=7;u.reviewed=u.reviewAge+" days ago (demo)";}if(u.mark!=null)u.practiceAge+=7;}s.minutes=0;s.tasks_done=0;s.tasks_total=0;}state=demoState();render();}),B("Reset sample",()=>{sampleRecords.clear();state=demoState();selected=0;render();}));}panel.append(controls);}
  if(mode==="locked"){panel.append(locked());return;}
  if(mode!=="active"||!state){panel.append(E("p","sl-prep-muted",mode==="error"?(isPreview?"Real-account preparation is unavailable. Use the isolated sample preview to test the design.":"Preparation records are unavailable. Your saved records are unchanged."):"Loading preparation…"));if(mode==="error"){panel.append(B("Retry",()=>refresh(true)));if(isPreview)panel.append(B("Open sample preview",()=>{const url=new URL(w.location.href);url.searchParams.set("prepDemo","1");w.location.assign(url.href);}));}return;}
  if(isDemo){const stream=E("select","room-field");for(const s of ["Physical Science","Biological Science"])stream.add(new Option(s,s));stream.value=demoStream;stream.onchange=()=>{demoStream=stream.value;demoOption=demoStream==="Physical Science"?"Chemistry":"Physics";state=demoState();selected=0;render();};panel.append(field("Demo academic stream",stream));}
  if(state.subjects.length!==3){panel.append(E("p","sl-prep-muted","The supported Physical Science and Biological Science combinations are loaded from your profile. Update your profile if appropriate."));return;}
  const opt=E("select","room-field");const options=state.stream==="Physical Science"?["Chemistry","Information & Communication Technology (ICT)"]:["Physics","Agricultural Science"];
  for(const s of options)opt.add(new Option(name(s),s));opt.value=state.subjects[2].subject;opt.disabled=busy;
  opt.onchange=()=>{if(isDemo){demoOption=opt.value;state=demoState();selected=0;render();}else void write("studylab_preparation_option",{p_subject:opt.value});};
  panel.append(field(state.stream+" · Third subject",opt));
  const emblems=E("div","sl-prep-emblems");
  state.subjects.forEach((s,i)=>{const b=B("",()=>{selected=i;dirty=false;render();});b.className="sl-prep-emblem";b.setAttribute("aria-pressed",String(i===selected));b.append(letter(s.configured?s.score:0,colors[i]),E("strong","",s.configured?s.score+"%":"Not set"),E("span","",name(s.subject)));emblems.append(b);});panel.append(emblems);
  if(state.subjects.every(s=>s.configured)){
   const scores=state.subjects.map(s=>s.score),avg=scores.reduce((a,b)=>a+b,0)/3,hi=Math.max(...scores),lo=Math.min(...scores);
   const summary=E("div","sl-prep-toolbar");summary.append(E("span","","Overall preparation: "+avg.toFixed(1)+"%"),E("span","",hi?"Relative balance: "+(100*lo/hi).toFixed(1)+"%":"Balance: not started"));panel.append(summary);
   const graph=E("div","sl-prep-comparison");state.subjects.forEach((s,i)=>{const item=E("div","sl-prep-comparison-row"),track=E("div","sl-prep-track"),fill=E("i");fill.style.width=s.score+"%";fill.style.background=colors[i];track.append(fill);item.append(E("span","",name(s.subject)),track,E("strong","",s.score+"%"));graph.append(item);});panel.append(graph);
  }else panel.append(E("p","sl-prep-muted","Set up all three subject checklists to calculate overall preparation and balance."));
  const s=state.subjects[selected]||state.subjects[0];const detail=E("div","sl-prep-detail");detail.append(E("h3","",name(s.subject)),E("p","sl-prep-muted","Confirmed study time (last 7 days): "+s.minutes+" min · Completed subject tasks: "+s.tasks_done+" / "+s.tasks_total));
  if(!s.configured){
   const units=E("textarea","room-field");units.rows=6;units.placeholder="Unit name | teaching periods\nOne full syllabus unit per line";units.addEventListener("input",()=>dirty=true);
   const target=E("input","room-field");target.type="number";target.min="0";target.max="600";target.value="0";target.addEventListener("input",()=>dirty=true);
   const confirm=E("input");confirm.type="checkbox";confirm.addEventListener("change",()=>dirty=true);
   const message=E("p","sl-prep-muted","Use the full official syllabus for your exam year, not only completed units. Teaching periods weight coverage; this is a student-confirmed checklist, not an independently verified syllabus.");
   const link=E("a","","Open NIE syllabuses");link.href="https://nie.lk/selesyll";link.target="_blank";link.rel="noopener noreferrer";
   const save=B("Save syllabus checklist",()=>{const rows=units.value.split(/\n/).map(x=>x.trim()).filter(Boolean).map(x=>{const parts=x.split("|");return {title:parts[0].trim(),weight:Number(parts[1]||1)};});if(!confirm.checked||rows.length<2||rows.length>100||rows.some(x=>!x.title||!Number.isInteger(x.weight)||x.weight<1||x.weight>500)){message.textContent="Confirm your full syllabus and enter 2–100 valid units with optional teaching periods.";return;}dirty=false;void write("studylab_preparation_setup",{p_subject:s.subject,p_minutes:Number(target.value),p_units:rows});});
   detail.append(message,link,field("Full syllabus checklist",units),field("Optional weekly study target (minutes)",target),field("I checked this list against my full syllabus",confirm),save);
  }else{
   const components=E("div","sl-prep-factors");s.components.forEach((v,i)=>{const row=E("div","sl-prep-factor"),track=E("div","sl-prep-track"),fill=E("i");fill.style.width=v+"%";fill.style.background=colors[selected];track.append(fill);row.append(E("span","",labels[i]+" · "+weights[i]+"%"),E("strong","",v+"%"),track);components.append(row);});detail.append(components);
   const target=E("input","room-field");target.type="number";target.min="0";target.max="600";target.value=String(s.weekly_minutes);target.addEventListener("input",()=>dirty=true);
   const planRow=E("div","sl-prep-toolbar");planRow.append(field("Weekly target (minutes; 0 = not set)",target),B("Save target",()=>{dirty=false;record(s,-1,"weekly_target",Number(target.value));}));detail.append(planRow,E("h3","","Syllabus checklist"),E("p","sl-prep-muted","Completion, revision and marked practice are self-reported. Revision and practice freshness fade over 30 days; completion stays saved."));
   for(const [i,u] of s.units.entries()){
    const line=E("div","sl-prep-unit"),title=E("div");title.append(E("strong","",u.title),E("small","",u.weight+" weight · Revision: "+(u.reviewed||"not recorded")+" · Practice: "+(u.mark==null?"not recorded":u.mark+"%")));const actions=E("div","sl-prep-toolbar"),mark=E("input","room-field");mark.type="number";mark.min="0";mark.max="100";mark.placeholder="Mark %";mark.setAttribute("aria-label","Marked practice percentage for "+u.title);mark.addEventListener("input",()=>dirty=true);
    const done=B(u.done?"Completed ✓":"Mark complete",()=>record(s,i,"complete",u.done?0:1)),review=B("Record revision",()=>record(s,i,"review",null)),practice=B("Save practice",()=>{if(mark.value===""||!Number.isInteger(Number(mark.value))||Number(mark.value)<0||Number(mark.value)>100)return;dirty=false;record(s,i,"practice",Number(mark.value));});
    review.disabled=practice.disabled=mark.disabled=!u.done||busy;done.disabled=busy;actions.append(done,review,mark,practice);line.append(title,actions);detail.append(line);
   }
  }
  panel.append(detail,E("p","sl-prep-muted","Private Plus tracking · No XP or payment bonuses · No daily streak requirement · Missing evidence contributes zero, not a predicted exam result."));
 }
 function record(s,i,action,value){if(isDemo){const u=s.units[i];if(action==="complete")u.done=!!value;if(action==="review"){u.reviewed="Today (demo)";u.reviewAge=0;}if(action==="practice"){u.mark=value;u.practiceAge=0;}if(action==="weekly_target"){if(!Number.isInteger(value)||value<0||value>600)return;s.weekly_minutes=value;}calculateDemo(s);dirty=false;render();return;}void write("studylab_preparation_record",{p_subject:s.subject,p_revision:s.revision,p_index:i,p_action:action,p_value:value});}
 async function write(fn,args){if(busy||mode!=="active"||!eligible()||isDemo)return;busy=true;const id=owner;version++;try{const data=await rpc(fn,args);busy=false;if(owner===id&&protectedUser()===id){state=data;dirty=false;render();}}catch(e){busy=false;if(owner===id&&protectedUser()===id){const msg=E("p","sl-prep-muted",e.message);msg.setAttribute("role","alert");panel.prepend(msg);}}finally{busy=false;}}
 async function refresh(force=false){
  if(!eligible()){version++;state=null;mode="loading";dirty=false;render();return;}
  if(isDemo){if(!state)state=demoState();mode=demoPlus?"active":"locked";if(!dirty||force)render();return;}
  try{await account()?.ready;}catch(_){}
  if(!eligible())return;
  const id=protectedUser();if(id!==owner){owner=id;state=null;dirty=false;mode="loading";version++;render();}
  if(!id){mode="locked";render();return;}
  if(busy||(!force&&(dirty||d.hidden||Date.now()-last<30000)))return;
  last=Date.now();const token=++version;try{
   const status=await w.StudyLabPlus?.status?.();if(token!==version||protectedUser()!==id||!eligible())return;
   if(!status?.active){state=null;dirty=false;mode="locked";render();return;}
   const data=await rpc("studylab_preparation_get");if(token!==version||protectedUser()!==id||!eligible())return;
   if(!Array.isArray(data?.subjects))throw Error("Preparation unavailable");
   if(!dirty||mode!=="active"){state=data;mode="active";render();}
  }catch(_){if(token===version&&protectedUser()===id){state=null;mode="error";render();}}
 }
 w.addEventListener("studylab:layout-change",()=>void refresh(true));d.addEventListener("studylab:plus-changed",()=>{if(isDemo)return;state=null;dirty=false;mode="loading";render();void refresh(true);});
 w.addEventListener("studylab-profile-updated",()=>void refresh(true));w.addEventListener("studylab:study-history-updated",()=>void refresh());w.addEventListener("studylab:achievement-records",()=>void refresh());
 d.addEventListener("visibilitychange",()=>{if(!d.hidden&&!isDemo)void refresh(true);});w.addEventListener("online",()=>void refresh(true));
 account()?.client?.auth?.onAuthStateChange?.(()=>{if(!isDemo&&protectedUser()!==owner){state=null;mode="loading";dirty=false;version++;render();w.setTimeout(()=>void refresh(true),0);}});
 if(!isDemo)w.setInterval(()=>{if(protectedUser()!==owner||!dirty)void refresh();},60000);void refresh(true);
}
w.StudyLabPreparation=Object.freeze({mount});
})();
