/* StudyLab floating timer. Uses the same authoritative session controls as the main room. */
(() => {
  "use strict";
  const api=window.StudyRoomTimer;
  if(!api||document.getElementById("slMiniTimerLauncher"))return;
  const launcher=document.createElement("button");
  launcher.id="slMiniTimerLauncher";launcher.className="sl-mini-timer-launcher";launcher.type="button";
  launcher.setAttribute("aria-label","Open mini study timer");launcher.setAttribute("aria-expanded","false");
  launcher.innerHTML='<img class="sl-brand-icon" src="assets/icon/studylab-study-timer.svg?v=sl-infinity-20261127" width="21" height="21" alt=""><span>Mini timer</span>';document.body.append(launcher);
  const panel=document.createElement("aside");panel.className="sl-mini-timer-panel";panel.hidden=true;
  panel.setAttribute("aria-label","Floating study timer");
  panel.innerHTML='<div class="sl-mini-timer-head"><strong><img class="sl-brand-icon" src="assets/icon/studylab-study-timer.svg?v=sl-infinity-20261127" width="21" height="21" alt=""> StudyLab timer</strong><div class="sl-mini-head-actions"><button type="button" class="sl-mini-detach" aria-label="Open independent timer window" title="Keep timer running in a separate window">↗</button><button type="button" class="sl-mini-close" aria-label="Close mini timer">×</button></div></div><div class="sl-mini-clock-glass"><div class="sl-mini-timer-clock" role="timer">00:00:00</div></div><div class="sl-mini-timer-status">Connecting…</div><div class="sl-mini-timer-actions"><button type="button" data-action="start">Start</button><button type="button" data-action="pause">Pause</button><button type="button" data-action="end">End</button></div><div class="sl-mini-timer-hint">Drag this panel by its title bar</div>';document.body.append(panel);
  const fmt=s=>{s=Math.max(0,Math.floor(Number(s)||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),sec=s%60;return [h,m,sec].map(v=>String(v).padStart(2,"0")).join(":");};
  function paint(root,state){if(!root||!state)return;const shown=window.StudyRoomPomodoro?.getDisplayState?.(state)||state;const clock=root.querySelector(".sl-mini-timer-clock,.clock"),status=root.querySelector(".sl-mini-timer-status,.status");if(clock)clock.textContent=fmt(shown.displaySeconds??shown.elapsedSeconds);if(status)status.textContent=state.ready?(shown.displayStatus||state.status)+(state.subject?" · "+state.subject:""):"Connecting to your Study Room…";root.querySelectorAll("[data-action]").forEach(button=>{const action=button.dataset.action;button.disabled=!state.ready||(action==="start"?state.isStudying:action==="pause"?!state.isStudying:!state.sessionActive);});}
  async function run(action){try{await api[action]();}catch(error){console.error("StudyLab mini timer action failed",error);}}
  let standaloneWindow=null;
  function openIndependentWindow(opener=window){
    if(standaloneWindow&&!standaloneWindow.closed){standaloneWindow.focus();return;}
    const [width,height]=modes[plusMode];
    standaloneWindow=opener.open("study-room-mini.html","StudyLabIndependentTimer","popup,width="+width+",height="+height+",resizable=yes");
    if(standaloneWindow)standaloneWindow.focus();
    else{
      panel.hidden=false;
      launcher.setAttribute("aria-expanded","true");
      const hint=panel.querySelector(".sl-mini-timer-hint");
      if(hint)hint.textContent="Allow pop-ups to keep the timer in a separate window.";
    }
  }
  function bind(root,close){root.querySelector(".sl-mini-close")?.addEventListener("click",close);root.querySelector(".sl-mini-detach")?.addEventListener("click",()=>openIndependentWindow());root.querySelectorAll("[data-action]").forEach(button=>button.addEventListener("click",()=>run(button.dataset.action)));paint(root,api.getState());}
  bind(panel,()=>{panel.hidden=true;launcher.setAttribute("aria-expanded","false");});
  function syncPomodoroMode(){
    const active=window.StudyRoomPomodoro?.getMode?.()==="pomodoro";
    const detach=panel.querySelector(".sl-mini-detach");
    if(detach){detach.disabled=active;detach.title=active?"Use the main Study Room for Pomodoro sessions":"Keep the timer running in a separate window";}
  }
  window.addEventListener("studylab:study-room-pomodoro-mode",syncPomodoroMode);
  syncPomodoroMode();
  let pipWindow=null,plusMode="standard",plusActive=false,modeGeneration=0;
  const plus=window.StudyLabPlus;
  const modes={standard:[340,262],compact:[290,200],micro:[250,155]};
  function applyMode(){for(const node of [panel,pipWindow&&!pipWindow.closed?pipWindow.document.documentElement:null]){if(!node)continue;node.dataset.plusTimer=plusMode;delete node.dataset.plusTimerAccent;node.style.removeProperty("--sl-plus-timer-accent");}for(const node of [panel,pipWindow&&!pipWindow.closed?pipWindow.document:null]){const select=node?.querySelector(".sl-plus-timer-select");if(select){select.hidden=!plusActive;select.value=plusMode;}}}
  async function refreshMode(){const generation=++modeGeneration;const state=await plus?.ownAppearance();if(generation!==modeGeneration)return;plusActive=state?.active===true;plusMode=plusActive&&Object.hasOwn(modes,state.timer)?state.timer:"standard";applyMode();}
  function addModeControl(doc,host){if(!host||host.querySelector(".sl-plus-timer-select"))return;const select=doc.createElement("select");select.className="sl-plus-timer-select";select.setAttribute("aria-label","Plus floating timer size");for(const [value,title] of [["standard","Standard"],["compact","Compact"],["micro","Micro"]]){const o=doc.createElement("option");o.value=value;o.textContent=title;select.append(o);}select.hidden=!plusActive;select.value=plusMode;select.addEventListener("change",async()=>{select.disabled=true;try{await plus?.savePreference("timer",select.value);}catch(error){console.warn("Timer layout not saved",error);}finally{await refreshMode();select.disabled=false;}if(pipWindow&&!pipWindow.closed){const [width,height]=modes[plusMode];try{pipWindow.resizeTo(width,height);}catch(_){}}});host.prepend(select);}
  addModeControl(document,panel.querySelector(".sl-mini-head-actions"));
  document.addEventListener("studylab:plus-changed",refreshMode);void refreshMode();
  // The detached Picture-in-Picture document is separate from Study Room,
  // so copy theme and effective mode as the user changes them.
  function syncPipRoomAppearance(){
    if(!pipWindow||pipWindow.closed)return;
    const root=pipWindow.document.documentElement;
    root.dataset.roomTheme=document.body.dataset.roomTheme||"midnight-blue";
    root.dataset.roomMode=document.body.dataset.roomMode||"dark";
    root.dataset.roomModeChoice=document.body.dataset.roomModeChoice||"system";
  }
  document.addEventListener("studylab:room-theme-change",syncPipRoomAppearance);
  document.addEventListener("studylab:room-mode-change",syncPipRoomAppearance);
  async function openPictureInPicture(){if(pipWindow&&!pipWindow.closed){pipWindow.focus();return;}try{pipWindow=await window.documentPictureInPicture.requestWindow({width:modes[plusMode][0],height:modes[plusMode][1]});window.StudyRoomPresenceController?.addWindow(pipWindow);const doc=pipWindow.document;doc.title="StudyLab Mini Timer";
    // Picture-in-Picture starts with a separate blank document. Hide the old
    // inline fallback design until the current glass stylesheet has loaded,
    // so users see the themed mini timer on its very first visible paint.
    doc.documentElement.style.backgroundColor=
      getComputedStyle(document.body).getPropertyValue("--room-page-bg").trim()||"#0b1220";
    doc.body.style.visibility="hidden";
    doc.documentElement.dataset.theme=document.documentElement.dataset.theme||"dark";
    doc.body.className="sl-mini-window";syncPipRoomAppearance();const style=doc.createElement("style");style.textContent=`
    *{box-sizing:border-box}body{margin:0;padding:12px;background:#0b1220;color:#edf5ff;font:14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif}body.slr-theme-light{background:#eef3fa;color:#17233b}
    .pip{border:1px solid rgba(126,220,255,.22);border-radius:17px;padding:13px;background:rgba(20,34,54,.96);box-shadow:0 12px 34px rgba(0,0,0,.24)}body.slr-theme-light .pip{background:rgba(255,255,255,.97);border-color:rgba(60,90,130,.2)}
    .head{display:flex;align-items:center;justify-content:space-between;font-weight:800;font-size:13px}.head-actions{display:flex;gap:5px}.head-actions button{width:27px;height:27px;border:0;border-radius:8px;background:rgba(120,135,160,.15);color:inherit;font-size:17px;cursor:pointer}.close{border:0;background:transparent;color:inherit;font-size:20px;cursor:pointer}.clock{text-align:center;font-size:35px;font-weight:850;letter-spacing:.02em;font-variant-numeric:tabular-nums;margin:9px 0 2px}.status{text-align:center;color:#8da2bd;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.actions{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:12px}.actions button{border:1px solid rgba(126,220,255,.2);border-radius:9px;padding:8px 3px;background:rgba(126,220,255,.09);color:inherit;font-weight:750;cursor:pointer}.actions button:first-child{background:linear-gradient(135deg,#26b98d,#168b78);color:white;border:0}.actions button:disabled{opacity:.35;cursor:not-allowed}
  `;doc.head.append(style);const glassLink=doc.createElement("link");glassLink.rel="stylesheet";glassLink.href=new URL("assets/css/study-room-mini-glass.css?v=20261115-midnight-indigo-v2",document.baseURI).href;
    glassLink.addEventListener("load",()=>{
      if(!pipWindow||pipWindow.closed)return;
      syncPipRoomAppearance();
      // The glass rules are fully available before revealing the timer.
      pipWindow.requestAnimationFrame(()=>{if(!pipWindow?.closed)doc.body.style.visibility="visible";});
    },{once:true});
    glassLink.addEventListener("error",()=>{
      // Keep the timer usable even on a failed stylesheet request.
      if(!pipWindow?.closed)doc.body.style.visibility="visible";
    },{once:true});
    doc.head.append(glassLink);doc.body.innerHTML='<section class="pip"><div class="head"><strong>StudyLab timer</strong><div class="head-actions"><button class="detach" type="button" aria-label="Open independent timer window" title="Keep timer running in a separate window">↗</button><button class="close" type="button" aria-label="Close">×</button></div></div><div class="sl-mini-clock-glass"><div class="clock" role="timer">00:00:00</div></div><div class="status">Connecting…</div><div class="actions"><button data-action="start">Start</button><button data-action="pause">Pause</button><button data-action="end">End</button></div></section>';const root=doc.querySelector(".pip");const plusLink=doc.createElement("link");plusLink.rel="stylesheet";plusLink.href=new URL("assets/css/studylab-plus.css?v=profile-wallpapers-v1-polish1-spacing2",document.baseURI).href;doc.head.append(plusLink);addModeControl(doc,doc.querySelector(".head-actions"));applyMode();doc.querySelector(".close").addEventListener("click",()=>pipWindow?.close());doc.querySelector(".detach").addEventListener("click",()=>openIndependentWindow(pipWindow));doc.querySelectorAll("[data-action]").forEach(button=>button.addEventListener("click",()=>run(button.dataset.action)));paint(root,api.getState());pipWindow.setInterval(()=>{if(pipWindow&&!pipWindow.closed)paint(pipWindow.document.querySelector('.pip'),api.getState());},1000);pipWindow.addEventListener("pagehide",()=>{pipWindow=null;launcher.setAttribute("aria-expanded","false");});launcher.setAttribute("aria-expanded","true");}catch(error){console.info("Document Picture-in-Picture unavailable; using the in-page mini timer.",error);panel.hidden=false;launcher.setAttribute("aria-expanded","true");}}
  launcher.addEventListener("click",()=>{if(pipWindow&&!pipWindow.closed){pipWindow.focus();return;}if(window.documentPictureInPicture?.requestWindow)openPictureInPicture();else{panel.hidden=!panel.hidden;launcher.setAttribute("aria-expanded",String(!panel.hidden));}});
  const head=panel.querySelector(".sl-mini-timer-head");
  let drag=null;
  head.addEventListener("pointerdown",event=>{
    if(event.button!==0||drag||event.target.closest("button,select"))return;
    const rect=panel.getBoundingClientRect();
    drag={id:event.pointerId,x:event.clientX-rect.left,y:event.clientY-rect.top};
    head.setPointerCapture(event.pointerId);
  });
  head.addEventListener("pointermove",event=>{
    if(drag?.id!==event.pointerId)return;
    const rect=panel.getBoundingClientRect();
    const left=Math.max(4,Math.min(event.clientX-drag.x,innerWidth-rect.width-4));
    const top=Math.max(4,Math.min(event.clientY-drag.y,innerHeight-rect.height-4));
    Object.assign(panel.style,{left:left+"px",top:top+"px",right:"auto",bottom:"auto"});
    panel.dataset.positioned="true";
  });
  const stop=event=>{if(drag?.id===event.pointerId)drag=null;};
  for(const event of ["pointerup","pointercancel","lostpointercapture"])head.addEventListener(event,stop);
  window.addEventListener("resize",()=>{
    delete panel.dataset.positioned;
    for(const edge of ["left","top","right","bottom"])panel.style.removeProperty(edge);
  });
  window.addEventListener("studylab:study-room-timer",event=>{paint(panel,event.detail);if(pipWindow&&!pipWindow.closed)paint(pipWindow.document.querySelector(".pip"),event.detail);});
  setInterval(()=>{const state=api.getState();paint(panel,state);if(pipWindow&&!pipWindow.closed)paint(pipWindow.document.querySelector(".pip"),state);},1000);
  paint(panel,api.getState());
})();
