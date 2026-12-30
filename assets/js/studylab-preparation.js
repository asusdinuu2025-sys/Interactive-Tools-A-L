/* 3A academic preparation in the shared Study Room and mobile Study section. */
(()=>{
"use strict";
const d=document,w=window,account=()=>w.StudyLabAccount;
const isPhone=()=>d.documentElement.hasAttribute("data-sl-phone");
const eligible=()=>isPhone()||["desktop","laptop","tablet"].includes(d.documentElement.dataset.slLayout);
const labels=["Syllabus coverage","Past-paper practice","Study time"],weights=[40,20,40],colors=["#67a9f7","#42c9a5","#b39af2"];
const preparationComponents=subject=>{
 const values=Array.isArray(subject?.components)?subject.components:[];
 return values.length>=5?[values[0],values[2],values[3]]:values.slice(0,3);
};
const preparationScore=subject=>{
 const [coverage=0,practice=0,study=0]=preparationComponents(subject).map(value=>Number(value)||0);
 return Math.floor((coverage*.4+practice*.2+study*.4)*10)/10;
};
const name=s=>s==="Information & Communication Technology (ICT)"?"ICT":s==="Combined Mathematics"?"Combined Maths":s;
const E=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
const B=(txt,fn)=>{const b=E("button","sl-prep-button",txt);b.type="button";b.addEventListener("click",fn);return b;};
const field=(caption,input)=>{const l=E("label","sl-prep-field");l.append(E("span","",caption),input);return l;};
const completionPetActions={
 subtopics:"preparation-subtopic-completed",
 questions:"preparation-question-completed",
 lesson:"preparation-topic-completed"
};
// Original, quiet synthesized cues; no music files or network requests.
const completionTones={
 subtopics:[[660,0,.15]],
 questions:[[660,0,.14],[880,.12,.18]],
 lesson:[[523.25,0,.28],[659.25,.09,.30],[783.99,.18,.40]]
};
function completionCue(args,before,after){
 if(args.p_done!==true)return null;
 const locate=data=>data?.subjects?.find(s=>s.subject===args.p_subject)?.units?.[args.p_index];
 const old=locate(before),next=locate(after);
 if(!old||!next)return null;
 if(args.p_action==="lesson_complete")return old.done!==true&&next.done===true?"lesson":null;
 if(args.p_action!=="item_toggle"||!["subtopics","questions"].includes(args.p_kind))return null;
 return old[args.p_kind]?.[args.p_item]?.done===false&&next[args.p_kind]?.[args.p_item]?.done===true?args.p_kind:null;
}
function playCompletion(ctx,cue){
 if(ctx?.state!=="running"||!completionTones[cue])return;
 const start=ctx.currentTime+.015,master=ctx.createGain();master.gain.value=.25;master.connect(ctx.destination);
 let end=start;
 for(const [frequency,offset,duration] of completionTones[cue]){
  const time=start+offset,osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type="sine";osc.frequency.value=frequency;
  gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(.7,time+.018);
  gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
  osc.connect(gain);gain.connect(master);osc.start(time);osc.stop(time+duration+.01);
  osc.onended=()=>{osc.disconnect();gain.disconnect();};end=Math.max(end,time+duration+.01);
 }
 // Disconnect after the final note; failure to play never affects saving.
 w.setTimeout(()=>{try{master.disconnect();}catch(_){}},Math.ceil((end-start)*1000)+100);
}
function mount(progress){
 if(!progress||d.getElementById("slPreparationPanel"))return;
 const panel=E("section","room-panel sl-prep-panel");panel.id="slPreparationPanel";panel.hidden=true;
 const phoneSectionOpen=()=>!isPhone()||w.location.hash==="#"+panel.id;
 panel.toggleAttribute("data-sl-phone-inactive",!phoneSectionOpen());
 progress.before(panel);
 const nav=d.querySelector(".sl-preparation-nav");
 let state=null,owner=null,mode="loading",selected=0,busy=false,version=0,last=0,dirty=false,openLesson=null,openKind=null;
 let layoutEligible=eligible(),summaryOpen=false;
 const soundPreferences=new Map();let soundContext=null;
 const soundKey=id=>"sl-preparation-sound:"+id;
 const soundEnabled=id=>{if(!id)return false;if(soundPreferences.has(id))return soundPreferences.get(id);try{return w.localStorage.getItem(soundKey(id))!=="off";}catch(_){return true;}};
 function setSound(id,on){if(!id)return;soundPreferences.set(id,on);try{w.localStorage.setItem(soundKey(id),on?"on":"off");}catch(_){}if(!on&&soundContext?.state==="running")void soundContext.suspend().catch(()=>{});}
 function unlockSound(){try{const Audio=w.AudioContext||w.webkitAudioContext;if(!Audio)return Promise.resolve(null);if(!soundContext||soundContext.state==="closed")soundContext=new Audio();const ctx=soundContext;return ctx.state==="running"?Promise.resolve(ctx):ctx.resume().then(()=>ctx,()=>null);}catch(_){return Promise.resolve(null);}}
 const protectedUser=()=>{const u=account()?.getUser?.();return u&&!u.is_anonymous?u.id:null;};
 const rpc=async(fn,args={})=>{const a=account();await a.ready;const before=protectedUser();if(!before)throw Error("Sign in required");const r=await a.client.rpc(fn,args);if(protectedUser()!==before)throw Error("Account changed");if(r.error)throw Error(r.error.message||"Request unavailable");return r.data;};
 function letter(score,color){
  const ns="http://www.w3.org/2000/svg",svg=d.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 110 140");svg.setAttribute("aria-hidden","true");
  const path="M39 12H71L105 126H78L71 101H39L32 126H5Z M46 79H64L55 43Z";
  const make=(tag,attrs)=>{const n=d.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  const id="sl-prep-clip-"+Math.random().toString(36).slice(2),defs=make("defs",{}),clip=make("clipPath",{id});clip.append(make("path",{d:path,"clip-rule":"evenodd"}));defs.append(clip);svg.append(defs,make("path",{d:path,"fill-rule":"evenodd",fill:"var(--room-input)",stroke:color,"stroke-width":"1.2"}));
  const y=126-Math.max(0,Math.min(100,score))*1.14;svg.append(make("path",{d:score>=100?"M0 0H110V140H0Z":score<=0?"M0 140H110V140H0Z":"M0 "+y+" Q28 "+(y-5)+" 55 "+y+" T110 "+y+" V140H0Z",fill:color,"clip-path":"url(#"+id+")",opacity:".9"}));return svg;
 }
 // Reuse the existing membership purchase dialog, not the public pricing page.
 // When the Study Room is embedded on phones, open in the matching Home shell
 // so the purchase dialog is not clipped by the embedded Study section.
 function openMembership(){
  let host=w;
  try{
   if(w.parent!==w&&d.documentElement.hasAttribute("data-sl-phone-embedded")&&
      w.parent.location.origin===w.location.origin&&
      w.parent.StudyLabAccount?.getUser?.()?.id===account()?.getUser?.()?.id&&
      typeof w.parent.StudyLabPlus?.open==="function")host=w.parent;
  }catch(_){}
  if(typeof host.StudyLabPlus?.open==="function")void host.StudyLabPlus.open("3A Preparation");
  else host.StudyLabAuthGateway?.open();
 }
 // Public, non-personal feature illustration. No account preparation RPC for Free.
 function lockedView(){
  const catalogue=w.StudyLabPreparationCatalog||{};
  return {stream:"Physical Science",subjects:["Combined Mathematics","Physics","Chemistry"].map((subject,i)=>({subject,configured:true,custom:false,score:[70,52,34][i],minutes:0,components:[0,0,0],units:(isPhone()?(catalogue[subject]||[]).slice(0,2):(catalogue[subject]||[])).map((u,k)=>({...u,done:false,subtopics:i===1&&k===0?[{title:"Example subtopic",done:false}]:[],questions:i===1&&k===0?[{title:"Example past-paper question",done:false}]:[]}))}))};
 }
 function render(){
  if(!eligible()){panel.hidden=true;if(nav)nav.hidden=true;panel.replaceChildren();return;}
  summaryOpen=panel.querySelector(".sl-prep-mobile-summary")?.open??summaryOpen;
  panel.hidden=false;if(nav)nav.hidden=false;panel.replaceChildren();
  const head=E("header","sl-prep-head"),copy=E("div");copy.append(E("h2","","3A Preparation"),E("p","sl-prep-muted","Your academic preparation, not predicted exam grades"));const headActions=E("div","sl-prep-head-actions");
  if(mode==="active"&&owner){const on=soundEnabled(owner),toggle=B(on?"Sound on":"Sound off",()=>{if(busy)return;const next=!soundEnabled(owner);setSound(owner,next);if(next)void unlockSound();render();});toggle.classList.add("sl-prep-sound-toggle");toggle.setAttribute("aria-pressed",String(on));toggle.setAttribute("aria-label","Preparation completion sounds");toggle.title=on?"Mute completion sounds":"Enable completion sounds";headActions.append(toggle);}
  headActions.append(E("span","sl-prep-plus","PLUS"));head.append(copy,headActions);panel.append(head);
  const locked=mode==="locked";
  const view=locked?lockedView():state;
  if(!locked&&(mode!=="active"||!view)){
   panel.append(E("p","sl-prep-muted",mode==="error"?"Preparation records are unavailable. Your saved records are unchanged.":"Loading preparation…"));
   if(mode==="error")panel.append(B("Retry",()=>refresh(true)));
   return;
  }
  if(view.subjects.length!==3){panel.append(E("p","sl-prep-muted","Complete your academic stream in your profile."));return;}
  const content=E("div","sl-prep-content");
  const phone=isPhone();
  if(locked){
   const banner=E("div","sl-prep-lock-banner");banner.append(E("strong","","Explore 3A Preparation with Plus"),E("p","sl-prep-muted","Locked illustration · No personal preparation data is displayed."));const purchase=B("Get StudyLab Plus",openMembership);
   banner.append(purchase);panel.append(banner);
   const shell=E("div","sl-prep-lock-shell");content.inert=true;content.setAttribute("aria-hidden","true");shell.append(content);
   if(!phone){
    const overlay=B("",openMembership);overlay.className="sl-prep-lock-overlay";overlay.setAttribute("aria-label","Unlock 3A Preparation with StudyLab Plus");shell.append(overlay);
   }
   panel.append(shell);
  }else panel.append(content);
  const activeIndex=locked?1:selected;
  const overview=E("div","sl-prep-overview"),emblems=E("div","sl-prep-emblems"),overviewStats=E("div","sl-prep-overview-stats");
  const settings=phone?E("div","sl-prep-mobile-subject-settings"):null;
  view.subjects.forEach((s,i)=>{
   const wrap=E("div","sl-prep-emblem-wrap");
   const b=B("",()=>{selected=i;openLesson=null;openKind=null;dirty=false;render();});b.className="sl-prep-emblem";b.setAttribute("aria-pressed",String(i===activeIndex));b.append(letter(s.configured?s.score:0,colors[i]),E("strong","",locked?"Locked":s.configured?s.score+"%":"Not set"),E("span","",s.subject?name(s.subject):"Subject "+(i+1)));wrap.append(b);
   if(view.stream==="Other"&&(!phone||i===activeIndex)){
    const input=E("input","room-field");input.value=s.subject||"";input.maxLength=80;input.placeholder="Type subject name";input.setAttribute("aria-label","Subject "+(i+1));input.addEventListener("input",()=>dirty=true);
    const save=B(s.subject?"Edit subject":"Add subject",()=>{const v=input.value.trim();if(!v||view.subjects.some((x,k)=>k!==i&&x.subject?.toLowerCase()===v.toLowerCase())){input.setCustomValidity("Enter a different subject name");input.reportValidity();return;}input.setCustomValidity("");dirty=false;selectSubject(i,v);});
    if(settings){const label=E("label","sl-prep-mobile-field","Subject "+(i+1)+" name");label.append(input);settings.append(label,save);}
    else wrap.append(input,save);
   }
   emblems.append(wrap);
  });content.append(E("p","sl-prep-muted",locked?"Example subject combination · Your profile determines your subjects with Plus.":view.stream==="Other"?"Other-stream subjects can be managed here. Standard-stream subjects follow Edit Profile; change the third subject there.":"Your three subjects are taken directly from Edit Profile. To change the third subject, use Edit Profile."),overview);
  overview.append(emblems);
  if(settings?.childElementCount)overview.append(settings);
  if(phone&&!locked){
   const summary=E("details","sl-prep-mobile-summary");
   summary.open=summaryOpen;
   summary.append(E("summary","","Preparation and subject balance"),overviewStats);
   overview.append(summary);
  }else overview.append(overviewStats);
  if(view.subjects.every(s=>s.configured)){
   const scores=view.subjects.map(s=>locked?s.score:preparationScore(s)),avg=scores.reduce((a,b)=>a+b,0)/3,hi=Math.max(...scores),lo=Math.min(...scores);
   const summary=E("div","sl-prep-toolbar");summary.append(E("span","",locked?"Overall preparation: locked":"Overall preparation: "+avg.toFixed(1)+"%"),E("span","",locked?"Relative balance: locked":hi?"Relative balance: "+(100*lo/hi).toFixed(1)+"%":"Balance: not started"));overviewStats.append(summary);
   const graph=E("div","sl-prep-comparison");view.subjects.forEach((s,i)=>{const score=locked?s.score:scores[i],item=E("div","sl-prep-comparison-row"),track=E("div","sl-prep-track"),fill=E("i");fill.style.width=score+"%";fill.style.background=colors[i];track.append(fill);item.append(E("span","",name(s.subject)),track,E("strong","",locked?"—":score+"%"));graph.append(item);});overviewStats.append(graph);
  }else overviewStats.append(E("p","sl-prep-muted","Choose all three subjects and set up any custom lessons to calculate preparation and balance."));
  const s=view.subjects[activeIndex]||view.subjects[0],detail=E("div","sl-prep-detail");
  if(!s.subject){detail.append(E("p","sl-prep-muted","Choose this subject above to begin."));content.append(detail);return;}
  detail.append(E("h3","",name(s.subject)),E("p","sl-prep-muted",locked?"Personal study time is locked.":"Confirmed study time (last 7 days): "+s.minutes+" min"));
  if(s.configured){
   const components=E("div","sl-prep-factors");preparationComponents(s).forEach((v,i)=>{const progress=Math.max(0,Math.min(100,Number(v)||0)),row=E("div","sl-prep-factor"),track=E("div","sl-prep-track"),fill=E("i");fill.style.width=(locked?[65,36,58][i]:progress)+"%";fill.style.background=colors[activeIndex];track.append(fill);row.append(E("span","",labels[i]+" · "+weights[i]+"%"),E("strong","",locked?"—":progress+"%"),track);components.append(row);});detail.append(components);
  }
  detail.append(E("h3","","Syllabus lessons"),E("p","sl-prep-muted",s.custom?"Personal lesson plan; not a verified official curriculum.":"Numbered learning units with Sinhala titles and English translations. Check the course guide for your exam year. Base lessons have equal weights. Additional personal topics are tracked separately."));
  const lessonList=E("div","sl-prep-lesson-list sl-prep-compact-list");
  for(const [i,u] of s.units.entries()){
   const lesson=E("article","sl-prep-lesson sl-prep-compact-card");lesson.classList.toggle("is-completed",Boolean(u.done));
   const header=E("div","sl-prep-compact-head"),title=E("div","sl-prep-lesson-title");
   title.append(E("strong","sl-prep-topic-name",String(u.id).padStart(2,"0")+" · "+(u.display_title||u.title)));
   if(u.done)title.append(E("small","sl-prep-completed-label","Completed"));
   if(u.extra)title.append(E("small","sl-prep-muted","Custom topic"));
   if(u.display_title&&u.display_title!==u.title&&!u.extra)title.append(E("small","sl-prep-muted","Base lesson: "+u.title));
   const controls=E("div","sl-prep-row-actions");
   header.append(title,controls);
   lesson.append(header);
   if(locked){const lock=E("span","sl-prep-lock-icon","");lock.setAttribute("aria-hidden","true");lock.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>';controls.append(lock);}
   else {
    const edit=B("✎",()=>{if(busy)return;const closing=openLesson===i&&openKind==="edit";openLesson=closing?null:i;openKind=closing?null:"edit";dirty=false;render();});edit.classList.add("sl-prep-icon-button");edit.setAttribute("aria-label","Edit topic "+u.title);edit.title="Edit topic";controls.append(edit);
    if(u.extra===true&&!(openLesson===i&&openKind==="edit")){const remove=B("×",()=>change(s,i,"lesson_remove"));remove.classList.add("sl-prep-icon-button","sl-prep-remove-icon");remove.setAttribute("aria-label","Remove custom topic "+(u.display_title||u.title));remove.title="Remove custom topic and its checklists";controls.append(remove);}
    const complete=E("input","sl-prep-circle");
    complete.type="checkbox";
    complete.checked=Boolean(u.done);
    complete.disabled=busy;
    complete.setAttribute("aria-label",(u.done?"Mark topic incomplete: ":"Mark topic complete: ")+(u.display_title||u.title));
    const unfinished=[];
    if(!u.done&&u.subtopics.some(item=>item.done!==true))unfinished.push("subtopics");
    if(!u.done&&u.questions.some(item=>item.done!==true))unfinished.push("past-paper questions");
    if(unfinished.length){
     const message="Please complete the "+unfinished.join(" and ")+" first.";
     complete.setAttribute("aria-disabled","true");
     complete.setAttribute("aria-description",message);
     const notice=E("div","sl-prep-completion-notice");
     notice.setAttribute("role","status");
     lesson.append(notice);
     let noticeTimer;
     complete.addEventListener("click",event=>{
      event.preventDefault();
      w.clearTimeout(noticeTimer);
      notice.textContent=message;
      noticeTimer=w.setTimeout(()=>{notice.textContent="";},5500);
     });
    }else{
     complete.onchange=()=>change(s,i,"lesson_complete",null,null,null,complete.checked);
    }
    controls.append(complete);
   }
   if(!locked&&openLesson===i&&openKind==="edit"){
    const edit=E("div","sl-prep-compact-edit");lesson.append(edit);editName(edit,u.display_title||u.title,v=>change(s,i,"lesson_rename",null,null,v),()=>{openKind=null;render();},false);
    if(u.done){const rev=E("div","sl-prep-compact-revision"),review=B("Record revision",()=>{openLesson=null;openKind=null;change(s,i,"review");});review.disabled=busy;rev.append(review,E("small","sl-prep-muted",u.reviewed?"Last revision: "+u.reviewed:"Not yet revised"));edit.append(rev);}
   }
   // A completed lesson is a compact summary. Unticking restores both saved lists.
   if(u.done&&!locked){lessonList.append(lesson);continue;}
   for(const [kind,label,placeholder] of [["subtopics","Subtopics","Add subtopic"],["questions","Past-paper questions","Year · paper · question"]]){
    const entries=u[kind],count=entries.filter(x=>x.done).length,expanded=!locked&&openLesson===i&&openKind===kind;
     const mini=E("div","sl-prep-compact-section"),row=E("div","sl-prep-compact-line");
    const toggle=B("",()=>{if(busy)return;openKind=expanded?null:kind;openLesson=expanded?null:i;dirty=false;render();});
    toggle.className="sl-prep-compact-toggle";toggle.setAttribute("aria-expanded",String(expanded));toggle.append(E("span","sl-prep-mini-circle",entries.length&&count===entries.length?"✓":""),E("span","",label),E("small","sl-prep-muted",count+" / "+entries.length));
    const add=B("",()=>{if(busy)return;openLesson=expanded?null:i;openKind=expanded?null:kind;dirty=false;render();if(!expanded)panel.querySelector(".sl-prep-compact-section.is-open .sl-prep-entry input")?.focus();});add.classList.add("sl-prep-icon-button");add.innerHTML=expanded?'<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>':'<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';add.setAttribute("aria-expanded",String(expanded));add.setAttribute("aria-label",(expanded?"Collapse ":"Expand ")+label.toLowerCase());add.title=(expanded?"Collapse ":"Expand ")+label.toLowerCase();
    row.append(toggle,add);mini.append(row);
    if(expanded){
     mini.classList.add("is-open");const section=E("div","sl-prep-compact-entries");
     const form=E("div","sl-prep-entry"),input=E("input","room-field");input.placeholder=placeholder;input.maxLength=180;input.setAttribute("aria-label",placeholder);input.addEventListener("input",()=>dirty=true);
     const save=B("+",()=>{if(input.value.trim())change(s,i,"item_add",kind,null,input.value.trim());});save.classList.add("sl-prep-icon-button");save.setAttribute("aria-label","Save "+label.toLowerCase()+" entry");input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();save.click();}});form.append(input,save);section.append(form);
     for(const [k,item] of [...entries.entries()].reverse()){
      const itemRow=E("div","sl-prep-checkrow");itemRow.classList.toggle("is-completed",Boolean(item.done));
      const check=E("input","sl-prep-circle");check.type="checkbox";check.checked=Boolean(item.done);check.disabled=busy;check.onchange=()=>change(s,i,"item_toggle",kind,k,null,check.checked);
      const l=E("label"),text=E("span","sl-prep-item-text");text.append(E("span","sl-prep-item-name",item.title));if(item.done)text.append(E("small","sl-prep-completed-label","Completed"));l.append(check,text);
      const actions=E("div","sl-prep-row-actions"),rename=B("✎",()=>editName(itemRow,item.title,v=>change(s,i,"item_rename",kind,k,v))),remove=B("×",()=>change(s,i,"item_remove",kind,k));
      rename.classList.add("sl-prep-icon-button");remove.classList.add("sl-prep-icon-button","sl-prep-remove-icon");rename.setAttribute("aria-label","Edit "+item.title);remove.setAttribute("aria-label","Remove "+item.title);actions.append(rename,remove);itemRow.append(l,actions);section.append(itemRow);
     }
     mini.append(section);
    }
    lesson.append(mini);
   }
   lessonList.append(lesson);
  }
  detail.append(lessonList);
  const add=E("input","room-field");add.placeholder="New custom topic (Sinhala / English)";add.maxLength=180;add.setAttribute("aria-label","New custom topic");add.addEventListener("input",()=>dirty=true);const addRow=E("div","sl-prep-entry sl-prep-add-topic");addRow.append(add,B("+ Add topic",()=>{if(add.value.trim())change(s,-1,"lesson_add",null,null,add.value.trim());}));detail.append(addRow);
  content.append(detail,E("p","sl-prep-muted","Private Plus tracking. Self-reported checklist completion is not mastery or a grade prediction. Past-paper practice freshness fades over 30 days. Study time is capped, with no hours target or streak requirement. Custom names may not match existing timer records."));
 }
 function editName(parent,value,save,cancel=null,focus=true){
  if(parent.querySelector(":scope > .sl-prep-inline-edit"))return;
  const form=E("div","sl-prep-entry sl-prep-inline-edit"),input=E("input","room-field");input.value=value;input.maxLength=180;input.setAttribute("aria-label","Edit name");input.addEventListener("input",()=>dirty=true);
  const commit=()=>{const v=input.value.trim();if(v)save(v);};
  input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();commit();}});
  form.append(input,B("Save",commit),B("Cancel",()=>{form.remove();parent.classList.remove("sl-prep-editing");dirty=false;if(cancel)cancel();}));parent.classList.add("sl-prep-editing");parent.append(form);if(focus)input.focus();
 }
 function selectSubject(i,value){
  selected=i;openLesson=null;openKind=null;
  void write("studylab_preparation_subject",{p_slot:i+1,p_subject:value});
 }
 function change(s,i,action,kind=null,item=null,value=null,done=null){
  if(busy)return;if(kind){openLesson=i;openKind=kind;}else if(action==="lesson_rename"||action==="lesson_add"||action==="lesson_complete"||action==="lesson_remove"){openLesson=null;openKind=null;}
  dirty=false;void write("studylab_preparation_change",{p_subject:s.subject,p_revision:s.revision,p_index:i,p_action:action,p_kind:kind,p_item:item,p_text:value,p_done:done});
 }
 async function write(fn,args){
  if(busy||mode!=="active"||!eligible())return;
  busy=true;const id=owner,token=++version,before=state;
  const audioReady=fn==="studylab_preparation_change"&&args.p_done===true&&soundEnabled(id)?unlockSound():null;
  const controls=[...panel.querySelectorAll("button,input,select,textarea")];controls.forEach(control=>control.disabled=true);panel.setAttribute("aria-busy","true");
  try{
   const data=await rpc(fn,args);
   if(owner===id&&protectedUser()===id&&token===version&&eligible()){
    if(!Array.isArray(data?.subjects))throw Error("Invalid preparation response");
    if(args.p_action==="lesson_add"){openLesson=null;openKind=null;}
    const cue=completionCue(args,before,data);
    busy=false;state=data;dirty=false;render();
    if(cue&&phoneSectionOpen())w.dispatchEvent(new CustomEvent("studylab:pet-action",{detail:{kind:completionPetActions[cue]}}));
    if(cue&&audioReady)void audioReady.then(ctx=>{if(ctx&&owner===id&&protectedUser()===id&&mode==="active"&&eligible()&&phoneSectionOpen()&&!d.hidden&&soundEnabled(id)){try{playCompletion(ctx,cue);}catch(_){}}}).catch(()=>{});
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
  if(!phoneSectionOpen())return;
  try{await account()?.ready;}catch(_){}
  if(!eligible()||!phoneSectionOpen())return;
  const id=protectedUser();if(id!==owner){owner=id;state=null;dirty=false;mode="loading";version++;render();}
  if(!id){mode="locked";render();return;}
  if(busy||(!force&&(dirty||d.hidden||Date.now()-last<30000)))return;
  last=Date.now();const token=++version;try{
   const status=await rpc("studylab_plus_status");if(token!==version||protectedUser()!==id||!eligible())return;
   if(!status?.active){state=null;dirty=false;mode="locked";render();return;}
   let data=await rpc("studylab_preparation_get");if(token!==version||protectedUser()!==id||!eligible())return;
   if(!Array.isArray(data?.subjects))throw Error("Preparation unavailable");
   // Keep the 3A elective aligned with the exact third subject saved in Edit Profile.
   // The existing subject RPC updates only the elective preference; preparation
   // records for every subject remain keyed by their original subject names.
   let profile=null;
   try{profile=await account()?.getProfile?.(true);}catch(_){}
   if(token!==version||protectedUser()!==id||!eligible())return;
   const profileSubjects=Array.isArray(profile?.study_subjects)?profile.study_subjects:[];
   const preferredThird=profileSubjects[2]||
     (data.stream==="Physical Science"?"Chemistry":data.stream==="Biological Science"?"Physics":null);
   const validThird=data.stream==="Physical Science"
     ? ["Chemistry","Information & Communication Technology (ICT)"].includes(preferredThird)
     : data.stream==="Biological Science"
       ? ["Physics","Agricultural Science"].includes(preferredThird)
       : false;
   if(validThird&&data.subjects[2]?.subject!==preferredThird){
    data=await rpc("studylab_preparation_subject",{p_slot:3,p_subject:preferredThird});
    if(token!==version||protectedUser()!==id||!eligible())return;
   }
   if(!dirty||mode!=="active"){state=data;mode="active";render();}
  }catch(_){if(token===version&&protectedUser()===id){state=null;mode="error";render();}}
 }
 panel.addEventListener("keydown",e=>{if(e.key==="Escape"&&!busy&&mode==="active"&&openKind!==null){e.preventDefault();const previous=openLesson;openLesson=null;openKind=null;dirty=false;render();panel.querySelectorAll(".sl-prep-compact-card")[previous]?.querySelector("button")?.focus();}});
 w.addEventListener("studylab:layout-change",()=>{
  // CSS handles rotation and supported layouts without replacing open editors.
  const nextEligible=eligible();
  if(nextEligible===layoutEligible)return;
  layoutEligible=nextEligible;
  void refresh(true);
 });
 w.addEventListener("studylab:preparation-open",()=>void refresh());
 d.addEventListener("studylab:plus-changed",()=>{version++;state=null;dirty=false;mode="loading";render();void refresh(true);});
 w.addEventListener("studylab-profile-updated",()=>void refresh(true));w.addEventListener("studylab:study-history-updated",()=>void refresh());w.addEventListener("studylab:achievement-records",()=>void refresh());
 d.addEventListener("visibilitychange",()=>{if(!d.hidden)void refresh(true);});w.addEventListener("online",()=>void refresh(true));
 account()?.client?.auth?.onAuthStateChange?.(()=>{if(protectedUser()!==owner){state=null;mode="loading";dirty=false;version++;render();w.setTimeout(()=>void refresh(true),0);}});
 w.setInterval(()=>{if(protectedUser()!==owner||!dirty)void refresh();},60000);void refresh(true);
}
w.StudyLabPreparation=Object.freeze({mount});
})();
