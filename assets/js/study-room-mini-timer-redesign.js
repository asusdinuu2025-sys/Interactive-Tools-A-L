/* Part 7: floating mini timer adapter. The main StudyRoomTimer remains authoritative. */
(() => {
  'use strict';
  let toastTimer;
  function showToast(msg) {
    const el = document.getElementById('globalToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  }
  window.showToast = showToast;

  const $ = id => document.getElementById(id);
  const widget = $('miniTimerWidget');
  const handle = $('miniTimerHandle');
  const miniDisplay = $('miniTimerDisplay');
  const miniSubject = $('miniTimerSubject');
  const miniRun = $('miniStartPauseBtn');
  const mainDisplay = $('timerDisplay');
  const mainSubject = $('timerSubjectCaption');
  const mainStart = $('startTimerBtn');
  const mainPause = $('pauseTimerBtn');
  const mainEnd = $('endTimerBtn');
  if (!widget || !handle || !miniDisplay || !miniSubject || !miniRun) return;

  function timerState() {
    try { return window.StudyRoomTimer?.getState?.() || {}; }
    catch (_) { return {}; }
  }
  function syncMiniTimer() {
    if (mainDisplay) miniDisplay.textContent = mainDisplay.textContent.trim() || '00:00:00';
    if (mainSubject) miniSubject.textContent = mainSubject.textContent.trim() || 'Combined Maths';
    const state = timerState();
    const active = Boolean(state.sessionActive);
    const running = Boolean(state.isStudying);
    const control = active ? mainPause : mainStart;
    miniRun.textContent = active && running ? 'Pause' : active ? (mainPause?.textContent.trim() || 'Continue') : 'Start';
    miniRun.disabled = Boolean(control?.disabled);
    miniRun.setAttribute('aria-label', active && running ? 'Pause study timer' : active ? 'Continue study timer' : 'Start study timer');
  }

  /* ================= MINI TIMER TOGGLE & SYNC ================= */
  window.miniToggleRun = () => {
    const state = timerState();
    if (state.sessionActive) mainPause?.click();
    else mainStart?.click();
    syncMiniTimer();
  };

  window.toggleMiniTimer = (forceState) => {
    const show = typeof forceState === 'boolean' ? forceState : widget.classList.contains('hidden');
    widget.classList.toggle('hidden', !show);
    if (show) syncMiniTimer();
  };

  /* Make Mini Timer Draggable */
  (() => {
    let dragging = false, ox = 0, oy = 0;
    const clamp = () => {
      if (!widget || widget.classList.contains('hidden')) return;
      const rect = widget.getBoundingClientRect();
      const left = Math.max(8, Math.min(window.innerWidth - rect.width - 8, rect.left));
      const top = Math.max(8, Math.min(window.innerHeight - rect.height - 8, rect.top));
      widget.style.right = 'auto';
      widget.style.left = left + 'px';
      widget.style.top = top + 'px';
    };
    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      dragging = true;
      const rect = widget.getBoundingClientRect();
      ox = e.clientX - rect.left;
      oy = e.clientY - rect.top;
      widget.style.right = 'auto';
      e.preventDefault();
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      widget.style.left = Math.max(8, Math.min(window.innerWidth - widget.offsetWidth - 8, e.clientX - ox)) + 'px';
      widget.style.top = Math.max(8, Math.min(window.innerHeight - widget.offsetHeight - 8, e.clientY - oy)) + 'px';
    });
    window.addEventListener('mouseup', () => { dragging = false; });
    window.addEventListener('resize', clamp);
  })();

  syncMiniTimer();
  const observer = new MutationObserver(syncMiniTimer);
  [mainDisplay, mainSubject, mainStart, mainPause, mainEnd].filter(Boolean).forEach(node =>
    observer.observe(node, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['disabled','class','style','aria-label']}));
  window.addEventListener('studylab:study-room-timer', syncMiniTimer);
  window.addEventListener('studylab:study-room-pomodoro-state', syncMiniTimer);
  window.addEventListener('studylab:study-room-pomodoro-mode', syncMiniTimer);
  setInterval(syncMiniTimer, 1000);
})();
