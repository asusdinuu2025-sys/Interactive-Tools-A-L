/* Server-authoritative Pomodoro UI.
   The database owns deadlines and transitions; this file only renders state,
   requests explicit user actions, and plays sounds when a device is available. */
(() => {
  "use strict";
  const api = window.StudyRoomTimer || null;
  const $ = id => document.getElementById(id);
  const root = document.querySelector("#timerSection");
  if (!root || root.dataset.slPomodoroReady === "true") return;

  const MODE_KEY = "studylab:study-room-timer-mode:v1";
  const CYCLE_KEY = "studylab:study-room-pomodoro-cycles:v1";
  const SOUND_KEY = "studylab:study-room-timer-sound:v1";
  const FOCUS_SECONDS = 1500;
  const BREAK_SECONDS = 300;

  const timer = $("sessionTimer");
  const label = $("sessionLabel");
  const join = $("joinStudy");
  const pause = $("pauseStudy");
  const end = $("leaveStudy");
  const targetHours = $("targetHours");
  const targetMinutes = $("targetMinutes");
  const targetHint = $("targetTimeHint");
  const targetControls = root.querySelector(".room-target-controls");
  const targetHeading = root.querySelector(".room-goal-head .room-field-label");
  const goalBar = $("goalProgressBar");
  const goalText = $("goalProgressText");
  const notice = $("roomNotice");
  if (!timer || !label || !join || !pause || !targetControls || !targetHours || !targetMinutes) return;
  root.dataset.slPomodoroReady = "true";

  const read = (key, fallback) => {
    try { const value = localStorage.getItem(key); return value == null ? fallback : value; }
    catch (_) { return fallback; }
  };
  const write = (key, value) => { try { localStorage.setItem(key, String(value)); } catch (_) {} };
  let mode = read(MODE_KEY, "target") === "pomodoro" ? "pomodoro" : "target";
  let cycles = Math.max(1, Math.min(10, Number(read(CYCLE_KEY, "1")) || 1));
  let soundEnabled = read(SOUND_KEY, "on") !== "off";
  let audioContext = null;
  let serverState = api?.getPomodoroState?.() || null;
  let savedTarget = null;
  let lastSignature = "";
  let pollHandle = null;

  function setNotice(message) {
    if (!notice) return;
    notice.textContent = message;
    notice.style.removeProperty("color");
    notice.style.removeProperty("border-color");
  }
  function unlockAudio() {
    if (!soundEnabled) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      if (!audioContext) audioContext = new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
    } catch (_) {}
  }
  function playChime() {
    if (!soundEnabled || !audioContext || audioContext.state !== "running") return;
    try {
      const now = audioContext.currentTime;
      [659.25, 880].forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const start = now + index * 0.16;
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.045, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.21);
      });
    } catch (_) {}
  }
  function modeMarkup() {
    let wrap = root.querySelector(".sl-study-mode");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "sl-study-mode";
      wrap.innerHTML =
        '<div class="sl-study-mode-top"><span class="sl-study-mode-label">STUDY MODE</span><button type="button" class="sl-study-sound" aria-pressed="true"></button></div>' +
        '<div class="sl-study-mode-pills" role="group" aria-label="Study timer mode">' +
        '<button type="button" data-study-mode="target" aria-pressed="true">🎯 Target Time</button>' +
        '<button type="button" data-study-mode="pomodoro" aria-pressed="false">🍅 Pomodoro</button></div>' +
        '<p class="sl-study-mode-note" aria-live="polite"></p>';
      const head = root.querySelector(".room-goal-head");
      if (head) head.insertAdjacentElement("afterend", wrap);
    }
    return wrap;
  }
  const modeWrap = modeMarkup();
  const modeButtons = [...modeWrap.querySelectorAll("[data-study-mode]")];
  const soundButton = modeWrap.querySelector(".sl-study-sound");
  const modeNote = modeWrap.querySelector(".sl-study-mode-note");
  if (modeNote && !modeNote.textContent.trim()) modeNote.textContent = "Choose how you want to track this study session.";

  let info = root.querySelector(".sl-pomodoro-info");
  if (!info) {
    info = document.createElement("div");
    info.className = "sl-pomodoro-info";
    targetControls.insertAdjacentElement("afterend", info);
  }
  info.replaceChildren();
  const infoText = document.createElement("p");
  infoText.className = "sl-pomodoro-description";
  infoText.textContent = "25 min focus · 5 min break · automatic server-controlled cycles";
  const cycleLabel = document.createElement("label");
  cycleLabel.className = "sl-pomodoro-cycle-control";
  cycleLabel.append(document.createTextNode("Focus cycles"));
  const cycleSelect = document.createElement("select");
  cycleSelect.className = "sl-pomodoro-cycle-select";
  cycleSelect.setAttribute("aria-label", "Number of Pomodoro focus cycles");
  for (let i = 1; i <= 10; i++) {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = String(i) + (i === 1 ? " cycle" : " cycles");
    cycleSelect.append(option);
  }
  cycleSelect.value = String(cycles);
  cycleSelect.addEventListener("change", () => {
    cycles = Math.max(1, Math.min(10, Number(cycleSelect.value) || 1));
    write(CYCLE_KEY, cycles);
    render();
  });
  cycleLabel.append(cycleSelect);
  info.append(infoText, cycleLabel);

  const originalTargetHeading = targetHeading?.textContent || "Target time";
  const originalTargetHint = targetHint?.textContent || "Choose a target from 1 minute up to 10 hours 59 minutes.";
  function stateNow() { try { return api?.getState?.() || {}; } catch (_) { return {}; } }
  function getPhase() {
    const p = serverState?.phase;
    return ["focus","break","focus_paused","complete"].includes(p) ? p : "idle";
  }
  function secondsLeft() {
    const phase = getPhase();
    if (phase === "focus_paused") return Math.max(0, Number(serverState?.paused_remaining_seconds) || 0);
    if (phase === "focus" || phase === "break") {
      const endAt = Date.parse(serverState?.phase_ends_at || "");
      if (Number.isFinite(endAt)) return Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      return phase === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
    }
    return FOCUS_SECONDS;
  }
  function format(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    return String(Math.floor(total / 60)).padStart(2, "0") + ":" + String(total % 60).padStart(2, "0");
  }
  function applyServerState(next, initial = false) {
    if (!next || typeof next !== "object") return;
    const previous = serverState;
    serverState = next;
    const oldPhase = previous?.phase;
    const newPhase = getPhase();
    if (!initial && oldPhase && oldPhase !== newPhase) {
      if ((oldPhase === "focus" && (newPhase === "break" || newPhase === "complete")) ||
          (oldPhase === "break" && newPhase === "focus")) playChime();
    }
    render();
  }
  function renderMode() {
    root.dataset.slTimerMode = mode;
    const active = Boolean(stateNow().sessionActive);
    modeButtons.forEach(button => {
      const selected = button.dataset.studyMode === mode;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.disabled = active;
    });
    if (soundButton) {
      soundButton.textContent = soundEnabled ? "♪ Sound on" : "♪ Sound off";
      soundButton.setAttribute("aria-pressed", String(soundEnabled));
      soundButton.title = "Toggle timer completion sound";
    }
    targetControls.hidden = mode === "pomodoro";
    targetControls.setAttribute("aria-hidden", String(mode === "pomodoro"));
    info.hidden = mode !== "pomodoro";
    if (targetHeading) targetHeading.textContent = mode === "pomodoro" ? "Pomodoro session" : originalTargetHeading;
    if (targetHint) targetHint.textContent = mode === "pomodoro"
      ? "Each focus cycle lasts 25 minutes. Breaks are 5 minutes and are not counted as study time."
      : originalTargetHint;
    if (modeNote) modeNote.textContent = active
      ? "End the current session before switching timer modes."
      : mode === "pomodoro"
        ? "The server controls the schedule, including while your device is offline."
        : "Choose a target and study as usual.";
    cycleSelect.disabled = active;
    if (mode === "pomodoro" && !active) {
      targetHours.value = "10";
      targetMinutes.value = "59";
    } else if (mode === "target" && !active) {
      targetHours.value = savedTarget ? savedTarget.hours : "";
      targetMinutes.value = savedTarget ? savedTarget.minutes : "";
    }
  }
  function setMode(next) {
    if (stateNow().sessionActive || !["target","pomodoro"].includes(next) || next === mode) return;
    if (mode === "target") savedTarget = {hours:targetHours.value,minutes:targetMinutes.value};
    mode = next;
    write(MODE_KEY, mode);
    window.dispatchEvent(new CustomEvent("studylab:study-room-pomodoro-mode", {detail:{mode}}));
    renderMode();
    render();
  }
  modeButtons.forEach(button => button.addEventListener("click", () => setMode(button.dataset.studyMode)));
  soundButton?.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    write(SOUND_KEY, soundEnabled ? "on" : "off");
    if (soundEnabled) unlockAudio();
    renderMode();
  });
  join.addEventListener("click", unlockAudio, true);
  pause.addEventListener("click", unlockAudio, true);
  end?.addEventListener("click", unlockAudio, true);

  function render() {
    if (mode !== "pomodoro") {
      renderMode();
      return;
    }
    const phase = getPhase();
    const remaining = secondsLeft();
    const completed = Math.max(0, Number(serverState?.completed_cycles) || 0);
    const total = Math.max(1, Math.min(10, Number(serverState?.cycle_count) || cycles));
    const duration = phase === "break" ? BREAK_SECONDS : FOCUS_SECONDS;
    const elapsed = phase === "complete" ? FOCUS_SECONDS :
      phase === "idle" ? 0 : Math.max(0, Math.min(duration, duration - remaining));
    const progress = phase === "complete" ? 100 : Math.round(elapsed / duration * 100);
    if (goalBar) goalBar.style.width = progress + "%";
    if (goalText) {
      const unit = phase === "break" ? "5m" : "25m";
      const done = phase === "complete" ? "25m" : Math.floor(elapsed / 60) + "m";
      goalText.textContent = done + " / " + unit + " · " + progress + "%";
    }

    if (phase === "idle") {
      timer.textContent = "25:00";
      label.textContent = "Ready · Start to begin your focus session";
    } else if (phase === "focus_paused") {
      timer.textContent = format(remaining);
      label.textContent = "Focus paused · Cycle " + Math.min(total, completed + 1) + " of " + total;
    } else if (phase === "focus") {
      timer.textContent = format(remaining);
      label.textContent = "Focus cycle " + Math.min(total, completed + 1) + " of " + total;
    } else if (phase === "break") {
      timer.textContent = format(remaining);
      label.textContent = "5-minute break · " + completed + " of " + total + " focus cycles completed";
    } else {
      timer.textContent = "25:00";
      label.textContent = total + " focus cycle" + (total === 1 ? "" : "s") + " complete · Press Start for another run";
    }

    const state = stateNow();
    const isRunning = phase === "focus" && Boolean(state.isStudying);
    if (phase === "break") {
      join.disabled = true;
      pause.disabled = true;
      pause.textContent = "Break";
    } else if (phase === "focus") {
      join.disabled = true;
      pause.disabled = !state.sessionActive;
      pause.textContent = "Pause";
    } else if (phase === "focus_paused") {
      join.disabled = false;
      join.textContent = "Continue focus";
      pause.disabled = true;
    } else if (phase === "complete") {
      join.disabled = false;
      join.textContent = "Start";
      pause.disabled = true;
    } else {
      join.disabled = Boolean(state.sessionActive);
      join.textContent = "Start";
      pause.disabled = true;
    }
    if (end) end.disabled = !state.sessionActive;
    if (!isRunning && phase === "focus" && remaining === 0 && api?.refreshPomodoroState) {
      void api.refreshPomodoroState();
    }
  }
  async function refresh() {
    if (mode !== "pomodoro" || !api?.refreshPomodoroState) return;
    const next = await api.refreshPomodoroState();
    if (next) applyServerState(next);
  }
  function onTimerState(event) {
    const next = event.detail?.pomodoro || api?.getPomodoroState?.();
    if (next) applyServerState(next);
    else render();
  }
  window.addEventListener("studylab:study-room-pomodoro-state", event => applyServerState(event.detail));
  window.addEventListener("studylab:study-room-timer", onTimerState);
  window.addEventListener("studylab:study-room-pomodoro-mode", event => {
    if (event.detail?.mode) mode = event.detail.mode;
    renderMode();
    render();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void refresh();
  });
  renderMode();
  if (api?.getPomodoroState?.()) applyServerState(api.getPomodoroState(), true);
  else render();
  if (pollHandle) clearInterval(pollHandle);
  pollHandle = setInterval(() => {
    render();
    if (!document.hidden && mode === "pomodoro") void refresh();
  }, 1000);
  window.addEventListener("pagehide", () => {
    write(MODE_KEY, mode);
    write(CYCLE_KEY, cycles);
    if (pollHandle) clearInterval(pollHandle);
  }, {once:true});
  window.StudyRoomPomodoro = Object.freeze({
    getMode: () => mode,
    getCycleCount: () => cycles,
    getServerState: () => serverState
  });
})();