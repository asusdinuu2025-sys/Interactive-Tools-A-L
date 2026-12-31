/* 3A academic preparation in the shared Study Room and mobile Study section.
 * Modern Prototype UI (V20) — exact .slp-* layout wired to live StudyLab RPCs.
 * Repo path replaced: assets/js/studylab-preparation.js
 */
(()=>{
"use strict";
const d=document,w=window,account=()=>w.StudyLabAccount;
const isPhone=()=>d.documentElement.hasAttribute("data-sl-phone");
const eligible=()=>isPhone()||["desktop","laptop","tablet"].includes(d.documentElement.dataset.slLayout);
const labels=["Syllabus coverage","Past-paper practice","Study time"],weights=[40,20,40];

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
const B=(txt,cls,fn)=>{const b=E("button",cls||"",txt);b.type="button";if(fn)b.addEventListener("click",fn);return b;};
const SVG_NS="http://www.w3.org/2000/svg";
const svgEl=(tag,attrs={})=>{const n=d.createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};

const checkIconSvg=()=>{
 const s=svgEl("svg",{width:"12",height:"12",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"3.2","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});
 s.append(svgEl("polyline",{points:"20 6 9 17 4 12"}));
 return s;
};
const chevronSvg=()=>{
 const s=svgEl("svg",{class:"slp-chevron",width:"16",height:"16",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"2.2","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});
 s.append(svgEl("polyline",{points:"6 9 12 15 18 9"}));
 return s;
};
const searchSvg=()=>{
 const s=svgEl("svg",{width:"14",height:"14",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"2.2","stroke-linecap":"round","aria-hidden":"true"});
 s.append(svgEl("circle",{cx:"11",cy:"11",r:"7"}),svgEl("line",{x1:"21",y1:"21",x2:"16.65",y2:"16.65"}));
 return s;
};
const lockSvg=()=>{
 const s=svgEl("svg",{class:"slp-lock-icon",width:"15",height:"15",viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});
 s.append(svgEl("rect",{x:"5",y:"10",width:"14",height:"11",rx:"2"}),svgEl("path",{d:"M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"}));
 return s;
};

let liquidClipSeq=0;
function liquidLetter(score,isActive){
 const pct=Math.max(0,Math.min(100,Number(score)||0));
 const fillH=Math.round((pct/100)*120);
 const fillY=128-fillH;
 const clipId="slp-a-clip-"+(++liquidClipSeq);
 const aPath="M39 12H71L105 126H78L71 101H39L32 126H5Z M46 79H64L55 43Z";
 const svg=svgEl("svg",{class:"slp-a-liquid",viewBox:"0 0 110 140","aria-hidden":"true"});
 const defs=svgEl("defs");
 const clip=svgEl("clipPath",{id:clipId});
 clip.append(svgEl("path",{d:aPath,"clip-rule":"evenodd"}));
 defs.append(clip);
 const fillColor=isActive?"var(--slp-accent)":"var(--slp-border-strong)";
 const strokeColor=isActive?"var(--slp-accent)":"var(--slp-border-strong)";
 const rect=svgEl("rect",{class:"slp-a-liquid-fill",x:"0",y:fillY,width:"110",height:Math.max(0,fillH+4),"clip-path":"url(#"+clipId+")",fill:fillColor,opacity:isActive?"0.92":"0.58"});
 const outline=svgEl("path",{d:aPath,"fill-rule":"evenodd",fill:"var(--slp-input)",stroke:strokeColor,"stroke-width":"2.2"});
 svg.append(defs,outline,rect);
 return svg;
}

function ringSvg(score){
 const pct=Math.max(0,Math.min(100,Number(score)||0));
 const circ=2*Math.PI*30;
 const offset=circ*(1-pct/100);
 const svg=svgEl("svg",{viewBox:"0 0 72 72","aria-hidden":"true"});
 svg.append(svgEl("circle",{cx:"36",cy:"36",r:"30",fill:"none",stroke:"rgba(148,163,184,0.22)","stroke-width":"6.5"}));
 svg.append(svgEl("circle",{cx:"36",cy:"36",r:"30",fill:"none",stroke:"var(--slp-accent)","stroke-width":"6.5","stroke-linecap":"round","stroke-dasharray":circ.toFixed(2),"stroke-dashoffset":offset.toFixed(2)}));
 return svg;
}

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

function unitProgress(u){
 const subDone=(u.subtopics||[]).filter(x=>x.done).length;
 const subTot=(u.subtopics||[]).length;
 const ppDone=(u.questions||[]).filter(x=>x.done).length;
 const ppTot=(u.questions||[]).length;
 const tot=subTot+ppTot;
 const pct=u.done?100:tot?Math.round(((subDone+ppDone)/tot)*100):0;
 return {subDone,subTot,ppDone,ppTot,tot,pct};
}

function mount(progress){
 if(!progress||d.getElementById("slPreparationPanel"))return;
 const panel=E("section","room-panel sl-prep-panel");panel.id="slPreparationPanel";panel.hidden=true;
 const phoneSectionOpen=()=>!isPhone()||w.location.hash==="#"+panel.id;
 panel.toggleAttribute("data-sl-phone-inactive",!phoneSectionOpen());
 progress.before(panel);
 const nav=d.querySelector(".sl-preparation-nav");

 let state=null,owner=null,mode="loading",selected=0,busy=false,version=0,last=0,dirty=false;
 let openLesson=null,editingLesson=null,editingItem=null;
 let activeFilter="all",searchQuery="";
 let layoutEligible=eligible();
 let pendingError=null;

 const soundPreferences=new Map();let soundContext=null;
 const soundKey=id=>"sl-preparation-sound:"+id;
 const soundEnabled=id=>{if(!id)return false;if(soundPreferences.has(id))return soundPreferences.get(id);try{return w.localStorage.getItem(soundKey(id))!=="off";}catch(_){return true;}};
 function setSound(id,on){if(!id)return;soundPreferences.set(id,on);try{w.localStorage.setItem(soundKey(id),on?"on":"off");}catch(_){}if(!on&&soundContext?.state==="running")void soundContext.suspend().catch(()=>{});}
 function unlockSound(){try{const Audio=w.AudioContext||w.webkitAudioContext;if(!Audio)return Promise.resolve(null);if(!soundContext||soundContext.state==="closed")soundContext=new Audio();const ctx=soundContext;return ctx.state==="running"?Promise.resolve(ctx):ctx.resume().then(()=>ctx,()=>null);}catch(_){return Promise.resolve(null);}}
 const protectedUser=()=>{const u=account()?.getUser?.();return u&&!u.is_anonymous?u.id:null;};
 const rpc=async(fn,args={})=>{const a=account();await a.ready;const before=protectedUser();if(!before)throw Error("Sign in required");const r=await a.client.rpc(fn,args);if(protectedUser()!==before)throw Error("Account changed");if(r.error)throw Error(r.error.message||"Request unavailable");return r.data;};

 // Reuse the existing membership purchase dialog, not the public pricing page.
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
  return {
   stream:"Physical Science",
   subjects:["Combined Mathematics","Physics","Chemistry"].map((subject,i)=>({
    subject,configured:true,custom:false,score:[70,52,34][i],minutes:0,components:[65,0,36,58,0],
    units:(isPhone()?(catalogue[subject]||[]).slice(0,3):(catalogue[subject]||[])).map((u,k)=>({
     ...u,done:false,
     subtopics:i===1&&k===0?[{title:"Example subtopic",done:false}]:[],
     questions:i===1&&k===0?[{title:"Example past-paper question",done:false}]:[]
    }))
   }))
  };
 }

 function matchesFilter(u,filter,query){
  const q=query.trim().toLowerCase();
  if(q){
   const title=(u.display_title||u.title||"").toLowerCase();
   const base=(u.title||"").toLowerCase();
   if(!title.includes(q)&&!base.includes(q))return false;
  }
  if(filter==="active")return !u.done;
  if(filter==="done")return Boolean(u.done);
  if(filter==="questions"){
   return (u.questions||[]).some(x=>x.done!==true)||(u.questions||[]).length===0&&!u.done;
  }
  return true;
 }

 function buildTopicRow(s,u,i,locked){
  const p=unitProgress(u);
  const isOpen=!locked&&openLesson===i;
  const isDone=Boolean(u.done);
  const row=E("article","slp-topic-row"+(isOpen?" is-open":"")+(isDone?" is-done":""));
  row.dataset.index=String(i);

  const head=E("div","slp-topic-head");
  const titleText=u.display_title||u.title||"";

  if(locked){
   const lockWrap=E("span","",null);
   lockWrap.style.display="grid";lockWrap.style.placeItems="center";lockWrap.style.flexShrink="0";
   lockWrap.append(lockSvg());
   head.append(lockWrap);
  }else{
   const checkBtn=B("","slp-topic-check"+(isDone?" checked":""),null);
   checkBtn.disabled=busy;
   checkBtn.setAttribute("role","checkbox");
   checkBtn.setAttribute("aria-checked",String(isDone));
   checkBtn.setAttribute("aria-label",(isDone?"Mark topic incomplete: ":"Mark topic complete: ")+titleText);
   checkBtn.append(checkIconSvg());

   const unfinished=[];
   if(!isDone&&(u.subtopics||[]).some(item=>item.done!==true))unfinished.push("subtopics");
   if(!isDone&&(u.questions||[]).some(item=>item.done!==true))unfinished.push("past-paper questions");

   let noticeEl=null,noticeTimer=null;
   if(unfinished.length){
    const msg="Please complete the "+unfinished.join(" and ")+" first.";
    checkBtn.setAttribute("aria-disabled","true");
    checkBtn.setAttribute("aria-description",msg);
    noticeEl=E("div","slp-inline-notice","");
    noticeEl.setAttribute("role","status");
    noticeEl.hidden=true;
    checkBtn.addEventListener("click",ev=>{
     ev.stopPropagation();
     if(busy)return;
     if(openLesson!==i){
      openLesson=i;
      render();
      const targetRow=panel.querySelector('.slp-topic-row[data-index="'+i+'"]');
      const n=targetRow?.querySelector(".slp-inline-notice");
      if(n){n.textContent=msg;n.hidden=false;w.setTimeout(()=>{n.hidden=true;},5500);}
      return;
     }
     w.clearTimeout(noticeTimer);
     noticeEl.textContent=msg;noticeEl.hidden=false;
     noticeTimer=w.setTimeout(()=>{noticeEl.hidden=true;noticeEl.textContent="";},5500);
    });
   }else{
    checkBtn.addEventListener("click",ev=>{
     ev.stopPropagation();
     if(busy)return;
     change(s,i,"lesson_complete",null,null,null,!isDone);
    });
   }
   row._noticeEl=noticeEl;
   head.append(checkBtn);
  }

  head.append(E("span","slp-topic-num",String(u.id).padStart(2,"0")));
  const titleWrap=E("div","slp-topic-title-wrap");
  titleWrap.append(E("div","slp-topic-title",titleText));
  head.append(titleWrap);

  const badges=E("div","slp-topic-badges");
  if(u.extra)badges.append(E("span","slp-badge custom","Custom"));
  const subBadge=E("span","slp-badge hide-sm"+(p.subTot&&p.subDone===p.subTot?" is-full":""),"Sub "+p.subDone+"/"+p.subTot);
  const ppBadge=E("span","slp-badge"+(p.ppTot&&p.ppDone===p.ppTot?" is-full":""),"PP "+p.ppDone+"/"+p.ppTot);
  badges.append(subBadge,ppBadge);
  const mini=E("span","slp-pct-mini");const miniFill=E("i");miniFill.style.width=p.pct+"%";mini.append(miniFill);
  badges.append(mini);
  head.append(badges);

  if(!locked){
   const headActs=E("div","slp-topic-head-actions");
   const editTopicBtn=B("✎","slp-icon-btn",ev=>{
    ev.stopPropagation();
    if(busy)return;
    const closing=openLesson===i&&editingLesson===i;
    openLesson=closing?null:i;
    editingLesson=closing?null:i;
    editingItem=null;
    dirty=false;
    render();
    if(!closing)panel.querySelector('.slp-topic-row[data-index="'+i+'"] .slp-drawer-footer input')?.focus();
   });
   editTopicBtn.setAttribute("aria-label","Edit topic "+titleText);
   editTopicBtn.title="Edit topic";
   headActs.append(editTopicBtn);
   if(u.extra===true){
    const rmTopicBtn=B("×","slp-icon-btn danger",ev=>{
     ev.stopPropagation();
     if(busy)return;
     change(s,i,"lesson_remove");
    });
    rmTopicBtn.setAttribute("aria-label","Remove custom topic "+titleText);
    rmTopicBtn.title="Remove custom topic";
    headActs.append(rmTopicBtn);
   }
   head.append(headActs,chevronSvg());
  }

  if(!locked){
   head.setAttribute("role","button");
   head.tabIndex=0;
   head.setAttribute("aria-expanded",String(isOpen));
   const toggleOpen=()=>{
    if(busy)return;
    openLesson=openLesson===i?null:i;
    editingLesson=null;
    editingItem=null;
    dirty=false;
    render();
   };
   head.addEventListener("click",toggleOpen);
   head.addEventListener("keydown",ev=>{
    if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();toggleOpen();}
   });
  }

  row.append(head);
  if(row._noticeEl)row.append(row._noticeEl);

  if(!locked){
   const drawer=E("div","slp-topic-drawer");
   const inner=E("div","slp-topic-drawer-inner");
   const content=E("div","slp-drawer-content");

   if(isOpen){
    for(const [kind,heading,placeholder] of [["subtopics","Subtopics","Add subtopic..."],["questions","Past-paper questions","Year · paper · question..."]]){
     const col=E("div","slp-drawer-col");
     const entries=Array.isArray(u[kind])?u[kind]:[];
     const doneCount=entries.filter(x=>x.done).length;
     const h4=E("h4");h4.append(E("span","",heading),E("span","",doneCount+"/"+entries.length));
     col.append(h4);

     if(!entries.length){
      col.append(E("div","slp-drawer-empty",kind==="subtopics"?"No subtopics added yet.":"No past-paper questions added yet."));
     }else{
      for(const [k,item] of [...entries.entries()].reverse()){
       const isItemEditing=editingItem&&editingItem.lesson===i&&editingItem.kind===kind&&editingItem.item===k;
       if(isItemEditing){
        const form=E("form","slp-inline-form");
        const inp=E("input");inp.type="text";inp.value=item.title;inp.maxLength=180;inp.setAttribute("aria-label","Edit "+heading.toLowerCase());
        inp.addEventListener("input",()=>dirty=true);
        const saveBtn=B("Save","primary",null);saveBtn.type="submit";
        const cancelBtn=B("Cancel","",()=>{editingItem=null;dirty=false;render();});
        form.addEventListener("submit",ev=>{
         ev.preventDefault();const v=inp.value.trim();if(!v)return;
         editingItem=null;change(s,i,"item_rename",kind,k,v);
        });
        form.append(inp,saveBtn,cancelBtn);
        col.append(form);
       }else{
        const itemRow=E("div","slp-check-row");
        const lbl=E("label","slp-check-item"+(item.done?" done":""));
        const cb=E("input");cb.type="checkbox";cb.checked=Boolean(item.done);cb.disabled=busy;
        cb.addEventListener("change",()=>change(s,i,"item_toggle",kind,k,null,cb.checked));
        lbl.append(cb,E("span","",item.title));
        const actions=E("div","slp-row-mini-actions");
        const editBtn=B("✎","slp-icon-btn",()=>{if(busy)return;editingItem={lesson:i,kind,item:k};dirty=false;render();panel.querySelector(".slp-inline-form input")?.focus();});
        editBtn.setAttribute("aria-label","Edit "+item.title);editBtn.title="Edit";
        const rmBtn=B("×","slp-icon-btn danger",()=>{if(busy)return;change(s,i,"item_remove",kind,k);});
        rmBtn.setAttribute("aria-label","Remove "+item.title);rmBtn.title="Remove";
        actions.append(editBtn,rmBtn);
        itemRow.append(lbl,actions);
        col.append(itemRow);
       }
      }
     }

     const addForm=E("form","slp-inline-form");
     const addInp=E("input");addInp.type="text";addInp.placeholder=placeholder;addInp.maxLength=180;addInp.setAttribute("aria-label",placeholder);
     addInp.addEventListener("input",()=>dirty=true);
     const addBtn=B("+ Add","primary",null);addBtn.type="submit";addBtn.disabled=busy;
     addForm.addEventListener("submit",ev=>{
      ev.preventDefault();const v=addInp.value.trim();if(!v||busy)return;
      change(s,i,"item_add",kind,null,v);
     });
     addForm.append(addInp,addBtn);
     col.append(addForm);
     content.append(col);
    }

    const footer=E("div","slp-drawer-footer");
    if(editingLesson===i){
     const renameForm=E("form","slp-inline-form");renameForm.style.flex="1";renameForm.style.marginTop="0";
     const rInp=E("input");rInp.type="text";rInp.value=titleText;rInp.maxLength=180;rInp.setAttribute("aria-label","Rename topic");
     rInp.addEventListener("input",()=>dirty=true);
     const rSave=B("Save","primary",null);rSave.type="submit";
     const rCancel=B("Cancel","",()=>{editingLesson=null;dirty=false;render();});
     renameForm.addEventListener("submit",ev=>{
      ev.preventDefault();const v=rInp.value.trim();if(!v)return;
      editingLesson=null;change(s,i,"lesson_rename",null,null,v);
     });
     renameForm.append(rInp,rSave,rCancel);
     footer.append(renameForm);
    }else{
     const metaText=u.extra?"Custom personal topic":(u.display_title&&u.display_title!==u.title?"Base: "+u.title:"Equal-weight syllabus unit");
     footer.append(E("span","",isDone&&u.reviewed?metaText+" · Last revision: "+u.reviewed:metaText));
     const fActs=E("div","slp-footer-actions");
     if(isDone){
      const revBtn=B("Record revision","slp-btn-ghost",()=>{if(busy)return;change(s,i,"review");});
      revBtn.disabled=busy;
      fActs.append(revBtn);
     }
     const renBtn=B("Rename topic","slp-btn-ghost",()=>{if(busy)return;editingLesson=i;dirty=false;render();panel.querySelector(".slp-drawer-footer input")?.focus();});
     renBtn.disabled=busy;
     fActs.append(renBtn);
     if(u.extra===true){
      const delBtn=B("Remove topic","slp-btn-ghost danger",()=>{if(busy)return;change(s,i,"lesson_remove");});
      delBtn.disabled=busy;
      fActs.append(delBtn);
     }
     footer.append(fActs);
    }
    content.append(footer);
   }

   inner.append(content);
   drawer.append(inner);
   row.append(drawer);
  }

  return row;
 }

 function populateTopicsList(listEl,s,locked){
  listEl.replaceChildren();
  const units=Array.isArray(s.units)?s.units:[];
  let shown=0;
  for(const [i,u] of units.entries()){
   if(!matchesFilter(u,activeFilter,searchQuery))continue;
   shown++;
   listEl.append(buildTopicRow(s,u,i,locked));
  }
  if(!shown){
   listEl.append(E("div","slp-empty-list","No topics match this filter."));
  }
 }

 function render(){
  if(!eligible()){panel.hidden=true;if(nav)nav.hidden=true;panel.replaceChildren();return;}
  panel.hidden=false;if(nav)nav.hidden=false;panel.replaceChildren();

  const locked=mode==="locked";
  const view=locked?lockedView():state;

  // ── Header ──
  const head=E("header","slp-header");
  const titleWrap=E("div","slp-title-wrap");
  titleWrap.append(E("h2","","3A Preparation"),E("p","","Your academic preparation, not predicted exam grades"));
  const headRight=E("div","slp-header-right");

  if(view?.subjects?.length===3&&view.subjects.every(s=>s.configured)){
   const scores=view.subjects.map(s=>locked?s.score:preparationScore(s));
   const avg=scores.reduce((a,b)=>a+b,0)/3;
   const ov=E("div","slp-overall-pill");
   ov.append(E("span","slp-ov-label","Overall Prep"),E("span","slp-ov-val",locked?"—":avg.toFixed(1)+"%"));
   headRight.append(ov);
  }
  if(mode==="active"&&owner){
   const on=soundEnabled(owner);
   const sBtn=B(on?"Sound on":"Sound off","slp-sound-btn",()=>{
    if(busy)return;const next=!soundEnabled(owner);setSound(owner,next);if(next)void unlockSound();render();
   });
   sBtn.setAttribute("aria-pressed",String(on));
   sBtn.setAttribute("aria-label","Preparation completion sounds");
   sBtn.title=on?"Mute completion sounds":"Enable completion sounds";
   headRight.append(sBtn);
  }
  headRight.append(E("span","slp-plus-pill","PLUS"));
  head.append(titleWrap,headRight);
  panel.append(head);

  if(pendingError){
   const alert=E("p","slp-alert",pendingError);
   alert.setAttribute("role","alert");
   panel.append(alert);
   pendingError=null;
  }

  if(!locked&&(mode!=="active"||!view)){
   panel.append(E("p","slp-disclaimer",mode==="error"?"Preparation records are unavailable. Your saved records are unchanged.":"Loading preparation…"));
   if(mode==="error")panel.append(B("Retry","slp-btn-ghost",()=>refresh(true)));
   return;
  }
  if(view.subjects.length!==3){
   panel.append(E("p","slp-disclaimer","Complete your academic stream in your profile."));
   return;
  }

  const bodyWrap=E("div","slp-body-wrap");
  if(locked){
   const banner=E("div","slp-locked-banner");
   const bText=E("div");
   bText.append(E("strong","","Unlock 3A Preparation with StudyLab Plus"),E("span","","Preview shown below · Personal scores, checklists, and study time sync with Plus."));
   const cta=B("Get StudyLab Plus","slp-locked-cta",openMembership);
   banner.append(bText,cta);
   panel.append(banner);

   const shell=E("div","slp-lock-shell");
   bodyWrap.inert=true;
   bodyWrap.setAttribute("aria-hidden","true");
   shell.append(bodyWrap);
   if(!isPhone()){
    const overlay=B("","slp-lock-overlay",openMembership);
    overlay.setAttribute("aria-label","Unlock 3A Preparation with StudyLab Plus");
    shell.append(overlay);
   }
   panel.append(shell);
  }else{
   panel.append(bodyWrap);
  }

  const activeIndex=locked?1:selected;
  const scores=view.subjects.map(s=>locked?s.score:preparationScore(s));

  // ── 1. Interactive Subject Selector Cards ──
  const subjectsGrid=E("div","slp-subjects-grid");
  view.subjects.forEach((s,i)=>{
   const wrap=E("div","slp-subject-wrap");
   const isAct=i===activeIndex;
   const cardScore=s.configured?(locked?s.score:scores[i]):0;
   const unitList=Array.isArray(s.units)?s.units:[];
   const doneUnits=unitList.filter(u=>u.done).length;
   const card=B("","slp-subject-card"+(isAct?" is-active":""),()=>{
    if(busy||locked)return;
    selected=i;openLesson=null;editingLesson=null;editingItem=null;
    activeFilter="all";searchQuery="";dirty=false;render();
   });
   card.setAttribute("aria-pressed",String(isAct));

   const meta=E("div","slp-subject-meta");
   const metaTop=E("div","slp-subject-meta-top");
   metaTop.append(
    E("span","slp-subject-name",s.subject?name(s.subject):"Subject "+(i+1)),
    E("span","slp-subject-pct",locked?"Locked":s.configured?cardScore+"%":"Not set")
   );
   const subLine=locked?"Example preview":(s.configured?doneUnits+"/"+unitList.length+" topics · "+(s.minutes||0)+"m (7d)":"Choose subject below");
   const miniBar=E("div","slp-subject-mini-bar");
   const miniFill=E("i");miniFill.style.width=cardScore+"%";miniBar.append(miniFill);
   meta.append(metaTop,E("div","slp-subject-sub",subLine),miniBar);

   card.append(liquidLetter(cardScore,isAct),meta);
   wrap.append(card);

   if(!locked){
    if(view.stream==="Other"){
     const ctrl=E("div","slp-slot-control");
     const inp=E("input");inp.type="text";inp.value=s.subject||"";inp.maxLength=80;inp.placeholder="Type subject name";inp.setAttribute("aria-label","Subject "+(i+1));
     inp.addEventListener("input",()=>dirty=true);
     const save=B(s.subject?"Save":"Add","",()=>{
      const v=inp.value.trim();
      if(!v||view.subjects.some((x,k)=>k!==i&&x.subject?.toLowerCase()===v.toLowerCase())){
       inp.setCustomValidity("Enter a different subject name");inp.reportValidity();return;
      }
      inp.setCustomValidity("");dirty=false;selectSubject(i,v);
     });
     ctrl.append(inp,save);
     wrap.append(ctrl);
    }else if(i===2){
     const ctrl=E("div","slp-slot-control");
     const sel=E("select");sel.setAttribute("aria-label","Choose third subject");
     sel.add(new Option("Choose third subject",""));
     const opts=view.stream==="Physical Science"?["Chemistry","Information & Communication Technology (ICT)"]:["Physics","Agricultural Science"];
     for(const val of opts)sel.add(new Option(name(val),val));
     sel.value=s.subject||"";sel.disabled=busy;
     sel.onchange=()=>{if(sel.value)selectSubject(i,sel.value);};
     ctrl.append(sel);
     wrap.append(ctrl);
    }
   }
   subjectsGrid.append(wrap);
  });
  bodyWrap.append(subjectsGrid);

  const s=view.subjects[activeIndex]||view.subjects[0];
  if(!s.subject){
   bodyWrap.append(E("p","slp-disclaimer","Choose this subject above to begin."));
   return;
  }

  // ── 2. Two-Column Balanced Workspace ──
  const layout=E("div","slp-layout");

  // Left Sticky Metrics Card
  const metrics=E("aside","slp-metrics-card");
  const mHead=E("div","slp-metrics-head");
  mHead.append(E("h3","",name(s.subject)));
  const allCfg=view.subjects.every(x=>x.configured);
  const hi=allCfg?Math.max(...scores):0,lo=allCfg?Math.min(...scores):0;
  const balLabel=locked?"Locked":(allCfg&&hi?"Balance "+Math.round((100*lo)/hi)+"%":"Balance —");
  mHead.append(E("span","slp-balance-chip",balLabel));
  metrics.append(mHead);

  const sScore=s.configured?(locked?s.score:scores[activeIndex]):0;
  const ringRow=E("div","slp-ring-row");
  const ring=E("div","slp-ring");
  ring.append(ringSvg(sScore),E("div","slp-ring-val",locked?"—":sScore+"%"));
  const ringCopy=E("div","slp-ring-copy");
  ringCopy.append(
   E("strong","",locked?"Study time locked":(s.minutes||0)+" min (7 days)"),
   E("span","",locked?"Sign in with StudyLab Plus to track confirmed study time.":(s.configured?"Combined 40 / 20 / 40 preparation score":"Set up all three subjects to calculate score"))
  );
  ringRow.append(ring,ringCopy);
  metrics.append(ringRow);

  if(s.configured){
   const bList=E("div","slp-breakdown-list");
   const comps=preparationComponents(s);
   comps.forEach((v,idx)=>{
    const prog=locked?[65,36,58][idx]:Math.max(0,Math.min(100,Number(v)||0));
    const item=E("div","slp-breakdown-item");
    const row=E("div","slp-b-row");
    row.append(E("span","",labels[idx]+" · "+weights[idx]+"%"),E("b","",locked?"—":prog+"%"));
    const track=E("div","slp-bar-track");const fill=E("i");fill.style.width=prog+"%";track.append(fill);
    item.append(row,track);
    bList.append(item);
   });
   metrics.append(bList);
  }

  const units=Array.isArray(s.units)?s.units:[];
  const doneCount=units.filter(u=>u.done).length;
  const totalPP=units.reduce((acc,u)=>acc+(u.questions||[]).length,0);
  const donePP=units.reduce((acc,u)=>acc+(u.questions||[]).filter(q=>q.done).length,0);
  const qStats=E("div","slp-quick-stats");
  const st1=E("div","slp-q-stat");st1.append(E("small","","Topics Done"),E("strong","",locked?"—":doneCount+" / "+units.length));
  const st2=E("div","slp-q-stat");st2.append(E("small","","Past Papers"),E("strong","",locked?"—":donePP+" / "+totalPP));
  qStats.append(st1,st2);
  metrics.append(qStats);

  const nextIdx=units.findIndex(u=>!u.done);
  if(!locked&&nextIdx>=0){
   const nextU=units[nextIdx];
   const box=E("div","slp-next-up");
   box.append(E("small","","Next recommended"),E("p","",String(nextU.id).padStart(2,"0")+" · "+(nextU.display_title||nextU.title)));
   const jump=B("Jump to topic","",()=>{
    activeFilter="all";searchQuery="";openLesson=nextIdx;editingLesson=null;editingItem=null;render();
    panel.querySelector('.slp-topic-row[data-index="'+nextIdx+'"]')?.scrollIntoView({behavior:"smooth",block:"center"});
   });
   box.append(jump);
   metrics.append(box);
  }
  layout.append(metrics);

  // Right Syllabus Card
  const syllabus=E("div","slp-syllabus-card");
  const toolbar=E("div","slp-toolbar");

  const searchBox=E("div","slp-search-box");
  searchBox.append(searchSvg());
  const searchInp=E("input");
  searchInp.type="search";
  searchInp.placeholder="Search Sinhala or English topic...";
  searchInp.value=searchQuery;
  searchInp.setAttribute("aria-label","Search syllabus topics");
  searchBox.append(searchInp);

  const pills=E("div","slp-filter-pills");
  const topicsList=E("div","slp-topics-list");

  const filterDefs=[["all","All"],["active","In progress"],["done","Done"],["questions","Needs papers"]];
  for(const [val,lbl] of filterDefs){
   const pBtn=B(lbl,"slp-filter-pill"+(activeFilter===val?" active":""),()=>{
    activeFilter=val;
    pills.querySelectorAll(".slp-filter-pill").forEach((el,idx)=>el.classList.toggle("active",filterDefs[idx][0]===activeFilter));
    populateTopicsList(topicsList,s,locked);
   });
   pills.append(pBtn);
  }
  searchInp.addEventListener("input",()=>{
   searchQuery=searchInp.value;
   populateTopicsList(topicsList,s,locked);
  });

  toolbar.append(searchBox,pills);
  syllabus.append(toolbar);

  populateTopicsList(topicsList,s,locked);
  syllabus.append(topicsList);

  {
   const addForm=E("form","slp-add-topic-row");
   const addInp=E("input");addInp.type="text";addInp.placeholder="New custom topic (Sinhala / English)";addInp.maxLength=180;addInp.setAttribute("aria-label","New custom topic");addInp.disabled=locked||busy;
   addInp.addEventListener("input",()=>dirty=true);
   const addBtn=B("+ Add topic","",null);addBtn.type="submit";addBtn.disabled=locked||busy;
   addForm.addEventListener("submit",ev=>{
    ev.preventDefault();const v=addInp.value.trim();if(!v||busy||locked)return;
    change(s,-1,"lesson_add",null,null,v);
   });
   addForm.append(addInp,addBtn);
   syllabus.append(addForm);
  }

  layout.append(syllabus);
  bodyWrap.append(layout);

  bodyWrap.append(E("p","slp-disclaimer","Private Plus tracking. Self-reported checklist completion is not mastery or a grade prediction. Past-paper practice freshness fades over 30 days. Study time is capped, with no hours target or streak requirement. Custom names may not match existing timer records."));
 }

 function selectSubject(i,value){
  selected=i;openLesson=null;editingLesson=null;editingItem=null;activeFilter="all";searchQuery="";
  void write("studylab_preparation_subject",{p_slot:i+1,p_subject:value});
 }
 function change(s,i,action,kind=null,item=null,value=null,done=null){
  if(busy)return;
  if(kind){openLesson=i;}
  else if(action==="lesson_rename"||action==="lesson_add"||action==="lesson_complete"||action==="lesson_remove"){
   if(action==="lesson_complete"&&done===true)openLesson=null;
   if(action==="lesson_add"||action==="lesson_remove")openLesson=null;
   editingLesson=null;editingItem=null;
  }
  dirty=false;
  void write("studylab_preparation_change",{p_subject:s.subject,p_revision:s.revision,p_index:i,p_action:action,p_kind:kind,p_item:item,p_text:value,p_done:done});
 }
 async function write(fn,args){
  if(busy||mode!=="active"||!eligible())return;
  busy=true;const id=owner,token=++version,before=state;
  const audioReady=fn==="studylab_preparation_change"&&args.p_done===true&&soundEnabled(id)?unlockSound():null;
  const controls=[...panel.querySelectorAll("button,input,select,textarea")];
  controls.forEach(control=>control.disabled=true);panel.setAttribute("aria-busy","true");
  try{
   const data=await rpc(fn,args);
   if(owner===id&&protectedUser()===id&&token===version&&eligible()){
    if(!Array.isArray(data?.subjects))throw Error("Invalid preparation response");
    if(args.p_action==="lesson_add"){openLesson=null;editingLesson=null;editingItem=null;}
    const cue=completionCue(args,before,data);
    busy=false;state=data;dirty=false;render();
    if(cue&&phoneSectionOpen())w.dispatchEvent(new CustomEvent("studylab:pet-action",{detail:{kind:completionPetActions[cue]}}));
    if(cue&&audioReady)void audioReady.then(ctx=>{if(ctx&&owner===id&&protectedUser()===id&&mode==="active"&&eligible()&&phoneSectionOpen()&&!d.hidden&&soundEnabled(id)){try{playCompletion(ctx,cue);}catch(_){}}}).catch(()=>{});
   }
  }catch(e){
   if(owner===id&&protectedUser()===id&&token===version&&eligible()){
    busy=false;pendingError=e.message;render();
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
  last=Date.now();const token=++version;
  try{
   const status=await rpc("studylab_plus_status");if(token!==version||protectedUser()!==id||!eligible())return;
   if(!status?.active){state=null;dirty=false;mode="locked";render();return;}
   const data=await rpc("studylab_preparation_get");if(token!==version||protectedUser()!==id||!eligible())return;
   if(!Array.isArray(data?.subjects))throw Error("Preparation unavailable");
   if(!dirty||mode!=="active"){state=data;mode="active";render();}
  }catch(_){if(token===version&&protectedUser()===id){state=null;mode="error";render();}}
 }

 panel.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!busy&&mode==="active"){
   if(editingItem!==null||editingLesson!==null){
    e.preventDefault();editingItem=null;editingLesson=null;dirty=false;render();return;
   }
   if(openLesson!==null){
    e.preventDefault();const prev=openLesson;openLesson=null;dirty=false;render();
    panel.querySelector('.slp-topic-row[data-index="'+prev+'"] .slp-topic-head')?.focus();
   }
  }
 });

 w.addEventListener("studylab:layout-change",()=>{
  const nextEligible=eligible();
  if(nextEligible===layoutEligible)return;
  layoutEligible=nextEligible;
  void refresh(true);
 });
 w.addEventListener("studylab:preparation-open",()=>void refresh());
 d.addEventListener("studylab:plus-changed",()=>{version++;state=null;dirty=false;mode="loading";render();void refresh(true);});
 w.addEventListener("studylab-profile-updated",()=>void refresh(true));
 w.addEventListener("studylab:study-history-updated",()=>void refresh());
 w.addEventListener("studylab:achievement-records",()=>void refresh());
 d.addEventListener("visibilitychange",()=>{if(!d.hidden)void refresh(true);});
 w.addEventListener("online",()=>void refresh(true));
 account()?.client?.auth?.onAuthStateChange?.(()=>{
  if(protectedUser()!==owner){state=null;mode="loading";dirty=false;version++;render();w.setTimeout(()=>void refresh(true),0);}
 });
 w.setInterval(()=>{if(protectedUser()!==owner||!dirty)void refresh();},60000);
 void refresh(true);
}

w.StudyLabPreparation=Object.freeze({mount});
})();