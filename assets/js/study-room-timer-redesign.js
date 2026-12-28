/* Part 4 timer UI adapter: mirrors the existing Supabase-authoritative session. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const root = $("timerSection");
  if (!root || root.dataset.slPart4ControlsReady === "true") return;
  root.dataset.slPart4ControlsReady = "true";
  const legacy = {
    subject:$("studySubject"),hours:$("legacyTargetHours"),minutes:$("legacyTargetMinutes"),
    goalBar:$("goalProgressBar"),today:$("todayTotal"),timer:$("sessionTimer"),label:$("sessionLabel"),
    start:$("joinStudy"),pause:$("pauseStudy"),end:$("leaveStudy"),sound:root.querySelector(".sl-study-sound"),
    targetMode:root.querySelector('[data-study-mode="target"]'),pomoMode:root.querySelector('[data-study-mode="pomodoro"]')
  };
  const ui = {
    arc:$("timerArc"),display:$("timerDisplay"),caption:$("timerModeCaption"),subject:$("timerSubjectCaption"),
    start:$("startTimerBtn"),pause:$("pauseTimerBtn"),end:$("endTimerBtn"),sound:$("soundToggleBtn"),
    soundLabel:$("soundLabel"),targetMode:$("modeTargetBtn"),pomoMode:$("modePomoBtn"),
    selectors:$("targetSelectors"),hours:$("targetHours"),minutes:$("targetMinutes"),
    today:$("todayTotalText"),missed:$("addMissedSessionBtn")
  };
  const CIRC=326.7, subjectMap={"Combined Maths":"Combined Mathematics","Physics":"Physics","Chemistry":"Chemistry"};
  const put=(node,value)=>{if(node)node.textContent=value;};
  function syncTarget(){
    if(!legacy.hours||!legacy.minutes||!ui.hours||!ui.minutes||legacy.hours.disabled||legacy.minutes.disabled)return;
    legacy.hours.value=ui.hours.value;legacy.minutes.value=ui.minutes.value;
    legacy.hours.dispatchEvent(new Event("input",{bubbles:true}));
    legacy.minutes.dispatchEvent(new Event("input",{bubbles:true}));
  }
  function selectSubject(label,dispatch){
    if(!legacy.subject)return;
    const value=subjectMap[label]||label;
    if(![...legacy.subject.options].some(o=>o.value===value))legacy.subject.append(new Option(label,value));
    legacy.subject.value=value;if(dispatch)legacy.subject.dispatchEvent(new Event("change",{bubbles:true}));
    $("subjectPills")?.querySelectorAll("button[data-subject]").forEach(b=>b.classList.toggle("active",b.dataset.subject===label));
    put(ui.subject,label);
  }
  function paint(){
    if(legacy.timer&&ui.display)put(ui.display,legacy.timer.textContent.trim());
    const status=$("yourStatus")?.textContent.trim().toLowerCase()||"";
    const label=legacy.label?.textContent.toLowerCase()||"";
    put(ui.caption,label.includes("break")?"Break":status.includes("away")?"Away":status.includes("not studying")?"Ready":status.includes("studying")?"Studying":status.includes("paused")?"Paused":"Ready");
    const value=legacy.subject?.value||"";
    const visible=value==="Combined Mathematics"?"Combined Maths":value;
    if(visible){put(ui.subject,visible);$("subjectPills")?.querySelectorAll("button[data-subject]").forEach(b=>b.classList.toggle("active",b.dataset.subject===visible));}
    const pct=Math.max(0,Math.min(100,parseFloat(legacy.goalBar?.style.width||"0")||0));
    if(ui.arc)ui.arc.style.strokeDashoffset=String(CIRC*(1-pct/100));
    if(legacy.today&&ui.today)put(ui.today,legacy.today.textContent.replace(/^Today:\s*/i,"").trim());
    if(ui.start&&legacy.start){ui.start.disabled=legacy.start.disabled;ui.start.textContent=legacy.start.textContent.trim()||"Start";}
    if(ui.pause&&legacy.pause){ui.pause.disabled=legacy.pause.disabled;ui.pause.textContent=legacy.pause.textContent.trim()||"Pause";}
    if(ui.end&&legacy.end)ui.end.disabled=legacy.end.disabled;
    if(ui.soundLabel&&legacy.sound)put(ui.soundLabel,/off|muted/i.test(legacy.sound.textContent)?"Muted":"Sound on");
    const active=Boolean(window.StudyRoomTimer?.getState?.()?.sessionActive);
    if(ui.hours)ui.hours.disabled=active||Boolean(legacy.hours?.disabled);
    if(ui.minutes)ui.minutes.disabled=active||Boolean(legacy.minutes?.disabled);
  }
  function mode(mode){
    const pomo=mode==="pomodoro";
    if(ui.selectors)ui.selectors.hidden=pomo;
    ui.targetMode?.classList.toggle("active",!pomo);ui.pomoMode?.classList.toggle("active",pomo);
    ui.targetMode?.setAttribute("aria-pressed",String(!pomo));ui.pomoMode?.setAttribute("aria-pressed",String(pomo));
    const info=root.querySelector(".sl-pomodoro-info");
    if(info&&ui.selectors&&info.parentElement!==ui.selectors.parentElement)ui.selectors.insertAdjacentElement("afterend",info);
    if(info)info.hidden=!pomo;
    const active=Boolean(window.StudyRoomTimer?.getState?.()?.sessionActive);
    if(ui.targetMode)ui.targetMode.disabled=active;if(ui.pomoMode)ui.pomoMode.disabled=active;
  }
  ui.start?.addEventListener("click",()=>legacy.start?.click());
  ui.pause?.addEventListener("click",()=>legacy.pause?.click());
  ui.end?.addEventListener("click",()=>legacy.end?.click());
  ui.targetMode?.addEventListener("click",()=>legacy.targetMode?.click());
  ui.pomoMode?.addEventListener("click",()=>legacy.pomoMode?.click());
  ui.sound?.addEventListener("click",()=>legacy.sound?.click());
  ui.missed?.addEventListener("click",()=>{$("slManualOpen")?.click();});
  $("subjectPills")?.querySelectorAll("button[data-subject]").forEach(b=>b.addEventListener("click",()=>selectSubject(b.dataset.subject,true)));
  ui.hours?.addEventListener("change",syncTarget);ui.minutes?.addEventListener("change",syncTarget);
  if(!legacy.subject?.value)selectSubject("Combined Maths",false);
  else {const selected=legacy.subject.value==="Combined Mathematics"?"Combined Maths":legacy.subject.value;if(subjectMap[selected])selectSubject(selected,false);}
  syncTarget();mode(root.dataset.slTimerMode||"target");paint();
  const observer=new MutationObserver(paint);
  [legacy.timer,legacy.label,legacy.subject,legacy.today,legacy.start,legacy.pause,legacy.end,legacy.sound,legacy.goalBar,legacy.hours,legacy.minutes,$("yourStatus")].filter(Boolean)
    .forEach(node=>observer.observe(node,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:["disabled","style","value"]}));
  window.addEventListener("studylab:study-room-timer",event=>{
    const state=event.detail||{},currentMode=window.StudyRoomPomodoro?.getMode?.()||root.dataset.slTimerMode||"target";
    mode(currentMode);
    if(state.elapsedSeconds!=null&&currentMode!=="pomodoro"&&ui.display){
      const n=Math.max(0,Number(state.elapsedSeconds)||0);
      put(ui.display,[Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(v=>String(v).padStart(2,"0")).join(":"));
    }
    paint();
  });
  window.addEventListener("studylab:study-room-pomodoro-mode",e=>mode(e.detail?.mode||"target"));
  window.addEventListener("studylab:study-room-pomodoro-state",paint);
  document.addEventListener("studylab:manual-study-updated",paint);
  setInterval(paint,1000);
})();
