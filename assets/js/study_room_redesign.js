/* ==========================================================================
   StudyLab Live Study Room — Complete A-to-Z Redesign Controller
   Version: 20261228-redesign-v1
   Connects the redesigned shell (view-switching rail, sticky compact header
   ticker, circular arc timer, Timer-view workspace placement) to the REAL
   StudyLab scripts without altering Supabase/RPC/auth/timer logic.
   ========================================================================== */
(() => {
  'use strict';

  const isPhone = () => document.documentElement.hasAttribute('data-sl-phone');
  const VIEWS = {
    timer: 'timerSection',
    tracker: 'slLocalStudyAnalytics',
    ranks: 'leaderboardSection',
    preparation: 'slPreparationPanel',
    streaks: 'slStreakPanel'
  };
  const HASH_TO_VIEW = {
    '#timerSection': 'timer',
    '#slLocalStudyAnalytics': 'tracker',
    '#slStudyWorkspace': 'timer',
    '#leaderboardSection': 'ranks',
    '#slPreparationPanel': 'preparation',
    '#slStreakPanel': 'streaks'
  };

  function setView(viewName, updateHash = true) {
    if (isPhone()) return;
    const valid = VIEWS[viewName] ? viewName : 'timer';
    const body = document.body;
    if (!body) return;
    body.dataset.slView = valid;

    // Keep sidebar rail active states in sync
    document.querySelectorAll('aside.sl-room-nav .sl-nav-link[data-room-nav]').forEach(link => {
      link.classList.toggle('active', link.dataset.roomNav === valid);
    });

    // Ensure dynamically mounted 3A Prep panel is unhidden when user opens it
    const targetId = VIEWS[valid];
    const targetEl = document.getElementById(targetId);
    if (valid === 'preparation' && targetEl) {
      targetEl.hidden = false;
    }

    if (updateHash && history.replaceState) {
      const nextHash = '#' + targetId;
      if (location.hash !== nextHash) {
        history.replaceState(null, '', nextHash);
      }
    }

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function initViewNavigation() {
    if (isPhone()) return;
    const initial = HASH_TO_VIEW[location.hash] || 'timer';
    setView(initial, false);

    // Capture phase so analytics.js IntersectionObserver/scrollIntoView doesn't hijack view switching
    document.addEventListener('click', (event) => {
      if (isPhone()) return;
      const navLink = event.target.closest?.('aside.sl-room-nav .sl-nav-link[data-room-nav]');
      if (navLink) {
        const view = navLink.dataset.roomNav;
        if (VIEWS[view]) {
          event.preventDefault();
          event.stopPropagation();
          setView(view, true);
        }
        return;
      }
      const rankJump = event.target.closest?.('[data-sl-jump-view]');
      if (rankJump) {
        const view = rankJump.dataset.slJumpView;
        if (VIEWS[view]) {
          event.preventDefault();
          setView(view, true);
        }
      }
    }, true);

    window.addEventListener('hashchange', () => {
      if (isPhone()) return;
      const view = HASH_TO_VIEW[location.hash];
      if (view) setView(view, false);
    });
  }

  /* ================= MIRROR 4 LIVE METRICS INTO HEADER TICKER ================= */
  function initTickerMirror() {
    const pairs = [
      ['activeCount', ['slTickerActive', 'slMobileActive']],
      ['weeklyHours', ['slTickerWeekly', 'slMobileWeekly']],
      ['yourStatus', ['slTickerStatus', 'slMobileStatus']],
      ['yourRank', ['slTickerRank', 'slMobileRank']]
    ];

    const syncOne = (sourceId, targetIds) => {
      const src = document.getElementById(sourceId);
      if (!src) return;
      const text = (src.textContent || '—').trim();
      targetIds.forEach(tid => {
        const target = document.getElementById(tid);
        if (target && target.textContent !== text) {
          target.textContent = text;
          if (sourceId === 'yourStatus') {
            const lower = text.toLowerCase();
            target.style.color = lower.includes('studying') && !lower.includes('not')
              ? 'var(--sl-success)'
              : lower.includes('paused')
                ? 'var(--sl-warning)'
                : 'var(--sl-muted)';
          }
        }
      });
    };

    pairs.forEach(([sourceId, targetIds]) => {
      const src = document.getElementById(sourceId);
      if (!src) return;
      syncOne(sourceId, targetIds);
      const obs = new MutationObserver(() => syncOne(sourceId, targetIds));
      obs.observe(src, { childList: true, characterData: true, subtree: true });
    });
  }

  /* ================= CIRCULAR ARC TIMER SYNC ================= */
  function initCircularArc() {
    const arc = document.getElementById('slTimerArc');
    const bar = document.getElementById('goalProgressBar');
    if (!arc || !bar) return;
    const CIRC = 326.7256;

    const updateArc = () => {
      const raw = (bar.style.width || '').trim();
      let pct = 0;
      if (raw.endsWith('%')) {
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed)) pct = Math.max(0, Math.min(100, parsed)) / 100;
      }
      arc.style.strokeDashoffset = String(CIRC * (1 - pct));
    };

    updateArc();
    const obs = new MutationObserver(updateArc);
    obs.observe(bar, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('studylab:study-room-timer', updateArc);
  }

  /* ================= MOVE REAL WORKSPACE INTO TIMER VIEW ================= */
  function initWorkspaceSlot() {
    if (isPhone()) return;
    const slot = document.getElementById('slWorkspaceSlot');
    if (!slot) return;

    const place = () => {
      const ws = document.getElementById('slStudyWorkspace');
      if (!ws) return false;
      if (ws.parentElement !== slot) {
        slot.appendChild(ws);
      }
      return true;
    };

    if (place()) return;
    const obs = new MutationObserver(() => {
      if (place()) obs.disconnect();
    });
    obs.observe(document.body, { childList: true, subtree: true });
    // Safety stop after 15s
    setTimeout(() => obs.disconnect(), 15000);
  }

  /* ================= SYNC MODE TO <html> FOR CSS CONSISTENCY ================= */
  function initModeSync() {
    document.addEventListener('studylab:room-mode-change', (event) => {
      const effective = event?.detail?.effective;
      if (effective === 'light' || effective === 'dark') {
        document.documentElement.dataset.theme = effective;
      }
    });
  }

  /* ================= PRESERVE EXISTING SESSION CONTROL LABELS ================= */
  function syncSubjectCaption() {
    const select = document.getElementById('studySubject');
    const label = document.getElementById('sessionLabel');
    if (!select || !label) return;
    // Let study-room-realtime.js own #sessionLabel; we only ensure wrapping stays neat.
  }

  function init() {
    initViewNavigation();
    initTickerMirror();
    initCircularArc();
    initWorkspaceSlot();
    initModeSync();
    syncSubjectCaption();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();