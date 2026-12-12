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

  // Optional lightweight mode for slow devices. Default styling is untouched.
  // A visitor can enable it with ?performance=lite or disable with
  // ?performance=normal. The choice persists in this browser.
  const PERF_KEY = "studylab-performance-mode";
  const requestedPerf = new URLSearchParams(window.location.search).get("performance");
  try {
    if (requestedPerf === "lite" || requestedPerf === "normal") localStorage.setItem(PERF_KEY, requestedPerf);
  } catch (_) {}
  let lite = false;
  try { lite = localStorage.getItem(PERF_KEY) === "lite"; } catch (_) {}
  // Never alter the approved appearance without an explicit opt-in.
  if (lite) {
    root.dataset.slPerformance = "lite";
    const lightStyle = document.createElement("style");
    lightStyle.id = "sl-lite-performance-rules";
    lightStyle.textContent = 'html[data-sl-performance="lite"] *,html[data-sl-performance="lite"] *::before,html[data-sl-performance="lite"] *::after{animation-duration:.01ms!important;transition-duration:.01ms!important;scroll-behavior:auto!important}html[data-sl-performance="lite"] .sl-home-sidebar,html[data-sl-performance="lite"] .sl-home-section,html[data-sl-performance="lite"] .room-panel,html[data-sl-performance="lite"] .slr-theme-illustrations{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}';
    document.head.appendChild(lightStyle);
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

  // The Live Study Room keeps its own controller; this event bridges its selected mode.
  document.addEventListener("studylab:room-mode-change", function (event) {
    const mode = event.detail && event.detail.mode;
    // Study Room's theme choice is page-local; do not overwrite Home preferences.
    if (validModes.includes(mode)) applyTheme(mode, false);
  });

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
