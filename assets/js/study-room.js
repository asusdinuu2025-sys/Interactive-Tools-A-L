/* ==========================================================================
   StudyLab Live Study Room — Complete A-to-Z Redesign Controller
   Version: 20261228-redesign-v3
   - Exact Light / Dark / System mode, 8 themes, and Doodles logic from
     design-referencelive-study-room.html (replaces old theme/mode/doodle JS).
   - Connects the redesigned shell (view-switching rail, sticky compact header
     ticker, circular arc timer, Timer-view workspace placement) to the REAL
     StudyLab scripts without altering Supabase/RPC/auth/timer logic.
   ========================================================================== */
(() => {
  'use strict';

  const isPhone = () => document.documentElement.hasAttribute('data-sl-phone');

  const STORAGE_KEYS = {
    mode: 'sl-rd-mode',
    theme: 'sl-rd-theme',
    doodles: 'sl-rd-doodles'
  };

  const VALID_MODES = ['light', 'dark', 'system'];
  const VALID_THEMES = ['charcoal', 'mint', 'midnight', 'pinky', 'forest', 'lavender', 'sand', 'ocean'];
  const LEGACY_THEME_MAP = {
    charcoal: 'charcoal',
    mint: 'mint',
    midnight: 'midnight-blue',
    pinky: 'pinky',
    forest: 'forest-green',
    lavender: 'lavender',
    sand: 'warm-sand',
    ocean: 'ocean'
  };

  const safeRead = (key) => {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  };
  const safeWrite = (key, value) => {
    try { localStorage.setItem(key, value); } catch (_) {}
  };

  /* ================= EXACT MODE / THEME / DOODLES LOGIC ================= */
  function initThemeAndMode() {
    const html = document.documentElement;
    const body = document.body;
    const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    let currentModeChoice = safeRead(STORAGE_KEYS.mode);
    if (!VALID_MODES.includes(currentModeChoice)) currentModeChoice = 'dark';

    let currentTheme = safeRead(STORAGE_KEYS.theme);
    if (!VALID_THEMES.includes(currentTheme)) currentTheme = 'charcoal';

    let currentDoodles = safeRead(STORAGE_KEYS.doodles);
    if (currentDoodles !== 'on' && currentDoodles !== 'off') currentDoodles = 'on';

    function applyMode(choice) {
      const validChoice = VALID_MODES.includes(choice) ? choice : 'dark';
      currentModeChoice = validChoice;
      safeWrite(STORAGE_KEYS.mode, validChoice);

      document.querySelectorAll('#modeSwitchGroup .mode-btn').forEach((b) => {
        const active = b.dataset.modeChoice === validChoice;
        b.classList.toggle('tab-pill', active);
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
        b.style.color = active ? '' : 'var(--muted)';
      });

      const effective = validChoice === 'system'
        ? (mq && mq.matches ? 'dark' : 'light')
        : validChoice;

      html.dataset.mode = effective;
      html.dataset.theme = effective; // keep child widgets (chat, main, xp) in sync
      html.dataset.themeMode = validChoice;
      if (body) {
        body.dataset.roomMode = effective;
        body.dataset.roomModeChoice = validChoice;
      }

      document.dispatchEvent(new CustomEvent('studylab:room-mode-change', {
        detail: { choice: validChoice, effective }
      }));
    }

    function applyTheme(theme) {
      const validTheme = VALID_THEMES.includes(theme) ? theme : 'charcoal';
      currentTheme = validTheme;
      safeWrite(STORAGE_KEYS.theme, validTheme);

      html.dataset.slRdTheme = validTheme;
      if (body) {
        body.dataset.roomTheme = LEGACY_THEME_MAP[validTheme] || validTheme;
      }

      const select = document.getElementById('themeSelect');
      if (select && select.value !== validTheme) {
        select.value = validTheme;
      }
    }

    function applyDoodles(state) {
      const next = state === 'off' ? 'off' : 'on';
      currentDoodles = next;
      safeWrite(STORAGE_KEYS.doodles, next);

      html.dataset.doodles = next;
      if (body) body.dataset.roomDoodles = next;

      const label = document.getElementById('doodlesLabel');
      if (label) label.textContent = next === 'on' ? 'On' : 'Off';
      const btn = document.getElementById('doodlesBtn');
      if (btn) btn.setAttribute('aria-pressed', next === 'on' ? 'true' : 'false');
    }

    // Bind exact controls from design-referencelive-study-room.html
    document.querySelectorAll('#modeSwitchGroup .mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyMode(btn.dataset.modeChoice));
    });

    const themeSelect = document.getElementById('themeSelect');
    if (themeSelect) {
      themeSelect.addEventListener('change', (e) => applyTheme(e.target.value));
    }

    const doodlesBtn = document.getElementById('doodlesBtn');
    if (doodlesBtn) {
      doodlesBtn.addEventListener('click', () => {
        applyDoodles(html.dataset.doodles === 'on' ? 'off' : 'on');
      });
    }

    if (mq) {
      const onSystemChange = () => {
        if (currentModeChoice === 'system') applyMode('system');
      };
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onSystemChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onSystemChange);
    }

    // Apply initial state immediately
    applyTheme(currentTheme);
    applyMode(currentModeChoice);
    applyDoodles(currentDoodles);
  }

  /* ================= VIEW NAVIGATION ================= */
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

    document.querySelectorAll('aside.sl-room-nav .sl-nav-link[data-room-nav]').forEach((link) => {
      link.classList.toggle('active', link.dataset.roomNav === valid);
    });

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
      targetIds.forEach((tid) => {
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
    setTimeout(() => obs.disconnect(), 15000);
  }

  function init() {
    initThemeAndMode();
    initViewNavigation();
    initTickerMirror();
    initCircularArc();
    initWorkspaceSlot();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();