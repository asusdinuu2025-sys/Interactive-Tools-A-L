/* Desktop-only 3A academic preparation. No XP, ranking or timer changes. */
(()=>{
"use strict";
const d=document,w=window,account=()=>w.StudyLabAccount;
const eligible=()=>["desktop","laptop"].includes(d.documentElement.dataset.slLayout)&&!d.documentElement.hasAttribute("data-sl-phone")&&!d.documentElement.hasAttribute("data-sl-tablet");
const labels=["Syllabus coverage","Revision freshness","Past-paper practice","Recent study activity","Subject tasks"],weights=[40,25,20,10,5],colors=["#67a9f7","#42c9a5","#b39af2"];
const name=s=>s==="Information & Communication Technology (ICT)"?"ICT":s==="Combined Mathematics"?"Combined Maths":s;
const E=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
const B=(txt,fn)=>{const b=E("button","sl-prep-button",txt);b.type="button";b.addEventListener("click",fn);return b;};
const field=(caption,input)=>{const l=E("label","sl-prep-field");l.append(E("span","",caption),input);return l;};
const canComplete=u=>u.subtopics.length>0&&u.questions.length>0&&[...u.subtopics,...u.questions].every(x=>x.done);
function mount(progress){
 if(!progress||d.getElementById("slPreparationPanel"))return;
 const panel=E("section","room-panel sl-prep-panel");panel.id="slPreparationPanel";panel.hidden=true;progress.before(panel);
 const nav=d.querySelector(".sl-preparation-nav");
 let state=null,owner=null,mode="loading",selected=0,busy=false,version=0,last=0,dirty=false,openLesson=null;
 const protectedUser=()=>{const u=account()?.getUser?.();return u&&!u.is_anonymous?u.id:null;};
 const rpc=async(fn,args={})=>{const a=account();await a.ready;const before=protectedUser();if(!before)throw Error("Sign in required");const r=await a.client.rpc(fn,args);if(protectedUser()!==before)throw Error("Account changed");if(r.error)throw Error(r.error.message||"Request unavailable");return r.data;};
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
  wrap.append(row,graph,E("p","sl-prep-muted","Feature preview · Subject selection and personal preparation records are locked."),btn);return wrap;
 }
 function render(){
  if(!eligible()){panel.hidden=true;if(nav)nav.hidden=true;panel.replaceChildren();return;}
  panel.hidden=false;if(nav)nav.hidden=false;panel.replaceChildren();
  const head=E("header","sl-prep-head"),copy=E("div");copy.append(E("h2","","3A Preparation"),E("p","sl-prep-muted","Your academic preparation, not predicted exam grades"));head.append(copy,E("span","sl-prep-plus","PLUS"));panel.append(head);
  if(mode==="locked"){panel.append(locked());return;}
  if(mode!=="active"||!state){
   panel.append(E("p","sl-prep-muted",mode==="error"?"Preparation records are unavailable. Your saved records are unchanged.":"Loading preparation…"));
   if(mode==="error")panel.append(B("Retry",()=>refresh(true)));
   return;
  }
  if(state.subjects.length!==3){panel.append(E("p","sl-prep-muted","Complete your academic stream in your profile."));return;}
  const emblems=E("div","sl-prep-emblems");
  state.subjects.forEach((s,i)=>{
   const wrap=E("div","sl-prep-emblem-wrap");
   const b=B("",()=>{selected=i;openLesson=null;dirty=false;render();});b.className="sl-prep-emblem";b.setAttribute("aria-pressed",String(i===selected));b.append(letter(s.configured?s.score:0,colors[i]),E("strong","",s.configured?s.score+"%":"Not set"),E("span","",s.subject?name(s.subject):"Subject "+(i+1)));wrap.append(b);
   if(state.stream==="Other"){
    const input=E("input","room-field");input.value=s.subject||"";input.maxLength=80;input.placeholder="Type subject name";input.setAttribute("aria-label","Subject "+(i+1));input.addEventListener("input",()=>dirty=true);
    const save=B("Save subject",()=>{const v=input.value.trim();if(!v||state.subjects.some((x,k)=>k!==i&&x.subject?.toLowerCase()===v.toLowerCase())){input.setCustomValidity("Enter a different subject name");input.reportValidity();return;}input.setCustomValidity("");dirty=false;selectSubject(i,v);});wrap.append(input,save);
   }else if(i===2){
    const opt=E("select","room-field");opt.setAttribute("aria-label","Choose third subject");opt.add(new Option("Choose third subject",""));const options=state.stream==="Physical Science"?["Chemistry","Information & Communication Technology (ICT)"]:["Physics","Agricultural Science"];
    for(const value of options)opt.add(new Option(name(value),value));opt.value=s.subject||"";opt.disabled=busy;opt.onchange=()=>{if(opt.value)selectSubject(i,opt.value);};wrap.append(opt);
   }
   emblems.append(wrap);
  });panel.append(E("p","sl-prep-muted",state.stream+" · Stream from profile. Third subject suggested only when confirmed study records identify one option."),emblems);
  if(state.subjects.every(s=>s.configured)){
   const scores=state.subjects.map(s=>s.score),avg=scores.reduce((a,b)=>a+b,0)/3,hi=Math.max(...scores),lo=Math.min(...scores);
   const summary=E("div","sl-prep-toolbar");summary.append(E("span","","Overall preparation: "+avg.toFixed(1)+"%"),E("span","",hi?"Relative balance: "+(100*lo/hi).toFixed(1)+"%":"Balance: not started"));panel.append(summary);
   const graph=E("div","sl-prep-comparison");state.subjects.forEach((s,i)=>{const item=E("div","sl-prep-comparison-row"),track=E("div","sl-prep-track"),fill=E("i");fill.style.width=s.score+"%";fill.style.background=colors[i];track.append(fill);item.append(E("span","",name(s.subject)),track,E("strong","",s.score+"%"));graph.append(item);});panel.append(graph);
  }else panel.append(E("p","sl-prep-muted","Choose all three subjects and set up any custom lessons to calculate preparation and balance."));
  const s=state.subjects[selected]||state.subjects[0],detail=E("div","sl-prep-detail");
  if(!s.subject){detail.append(E("p","sl-prep-muted","Choose this subject above to begin."));panel.append(detail);return;}
  detail.append(E("h3","",name(s.subject)),E("p","sl-prep-muted","Confirmed study time (last 7 days): "+s.minutes+" min · Completed subject tasks: "+s.tasks_done+" / "+s.tasks_total));
  if(s.configured){
   const components=E("div","sl-prep-factors");s.components.forEach((v,i)=>{const row=E("div","sl-prep-factor"),track=E("div","sl-prep-track"),fill=E("i");fill.style.width=v+"%";fill.style.background=colors[selected];track.append(fill);row.append(E("span","",labels[i]+" · "+weights[i]+"%"),E("strong","",v+"%"),track);components.append(row);});detail.append(components);
  }
  detail.append(E("h3","","Syllabus lessons"),E("p","sl-prep-muted",s.custom?"Personal lesson plan; not a verified official curriculum.":"Numbered learning units with Sinhala titles and English translations. Check the course guide for your exam year. Lessons have equal weights."));
  if(s.custom){
   const add=E("input","room-field");add.placeholder="New lesson name (English / Sinhala)";add.maxLength=180;add.addEventListener("input",()=>dirty=true);
   const row=E("div","sl-prep-entry");row.append(add,B("+ Add lesson",()=>{if(add.value.trim())change(s,-1,"lesson_add",null,null,add.value.trim());}));detail.append(row);
  }
  const lessonList=E("div","sl-prep-lesson-list");
  for(const [i,u] of s.units.entries()){
   const lesson=E("details","sl-prep-lesson"),summary=E("summary","sl-prep-lesson-summary");
   lesson.classList.toggle("is-completed",Boolean(u.done));
   const number=E("span","sl-prep-number",String(u.id).padStart(2,"0")),title=E("div","sl-prep-lesson-title");
   const doneCount=[...u.subtopics,...u.questions].filter(x=>x.done).length,total=u.subtopics.length+u.questions.length;
   title.append(E("strong","sl-prep-topic-name",u.title),E("small",u.done?"sl-prep-completed-label":"",u.done?"Completed":doneCount+" / "+total+" checklist entries"));
   summary.append(number,title,E("span","sl-prep-lesson-chevron","›"));lesson.append(summary);
   lesson.open=openLesson===i;
   lesson.addEventListener("toggle",()=>{if(lesson.open){openLesson=i;for(const other of lessonList.querySelectorAll("details[open]"))if(other!==lesson)other.open=false;}else if(openLesson===i)openLesson=null;});
   const body=E("div","sl-prep-lesson-body");
   for(const [kind,label,placeholder] of [["subtopics","Subtopics","e.g. My next subtopic"],["questions","Past-paper questions","e.g. 2023 Paper II Q4"]]){
    const section=E("section","sl-prep-checklist"),header=E("div","sl-prep-toolbar"),entries=u[kind];header.append(E("h4","",label),E("small","",entries.filter(x=>x.done).length+" / "+entries.length));section.append(header);
    for(const [k,item] of entries.entries()){
     const row=E("div","sl-prep-checkrow"),check=E("input");row.classList.toggle("is-completed",Boolean(item.done));check.type="checkbox";check.checked=Boolean(item.done);check.disabled=busy;
     check.onchange=()=>change(s,i,"item_toggle",kind,k,null,check.checked);
     const l=E("label"),itemText=E("span","sl-prep-item-text");itemText.append(E("span","sl-prep-item-name",item.title));if(item.done)itemText.append(E("small","sl-prep-completed-label","Completed"));l.append(check,itemText);const remove=B("×",()=>{if(w.confirm("Remove this checklist entry?"))change(s,i,"item_remove",kind,k);});remove.setAttribute("aria-label","Remove "+item.title);row.append(l,remove);section.append(row);
    }
    if(!entries.length)section.append(E("p","sl-prep-muted","No entries yet. Add your own below."));
    const form=E("div","sl-prep-entry"),input=E("input","room-field");input.placeholder=placeholder;input.maxLength=180;input.setAttribute("aria-label","New "+label.toLowerCase()+" entry");input.addEventListener("input",()=>dirty=true);const add=B("+",()=>{if(input.value.trim())change(s,i,"item_add",kind,null,input.value.trim());});add.setAttribute("aria-label","Add "+label.toLowerCase()+" entry");input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();add.click();}});form.append(input,add);section.append(form);body.append(section);
   }
   const complete=E("input");complete.type="checkbox";complete.checked=u.done;complete.disabled=busy||(!u.done&&!canComplete(u));complete.onchange=()=>change(s,i,"lesson_complete",null,null,null,complete.checked);
   const finish=E("label","sl-prep-finish");finish.classList.toggle("is-completed",Boolean(u.done));finish.append(complete,E("strong",u.done?"sl-prep-completed-label":"",u.done?"Completed":"Mark whole lesson complete"));body.append(finish);
   if(!canComplete(u))body.append(E("p","sl-prep-muted","Add and complete subtopics and past-paper questions before confirming the whole lesson."));
   const review=B("Record revision",()=>change(s,i,"review"));review.disabled=!u.done||busy;body.append(review,E("small","sl-prep-muted",u.reviewed?"Last revision: "+u.reviewed:"No revision recorded"));lesson.append(body);lessonList.append(lesson);
  }
  detail.append(lessonList);panel.append(detail,E("p","sl-prep-muted","Private Plus tracking. Self-reported checklist completion is not mastery or a grade prediction. Revision and practice freshness fade over 30 days. Recent study activity is capped, with no hours target or streak requirement. Custom names may not match existing timer records."));
 }
 function selectSubject(i,value){
  selected=i;openLesson=null;
  void write("studylab_preparation_subject",{p_slot:i+1,p_subject:value});
 }
 function change(s,i,action,kind=null,item=null,value=null,done=null){
  if(busy)return;openLesson=i>=0?i:null;
  dirty=false;void write("studylab_preparation_change",{p_subject:s.subject,p_revision:s.revision,p_index:i,p_action:action,p_kind:kind,p_item:item,p_text:value,p_done:done});
 }
 async function write(fn,args){
  if(busy||mode!=="active"||!eligible())return;
  busy=true;const id=owner,token=++version;
  const controls=[...panel.querySelectorAll("button,input,select,textarea")];controls.forEach(control=>control.disabled=true);panel.setAttribute("aria-busy","true");
  try{
   const data=await rpc(fn,args);
   if(owner===id&&protectedUser()===id&&token===version&&eligible()){
    if(!Array.isArray(data?.subjects))throw Error("Invalid preparation response");
    busy=false;state=data;dirty=false;render();
   }
  }catch(e){
   if(owner===id&&protectedUser()===id&&token===version&&eligible()){
    busy=false;render();const msg=E("p","sl-prep-muted",e.message);msg.setAttribute("role","alert");panel.prepend(msg);
   }
  }finally{
   busy=false;panel.removeAttribute("aria-busy");
   if(token!==version)void refresh(true);
  }
 }
 async function refresh(force=false){
  if(!eligible()){version++;state=null;mode="loading";dirty=false;render();return;}
  try{await account()?.ready;}catch(_){}
  if(!eligible())return;
  const id=protectedUser();if(id!==owner){owner=id;state=null;dirty=false;mode="loading";version++;render();}
  if(!id){mode="locked";render();return;}
  if(busy||(!force&&(dirty||d.hidden||Date.now()-last<30000)))return;
  last=Date.now();const token=++version;try{
   const status=await rpc("studylab_plus_status");if(token!==version||protectedUser()!==id||!eligible())return;
   if(!status?.active){state=null;dirty=false;mode="locked";render();return;}
   const data=await rpc("studylab_preparation_get");if(token!==version||protectedUser()!==id||!eligible())return;
   if(!Array.isArray(data?.subjects))throw Error("Preparation unavailable");
   if(!dirty||mode!=="active"){state=data;mode="active";render();}
  }catch(_){if(token===version&&protectedUser()===id){state=null;mode="error";render();}}
 }
 w.addEventListener("studylab:layout-change",()=>void refresh(true));d.addEventListener("studylab:plus-changed",()=>{version++;state=null;dirty=false;mode="loading";render();void refresh(true);});
 w.addEventListener("studylab-profile-updated",()=>void refresh(true));w.addEventListener("studylab:study-history-updated",()=>void refresh());w.addEventListener("studylab:achievement-records",()=>void refresh());
 d.addEventListener("visibilitychange",()=>{if(!d.hidden)void refresh(true);});w.addEventListener("online",()=>void refresh(true));
 account()?.client?.auth?.onAuthStateChange?.(()=>{if(protectedUser()!==owner){state=null;mode="loading";dirty=false;version++;render();w.setTimeout(()=>void refresh(true),0);}});
 w.setInterval(()=>{if(protectedUser()!==owner||!dirty)void refresh();},60000);void refresh(true);
}
w.StudyLabPreparation=Object.freeze({mount});
})();
