/* Additive Pomodoro mode for the existing Study Room session.
   All study credit, attendance, history and rankings continue through the
   original StudyRoomTimer API and Supabase RPCs. Breaks are server-paused. */
(() => {
  "use strict";
  // Build the mode UI even if the realtime timer API is delayed or unavailable.
  // This keeps the selector present on mobile instead of silently removing the whole control.
  const api = window.StudyRoomTimer || null;
  const $ = id => document.getElementById(id);
  const root = document.querySelector("#timerSection");
  if (!root || root.dataset.slPomodoroReady === "true") return;

  const MODE_KEY = "studylab:study-room-timer-mode:v1";
  const STATE_KEY = "studylab:study-room-pomodoro:v1";
  const FOCUS_MS = 25 * 60 * 1000;
  const SHORT_BREAK_MS = 5 * 60 * 1000;
  const LONG_BREAK_MS = 15 * 60 * 1000;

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

  let mode = readMode();
  let phase = "idle";
  let phaseEndsAt = 0;
  let remainingMs = FOCUS_MS;
  let completedFocus = 0;
  let transitionBusy = false;
  let autoPausing = false;
  let autoStarting = false;
  let initialized = false;
  let audioContext = null;
  let soundEnabled = readSoundPreference();
  let savedTarget = null;
  let tickHandle = null;

  function readMode() {
    try { return localStorage.getItem(MODE_KEY) === "pomodoro" ? "pomodoro" : "target"; }
    catch (_) { return "target"; }
  }
  function readSoundPreference() {
    try { return localStorage.getItem("studylab:study-room-timer-sound:v1") !== "off"; }
    catch (_) { return true; }
  }
  function readSavedState() {
    try {
      const value = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
      return value && typeof value === "object" ? value : null;
    } catch (_) { return null; }
  }
  function persist() {
    try {
      const now = Date.now();
      localStorage.setItem(STATE_KEY, JSON.stringify({
        phase, phaseEndsAt, remainingMs, completedFocus,
        controllerOwner: "main", controllerAt: now, updatedAt: now
      }));
    } catch (_) {}
  }
  function setModePreference() {
    try { localStorage.setItem(MODE_KEY, mode); } catch (_) {}
  }

  // MODE_KEY is a durable per-browser preference, not a per-session setting.
  // Restore it on every visit (including later days) and keep the last choice.
  setModePreference();
  function setNotice(message) {
    if (notice) {
      notice.textContent = message;
      notice.style.removeProperty("color");
      notice.style.removeProperty("border-color");
    }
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

  // Prefer server-rendered markup so the selector exists before JavaScript runs.
  // Keep the dynamic fallback for older cached HTML during deployment propagation.
  let modeWrap = root.querySelector(".sl-study-mode");
  if (!modeWrap) {
    modeWrap = document.createElement("div");
    modeWrap.className = "sl-study-mode";
    modeWrap.innerHTML =
      '<div class="sl-study-mode-top"><span class="sl-study-mode-label">STUDY MODE</span><button type="button" class="sl-study-sound" aria-pressed="true"></button></div>' +
      '<div class="sl-study-mode-pills" role="group" aria-label="Study timer mode">' +
        '<button type="button" data-study-mode="target" aria-pressed="true">🎯 Target Time</button>' +
        '<button type="button" data-study-mode="pomodoro" aria-pressed="false">🍅 Pomodoro</button>' +
      '</div>' +
      '<p class="sl-study-mode-note" aria-live="polite"></p>';
    const goalHead = root.querySelector(".room-goal-head");
    if (goalHead) goalHead.insertAdjacentElement("afterend", modeWrap);
  }
  const pomodoroInfo = root.querySelector(".sl-pomodoro-info") || document.createElement("p");
  pomodoroInfo.className = "sl-pomodoro-info";
  pomodoroInfo.textContent = "25 min focus · 5 min break · 15 min long break after 4 focus sessions";
  if (!pomodoroInfo.isConnected) targetControls.insertAdjacentElement("afterend", pomodoroInfo);
  const modeNoteElement = modeWrap.querySelector(".sl-study-mode-note");
  if (modeNoteElement && !modeNoteElement.textContent.trim()) {
    modeNoteElement.textContent = "Choose how you want to track this study session.";
  }

  const modeButtons = [...modeWrap.querySelectorAll("[data-study-mode]")];
  const soundButton = modeWrap.querySelector(".sl-study-sound");
  const modeNote = modeWrap.querySelector(".sl-study-mode-note");
  const originalTargetHeading = targetHeading?.textContent || "Target time";
  const originalTargetHint = targetHint?.textContent || "Choose a target from 1 minute up to 10 hours 59 minutes.";

  function stateNow() {
    try { return api.getState() || {}; } catch (_) { return {}; }
  }
  function isPomodoroBreak() {
    return phase === "short-break" || phase === "long-break";
  }
  function phaseDuration() {
    return phase === "long-break" ? LONG_BREAK_MS :
      phase === "short-break" ? SHORT_BREAK_MS : FOCUS_MS;
  }
  function remainingSeconds() {
    if (phase === "focus-paused") return Math.ceil(Math.max(0, remainingMs) / 1000);
    if (!phaseEndsAt) return Math.ceil(Math.max(0, remainingMs) / 1000);
    return Math.ceil(Math.max(0, phaseEndsAt - Date.now()) / 1000);
  }
  function fmtCountdown(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return String(minutes).padStart(2, "0") + ":" + String(rest).padStart(2, "0");
  }
  function renderMode() {
    root.dataset.slTimerMode = mode;
    modeButtons.forEach(button => {
      const active = button.dataset.studyMode === mode;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = Boolean(stateNow().sessionActive);
    });
    soundButton.textContent = soundEnabled ? "♪ Sound on" : "♪ Sound off";
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    soundButton.title = "Toggle timer completion sound";
    targetControls.hidden = mode === "pomodoro";
    targetControls.setAttribute("aria-hidden", String(mode === "pomodoro"));
    pomodoroInfo.hidden = mode !== "pomodoro";
    if (targetHeading) targetHeading.textContent = mode === "pomodoro" ? "Pomodoro session" : originalTargetHeading;
    if (targetHint) targetHint.textContent = mode === "pomodoro"
      ? "25-minute focus sessions with automatic breaks. Break time is not counted as study time."
      : originalTargetHint;
    modeNote.textContent = stateNow().sessionActive
      ? "End the current session before switching timer modes."
      : mode === "pomodoro"
        ? "Your study time, progress, attendance and rankings still use the same Study Room."
        : "Choose a target and study as usual.";
    if (mode === "pomodoro" && !stateNow().sessionActive) {
      targetHours.value = "10";
      targetMinutes.value = "59";
    } else if (mode === "target" && !stateNow().sessionActive) {
      targetHours.value = savedTarget ? savedTarget.hours : "";
      targetMinutes.value = savedTarget ? savedTarget.minutes : "";
    }
  }
  function setMode(next) {
    const state = stateNow();
    if (state.sessionActive || (next !== "target" && next !== "pomodoro") || next === mode) return;
    if (mode === "target") savedTarget = { hours: targetHours.value, minutes: targetMinutes.value };
    mode = next;
    setModePreference();
    window.dispatchEvent(new CustomEvent("studylab:study-room-pomodoro-mode", {detail:{mode}}));
    if (mode === "pomodoro") {
      targetHours.value = "10";
      targetMinutes.value = "59";
      phase = "idle";
      phaseEndsAt = 0;
      remainingMs = FOCUS_MS;
      completedFocus = 0;
      persist();
    } else {
      phase = "idle";
      phaseEndsAt = 0;
      remainingMs = FOCUS_MS;
    }
    renderMode();
    render();
  }
  modeButtons.forEach(button => button.addEventListener("click", () => setMode(button.dataset.studyMode)));
  soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    try { localStorage.setItem("studylab:study-room-timer-sound:v1", soundEnabled ? "on" : "off"); } catch (_) {}
    if (soundEnabled) unlockAudio();
    renderMode();
  });

  function beginFocus(duration = FOCUS_MS) {
    phase = "focus";
    remainingMs = duration;
    phaseEndsAt = Date.now() + duration;
    persist();
    render();
  }
  function beginBreak() {
    const duration = completedFocus > 0 && completedFocus % 4 === 0 ? LONG_BREAK_MS : SHORT_BREAK_MS;
    phase = duration === LONG_BREAK_MS ? "long-break" : "short-break";
    remainingMs = duration;
    phaseEndsAt = Date.now() + duration;
    persist();
    render();
  }
  async function completeFocus() {
    if (transitionBusy || phase !== "focus") return;
    transitionBusy = true;
    autoPausing = true;
    try {
      await api.pause();
      const latest = stateNow();
      if (latest.isStudying) {
        phaseEndsAt = Date.now() + 5000;
        persist();
        setNotice("Pomodoro is waiting for the Study Room to pause. Retrying shortly…");
        return;
      }
      completedFocus += 1;
      beginBreak();
      playChime();
      setNotice(completedFocus % 4 === 0
        ? "Focus session complete. Time for a 15-minute long break."
        : "Focus session complete. Time for a 5-minute break.");
    } finally {
      autoPausing = false;
      transitionBusy = false;
    }
  }
  async function completeBreak() {
    if (transitionBusy || !isPomodoroBreak()) return;
    transitionBusy = true;
    autoStarting = true;
    try {
      await api.start();
      const latest = stateNow();
      if (!latest.isStudying) {
        phaseEndsAt = Date.now() + 5000;
        persist();
        setNotice("Pomodoro is waiting for the Study Room to resume. Retrying shortly…");
        return;
      }
      beginFocus();
      playChime();
      setNotice("Break complete. Your next focus session has started.");
    } finally {
      autoStarting = false;
      transitionBusy = false;
    }
  }
  function render() {
    if (mode !== "pomodoro") return;
    const state = stateNow();
    const remaining = remainingSeconds();
    const duration = phaseDuration();
    const progress = phase === "idle" ? 0 :
      phase === "focus-paused" ? Math.max(0, 1 - remaining / 1500) :
      Math.max(0, Math.min(1, 1 - remaining / Math.max(1, duration / 1000)));
    if (goalBar) goalBar.style.width = Math.round(progress * 100) + "%";
    if (goalText) {
      if (phase === "idle") goalText.textContent = "Ready for focus · 25 minutes";
      else if (phase === "focus" || phase === "focus-paused") goalText.textContent = "Focus cycle " + (completedFocus + 1) + " · " + (completedFocus % 4 + 1) + "/4";
      else goalText.textContent = (phase === "long-break" ? "Long break" : "Short break") + " · Next focus " + (completedFocus + 1);
    }
    if (phase === "idle") {
      timer.textContent = "25:00";
      label.textContent = "Ready · Start to begin your focus session";
    } else if (phase === "focus-paused") {
      timer.textContent = fmtCountdown(remaining);
      label.textContent = "Focus paused · press Continue to resume";
    } else if (phase === "focus") {
      timer.textContent = fmtCountdown(remaining);
      label.textContent = "Focus session · Cycle " + (completedFocus + 1);
    } else {
      timer.textContent = fmtCountdown(remaining);
      label.textContent = (phase === "long-break" ? "Long break" : "Short break") + " · Relax before your next focus session";
    }
    if (!state.sessionActive && phase !== "idle") resetPomodoro();
  }
  function resetPomodoro() {
    phase = "idle";
    phaseEndsAt = 0;
    remainingMs = FOCUS_MS;
    completedFocus = 0;
    persist();
    render();
  }
  let lastControllerTouch = 0;
  function anotherPomodoroControllerIsActive() {
    const saved = readSavedState();
    return Boolean(saved?.controllerOwner && saved.controllerOwner !== "main" &&
      Date.now() - Number(saved.controllerAt || 0) < 3500);
  }
  function tick() {
    if (mode !== "pomodoro") return;
    const saved = readSavedState();
    if (saved?.controllerOwner === "standalone") {
      phase = saved.phase || phase;
      phaseEndsAt = Number(saved.phaseEndsAt) || 0;
      remainingMs = Number(saved.remainingMs) || remainingMs;
      completedFocus = Math.max(0, Number(saved.completedFocus) || 0);
    }
    if (anotherPomodoroControllerIsActive()) { render(); return; }
    if (Date.now() - lastControllerTouch >= 1000) {
      lastControllerTouch = Date.now();
      persist();
    }
    const state = stateNow();
    if (!state.sessionActive) {
      if (phase !== "idle") resetPomodoro();
      else render();
      return;
    }
    if (phase === "focus" && phaseEndsAt && Date.now() >= phaseEndsAt) {
      void completeFocus();
      return;
    }
    if (isPomodoroBreak() && phaseEndsAt && Date.now() >= phaseEndsAt) {
      void completeBreak();
      return;
    }
    render();
  }

  function onTimerState(event) {
    const state = event.detail || stateNow();
    if (mode === "pomodoro") {
      if (!initialized) {
        initialized = true;
        if (state.sessionActive) {
          const saved = readSavedState();
          if (saved && ["focus","focus-paused","short-break","long-break"].includes(saved.phase)) {
            phase = saved.phase;
            phaseEndsAt = Number(saved.phaseEndsAt) || 0;
            remainingMs = Number(saved.remainingMs) || FOCUS_MS;
            completedFocus = Math.max(0, Number(saved.completedFocus) || 0);
            if (phase === "focus" && !state.isStudying) {
              if (phaseEndsAt && phaseEndsAt <= Date.now()) {
                completedFocus += 1;
                beginBreak();
                playChime();
              } else {
                remainingMs = Math.max(0, phaseEndsAt ? phaseEndsAt - Date.now() : remainingMs);
                phase = "focus-paused";
                phaseEndsAt = 0;
              }
            } else if (phase === "focus-paused" && state.isStudying) {
              phaseEndsAt = Date.now() + remainingMs;
              phase = "focus";
            } else if (isPomodoroBreak() && state.isStudying) {
              beginFocus();
            }
          } else if (state.isStudying) {
            beginFocus();
          } else {
            phase = "focus-paused";
            remainingMs = FOCUS_MS;
            phaseEndsAt = 0;
            persist();
          }
        }
      } else if (!state.sessionActive) {
        resetPomodoro();
      } else if (state.isStudying && phase === "idle" && !autoStarting) {
        beginFocus();
      } else if (state.isStudying && phase === "focus-paused" && !autoStarting) {
        phase = "focus";
        phaseEndsAt = Date.now() + Math.max(0, remainingMs);
        persist();
      } else if (state.isStudying && isPomodoroBreak() && !autoStarting) {
        // A manual Continue during a break skips the remaining break.
        beginFocus();
      } else if (!state.isStudying && phase === "focus" && !autoPausing) {
        remainingMs = Math.max(0, phaseEndsAt - Date.now());
        phaseEndsAt = 0;
        phase = "focus-paused";
        persist();
      }
      renderMode();
      render();
    } else {
      renderMode();
    }
  }

  // Capture the user's manual Pause/Continue before the original Study Room
  // handler runs, preserving the remaining focus time without touching its RPCs.
  pause.addEventListener("click", () => {
    unlockAudio();
    if (mode !== "pomodoro" || transitionBusy) return;
    const state = stateNow();
    if (state.isStudying && phase === "focus") {
      remainingMs = Math.max(0, phaseEndsAt - Date.now());
      phase = "focus-paused";
      phaseEndsAt = 0;
      persist();
      render();
    }
  }, true);
  join.addEventListener("click", () => {
    unlockAudio();
    if (mode === "pomodoro" && !stateNow().sessionActive) {
      targetHours.value = "10";
      targetMinutes.value = "59";
      phase = "idle";
      remainingMs = FOCUS_MS;
      persist();
    }
  }, true);
  end?.addEventListener("click", unlockAudio, true);
  join.addEventListener("click", unlockAudio, true);
  document.addEventListener("click", event => {
    if (event.target?.closest?.("#joinStudy,#pauseStudy,#leaveStudy,#slMiniTimerLauncher,.sl-mini-timer-panel [data-action]")) unlockAudio();
  }, true);

  window.addEventListener("studylab:study-room-timer", onTimerState);
  window.addEventListener("studylab:study-room-goal-celebration", () => {
    if (mode === "target") playChime();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });

  function getDisplayState(state) {
    if (mode !== "pomodoro") return state;
    const seconds = phase === "idle" ? 25 * 60 : remainingSeconds();
    const description = phase === "focus" || phase === "focus-paused"
      ? "Pomodoro focus" : isPomodoroBreak() ? "Pomodoro break" : "Pomodoro ready";
    return {
      ...state,
      displaySeconds: seconds,
      displayStatus: description
    };
  }
  window.StudyRoomPomodoro = Object.freeze({ getDisplayState, getMode: () => mode });
  window.dispatchEvent(new CustomEvent("studylab:study-room-pomodoro-mode", {detail:{mode}}));

  renderMode();
  onTimerState({detail:stateNow()});
  tickHandle = setInterval(tick, 250);
  window.addEventListener("pagehide", event => {
    setModePreference();
    if (!event.persisted && tickHandle) clearInterval(tickHandle);
  }, {once:true});
})();
