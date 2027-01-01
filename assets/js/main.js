/* =========================================================
   StudyLab shared theme controller
   Modes: dark, light, system
   New visitors start in dark mode. Saved choices persist.
   ========================================================= */

(function () {
  "use strict";

  const STORAGE_KEY = "studylab-room-mode-v1";
  const LEGACY_STORAGE_KEY = "etools-theme";
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const validModes = ["dark", "light", "system"];

  function readSavedMode() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      return validModes.includes(saved) ? saved : null;
    } catch (_) {
      return null;
    }
  }

  // A first-time visitor gets dark mode. System mode is opt-in.
  let themeMode = document.body?.dataset.roomModeChoice || readSavedMode() || "dark";

  function resolveTheme(mode) {
    if (mode === "system") return media.matches ? "dark" : "light";
    return mode === "light" ? "light" : "dark";
  }

  function iconFor(mode) {
    if (mode === "system") {
      return '<span class="theme-toggle-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg></span>';
    }
    if (mode === "dark") {
      return '<span class="theme-toggle-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/></svg></span>';
    }
    return '<span class="theme-toggle-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.7 8.7 0 1 0 20.5 14.5Z"/></svg></span>';
  }

  function updateToggle() {
    const btn = document.querySelector("[data-theme-toggle]");
    if (!btn) return;

    const labels = {
      dark: "Dark Mode",
      light: "Light Mode",
      system: "System Theme"
    };
    btn.innerHTML = iconFor(themeMode) + '<span class="theme-toggle-label">' + labels[themeMode] + "</span>";
    btn.setAttribute("aria-label", "Theme mode: " + labels[themeMode] + ". Click to cycle between dark, light, and system themes.");
    btn.setAttribute("title", "Theme: " + labels[themeMode] + " (click to change)");
    btn.setAttribute("aria-pressed", themeMode !== "dark" ? "true" : "false");
  }

  function applyTheme(mode, persist) {
    themeMode = validModes.includes(mode) ? mode : "dark";
    root.setAttribute("data-theme", resolveTheme(themeMode));
    root.setAttribute("data-theme-mode", themeMode);

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, themeMode);
        localStorage.setItem(LEGACY_STORAGE_KEY, themeMode);
      } catch (_) {}
    }

    updateToggle();
  }

  // Phone/tablet performance optimizations reduce expensive surface sampling only.
  // Animations, transitions, scrolling and visual motion remain enabled.
  const PERF_KEY = "studylab-performance-optimization-v2";
  const LEGACY_PERF_KEY = "studylab-performance-mode";
  const compactLayout = () => root.hasAttribute("data-sl-phone") || root.hasAttribute("data-sl-tablet");
  let performancePreference = null;
  try {
    const saved = localStorage.getItem(PERF_KEY);
    if (saved === "on" || saved === "off") performancePreference = saved;
    else {
      const legacy = localStorage.getItem(LEGACY_PERF_KEY);
      if (legacy === "lite" || legacy === "normal") {
        // Preserve the user's previous choice when migrating to the new,
        // motion-safe optimization: Lite becomes on, Normal becomes off.
        performancePreference = legacy === "lite" ? "on" : "off";
        localStorage.setItem(PERF_KEY, performancePreference);
      }
    }
  } catch (_) {}
  let performanceEnabled = compactLayout() && performancePreference !== "off";
  let performanceStyle = null;
  let feedbackTimer = 0;
  const performanceIcons = {
    on: '<svg class="sl-performance-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4c-9 0-16 3.5-16 10a6 6 0 0 0 6 6c6.5 0 10-7 10-16Z"/><path d="M5 19c3-4 7-7 12-10"/><path d="m8.5 14.5 3 .5M12 11.5l3 .4M15.2 8.8l2 .2"/></svg>',
    off: '<svg class="sl-performance-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15 9 12a22 22 0 0 1 2-4 13 13 0 0 1 11-6c0 3-1 7.5-6 11a22 22 0 0 1-4 2Z"/><path d="M9 12H4s.5-3 2-4c1.5-1 5 0 5 0M12 15v5s3-.5 4-2c1-1.5 0-5 0-5"/><path d="M6 16c-1.5 1-2 4-2 4s3-.5 4-2a2 2 0 0 0-2-2Z"/><circle cx="15.5" cy="8.5" r="1.4"/></svg>'
  };

  function updatePerformanceToggle() {
    const button = document.querySelector("[data-performance-toggle]");
    if (!button) return;
    const label = performanceEnabled ? "Performance on" : "Performance off";
    const icon = performanceEnabled ? performanceIcons.on : performanceIcons.off;
    button.setAttribute("aria-pressed", String(performanceEnabled));
    button.setAttribute("aria-label", label + ". Click to " + (performanceEnabled ? "pause" : "enable") + " performance optimizations.");
    button.title = performanceEnabled ? "Performance optimizations enabled" : "Performance optimizations paused";
    button.innerHTML = '<span class="sl-performance-icon" aria-hidden="true">' + icon + '</span><span class="theme-toggle-label">' + label + '</span>';
  }

  function showPerformanceFeedback() {
    document.getElementById("slPerformanceModeMessage")?.remove();
    window.clearTimeout(feedbackTimer);
    const bubble = document.createElement("div");
    bubble.id = "slPerformanceModeMessage";
    bubble.className = "sl-performance-feedback";
    bubble.setAttribute("role", "status");
    bubble.setAttribute("aria-live", "polite");
    bubble.setAttribute("aria-atomic", "true");
    bubble.textContent = performanceEnabled ? "Performance optimizations enabled" : "Performance optimizations paused";
    const button = document.querySelector("[data-performance-toggle]");
    if (button) {
      const rect = button.getBoundingClientRect();
      const bubbleWidth = Math.min(220, Math.max(0, window.innerWidth - 24));
      const minCenter = 12 + bubbleWidth / 2;
      const maxCenter = window.innerWidth - 12 - bubbleWidth / 2;
      const center = Math.max(minCenter, Math.min(maxCenter, rect.left + rect.width / 2));
      bubble.style.left = Math.round(center) + "px";
      bubble.style.top = Math.round(Math.min(rect.bottom + 8, window.innerHeight - 42)) + "px";
    }
    document.body.appendChild(bubble);
    feedbackTimer = window.setTimeout(() => bubble.remove(), 1700);
  }

  function applyPerformanceMode(enabled, persist = false) {
    const compact = compactLayout();
    performanceEnabled = compact && Boolean(enabled);
    if (persist && compact) {
      performancePreference = performanceEnabled ? "on" : "off";
      try { localStorage.setItem(PERF_KEY, performancePreference); } catch (_) {}
    }
    if (performanceEnabled) {
      root.dataset.slPerformance = "optimized";
      if (!performanceStyle) {
        performanceStyle = document.createElement("style");
        performanceStyle.id = "sl-performance-optimization-rules";
        performanceStyle.textContent =
          'html[data-sl-performance="optimized"] .sl-home-sidebar,' +
          'html[data-sl-performance="optimized"] .sl-home-section,' +
          'html[data-sl-performance="optimized"] .room-panel,' +
          'html[data-sl-performance="optimized"] .slr-theme-illustrations{' +
          '-webkit-backdrop-filter:none!important;backdrop-filter:none!important}';
        document.head.appendChild(performanceStyle);
      }
    } else {
      delete root.dataset.slPerformance;
      performanceStyle?.remove();
      performanceStyle = null;
    }
    updatePerformanceToggle();
  }

  applyPerformanceMode(performanceEnabled);
  window.StudyLabPerformanceMode = {
    isEnabled: () => performanceEnabled,
    setEnabled: value => applyPerformanceMode(value, true),
    // Legacy aliases remain safe for older page scripts; Lite mode no longer exists.
    isLite: () => false,
    setLite: value => applyPerformanceMode(value, true)
  };
  window.addEventListener("studylab:layout-change", () => {
    applyPerformanceMode(compactLayout() && performancePreference !== "off");
  });

  const themeButton = document.querySelector("[data-theme-toggle]");
  const roomControls = document.querySelector(".room-dashboard-controls");
  const buttonHost = themeButton || roomControls;
  if (root.hasAttribute("data-sl-phone")) {
    // Phone stays on performance mode permanently with no toggle button.
    applyPerformanceMode(true, false);
  } else if (buttonHost && !document.querySelector("[data-performance-toggle]")) {
    const performanceButton = document.createElement("button");
    performanceButton.type = "button";
    performanceButton.className = themeButton
      ? themeButton.className + " sl-performance-toggle"
      : "room-mode-option sl-performance-toggle sl-room-performance-toggle";
    performanceButton.dataset.performanceToggle = "";
    if (themeButton) {
      themeButton.insertAdjacentElement("afterend", performanceButton);
    } else {
      const modeControl = roomControls.querySelector(".room-mode-control");
      if (modeControl) modeControl.insertAdjacentElement("afterend", performanceButton);
      else roomControls.appendChild(performanceButton);
    }
    performanceButton.addEventListener("click", () => {
      applyPerformanceMode(!performanceEnabled, true);
      showPerformanceFeedback();
    });
    updatePerformanceToggle();
  }

  // Animate deliberate appearance changes only, never initial paint/navigation.
  // Wide browsers can crossfade gradients; phones/older browsers interpolate
  // selected surface colors without a full-page screenshot.
  const themeMotion = (() => {
    let active = null, colorTimer = 0;
    const clearColors = () => {
      clearTimeout(colorTimer);
      root.classList.remove('sl-theme-colors');
    };
    const finish = () => {
      const task = active;
      if (!task) return;
      active = null;
      task.apply();
      task.transition?.skipTransition?.();
      root.classList.remove('sl-theme-crossfade');
    };
    const allowed = () => !document.hidden && !root.classList.contains('sl-booting') &&
      root.dataset.slPerformance !== 'lite' && root.dataset.slLite !== 'on' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !window.matchMedia('(forced-colors: active)').matches;
    const run = (change, changed = true) => {
      finish();
      if (!allowed()) { clearColors(); change(); return; }
      if (!changed) { change(); return; }
      if (!root.hasAttribute('data-sl-phone') && !root.hasAttribute('data-sl-phone-embedded') &&
          typeof document.startViewTransition === 'function') {
        clearColors();
        root.classList.add('sl-theme-crossfade');
        let applied = false;
        const task = {apply() { if (!applied) { applied = true; change(); } }};
        active = task;
        try {
          task.transition = document.startViewTransition(task.apply);
          // A skipped or interrupted snapshot still commits the selected mode.
          task.transition.ready?.catch(() => {});
          task.transition.finished.then(() => {}, () => task.apply()).finally(() => {
            if (active === task) { active = null; root.classList.remove('sl-theme-crossfade'); }
          });
          return;
        } catch (_) { finish(); return; }
      }
      if (!root.classList.contains('sl-theme-colors')) {
        root.classList.add('sl-theme-colors');
        // Commit the transition properties before changing the palette.
        void root.offsetWidth;
      }
      clearTimeout(colorTimer);
      change();
      colorTimer = setTimeout(clearColors, 300);
    };
    return {run,finish};
  })();
  window.StudyLabThemeMotion = themeMotion;

  const syncVisibility = () => root.classList.toggle('sl-tab-hidden', document.hidden);
  document.addEventListener('visibilitychange', syncVisibility);
  syncVisibility();

  // Apply before DOMContentLoaded where possible, avoiding a light-mode flash.
  applyTheme(themeMode, false);

  document.addEventListener("DOMContentLoaded", function () {
    updateToggle();
    const btn = document.querySelector("[data-theme-toggle]");
    if (!btn || btn.dataset.themeHandlerAttached === "true") return;

    btn.dataset.themeHandlerAttached = "true";
    btn.addEventListener("click", function () {
      themeMotion.finish();
      const nextMode = {
        dark: "light",
        light: "system",
        system: "dark"
      }[themeMode] || "dark";
      themeMotion.run(() => applyTheme(nextMode, true), root.dataset.theme !== resolveTheme(nextMode));
    });
  });

  function handleSystemThemeChange() {
    if (themeMode === "system" && document.getElementById('roomAppearance')?.dataset.initialized !== 'true') {
      themeMotion.run(() => applyTheme("system", false), root.dataset.theme !== resolveTheme("system"));
    }
  }

  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", handleSystemThemeChange);
  } else if (typeof media.addListener === "function") {
    media.addListener(handleSystemThemeChange);
  }

  // Live Study Room appearance is controlled locally on body[data-room-mode].
  // Do not mirror its mode into html[data-theme], which owns the site-wide theme.

  // Keep theme changes made in another StudyLab tab in sync.
  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY && event.key !== LEGACY_STORAGE_KEY) return;
    // Both keys are written by the same toggle; avoid animating twice.
    if (event.key === LEGACY_STORAGE_KEY) {
      try { if (validModes.includes(localStorage.getItem(STORAGE_KEY))) return; } catch (_) {}
    }
    const saved = validModes.includes(event.newValue) ? event.newValue : "dark";
    // The wide Study Room owns its separate mode. Embedded phones follow
    // their parent via the existing room-mode bridge instead.
    if (root.hasAttribute('data-sl-phone-embedded') ||
        (document.getElementById('roomAppearance')?.dataset.initialized === 'true' &&
         !root.hasAttribute('data-sl-phone'))) return;
    themeMotion.run(() => applyTheme(saved, false), root.dataset.theme !== resolveTheme(saved));
  });
})();

/* Shared UI feedback: delegate to the actual controls without changing their
   click actions, forms, navigation, focus, or pre-existing transforms. */
(() => {
  'use strict';
  const root=document.documentElement;
  const mq=q=>window.matchMedia(q).matches;
  const motionAllowed=()=>!document.hidden&&!root.classList.contains('sl-booting')&&
    root.dataset.slPerformance!=='lite'&&root.dataset.slLite!=='on'&&
    !mq('(prefers-reduced-motion: reduce)')&&!mq('(forced-colors: active)');
  const pressSelector='button,a.sl-home-nav-item,a.sl-phone-tab,a.sl-phone-segment,a.sl-nav-home,[role="button"]';
  const pressed=new Map(),releases=new WeakMap();
  const pressable=event=>{
    const node=event.target?.closest?.(pressSelector);
    return node&&!node.matches(':disabled,[aria-disabled="true"],[draggable="true"]')&&
      !node.closest('[inert],#studylabPetStage,[data-no-press]')?node:null;
  };
  function endPress(event,animate=true){
    const state=pressed.get(event.pointerId);
    if(!state)return;
    pressed.delete(event.pointerId);
    state.animation.cancel();
    if(animate&&motionAllowed()&&state.node.isConnected){
      const release=state.node.animate([{scale:'.98'},{scale:'1'}],{duration:140,easing:'ease-out'});
      releases.set(state.node,release);
    }
  }
  document.addEventListener('pointerdown',event=>{
    if(event.button!==0||!motionAllowed())return;
    const node=pressable(event);
    if(!node?.animate||!window.CSS?.supports?.('scale','1'))return;
    endPress(event,false);
    releases.get(node)?.cancel();
    const animation=node.animate([{scale:'1'},{scale:'.98'}],{duration:80,easing:'ease-out',fill:'forwards'});
    pressed.set(event.pointerId,{node,animation});
  },{passive:true});
  window.addEventListener('pointerup',endPress,{passive:true});
  window.addEventListener('pointercancel',event=>endPress(event,false),{passive:true});
  function clearPressed(){for(const id of [...pressed.keys()])endPress({pointerId:id},false);}
  window.addEventListener('blur',clearPressed);
  window.addEventListener('pagehide',clearPressed);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPressed();});

  // Desktop only: use existing titles, not invented labels. One tooltip is
  // shared across controls; the native title is restored when it closes.
  const tooltipSelector='button[title],a[title],[role="button"][title],[data-sl-tooltip]';
  let tip=null,target=null,pending=null,timer=0,savedTitle=null;
  const desktop=()=>!root.hasAttribute('data-sl-phone')&&!root.hasAttribute('data-sl-tablet')&&
    !root.classList.contains('sl-booting')&&!document.hidden&&window.innerWidth>=1024&&
    root.dataset.slPerformance!=='lite'&&root.dataset.slLite!=='on'&&mq('(hover: hover) and (pointer: fine)');
  function hide(){
    clearTimeout(timer);pending=null;
    if(target){
      if(savedTitle!==null&&!target.hasAttribute('title'))target.setAttribute('title',savedTitle);
      const ids=(target.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!=='sl-glass-tooltip');
      if(ids.length)target.setAttribute('aria-describedby',ids.join(' '));else target.removeAttribute('aria-describedby');
    }
    target=null;savedTitle=null;
    if(tip)tip.hidden=true;
  }
  function show(node){
    if(!desktop()||!node.isConnected||node.closest('dialog[open],[inert]')){hide();return;}
    const label=(node.getAttribute('data-sl-tooltip')||node.getAttribute('title')||'').trim();
    if(!label){hide();return;}
    if(!tip){tip=document.createElement('div');tip.id='sl-glass-tooltip';tip.setAttribute('role','tooltip');document.body.append(tip);}
    target=node;pending=null;savedTitle=node.getAttribute('title');
    node.removeAttribute('title');
    const ids=(node.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
    if(!ids.includes(tip.id))ids.push(tip.id);
    node.setAttribute('aria-describedby',ids.join(' '));
    tip.textContent=label;tip.hidden=false;
    const rect=node.getBoundingClientRect(),size=tip.getBoundingClientRect();
    const left=Math.max(8,Math.min(window.innerWidth-size.width-8,rect.left+(rect.width-size.width)/2));
    const above=rect.top-size.height-8,below=rect.bottom+8;
    const top=Math.max(8,Math.min(window.innerHeight-size.height-8,above>=8?above:below));
    tip.style.left=left+'px';tip.style.top=top+'px';
  }
  function queue(node,delay){
    if(!node||!desktop()||node===target||node===pending)return;
    hide();pending=node;timer=setTimeout(()=>show(node),delay);
  }
  document.addEventListener('pointerover',event=>{
    if(event.pointerType==='touch')return;
    queue(event.target?.closest?.(tooltipSelector),350);
  });
  document.addEventListener('pointerout',event=>{
    const node=target||pending;
    if(node&&node.contains(event.target)&&!node.contains(event.relatedTarget))hide();
  });
  document.addEventListener('focusin',event=>{
    if(event.target?.matches?.(':focus-visible'))queue(event.target.closest(tooltipSelector),120);
  });
  document.addEventListener('focusout',event=>{if(event.target===(target||pending))hide();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')hide();});
  document.addEventListener('pointerdown',hide,{passive:true});
  window.addEventListener('scroll',hide,{capture:true,passive:true});
  window.addEventListener('resize',hide,{passive:true});
  window.addEventListener('blur',hide);
  window.addEventListener('pagehide',hide);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();});
})();

/* Shared opt-in device refinements. No network calls, no navigation replacement. */
(() => {
  'use strict';
  const root=document.documentElement,d=document;
  const media=q=>window.matchMedia(q).matches;
  const motion=()=>!d.hidden&&root.dataset.slLite!=='on'&&root.dataset.slPerformance!=='lite'&&!media('(prefers-reduced-motion: reduce)');
  const touch=()=>root.hasAttribute('data-sl-phone')||root.hasAttribute('data-sl-tablet')||media('(pointer: coarse)');
  const desktop=()=>!touch()&&media('(hover: hover) and (pointer: fine)');
  const HAPTIC='studylab-haptic-feedback-v1';
  const hapticsSupported=()=>typeof navigator.vibrate==='function'&&touch();
  const hapticsEnabled=()=>{try{return localStorage.getItem(HAPTIC)!=='off';}catch(_){return true;}};
  function setHaptics(value){
    try{localStorage.setItem(HAPTIC,value?'on':'off');}catch(_){return false;}
    window.dispatchEvent(new Event('studylab:haptics-change'));return true;
  }
  function pulse(){
    if(hapticsSupported()&&hapticsEnabled()&&motion())try{navigator.vibrate(8);}catch(_){}
  }
  // Deliberate preference changes only, not study durations, rank changes or notifications.
  d.addEventListener('change',event=>{
    if(event.isTrusted&&event.target?.matches?.('input[role="switch"]'))pulse();
  });
  const SHAKE='studylab-visual-error-feedback-v1';
  const shakeEnabled=()=>{try{return localStorage.getItem(SHAKE)!=='off';}catch(_){return true;}};
  function setShake(value){
    try{localStorage.setItem(SHAKE,value?'on':'off');}catch(_){return false;}
    window.dispatchEvent(new Event('studylab:shake-change'));return true;
  }
  const errorAnimations=new WeakMap();
  let lastErrorPulse=0;
  function errorFeedback(node){
    if(!node?.isConnected||!motion()||!node.getClientRects().length)return;
    if(hapticsSupported()&&hapticsEnabled()&&Date.now()-lastErrorPulse>=200){
      lastErrorPulse=Date.now();
      try{navigator.vibrate([10,25,10]);}catch(_){}
    }
    if(!shakeEnabled()||typeof node.animate!=='function'||!window.CSS?.supports?.('translate','1px'))return;
    errorAnimations.get(node)?.cancel();
    const animation=node.animate(
      [0,-4,4,-3,3,-1.5,0].map(x=>({translate:x+'px 0'})),
      {duration:200,easing:'ease-in-out'});
    errorAnimations.set(node,animation);
  }
  // Native validation errors are grouped to avoid shaking multiple fields
  // from a single failed submission. Existing validation remains in charge.
  let invalidQueued=false;
  d.addEventListener('invalid',event=>{
    if(invalidQueued)return;
    invalidQueued=true;
    queueMicrotask(()=>{invalidQueued=false;errorFeedback(event.target);});
  },true);
  window.StudyLabDeviceFeedback={hapticsSupported,hapticsEnabled,setHaptics,shakeEnabled,setShake,errorFeedback};

  // Native details retain their semantics and browser behavior. CSS handles
  // the transition where supported; no wrappers or event interception.
  // Desktop contextual menu: only ordinary HTTP(S) resource links, never
  // inputs, private controls, download links, images, or arbitrary text.
  let menu=null,anchor=null;
  function closeMenu(restore=false){
    if(menu)menu.hidden=true;
    if(restore&&anchor?.isConnected)anchor.focus({preventScroll:true});
    anchor=null;
  }
  function linkFor(event){
    const node=event.target?.closest?.('a[href]');
    if(!node||node.matches('[download],[data-no-context-menu]')||
       node.closest('dialog,[role="dialog"],[contenteditable],.sl-feed-post,.study-chat-panel,.sl-pv-dialog')||
       event.target?.closest?.('img,input,textarea,select')||String(window.getSelection?.()||'').trim())return null;
    try{
      const url=new URL(node.href,location.href);
      // Do not expose private query strings or intercept external links.
      if(url.origin!==location.origin||!['http:','https:'].includes(url.protocol)||url.search||url.username||url.password)return null;
      if(url.pathname===location.pathname&&url.hash)return null;
      return {node,url};
    }catch(_){return null;}
  }
  function showMenu(event){
    if(event.shiftKey||!desktop()||!root.classList.contains('sl-page-ready')||!navigator.clipboard?.writeText)return;
    const link=linkFor(event);
    if(!link)return;
    event.preventDefault();closeMenu();anchor=link.node;
    if(!menu){menu=d.createElement('div');menu.id='sl-context-menu';menu.setAttribute('role','group');menu.setAttribute('aria-label','Link actions');d.body.append(menu);}
    menu.replaceChildren();
    const add=(text,action)=>{
      const b=d.createElement('button');b.type='button';
      const glyph=d.createElementNS('http://www.w3.org/2000/svg','svg');
      glyph.setAttribute('viewBox','0 0 24 24');glyph.setAttribute('aria-hidden','true');
      const path=d.createElementNS(glyph.namespaceURI,'path');
      path.setAttribute('d',text==='Copy link'?'M9 9h11v11H9zM15 9V4H4v11h5':'M13 4h7v7m0-7-10 10M10 4H4v16h16v-6');
      glyph.append(path);b.append(glyph,d.createTextNode(text));b.addEventListener('click',action);menu.append(b);
    };
    add('Open in new tab',()=>{window.open(link.url.href,'_blank','noopener,noreferrer');closeMenu(true);});
    add('Copy link',async()=>{
      try{await navigator.clipboard.writeText(link.url.href);closeMenu(true);}
      catch(_){menu.lastElementChild.textContent='Could not copy link';}
    });
    menu.hidden=false;
    const rect=menu.getBoundingClientRect(),source=link.node.getBoundingClientRect();
    const x=event.clientX||source.left,y=event.clientY||source.bottom;
    menu.style.left=Math.max(8,Math.min(x,innerWidth-rect.width-8))+'px';
    menu.style.top=Math.max(8,Math.min(y,innerHeight-rect.height-8))+'px';
    menu.firstElementChild.focus({preventScroll:true});
  }
  d.addEventListener('contextmenu',showMenu);
  d.addEventListener('pointerdown',e=>{if(menu&&!menu.hidden&&!menu.contains(e.target))closeMenu();},{passive:true});
  d.addEventListener('keydown',e=>{
    if(!menu||menu.hidden)return;
    if(e.key==='Escape'){e.preventDefault();closeMenu(true);}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();const buttons=[...menu.querySelectorAll('button')],i=buttons.indexOf(d.activeElement);
      buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();
    }
  });
  d.addEventListener('focusout',e=>{if(menu&&!menu.hidden&&menu.contains(e.target)&&!menu.contains(e.relatedTarget))closeMenu();});
  window.addEventListener('scroll',()=>closeMenu(),{capture:true,passive:true});
  window.addEventListener('resize',()=>closeMenu(),{passive:true});
  window.addEventListener('pagehide',()=>closeMenu());

  // Zoom the already-visible, cropped profile photo. No fetching higher
  // resolution images or changing the existing profile photo editor.
  let photoDialog=null,photoTrigger=null;
  function zoomPhoto(trigger){
    const img=trigger.querySelector('img.sl-avatar-photo');
    if(!img||!img.complete||!img.naturalWidth)return;
    if(!photoDialog){
      photoDialog=d.createElement('dialog');photoDialog.id='sl-photo-zoom';
      photoDialog.setAttribute('aria-label','Profile picture');
      const close=d.createElement('button');close.type='button';close.className='sl-photo-zoom-close';close.setAttribute('aria-label','Close picture');close.textContent='×';
      const picture=d.createElement('img');picture.alt='Profile picture';picture.draggable=false;
      photoDialog.append(close,picture);d.body.append(photoDialog);
      close.addEventListener('click',()=>photoDialog.close());
      photoDialog.addEventListener('click',e=>{if(e.target===photoDialog)photoDialog.close();});
      photoDialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();photoDialog.close();}else if(e.key==='Tab'){e.preventDefault();close.focus();}});
      photoDialog.addEventListener('close',()=>{picture.removeAttribute('src');photoTrigger?.focus({preventScroll:true});photoTrigger=null;});
    }
    if(typeof photoDialog.showModal!=='function')return;
    photoTrigger=trigger;
    photoDialog.querySelector('img').src=img.currentSrc||img.src;
    if(!photoDialog.open)photoDialog.showModal();
    photoDialog.querySelector('button').focus();
  }
  d.addEventListener('click',e=>{
    const avatar=e.target?.closest?.('.sl-pv-avatar[data-sl-zoom-photo]');
    if(avatar)zoomPhoto(avatar);
  });
  d.addEventListener('keydown',e=>{
    const avatar=e.target?.closest?.('.sl-pv-avatar[data-sl-zoom-photo]');
    if(!avatar||e.target!==avatar||!['Enter',' '].includes(e.key)||e.repeat)return;
    e.preventDefault();zoomPhoto(avatar);
  });

  // Pull-to-refresh is registered only by screens with existing refresh
  // handlers. Preserve scrolling, horizontal gestures, forms and native
  // pull-to-refresh on other pages. No reload of an active study session.
  const refreshers=new Map();
  let gesture=null,busy=false,lastRefresh=0,indicator=null;
  let refreshListenersInstalled=false;
  function registerRefresh(name,fn,eligible){refreshers.set(name,{fn,eligible});if(!refreshListenersInstalled){refreshListenersInstalled=true;installRefreshListeners();}}
  function available(target){
    for(const [name,item] of refreshers)if(item.eligible(target))return {name,fn:item.fn};
    return null;
  }
  function showRefresh(text){
    if(!indicator){indicator=d.createElement('div');indicator.id='sl-pull-refresh';indicator.setAttribute('role','status');d.body.append(indicator);}
    if(indicator.textContent!==text)indicator.textContent=text;indicator.hidden=false;
  }
  function clearRefresh(){if(indicator)indicator.hidden=true;gesture=null;}
  function canStart(e){
    if(!touch()||busy||e.touches.length!==1||Date.now()-lastRefresh<1500||!available(e.target))return false;
    if(d.querySelector('dialog[open],.profile-modal:not([hidden]),#slProfileViewer:not([hidden]),.sl-plus-dialog:not([hidden])'))return false;
    if(e.target?.closest?.('input,textarea,select,button,a,[contenteditable],iframe,#studylabPetStage,#studylabPetLauncher,.study-chat-panel,.sl-phone-segments,.sl-phone-nav,[data-no-pull-refresh]'))return false;
    if((window.scrollY||d.scrollingElement?.scrollTop||0)>1&&!e.target?.closest?.('.sl-feed-panel[aria-hidden="false"],#leaderboardList,#peopleGrid'))return false;
    for(let n=e.target;n&&n!==d.body;n=n.parentElement){
      if(n.scrollTop>1&&/auto|scroll/.test(getComputedStyle(n).overflowY))return false;
    }
    return true;
  }
  function installRefreshListeners(){
  d.addEventListener('touchstart',e=>{
    gesture=null;if(!canStart(e))return;
    const t=e.touches[0];gesture={id:t.identifier,x:t.clientX,y:t.clientY,armed:false,claimed:false,screen:available(e.target)?.name,target:e.target};
  },{passive:true});
  d.addEventListener('touchmove',e=>{
    if(!gesture||e.touches.length!==1){clearRefresh();return;}
    const t=e.touches[0];if(t.identifier!==gesture.id){clearRefresh();return;}
    const x=t.clientX-gesture.x,y=t.clientY-gesture.y;
    if(y<0||Math.abs(x)>Math.max(12,y*.65)){clearRefresh();return;}
    if(y<18&&!gesture.claimed)return;
    if(!e.cancelable&&!gesture.claimed){clearRefresh();return;}
    if(e.cancelable)e.preventDefault();
    gesture.claimed=true;gesture.armed=y>=76;
    showRefresh(gesture.armed?'Release to refresh':'Pull down to refresh');
  },{passive:false});
  d.addEventListener('touchend',async()=>{
    const previous=gesture;clearRefresh();
    const item=previous?.armed&&available(previous.target);if(!item||busy||item.name!==previous.screen)return;
    busy=true;lastRefresh=Date.now();pulse();showRefresh('Refreshing…');
    let timeout;
    try{
      await Promise.race([Promise.resolve().then(item.fn),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Refresh timed out')),10000);})]);
      showRefresh('Refresh finished');
    }catch(_){showRefresh('Could not refresh');}
    finally{clearTimeout(timeout);setTimeout(()=>{clearRefresh();busy=false;},500);}
  },{passive:true});
  d.addEventListener('touchcancel',clearRefresh,{passive:true});
  window.addEventListener('pagehide',clearRefresh);
  }
  window.StudyLabPullRefresh={register:registerRefresh};
})();


/* Fluid UI layer: cosmetic, device-local, no additional data requests. */
(() => {
  'use strict';
  const d=document, root=d.documentElement;
  const media=q=>window.matchMedia(q);
  const reduced=media('(prefers-reduced-motion: reduce)');
  const transparency=media('(prefers-reduced-transparency: reduce)');
  const TRANS='studylab-reduced-transparency-v1';
  const motion=()=>!d.hidden&&!reduced.matches&&!media('(forced-colors: active)').matches&&
    root.dataset.slLite!=='on'&&root.dataset.slPerformance!=='lite';
  const transparencyEnabled=()=>{try{return localStorage.getItem(TRANS)==='on'||transparency.matches;}catch(_){return transparency.matches;}};
  function syncTransparency(){
    root.toggleAttribute('data-sl-reduce-transparency',transparencyEnabled());
    window.dispatchEvent(new Event('studylab:transparency-change'));
  }
  function setTransparency(value){
    try{localStorage.setItem(TRANS,value?'on':'off');}catch(_){return false;}
    syncTransparency();return true;
  }
  syncTransparency();
  transparency.addEventListener?.('change',syncTransparency);
  window.addEventListener('storage',e=>{if(e.key===TRANS||e.key===null)syncTransparency();});

  // Use the exact current value; animate its arrival, never synthesize XP,
  // rank, level or time. Do not animate initial values or guest sign-in links.
  const metricAnimations=new WeakMap();
  function setMetric(node,value){
    if(!node)return;
    const next=String(value??''),old=node.textContent;
    if(old===next&&!node.children.length)return;
    metricAnimations.get(node)?.cancel();
    const number=/^\d[\d,]*$/;
    const animate=motion()&&number.test(old.trim())&&number.test(next.trim())&&
      !node.children.length&&node.getClientRects().length&&typeof node.animate==='function';
    node.textContent=next;
    if(animate){
      const direction=Number(next.replaceAll(',',''))>=Number(old.replaceAll(',',''))?1:-1;
      try{
        const effect=node.animate([{opacity:.55,translate:'0 '+(direction*4)+'px'},{opacity:1,translate:'0 0'}],
          {duration:220,easing:'cubic-bezier(.22,1,.36,1)'});
        metricAnimations.set(node,effect);
      }catch(_){} // Unsupported animation syntax must never hide the real value.
    }
  }

  // The moving pill is a pseudo-element. No inserted navigation children,
  // no changed grid columns, no extra click targets or aria roles.
  const groups='.sl-phone-nav,.sl-phone-segments,.sl-room-rank-scope,.sl-room-rank-period,.room-mode-control';
  const activeSelector='[aria-current="page"],[aria-current="location"],[aria-pressed="true"]';
  const observed=new WeakSet();
  const queue=new Set();
  let frame=0;
  function updateGroup(group){
    if(!group.isConnected)return;
    const selected=[...group.children].find(n=>n.matches(activeSelector));
    if(!selected||!group.getClientRects().length||!selected.getClientRects().length){
      group.removeAttribute('data-sl-fluid-pill');return;
    }
    const outer=group.getBoundingClientRect(),inner=selected.getBoundingClientRect();
    if(!inner.width||!inner.height){group.removeAttribute('data-sl-fluid-pill');return;}
    const px=n=>Math.round(n*100)/100+'px';
    group.style.setProperty('--sl-pill-x',px(inner.left-outer.left+group.scrollLeft-group.clientLeft));
    group.style.setProperty('--sl-pill-y',px(inner.top-outer.top+group.scrollTop-group.clientTop));
    group.style.setProperty('--sl-pill-w',px(inner.width));
    group.style.setProperty('--sl-pill-h',px(inner.height));
    group.setAttribute('data-sl-fluid-pill','');
  }
  function schedule(group){
    queue.add(group);
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0;for(const g of queue)updateGroup(g);queue.clear();
    });
  }
  function syncSegments(){
    for(const group of d.querySelectorAll(groups)){
      if(!observed.has(group)){
        observed.add(group);
        new MutationObserver(()=>schedule(group)).observe(group,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-current','aria-pressed','hidden']});
        if(typeof ResizeObserver==='function')new ResizeObserver(()=>schedule(group)).observe(group);
      }
      schedule(group);
    }
  }
  // Fade at the edge of fixed headers only while content is scrolled;
  // no text masks and no overlay intercepting touches or clicks.
  let edgeFrame=0;
  function syncEdge(){
    if(edgeFrame)return;
    edgeFrame=requestAnimationFrame(()=>{
      edgeFrame=0;
      root.toggleAttribute('data-sl-scroll-edge',(window.scrollY||d.scrollingElement?.scrollTop||0)>8);
    });
  }
  window.addEventListener('scroll',syncEdge,{passive:true});
  window.addEventListener('resize',syncSegments,{passive:true});
  window.addEventListener('studylab:layout-change',()=>{syncSegments();syncEdge();});
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>{syncSegments();syncEdge();},{once:true});
  else{syncSegments();syncEdge();}
  window.addEventListener('load',syncSegments,{once:true});
  // Opening profile uses the selected avatar/trigger as a restrained origin.
  function profileOrigin(dialog,source){
    if(!dialog)return;
    dialog.style.removeProperty('--sl-profile-x');dialog.style.removeProperty('--sl-profile-y');
    if(!motion()||!source?.isConnected||!source.getClientRects().length)return;
    const origin=source.querySelector?.('.room-avatar,.sl-avatar-photo,.sl-pv-avatar,.sl-feed-member-avatar')||source;
    const a=origin.getBoundingClientRect(),b=dialog.getBoundingClientRect();
    if(!a.width||!b.width)return;
    const clamp=v=>Math.max(-28,Math.min(28,v));
    dialog.style.setProperty('--sl-profile-x',clamp(a.left+a.width/2-b.left-b.width/2)+'px');
    dialog.style.setProperty('--sl-profile-y',clamp(a.top+a.height/2-b.top-b.height/2)+'px');
  }
  // Memory bounded to the current page, never written to storage or synced.
  function createScrollMemory(){
    const positions=new Map();
    return {save(key,position){if(key==null)return;positions.delete(key);positions.set(key,Math.max(0,Number(position)||0));if(positions.size>32)positions.delete(positions.keys().next().value);},
      get(key){return positions.get(key)||0;}};
  }
  window.StudyLabFluidUI={motion,setMetric,syncSegments,profileOrigin,createScrollMemory,
    transparencyEnabled,setTransparency,systemReducedTransparency:()=>transparency.matches};
})();
