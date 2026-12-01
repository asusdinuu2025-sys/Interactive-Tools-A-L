/* =========================================================
   StudyLab Living Pet — Study Room addition
   Built on the PR #21 final StudyLab baseline.
   Page-level only. No simulation integration.
   ========================================================= */

(function () {
  "use strict";

  const pagePath = window.location.pathname.replace(/\/+$/, "") || "/";
  if (!(pagePath.endsWith("/study-room.html") || pagePath === "/study-room")) return;

  if (window.__StudyLabLivingPetRoom) return;
  window.__StudyLabLivingPetRoom = true;

  const KEY = {
    enabled: "studylab-pet-enabled",
    eye: "studylab-pet-eye",
    bubble: "studylab-pet-bubble",
    x: "studylab-pet-x",
    y: "studylab-pet-y",
    memory: "studylab-pet-memory-v1"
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

  const state = {
    enabled: readBool(KEY.enabled, true),
    eye: read(KEY.eye, "cyan") === "pink" ? "pink" : "cyan",
    bubbleEnabled: readBool(KEY.bubble, true),

    x: Number(read(KEY.x, Math.round(window.innerWidth * 0.72))) || window.innerWidth * 0.72,
    y: Number(read(KEY.y, Math.round(window.innerHeight * 0.53))) || window.innerHeight * 0.53,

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

    lastPointerX: window.innerWidth * 0.72,
    lastPointerY: window.innerHeight * 0.52,
    nextSleepAt: now() + random(7000, 10000),
    hoverTimer: null,
    hoverTarget: null,
    lastContextAt: 0,

    brain: {
      lastThought: "",
      recentThoughts: [],
      lastTopic: "",
      lastKind: "",
      topicVisits: {},
      observations: 0,
      recentActions: []
    },
    profileTypingTimer: null,
    searchTypingTimer: null,
    reactionTimer: null
  };

  function loadBrainMemory() {
    try {
      const raw = localStorage.getItem(KEY.memory);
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
      localStorage.setItem(KEY.memory, JSON.stringify({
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

  function rememberBrainAction(action, detail = "") {
    if (!action) return;
    const stamp = now();
    state.brain.recentActions = [
      ...state.brain.recentActions.filter(
        (item) => !item || item.action !== action || stamp - Number(item.time) > 20 * 60 * 1000
      ),
      {
        action,
        detail: String(detail || "").slice(0, 160),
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
    return state.eye === "cyan"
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
          thoughts: ["I'm watching.", "Let's move.", "Easy.", "Keeping an eye on things."]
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
          thoughts: ["I'm here.", "Let's see.", "Hi.", "Still watching."]
        };
  }

  if (!document.querySelector('link[href*="assets/css/studylab-pet.css"]')) {
  const styleLink = document.createElement("link");
  styleLink.rel = "stylesheet";
  styleLink.href = document.currentScript
    ? new URL("../css/studylab-pet.css", document.currentScript.src).href
    : new URL("assets/css/studylab-pet.css", document.baseURI).href;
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
          '<div class="sl-pet-zzz" aria-hidden="true"><span>Z</span><span>z</span><span>z</span></div>' +
        '</div>' +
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
      '<div class="sl-pet-setting"><span>Pet</span><div class="sl-pet-setting-buttons">' +
        '<button type="button" data-pet-enable>Enable</button><button type="button" data-pet-disable>Disable</button>' +
      '</div></div>' +
      '<div class="sl-pet-setting"><span>Eye colour</span><div class="sl-pet-setting-buttons">' +
        '<button type="button" data-pet-eye="cyan">Cyan</button><button type="button" data-pet-eye="pink">Pink</button>' +
      '</div></div>' +
      '<div class="sl-pet-setting"><span>Message box</span><div class="sl-pet-setting-buttons">' +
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
  // The same Studio handles pet customization on both Home and Study Room.
  const plus=window.StudyLabPlus;
  if(plus){
    const row=document.createElement("div");row.className="sl-pet-setting sl-plus-pet-setting";
    const label=document.createElement("span");label.textContent="Pet Studio";
    const button=document.createElement("button");button.type="button";button.className="sl-plus-profile-entry";button.textContent="Customize ✦";
    button.addEventListener("click",()=>void plus.openStudio("pet"));
    row.append(label,button);panel.append(row);
    character.dataset.plusAppearancePending="true";
    let generation=0;
    async function refreshPlusPet(){const g=++generation;const state=await plus.ownAppearance();if(g!==generation)return;plus.paintPet(character,state);delete character.dataset.plusAppearancePending;row.hidden=!state.active&&!/^(?:deploy-preview-[0-9]+--studylablk\.netlify\.app|localhost|127\.0\.0\.1)$/.test(location.hostname)&&!(await plus.status()).enabled;}
    document.addEventListener("studylab:plus-changed",refreshPlusPet);void refreshPlusPet();
  }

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
    "angry", "scared", "annoyed", "delighted", "surprised", "shy", "sly", "cute"
  ];

  function safeX() {
    return (window.innerWidth <= 720 ? 41 : 45) * Number(slider.value) / 100;
  }

  function safeY() {
    return {
      min: 74,
      max: Math.max(94, window.innerHeight - 82)
    };
  }

  function visualDirection(dx, dy) {
    if (Math.abs(dy) > Math.abs(dx) * 0.7) {
      return dy < 0 ? "up" : "down";
    }
    return dx < 0 ? "left" : "right";
  }

  function setPosition(x, y) {
    const half = safeX();
    const bounds = safeY();

    state.x = clamp(x, half, window.innerWidth - half);
    state.y = clamp(y, bounds.min, bounds.max);

    character.style.transform =
      "translate3d(" + state.x + "px, " + state.y + "px, 0) translate(-50%, -50%) scale(var(--pet-size, 1))";

    if (thought.classList.contains("is-visible")) {
      positionThought();
    }
  }

  function positionThought() {
    const width = window.innerWidth <= 720 ? 98 : 108;
    thought.style.left = clamp(
      state.x - width * 0.52 + 7,
      8,
      Math.max(8, window.innerWidth - width - 8)
    ) + "px";
    thought.style.top = Math.max(54, state.y - 40) + "px";
  }

  function savePosition() {
    save(KEY.x, Math.round(state.x));
    save(KEY.y, Math.round(state.y));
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

  function showThought(message, duration = 1400, force = false) {
    if (!state.enabled || (!state.bubbleEnabled && !force) || !message) return;

    thoughtText.textContent = message;
    rememberBrainThought(message, state.brain.lastTopic, state.brain.lastKind);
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
      !state.dragging &&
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
    if (reducedMotion) {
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
    if (state.enabled) {
      updateControls();
      return;
    }

    clearTimeout(state.fadeTimer);
    clearTimeout(state.sadTimer);
    clearTimeout(state.angerTimer);

    state.enabled = true;
    scheduleLife();
    state.sleeping = false;
    state.angerLevel = 0;
    state.angerUntil = 0;
    state.lastActivity = now();
    state.nextBlink = now() + random(2500, 5000);
    state.nextMoveAt = now() + random(5000, 9000);

    save(KEY.enabled, true);

    stage.classList.remove("is-disabled");
    character.classList.remove("is-fading-out");
    character.style.pointerEvents = "auto";
    character.dataset.danger = "false";
    character.dataset.eye = state.eye;

    hideThought();
    updateControls();

    runEnableCircles(() => {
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
    if (!state.enabled) {
      updateControls();
      return;
    }

    state.enabled = false;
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
    chooseAngerEvadeTarget();
    showThought("Stop poking me.", 1100);

    clearTimeout(state.angerTimer);
    state.angerTimer = setTimeout(() => {
      state.angerLevel = 0;
      state.angerUntil = 0;
      character.dataset.danger = "false";
      stopAngerEvade();
      state.lastActivity = now();
      state.nextMoveAt = now() + random(7000, 11000);
      setExpression(pick(profile().idleExpressions), 950);
      setGazeTarget(state.pointerX, state.pointerY);
    }, 5100);
  }

  function registerTap() {
    if (!state.enabled) return;

    const time = now();
    state.lastActivity = time;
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

    setExpression(
      state.eye === "cyan"
        ? pick(["sly", "focused", "alert", "curious"])
        : pick(["shy", "happy", "curious"]),
      900
    );
    if (state.bubbleEnabled) {
      showThought(
        state.eye === "cyan" ? "Heh, dude." : "Hi, buddy.",
        1000
      );
    }
  }

  function wake() {
    if (!state.sleeping) {
      state.nextSleepAt = now() + random(7000, 10000);
      return;
    }

    state.sleeping = false;
    state.lastActivity = now();
    state.nextSleepAt = now() + random(7000, 10000);
    state.nextBlink = now() + random(2400, 4800);
    setExpression("curious", 850, true);

    if (state.bubbleEnabled) showThought("I'm awake.", 900);
    state.nextMoveAt = now() + random(5000, 9000);
  }

  let goalCelebrationUntil = 0;
  let goalCelebrationStarted = 0;
  let goalBounceOriginX = 0;
  let goalBounceOriginY = 0;

  function beginGoalCelebration() {
    // User-disabled pets stay disabled, but a sleeping enabled pet wakes up.
    if (!state.enabled || state.dragging) return;
    if (state.sleeping) wake();
    state.lastActivity = now();
    state.nextSleepAt = now() + 12000;
    setExpression('delighted', 1300, true);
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
    if (!state.enabled || state.sleeping || state.dragging || state.enableAnimationFrame) return;

    character.dataset.blink = "true";
    setTimeout(() => {
      if (state.enabled) character.dataset.blink = "false";
    }, 135);
  }

  function updateControls() {
    enableButton.classList.toggle("is-active", state.enabled);
    disableButton.classList.toggle("is-active", !state.enabled);
    eyeButtons.forEach((button) => {
      button.classList.toggle("is-active", button.dataset.petEye === state.eye);
    });
    bubbleEnableButton.classList.toggle("is-active", state.bubbleEnabled);
    bubbleDisableButton.classList.toggle("is-active", !state.bubbleEnabled);
  }

  function startDrag(event) {
    if (!state.enabled || state.angerUntil > now() || state.enableAnimationFrame) return;

    stopNormalMove();

    state.pointerId = event.pointerId;
    state.dragOffsetX = event.clientX - state.x;
    state.dragOffsetY = event.clientY - state.y;
    state.pressX = event.clientX;
    state.pressY = event.clientY;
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

    if (!state.dragging) {
      state.dragging = true;
      character.classList.add("is-dragging");
      setExpression("scared", 950, true);
    }

    state.pointerMoved = true;
    setPosition(
      event.clientX - state.dragOffsetX,
      event.clientY - state.dragOffsetY
    );
    setGazeTarget(event.clientX, event.clientY);
    state.lastActivity = now();
  }

  function endDrag(event) {
    if (event.pointerId !== state.pointerId) return false;

    const dragged = state.dragging || state.pointerMoved;

    state.dragging = false;
    state.pointerId = null;
    state.pointerMoved = false;
    character.classList.remove("is-dragging");

    character.releasePointerCapture?.(event.pointerId);

    save(KEY.x, Math.round(state.x));
    save(KEY.y, Math.round(state.y));

    if (!dragged) registerTap();

    if (dragged && state.enabled && state.angerUntil <= now()) {
      setExpression("relieved", 850, true);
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
        "Paper mode. One question at a time. Humans somehow make this harder than it needs to be.",
        "This looks like exam practice. Slow down before the easy marks escape.",
        repeated ? "More " + info.topic + " practice. You’re clearly not finished with it." : "A fresh practice round. Keep the working neat."
      ];
    } else if (info.kind === "study-tool") {
      options = [
        "A study tool. Useful when motivation decides to become theoretical.",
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
    if (!state.enabled || state.angerUntil > now() || state.enableAnimationFrame) return;

    const repeated = hasRecentAction(action);
    rememberBrainAction(
      action,
      detail.topic || detail.value || detail.tool || detail.from || ""
    );
    state.lastActivity = now();
    state.nextSleepAt = now() + random(7000, 10000);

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

      case "profile-typing":
        expression = "surprised";
        messages = [
          "I saw the name. You’re building your StudyLab identity.",
          repeated ? "Still editing the profile. I noticed you came back to it." : "Profile in progress. I’m quietly following along.",
          "That looks like setup work. Saving it is probably next."
        ];
        break;

      case "profile-save":
        expression = "delighted";
        messages = detail.name
          ? [
              detail.name + ", profile saved. Now the setup remembers you.",
              "Saved. Your StudyLab profile is in place.",
              "Profile stored. One less thing to configure."
            ]
          : ["Profile saved. That setup step is done.", "Saved. Your profile is in place."];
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
          pomodoro: ["Pomodoro opened. I suspect Start is coming next.", "Timer ready. Focus mode looks close."],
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

      case "search-typing":
        expression = state.eye === "pink" ? "cute" : "focused";
        messages = detail.value
          ? [
              "Searching for \"" + detail.value.slice(0, 28) + "\". I’m following the trail.",
              "You have a target. I’m watching the search.",
              repeated ? "Searching again. You’re narrowing it down." : "Specific search detected. Something is clearly on your mind."
            ]
          : ["Search opened. I’m curious what you’re hunting for."];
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
    showThought(message, 1750, true);
  }

  let profileFieldTimer = null;
  let profileFieldReleaseTimer = null;

  function reactToProfileField(detail = {}) {
    if (!state.enabled || state.dragging || state.angerUntil > now()) return;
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

    // Keep the existing pet just to the left of the active field, never on top
    // of the text or select control. Keep it there for as long as the field is active.
    // The pet is 90px wide and positioned by its center, so leave a clear gap
    // between its right edge and the field's left edge.
    const petHalfWidth = 45;
    const fieldGap = 12;
    const targetX = clamp(
      rect.left - petHalfWidth - fieldGap,
      safeX() + 4,
      window.innerWidth - safeX() - 4
    );
    const targetY = clamp(
      rect.top + rect.height / 2,
      safeY().min + 5,
      safeY().max - 5
    );

    state.targetX = targetX;
    state.targetY = targetY;
    state.moveMode = "burst";
    state.moving = true;
    state.sleeping = false;
    state.pauseUntil = 0;

    const dx = targetX - state.x;
    const dy = targetY - state.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const speed = Math.max(220, profile().speed * 2.35);
    state.velocityX = dx / distance * speed;
    state.velocityY = dy / distance * speed;
    character.dataset.moving = "true";

    // Look toward the beginning of the active field while staying outside it.
    setGazeTarget(
      rect.left + Math.min(Math.max(rect.width * 0.15, 12), 80),
      rect.top + rect.height / 2,
      true
    );
    triggerReactionAnimation(field === "name" ? 900 : 650);
    state.nextSleepAt = now() + 10000;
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

    document.addEventListener("submit", (event) => {
      const form = event.target;
      if (form?.id !== "profileForm") return;
      const name = document.getElementById("profileName")?.value?.trim() || "";
      reactToAction("profile-save", { name });
    });

    document.addEventListener("input", (event) => {
      const input = event.target;
      if (!input || !(input instanceof HTMLInputElement)) return;

      if (input.id === "profileName") {
        clearTimeout(state.profileTypingTimer);
        state.profileTypingTimer = setTimeout(() => {
          const value = input.value.trim();
          if (value) reactToAction("profile-typing", { value });
        }, 850);
      }

      const isSearch = input.type === "search" ||
        /search/i.test(input.id || "") ||
        /search/i.test(input.name || "") ||
        /search/i.test(input.placeholder || "") ||
        /search/i.test(input.getAttribute("aria-label") || "");

      if (isSearch) {
        clearTimeout(state.searchTypingTimer);
        state.searchTypingTimer = setTimeout(() => {
          const value = input.value.trim();
          if (value) reactToAction("search-typing", { value });
        }, 700);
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
      state.eye = button.dataset.petEye === "pink" ? "pink" : "cyan";
      character.dataset.eye = state.eye;
      save(KEY.eye, state.eye);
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
    character.setAttribute("aria-expanded", "false");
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

  character.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (event.key === "Enter") {
      const opening = panel.hidden;
      panel.hidden = !opening;
      character.setAttribute("aria-expanded", String(opening));
      if (opening) updateControls();
      return;
    }
    registerTap();
  });

  // The bot itself replaces the separate floating Pet icon. Double-click it to open controls.
  character.setAttribute("aria-controls", "studylabPetPanel");
  character.setAttribute("aria-expanded", "false");
  character.addEventListener("dblclick", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const opening = panel.hidden;
    panel.hidden = !opening;
    character.setAttribute("aria-expanded", String(opening));
    if (opening) updateControls();
  });

  document.addEventListener("studylab:room-theme-change", (event) => {
    if (!state.enabled) return;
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
    showThought(messages[theme] || messages["midnight-blue"], 2100, true);
    character.classList.remove("is-theme-reacting");
    void character.offsetWidth;
    character.classList.add("is-theme-reacting");
    clearTimeout(state.themeReactionTimer);
    state.themeReactionTimer = setTimeout(() => character.classList.remove("is-theme-reacting"), 1250);
    state.sleeping = false;
    state.lastActivity = now();
    state.nextSleepAt = now() + random(10000, 15000);
    state.nextMoveAt = now() + random(180, 420);
    triggerReactionAnimation(1050);
  });

  const rememberPointer = (event) => {
    state.pointerX = event.clientX;
    state.pointerY = event.clientY;
  };

  window.addEventListener("mousemove", rememberPointer, { passive: true });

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
      moveDrag(event);
      return;
    }

    if (pointerDistance >= 2) {
      state.lastActivity = now();
      state.nextSleepAt = now() + random(7000, 10000);
    }

    if (state.enabled && !state.dragging && state.angerUntil <= now() && !state.enableAnimationFrame) {
      setGazeTarget(event.clientX, event.clientY);
      trackContextHover(nearestInteractiveTarget(event.target));
    }

    if (state.sleeping && pointerDistance >= 2) wake();
  }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.enabled && state.sleeping) wake();
  });

  window.addEventListener("resize", () => {
    setPosition(
      clamp(state.x, safeX(), window.innerWidth - safeX()),
      clamp(state.y, safeY().min, safeY().max)
    );
  }, { passive: true });

  let lifeFrame = 0;
  function scheduleLife() {
    if (!lifeFrame && state.enabled && !document.hidden) lifeFrame = requestAnimationFrame(lifeLoop);
  }
  document.addEventListener("visibilitychange", scheduleLife);
  function lifeLoop(timestamp) {
    lifeFrame = 0;
    if (!state.enabled || document.hidden) return;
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

    if (!state.enabled || document.hidden || state.dragging) {
      scheduleLife();
      return;
    }

    const time = now();

    if (state.angerUntil > time) {
      state.gazeTargetX = 0;
      state.gazeTargetY = 0;
      updateAngerEvade(timestamp);
    } else if (state.angerUntil <= time && state.angerLevel > 0) {
      state.angerLevel = 0;
      state.angerUntil = 0;
      character.dataset.danger = "false";
      stopAngerEvade();
      setGazeTarget(state.pointerX, state.pointerY);
    }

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

    if (
      !state.sleeping &&
      time >= state.nextSleepAt &&
      !state.moving &&
      state.angerUntil <= time &&
      !state.enableAnimationFrame
    ) {
      state.sleeping = true;
      state.sleepStartedAt = time;
      stopNormalMove();
      character.dataset.state = "sleeping";
      hideThought();
    }

    scheduleLife();
  }

  character.dataset.eye = state.eye;
  setPosition(state.x, state.y);
  state.nextSleepAt = now() + random(7000, 10000);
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
  async function welcomeKnownStudent() {
    try {
      const account=window.StudyLabAccount;
      if (!account?.ready) return;
      await account.ready;
      const user=account.getUser?.();
      if(!user?.id || user.is_anonymous)return;
      const profile=await account.getProfile().catch(()=>null);
      const displayName=String(profile?.display_name||account.getGoogleName?.()||"Student")
        .trim().replace(/\s+/g," ");
      const name=/^Student\d{4}$/.test(displayName) ? "Student"
        : (displayName.split(" ")[0]||"Student").slice(0,22);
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
          name,visits,lastSeen:time,lastSection:lastSectionId||previous?.lastSection||null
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
        if(!state.enabled || !state.bubbleEnabled || document.hidden) return;
        if(state.sleeping)wake();
        setExpression("happy",1500,true);
        showThought(greeting,3250);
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
    if(!state.enabled || !state.bubbleEnabled || document.hidden)return;
    const target=event.target?.closest?.(
      "[data-room-nav],.sl-nav-link,.home-sidebar a,.home-sidebar button,[data-home-nav],[data-sidebar-nav]"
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
    state.brain.lastTopic=section.slice(0,45);
    setExpression(pick(["curious","focused","happy","alert"]),1050,true);
    showThought(avoidRepeatedThought(matched[1]),1800);
    if(!reducedMotion)triggerReactionAnimation(650);
  }
  document.addEventListener("click",contextSectionReaction,{passive:true});
  window.addEventListener("studylab-profile-updated",event=>{
    // When a student edits their name, use that name on the next greeting.
    if(!event.detail?.display_name)return;
    const id=window.StudyLabAccount?.getUser?.()?.id;
    if(!id)return;
    const key=PET_VISIT_PREFIX+id;
    try{
      const saved=JSON.parse(localStorage.getItem(key)||"null");
      if(saved){
        saved.name=String(event.detail.display_name).trim().split(/\s+/)[0].slice(0,22);
        localStorage.setItem(key,JSON.stringify(saved));
      }
    }catch(_){}
  });
  welcomeKnownStudent();

  scheduleLife();
})();
