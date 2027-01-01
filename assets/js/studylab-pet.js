/* =========================================================
   StudyLab Living Pet — shared by Home, Study Room and resource pages.
   ========================================================= */

(function () {
  "use strict";

  const pagePath = window.location.pathname.replace(/\/+$/, "") || "/";
  const isStudyRoom = /\/study-room(?:\.html)?$/.test(pagePath);
  if (document.documentElement.hasAttribute("data-sl-phone-embedded") || window.__StudyLabLivingPetPR30) return;
  window.__StudyLabLivingPetPR30 = true;

  let phoneLayout = document.documentElement.hasAttribute("data-sl-phone");
  const phonePositionKey = "studylab-phone-pet-position";
  const IDLE_MS = 7000;
  const KEY = {
    enabled: "studylab-pet-enabled",
    eye: "studylab-pet-eye",
    bubble: "studylab-pet-bubble",
    x: "studylab-pet-x",
    y: "studylab-pet-y",
    memory: "studylab-pet-memory-v2:"
  };

  const reducedMotion =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const now = () => Date.now();
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const random = (min, max) => min + Math.random() * (max - min);
  const pick = (items) => items[Math.floor(Math.random() * items.length)];

  function read(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value == null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch (_) {}
  }

  function readBool(key, fallback) {
    return read(key, String(fallback)) === "true";
  }

  function readPhonePosition() {
    try {
      const value = JSON.parse(read(phonePositionKey, "null"));
      if (value && [value.x, value.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) return value;
    } catch (_) {}
    return null;
  }

  let preferredPhonePosition = readPhonePosition();

  const emptyBrain = () => ({
    lastThought: "", recentThoughts: [], lastTopic: "", lastKind: "",
    topicVisits: {}, observations: 0, recentActions: []
  });
  let memoryOwner = "guest";
  let petName = "";
  let profileGender = "male";
  let plusActive = false;
  let idleTimer = 0;
  const widePosition = {x: Number(read(KEY.x, 0)), y: Number(read(KEY.y, 0))};
  const state = {
    enabled: readBool(KEY.enabled, true),
    eye: "cyan",
    bubbleEnabled: readBool(KEY.bubble, true),

    x: widePosition.x || Math.round(window.innerWidth * 0.72),
    y: widePosition.y || Math.round(window.innerHeight * 0.53),

    velocityX: 0,
    velocityY: 0,
    targetX: 0,
    targetY: 0,
    moving: false,
    moveMode: "normal",
    nextMoveAt: now() + random(9000, 15000),
    pauseUntil: 0,
    lastFrame: performance.now(),
    angerLastFrame: performance.now(),

    gazeX: 0,
    gazeY: 0,
    gazeTargetX: 0,
    gazeTargetY: 0,
    pointerX: window.innerWidth * 0.72,
    pointerY: window.innerHeight * 0.52,

    sleeping: false,
    sleepStartedAt: 0,
    lastActivity: now(),
    nextBlink: now() + random(5200, 9000),

    angerLevel: 0,
    angerUntil: 0,
    angerTimer: null,
    clickTimes: [],

    fadeTimer: null,
    sadTimer: null,
    thoughtTimer: null,
    expressionTimer: null,
    enableAnimationFrame: 0,
    enableAnimationToken: 0,

    dragging: false,
    pointerId: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    pressX: 0,
    pressY: 0,
    pointerMoved: false,
    glide: null,
    caughtGlide: false,

    lastPointerX: window.innerWidth * 0.72,
    lastPointerY: window.innerHeight * 0.52,
    hoverTimer: null,
    hoverTarget: null,
    lastContextAt: 0,

    brain: emptyBrain(),
    reactionTimer: null
  };

  function loadBrainMemory() {
    try {
      const raw = localStorage.getItem(KEY.memory + memoryOwner);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;
      state.brain.lastThought = typeof saved.lastThought === "string" ? saved.lastThought : "";
      state.brain.recentThoughts = Array.isArray(saved.recentThoughts)
        ? saved.recentThoughts.filter((item) => typeof item === "string").slice(-6)
        : [];
      state.brain.lastTopic = typeof saved.lastTopic === "string" ? saved.lastTopic : "";
      state.brain.lastKind = typeof saved.lastKind === "string" ? saved.lastKind : "";
      state.brain.topicVisits = saved.topicVisits && typeof saved.topicVisits === "object"
        ? saved.topicVisits
        : {};
      state.brain.observations = Number(saved.observations) || 0;
      state.brain.recentActions = Array.isArray(saved.recentActions)
        ? saved.recentActions.filter((item) => item && typeof item === "object").slice(-12)
        : [];
    } catch (_) {}
  }

  function saveBrainMemory() {
    try {
      localStorage.setItem(KEY.memory + memoryOwner, JSON.stringify({
        lastThought: state.brain.lastThought,
        recentThoughts: state.brain.recentThoughts.slice(-6),
        lastTopic: state.brain.lastTopic,
        lastKind: state.brain.lastKind,
        topicVisits: state.brain.topicVisits,
        observations: state.brain.observations,
        recentActions: state.brain.recentActions.slice(-12)
      }));
    } catch (_) {}
  }

  function rememberBrainThought(message, topic = "", kind = "") {
    if (!message) return;
    state.brain.lastThought = message;
    state.brain.recentThoughts = [
      ...state.brain.recentThoughts.filter((item) => item !== message),
      message
    ].slice(-6);
    state.brain.lastTopic = topic;
    state.brain.lastKind = kind;
    state.brain.observations += 1;
    if (topic) {
      state.brain.topicVisits[topic] = (Number(state.brain.topicVisits[topic]) || 0) + 1;
    }
    saveBrainMemory();
  }

  loadBrainMemory();

  function rememberBrainAction(action) {
    if (!action) return;
    const stamp = now();
    state.brain.recentActions = [
      ...state.brain.recentActions.filter(
        (item) => !item || item.action !== action || stamp - Number(item.time) > 20 * 60 * 1000
      ),
      {
        action,
        time: stamp
      }
    ].slice(-12);
    state.brain.observations += 1;
    saveBrainMemory();
  }

  function hasRecentAction(action, withinMs = 10 * 60 * 1000) {
    const stamp = now();
    return state.brain.recentActions.some(
      (item) => item && item.action === action && stamp - Number(item.time) < withinMs
    );
  }

  function profile() {
    return (plusActive ? profileGender !== "female" : state.eye === "cyan")
      ? {
          speed: 64,
          acceleration: 5.2,
          arriveRadius: 13,
          waitMin: 8500,
          waitMax: 15000,
          activeChance: .36,
           gazeScaleX: 1.08,
           gazeScaleY: 0.98,
           gazeSmoothing: 0.17,
           blinkMin: 5600,
           blinkMax: 9200,
           idleExpressions: ["neutral", "curious", "focused", "alert", "sly"],
           tapExpressions: ["curious", "alert", "focused", "sly"],
           arriveExpressions: ["delighted", "happy", "focused", "alert", "sly"],
          thoughts: ["Ready when you are, dude.", "One thing at a time.", "Easy, buddy."]
        }
      : {
          speed: 54,
          acceleration: 4.2,
          arriveRadius: 12,
          waitMin: 10000,
          waitMax: 17500,
          activeChance: .28,
           gazeScaleX: 0.88,
           gazeScaleY: 0.90,
           gazeSmoothing: 0.12,
           blinkMin: 6500,
           blinkMax: 10800,
           idleExpressions: ["neutral", "curious", "happy", "shy"],
           tapExpressions: ["curious", "shy", "happy"],
           arriveExpressions: ["happy", "delighted", "shy", "curious"],
          thoughts: ["Take your time, buddy.", "Let's see.", "One step at a time."]
        };
  }

  if (!document.querySelector('link[href*="assets/css/studylab-pet.css"]')) {
  const styleLink = document.createElement("link");
  styleLink.rel = "stylesheet";
  styleLink.href = document.currentScript
    ? new URL("../css/studylab-pet.css?v=phone-render-v4-account-focus-v1", document.currentScript.src).href
    : new URL("assets/css/studylab-pet.css?v=phone-render-v4-account-focus-v1", document.baseURI).href;
  document.head.appendChild(styleLink);
  }

  document.body.insertAdjacentHTML(
    "beforeend",
    '<div id="studylabPetStage">' +
      '<div class="sl-pet-character" role="button" tabindex="0" aria-label="StudyLab Pet" ' +
        'data-state="neutral" data-eye="cyan" data-danger="false" data-blink="false" data-moving="false" data-enable="false">' +
        '<div class="sl-pet-visual">' +
          '<div class="sl-pet-face" aria-hidden="true">' +
            '<div class="sl-pet-eye left"><i></i></div>' +
            '<div class="sl-pet-eye right"><i></i></div>' +
            '<div class="sl-pet-mouth"></div>' +
          '</div>' +
          '<svg class="sl-pet-crack" viewBox="0 0 32 26" aria-hidden="true">' +
            '<path d="M26 2L20 8L22 11L16 14L18 18L11 24"></path>' +
            '<path d="M20 8L26 9"></path>' +
          '</svg>' +
        '</div>' +
        '<div class="sl-pet-zzz" aria-hidden="true"><span>Z</span><span>z</span><span>z</span></div>' +
      '</div>' +
      '<div class="sl-pet-thought" data-pet-thought aria-hidden="true">' +
        '<span class="sl-pet-thought-dot d1"></span>' +
        '<span class="sl-pet-thought-dot d2"></span>' +
        '<div class="sl-pet-thought-cloud"><b data-pet-thought-text>...</b></div>' +
      '</div>' +
    '</div>' +
    '<button id="studylabPetLauncher" type="button" aria-expanded="false" aria-controls="studylabPetPanel" title="StudyLab Pet controls">' +
      '<span class="sl-pet-launcher-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6M2 11v4M22 11v4"/></svg></span><span>Pet</span>' +
    '</button>' +
    '<aside class="sl-pet-panel" id="studylabPetPanel" hidden aria-label="StudyLab Pet controls">' +
      '<div class="sl-pet-panel-head">' +
        '<div><strong>StudyLab Pet</strong><small>Your little study companion</small></div>' +
        '<button class="sl-pet-panel-close" type="button" data-pet-close aria-label="Close pet controls">×</button>' +
      '</div>' +
      '<div class="sl-pet-setting"><span>Pet</span><div class="sl-pet-setting-buttons" role="group" aria-label="Pet visibility">' +
        '<button type="button" data-pet-enable>Enable</button><button type="button" data-pet-disable>Disable</button>' +
      '</div></div>' +
      '<div class="sl-pet-setting"><span>Eye colour</span><div class="sl-pet-setting-buttons" role="group" aria-label="Eye colour">' +
        '<button type="button" data-pet-eye="cyan">Cyan</button><button type="button" data-pet-eye="pink">Pink</button>' +
      '</div></div>' +
      '<div class="sl-pet-setting"><span>Message box</span><div class="sl-pet-setting-buttons" role="group" aria-label="Pet messages">' +
        '<button type="button" data-pet-bubble-enable>Enable</button><button type="button" data-pet-bubble-disable>Disable</button>' +
      '</div></div>' +
    '</aside>'
  );

  const stage = document.getElementById("studylabPetStage");
  const character = stage.querySelector(".sl-pet-character");
  const visual = stage.querySelector(".sl-pet-visual");
  const eyes = [...stage.querySelectorAll(".sl-pet-eye > i")];
  const thought = stage.querySelector("[data-pet-thought]");
  const thoughtText = stage.querySelector("[data-pet-thought-text]");
  const launcher = document.getElementById("studylabPetLauncher");
  const panel = document.getElementById("studylabPetPanel");
  const sizeRow = document.createElement("label");
  sizeRow.className = "sl-pet-setting";
  sizeRow.innerHTML = '<span>Robot size</span><input type="range" min="60" max="140" step="5" value="100"><output>100%</output>';
  panel.append(sizeRow);
  const slider = sizeRow.querySelector("input");
  try { slider.value = localStorage.getItem("studylab-pet-size") || "100"; } catch (_) {}
  function applySize() {
    character.style.setProperty("--pet-size", String(Number(slider.value) / 100));
    sizeRow.querySelector("output").textContent = slider.value + "%";
  }
  slider.addEventListener("input", applySize);
  slider.addEventListener("change", () => {
    try { localStorage.setItem("studylab-pet-size", slider.value); } catch (_) {}
  });
  applySize();
  const resetMemory = document.createElement("button");
  resetMemory.type = "button";
  resetMemory.className = "sl-pet-reset-memory";
  resetMemory.textContent = "Reset pet memory";
  const memoryRow = document.createElement("footer");
  memoryRow.className = "sl-pet-panel-footer";
  memoryRow.append(resetMemory);
  panel.append(memoryRow);
  resetMemory.addEventListener("click", () => {
    if (!window.confirm("Reset this pet’s memories in this browser?")) return;
    state.brain = emptyBrain();
    saveBrainMemory();
    try { localStorage.removeItem("studylab-pet-visit-v2:" + memoryOwner); } catch (_) {}
    setExpression("curious", 850);
    showThought("A fresh start, buddy.", 1400, false, false);
  });
  // The same Studio handles pet customization on both Home and Study Room.
  // Some resource pages only include the living-pet bundle. Load the same
  // account-backed Plus renderer there instead of inventing a second pet state.
  const petScriptUrl = document.currentScript?.src || new URL('assets/js/studylab-pet.js',document.baseURI).href;
  const petAsset = path => new URL(path,petScriptUrl).href;
  function loadPetDependency(url) {
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=url;script.onload=resolve;script.onerror=reject;
      document.head.append(script);
    });
  }
  async function getPetPlus() {
    if (window.StudyLabPlus) return window.StudyLabPlus;
    if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
    if (!window.StudyLabAccount?.client) {
      if (!window.supabase?.createClient) await loadPetDependency('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.99.2/dist/umd/supabase.js');
      if (!window.StudyLabAccount?.client) await loadPetDependency(petAsset('studylab-account.js?v=pet-shared-v1'));
    }
    if (!document.querySelector('link[href*="studylab-plus.css"]')) {
      const style=document.createElement('link');style.rel='stylesheet';style.href=petAsset('../css/studylab-plus.css?v=pet-shared-v1');
      await new Promise((resolve,reject)=>{style.onload=resolve;style.onerror=reject;document.head.append(style);});
    }
    if (!window.StudyLabPlus) await loadPetDependency(petAsset('studylab-plus.js?v=pet-shared-v1'));
    return window.StudyLabPlus;
  }
  character.dataset.plusAppearancePending="true";
  async function initPlusPet(){
    let plus;
    try { plus=await getPetPlus(); }
    catch (_) { delete character.dataset.plusAppearancePending;return; }
    if(!plus){delete character.dataset.plusAppearancePending;return;}
    const row=document.createElement("div");row.className="sl-pet-setting sl-plus-pet-setting";
    const label=document.createElement("span");label.textContent="Pet Studio";
    const button=document.createElement("button");button.type="button";button.className="sl-plus-profile-entry";button.textContent="Customize ✦";
    button.addEventListener("click",()=>void plus.openStudio("pet"));
    row.append(label,button);memoryRow.before(row);
    character.dataset.plusAppearancePending="true";
    let generation=0;
    async function refreshPlusPet() {
      const g = ++generation;
      try {
        const state = await plus.ownAppearance();
        if (g !== generation) return;
        plusActive = state.active === true;
        plus.paintPet(character,state);
        syncPetStyle();
        row.hidden = !state.active && !/^(?:deploy-preview-[0-9]+--studylablk\.netlify\.app|localhost|127\.0\.0\.1)$/.test(location.hostname) && !(await plus.status()).enabled;
      } catch (_) {
        // Keep the standard pet available if Studio is offline.
      } finally {
        if (g === generation) delete character.dataset.plusAppearancePending;
      }
    }
    document.addEventListener("studylab:plus-changed",refreshPlusPet);
    window.StudyLabAccount?.client?.auth?.onAuthStateChange?.((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(refreshPlusPet, 0);
    });
    window.addEventListener("pageshow",event=>{if(event.persisted)void refreshPlusPet();});
    void refreshPlusPet();
  }
  void initPlusPet();

  const closeButton = panel.querySelector("[data-pet-close]");
  const enableButton = panel.querySelector("[data-pet-enable]");
  const disableButton = panel.querySelector("[data-pet-disable]");
  const eyeButtons = [...panel.querySelectorAll("[data-pet-eye]")];
  const bubbleEnableButton = panel.querySelector("[data-pet-bubble-enable]");
  const bubbleDisableButton = panel.querySelector("[data-pet-bubble-disable]");

  function syncLoadingVisibility() {
    const loader = document.getElementById("studylabLoader");
    const loading = Boolean(loader && !loader.classList.contains("is-exiting"));

    // Keep the companion visible; only its controls wait for the loader.
    stage.classList.remove("is-site-loading-hidden");
    launcher.classList.toggle("is-site-loading-hidden", loading);

    if (loading) {
      panel.hidden = true;
      launcher.setAttribute("aria-expanded", "false");
      launcher.classList.remove("is-open");
    }
  }

  syncLoadingVisibility();
  window.StudyLabPetLayer?.mount(stage);

  let loadingPollTimer = null;
  if (document.getElementById("studylabLoader")) {
    loadingPollTimer = window.setInterval(() => {
      syncLoadingVisibility();

      if (!document.getElementById("studylabLoader")) {
        window.clearInterval(loadingPollTimer);
        loadingPollTimer = null;
      }
    }, 100);
  }

  const expressions = [
    "neutral", "curious", "happy", "focused", "alert", "thinking",
    "worried", "confused", "bored", "sleeping", "relieved",
    "angry", "scared", "annoyed", "delighted", "surprised", "shy", "sly", "cute", "hit", "dizzy"
  ];

  let petWidth = character.offsetWidth;
  let petHeight = character.offsetHeight;

  function visibleViewport() {
    const viewport = window.visualViewport;
    return {
      left: viewport?.offsetLeft || 0,
      top: viewport?.offsetTop || 0,
      width: viewport?.width || window.innerWidth,
      height: viewport?.height || window.innerHeight
    };
  }

  function safeX() {
    const width = petWidth || (window.innerWidth <= 720 ? 82 : 90);
    return width * Number(slider.value) / 200;
  }

  function safeY({top, height} = visibleViewport()) {
    const verticalRadius = petHeight * Number(slider.value) / 200;
    const radius = Math.min(Math.max(safeX(), verticalRadius), height / 2);
    let bottom = top + height;
    if (phoneLayout) {
      let headerBottom = top;
      const headers = ".sl-phone-header, .study-room-page .sl-phone-segments, .sl-feed-panel[data-phone-feed] .sl-feed-head, .study-chat-panel:not([hidden]) .study-chat-head";
      for (const header of document.querySelectorAll(headers)) {
        if (getComputedStyle(header).visibility === "hidden") continue;
        const rect = header.getBoundingClientRect();
        if (rect.height) headerBottom = Math.max(headerBottom, rect.bottom);
      }
      const footers = ".sl-phone-nav, .sl-phone-mini:not([hidden]), .study-chat-panel:not([hidden]) .study-chat-compose, #studylabPetPanel:not([hidden])";
      for (const footer of document.querySelectorAll(footers)) {
        if (getComputedStyle(footer).visibility === "hidden") continue;
        const rect = footer.getBoundingClientRect();
        if (rect.height && rect.top > top + 2 * radius) bottom = Math.min(bottom, rect.top);
      }
      const max = Math.max(top + radius, bottom - radius - 6);
      return {min: Math.min(headerBottom + radius, max), max};
    }
    const min = top + Math.max(74, radius);
    const max = bottom - Math.max(82, radius);
    return min <= max ? {min, max} : {min: top + radius, max: bottom - radius};
  }

  function visualDirection(dx, dy) {
    if (Math.abs(dy) > Math.abs(dx) * 0.7) {
      return dy < 0 ? "up" : "down";
    }
    return dx < 0 ? "left" : "right";
  }

  function restorePhonePosition() {
    if (state.pointerId !== null) return;
    // Route changes and temporary viewport bounds never replace the saved anchor.
    const x = (preferredPhonePosition?.x ?? .84) * innerWidth;
    const y = (preferredPhonePosition?.y ?? .19) * innerHeight;
    setPosition(x, y);
    if (goalCelebrationUntil) {
      goalBounceOriginX = state.x;
      goalBounceOriginY = state.y;
    }
  }

  function movementBounds() {
    const viewport = visibleViewport();
    const half = Math.min(safeX(), viewport.width / 2);
    const bounds = safeY(viewport);
    return {minX:viewport.left+half,maxX:viewport.left+viewport.width-half,minY:bounds.min,maxY:bounds.max};
  }
  function setPosition(x, y, rememberWidePosition = true, bounds = movementBounds()) {
    state.x = clamp(x, bounds.minX, bounds.maxX);
    state.y = clamp(y, bounds.minY, bounds.maxY);

    if (!phoneLayout && rememberWidePosition && state.pointerId === null) {
      widePosition.x = state.x;
      widePosition.y = state.y;
    }

    if (phoneLayout) {
      // Keep mobile geometry in the same coordinate space as the message box.
      // Avoid a separately composited translate3d layer on touch browsers.
      character.style.left = state.x + "px";
      character.style.top = state.y + "px";
      character.style.transform = "translate(-50%, -50%) scale(var(--pet-size, 1))";
    } else {
      character.style.transform =
        "translate3d(" + state.x + "px, " + state.y + "px, 0) translate(-50%, -50%) scale(var(--pet-size, 1))";
    }

    if (thought.classList.contains("is-visible")) {
      positionThought();
    }
  }

  let lastBodyX = state.x, lastBodyY = state.y;
  // Unrotated Droplet art faces down-right and Cloud art faces slightly up-right.
  const frontAngles = { orbit: 30, cloud: -15 };
  let heading = 0;
  function updateBodyMotion() {
    if (reducedMotion) return;
    const dx = state.x - lastBodyX, dy = state.y - lastBodyY;
    lastBodyX = state.x;
    lastBodyY = state.y;
    const model = character.dataset.plusModel;
    const front = frontAngles[model];
    if (front === undefined) return;
    const moving = Math.hypot(dx, dy) >= .07;
    const target = moving ? Math.atan2(dy, dx) * 180 / Math.PI - front : 0;
    const turn = ((target - heading + 180) % 360 + 360) % 360 - 180;
    heading = (heading + turn * .19) % 360;
    character.style.setProperty("--pet-heading", heading.toFixed(2) + "deg");
  }

  function positionThought() {
    const viewport = visibleViewport();
    const width = window.innerWidth <= 720 ? 98 : 108;
    thought.style.left = clamp(
      state.x - width * 0.52 + 7,
      viewport.left + 8,
      viewport.left + Math.max(8, viewport.width - width - 8)
    ) + "px";
    thought.style.top = clamp(
      state.y - 40,
      viewport.top + Math.min(54, viewport.height),
      viewport.top + viewport.height
    ) + "px";
  }

  function savePosition() {
    if (phoneLayout) return;
    save(KEY.x, Math.round(widePosition.x || state.x));
    save(KEY.y, Math.round(widePosition.y || state.y));
  }

  window.addEventListener("pagehide", savePosition);
  window.addEventListener("beforeunload", savePosition);

  function setExpression(name, duration = 900, force = false) {
    if (!state.enabled && !force) return;

    const next = expressions.includes(name) ? name : "neutral";
    character.dataset.state = state.sleeping ? "sleeping" : next;

    clearTimeout(state.expressionTimer);

    if (duration > 0) {
      state.expressionTimer = setTimeout(() => {
        if (!state.enabled || state.sleeping || state.dragging || state.angerUntil > now()) return;
        character.dataset.state = "neutral";
      }, duration);
    }
  }

  function showThought(message, duration = 1400, force = false, remember = true) {
    if (!state.enabled || document.hidden || (!state.bubbleEnabled && !force) || !message) return;

    thoughtText.textContent = message;
    if (remember) rememberBrainThought(message, state.brain.lastTopic, state.brain.lastKind);
    positionThought();
    thought.classList.add("is-visible");

    clearTimeout(state.thoughtTimer);
    state.thoughtTimer = setTimeout(() => thought.classList.remove("is-visible"), duration);
  }

  function hideThought() {
    clearTimeout(state.thoughtTimer);
    thought.classList.remove("is-visible");
  }

  function setGazeTarget(x, y, immediate = false) {
    if (state.angerUntil > now()) return;

    const dx = x - state.x;
    const dy = y - state.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const scale = clamp(distance / 170, 0.45, 1);

    const gx = clamp(dx / 130, -1, 1) * 6.5 * scale;
    const gy = clamp(dy / 110, -1, 1) * 5.8 * scale;

    const p = profile();
    state.gazeTargetX = clamp(gx * (p.gazeScaleX || 1), -7.2, 7.2);
    state.gazeTargetY = clamp(gy * (p.gazeScaleY || 1), -6.2, 6.2);

    if (immediate) {
      state.gazeX = state.gazeTargetX;
      state.gazeY = state.gazeTargetY;
    }
  }

  function updateGaze() {
    if (
      state.enabled &&
      !state.dragging && !state.glide &&
      !state.sleeping &&
      state.angerUntil <= now() &&
      !state.enableAnimationFrame
    ) {
      const activeProfileField = ({
        name: document.getElementById("profileName"),
        school: document.getElementById("profileSchool"),
        phone: document.getElementById("profilePhone"),
        year: document.getElementById("profileExamYear"),
        stream: document.getElementById("profileStream")
      })[character.dataset.profileField];
      if (activeProfileField && activeProfileField.getClientRects().length) {
        const rect = activeProfileField.getBoundingClientRect();
        setGazeTarget(
          rect.left + Math.min(Math.max(rect.width * 0.15, 12), 80),
          rect.top + rect.height / 2
        );
      } else {
        setGazeTarget(state.pointerX, state.pointerY);
      }
    }

    const p = profile();
    const smoothing = p.gazeSmoothing || 0.14;
    state.gazeX += (state.gazeTargetX - state.gazeX) * smoothing;
    state.gazeY += (state.gazeTargetY - state.gazeY) * smoothing;

    eyes.forEach((eye) => {
      eye.style.setProperty("--gaze-x", state.gazeX.toFixed(2) + "px");
      eye.style.setProperty("--gaze-y", state.gazeY.toFixed(2) + "px");
    });
  }

  function chooseTarget() {
    const half = safeX();
    const bounds = safeY();
    const marginX = half + 24;
    const marginY = bounds.min + 12;

    state.targetX = random(
      marginX,
      Math.max(marginX + 25, window.innerWidth - marginX)
    );
    state.targetY = random(
      marginY,
      Math.max(marginY + 25, bounds.max - 10)
    );
  }

  function startNormalMove() {
    if (phoneLayout || state.pointerId !== null || state.glide) return;
    if (
      !state.enabled ||
      state.sleeping ||
      state.dragging ||
      state.enableAnimationFrame ||
      state.angerUntil > now() ||
      reducedMotion
    ) {
      return;
    }

    state.moveMode =
      Math.random() < (state.eye === "cyan" ? 0.24 : 0.17)
        ? "burst"
        : "normal";

    if (state.moveMode === "burst") {
      const half = safeX();
      const bounds = safeY();
      const marginX = half + 24;
      const marginY = bounds.min + 12;
      let bestX = state.x;
      let bestY = state.y;
      let bestDistance = 0;

      for (let i = 0; i < 14; i++) {
        const candidateX = random(
          marginX,
          Math.max(marginX + 25, window.innerWidth - marginX)
        );
        const candidateY = random(
          marginY,
          Math.max(marginY + 25, bounds.max - 10)
        );
        const candidateDistance = Math.hypot(
          candidateX - state.x,
          candidateY - state.y
        );

        if (candidateDistance > bestDistance) {
          bestDistance = candidateDistance;
          bestX = candidateX;
          bestY = candidateY;
        }
      }

      state.targetX = bestX;
      state.targetY = bestY;
    } else {
      chooseTarget();
    }

    state.moving = true;
    state.pauseUntil = 0;

    if (state.moveMode === "burst") {
      const dx = state.targetX - state.x;
      const dy = state.targetY - state.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const launchSpeed = profile().speed * 1.55;
      state.velocityX = (dx / distance) * launchSpeed;
      state.velocityY = (dy / distance) * launchSpeed;
    }

    character.dataset.moving = "true";
    setExpression(pick(profile().arriveExpressions), 650);
  }

  function stopNormalMove() {
    state.moving = false;
    state.velocityX = 0;
    state.velocityY = 0;
    character.dataset.moving = "false";
    character.dataset.direction = "idle";
  }

  function updateNormalMove(timestamp) {
    if (state.pointerId !== null || state.glide) {state.lastFrame=timestamp;return;}
    const p = profile();

    if (
      !state.enabled ||
      state.sleeping ||
      state.dragging ||
      state.enableAnimationFrame ||
      state.angerUntil > now() ||
      reducedMotion
    ) {
      state.lastFrame = timestamp;
      return;
    }

    const dt = clamp((timestamp - state.lastFrame) / 1000, 0.001, 0.04);
    state.lastFrame = timestamp;

    if (!state.moving) {
      if (now() >= state.nextMoveAt) {
        if (Math.random() < p.activeChance) {
          startNormalMove();
        } else {
          state.nextMoveAt = now() + random(p.waitMin, p.waitMax);
        }
      }
      return;
    }

    const dx = state.targetX - state.x;
    const dy = state.targetY - state.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const burst = state.moveMode === "burst";

    if (distance <= p.arriveRadius && Math.hypot(state.velocityX, state.velocityY) < 16) {
      stopNormalMove();
      state.pauseUntil = now() + random(450, 900);
      state.nextMoveAt = state.pauseUntil + random(p.waitMin, p.waitMax);
      setExpression(pick(p.arriveExpressions), 850);
      return;
    }

    const dirX = dx / distance;
    const dirY = dy / distance;

    let targetSpeed = burst ? p.speed * 2.35 : p.speed;
    const acceleration = burst ? p.acceleration * 1.90 : p.acceleration;

    if (distance < (burst ? 280 : 180)) {
      targetSpeed *= clamp(
        distance / (burst ? 280 : 180),
        burst ? 0.10 : 0.18,
        1
      );
    }
    if (distance < (burst ? 110 : 70)) {
      targetSpeed *= clamp(
        distance / (burst ? 110 : 70),
        burst ? 0.08 : 0.16,
        1
      );
    }

    const desiredX = dirX * targetSpeed;
    const desiredY = dirY * targetSpeed;

    const response = 1 - Math.exp(-acceleration * dt);
    state.velocityX += (desiredX - state.velocityX) * response;
    state.velocityY += (desiredY - state.velocityY) * response;

    const speed = Math.hypot(state.velocityX, state.velocityY);
    const maxAllowedSpeed = burst ? p.speed * 2.35 : p.speed;
    if (speed > maxAllowedSpeed) {
      const scale = maxAllowedSpeed / speed;
      state.velocityX *= scale;
      state.velocityY *= scale;
    }

    setPosition(
      state.x + state.velocityX * dt,
      state.y + state.velocityY * dt
    );

    character.dataset.moving = speed > 4 ? "true" : "false";
    character.dataset.direction =
      speed > 4
        ? (Math.abs(state.velocityY) > Math.abs(state.velocityX) * 0.7
          ? (state.velocityY < 0 ? "up" : "down")
          : (state.velocityX < 0 ? "left" : "right"))
        : "idle";
  }

  function cancelEnableAnimation() {
    if (state.enableAnimationFrame) {
      cancelAnimationFrame(state.enableAnimationFrame);
      state.enableAnimationFrame = 0;
    }
    state.enableAnimationToken += 1;
    character.dataset.enable = "false";
  }

  function runEnableCircles(done) {
    if (phoneLayout || reducedMotion) {
      if (phoneLayout) restorePhonePosition();
      done?.();
      return;
    }

    cancelEnableAnimation();

    const startX = state.x;
    const startY = state.y;
    const horizontalRoom = Math.min(
      startX - safeX(),
      window.innerWidth - safeX() - startX
    );
    const verticalRoom = Math.min(
      startY - safeY().min,
      safeY().max - startY
    );
    const room = Math.max(12, Math.min(horizontalRoom, verticalRoom));
    const radius = Math.min(52, room);
    const started = performance.now();
    const duration = 900;
    const token = ++state.enableAnimationToken;

    character.dataset.enable = "true";
    character.dataset.state = "happy";
    state.gazeTargetX = 0;
    state.gazeTargetY = 0;

    const frame = (timestamp) => {
      if (
        token !== state.enableAnimationToken ||
        !state.enabled ||
        state.dragging
      ) {
        return;
      }

      const progress = clamp((timestamp - started) / duration, 0, 1);
      // Ease the angular motion to zero at the end so the final frame settles
      // into the exact starting point instead of making a visible snap.
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const angle = easedProgress * Math.PI * 4;
      setPosition(
        startX + Math.cos(angle) * radius,
        startY + Math.sin(angle) * radius
      );

      if (progress < 1) {
        state.enableAnimationFrame = requestAnimationFrame(frame);
        return;
      }

      state.enableAnimationFrame = 0;
      character.dataset.enable = "false";
      setPosition(startX, startY);
      setExpression("delighted", 1000, true);

      done?.();
    };

    state.enableAnimationFrame = requestAnimationFrame(frame);
  }

  function enablePet() {
    const wasSad = character.dataset.state === "sad";
    if (state.enabled && !wasSad) {
      updateControls();
      return;
    }

    clearTimeout(state.fadeTimer);
    clearTimeout(state.sadTimer);
    clearTimeout(state.angerTimer);
    clearTimeout(state.expressionTimer);

    state.enabled = true;
    scheduleLife();
    state.sleeping = false;
    state.angerLevel = 0;
    state.angerUntil = 0;
    markActivity();
    state.nextBlink = now() + random(2500, 5000);
    state.nextMoveAt = now() + random(5000, 9000);

    save(KEY.enabled, true);

    stage.classList.remove("is-disabled");
    character.classList.remove("is-fading-out");
    character.style.pointerEvents = "auto";
    character.dataset.danger = "false";
    character.dataset.state = "happy";
    character.dataset.eye = state.eye;
    setExpression("delighted", 1400, true);

    hideThought();
    updateControls();

    runEnableCircles(() => {
      character.dataset.state = "happy";
      setExpression("delighted", 1100, true);
      state.moving = false;
      state.velocityX = 0;
      state.velocityY = 0;
      state.nextMoveAt = now() + random(profile().waitMin, profile().waitMax);
    });
  }

  function stopAngerEvade() {
    state.angerVelocityX = 0;
    state.angerVelocityY = 0;
    state.nextEvadeAt = 0;
    state.angerFleeAngle = null;
    character.dataset.moving = "false";
    character.dataset.direction = "idle";
  }

  // Cursor avoidance is a continuous steering system. The Pet does not
  // depend on a single waypoint, so moving the cursor cannot break the flee.
  function chooseAngerEvadeTarget() {
    const half = safeX();
    const bounds = safeY();
    const dx = state.x - state.pointerX;
    const dy = state.y - state.pointerY;
    const distance = Math.max(1, Math.hypot(dx, dy));

    let angle = distance > 10 ? Math.atan2(dy, dx) : (state.angerFleeAngle ?? Math.random() * Math.PI * 2);
    const sideBias = (Math.random() - 0.5) * 0.24;
    angle += sideBias;
    state.angerFleeAngle = angle;

    const preferred = random(320, 470);
    state.evadeTargetX = clamp(
      state.x + Math.cos(angle) * preferred,
      half + 18,
      window.innerWidth - half - 18
    );
    state.evadeTargetY = clamp(
      state.y + Math.sin(angle) * preferred,
      bounds.min + 16,
      bounds.max - 16
    );
    state.nextEvadeAt = now() + random(950, 1350);
    character.dataset.moving = "true";
  }

  function updateAngerEvade(timestamp) {
    if (!state.enabled || state.dragging || state.sleeping || state.angerUntil <= now()) {
      stopAngerEvade();
      return;
    }

    if (reducedMotion) {
      state.angerVelocityX = 0;
      state.angerVelocityY = 0;
      return;
    }

    const dt = clamp((timestamp - state.angerLastFrame) / 1000, 0.008, 0.04);
    state.angerLastFrame = timestamp;

    const dx = state.x - state.pointerX;
    const dy = state.y - state.pointerY;
    const cursorDistance = Math.hypot(dx, dy);

    if (
      !Number.isFinite(state.evadeTargetX) ||
      !Number.isFinite(state.evadeTargetY) ||
      now() >= state.nextEvadeAt
    ) {
      chooseAngerEvadeTarget();
    }

    const angleFromCursor =
      cursorDistance > 9
        ? Math.atan2(dy, dx)
        : (state.angerFleeAngle ?? Math.random() * Math.PI * 2);

    let desiredX = Math.cos(angleFromCursor);
    let desiredY = Math.sin(angleFromCursor);

    // Make the nearest screen edge push the Pet back toward open space.
    const half = safeX();
    const bounds = safeY();
    const leftEdge = half + 34;
    const rightEdge = window.innerWidth - half - 34;
    const topEdge = bounds.min + 26;
    const bottomEdge = bounds.max - 26;

    if (state.x < leftEdge) desiredX += clamp((leftEdge - state.x) / 42, 0, 1.35);
    if (state.x > rightEdge) desiredX -= clamp((state.x - rightEdge) / 42, 0, 1.35);
    if (state.y < topEdge) desiredY += clamp((topEdge - state.y) / 42, 0, 1.35);
    if (state.y > bottomEdge) desiredY -= clamp((state.y - bottomEdge) / 42, 0, 1.35);

    // A little side steering prevents a cursor sitting directly behind the Pet
    // from producing a boring straight-line escape.
    const side = Math.sin((now() - (state.angerUntil - 5100)) * 0.0042);
    desiredX += -desiredY * side * 0.10;
    desiredY += desiredX * side * 0.10;

    const length = Math.max(0.001, Math.hypot(desiredX, desiredY));
    desiredX /= length;
    desiredY /= length;
    state.angerFleeAngle = Math.atan2(desiredY, desiredX);

    const maxSpeed = state.eye === "cyan" ? 290 : 270;
    const acceleration = state.eye === "cyan" ? 23.5 : 21.5;
    const desiredSpeed =
      cursorDistance < 165 ? maxSpeed :
      cursorDistance < 300 ? maxSpeed * 0.92 :
      cursorDistance < 520 ? maxSpeed * 0.76 :
      maxSpeed * 0.55;

    const response = 1 - Math.exp(-acceleration * dt);
    state.angerVelocityX +=
      (desiredX * desiredSpeed - state.angerVelocityX) * response;
    state.angerVelocityY +=
      (desiredY * desiredSpeed - state.angerVelocityY) * response;

    const speed = Math.hypot(state.angerVelocityX, state.angerVelocityY);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      state.angerVelocityX *= scale;
      state.angerVelocityY *= scale;
    }

    setPosition(
      state.x + state.angerVelocityX * dt,
      state.y + state.angerVelocityY * dt
    );

    character.dataset.moving = speed > 4 ? "true" : "false";
    character.dataset.direction = speed > 4
      ? visualDirection(state.angerVelocityX, state.angerVelocityY)
      : "idle";
  }

  function disablePet() {
    finishGlide(false);
    if (!state.enabled) {
      updateControls();
      return;
    }

    state.enabled = false;
    clearTimeout(idleTimer);
    idleTimer = 0;
    state.sleeping = false;
    state.dragging = false;
    state.angerLevel = 0;
    state.angerUntil = 0;
    stopAngerEvade();
    clearTimeout(state.angerTimer);
    clearTimeout(state.expressionTimer);
    cancelEnableAnimation();
    stopNormalMove();
    hideThought();

    save(KEY.enabled, false);
    savePosition();

    character.dataset.danger = "false";
    character.dataset.moving = "false";
    character.dataset.direction = "idle";
    character.dataset.state = "sad";
    character.classList.remove("is-fading-out");
    character.style.pointerEvents = "none";

    // Give the sad face a real, readable moment before the fade begins.
    state.sadTimer = setTimeout(() => {
      if (state.enabled) return;

      character.classList.add("is-fading-out");
      state.fadeTimer = setTimeout(() => {
        if (!state.enabled) stage.classList.add("is-disabled");
      }, 1300);
    }, 720);

    updateControls();
  }

  function enterAnger(level = 3) {
    if (!state.enabled) return;
    finishGlide(false);

    state.sleeping = false;
    state.angerLevel = clamp(level, 3, 5);
    state.angerUntil = now() + random(3900, 5100);
    state.angerVelocityX = 0;
    state.angerVelocityY = 0;
    state.angerLastFrame = performance.now();
    state.angerFleeAngle = null;
    state.evadeTargetX = state.x;
    state.evadeTargetY = state.y;
    state.nextEvadeAt = 0;

    stopNormalMove();

    character.dataset.danger = "true";
    character.dataset.state = "angry";

    state.gazeTargetX = 0;
    state.gazeTargetY = 0;
    state.gazeX = 0;
    state.gazeY = 0;
    if (!phoneLayout) chooseAngerEvadeTarget();
    showThought(petName ? "Stop, " + petName + "!" : "Stop poking me.", 1500, false, false);

    clearTimeout(state.angerTimer);
    state.angerTimer = setTimeout(() => {
      state.angerLevel = 0;
      state.angerUntil = 0;
      character.dataset.danger = "false";
      stopAngerEvade();
      state.nextMoveAt = now() + random(7000, 11000);
      setExpression(pick(profile().idleExpressions), 950);
      setGazeTarget(state.pointerX, state.pointerY);
    }, 5100);
  }

  function registerTap(onHead = false) {
    if (!state.enabled || state.angerUntil > now()) return;

    const time = now();
    markActivity();
    state.clickTimes = state.clickTimes.filter(
      (stamp) => time - stamp < 1500
    );
    state.clickTimes.push(time);

    if (state.clickTimes.length >= 3) {
      state.clickTimes = [];
      enterAnger(5);
      return;
    }

    // Taps become observations for the local Pet brain, not just counters.
    state.brain.observations += 1;
    saveBrainMemory();

    if (onHead) {
      setExpression("hit", 700);
      setGazeTarget(state.x, state.y - 85, true);
      character.classList.add("is-head-tapped");
      clearTimeout(state.headTapTimer);
      state.headTapTimer = setTimeout(() => character.classList.remove("is-head-tapped"), 410);
      showThought(petName ? "Hey, stop, " + petName + "!" : "Hey, easy up there!", 1350, false, false);
    } else {
      setExpression(pick(profile().tapExpressions), 900);
      showThought(avoidRepeatedThought(profile().thoughts), 1150);
    }
  }

  function sleep() {
    if (!state.enabled || state.sleeping) return;
    finishGlide(false);
    state.sleeping = true;
    state.sleepStartedAt = now();
    stopNormalMove();
    if (goalCelebrationUntil) {
      goalCelebrationUntil = 0;
      character.classList.remove("is-goal-celebrating");
      setPosition(goalBounceOriginX, goalBounceOriginY);
    }
    character.dataset.state = "sleeping";
    character.style.removeProperty("--pet-heading");
    heading = 0;
    hideThought();
  }

  function checkIdle() {
    idleTimer = 0;
    if (!state.enabled || state.sleeping) return;
    const remaining = IDLE_MS - (now() - state.lastActivity);
    if (remaining > 0) idleTimer = setTimeout(checkIdle, remaining);
    else if (state.angerUntil > now() || state.dragging || state.glide || state.pointerId !== null || state.enableAnimationFrame) {
      idleTimer = setTimeout(checkIdle, 100);
    } else sleep();
  }

  function markActivity() {
    if (!state.enabled || document.hidden) return;
    state.lastActivity = now();
    if (state.sleeping) wake();
    if (!idleTimer) idleTimer = setTimeout(checkIdle, IDLE_MS);
  }

  function wake(message) {
    if (!state.sleeping) return;
    state.sleeping = false;
    state.nextBlink = now() + random(2400, 4800);
    setExpression("delighted", 850, true);
    const greeting = pendingWelcomeBack ? "You’re back! Ready to keep going?" : message;
    pendingWelcomeBack = false;
    if (greeting !== false) showThought(greeting || avoidRepeatedThought(["Whoa, I’m awake!", "Hey, you’re here!", "Oh! Ready when you are."]), 1250);
    triggerReactionAnimation(600);
    state.nextMoveAt = now() + random(5000, 9000);
    scheduleLife();
    if (pendingGoal) beginGoalCelebration();
  }

  let goalCelebrationUntil = 0;
  let goalCelebrationStarted = 0;
  let goalBounceOriginX = 0;
  let goalBounceOriginY = 0;
  let pendingGoal = false;

  function beginGoalCelebration() {
    // User-disabled pets stay disabled, but a sleeping enabled pet wakes up.
    if (!state.enabled || state.dragging) return;
    if (state.sleeping || document.hidden || state.glide) { pendingGoal = true; return; }
    pendingGoal = false;
    setExpression('delighted', 1300, true);
    showThought("Daaamn, you hit your study target! Nice work.", 2200);
    if (reducedMotion) return;
    stopNormalMove();
    goalCelebrationStarted = now();
    goalCelebrationUntil = goalCelebrationStarted + 3400;
    goalBounceOriginX = state.x;
    goalBounceOriginY = state.y;
    state.nextMoveAt = goalCelebrationUntil + 3000;
    character.classList.add('is-goal-celebrating');
  }

  window.addEventListener('studylab:study-room-goal-celebration', beginGoalCelebration);

  function blink() {
    if (!state.enabled || state.sleeping || state.dragging || state.glide || state.enableAnimationFrame) return;

    character.dataset.blink = "true";
    setTimeout(() => {
      if (state.enabled) character.dataset.blink = "false";
    }, 135);
  }

  function updateControls() {
    function selected(button, active) {
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    selected(enableButton, state.enabled);
    selected(disableButton, !state.enabled);
    eyeButtons.forEach((button) => {
      button.disabled = plusActive;
      button.title = plusActive ? "Set your eye colour in Plus Studio" : "";
      selected(button, button.dataset.petEye === state.eye);
    });
    selected(bubbleEnableButton, state.bubbleEnabled);
    selected(bubbleDisableButton, !state.bubbleEnabled);
  }

  // Shared, bounded inertial movement. Units: CSS pixels and seconds.
  // No timers, network calls or per-frame storage writes.
  const glidePhysics = Object.freeze({
    maxSpeed: 1500, minSpeed: 8, maxDuration: 4000, friction: 1.35, restitution: .62
  });
  function nearWall(x,y,vx,vy,bounds) {
    const distance = Math.min(76, Math.max(18, Math.hypot(vx,vy)*.14+10));
    return (vx < -1 && x-bounds.minX<=distance) ||
      (vx > 1 && bounds.maxX-x<=distance) ||
      (vy < -1 && y-bounds.minY<=distance) ||
      (vy > 1 && bounds.maxY-y<=distance);
  }
  // Solve the collision time within each frame. Spend the remaining
  // fraction moving away from the wall instead of dropping it at impact.
  // This gives consistent motion at 60/90/120 Hz and on slower devices.
  function advanceAxis(position,velocity,min,max,dt) {
    if(max<=min)return {position:min,velocity:0,bump:false};
    const friction=glidePhysics.friction;
    let x=clamp(position,min,max),v=velocity,remaining=dt,bump=false;
    for(let i=0;i<8&&remaining>1e-7;i++){
      const decay=Math.exp(-friction*remaining);
      const end=x+v*(1-decay)/friction;
      const wall=v<0?min:max;
      if(!v||(v<0?end>min:end<max)){
        x=end;v*=decay;break;
      }
      const fraction=clamp((wall-x)*friction/v,0,1-1e-12);
      const hitTime=Math.min(remaining,-Math.log1p(-fraction)/friction);
      v*=-Math.exp(-friction*hitTime)*glidePhysics.restitution;
      x=wall;remaining-=hitTime;bump=true;
    }
    return {position:clamp(x,min,max),velocity:v,bump};
  }
  function advanceGlide(g,x,y,bounds,dt) {
    const horizontal=advanceAxis(x,g.vx,bounds.minX,bounds.maxX,dt);
    const vertical=advanceAxis(y,g.vy,bounds.minY,bounds.maxY,dt);
    return {x:horizontal.position,y:vertical.position,vx:horizontal.velocity,vy:vertical.velocity,bump:horizontal.bump||vertical.bump};
  }
  function glideAllowed() {
    const root=document.documentElement;
    return state.enabled&&!state.sleeping&&!document.hidden&&!reducedMotion&&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches&&
      root.dataset.slLite!=="on"&&root.dataset.slPerformance!=="lite"&&
      !stage.classList.contains("sl-pet-elevated");
  }
  function rememberDragPosition() {
    if(phoneLayout){
      preferredPhonePosition={x:clamp(state.x/Math.max(1,innerWidth),0,1),y:clamp(state.y/Math.max(1,innerHeight),0,1)};
      save(phonePositionKey,JSON.stringify(preferredPhonePosition));
    }else{
      widePosition.x=state.x;widePosition.y=state.y;savePosition();
    }
  }
  let settleTimer=0;
  function clearGlideFace() {
    clearTimeout(settleTimer);settleTimer=0;
    delete character.dataset.petGlideFace;
    delete character.dataset.petGlide;
  }
  function finishGlide(relief=true) {
    if(!state.glide){
      if(!relief&&character.dataset.petGlideFace){
        clearGlideFace();
        if(state.enabled&&!state.sleeping)setExpression("neutral",0,true);
      }
      return;
    }
    const face=character.dataset.petGlideFace;
    state.glide=null;
    clearGlideFace();
    character.dataset.moving="false";
    character.dataset.direction="idle";
    rememberDragPosition();
    state.nextMoveAt=now()+random(5000,9000);
    if(relief&&state.enabled&&!state.sleeping){
      // A slow approach can end just short of a wall. Keep the nervous
      // expression briefly, then recover instead of staying scared forever.
      if(face==="near"||face==="bump"){
        character.dataset.petGlideFace=face;
        settleTimer=setTimeout(()=>{
          delete character.dataset.petGlideFace;settleTimer=0;
          if(state.enabled&&!state.sleeping&&state.pointerId===null&&!state.glide)setExpression("relieved",850,true);
        },280);
      }else setExpression("relieved",850,true);
    }else if(state.enabled&&!state.sleeping)setExpression("neutral",0,true);
  }
  function startGlide(vx,vy,time) {
    const speed=Math.hypot(vx,vy);
    if(!glideAllowed()||!Number.isFinite(speed)||speed<glidePhysics.minSpeed)return false;
    const cap=Math.min(1,glidePhysics.maxSpeed/speed);
    state.glide={vx:vx*cap,vy:vy*cap,started:time,last:time,hitUntil:0};
    character.dataset.petGlide="true";
    character.dataset.moving="true";
    character.dataset.blink="false";
    setExpression("surprised",0,true);
    hideThought();
    scheduleLife();
    return true;
  }
  function updateGlide(timestamp) {
    const g=state.glide;if(!g)return;
    if(!glideAllowed()||state.pointerId!==null){finishGlide(false);return;}
    const dt=Math.max(0,Math.min(.05,(timestamp-g.last)/1000));
    g.last=timestamp;
    const bounds=movementBounds();
    const next=advanceGlide(g,state.x,state.y,bounds,dt);
    g.vx=next.vx;g.vy=next.vy;
    setPosition(next.x,next.y,false,bounds);
    if(next.bump)g.hitUntil=timestamp+150;
    const speed=Math.hypot(g.vx,g.vy);
    const face=timestamp<g.hitUntil?"bump":nearWall(state.x,state.y,g.vx,g.vy,bounds)?"near":speed>350?"fast":"glide";
    if(character.dataset.petGlideFace!==face){
      character.dataset.petGlideFace=face;
      setExpression(face==="bump"||face==="near"?"scared":face==="fast"?"surprised":"curious",0,true);
    }
    character.dataset.direction=visualDirection(g.vx,g.vy);
    setGazeTarget(state.x+g.vx*.3,state.y+g.vy*.3);
    updateBodyMotion();
    if(speed<glidePhysics.minSpeed||timestamp-g.started>=glidePhysics.maxDuration)finishGlide();
  }
  let releaseSample=null;
  let dragSample, dizzyUntil = 0, fastTurns = 0;
  function startDrag(event) {
    if (state.pointerId !== null || !state.enabled || state.angerUntil > now() || state.enableAnimationFrame) return;

    const caught=Boolean(state.glide);
    finishGlide(false);
    clearGlideFace();
    state.caughtGlide=caught;
    if(goalCelebrationUntil){
      goalCelebrationUntil=0;character.classList.remove("is-goal-celebrating");
    }
    stopNormalMove();

    state.pointerId = event.pointerId;
    state.dragOffsetX = event.clientX - state.x;
    state.dragOffsetY = event.clientY - state.y;
    state.pressX = event.clientX;
    state.pressY = event.clientY;
    dragSample = {x: event.clientX, y: event.clientY, time: performance.now(), dx: 0, dy: 0};
    releaseSample={x:state.x,y:state.y,time:performance.now(),vx:0,vy:0,lastMotion:0};
    dizzyUntil = fastTurns = 0;
    state.pointerMoved = false;
    state.dragging = false;

    character.setPointerCapture?.(event.pointerId);
  }

  function moveDrag(event) {
    if (event.pointerId !== state.pointerId) return;

    const travel = Math.hypot(
      event.clientX - state.pressX,
      event.clientY - state.pressY
    );

    if (!state.dragging && travel < 7) return;
    markActivity();

    if (!state.dragging) {
      state.dragging = true;
      character.classList.add("is-dragging");
      setExpression("scared", 0, true);
      showThought("Whoa, careful!", 1150);
    }

    const time = performance.now();
    const dx = event.clientX - dragSample.x, dy = event.clientY - dragSample.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= 6) {
      const previousSpeed = Math.hypot(dragSample.dx, dragSample.dy);
      const fast = distance / Math.max(8, time - dragSample.time) > .9;
      const turned = dx * dragSample.dx + dy * dragSample.dy < .25 * distance * previousSpeed;
      fastTurns = fast && turned ? fastTurns + 1 : Math.max(0, fastTurns - 1);
      if ((fastTurns >= 2 || (fast && distance >= 70)) && now() >= dizzyUntil) {
        dizzyUntil = now() + 1100;
        setExpression("dizzy", 0, true);
        showThought("Whoa… the room is spinning.", 1500);
      } else if (now() >= dizzyUntil && character.dataset.state === "dizzy") {
        setExpression("scared", 0, true);
      }
      dragSample = {x: event.clientX, y: event.clientY, time, dx, dy};
    }
    state.pointerMoved = true;
    setPosition(
      event.clientX - state.dragOffsetX,
      event.clientY - state.dragOffsetY
    );
    // Sample actual constrained movement rather than the pointer beyond a wall.
    const sample=releaseSample;
    const elapsed=Math.max(8,time-sample.time);
    const vx=(state.x-sample.x)*1000/elapsed,vy=(state.y-sample.y)*1000/elapsed;
    const fresh=time-sample.time<=110;
    releaseSample={x:state.x,y:state.y,time,
      vx:fresh?sample.vx*.25+vx*.75:vx,vy:fresh?sample.vy*.25+vy*.75:vy,
      lastMotion:Math.hypot(vx,vy)>1?time:sample.lastMotion};
    setGazeTarget(event.clientX, event.clientY);
  }

  function endDrag(event) {
    if (event.pointerId !== state.pointerId) return false;

    const dragged = state.dragging || state.pointerMoved;
    const completed = event.type === "pointerup";
    const time=performance.now();
    const sample=releaseSample;
    const caught=state.caughtGlide;
    state.caughtGlide=false;
    releaseSample=null;

    state.dragging = false;
    state.pointerId = null;
    state.pointerMoved = false;
    character.classList.remove("is-dragging");

    if (character.hasPointerCapture?.(event.pointerId)) character.releasePointerCapture(event.pointerId);

    if(dragged&&completed&&sample&&time-sample.time<=100&&time-sample.lastMotion<=100&&
       startGlide(sample.vx,sample.vy,time)){
      // Persist the release anchor immediately; update once more at rest.
      rememberDragPosition();
      state.nextMoveAt=now()+glidePhysics.maxDuration+5000;
      return true;
    }

    if (phoneLayout) {
      if (dragged && completed) {
        preferredPhonePosition = {
          x: clamp(state.x / innerWidth, 0, 1),
          y: clamp(state.y / innerHeight, 0, 1)
        };
        save(phonePositionKey, JSON.stringify(preferredPhonePosition));
      }
      if (dragged) restorePhonePosition();
    } else if (dragged) {
      if (completed) {
        widePosition.x = state.x;
        widePosition.y = state.y;
        savePosition();
      } else {
        setPosition(state.pressX - state.dragOffsetX, state.pressY - state.dragOffsetY, false);
      }
    }

    if (!dragged && completed && !caught) {
      const bounds = character.getBoundingClientRect();
      registerTap(bounds.height > 0 && state.pressY < bounds.top + bounds.height * .44);
    }

    if ((dragged || caught) && state.enabled && state.angerUntil <= now()) {
      setExpression(now() < dizzyUntil ? "dizzy" : "relieved", 850, true);
      state.nextMoveAt = now() + random(5000, 9000);
    }

    return dragged;
  }

  function nearestInteractiveTarget(element) {
    return element?.closest?.(
      "a, button, input, select, textarea, " +
      ".subject-card, .tool-card, .utility-card, .telegram-card, " +
      ".examhub-card, .resource-card, .study-tools-card, .card"
    ) || null;
  }

  function contextText(target) {
    if (!target) return "";
    const container =
      target.closest?.(
        ".subject-card, .tool-card, .utility-card, .telegram-card, " +
        ".examhub-card, .resource-card, .study-tools-card, .card"
      ) || target;

    const heading =
      container.querySelector?.("h1,h2,h3,h4,h5,h6,strong")?.textContent || "";

    return [
      target.innerText || "",
      target.getAttribute?.("aria-label") || "",
      target.getAttribute?.("title") || "",
      heading,
      container.innerText || "",
      target.getAttribute?.("href") || "",
      document.title || "",
      location.pathname || ""
    ].join(" ").replace(/\s+/g, " ").trim().slice(0, 800);
  }

  function analyzeContext(target) {
    const raw = contextText(target);
    const text = raw.toLowerCase();
    const label =
      (target?.innerText || target?.getAttribute?.("aria-label") ||
        target?.getAttribute?.("title") || "").replace(/\s+/g, " ").trim();

    let topic = "StudyLab";
    if (/combined\s*math|maths|mathematics|trigonometry|calculus|algebra|quadratic|differentiation|integration|vectors?|probability|binomial|straight.?line|series/.test(text)) {
      topic = "Maths";
    } else if (/physics|doppler|gravity|wave|oscillation|force|motion|electricity|optics|heat|pressure|mechanics|spectrometer|resonance|sonometer|pendulum/.test(text)) {
      topic = "Physics";
    } else if (/chemistry|chemical|practical|laboratory|reaction|titration|cation|anion|organic|inorganic|energetics|equilibrium|kinetics/.test(text)) {
      topic = "Chemistry";
    } else if (/biology|genetics|cell|ecology|organism|digestive|nervous|reproductive|circulatory|endocrine|osmoregulation/.test(text)) {
      topic = "Biology";
    } else if (/general\s*english|english/.test(text)) {
      topic = "General English";
    } else if (/\bgit\b|information\s*&?\s*communication|ict/.test(text)) {
      topic = "GIT";
    } else if (/past\s*paper|marking\s*scheme|school\s*paper|model\s*paper|timetable|evaluation|exam\s*hub/.test(text)) {
      topic = "Exam";
    }

    let kind = "page";
    if (/simulation|simulator|interactive/.test(text)) kind = "simulation";
    else if (/past\s*paper|paper|marking\s*scheme|model\s*paper/.test(text)) kind = "paper";
    else if (/study\s*tool|pomodoro|flashcard|calculator|planner|focus/.test(text)) kind = "study-tool";
    else if (/telegram|channel|community/.test(text)) kind = "community";
    else if (/audio|book|listen/.test(text)) kind = "audio";
    else if (/exam|timetable|notice/.test(text)) kind = "exam";
    else if (target?.tagName === "BUTTON") kind = "button";
    else if (target?.tagName === "A") kind = "link";

    return {
      raw,
      text,
      label: label.slice(0, 75),
      topic,
      kind,
      heading: (target.closest?.("a,button,.card,.subject-card,.tool-card,.utility-card")?.querySelector?.("h1,h2,h3,h4,h5,h6,strong")?.textContent || "").trim()
    };
  }

  function avoidRepeatedThought(options) {
    const available = options.filter((item) => !state.brain.recentThoughts.includes(item));
    return pick(available.length ? available : options);
  }

  function brainMood() {
    if (state.angerUntil > now()) return "irritated";
    if (state.sleeping) return "sleepy";

    const idleMs = now() - state.lastActivity;
    const cursorDistance = Math.hypot(state.pointerX - state.x, state.pointerY - state.y);

    if (cursorDistance < 115) return "alert";
    if (idleMs > 9000) return "bored";
    return state.eye === "pink" ? "curious" : "confident";
  }

  function brainMessage(target) {
    const info = analyzeContext(target);
    const topicCount = Number(state.brain.topicVisits[info.topic]) || 0;
    const repeated = state.brain.lastTopic === info.topic;
    const label = info.label || info.heading;
    const mood = brainMood();

    let options = [];

    if (info.kind === "simulation") {
      options = [
        "That looks interactive. I’m curious what you’ll change first.",
        info.topic + " experiment detected. Watch the variables, not just the animation.",
        "This one looks made for testing ideas. Go on, poke it.",
        repeated ? "Back to " + info.topic + " again. I noticed." : "New " + info.topic + " territory. I’m watching."
      ];
    } else if (info.kind === "paper") {
      options = [
        "Paper mode. One question at a time is plenty.",
        "This looks like exam practice. Slow down before the easy marks escape.",
        repeated ? "More " + info.topic + " practice. You’re clearly not finished with it." : "A fresh practice round. Keep the working neat."
      ];
    } else if (info.kind === "study-tool") {
      options = [
        "Need a starting point? Pick one small thing to try.",
        "This is the kind of button that can actually save time. Use it wisely.",
        "Tool detected. I’ll stay nearby while you work."
      ];
    } else if (info.kind === "audio") {
      options = [
        "Audio time. Give the eyes a little vacation.",
        "Listening mode. Your screen can survive without constant staring.",
        "A quieter study route. Not bad."
      ];
    } else if (info.kind === "community") {
      options = [
        "Resource channel spotted. More study material entering the ecosystem.",
        "Community resources detected. Collect what helps, ignore the noise.",
        "You’re checking the resource network. Efficient."
      ];
    } else if (info.kind === "exam") {
      options = [
        "Exam resources ahead. Strategy first, panic later.",
        "This part looks important. Keep the useful bits and move on.",
        "Exam mode detected. Details matter here."
      ];
    } else if (info.kind === "button" || info.kind === "link") {
      options = [
        "That looks useful. I’m watching where this leads.",
        "Interesting choice. Let’s see what it actually contains.",
        "That one has a purpose. Go investigate it.",
        repeated ? "You keep coming back to " + info.topic + ". There’s probably a reason." : "You’re exploring " + info.topic + ". Keep going."
      ];
    } else {
      options = [
        info.topic + " detected. I’ll keep an eye on things.",
        repeated ? "Back to " + info.topic + ". I remember the pattern." : info.topic + " is on the board. Let’s see what happens.",
        topicCount > 1 ? "You’ve visited " + info.topic + " a few times. Apparently that topic has your attention." : "New area noticed. I’m curious what you’re looking for."
      ];
    }

    if (mood === "alert" && info.kind !== "simulation") {
      options.push("You’re close. I’m awake now.");
    }
    if (mood === "bored") {
      options.push("It got quiet. I was starting to get suspicious.");
    }
    if (state.eye === "pink") {
      options.push(
        "That caught my attention. Let’s have a look.",
        repeated ? "You’re back here. I remember this one." : "Hmm. Interesting. I’m watching."
      );
    }

    const message = avoidRepeatedThought(options);
    return {
      message,
      topic: info.topic,
      kind: info.kind
    };
  }

  function smartThought(target, duration = 1550) {
    if (!target) return;
    const result = brainMessage(target);
    state.brain.lastTopic = result.topic;
    state.brain.lastKind = result.kind;
    showThought(result.message, duration);
  }

  function triggerReactionAnimation(duration = 720) {
    character.classList.remove("is-reacting");
    void character.offsetWidth;
    character.classList.add("is-reacting");
    clearTimeout(state.reactionTimer);
    state.reactionTimer = setTimeout(
      () => character.classList.remove("is-reacting"),
      duration
    );
  }

  function reactToAction(action, detail = {}) {
    if (!state.enabled || state.sleeping || state.angerUntil > now() || state.enableAnimationFrame) return;

    const repeated = hasRecentAction(action);
    rememberBrainAction(action);

    let expression = state.eye === "pink" ? "curious" : "alert";
    let messages = [];

    switch (action) {
      case "theme-change":
        expression = detail.to === "light" ? "delighted" : "focused";
        messages = detail.to === "light"
          ? ["Light mode. I noticed that switch.", "You changed the atmosphere. I saw it.", "A brighter StudyLab now. Interesting."]
          : ["Dark mode restored. Less glare, more focus.", "Back to dark mode. I noticed the mood change.", "You switched the screen back. I saw it."];
        break;

      case "profile-open":
        expression = state.eye === "pink" ? "shy" : "curious";
        messages = ["Creating your profile? I’m paying attention.", "Profile setup opened. I suspect a name is coming next.", "Making StudyLab a little more personal."];
        break;

      case "profile-save":
        expression = "delighted";
        messages = ["Profile saved. One less thing to configure.", "Your profile is in place, buddy."];
        break;

      case "utility-open":
        expression =
          detail.tool === "pomodoro" ? "focused" :
          detail.tool === "mistakes" ? "worried" :
          detail.tool === "mock" ? "alert" :
          detail.tool === "random" ? "surprised" :
          detail.tool === "flashcards" ? "curious" : "thinking";
        messages = {
          marks: ["Marks calculator open. You’re checking the numbers now.", "You opened the marks tool. A calculation is probably next."],
          "study-time": ["Planning study time. You’re deciding where the hours go.", "Time allocation opened. I suspect you’re about to calculate a plan."],
          pomodoro: ["Pomodoro opened. I suspect Start is coming next.", "Timer ready. A new study session is close."],
          random: ["Random question generator. Your memory gets the first move.", "A revision question is about to appear. I’m watching."],
          flashcards: ["Flashcards open. Active recall detected.", "Card mode. You’re building memory instead of just reading."],
          mistakes: ["Mistake notebook. You’re turning errors into future marks.", "You opened the mistake log. Something is about to be fixed."],
          daily: ["Daily practice planner. You’re organizing the next study block.", "A plan is forming. Now it needs a follow-through."],
          mock: ["Mock exam timer. The clock is about to become important.", "Mock mode detected. Time pressure is coming."],
          units: ["Unit converter open. Numbers are changing language.", "Conversion mode. I’m watching the units."]
        }[detail.tool] || ["Study tool opened. I’ll watch what you do next.", "Tool ready. Your next action will tell me more."];
        break;

      case "pomodoro-start":
        expression = "focused";
        messages = [repeated ? "Another focus session. You’re keeping the pattern going." : "Focus session started. I’ll keep out of the way.", "Timer running. Now the useful part begins.", "Focus begins. I’m watching the clock with you."];
        break;

      case "pomodoro-pause":
        expression = "relieved";
        messages = ["Paused. A breath before the next move.", "Timer paused. You’re controlling the pace.", "Pause noticed. I’m waiting for the next decision."];
        break;

      case "pomodoro-reset":
        expression = "curious";
        messages = ["Reset. Clean clock, new attempt.", "Timer reset. Interesting restart.", "You rewound the session. I noticed."];
        break;

      case "telegram-open":
        expression = state.eye === "pink" ? "happy" : "curious";
        messages = ["Telegram route detected. You’re going resource hunting.", "Community resources next. I’m curious what you’ll find.", "You’re switching from study tools to the resource network."];
        break;

      case "subject-open":
        expression =
          detail.topic === "Chemistry" ? "curious" :
          detail.topic === "Physics" ? "alert" :
          detail.topic === "Maths" ? "focused" :
          detail.topic === "Biology" ? "delighted" : "curious";
        messages =
          detail.topic === "Maths" ? ["Maths time. I’m watching the steps.", "Back to equations. Keep the working sharp."] :
          detail.topic === "Physics" ? ["Physics detected. Something is about to move.", "Physics mode. I’m watching the variables."] :
          detail.topic === "Chemistry" ? ["Chemistry detected. Lab brain engaged.", "Watch the reaction before the reaction watches you."] :
          detail.topic === "Biology" ? ["Biology time. Zoom in on the system.", "Living system detected. I’m watching the details."] :
          ["A new study area. I’m following along."];
        break;

      case "save-flashcard":
        expression = "delighted";
        messages = ["Flashcard saved. Future-you can be tested by past-you now.", "Card stored. Memory training continues."];
        break;

      case "save-mistake":
        expression = "worried";
        messages = ["Mistake saved. Good. Errors are useful when they stay visible.", "Logged. Next attempt has a chance to be smarter."];
        break;

      case "mock-start":
        expression = "alert";
        messages = ["Mock started. Now the clock gets serious.", "Exam simulation running. Keep your pace steady."];
        break;

      case "daily-generate":
        expression = "focused";
        messages = ["Practice plan generated. The next step is actually following it.", "Daily plan ready. Structure achieved."];
        break;

      case "random-question":
        expression = "surprised";
        messages = ["Question generated. Your memory gets the first move.", "A random question appeared. No hiding behind the easy one."];
        break;

      case "unit-convert":
        expression = "thinking";
        messages = ["Converted. Units have been persuaded to cooperate.", "Conversion done. Same quantity, different language."];
        break;

      case "generic":
      default:
        expression = state.eye === "pink" ? "curious" : "focused";
        messages = ["I noticed that. Let’s see what you do next.", "Interesting move. I’m keeping track.", "That changed something. I noticed."];
        break;
    }

    const message = avoidRepeatedThought(messages.length ? messages : ["I noticed that."]);
    triggerReactionAnimation(
      action === "pomodoro-start" || action === "mock-start" ? 860 : 700
    );
    setExpression(expression, 1250, true);
    showThought(message, 1750);
  }

  let profileFieldTimer = null;
  let profileFieldReleaseTimer = null;

  function reactToProfileField(detail = {}) {
    if (!state.enabled || state.sleeping || state.dragging || state.angerUntil > now()) return;
    const field = detail.field || "idle";
    const target = ({
      name: document.getElementById("profileName"),
      school: document.getElementById("profileSchool"),
      phone: document.getElementById("profilePhone"),
      year: document.getElementById("profileExamYear"),
      stream: document.getElementById("profileStream")
    })[field];
    if (!target || !target.getClientRects().length) return;

    character.dataset.profileField = field;
    state.sleeping = false;
    character.dataset.state = field === "name" ? "alert"
      : field === "school" ? "curious"
      : field === "phone" ? "shy"
      : field === "year" ? "thinking"
      : field === "stream" ? "delighted" : "neutral";

    clearTimeout(state.expressionTimer);
    clearTimeout(profileFieldTimer);
    clearTimeout(profileFieldReleaseTimer);

    const rect = target.getBoundingClientRect();

    if (!phoneLayout) {
      // The desktop pet approaches the field from the side.
      const bounds = safeY();
      const targetX = clamp(rect.left - 57, safeX() + 4, innerWidth - safeX() - 4);
      const targetY = clamp(rect.top + rect.height / 2, bounds.min + 5, bounds.max - 5);
      state.targetX = targetX;
      state.targetY = targetY;
      state.moveMode = "burst";
      state.moving = true;
      state.pauseUntil = 0;

      const dx = targetX - state.x;
      const dy = targetY - state.y;
      const distance = Math.max(1, Math.hypot(dx, dy));
      const speed = Math.max(220, profile().speed * 2.35);
      state.velocityX = dx / distance * speed;
      state.velocityY = dy / distance * speed;
      character.dataset.moving = "true";
    }

    // Look toward the beginning of the active field while staying outside it.
    setGazeTarget(
      rect.left + Math.min(Math.max(rect.width * 0.15, 12), 80),
      rect.top + rect.height / 2,
      true
    );
    triggerReactionAnimation(field === "name" ? 900 : 650);
  }

  window.addEventListener("studylab-profile-field", event => {
    const detail = event.detail || {};
    if (detail.field === "idle") {
      delete character.dataset.profileField;
      character.dataset.state = "neutral";
      clearTimeout(profileFieldReleaseTimer);
      setGazeTarget(state.pointerX, state.pointerY);
      return;
    }
    reactToProfileField(detail);
  });

  // Release the field-specific glow only after leaving the profile controls.
  document.addEventListener("focusout", event => {
    const field = event.target;
    if (!field || !field.matches?.("#profileName, #profileSchool, #profilePhone, #profileExamYear, #profileStream")) return;
    window.setTimeout(() => {
      const active = document.activeElement;
      if (active && active.matches?.("#profileName, #profileSchool, #profilePhone, #profileExamYear, #profileStream")) return;
      delete character.dataset.profileField;
      character.dataset.state = "neutral";
      setGazeTarget(state.pointerX, state.pointerY);
    }, 0);
  });

  function observeUserActions() {
    document.addEventListener("click", (event) => {
      const raw = event.target;
      const target = raw?.closest?.("button, a, input, select, textarea, form");
      if (!target || target === character || character.contains(target) ||
          target === launcher || launcher.contains(target) ||
          panel.contains(target)) return;

      if (target.matches("[data-theme-toggle]")) {
        const before = document.documentElement.getAttribute("data-theme") || "dark";
        window.setTimeout(() => {
          const after = document.documentElement.getAttribute("data-theme") || before;
          reactToAction("theme-change", { from: before, to: after });
        }, 80);
        return;
      }

      if (target.matches("[data-open-tool]")) {
        reactToAction("utility-open", { tool: target.dataset.openTool || "" });
        return;
      }

      if (target.id === "profileButton") {
        reactToAction("profile-open");
        return;
      }

      const telegramLink = target.closest?.('a[href*="Telegram_Channels.html"], a[href*="t.me/"]');
      if (telegramLink) {
        reactToAction("telegram-open");
        return;
      }

      const subjectCard = target.closest?.(".subject-card");
      if (subjectCard) {
        const info = analyzeContext(subjectCard);
        reactToAction("subject-open", { topic: info.topic });
        return;
      }

      const actionById = {
        pomodoroStart: "pomodoro-start",
        pomodoroPause: "pomodoro-pause",
        pomodoroReset: "pomodoro-reset",
        saveFlashcard: "save-flashcard",
        saveMistake: "save-mistake",
        mockStart: "mock-start",
        mockPause: "pomodoro-pause",
        mockReset: "pomodoro-reset",
        generateDaily: "daily-generate",
        generateQuestion: "random-question",
        convertUnit: "unit-convert",
        calculateMarks: "generic",
        calculateStudyTime: "generic"
      };

      if (actionById[target.id]) {
        reactToAction(actionById[target.id], { tool: target.id });
      }
    });

  }

  observeUserActions();

  function trackContextHover(target) {
    if (!state.enabled || state.sleeping || state.angerUntil > now()) return;

    if (target === state.hoverTarget) return;

    clearTimeout(state.hoverTimer);
    state.hoverTarget = target;

    if (!target || target === character || character.contains(target) ||
        target === launcher || panel.contains(target)) {
      return;
    }

    state.hoverTimer = setTimeout(() => {
      if (
        target !== state.hoverTarget ||
        !state.enabled ||
        state.sleeping ||
        state.angerUntil > now()
      ) return;

      const currentTime = now();
      if (currentTime - state.lastContextAt < 900) return;

      state.lastContextAt = currentTime;
      smartThought(target, 1550);
    }, 560);
  }

  enableButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    enablePet();
  });

  disableButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    disablePet();
  });

  eyeButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (plusActive) return;
      state.eye = button.dataset.petEye === "pink" ? "pink" : "cyan";
      character.dataset.eye = state.eye;
      save(KEY.eye + ":" + memoryOwner, state.eye);
      clearTimeout(state.expressionTimer);
      // One deliberate expression for the mode switch. No random sequence.
      setExpression(
        state.eye === "pink" ? "shy" : "sly",
        1700,
        true
      );
      const p = profile();
      state.nextBlink = now() + random(p.blinkMin, p.blinkMax);
      setGazeTarget(state.pointerX, state.pointerY, true);
      updateControls();
    });
  });

  bubbleEnableButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    state.bubbleEnabled = true;
    save(KEY.bubble, true);
    updateControls();
    showThought("Message box enabled.", 1000, true);
  });

  bubbleDisableButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    state.bubbleEnabled = false;
    save(KEY.bubble, false);
    hideThought();
    updateControls();
  });

  closeButton.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    launcher.classList.remove("is-open");
    if (isStudyRoom) character.setAttribute("aria-expanded", "false");
  });

  launcher.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();

    const opening = panel.hidden;
    panel.hidden = !opening;
    launcher.setAttribute("aria-expanded", String(opening));
    launcher.classList.toggle("is-open", opening);

    if (opening) updateControls();
  });

  character.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    startDrag(event);
    event.preventDefault();
  });

  character.addEventListener("pointermove", moveDrag);

  character.addEventListener("pointerup", (event) => {
    endDrag(event);
  });

  character.addEventListener("pointercancel", endDrag);
  character.addEventListener("lostpointercapture", endDrag);

  character.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (isStudyRoom && event.key === "Enter") {
      const opening = panel.hidden;
      panel.hidden = !opening;
      character.setAttribute("aria-expanded", String(opening));
      if (opening) updateControls();
      return;
    }
    registerTap();
  });

  // The bot itself replaces the separate floating Pet icon. Double-click it to open controls.
  if (isStudyRoom) {
    character.setAttribute("aria-controls", "studylabPetPanel");
    character.setAttribute("aria-expanded", "false");
  }
  character.addEventListener("dblclick", (event) => {
    if (!isStudyRoom) return;
    event.preventDefault();
    event.stopPropagation();
    const opening = panel.hidden;
    panel.hidden = !opening;
    character.setAttribute("aria-expanded", String(opening));
    if (opening) updateControls();
  });

  document.addEventListener("studylab:room-theme-change", (event) => {
    if (!state.enabled || state.sleeping || state.angerUntil > now()) return;
    const theme = event.detail?.theme || "midnight-blue";
    const reactions = {
      dark: ["focused", "alert", "sly"],
      light: ["delighted", "happy", "curious"],
      "midnight-blue": ["focused", "curious", "alert"],
      "forest-green": ["happy", "curious", "delighted"],
      lavender: ["shy", "curious", "delighted"],
      pinky: ["cute", "happy", "shy"],
      ocean: ["surprised", "delighted", "curious"],
      "warm-sand": ["relieved", "happy", "focused"]
    };
    const messages = {
      dark: "Charcoal mode. Quiet, sharp, focused.",
      light: "A brighter room! My eyes are ready.",
      "midnight-blue": "Midnight Blue restored. Home screen energy.",
      "forest-green": "Fresh forest colors. Let’s grow that focus.",
      lavender: "Lavender mode. Calm vibes, clever ideas.",
      pinky: "Pinky! That’s a lively change.",
      ocean: "Ocean mode activated. Cool colors, clear mind.",
      "warm-sand": "Warm Sand. Cozy colors, serious studying."
    };
    setExpression(pick(reactions[theme] || reactions["midnight-blue"]), 1500, true);
    showThought(messages[theme] || messages["midnight-blue"], 2100);
    character.classList.remove("is-theme-reacting");
    void character.offsetWidth;
    character.classList.add("is-theme-reacting");
    clearTimeout(state.themeReactionTimer);
    state.themeReactionTimer = setTimeout(() => character.classList.remove("is-theme-reacting"), 1250);
    state.nextMoveAt = now() + random(180, 420);
    triggerReactionAnimation(1050);
  });

  document.addEventListener("pointermove", (event) => {
    state.pointerX = event.clientX;
    state.pointerY = event.clientY;

    const pointerDistance = Math.hypot(
      event.clientX - state.lastPointerX,
      event.clientY - state.lastPointerY
    );

    state.lastPointerX = event.clientX;
    state.lastPointerY = event.clientY;

    if (state.pointerId === event.pointerId) {
      return;
    }

    if (pointerDistance > 0) markActivity();

    if (state.enabled && !state.dragging && state.angerUntil <= now() && !state.enableAnimationFrame) {
      setGazeTarget(event.clientX, event.clientY);
      trackContextHover(nearestInteractiveTarget(event.target));
    }

  }, { passive: true });

  for (const type of ["pointerdown", "wheel", "scroll", "keydown", "touchstart", "input"]) {
    window.addEventListener(type, markActivity, {capture:true, passive:true});
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {finishGlide(false);return;}
    if (!state.enabled) return;
    if (now() - state.lastActivity >= IDLE_MS && state.angerUntil <= now()) sleep();
    markActivity();
    if (pendingWelcomeBack && state.angerUntil <= now()) {
      pendingWelcomeBack = false;
      petReply("room-return", ["You’re back! Ready to keep going?"], "delighted", true);
    }
    scheduleLife();
  });

  let positionFrame = 0;
  function schedulePosition() {
    if (positionFrame) return;
    positionFrame = requestAnimationFrame(() => {
      positionFrame = 0;
      const nextPhoneLayout = document.documentElement.hasAttribute("data-sl-phone");
      const layoutChanged = nextPhoneLayout !== phoneLayout;
      if(state.glide)finishGlide(false);
      if (layoutChanged) {
        if (state.pointerId !== null) endDrag({type: "pointercancel", pointerId: state.pointerId});
        stopNormalMove();
        stopAngerEvade();
        cancelEnableAnimation();

        phoneLayout = nextPhoneLayout;
        if (!phoneLayout) {
          character.style.removeProperty("left");
          character.style.removeProperty("top");
        }
      }

      if (state.pointerId !== null) {
        setPosition(state.x, state.y);
      } else if (phoneLayout) {
        restorePhonePosition();
      } else {
        // Keyboard and zoom can move the visible rectangle without changing the anchor.
        setPosition(
          widePosition.x || Math.round(innerWidth * .72),
          widePosition.y || Math.round(innerHeight * .53),
          false
        );
        if (layoutChanged && goalCelebrationUntil) {
          goalBounceOriginX = state.x;
          goalBounceOriginY = state.y;
        }
      }
    });
  }
  window.addEventListener("pagehide",()=>finishGlide(false));
  window.addEventListener("resize", schedulePosition, {passive: true});
  window.visualViewport?.addEventListener("resize", schedulePosition, {passive: true});
  window.visualViewport?.addEventListener("scroll", schedulePosition, {passive: true});
  window.addEventListener("hashchange", schedulePosition);
  window.addEventListener("pageshow", schedulePosition);
  slider.addEventListener("input", schedulePosition);
  const observer = new MutationObserver(schedulePosition);
  observer.observe(panel, {attributeFilter:["hidden"]});
  observer.observe(document.documentElement, {attributeFilter:["data-sl-phone", "data-sl-phone-view", "data-sl-phone-away-mini", "data-sl-phone-keyboard"]});
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      petWidth = character.offsetWidth;
      petHeight = character.offsetHeight;
      schedulePosition();
    }).observe(character, {box: "border-box"});
  }

  let lifeFrame = 0;
  function scheduleLife() {
    if (!lifeFrame && state.enabled && !state.sleeping && !document.hidden) lifeFrame = requestAnimationFrame(lifeLoop);
  }
  let lastPhoneFrame = 0;
  function lifeLoop(timestamp) {
    lifeFrame = 0;
    if (!state.enabled || state.sleeping || document.hidden) return;
    if (phoneLayout && !state.dragging && !state.glide && !goalCelebrationUntil && timestamp - lastPhoneFrame < 32) {
      scheduleLife();
      return;
    }
    if (phoneLayout) lastPhoneFrame = timestamp;
    if(state.glide){updateGlide(timestamp);updateGaze();scheduleLife();return;}
    if(pendingGoal&&!state.dragging&&state.pointerId===null)beginGoalCelebration();
    updateGaze();
    updateNormalMove(timestamp);

    if (goalCelebrationUntil) {
      const timeNow = now();
      if (!state.enabled || state.dragging || timeNow >= goalCelebrationUntil) {
        goalCelebrationUntil = 0;
        character.classList.remove('is-goal-celebrating');
        if (state.enabled && !state.dragging) {
          stopNormalMove();
          setPosition(goalBounceOriginX, goalBounceOriginY);
          setExpression('delighted', 950, true);
          state.nextMoveAt = timeNow + random(3500, 6000);
        }
      } else {
        // Short in-place happy bounce; no racing across or behind panels.
        const fraction = Math.min(1, (timeNow - goalCelebrationStarted) / 3400);
        const height = Math.abs(Math.sin(fraction * Math.PI * 5)) * 17 * (1 - fraction * .4);
        setPosition(goalBounceOriginX, goalBounceOriginY - height);
      }
    }

    if (state.dragging) updateBodyMotion();
    if (!state.enabled || document.hidden || state.dragging) {
      scheduleLife();
      return;
    }

    const time = now();

    if (state.angerUntil > time) {
      state.gazeTargetX = 0;
      state.gazeTargetY = 0;
      if (!phoneLayout) updateAngerEvade(timestamp);
    } else if (state.angerUntil <= time && state.angerLevel > 0) {
      state.angerLevel = 0;
      state.angerUntil = 0;
      character.dataset.danger = "false";
      stopAngerEvade();
      setGazeTarget(state.pointerX, state.pointerY);
    }
    updateBodyMotion();

    if (!state.sleeping && time >= state.nextBlink) {
      const p = profile();
      state.nextBlink = time + random(p.blinkMin || 6000, p.blinkMax || 10400);
      blink();
    }

    if (
      !state.sleeping &&
      state.bubbleEnabled &&
      Math.random() < 0.00035
    ) {
      showThought(pick(profile().thoughts), 1300);
    }

    scheduleLife();
  }

  character.dataset.eye = state.eye;
  if (phoneLayout) restorePhonePosition();
  else setPosition(state.x, state.y);
  markActivity();
  updateControls();

  if (!state.enabled) {
    stage.classList.add("is-disabled");
    character.style.pointerEvents = "none";
    character.dataset.state = "sad";
  } else {
    stage.classList.remove("is-disabled");
    character.style.pointerEvents = "auto";
    setExpression(pick(profile().idleExpressions), 850, true);
  }


  /* Adaptive pet brain v2. Non-destructive extension to the existing
     local memory, expressions, reactions, eye movement and goal celebration.
     StudyLab Auth supplies the name; no user data is sent to an external AI. */
  const PET_VISIT_PREFIX="studylab-pet-visit-v2:";
  let lastSectionReactionAt=0;
  let lastSectionId="";
  let hydratedOwner = "";
  function syncPetStyle() {
    const defaultEye = profileGender === "female" ? "pink" : "cyan";
    const choice = plusActive ? "cyan" : read(KEY.eye + ":" + memoryOwner, defaultEye);
    state.eye = choice === "pink" ? "pink" : "cyan";
    character.dataset.eye = state.eye;
    updateControls();
  }
  function applyIdentity(profile) {
    const displayName = String(profile?.display_name || "").trim().split(/\s+/)[0] || "";
    petName = /^Student\d{4}$/.test(displayName) ? "" : displayName.slice(0, 22);
    profileGender = profile?.gender === "female" ? "female" : "male";
    syncPetStyle();
  }
  syncPetStyle();

  async function welcomeKnownStudent() {
    try {
      const account=window.StudyLabAccount;
      if (!account?.ready) return;
      await account.ready;
      const user=account.getUser?.();
      const owner = user?.id || "guest";
      if (owner !== memoryOwner) {
        memoryOwner = owner;
        state.brain = emptyBrain();
        loadBrainMemory();
        applyIdentity(null);
      }
      const identity = owner + (user?.is_anonymous ? ":anonymous" : "");
      if (hydratedOwner === identity) return;
      hydratedOwner = identity;
      if (!user || user.is_anonymous) {
        if (!hasRecentAction("guest-tip", 24 * 60 * 60 * 1000)) {
          petReply("guest-tip", ["Sign in to keep your study progress on your account."], "curious");
        }
        return;
      }
      const profile=await account.getProfile().catch(()=>null);
      if (account.getUser?.()?.id !== user.id) return;
      applyIdentity(profile);
      const name = petName || "Student";
      const key=PET_VISIT_PREFIX+user.id;
      const time=now();
      let previous=null;
      try{
        previous=JSON.parse(localStorage.getItem(key)||"null");
      }catch(_){}
      const earlier=Number(previous?.lastSeen)||0;
      const since=earlier ? time-earlier : Infinity;
      const visits=Math.min(99999,Math.max(0,Number(previous?.visits)||0)+1);
      try{
        localStorage.setItem(key,JSON.stringify({
          visits,lastSeen:time
        }));
      }catch(_){}
      // A quick Home <-> Study Room navigation should not greet repeatedly.
      if(since < 3*60*1000 || !state.enabled || !state.bubbleEnabled)return;
      let greeting="";
      const localHour=Number(new Intl.DateTimeFormat("en-US",{
        timeZone:"Asia/Colombo",hour:"2-digit",hourCycle:"h23"
      }).format(new Date()));
      const timeOfDay=localHour<12?"morning":localHour<17?"afternoon":"evening";
      if(!earlier){
        greeting="Hey "+name+"! Welcome to StudyLab. ✨";
      }else if(since >= 24*60*60*1000){
        greeting="Welcome back, "+name+"! Ready for another study day? 🌟";
      }else if(since >= 40*60*1000){
        greeting="Good "+timeOfDay+", "+name+"! Let's find our rhythm. ✨";
      }else {
        greeting="Back again, "+name+"? Let's explore. 🔍";
      }
      setTimeout(()=>{
        if(!state.enabled || !state.bubbleEnabled || state.sleeping || document.hidden || memoryOwner !== owner) return;
        setExpression("happy",1500,true);
        showThought(greeting,3250,false,false);
        if(!reducedMotion)triggerReactionAnimation(850);
      },1300);
    }catch(error){
      console.info("Personal pet greeting unavailable:",error?.message||error);
    }
  }
  const sectionThoughts=[
    [/timer|focus|session|study.room/i, ["⏱ Focus time. Your progress starts here.","🎯 Small sessions build momentum.","⏳ Ready when you are."]],
    [/leaderboard|ranking|rank|crown/i, ["🏆 The board is moving. Keep your own pace.","📊 Rankings are live. Consistency is the interesting part.","✨ Every session counts."]],
    [/analytics|history|progress|streak/i, ["📈 Your study history tells a story.","🧠 Patterns help us plan the next session.","📅 One focused day at a time."]],
    [/social|community|following|followers/i, ["💬 Community time. Share something useful.","🤝 Study partners make a difference.","✨ Time to see what everyone is learning."]],
    [/simulat|practical|experiment|lab/i, ["🧪 Experiment mode. Change one variable.","⚗️ Discover what the model actually shows.","🔬 Try a prediction before clicking."]],
    [/paper|exam|question/i, ["📚 Practice first, confidence follows.","📝 One question at a time.","🎯 A clear answer beats a rushed one."]],
    [/telegram|resource|channel|lesson/i, ["📚 Find a resource you can actually use.","🔎 Choose quality over quantity.","💡 A useful lesson can save an hour."]],
    [/home|overview|dashboard/i, ["🏠 Back at your StudyLab dashboard.","✨ Another chance to make progress.","🌤 Let's see what today brings."]]
  ];
  function contextSectionReaction(event){
    if(!state.enabled || !state.bubbleEnabled || document.hidden || state.sleeping || state.angerUntil > now())return;
    const target=event.target?.closest?.(
      "[data-room-nav],.sl-nav-link,[data-nav-id],[data-home-nav],[data-sidebar-nav]"
    );
    if(!target || character.contains(target))return;
    const href=target.getAttribute("href")||"";
    const section=(href+" "+(target.getAttribute("aria-label")||"")+" "+(target.textContent||""))
      .toLowerCase().slice(0,110);
    if(!section)return;
    const timestamp=now();
    if(timestamp-lastSectionReactionAt<4100 || section===lastSectionId && timestamp-lastSectionReactionAt<15000)return;
    const matched=sectionThoughts.find(([pattern])=>pattern.test(section));
    if(!matched)return;
    lastSectionReactionAt=timestamp;lastSectionId=section;
    state.brain.lastTopic=target.dataset.navId||target.dataset.roomNav||"navigation";
    setExpression(pick(["curious","focused","happy","alert"]),1050,true);
    showThought(avoidRepeatedThought(matched[1]),1800);
    if(!reducedMotion)triggerReactionAnimation(650);
  }
  const replyTimes = new Map();
  function petReply(kind, messages, expression = "happy", bounce = false, cooldown = 1400) {
    if (!state.enabled || document.hidden || state.sleeping || state.dragging || state.angerUntil > now()) return;
    if (replyTimes.has(kind) && now() - replyTimes.get(kind) < cooldown) return;
    replyTimes.set(kind, now());
    rememberBrainAction(kind);
    setExpression(expression, 1100);
    showThought(avoidRepeatedThought(messages), 1900);
    if (bounce) triggerReactionAnimation(650);
    return true;
  }

  const actionReplies = {
    "task-added": ["Task added. One less thing to remember.", "Got it, buddy. One step at a time."],
    "task-completed": ["Daaamn, nice work! One task done.", "Finished! Take a second to enjoy that."],
    "study-subject": ["Subject set. Let’s get into it.", "Okay, let’s start with that subject."],
    "study-target": ["Target set. You’ve got a plan.", "Got it. We’ll tackle it a bit at a time."],
    "study-ranks": ["Every session counts. Keep your own pace.", "Consistency matters, buddy."],
    "followed": ["You’re following them now!", "Nice, a new study connection!"],
    "room-entry": ["Study Room time. Ready when you are!", "Hey, buddy. Let’s get settled."]
  };
  const celebrationReplies = {
    "level-up": {
      message: "You unlocked the next level!",
      expression: "delighted",
      keyframes: {translate: ["0 0", "-5px -10px", "4px -3px", "0 -13px", "-4px -2px", "3px -7px", "0 0"]},
      duration: 680
    },
    "preparation-subtopic-completed": {
      message: "Subtopic complete. Nice progress!",
      expression: "happy",
      keyframes: {scale: ["1", "1.09", "1"]},
      duration: 380
    },
    "preparation-question-completed": {
      message: "Past-paper question complete. Well done!",
      expression: "relieved",
      keyframes: {rotate: ["0deg", "7deg", "-5deg", "0deg"]},
      duration: 520
    },
    "preparation-topic-completed": {
      message: "Topic complete! That’s worth celebrating.",
      expression: "delighted",
      keyframes: {translate: ["0 0", "0 -12px", "0 0", "0 -6px", "0 0"]},
      duration: 760
    }
  };
  let celebrationMotion;
  window.addEventListener("studylab:pet-action", event => {
    const kind = event.detail?.kind;
    if (Object.hasOwn(celebrationReplies, kind)) {
      if (kind === "level-up" && state.enabled && state.sleeping && !document.hidden) wake(false);
      const {message, expression, keyframes, duration} = celebrationReplies[kind];
      const replied = petReply(kind, [message], expression, false, 0);
      // Animate the wrapper shared by every model, including image-based Plus bots.
      const lite = document.documentElement.dataset.slLite === "on" || document.documentElement.dataset.slPerformance === "lite";
      if (replied && !reducedMotion && !lite && typeof visual.animate === "function") {
        celebrationMotion?.cancel();
        celebrationMotion = visual.animate(keyframes, {duration, easing: "ease-in-out"});
      }
      return;
    }
    if (!Object.hasOwn(actionReplies, kind)) return;
    petReply(kind, actionReplies[kind], "delighted",
      kind === "task-completed" || kind === "followed");
  });
  window.addEventListener("studylab:follow-changed", event => {
    if (event.detail?.following === true) petReply("followed", actionReplies.followed, "delighted", true);
  });
  window.addEventListener("studylab:pet-profile-open", event => {
    const {own, guest, button} = event.detail || {};
    if (guest) {
      petReply("guest-tip", ["Sign in to save your profile and follow study buddies."], "curious", false, 60000);
      return;
    }
    if (own) {
      petReply("studio-tip", ["Want a new look for me? Try Plus Studio."], "curious", false, 60000);
      return;
    }
    if (!button?.isConnected || !state.enabled || state.sleeping || document.hidden || state.dragging || state.glide || state.angerUntil > now()) return;
    const rect = button.getBoundingClientRect();
    const half = safeX();
    const otherSide = rect.left >= half * 2 + 12 ? rect.left - half - 12 : rect.right + half + 12;
    if (rect.width && otherSide >= half && otherSide <= window.innerWidth - half) {
      if (!phoneLayout) {
        stopNormalMove();
        setPosition(otherSide, rect.top + rect.height / 2);
      }
      setGazeTarget(rect.left + rect.width / 2, rect.top + rect.height / 2, true);
    }
    const message = button.classList.contains("is-following")
      ? "You’re already following them."
      : button.classList.contains("is-follow-back")
        ? "They follow you. Want to follow back?"
        : "Follow a study buddy?";
    petReply("profile-follow", [message], "curious", false, 2400);
  });

  let roomStatus = "";
  let pendingWelcomeBack = false;
  function reactToRoomTimer(event) {
    const snapshot = event.detail;
    if (!snapshot?.ready) return;
    const returned = roomStatus === "away" && snapshot.sessionPresenceState === "present";
    roomStatus = snapshot.sessionPresenceState;
    if (!returned || !state.enabled) return;
    if (document.hidden) { pendingWelcomeBack = true; return; }
    if (state.angerUntil > now()) return;
    if (state.sleeping) wake(false);
    markActivity();
    petReply("room-return", ["You’re back! Ready to keep going?", "Hey, welcome back! Let’s pick up where you left off."], "delighted", true);
  }
  window.addEventListener("studylab:study-room-timer", reactToRoomTimer);
  if (isStudyRoom) {
    reactToRoomTimer({detail: window.StudyRoomTimer?.getState?.()});
    setTimeout(() => petReply("room-entry", actionReplies["room-entry"], "delighted", true), 440);
  }
  document.addEventListener("click",contextSectionReaction,{passive:true});
  window.addEventListener("studylab-profile-updated",event=>{
    if (!event.detail) return;
    applyIdentity(event.detail);
    reactToAction("profile-save");
  });
  window.StudyLabAccount?.client?.auth?.onAuthStateChange?.(() => {
    setTimeout(() => void welcomeKnownStudent(), 0);
  });
  welcomeKnownStudent();

  scheduleLife();
})();
