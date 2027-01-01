/* ==========================================================================
   StudyLab Live Study Room — Unified Core Script
   Repo path replaced: assets/js/study-room.js
   Replaces separate runtime scripts:
     - assets/js/study-room-presence.js
     - assets/js/study-room-subject-picker.js (sole subject selector)
     - assets/js/study-room-realtime.js
     - assets/js/study-room-pomodoro.js
     - assets/js/study-room-analytics.js
     - assets/js/study-room-music.js
     - assets/js/study-room-notifications.js
     - assets/js/study-room-goal-celebration.js
     - assets/js/study-room-mini-timer.js
     - inline 5-view shell / theme / mode / doodles / Escape controller
   Ported logic ONLY — zero legacy CSS, backgrounds, or theme overrides.
   ========================================================================== */

/* ── 1. 5-View Shell, Theme/Mode/Doodles, Escape Close & Scroll Handoff ── */
(() => {
  'use strict';
  const root = document.documentElement;
  const body = document.body;
  if (!body || !body.classList.contains('study-room-page')) return;

  const THEME_KEY = 'studylab-room-appearance-v1';
  const MODE_KEY = 'studylab-study-room-mode-choice-v2';
  const LEGACY_MODE_KEY = 'studylab-room-mode-v1';
  const DOODLES_KEY = 'studylab-room-doodles-v1';
  const ALLOWED_THEMES = ['charcoal', 'mint', 'midnight-blue', 'pinky', 'forest-green', 'lavender', 'warm-sand', 'ocean'];
  const THEME_ALIASES = { dark: 'charcoal', light: 'mint', midnight: 'midnight-blue', forest: 'forest-green', sand: 'warm-sand' };
  const THEME_LABELS = {
    charcoal: 'Charcoal',
    mint: 'Mint',
    'midnight-blue': 'Midnight Blue',
    pinky: 'Pinky',
    'forest-green': 'Forest Green',
    lavender: 'Lavender',
    'warm-sand': 'Warm Sand',
    ocean: 'Ocean'
  };
  const VALID_MODES = ['light', 'dark', 'system'];
  const ALLOWED_VIEWS = new Set(['timer', 'tracker', 'ranks', 'preparation', 'streaks']);

  const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  let media = null;
  try { media = window.matchMedia('(prefers-color-scheme: dark)'); } catch (_) {}

  // Mode controller (Light / Dark / System)
  const modeButtons = [...document.querySelectorAll('[data-room-mode-choice]')];
  function applyMode(choice, save = false) {
    const selected = VALID_MODES.includes(choice) ? choice : 'dark';
    const effective = selected === 'system' ? (media?.matches ? 'dark' : 'light') : selected;
    body.dataset.roomMode = effective;
    body.dataset.roomModeChoice = selected;
    root.dataset.theme = effective;
    root.dataset.themeMode = selected;
    root.dataset.mode = effective;
    modeButtons.forEach(btn => {
      const active = btn.dataset.roomModeChoice === selected;
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('is-selected', active);
    });
    if (save && !root.hasAttribute('data-sl-phone')) {
      write(MODE_KEY, selected);
      write(LEGACY_MODE_KEY, selected);
    }
    document.dispatchEvent(new CustomEvent('studylab:room-mode-change', { detail: { mode: selected, effective } }));
  }

  let initialMode = read(MODE_KEY) || read(LEGACY_MODE_KEY);
  if (root.hasAttribute('data-sl-phone') && VALID_MODES.includes(root.dataset.themeMode)) {
    initialMode = root.dataset.themeMode;
  }
  applyMode(VALID_MODES.includes(initialMode) ? initialMode : 'dark', false);
  modeButtons.forEach(btn => btn.addEventListener('click', () => applyMode(btn.dataset.roomModeChoice, true)));
  if (media) {
    const onSystemChange = () => { if (body.dataset.roomModeChoice === 'system') applyMode('system', false); };
    if (typeof media.addEventListener === 'function') media.addEventListener('change', onSystemChange);
    else if (typeof media.addListener === 'function') media.addListener(onSystemChange);
  }
  window.addEventListener('storage', e => {
    if (e.key === MODE_KEY && VALID_MODES.includes(e.newValue)) applyMode(e.newValue, false);
  });

  // 8-Theme dropdown controller (charcoal default)
  const wrap = document.getElementById('roomAppearance');
  const trigger = document.getElementById('roomAppearanceTrigger');
  const menu = document.getElementById('roomAppearanceMenu');
  const currentLabel = document.getElementById('roomAppearanceCurrent');
  function closeThemeMenu() {
    if (!menu || !trigger) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }
  function applyTheme(value, save = false) {
    const normalized = ALLOWED_THEMES.includes(value) ? value : (THEME_ALIASES[value] || 'charcoal');
    const previous = body.dataset.roomTheme || 'charcoal';
    body.dataset.roomTheme = normalized;
    if (currentLabel) currentLabel.textContent = THEME_LABELS[normalized] || 'Charcoal';
    menu?.querySelectorAll('[data-room-theme-choice]').forEach(opt => {
      const selected = opt.dataset.roomThemeChoice === normalized;
      opt.setAttribute('aria-checked', String(selected));
      opt.classList.toggle('is-selected', selected);
    });
    if (save) write(THEME_KEY, normalized);
    if (save && previous !== normalized) {
      document.dispatchEvent(new CustomEvent('studylab:room-theme-change', { detail: { theme: normalized, previous } }));
    }
  }
  applyTheme(read(THEME_KEY) || body.dataset.roomTheme || 'charcoal', false);
  if (wrap && trigger && menu) {
    trigger.addEventListener('click', () => {
      const opening = menu.hidden;
      menu.hidden = !opening;
      trigger.setAttribute('aria-expanded', String(opening));
    });
    menu.querySelectorAll('[data-room-theme-choice]').forEach(opt => {
      opt.addEventListener('click', () => {
        applyTheme(opt.dataset.roomThemeChoice, true);
        closeThemeMenu();
        trigger.focus();
      });
    });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) closeThemeMenu(); });
    wrap.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' && e.target === trigger) {
        e.preventDefault();
        menu.querySelector('[data-room-theme-choice]')?.focus();
      }
    });
  }

  // Toggleable math-formula background doodles (data-room-doodles="on"|"off")
  const doodlesBtn = document.getElementById('roomDoodlesToggle');
  function applyDoodles(on, save = false) {
    const enabled = Boolean(on);
    body.dataset.roomDoodles = enabled ? 'on' : 'off';
    if (doodlesBtn) {
      doodlesBtn.setAttribute('aria-pressed', String(enabled));
      doodlesBtn.setAttribute('aria-label', enabled ? 'Doodles on. Hide background doodles' : 'Doodles off. Show background doodles');
      doodlesBtn.classList.toggle('is-selected', enabled);
      const state = doodlesBtn.querySelector('.room-doodles-state');
      if (state) state.textContent = enabled ? 'On' : 'Off';
    }
    if (save) write(DOODLES_KEY, enabled ? 'on' : 'off');
  }
  applyDoodles((read(DOODLES_KEY) || body.dataset.roomDoodles) !== 'off', false);
  doodlesBtn?.addEventListener('click', () => applyDoodles(body.dataset.roomDoodles !== 'on', true));
  window.addEventListener('storage', e => {
    if (e.key === DOODLES_KEY) applyDoodles(e.newValue !== 'off', false);
  });

  // 5-view navigation controller with smooth transitions & sliding translucent glass pill
  const navRail = document.querySelector('.sl-rail');
  const navLinks = [...document.querySelectorAll('.sl-rail .sl-nav-link[data-view-target]')];
  const VIEW_TARGETS = {
    timer: ['#timerSection', '#slTimerWorkspaceDock'],
    tracker: ['#slLocalStudyAnalytics'],
    ranks: ['#leaderboardSection'],
    preparation: ['#slPreparationPanel'],
    streaks: ['#slStreakPanel']
  };
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let navIndicator = null;
  if (navRail) {
    navIndicator = navRail.querySelector('.sl-nav-indicator');
    if (!navIndicator) {
      navIndicator = document.createElement('span');
      navIndicator.className = 'sl-nav-indicator';
      navIndicator.setAttribute('aria-hidden', 'true');
      navRail.insertBefore(navIndicator, navRail.firstChild);
    }
    navRail.classList.add('has-nav-indicator');
  }

  function moveNavIndicator(activeLink, instant = false) {
    if (!navRail || !navIndicator) return;
    if (!activeLink || activeLink.hidden || activeLink.offsetParent === null) {
      navIndicator.style.opacity = '0';
      return;
    }
    const railRect = navRail.getBoundingClientRect();
    const linkRect = activeLink.getBoundingClientRect();
    if (!linkRect.width || !linkRect.height) return;
    const x = linkRect.left - railRect.left - navRail.clientLeft;
    const y = linkRect.top - railRect.top - navRail.clientTop;
    if (instant || reducedMotion()) {
      navIndicator.classList.add('is-instant');
    } else {
      navIndicator.classList.remove('is-instant');
    }
    navIndicator.style.width = `${linkRect.width}px`;
    navIndicator.style.height = `${linkRect.height}px`;
    navIndicator.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    navIndicator.style.opacity = '1';
    if (instant && !reducedMotion()) {
      void navIndicator.offsetWidth;
      navIndicator.classList.remove('is-instant');
    }
  }

  function triggerViewEntrance(view) {
    if (reducedMotion()) return;
    const selectors = VIEW_TARGETS[view] || [];
    selectors.forEach(sel => {
      const el = document.querySelector(sel);
      if (!el) return;
      el.classList.remove('sl-view-enter');
      void el.offsetWidth;
      el.classList.add('sl-view-enter');
    });
  }

  function setActiveView(view, options = {}) {
    const next = ALLOWED_VIEWS.has(view) ? view : 'timer';
    const prev = body.dataset.slActiveView;
    const changed = prev !== next;
    body.dataset.slActiveView = next;
    let activeLink = null;
    navLinks.forEach(link => {
      const active = link.dataset.viewTarget === next;
      link.classList.toggle('active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
        activeLink = link;
      } else {
        link.removeAttribute('aria-current');
      }
    });
    moveNavIndicator(activeLink, Boolean(options.instant || !prev));
    if (changed || options.animate) {
      triggerViewEntrance(next);
    }
    if (next === 'ranks') {
      // Trigger IntersectionObserver & layout recalculation cleanly
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    }
    if (changed && !options.instant) {
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'instant' : 'smooth' });
    }
  }

  navLinks.forEach(link => {
    link.addEventListener('click', e => {
      if (root.hasAttribute('data-sl-phone')) return;
      e.preventDefault();
      setActiveView(link.dataset.viewTarget);
    });
  });

  if (navRail) {
    const syncNavIndicator = () => {
      const current = navLinks.find(l => l.classList.contains('active')) || navLinks[0];
      moveNavIndicator(current, true);
    };
    let resizeRaf = 0;
    window.addEventListener('resize', () => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(syncNavIndicator);
    }, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncNavIndicator).catch(() => {});
    }
    const navObserver = new MutationObserver(() => requestAnimationFrame(syncNavIndicator));
    navObserver.observe(navRail, { attributes: true, subtree: true, attributeFilter: ['hidden', 'class', 'style'] });
    requestAnimationFrame(() => {
      const initial = navLinks.find(l => l.dataset.viewTarget === (body.dataset.slActiveView || 'timer')) || navLinks[0];
      moveNavIndicator(initial, true);
    });
  }

  // Global Escape closes all 3 floating corner-docked utility panels (Mini Timer, StudyLab Chat, Listen Music)
  // and the theme dropdown menu, with no full-screen blur backdrop.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (menu && !menu.hidden) { closeThemeMenu(); trigger?.focus(); }

    // 1. Listen Music
    const musicPanel = document.getElementById('slRoomMusicPanel');
    if (musicPanel && !musicPanel.hidden) {
      const closeBtn = musicPanel.querySelector('.sl-room-music-close');
      if (closeBtn) closeBtn.click();
      else musicPanel.hidden = true;
    }

    // 2. StudyLab Chat
    const chatPanels = document.querySelectorAll('.study-chat-panel.is-open, .sl-chat-panel.open, #studyLabChatPanel.open, .study-chat-panel:not([hidden])');
    chatPanels.forEach(chatPanel => {
      const closeBtn = chatPanel.querySelector('.study-chat-close, [data-chat-close], button[aria-label*="Close" i]');
      if (closeBtn) closeBtn.click();
      else {
        chatPanel.classList.remove('is-open', 'open');
        chatPanel.hidden = true;
      }
    });

    // 3. Mini Timer (supports .sl-mini-timer-panel, #slMiniTimer, #miniTimerWidget)
    const miniPanels = document.querySelectorAll('.sl-mini-timer-panel:not([hidden]), #slMiniTimer:not([hidden]), #miniTimerWidget:not(.hidden)');
    miniPanels.forEach(miniPanel => {
      const closeBtn = miniPanel.querySelector('.sl-mini-close, [data-mini-close], button[aria-label*="Close" i]');
      if (closeBtn) closeBtn.click();
      else {
        miniPanel.hidden = true;
        miniPanel.classList.add('hidden');
      }
    });
    const miniLauncher = document.getElementById('slMiniTimerLauncher');
    if (miniLauncher && miniPanels.length) miniLauncher.setAttribute('aria-expanded', 'false');
  });

  // Podium row styling helper for #leaderboardList (logic-only, no legacy crown pseudo-elements)
  const board = document.getElementById('leaderboardList');
  if (board) {
    const decoratePodium = () => {
      [...board.querySelectorAll('.room-rank')].forEach((row, i) => {
        for (let rank = 1; rank <= 3; rank++) row.classList.toggle('slr-podium-' + rank, i === rank - 1);
      });
    };
    new MutationObserver(decoratePodium).observe(board, { childList: true, subtree: true });
    decoratePodium();
  }

  // Smooth scroll handoff from inner scrollable lists (#peopleGrid, #leaderboardList, .sl-xp-ranking-list) to page
  const room = document.querySelector('.room-page');
  if (room) {
    const lists = '#peopleGrid,#leaderboardList,.sl-xp-ranking-list';
    const scrollPage = delta => window.scrollBy({ top: delta, behavior: 'instant' });
    function pageAtListEdge(list, delta) {
      const page = document.scrollingElement;
      if (!list || !page || !delta) return null;
      const end = list.scrollHeight - list.clientHeight;
      if (end <= 1) return null;
      const down = delta > 0;
      if (down ? list.scrollTop < end - 1 : list.scrollTop > 1) return null;
      const pageEnd = page.scrollHeight - page.clientHeight;
      return (down ? page.scrollTop < pageEnd - 1 : page.scrollTop > 1) ? page : null;
    }
    room.addEventListener('wheel', event => {
      if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.shiftKey ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const page = pageAtListEdge(event.target.closest?.(lists), event.deltaY);
      if (!page) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? page.clientHeight : 1;
      event.preventDefault();
      scrollPage(event.deltaY * unit);
    }, { passive: false });

    let swipe;
    room.addEventListener('touchstart', event => {
      swipe = null;
      const list = event.target.closest?.(lists);
      if (!list || event.touches.length !== 1) return;
      const { identifier, clientX, clientY } = event.touches[0];
      swipe = { list, identifier, startX: clientX, startY: clientY, y: clientY };
    }, { passive: true });
    room.addEventListener('touchmove', event => {
      const touch = event.touches[0];
      if (!swipe || event.touches.length !== 1 || touch.identifier !== swipe.identifier || event.defaultPrevented) return;
      const delta = swipe.y - touch.clientY;
      swipe.y = touch.clientY;
      if (Math.abs(touch.clientY - swipe.startY) < Math.max(6, Math.abs(touch.clientX - swipe.startX))) return;
      const page = pageAtListEdge(swipe.list, delta);
      if (!page) return;
      if (event.cancelable) {
        event.preventDefault();
        scrollPage(delta);
      } else {
        const before = page.scrollTop;
        requestAnimationFrame(() => { if (page.scrollTop === before) scrollPage(delta); });
      }
    }, { passive: false });
    for (const type of ['touchend', 'touchcancel']) room.addEventListener(type, () => { swipe = null; }, { passive: true });
  }
})();

/* ── 2. Presence Lifecycle (window.StudyRoomPresence) ── */
/* Shared presence tracking for the main Study Room, detached timer, and PiP window. */
(() => {
  "use strict";
  const PREFIX = "studylab:study-room-presence:";
  const RECORD_TTL_MS = 30000;
  const AWAY_GRACE_MS = 90000;
  const PULSE_MS = 60000;

  function start({ userId, onPresenceChange, onPulse, onUnloadAway } = {}) {
    if (!userId || typeof onPresenceChange !== "function") return null;
    const prefix = PREFIX + userId + ":";
    const windows = new Map();
    let awayTimer = null;
    let syncTimer = null;
    let noActiveSince = null;
    let serverPresence = null;
    let transitionChain = Promise.resolve();
    let lastPulseAt = 0;
    let stopped = false;

    function storageSet(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; }
      catch (error) { console.warn("Study Room presence storage unavailable", error); return false; }
    }

    function storageRemove(key) {
      try { localStorage.removeItem(key); } catch (_) {}
    }

    function registerWindow(win, isPrimary = false) {
      if (!win || windows.has(win)) return;
      const id = (win.crypto?.randomUUID?.() || (Date.now() + "-" + Math.random().toString(36).slice(2)));
      const key = prefix + id;
      const update = () => {
        let active = false;
        try {
          active = win.document.visibilityState === "visible" && win.document.hasFocus();
        } catch (_) {}
        storageSet(key, { at: Date.now(), active });
        return active;
      };
      const remove = event => {
        if (event?.persisted) {
          storageSet(key, { at: Date.now(), active: false });
          sync(true);
          return;
        }
        storageRemove(key);
        windows.delete(win);
        sync();
      };
      const onState = () => sync();
      try {
        win.document.addEventListener("visibilitychange", onState);
        win.addEventListener("focus", onState);
        win.addEventListener("blur", onState);
        win.addEventListener("pageshow", update);
        win.addEventListener("pagehide", remove);
      } catch (_) {}
      windows.set(win, { key, update, remove, onState, isPrimary });
      update();
    }

    function hasAnyVisibleWindow() {
      let found = false;
      const now = Date.now();
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (!key || !key.startsWith(prefix)) continue;
          let record = null;
          try { record = JSON.parse(localStorage.getItem(key) || "null"); } catch (_) {}
          if (!record || !Number.isFinite(Number(record.at)) || now - Number(record.at) > RECORD_TTL_MS) {
            localStorage.removeItem(key);
            continue;
          }
          if (record.active === true) found = true;
        }
      } catch (_) {
        for (const win of windows.keys()) {
          try {
            if (win.document.visibilityState === "visible" && win.document.hasFocus()) return true;
          } catch (_) {}
        }
      }
      return found;
    }

    function setServerPresence(present, changedAt) {
      transitionChain = transitionChain.then(async () => {
        if (stopped || serverPresence === present) return;
        try {
          await onPresenceChange(present, changedAt || Date.now());
          serverPresence = present;
        } catch (error) {
          console.warn("Could not update Study Room presence", error);
        }
      });
      return transitionChain;
    }

    function pulse() {
      if (stopped || typeof onPulse !== "function") return;
      if (Date.now() - lastPulseAt < PULSE_MS) return;
      lastPulseAt = Date.now();
      Promise.resolve(onPulse()).catch(error => console.warn("Study Room presence heartbeat failed", error));
    }

    function sync(fromPageHide = false) {
      if (stopped) return;
      for (const [win, record] of windows) {
        try {
          if (win.closed) {
            storageRemove(record.key);
            windows.delete(win);
          } else {
            record.update();
          }
        } catch (_) {
          storageRemove(record.key);
          windows.delete(win);
        }
      }

      if (hasAnyVisibleWindow()) {
        if (awayTimer) {
          clearTimeout(awayTimer);
          awayTimer = null;
        }
        const gapStart = noActiveSince;
        noActiveSince = null;
        if (gapStart != null && Date.now() - gapStart >= AWAY_GRACE_MS && serverPresence !== false) {
          const graceExpiredAt = gapStart + AWAY_GRACE_MS;
          setServerPresence(false, graceExpiredAt).then(() => setServerPresence(true, Date.now()));
        } else {
          setServerPresence(true, Date.now());
        }
        pulse();
        return;
      }

      if (fromPageHide) {
        if (awayTimer) clearTimeout(awayTimer);
        awayTimer = null;
        const closedAt = Date.now();
        noActiveSince = closedAt;
        if (typeof onUnloadAway === "function") {
          try { onUnloadAway(closedAt); } catch (error) { console.warn("Unload presence request failed", error); }
        } else {
          setServerPresence(false, closedAt);
        }
        return;
      }

      if (noActiveSince == null) noActiveSince = Date.now();
      if (!awayTimer) {
        const graceExpiredAt = noActiveSince + AWAY_GRACE_MS;
        awayTimer = setTimeout(() => {
          awayTimer = null;
          if (!hasAnyVisibleWindow()) setServerPresence(false, graceExpiredAt);
          else sync();
        }, Math.max(0, graceExpiredAt - Date.now()));
      }
    }

    registerWindow(window, true);
    const onStorage = () => sync();
    window.addEventListener("storage", onStorage);
    sync();
    syncTimer = setInterval(sync, 10000);

    return {
      addWindow(win) {
        registerWindow(win, false);
        sync();
      },
      refresh() { sync(); },
      stop() {
        stopped = true;
        if (awayTimer) clearTimeout(awayTimer);
        if (syncTimer) clearInterval(syncTimer);
        window.removeEventListener("storage", onStorage);
        for (const [win, record] of windows) {
          try {
            win.document.removeEventListener("visibilitychange", record.onState);
            win.removeEventListener("focus", record.onState);
            win.removeEventListener("blur", record.onState);
            win.removeEventListener("pageshow", record.update);
            win.removeEventListener("pagehide", record.remove);
          } catch (_) {}
          storageRemove(record.key);
        }
        windows.clear();
      }
    };
  }

  window.StudyRoomPresence = { start };
})();

/* ── 3. Single Subject Selector (window.StudyRoomSubjectPicker) ── */
/* StudyLab Study Room: single searchable subject dropdown.
   Keeps the existing #studySubject select as the sole value used by the RPCs. */
(() => {
  "use strict";
  const select = document.getElementById("studySubject");
  const root = document.getElementById("roomSubjectCombobox");
  const input = document.getElementById("studySubjectCombo");
  const list = document.getElementById("studySubjectOptions");
  if (!select || !root || !input || !list) return;

  let subjects = Array.from(select.options)
    .filter(option => option.value && !option.dataset.legacySubject)
    .map(option => ({value: option.value, label: option.textContent.trim()}));
  async function loadProfileSubjects() {
    try {
      const account = window.StudyLabAccount;
      if (!account?.ready) return;
      await account.ready;
      const profile = await account.getProfile();
      let values = Array.isArray(profile?.study_subjects) ? profile.study_subjects.slice(0, 3) : [];
      if (values.length !== 3) {
        const defaults = {
          "Physical Science": ["Combined Mathematics", "Physics", "Chemistry"],
          "Biological Science": ["Biology", "Chemistry", "Physics"]
        };
        values = defaults[profile?.study_stream] || [];
      }
      if (values.length !== 3) return;
      const previous = select.value;
      select.replaceChildren(new Option("Select subject to study", ""));
      values.forEach(value => {
        const option = new Option(value === "Information & Communication Technology (ICT)" ? "ICT" : value, value);
        select.add(option);
      });
      subjects = values.map(value => ({
        value,
        label: value === "Information & Communication Technology (ICT)" ? "ICT" : value
      }));
      if (values.includes(previous)) select.value = previous;
      sync();
    } catch (error) {
      console.warn("Study Room subject options:", error);
    }
  }
  const selectedLabel = value => subjects.find(item => item.value === value)?.label ||
    [...select.options].find(option => option.value === value && option.dataset.legacySubject)?.textContent || "";
  let visible = [];
  let active = -1;
  let expanded = false;

  function sync() {
    if (expanded && document.activeElement === input) return;
    input.value = selectedLabel(select.value);
    input.setAttribute("aria-invalid", select.getAttribute("aria-invalid") || "false");
    input.removeAttribute("aria-activedescendant");
  }
  function close(restore = true) {
    expanded = false;
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    active = -1;
    if (restore) sync();
  }
  function highlight(index) {
    if (!visible.length) return;
    active = (index + visible.length) % visible.length;
    list.querySelectorAll('[role="option"]').forEach((node, i) => {
      node.classList.toggle("is-active", i === active);
      node.setAttribute("aria-selected", String(i === active));
    });
    const current = list.querySelectorAll('[role="option"]')[active];
    if (!current) return;
    input.setAttribute("aria-activedescendant", current.id);
    current.scrollIntoView({block:"nearest"});
  }
  function choose(value) {
    if (!subjects.some(item => item.value === value)) return;
    select.value = value;
    close(false);
    sync();
    input.focus();
    select.dispatchEvent(new Event("change", {bubbles:true}));
  }
  function draw(filter = "") {
    const query = filter.trim().toLocaleLowerCase();
    visible = subjects.filter(item => item.label.toLocaleLowerCase().includes(query));
    active = -1;
    list.replaceChildren();
    input.removeAttribute("aria-activedescendant");
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "room-subject-empty";
      empty.textContent = "No matching subjects";
      list.append(empty);
      return;
    }
    visible.forEach((item, i) => {
      const option = document.createElement("button");
      option.type = "button";
      option.id = "room-subject-option-" + i;
      option.className = "room-subject-option";
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(item.value === select.value));
      option.textContent = item.label;
      option.addEventListener("pointerdown", event => event.preventDefault());
      option.addEventListener("click", () => choose(item.value));
      list.append(option);
    });
  }
  function open(query = "") {
    draw(query);
    list.hidden = false;
    expanded = true;
    input.setAttribute("aria-expanded", "true");
  }

  root.hidden = false;
  document.body.classList.add("room-subject-picker-ready");
  const label = document.querySelector('label[for="studySubject"]');
  label?.setAttribute("for", "studySubjectCombo");
  input.addEventListener("focus", () => open(""));
  input.addEventListener("click", () => {if (!expanded) open("");});
  input.addEventListener("input", () => {
    // Typing a search is not choosing a subject. A new session still requires
    // an explicit click or Enter, and existing server sessions are unchanged.
    if (!window.StudyRoomTimer?.getState?.()?.sessionActive) select.value = "";
    open(input.value);
  });
  input.addEventListener("keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!expanded) open(input.value);
      highlight(active + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter") {
      if (!expanded) return;
      event.preventDefault();
      if (active >= 0) choose(visible[active].value);
      else if (visible.length === 1) choose(visible[0].value);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      close();
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!root.contains(event.target)) close();
  });
  select.addEventListener("change", sync);
  window.StudyRoomSubjectPicker = {
    focus() { input.focus(); open(""); },
    sync() {if (!expanded) sync();},
    getSelected() {return select.value;}
  };
  sync();
  loadProfileSubjects();
})();

/* ── 4. Realtime Timer, Auth, RPCs & Rankings (window.StudyRoomTimer) ── */
/* StudyLab shared Study Room. Requires Supabase URL/key and anonymous sign-in enabled. */
(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.STUDYLAB_SUPABASE_URL && window.STUDYLAB_SUPABASE_ANON_KEY;
  const notice = $('roomNotice');
  const liveLabel = $('roomLiveLabel');
  const activeCount = $('activeCount');
  const weeklyHours = $('weeklyHours');
  const yourRank = $('yourRank');
  const status = $('yourStatus');
  const subject = $('studySubject');
  const targetHours = $('targetHours');
  const targetMinutes = $('targetMinutes');
  const targetHint = $('targetTimeHint');
  const timer = $('sessionTimer');
  const label = $('sessionLabel');
  const panel = $('sessionPanel');
  const join = $('joinStudy');
  const pause = $('pauseStudy');
  const leave = $('leaveStudy');
  const todayTotal = $('todayTotal');
  const goalBar = $('goalProgressBar');
  const goalText = $('goalProgressText');
  const people = $('peopleGrid');
  const board = $('leaderboardList');
  const dailyTab = $('dailyBoardTab');
  const weeklyTab = $('weeklyBoardTab');
  let client, userId = null, member = null, rows = [], heartbeatInterval = null, uiInterval = null, rankRefreshInterval = null;
  let pomodoroState = null, pomodoroRefreshInterval = null, pomodoroRefreshPromise = null;
  let heartbeatRetryTimer = null, heartbeatPromise = null, presenceController = null, hadActiveSession = false, sessionAction = null;
  let lastFullSyncAt = 0, fullSyncTimer = null;

  let accessToken = null;

  function sendUnloadPresenceAway(transitionAt) {
    let url = String(window.STUDYLAB_SUPABASE_URL || "");
    while (url.endsWith("/")) url = url.slice(0, -1);
    const apiKey = window.STUDYLAB_SUPABASE_ANON_KEY;
    if (!url || !apiKey || !accessToken) return;
    try {
      window.fetch(url + "/rest/v1/rpc/study_room_presence_at", {
        method: "POST",
        headers: {
          apikey: apiKey,
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ p_is_present: false, p_transition_at: new Date(transitionAt || Date.now()).toISOString() }),
        keepalive: true,
        credentials: "omit"
      }).catch(error => console.warn("Study Room unload presence request failed", error));
    } catch (error) {
      console.warn("Could not send Study Room unload presence request", error);
    }
  }

  function startRoomPresenceLifecycle() {
    if (presenceController || !window.StudyRoomPresence) return;
    presenceController = window.StudyRoomPresence.start({
      userId,
      onPresenceChange: async (present, changedAt) => {
        if (!client || !userId) return;
        await callRpc("study_room_presence_at", { p_is_present: present, p_transition_at: new Date(changedAt || Date.now()).toISOString() });
        await refreshOwnRow();
      },
      onPulse: heartbeat,
      onUnloadAway: sendUnloadPresenceAway
    });
    window.StudyRoomPresenceController = presenceController;
  }

  let selectedBoard = 'daily';
  let rankScope='island', batchMembers=null, batchYear="", batchMessage="", batchSerial=0, batchLoading=false, batchOwner=null;
  const islandTab=$('islandBoardTab'),batchTab=$('batchBoardTab'),batchStatus=$('slRoomBatchStatus');
  function setRankScope(scope){
    if(scope===rankScope)return;
    rankScope=scope;batchSerial++;batchLoading=false;batchMembers=null;batchYear="";batchMessage="";
    for(const [button,on] of [[islandTab,scope==='island'],[batchTab,scope==='batch']]){
      button?.classList.toggle('active',on);button?.setAttribute('aria-pressed',String(on));
    }
    if(scope==='batch'){batchMessage='Loading your batch rankings…';void refreshBatchMembers();}
    renderBoard();
    window.dispatchEvent(new CustomEvent('studylab:rank-scope',{detail:{scope}}));
  }
  async function refreshBatchMembers(){
    if(rankScope!=='batch'||!client||batchLoading)return;
    const serial=++batchSerial,owner=userId;
    batchLoading=true;
    try{
      const {data,error}=await client.rpc('studylab_own_batch_room_members');
      if(error)throw error;
      if(serial!==batchSerial||rankScope!=='batch'||owner!==userId)return;
      batchOwner=owner;batchYear=String(data?.year||"");
      batchMembers=new Set(Array.isArray(data?.members)?data.members.map(String):[]);
      batchMessage=batchYear?batchYear+' A/L batch · Your batch only':'Batch rankings require an active A/L exam year.';
    }catch(_){
      if(serial!==batchSerial||rankScope!=='batch')return;
      batchMembers=null;batchYear="";batchMessage='Batch rankings are temporarily unavailable.';
    }finally{
      if(serial===batchSerial){batchLoading=false;renderBoard();}
    }
  }
  islandTab?.addEventListener('click',()=>setRankScope('island'));
  batchTab?.addEventListener('click',()=>setRankScope('batch'));
  window.addEventListener('studylab-profile-updated',()=>{
    if(rankScope!=='batch')return;
    batchSerial++;batchLoading=false;batchMembers=null;batchMessage='Refreshing your batch…';renderBoard();void refreshBatchMembers();
  });
  let dailyRank = null;
  const dayKey = date => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
  const weekStart = date => {
    const [year, month, day] = dayKey(date).split('-').map(Number);
    const d = new Date(Date.UTC(year, month - 1, day));
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  const fmt = seconds => {
    seconds = Math.max(0, Math.floor(seconds || 0));
    return [Math.floor(seconds/3600), Math.floor(seconds%3600/60), seconds%60]
      .map(n => String(n).padStart(2,'0')).join(':');
  };
  const compact = seconds => fmt(seconds);
  const profileDuration = seconds => { const total=Math.max(0,Math.floor(Number(seconds)||0)); const hours=Math.floor(total/3600), minutes=Math.floor(total%3600/60); return hours ? hours+"h"+(minutes ? " "+minutes+"m" : "") : minutes+"m"; };
  const startOfDay = key => new Date(key + 'T00:00:00+05:30').getTime();
  // Present sessions may exceed their target; away sessions are capped server-side at the selected target.
  function heartbeatIsFresh(row) {
    return Boolean(row?.is_studying && row.last_heartbeat_at);
  }
  function pendingSeconds(row, boundary) {
    const present = heartbeatIsFresh(row);
    const away = Boolean(row?.session_active && row?.session_presence_state === "away" && row?.last_heartbeat_at);
    if (!present && !away) return 0;
    const heartbeatAt = new Date(row.last_heartbeat_at).getTime();
    if (!Number.isFinite(heartbeatAt)) return 0;
    let elapsed = Math.max(0, Math.floor((Date.now() - Math.max(heartbeatAt, boundary)) / 1000));
    if (away) {
      const base = Math.max(0, Number(row.session_elapsed_seconds) || 0);
      const target = Number(row.session_target_seconds) || 43200;
      elapsed = Math.min(elapsed, Math.max(0, target - base));
    }
    return elapsed;
  }
  function isProfileComplete(p) {
    const phoneDigits = String(p?.phone || "").replace(/\D/g, "");
    return Boolean(p?.profile_completed_at && p?.display_name &&
      !/^Student\d{4}$/.test(String(p.display_name)) &&
      String(p?.school || "").trim().length >= 2 &&
      phoneDigits.length >= 9 && phoneDigits.length <= 12 &&
      p?.exam_year && p?.study_stream &&
      ["male", "female"].includes(p?.gender));
  }
  function setGenderIcon(element, gender) {
    if (!element) return;
    const kind = gender === "female" ? "female" : "male";
    element.classList.add("room-avatar-gender", "room-avatar-" + kind);
    element.setAttribute("aria-label", kind + " profile icon");
    element.style.setProperty('--slr-gender-neon', kind === "female" ? '#ff4fa3' : '#39a8ff');
    element.style.setProperty('color', kind === "female" ? '#ff4fa3' : '#39a8ff', 'important');
    element.innerHTML = window.StudyLabAvatarIcon.markup(gender);
  }
  function say(text, isError = false) {
    notice.textContent = text;
    notice.dataset.error = isError ? 'true' : 'false';
    notice.hidden = !isError;
    notice.removeAttribute('data-sl-phone-room-connected');
    notice.style.borderColor = isError ? 'rgba(255,105,105,.35)' : '';
    notice.style.color = isError ? '#ef4444' : '';
  }
  function selectedTargetSeconds() {
    const hoursValue = targetHours?.value;
    const minutesValue = targetMinutes?.value;
    if (hoursValue === "" || minutesValue === "" || hoursValue == null || minutesValue == null) return null;
    const hours = Number(hoursValue);
    const minutes = Number(minutesValue);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes) ||
        hours < 0 || hours > 10 || minutes < 0 || minutes > 59) return null;
    const total = (hours * 60 + minutes) * 60;
    return total >= 60 && total <= 39540 ? total : null;
  }

  function refreshPersonalHistory() {
    try {
      const task = window.StudyRoomHistory?.refresh?.();
      if (task?.catch) task.catch(error => console.warn('Study Room history refresh failed', error));
    } catch (error) {
      console.warn('Could not request saved Study Room history', error);
    }
  }

  function clearTargetError() {
    [targetHours, targetMinutes].forEach(input => {
      if (!input) return;
      input.removeAttribute("aria-invalid");
      input.classList.remove("room-subject-required");
      input.style.removeProperty("border-color");
      input.style.removeProperty("box-shadow");
      input.style.removeProperty("color");
    });
    if (targetHint) targetHint.textContent = "Choose a target from 1 minute up to 10 hours 59 minutes.";
  }

  function showTargetError() {
    [targetHours, targetMinutes].forEach(input => {
      if (!input) return;
      input.setAttribute("aria-invalid", "true");
      input.style.setProperty("border-color", "#ef4444", "important");
      input.style.setProperty("box-shadow", "0 0 0 3px rgba(239,68,68,.18)", "important");
      input.style.setProperty("color", "#ef4444", "important");
    });
    if (targetHint) targetHint.textContent = "Please select a target time.";
    say("Please select a target time.", true);
    const invalidTarget=targetHours?.value === "" ? targetHours : targetMinutes;
    invalidTarget?.focus();
    window.StudyLabDeviceFeedback?.errorFeedback(invalidTarget);
  }

  function updatePersonal() {
    const today = dayKey(new Date());
    const todaySeconds = member && member.today_date === today ? Number(member.today_seconds) || 0 : 0;
    const pendingToday = pendingSeconds(member, startOfDay(today));
    todayTotal.textContent = "Today: " + fmt(todaySeconds + pendingToday);

    const savedSessionSeconds = member && (member.session_active || member.is_studying)
      ? Math.max(0, Number(member.session_elapsed_seconds) || 0) : 0;
    const liveSessionSeconds = pendingSeconds(member, 0);
    const elapsed = savedSessionSeconds + liveSessionSeconds;
    const target = member && (member.session_active || member.is_studying)
      ? Number(member.session_target_seconds) || 0
      : (selectedTargetSeconds() || 0);
    const percent = target > 0 ? Math.min(100, Math.round(elapsed / target * 100)) : 0;
    goalBar.style.width = percent + "%";
    goalText.textContent = target > 0
      ? (percent >= 100 ? "Target reached" : percent + "% of target")
      : "Choose a target time";
    timer.textContent = fmt(elapsed);
    emitTimerState();
  }

  function updateSessionUI(row) {
    // Inactive database rows retain the last subject. Do not pre-select it
    // for a new study session just because it was used yesterday.
    // Retain a removed subject only while its existing server session is active.
    const legacySubject = subject.querySelector('option[data-legacy-subject="true"]');
    if (legacySubject && (!row?.session_active || legacySubject.value !== row.subject)) {
      legacySubject.remove();
    }
    if (row?.session_active && row?.subject) {
      if (![...subject.options].some(option => option.value === row.subject)) {
        const option = new Option(row.subject, row.subject);
        option.hidden = true;
        option.dataset.legacySubject = "true";
        subject.append(option);
      }
      subject.value = row.subject;
    }
    const isRunning = Boolean(row?.is_studying);
    const isAway = Boolean(row?.session_active && row?.session_presence_state === "away");
    const hasSession = Boolean(row?.session_active);
    // Start begins a NEW session. Once paused, Pause becomes Continue.
    // Away sessions stay locked until presence is reconciled by the server.
    join.disabled = hasSession || isRunning || isAway || Boolean(sessionAction);
    pause.disabled = !hasSession || isAway || Boolean(sessionAction);
    leave.disabled = !hasSession || Boolean(sessionAction);
    targetHours.disabled = hasSession;
    targetMinutes.disabled = hasSession;
    if (hasSession && Number(row?.session_target_seconds) > 0) {
      const targetMinutesTotal = Math.floor(Number(row.session_target_seconds) / 60);
      const hoursValue = String(Math.floor(targetMinutesTotal / 60));
      const legacyOption = targetHours.querySelector('option[data-legacy-target="true"]');
      if (Number(hoursValue) > 10) {
        const option = legacyOption || document.createElement("option");
        option.value = hoursValue;
        option.textContent = hoursValue + " (existing session)";
        option.disabled = true;
        option.dataset.legacyTarget = "true";
        if (!legacyOption) targetHours.append(option);
      } else if (legacyOption) {
        legacyOption.remove();
      }
      targetHours.value = hoursValue;
      targetMinutes.value = String(targetMinutesTotal % 60);
      clearTargetError();
    } else if (!hasSession && hadActiveSession) {
      subject.value = '';
      targetHours.value = "0";
      targetMinutes.value = "0";
      targetHours.querySelector('option[data-legacy-target="true"]')?.remove();
    }
    hadActiveSession = hasSession;
    join.textContent = sessionAction === 'start' ? "Starting…" :
      document.documentElement.hasAttribute('data-sl-phone') ? "Start studying" : "Start";
    pause.textContent = sessionAction === 'continue' ? "Continuing…" :
      sessionAction === 'pause' ? "Pausing…" :
      hasSession && !isRunning && !isAway ? "Continue" : "Pause";
    leave.textContent = "End";
    status.textContent = isAway ? "Away" : isRunning ? "Studying" : hasSession ? "Paused" : "Not studying";
    panel.classList.toggle("is-studying", isRunning);
    if (document.documentElement.hasAttribute('data-sl-phone')) {
      label.toggleAttribute('data-sl-phone-idle', !hasSession);
    }
    label.textContent = isAway
      ? "Away · timer continues until the selected target, then pauses"
      : isRunning
        ? "Studying " + (row?.subject || subject.value) + " · session in progress"
        : row?.session_target_reached_at && hasSession
          ? "Target reached · paused · resume before midnight to confirm away time"
          : hasSession ? "Paused · press Continue to resume" : "Not studying · select a subject and target to begin";
    liveLabel.textContent = "Shared session";
    window.StudyRoomSubjectPicker?.sync?.();
    emitTimerState();
  }

  // Shared daily/weekly score calculation. Stable ties avoid a rank marker that
  // randomly jumps between accounts with the same number of seconds.
  function rankedRoomRows(period) {
    const daily = period === 'daily';
    const expected = daily ? dayKey(new Date()) : weekStart(new Date());
    const dateField = daily ? 'today_date' : 'week_start';
    const secondsField = daily ? 'today_seconds' : 'week_seconds';
    const boundary = startOfDay(expected);
    return rows.map(r => ({
      ...r,
      score: (r[dateField] === expected ? Math.max(0, Number(r[secondsField]) || 0) : 0) +
        pendingSeconds(r, boundary)
    })).sort((a, b) => b.score - a.score ||
      String(a.display_name || '').localeCompare(String(b.display_name || ''), 'en', {sensitivity:'base'}) ||
      String(a.user_id || '').localeCompare(String(b.user_id || '')));
  }
  // One decoration for attendance and the active leaderboard scope. It lives
  // on the avatar itself, not inside the portrait which can be replaced async.
  function updateMetalRank(avatar, position, score, period) {
    const eligible = Number.isInteger(position) && position >= 1 && position <= 3 && Number(score) > 0;
    avatar.classList.toggle('slr-metal-rank-avatar', eligible);
    if (eligible) {
      const metal = ['gold','silver','bronze'][position-1];
      if (avatar.dataset.slrMedal !== metal) avatar.dataset.slrMedal = metal;
      if (avatar.dataset.slrRank !== '#' + position) avatar.dataset.slrRank = '#' + position;
      const title = period + ' rank #' + position + ' · ' + metal;
      avatar.setAttribute('aria-label', title);
      avatar.title = title;
    } else {
      delete avatar.dataset.slrMedal;
      delete avatar.dataset.slrRank;
      avatar.setAttribute('aria-label', 'Student profile icon');
      avatar.removeAttribute('title');
    }
    return eligible;
  }
  function setLiveText(node, value) {
    const label = String(value ?? '');
    if (!node) return;
    const rankName = node.matches('.room-rank-info strong');
    const phoneRankName = rankName && document.documentElement.hasAttribute('data-sl-phone');
    if (phoneRankName || node.matches('.room-person-card-name')) {
      const className = phoneRankName ? 'sl-phone-rank-name' : 'sl-plus-name-text';
      let text = node.querySelector(':scope > .' + className);
      if (!text) {
        for (const child of [...node.childNodes]) if (child.nodeType === 3) child.remove();
        text = document.createElement('span');
        text.className = className;
        node.prepend(text);
      }
      if (text.textContent !== label) text.textContent = label;
      return;
    }
    if (rankName) {
      const text = [...node.childNodes].find(child => child.nodeType === 3);
      if (!text) node.prepend(document.createTextNode(label));
      else if (text.nodeValue !== label) text.nodeValue = label;
      return;
    }
    if (node.textContent !== label) node.textContent = label;
  }
  window.addEventListener("studylab:follow-error", event => {
    say(event.detail?.message || "Could not update following. Please retry.", true);
  });
  // Loading placeholders contain no student data, rank or invented study time.
  function showRoomSkeletons(host, kind) {
    if (!host || host.querySelector('[data-sl-room-skeleton]')) return;
    host.setAttribute('aria-busy','true');
    const markup = kind === 'attendance'
      ? '<article class="room-person-card sl-room-skeleton" data-sl-room-skeleton aria-hidden="true"><div class="sl-sk-head"><i class="sl-sk-avatar"></i><i class="sl-sk-line sl-sk-short"></i></div><i class="sl-sk-line"></i><i class="sl-sk-line sl-sk-short"></i><i class="sl-sk-line sl-sk-time"></i></article>'
      : '<div class="room-rank sl-room-skeleton" data-sl-room-skeleton aria-hidden="true"><i class="sl-sk-avatar"></i><div class="sl-sk-copy"><i class="sl-sk-line"></i><i class="sl-sk-line sl-sk-short"></i></div><i class="sl-sk-line sl-sk-time"></i></div>';
    host.innerHTML = markup.repeat(kind === 'attendance' ? 2 : 4);
    const status = document.createElement('span');
    status.className = 'sl-sk-screen-reader';
    status.setAttribute('data-sl-room-skeleton','');
    status.setAttribute('role','status');
    status.textContent = kind === 'attendance' ? 'Loading live attendance' : 'Loading study rankings';
    host.append(status);
  }
  function clearRoomSkeletons(host) {
    if (!host) return;
    host.querySelectorAll('[data-sl-room-skeleton]').forEach(node=>node.remove());
    host.removeAttribute('aria-busy');
  }
  function illustrateRoomEmpty(node, kind, text) {
    node.classList.add('sl-room-empty-illustrated');
    if(!node.querySelector('svg')){
      node.innerHTML=kind==='ranks'
        ? '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 7h16v10a8 8 0 0 1-16 0zM16 10H9v5a8 8 0 0 0 8 8M32 10h7v5a8 8 0 0 1-8 8M24 25v10m-9 5h18m-15-5h12"/></svg><span></span>'
        : '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 10h12q6 0 6 6v24q0-6-6-6H6zM42 10H30q-6 0-6 6v24q0-6 6-6h12zM12 18h6m-6 6h6m12-6h6m-6 6h6"/></svg><span></span>';
    }
    setLiveText(node.querySelector('span'),text);
  }
  function renderPeople() {
    clearRoomSkeletons(people);
    const active = rows.filter(r => heartbeatIsFresh(r) ||
      (r?.session_active && r?.session_presence_state === 'away'));
    setLiveText(activeCount, active.length);
    const own = rows.find(r => r.user_id === userId) || member;
    const rankedWeek = rankedRoomRows('weekly');
    const ownRank = rankedWeek.findIndex(r => r.user_id === userId);
    setLiveText(yourRank, ownRank < 0 ? '—' : '#' + (ownRank + 1));
    yourRank.title = ownRank >= 0
      ? 'Ranked by total study time this week among Study Room members'
      : 'Your rank appears after your Study Room record is available';
    const currentWeek = weekStart(new Date());
    const thisWeek = own && own.week_start === currentWeek ? Number(own.week_seconds) || 0 : 0;
    setLiveText(weeklyHours, profileDuration(thisWeek + pendingSeconds(own, startOfDay(currentWeek))));

    const today = dayKey(new Date()), boundary = startOfDay(today);
    const rankedToday = rankedRoomRows('daily');
    const dailyPositions = new Map(rankedToday.map((r, i) => [String(r.user_id), i + 1]));
    if (document.documentElement.hasAttribute('data-sl-phone')) {
      const position = dailyPositions.get(String(userId));
      dailyRank = rankedToday[position - 1]?.score > 0 ? position : null;
    }
    if (active.length === 0) {
      let empty = people.querySelector('.room-empty');
      if (!empty || people.children.length !== 1) {
        empty = document.createElement('p');
        empty.className = 'room-empty';
        people.replaceChildren(empty);
      }
      illustrateRoomEmpty(empty,'attendance','No one is studying right now. Be the first to start.');
      return;
    }
    people.querySelector('.room-empty')?.remove();
    const existing = new Map([...people.querySelectorAll('.room-person-card[data-user-id]')]
      .map(card => [card.dataset.userId, card]));
    const visible = new Set();
    active.sort((a,b) =>
      String(a.display_name || '').localeCompare(String(b.display_name || ''), 'en', {sensitivity:'base'}) ||
      String(a.user_id || '').localeCompare(String(b.user_id || '')));
    active.forEach((r, index) => {
      const id = String(r.user_id);
      visible.add(id);
      let card = existing.get(id);
      if (!card) {
        card = document.createElement('article');
        card.className = 'room-person-card';
        card.dataset.userId = id;
        card.innerHTML = "<div class='room-person-card-top'><div class='room-avatar'></div><div class='room-person-status-stack'><span class='room-person-status'>Studying now</span><div class='room-person-follow-slot'></div></div></div>" +
          "<div class='room-person-card-name-row'><div class='room-person-card-name'></div><span class='room-person-card-rank' title='Daily rank among all Study Room members'></span></div>" +
          "<div class='room-person-card-subject'></div><div class='room-person-card-divider'></div>" +
          "<div class='room-person-card-time-label'>Today's study time</div><div class='room-person-card-time'></div>";
        const nameTrigger=card.querySelector(".room-person-card-name");
        nameTrigger.classList.add("slr-profile-name-trigger");
        nameTrigger.setAttribute("role","button");
        nameTrigger.tabIndex=0;
        const showRoomProfile=()=>window.StudyLabProfileView?.open({userId:id});
        nameTrigger.addEventListener("click",showRoomProfile);
        nameTrigger.addEventListener("keydown",event=>{
          if(event.key==="Enter"||event.key===" "){
            event.preventDefault();
            showRoomProfile();
          }
        });
        const avatar = card.querySelector('.room-avatar');
        avatar.classList.add('slr-neon-avatar');
      }
      // Small translucent follow button is independent of timer/ranking UI.
      // Never add one to your own card or create duplicates on live refresh.
      if (id !== userId && !card.querySelector('.sl-follow-btn')) {
        const followButton = window.StudyLabFollow?.makeButton(id,{compact:true,followOnly:true});
        if (followButton) card.querySelector('.room-person-follow-slot')?.append(followButton);
      }
      const avatar = card.querySelector('.room-avatar');
      const isNewCard = !avatar.dataset.slAvatarUser;
      if (isNewCard) {
        const gender = r.gender === 'female' ? 'female' : 'male';
        if (avatar.dataset.gender !== gender) {
          avatar.classList.remove('room-avatar-female','room-avatar-male');
          setGenderIcon(avatar, r.gender);
          avatar.dataset.gender = gender;
        }
        window.StudyLabAvatar?.decorate(avatar,id);
      }
      const number = dailyPositions.get(id);
      const hasMetalRank = updateMetalRank(avatar, number, rankedToday[number-1]?.score, 'Daily');
      if (!hasMetalRank) avatar.title = r.session_presence_state === 'away'
        ? 'Away · timer continues to target' : 'Studying now';
      const badge = card.querySelector('.room-person-card-rank');
      setLiveText(badge, number ? '#' + number : '—');
      badge.toggleAttribute('data-slr-rank-replaced', hasMetalRank);
      badge.setAttribute('aria-label', number ? 'Daily rank number ' + number : 'No daily rank');
      setLiveText(card.querySelector('.room-person-status'),
        r.session_presence_state === 'away' ? 'Away' : 'Studying now');
      const liveName = card.querySelector('.room-person-card-name');
      if (isNewCard) {
        window.StudyLabProfileView?.bindTarget?.(card,id,r.display_name,{keyboard:false});
        setLiveText(liveName, r.display_name || 'Student');
        liveName.setAttribute('aria-label','View profile of '+(r.display_name||'Student'));
        liveName.title=r.display_name||'Student';
        window.StudyLabNameMark?.decorate(liveName, id);
        setLiveText(card.querySelector('.room-person-card-subject'), r.subject || '—');
      }
      const saved = r.today_date === today ? Number(r.today_seconds) || 0 : 0;
      setLiveText(card.querySelector('.room-person-card-time'), profileDuration(saved + pendingSeconds(r, boundary)));
      if (people.children[index] !== card) people.insertBefore(card, people.children[index] || null);
      if (isNewCard) window.StudyLabPlus?.decorateName?.(liveName,id);
    });
    for (const card of [...people.querySelectorAll('.room-person-card')]) {
      if (!visible.has(card.dataset.userId)) card.remove();
    }
  }
  // Rank movement is tab-local and uses only the already-loaded leaderboard.
  // Keep at most four snapshots, with separate daily/weekly and Island/Batch baselines.
  const rankMovementSnapshots = new Map();
  let lastMovementContext = '';
  let movementStorageOwner = null;
  function restoreRankMovement() {
    if (!userId || movementStorageOwner === userId) return;
    movementStorageOwner = userId;
    rankMovementSnapshots.clear();
    lastMovementContext = '';
    try {
      const saved = JSON.parse(sessionStorage.getItem('studylab:rank-movement:v1:' + userId) || 'null');
      if (!Array.isArray(saved)) return;
      for (const item of saved.slice(-4)) {
        if (!item || typeof item.scope !== 'string' || typeof item.context !== 'string' ||
            !Array.isArray(item.positions) || !Array.isArray(item.changes)) continue;
        rankMovementSnapshots.set(item.scope, {
          context: item.context,
          positions: new Map(item.positions),
          changes: new Map(item.changes)
        });
      }
    } catch (_) {
      rankMovementSnapshots.clear();
    }
  }
  function saveRankMovement() {
    if (!userId) return;
    try {
      const saved = [...rankMovementSnapshots].slice(-4).map(([scope, snapshot]) => ({
        scope,
        context: snapshot.context,
        positions: [...snapshot.positions],
        changes: [...(snapshot.changes || new Map())]
      }));
      sessionStorage.setItem('studylab:rank-movement:v1:' + userId, JSON.stringify(saved));
    } catch (_) {}
  }
  let boardVisible = true, lastRenderedScope = '';
  // Preserve the last seen order while the rank panel is out of view. Data
  // and timers keep refreshing normally; only presentation is deferred.
  if (board && typeof window.IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length-1];
      if (!entry) return;
      const wasVisible = boardVisible;
      boardVisible = entry.isIntersecting;
      if (boardVisible && !wasVisible && client && lastFullSyncAt) renderBoard();
    },{threshold:0});
    observer.observe(board);
    window.addEventListener('pagehide',event=>{if(!event.persisted)observer.disconnect();});
    document.addEventListener('visibilitychange',()=>{
      if (!document.hidden && boardVisible && client && lastFullSyncAt) renderBoard();
    });
  }
  function rankMovement(ranked, ownBatch) {
    restoreRankMovement();
    const scope = (ownBatch ? 'batch' : 'island') + ':' + selectedBoard;
    const period = selectedBoard === 'daily' ? dayKey(new Date()) : weekStart(new Date());
    const context = scope + ':' + period + ':' + userId + (ownBatch ? ':' + batchYear : '');
    const ready = !ownBatch || (batchOwner === userId && batchMembers !== null && Boolean(batchYear));
    const previous = rankMovementSnapshots.get(scope);
    const comparable = ready && previous?.context === context;
    const positions = new Map();
    if (ready) {
      ranked.forEach((r,i) => {
        if (!(r.score > 0)) return;
        positions.set(String(r.user_id),i+1);
      });
    }

    // renderBoard() also runs for harmless UI repaints (the 10-second clock
    // refresh, tab focus and visibility changes). Do not erase a real movement
    // just because the same positions were rendered again.
    const samePositions = comparable && positions.size === previous.positions.size &&
      [...positions].every(([id,position]) => previous.positions.get(id) === position);
    if (samePositions) {
      lastMovementContext = context;
      return {changes:previous.changes || new Map(),animate:false};
    }

    const changes = new Map();
    if (comparable) {
      for (const [id,position] of positions) {
        if (!previous.positions.has(id)) continue;
        const delta = previous.positions.get(id) - position;
        if (delta) changes.set(id,delta);
      }
    }
    const animate = comparable && lastMovementContext === context && changes.size > 0;
    if (ready) {
      rankMovementSnapshots.delete(scope);
      rankMovementSnapshots.set(scope,{context,positions,changes});
      while (rankMovementSnapshots.size > 4) rankMovementSnapshots.delete(rankMovementSnapshots.keys().next().value);
      saveRankMovement();
    }
    lastMovementContext = ready ? context : '';
    return {changes,animate};
  }
  function setRankMovement(node, delta) {
    const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'steady';
    const title = delta ? (delta > 0 ? 'Moved up ' : 'Moved down ') + Math.abs(delta) +
      (Math.abs(delta) === 1 ? ' place' : ' places') + ' since last observed ranking'
      : 'No observed rank movement';
    setLiveText(node, delta ? (delta > 0 ? '↑' : '↓') + Math.abs(delta) : '–');
    if (node.dataset.direction !== direction) node.dataset.direction = direction;
    node.title = title;
    node.setAttribute('aria-label',title);
  }
  // FLIP only a small number of visible, actually moved rows, never the
  // full leaderboard. No animation on a tab change or reduced-motion setting.
  function captureRankMotion(existing, movement) {
    const previous = new Map();
    if (!movement.animate || document.hidden ||
        document.documentElement.dataset.slPerformance === 'lite' ||
        document.documentElement.dataset.slLite === 'on' ||
        typeof window.matchMedia !== 'function' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        typeof window.Element.prototype.animate !== 'function') return previous;
    const bounds = board.getBoundingClientRect();
    if (bounds.height <= 0 || bounds.bottom <= 0 || bounds.top >= window.innerHeight) return previous;
    for (const id of movement.changes.keys()) {
      const row = existing.get(id);
      if (!row) continue;
      const rect = row.getBoundingClientRect();
      if (rect.bottom > Math.max(0,bounds.top) && rect.top < Math.min(window.innerHeight,bounds.bottom)) {
        previous.set(row,rect.top);
        if (previous.size >= 24) break;
      }
    }
    return previous;
  }
  function playRankMotion(previous) {
    const moves = [];
    for (const [row,top] of previous) {
      if (!row.isConnected) continue;
      const offset = top - row.getBoundingClientRect().top;
      if (Math.abs(offset) >= 1 && Math.abs(offset) <= 240) moves.push([row,offset]);
    }
    for (const [row,offset] of moves) row.animate(
      [{transform:'translateY('+offset+'px)'},{transform:'translateY(0)'}],
      {duration:180,easing:'ease-out'});
  }
  function renderBoard() {
    const ownBatch=rankScope==='batch';
    const scopeKey=rankScope+':'+selectedBoard+':'+userId+(ownBatch?':'+batchYear:'');
    // A newly selected scope always renders. Same-scope offscreen refreshes
    // retain the old DOM so re-entry can animate old positions to current ones.
    if ((!boardVisible || document.hidden) && lastRenderedScope===scopeKey &&
        board.querySelector('.room-rank[data-user-id]')) return;
    if (ownBatch && batchLoading && batchMembers===null) {
      showRoomSkeletons(board,'ranks');
      if(batchStatus){batchStatus.hidden=false;setLiveText(batchStatus,batchMessage);}
      return;
    }
    clearRoomSkeletons(board);
    lastRenderedScope=scopeKey;
    const ranked = rankedRoomRows(selectedBoard).filter(r=>!ownBatch||(batchOwner===userId&&batchMembers?.has(String(r.user_id))));
    const movement = rankMovement(ranked, ownBatch);
    if(batchStatus){batchStatus.hidden=!ownBatch;setLiveText(batchStatus,ownBatch?batchMessage:"");}
    if (!ranked.length) {
      let empty = board.querySelector('.room-empty');
      if (!empty || board.children.length !== 1) {
        empty = document.createElement('p');
        empty.className = 'room-empty';
        board.replaceChildren(empty);
      }
      illustrateRoomEmpty(empty, 'ranks', ownBatch?(batchYear?'No students in your batch have Study Room records yet.':batchMessage||'Loading your batch rankings…'):'The leaderboard will appear as students study.');
    } else {
      board.querySelector('.room-empty')?.remove();
      const existing = new Map([...board.querySelectorAll('.room-rank[data-user-id]')]
        .map(item => [item.dataset.userId, item]));
      const previousMotion = captureRankMotion(existing, movement);
      const visible = new Set();
      ranked.forEach((r,i) => {
        const id = String(r.user_id);
        visible.add(id);
        let item = existing.get(id);
        if (!item) {
          item = document.createElement('div');
          item.className = 'room-rank';
          item.dataset.userId = id;
          item.innerHTML = "<span class='room-rank-number'></span><div class='room-avatar'></div>" +
            "<div class='room-rank-info'><strong></strong><span class='room-rank-subject'></span></div><span class='slr-rank-movement' role='img'></span><span class='room-time'></span>";
        }
        item.dataset.plusRankPeriod=selectedBoard;
        const avatar = item.querySelector('.room-avatar');
        const gender = r.gender === 'female' ? 'female' : 'male';
        if (avatar.dataset.gender !== gender) {
          avatar.classList.remove('room-avatar-female','room-avatar-male');
          setGenderIcon(avatar, r.gender);
          avatar.dataset.gender = gender;
        }
        window.StudyLabAvatar?.decorate(avatar,id);
        const number = item.querySelector('.room-rank-number');
        const hasMetalRank = updateMetalRank(avatar, i+1, r.score,
          (ownBatch ? 'Batch ' : 'Island ') + (selectedBoard === 'daily' ? 'daily' : 'weekly'));
        setLiveText(number, i+1);
        number.toggleAttribute('data-slr-rank-replaced', hasMetalRank);
        window.StudyLabProfileView?.bindTarget?.(item,id,r.display_name);
        const rankName = item.querySelector('.room-rank-info strong');
        setLiveText(rankName, r.display_name || 'Student');
        window.StudyLabNameMark?.decorate(rankName, id);
        setLiveText(item.querySelector('.room-rank-subject'), r.subject || '—');
        setRankMovement(item.querySelector('.slr-rank-movement'), movement.changes.get(id) || 0);
        setLiveText(item.querySelector('.room-time'), compact(r.score));
        if (board.children[i] !== item) board.insertBefore(item, board.children[i] || null);
        window.StudyLabPlus?.decorateName?.(rankName,id);
      });
      for (const item of [...board.querySelectorAll('.room-rank')]) {
        if (!visible.has(item.dataset.userId)) item.remove();
      }
      playRankMotion(previousMotion);
    }
    dailyTab.classList.toggle('active', selectedBoard === 'daily');
    weeklyTab.classList.toggle('active', selectedBoard === 'weekly');
    dailyTab.setAttribute('aria-pressed', String(selectedBoard === 'daily'));
    weeklyTab.setAttribute('aria-pressed', String(selectedBoard === 'weekly'));
  }
  // Heartbeats fetch only the student's record. The shared leaderboard is
  // refreshed on a coalesced realtime signal and a 60-second fallback.
  async function refreshOwnRow() {
    if (!client || !userId) return;
    const {data, error} = await client.from('study_room_live').select(
      'user_id,display_name,gender,subject,is_studying,session_active,session_started_at,session_elapsed_seconds,session_date,last_heartbeat_at,today_seconds,today_date,week_seconds,week_start,updated_at,session_expired_at,session_presence_state,session_target_seconds,session_target_reached_at,session_away_since_at,session_away_pending_seconds'
    ).eq('user_id', userId).maybeSingle();
    if (error) throw error;
    rows = rows.filter(row => row.user_id !== userId);
    if (data) rows.push(data);
    member = data || null;
    window.dispatchEvent(new CustomEvent('studylab:study-room-member-state', {detail: member}));
    updateSessionUI(member);
    renderPeople();
    renderBoard();
    updatePersonal();
  }
  function scheduleGlobalRefresh() {
    if (fullSyncTimer || !client) return;
    const delay = Math.max(1200, 20000 - (Date.now() - lastFullSyncAt));
    fullSyncTimer = setTimeout(() => {
      fullSyncTimer = null;
      loadRows().catch(error => console.error('Study Room shared refresh failed', error));
    }, delay);
  }
  async function loadRows() {
    const {data,error} = await client.from('study_room_live').select(
      'user_id,display_name,gender,subject,is_studying,session_active,session_started_at,session_elapsed_seconds,session_date,last_heartbeat_at,today_seconds,today_date,week_seconds,week_start,updated_at,session_expired_at,session_presence_state,session_target_seconds,session_target_reached_at,session_away_since_at,session_away_pending_seconds'
    );
    if (error) throw error;
    rows = data || [];
    lastFullSyncAt = Date.now();
    if(rankScope==='batch')void refreshBatchMembers();
    member = rows.find(r => r.user_id === userId) || null;
    window.dispatchEvent(new CustomEvent('studylab:study-room-member-state', {detail: member}));
    updateSessionUI(member);
    renderPeople();
    renderBoard();
    updatePersonal();
  }
  async function callRpc(name, args) {
    const {error} = await client.rpc(name, args || {});
    if (error) throw error;
  }
  function heartbeatWasRecentlySuccessful() {
    try {
      const key = "studylab:study-room-heartbeat:" + userId;
      return Date.now() - Number(localStorage.getItem(key) || 0) < 15000;
    } catch (_) { return false; }
  }
  async function heartbeat(isRetry = false) {
    if (!client || !userId || !member?.is_studying) return;
    if (heartbeatWasRecentlySuccessful()) {
      try { await refreshOwnRow(); }
      catch (e) { console.error('Could not refresh shared Study Room timer state', e); }
      return;
    }
    if (heartbeatPromise) return heartbeatPromise;
    heartbeatPromise = (async () => {
      try {
        await callRpc('study_room_heartbeat');
        try { localStorage.setItem("studylab:study-room-heartbeat:" + userId, String(Date.now())); } catch (_) {}
        if (heartbeatRetryTimer) {
          clearTimeout(heartbeatRetryTimer);
          heartbeatRetryTimer = null;
        }
        await refreshOwnRow();
      } catch (e) {
        console.error('Study Room heartbeat failed', e);
        // One short retry for a transient network failure; the next normal
        // heartbeat remains on the regular 20-second schedule.
        if (!isRetry && !heartbeatRetryTimer) {
          heartbeatRetryTimer = setTimeout(() => {
            heartbeatRetryTimer = null;
            heartbeat(true);
          }, 15000);
        }
      } finally {
        heartbeatPromise = null;
      }
    })();
    return heartbeatPromise;
  }
  async function startStudy() {
    if (sessionAction) return;
    if (!subject.value) {
      subject.setAttribute("aria-invalid", "true");
      subject.classList.add("room-subject-required");
      subject.style.setProperty("border-color", "#ef4444", "important");
      subject.style.setProperty("box-shadow", "0 0 0 3px rgba(239,68,68,.18)", "important");
      subject.style.setProperty("color", "#ef4444", "important");
      say("Please select subject first", true);
      window.StudyRoomSubjectPicker?.sync?.();
      if (window.StudyRoomSubjectPicker) window.StudyRoomSubjectPicker.focus();
      else subject.focus();
      window.StudyLabDeviceFeedback?.errorFeedback(document.activeElement===document.body?subject:document.activeElement);
      return;
    }

    const isPomodoro = window.StudyRoomPomodoro?.getMode?.() === 'pomodoro';
    const hasExistingSession = Boolean(member?.session_active);
    // Pomodoro uses its own 25-minute server cycle and must not depend on the
    // hidden Target Time hour/minute selectors.
    const target = isPomodoro ? null : (hasExistingSession
      ? Number(member.session_target_seconds) || selectedTargetSeconds()
      : selectedTargetSeconds());
    if (!isPomodoro && (!target || target < 60 || (!hasExistingSession && target > 39540))) {
      showTargetError();
      return;
    }

    subject.removeAttribute("aria-invalid");
    subject.classList.remove("room-subject-required");
    subject.style.removeProperty("border-color");
    subject.style.removeProperty("box-shadow");
    subject.style.removeProperty("color");
    clearTargetError();

    sessionAction = hasExistingSession ? 'continue' : 'start';
    updateSessionUI(member);
    try {
      await callRpc("study_room_set_subject", { p_subject: subject.value });
      if (isPomodoro) {
        const cycles = Math.max(1, Math.min(10, Number(window.StudyRoomPomodoro.getCycleCount?.()) || 1));
        await callRpc('study_room_pomodoro_start', { p_cycle_count: cycles });
        await loadRows();
        await refreshPomodoroState();
        await heartbeat();
        say("Your Pomodoro schedule is running on the server. Focus and break transitions continue when this device is offline.");
      } else {
        // The Target Time RPC and its existing target/credit behaviour remain unchanged.
        await callRpc("study_room_start", { p_target_seconds: hasExistingSession ? Math.min(target, 39540) : target });
        await loadRows();
        await heartbeat();
        say("Your study session has started. If you leave the Study Room, it continues until your target and then pauses.");
      }
    } catch (e) {
      say("Could not start the study session: " + e.message, true);
    } finally {
      sessionAction = null;
      updateSessionUI(member);
    }
  }
  async function pauseStudy() {
    if (sessionAction || !member?.is_studying) return;
    sessionAction = 'pause';
    updateSessionUI(member);
    pause.textContent = 'Pausing…';
    try {
      // Let an already-running heartbeat finish before the explicit pause RPC.
      // The database pause function then settles the final interval atomically.
      if (heartbeatPromise) await heartbeatPromise;
      if (window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') {
        await callRpc('study_room_pomodoro_pause');
        await refreshPomodoroState();
      } else {
        await callRpc('study_room_pause');
      }
      await loadRows();
      refreshPersonalHistory(); // server credits are committed by the pause RPC
      say('Your study session is paused. Press Continue to resume it.');
    } catch (e) {
      say('Could not pause the study session: ' + e.message, true);
      try { await loadRows(); } catch (_) {}
    } finally {
      sessionAction = null;
      updateSessionUI(member);
    }
  }
  async function endStudy() {
    if (sessionAction) return;
    try {
      if (window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') {
        await callRpc('study_room_pomodoro_end');
        await refreshPomodoroState();
      } else {
        await callRpc('study_room_end');
      }
      await loadRows();
      refreshPersonalHistory(); // immediate personal-history refresh, not the 60s fallback
      targetHours.value = '0';
      targetMinutes.value = '0';
      updatePersonal();
      say('Your study session has ended. Your recorded study time is saved.');
    } catch (e) { say('Could not end the study session: ' + e.message, true); }
  }
  function timerSnapshot() {
    const today = dayKey(new Date());
    const base = member && (member.session_active || member.is_studying)
      ? Math.max(0, Number(member.session_elapsed_seconds) || 0) : 0;
    const live = pendingSeconds(member, 0);
    return {
      ready: Boolean(member),
      isStudying: Boolean(member?.is_studying),
      sessionActive: Boolean(member?.session_active),
      elapsedSeconds: base + live,
      todaySeconds: member && member.today_date === today ? Math.max(0, Number(member.today_seconds) || 0) : 0,
      pendingTodaySeconds: pendingSeconds(member, startOfDay(today)),
      todayDate: today,
      weekSeconds: member?.week_start === weekStart(new Date()) ? Math.max(0, Number(member?.week_seconds) || 0) : 0,
      pendingWeekSeconds: pendingSeconds(member, startOfDay(weekStart(new Date()))),
      subject: member?.session_active ? (member.subject || subject.value || '') : (subject.value || ''),
      status: member?.session_presence_state === 'away' ? 'Away' : member?.is_studying ? 'Studying' : member?.session_active ? 'Paused' : 'Not studying',
      sessionPresenceState: member?.session_presence_state || 'paused',
      targetSeconds: Number(member?.session_target_seconds) || 0,
      lastHeartbeatAt: member?.last_heartbeat_at || null,
      sessionStartedAt: member?.session_started_at || null,
      targetReachedAt: member?.session_target_reached_at || null,
      updatedAt: member?.updated_at || null,
      sessionExpiredAt: member?.session_expired_at || null,
      pomodoro: pomodoroState,
      dailyRank
    };
  }
  function emitTimerState() {
    window.dispatchEvent(new CustomEvent('studylab:study-room-timer', {detail: timerSnapshot()}));
  }
  async function refreshPomodoroState() {
    if (!client || !userId) return null;
    if (pomodoroRefreshPromise) return pomodoroRefreshPromise;
    pomodoroRefreshPromise = (async () => {
      try {
        const {data,error} = await client.rpc('study_room_pomodoro_state');
        if (error) throw error;
        pomodoroState = data && typeof data === 'object' ? data : null;
        window.dispatchEvent(new CustomEvent('studylab:study-room-pomodoro-state', {detail:pomodoroState}));
        emitTimerState();

        // A server break can start the next focus while this page was asleep.
        // Reconcile the existing member row so the original presence/heartbeat
        // controls and the Pomodoro buttons see the same server state.
        const phase = pomodoroState?.phase;
        const needsMemberRefresh = phase === 'focus'
          ? (!member?.is_studying || member?.session_presence_state === 'away')
          : Boolean(member?.is_studying);
        if (needsMemberRefresh) {
          await refreshOwnRow();
          if (phase === 'focus' && !document.hidden && document.hasFocus() &&
              member?.is_studying && member?.session_presence_state === 'away') {
            await callRpc('study_room_presence_at', {
              p_is_present: true,
              p_transition_at: new Date().toISOString()
            });
            await refreshOwnRow();
          }
        }
        return pomodoroState;
      } catch (error) {
        // The migration may not yet be applied in a deploy preview. Keep the
        // existing Target Time timer working and retry without breaking the room.
        console.warn('Server Pomodoro state is not available yet', error);
        return null;
      } finally {
        pomodoroRefreshPromise = null;
      }
    })();
    return pomodoroRefreshPromise;
  }
  window.StudyRoomTimer = {
    getState:timerSnapshot,start:startStudy,pause:pauseStudy,end:endStudy,
    getPomodoroState:()=>pomodoroState,refreshPomodoroState,
    getClient:()=>client,getUserId:()=>userId,getMember:()=>member
  };
  window.addEventListener('studylab:study-room-pomodoro-mode', event => {
    if (event.detail?.mode === 'pomodoro') refreshPomodoroState();
  });
  async function init() {
    if (!cfg || !window.supabase || !window.StudyLabAccount) {
      say('Real-time sync is not configured yet. Add your Supabase Project URL and anon/public key in assets/js/study-room-config.js, then run the SQL in supabase/study-room.sql.', true);
      join.disabled = true; pause.disabled = true; leave.disabled = true;
      liveLabel.textContent = 'Setup required';
      activeCount.textContent = '—'; weeklyHours.textContent = '—';
      people.innerHTML = '<p class="room-empty">Live attendance appears after the database is connected.</p>';
      board.innerHTML = '<p class="room-empty">Real rankings will appear after setup. No sample scores are shown.</p>';
      return;
    }
    try {
      showRoomSkeletons(people,'attendance');
      showRoomSkeletons(board,'ranks');
      const account = window.StudyLabAccount;
      if (!account?.ready) throw new Error('StudyLab account is unavailable. Reload the page and try again.');
      await account.ready;
      client = account.client;
      const user = account.getUser?.();
      if (!client || !user?.id) throw new Error('StudyLab student identity is unavailable.');
      userId = user.id;
      const {data: sessionData, error: sessionError} = await client.auth.getSession();
      if (sessionError) throw sessionError;
      accessToken = sessionData?.session?.access_token || null;
      client.auth.onAuthStateChange((_event, session) => {
        accessToken = session?.access_token || null;
      });
      const profile = await account.getProfile(true);
      if (!isProfileComplete(profile)) {
        join.disabled = true; pause.disabled = true; leave.disabled = true;
        say('Complete your profile to enter the Study Room.', true);
        clearRoomSkeletons(people);clearRoomSkeletons(board);
        people.innerHTML='<p class="room-empty">Complete your profile to view live attendance.</p>';
        board.innerHTML='<p class="room-empty">Complete your profile to view rankings.</p>';
        const resumeAfterProfileSave = event => {
          if (!isProfileComplete(event.detail)) return;
          window.removeEventListener('studylab-profile-updated', resumeAfterProfileSave);
          init();
        };
        window.addEventListener('studylab-profile-updated', resumeAfterProfileSave);
        return;
      }
      await callRpc('study_room_ensure_profile');
      // Record a genuine Study Room visit. This is separate from broad
      // updated_at timestamps used by housekeeping and ranking refreshes.
      await callRpc('study_room_record_visit');
      // Returning to a visible room counts as visiting again, even when a
      // tab has been parked in the background for a long time. Recreate an
      // expired progress row if the 30-day cleanup already ran.
      document.addEventListener('visibilitychange', async () => {
        if(document.hidden || !client || !userId)return;
        try {
          await callRpc('study_room_ensure_profile');
          await callRpc('study_room_record_visit');
        } catch(error) {
          console.warn('Could not update Study Room last visit', error);
        }
      });
      await loadRows();
      if (window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') await refreshPomodoroState();
      if (pomodoroRefreshInterval) clearInterval(pomodoroRefreshInterval);
      pomodoroRefreshInterval = setInterval(() => {
        if (!document.hidden && window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') refreshPomodoroState();
      }, 60000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) refreshPomodoroState();
      });
      let pullRefreshing=false;
      window.StudyLabPullRefresh?.register('room',async()=>{
        if(pullRefreshing)return;
        pullRefreshing=true;
        try{await loadRows();}finally{pullRefreshing=false;}
      },target=>document.documentElement.hasAttribute('data-sl-phone')?['#leaderboardSection','#phone-attendance'].includes(location.hash):Boolean(target?.closest?.('#leaderboardSection,#peopleGrid')));
      startRoomPresenceLifecycle();
      // PR #108: heartbeat-safe Realtime. After the isolated SQL migration,
      // publish compact state-change events only (start, pause, away, end,
      // subject, rollovers). Heartbeats and crediting RPCs still run unchanged,
      // but their 20-second row updates no longer fan out to every student.
      //
      // Preview / pre-migration compatibility: if the signal table does not
      // exist yet, retain the original listeners. Never break the existing room.
      let signalSupported = false;
      try {
        const capability = await client.from('study_room_change_signals')
          .select('user_id').limit(1);
        signalSupported = !capability.error;
      } catch (_) { /* original publication remains until migration */ }
      const channel = client.channel(signalSupported ? 'study-room-state-signals' : 'study-room-live');
      if (signalSupported) {
        channel.on('postgres_changes',
          {event:'*',schema:'public',table:'study_room_change_signals'}, payload => {
            // Cross-device changes to this student's session appear promptly.
            if (payload.new?.user_id === userId) {
              refreshOwnRow().catch(e => console.error('Could not refresh own Study Room state', e));
            }
            // Preserve coalesced global rankings and all original UI behavior.
            scheduleGlobalRefresh();
          });
      } else {
        channel
          .on('postgres_changes', {event:'*',schema:'public',table:'study_room_members'}, () => {
            scheduleGlobalRefresh();
          })
          .on('postgres_changes', {event:'UPDATE',schema:'public',table:'study_room_members',filter:'user_id=eq.' + userId}, () => {
            refreshOwnRow().catch(e => console.error('Could not refresh own Study Room state', e));
          });
      }
      channel.subscribe();
      join.addEventListener('click', startStudy);
      pause.addEventListener('click', () => {
        if (sessionAction || !member?.session_active) return;
        if (member.is_studying) pauseStudy();
        else if (member.session_presence_state !== 'away') startStudy();
      });
      leave.addEventListener('click', endStudy);
      function reactToPetAction(kind) {
        window.dispatchEvent(new CustomEvent('studylab:pet-action', {detail:{kind}}));
      }
      subject.addEventListener('change', async () => {
        subject.removeAttribute('aria-invalid');
        subject.classList.remove('room-subject-required');
        subject.style.removeProperty('border-color');
        subject.style.removeProperty('box-shadow');
        subject.style.removeProperty('color');
        if (!subject.value) return;
        if (!member?.session_active) {
          reactToPetAction('study-subject');
          return;
        }
        try {
          await callRpc('study_room_set_subject', {p_subject: subject.value});
          await refreshOwnRow();
          refreshPersonalHistory(); // the previous subject's credited interval was settled
          reactToPetAction('study-subject');
        } catch(e) { say('Could not update subject: ' + e.message, true); }
      });
      dailyTab.addEventListener('click', () => { selectedBoard = 'daily'; renderBoard(); reactToPetAction('study-ranks'); });
      weeklyTab.addEventListener('click', () => { selectedBoard = 'weekly'; renderBoard(); reactToPetAction('study-ranks'); });
      [targetHours, targetMinutes].forEach(input => input.addEventListener('input', () => {
        clearTargetError();
        updatePersonal();
        if (selectedTargetSeconds() > 0) reactToPetAction('study-target');
      }));
      if (!window.StudyRoomPresence) heartbeatInterval = setInterval(heartbeat, 60000);
      // Realtime handles ordinary updates. This is only a recovery fallback for missed events.
      // Keep it slow and run it only while the shared board is actually visible.
      rankRefreshInterval = setInterval(() => {
        if (!document.hidden && boardVisible && !heartbeatPromise) {
          loadRows().catch(error => console.error('Could not refresh Study Room rankings', error));
        }
      }, 240000);
      // Refresh visible ranks from already-cached session scores; no new DB calls.
      let lastRankUiRefresh = 0;
      uiInterval = setInterval(() => {
        updatePersonal();
        if (!document.hidden && Date.now() - lastRankUiRefresh >= 10000) {
          lastRankUiRefresh = Date.now();
          renderPeople();
          renderBoard();
        }
      }, 1000);
      window.addEventListener('online', () => {
        presenceController?.refresh();
        heartbeat();
        loadRows().catch(error => console.error("Could not refresh Study Room after reconnecting", error));
      });
      await heartbeat();
      say('Connected to the shared Study Room. Attendance and leaderboard updates are live.');
      if (document.documentElement.hasAttribute('data-sl-phone')) notice.setAttribute('data-sl-phone-room-connected', '');
    } catch (e) {
      console.error(e);
      clearRoomSkeletons(people);clearRoomSkeletons(board);
      say('Supabase connection failed: ' + e.message + '. Check the project URL/key, anonymous sign-in, and SQL setup.', true);
      liveLabel.textContent = 'Connection error';
      join.disabled = true; pause.disabled = true; leave.disabled = true;
      activeCount.textContent = '—'; weeklyHours.textContent = '—';
      people.innerHTML = '<p class="room-empty">Live data is unavailable until the connection is fixed.</p>';
      board.innerHTML = '<p class="room-empty">Leaderboard unavailable.</p>';
    }
  }
  updateSessionUI(null);
  join.disabled = true;
  pause.disabled = true;
  leave.disabled = true;
  init();
})();

/* ── 5. Server-Authoritative Pomodoro (window.StudyRoomPomodoro) ── */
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
    if (!soundEnabled) return;
    window.dispatchEvent(new CustomEvent('studylab:study-room-notification-sound'));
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
  infoText.textContent = "";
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
      window.dispatchEvent(new CustomEvent('studylab:study-room-pomodoro-transition', {
        detail: { from: oldPhase, to: newPhase, completedCycles: Number(next.completed_cycles) || 0 }
      }));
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
    // Do not rewrite Target Time selects during periodic renders. They are
    // user-owned form state; resetting them here erased every selection on the
    // next one-second paint before Start could read it.
  }
  function setMode(next) {
    if (stateNow().sessionActive || !["target","pomodoro"].includes(next) || next === mode) return;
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
    modeButtons.forEach(button => { button.disabled = Boolean(state.sessionActive); });
    cycleSelect.disabled = Boolean(state.sessionActive);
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
  pollHandle = setInterval(render, 1000);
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

/* ── 6. Analytics, Tasks, Streaks, Progress & Workspace Mounting (window.StudyRoomHistory) ── */
/* Study Room analytics: confirmed cloud study credits and private account tasks. */
(async () => {
"use strict";
// Resolve the account before choosing the local, per-student task key.
try { await window.StudyLabAccount?.ready; } catch (_) {}
const $=id=>document.getElementById(id), status=$("yourStatus"), subject=$("studySubject"), layout=document.querySelector(".room-layout");
if(!status||!subject||!layout||$("slLocalStudyAnalytics"))return;
let uid="";try{uid=window.StudyLabAccount?.getUser?.()?.id||"";}catch(_){}
const key="studylab-local-study-analytics-v1:"+(uid||"this-browser");
const dayKey=date=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
const today=()=>dayKey(new Date());
const dateAgo=n=>{const d=new Date(Date.now()+19800000);d.setUTCHours(12,0,0,0);d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
const fmt=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+"h "+String(m).padStart(2,"0")+"m":m+"m";};
const color=n=>{const i=Math.max(0,[...subject.options].findIndex(o=>o.value===n||o.text===n));return "hsl("+((i*137.508)%360).toFixed(1)+" 72% 62%)";};
const blank=()=>({days:{},tasks:[]});
function read(){try{const d=JSON.parse(localStorage.getItem(key)||"null");return d&&typeof d==="object"?{days:d.days||{},tasks:Array.isArray(d.tasks)?d.tasks:[]}:blank();}catch(_){return blank();}}
let data=read(),period="today",activeSession=null,livePendingSeconds=0,livePendingDay=today(),livePendingSubject="";
const xp = window.StudyLabXP;
const accountTasks = Boolean(xp && uid && !window.StudyLabAccount?.getUser?.()?.is_anonymous);
const importedKey = key + ":account-tasks-imported";
let everSynced = false;
try { everSynced = localStorage.getItem(importedKey) === "1"; } catch (_) {}
let taskMode = accountTasks ? "loading" : "local";
let originalTasks = data.tasks;
let taskSaving = false, taskLoading = false, taskRevision = 0;
const sameOwner = () => window.StudyLabAccount?.getUser?.()?.id === uid;
try{activeSession=JSON.parse(localStorage.getItem(key+":active")||"null");}catch(_){activeSession=null;}
const cursorKey=key+":server-cursor";
 let cloudDays=null,cloudSessions=[],cloudEnabled=false;
 let cloudRefreshQueue=Promise.resolve();
 const trackedDaySource=()=>cloudDays?{...Object.fromEntries(Object.entries(data.days).filter(([day])=>day<"2026-11-14")),...cloudDays}:data.days;
 const manualDays=()=>sameOwner()?(window.StudyRoomManual?.getDays?.()||[]):[];
 const daySource=()=>{const tracked=trackedDaySource(),combined={...tracked};for(const row of manualDays()){if(combined[row.local_day]===tracked[row.local_day])combined[row.local_day]={...(tracked[row.local_day]||{})};combined[row.local_day]||={};combined[row.local_day][row.subject]=(Number(combined[row.local_day][row.subject])||0)+Number(row.seconds||0);}return combined;};
 const manualSeconds=(date,subject)=>manualDays().filter(r=>r.local_day===date&&r.subject===subject).reduce((n,r)=>n+Number(r.seconds||0),0);
function readCursor(){try{return JSON.parse(localStorage.getItem(cursorKey)||"null");}catch(_){return null;}}
let serverCursor=readCursor();
function persistCursor(){try{if(serverCursor)localStorage.setItem(cursorKey,JSON.stringify(serverCursor));else localStorage.removeItem(cursorKey);}catch(_){}}

function save(){try{const cutoff=dateAgo(365);Object.keys(data.days).forEach(k=>{if(k<cutoff)delete data.days[k];});localStorage.setItem(key,JSON.stringify({
  days:data.days, tasks:taskMode === "local" ? data.tasks : originalTasks
}));}catch(e){console.warn("StudyLab tracker storage:",e);notice("Browser storage is unavailable or full.");}}
const panel=document.createElement("section");panel.className="room-panel sl-analytics";panel.id="slLocalStudyAnalytics";
panel.innerHTML=[
'<div class="room-panel-head"><div><h2>My Study Analytics</h2><p class="sl-sub">Personal study history · saved on this device</p></div><span class="sl-local">● LOCAL</span></div>',
'<div class="sl-tabs" role="group" aria-label="Analytics period"><button class="active" data-period="today" aria-pressed="true">Today</button><button data-period="7">7 days</button><button data-period="30">30 days</button><button data-period="all">All time</button></div>',
'<div class="sl-summary"><article><span>Tracked total study time</span><strong id="slTotal">0m</strong></article><article><span>Subjects studied</span><strong id="slSubjects">0</strong></article><article><span>Top subject</span><strong id="slTop">—</strong></article></div>',
'<section class="sl-manual-personal sl-manual-report-summary" id="slManualReport" hidden aria-label="Private report breakdown"><strong>Private report totals</strong><p id="slManualReportText"></p><div class="sl-manual-bar"><i class="sl-manual-tracked"></i><i class="sl-manual-added"></i></div><small>Solid: tracked · striped: manual. Manual time is report-only.</small></section><div class="sl-grid"><article class="sl-card"><div class="sl-head"><h3>Subject distribution</h3><small id="slPiePeriod">Today</small></div><div class="sl-pie-wrap"><div class="sl-pie" id="slPie"><span>0m</span></div><div class="sl-legend" id="slLegend"><p class="sl-empty">Start studying to build your chart.</p></div></div></article>',
'<article class="sl-card"><div class="sl-head"><h3>Daily activity</h3><small id="slBarsPeriod">Today</small></div><div class="sl-bars" id="slBars"><p class="sl-empty">Your daily activity will appear here.</p></div></article></div>',
'<article class="sl-card sl-wide"><div class="sl-head"><h3>Time by subject</h3><small>Hours & minutes</small></div><div id="slRows" class="sl-rows"><p class="sl-empty">No study time recorded yet.</p></div></article>',
'<article class="sl-card sl-wide"><div class="sl-head"><div><h3>My study tasks</h3><p class="sl-sub" id="slTaskSyncNote">Plan today and keep unfinished tasks for later.</p></div><small id="slTaskCount">0 remaining</small></div><form id="slTaskForm" class="sl-form"><input id="slTaskInput" maxlength="90" placeholder="Add a task, e.g. Revise vectors" aria-label="New study task" required><button type="submit">Add task</button></form><div id="slTasks" class="sl-tasks"><p class="sl-empty">Add your first study task.</p></div><section id="slManualTaskList" class="sl-manual-task-list" hidden aria-label="Manual task history"><h4>Manual task history</h4><p class="sl-sub">Private study records only · no task completion or XP rewards</p><div id="slManualTaskRows"></div></section></article>',
'<article class="sl-card sl-wide"><div class="sl-head"><h3>Completed tasks</h3><small>Same selected period</small></div><div class="sl-summary sl-task-summary"><article><span>Completed</span><strong id="slTasksDone">0</strong></article><article><span>Remaining</span><strong id="slTasksPending">0</strong></article><article><span>Completion rate</span><strong id="slTasksRate">0%</strong></article></div><div class="sl-task-history-head"><strong>Daily completions</strong><small>Last 7 days</small></div><div class="sl-bars sl-task-bars" id="slTaskBars"><p class="sl-empty">Completed tasks will appear here.</p></div></article>',
'<article class="sl-card sl-wide"><div class="sl-head"><h3>Recent study sessions</h3></div><div id="slSessionHistory" class="sl-rows"><p class="sl-empty">Loading study history...</p></div></article>',
 '<details class="sl-timer-help"><summary>How StudyLab records time</summary><p>Study time is saved to Supabase while you study. Active clocks refresh locally, and server credits are recorded on heartbeats. After leaving the Study Room, a 60-second grace period applies while the page remains open. If the browser closes without reporting its state, server maintenance detects missed heartbeats. Away time can continue up to your target, but unconfirmed time can be removed after midnight. Personal subject history syncs across devices after cloud recording is enabled; tasks and pre-existing browser history remain on this device.</p></details>',
 '<p class="sl-foot" id="slHistoryStorageNote">Study time history and tasks are saved on this device. Cloud synchronization is not connected yet.</p><p id="slNotice" class="sl-notice" role="status" hidden></p>'
].join("");
const content=document.querySelector(".sl-room-content");
const attendance=document.getElementById("peopleGrid")?.closest(".room-panel");
if(attendance) attendance.insertAdjacentElement("afterend",panel); else (content||layout).append(panel);
// Legacy injected <style> removed: styles live in assets/css/study-room.css

let noticeTimer;
function notice(message){const el=$("slNotice");if(!el)return;el.textContent=message;el.hidden=!message;clearTimeout(noticeTimer);if(message)noticeTimer=setTimeout(()=>el.hidden=true,6000);}
function add(name,seconds,day=today(),session=null){
 if(!name||seconds<1)return;
 const amount=Math.floor(seconds);if(amount<1)return;
 data.days[day]||={};
 data.days[day][name]=(Number(data.days[day][name])||0)+amount;
 if(session){session.credits||={};session.credits[day]||={};session.credits[day][name]=(Number(session.credits[day][name])||0)+amount;}
}
function subtractSessionCredits(session){
 if(!session?.credits)return;
 Object.entries(session.credits).forEach(([day,subjects])=>{
  Object.entries(subjects||{}).forEach(([name,seconds])=>{
   if(!data.days[day])return;
   const remaining=Math.max(0,(Number(data.days[day][name])||0)-(Number(seconds)||0));
   if(remaining)data.days[day][name]=remaining;else delete data.days[day][name];
  });
  if(data.days[day]&&!Object.keys(data.days[day]).length)delete data.days[day];
 });
}
function saveSession(){try{if(activeSession)localStorage.setItem(key+":active",JSON.stringify(activeSession));else localStorage.removeItem(key+":active");}catch(_){}}
function syncRoomSession(state){
 if(!state?.ready)return;
 const day=state.todayDate||today();
 const seconds=Math.max(0,Math.floor(Number(state.todaySeconds)||0));
 const currentSubject=state.subject||subject.value||"Other";
 const stateUpdatedAt=state.updatedAt?new Date(state.updatedAt).getTime():0;
 if(serverCursor&&stateUpdatedAt&&Number(serverCursor.updatedAt||0)>stateUpdatedAt)return;
 livePendingSeconds=Math.max(0,Math.floor(Number(state.pendingTodaySeconds)||0));
 livePendingDay=day;livePendingSubject=currentSubject;
 if(state.sessionExpiredAt){
  if(!activeSession){try{activeSession=JSON.parse(localStorage.getItem(key+":active")||"null");}catch(_){activeSession=null;}}
  subtractSessionCredits(activeSession);
  activeSession=null;saveSession();serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};persistCursor();save();render(false);
  if(typeof renderStreaks==="function")renderStreaks();
  return;
 }
 if(!serverCursor){
  // Establish a baseline without importing old server totals into local history.
  // Existing browser history is retained; future increments follow server credits.
  serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};
  persistCursor();
 }else if(serverCursor.day!==day){
  // Colombo midnight resets the server's daily counter. Never carry yesterday's
  // cursor into the new day or manufacture a negative/duplicate interval.
  serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};
  persistCursor();
 }else{
  const delta=seconds- Math.max(0,Math.floor(Number(serverCursor.seconds)||0));
  if(delta>0&&!cloudEnabled){
   if(!activeSession&&state.sessionActive){
    try{activeSession=JSON.parse(localStorage.getItem(key+":active")||"null");}catch(_){activeSession=null;}
   }
   if(state.sessionActive&&!activeSession)activeSession={subject:serverCursor.subject||currentSubject,credits:{}};
   add(serverCursor.subject||currentSubject,delta,day,state.sessionActive?activeSession:null);
   save();
   if(typeof renderStreaks==="function")renderStreaks();
  }
  serverCursor={day,seconds,subject:currentSubject,updatedAt:state.updatedAt||null};
  persistCursor();
 }
 if(!cloudEnabled&&state.sessionActive){
  if(!activeSession)activeSession={subject:currentSubject,credits:{}};
  activeSession.subject=currentSubject;
  saveSession();
 }else if(!cloudEnabled&&activeSession){
  activeSession=null;saveSession();
 }
 render(false);
}
// Plus reports read the existing confirmed daily history; no timer or rank writes.
const report=document.createElement("article");report.className="sl-card sl-wide sl-plus-study-report";report.hidden=true;
const reportHead=document.createElement("div");reportHead.className="sl-head";const reportTitle=document.createElement("h3");reportTitle.textContent="Advanced study report";const reportMark=document.createElement("small");reportMark.textContent="✦ Plus";reportHead.append(reportTitle,reportMark);
const reportNote=document.createElement("p");reportNote.className="sl-sub";
const reportContent=document.createElement("div");reportContent.className="sl-summary sl-plus-report-grid";
const reportUnlock=document.createElement("button");reportUnlock.type="button";reportUnlock.className="slws-button";reportUnlock.textContent="Explore StudyLab Plus";reportUnlock.onclick=()=>void window.StudyLabPlus?.open("advanced study reports");
report.append(reportHead,reportNote,reportContent,reportUnlock);panel.querySelector("#slSessionHistory")?.closest("article")?.before(report);
let reportActive=false,reportGeneration=0;
function renderPlusReport(){
 if(report.hidden||!reportActive)return;
 const source=daySource(),sumDay=day=>Object.values(source[day]||{}).reduce((total,n)=>total+Math.max(0,Number(n)||0),0);
 // Compare two completed seven-day periods, so a partial current day does not distort them.
 const recent=Array.from({length:7},(_,i)=>dateAgo(i+1)),prior=Array.from({length:7},(_,i)=>dateAgo(i+8));
 const total=recent.reduce((n,day)=>n+sumDay(day),0),previous=prior.reduce((n,day)=>n+sumDay(day),0),active=recent.filter(day=>sumDay(day)>0).length,best=Math.max(0,...recent.map(sumDay));
 const change=previous?((total-previous)/previous*100):null;
 const stats=[["Last 7 completed days",fmt(total)],["Previous 7 days",fmt(previous)],["Change",change===null?"No comparison yet":(change>0?"+":"")+Math.round(change)+"%"],["Average per recorded day",active?fmt(total/active):"—"],["Days with recorded study",active+" / 7"],["Longest recorded day",best?fmt(best):"—"]];
 reportContent.replaceChildren();for(const [name,value] of stats){const card=document.createElement("article"),label=document.createElement("span"),number=document.createElement("strong");label.textContent=name;number.textContent=value;card.append(label,number);reportContent.append(card);}
 reportNote.textContent=(cloudEnabled?"Confirmed account history":"Available local history")+" · Excludes today's unfinished activity. Rest days are normal.";
}
async function refreshPlusReport(){
 const api=window.StudyLabPlus,account=window.StudyLabAccount,generation=++reportGeneration;
 if(!api||!uid||account?.getUser?.()?.id!==uid){report.hidden=true;return;}
 const state=await api.ownAppearance(),preview=/^(?:deploy-preview-[0-9]+--studylablk\.netlify\.app|localhost|127\.0\.0\.1)$/.test(location.hostname),available=state.active||preview||(await api.status()).enabled;
 if(generation!==reportGeneration||account.getUser()?.id!==uid)return;
 reportActive=state.active;report.hidden=!available;reportContent.hidden=!reportActive;reportUnlock.hidden=reportActive;
 if(!reportActive)reportNote.textContent="Compare completed weeks and review your own study history with Plus.";else renderPlusReport();
}
document.addEventListener("studylab:plus-changed",()=>void refreshPlusReport());
void refreshPlusReport();
window.addEventListener("studylab:study-room-timer",event=>syncRoomSession(event.detail));
if(window.StudyRoomTimer?.getState)syncRoomSession(window.StudyRoomTimer.getState());
// Subject changes are committed by the server. The subject cursor changes only
// after the server has credited the preceding interval and returned fresh state.
function days(){if(period==="today")return[today()];if(period==="7")return Array.from({length:7},(_,i)=>dateAgo(6-i));if(period==="30")return Array.from({length:30},(_,i)=>dateAgo(29-i));const keys=Object.keys(daySource());if(livePendingSeconds>0)keys.push(livePendingDay);return [...new Set(keys)].sort();}
function totalsFor(list){const out={};list.forEach(day=>Object.entries(daySource()[day]||{}).forEach(([n,s])=>out[n]=(out[n]||0)+(Number(s)||0)));if(livePendingSeconds>0&&list.includes(livePendingDay))out[livePendingSubject]=(out[livePendingSubject]||0)+livePendingSeconds;return Object.entries(out).filter(([,s])=>s>0).sort((a,b)=>b[1]-a[1]);}
function render(includeTasks=true){if(!panel.isConnected)return;const list=days(),totals=totalsFor(list),sum=totals.reduce((a,r)=>a+r[1],0);const manualSum=manualDays().filter(row=>list.includes(row.local_day)).reduce((n,row)=>n+Number(row.seconds||0),0),trackedSum=Math.max(0,sum-manualSum);$("slTotal").textContent=fmt(trackedSum);const reportSummary=$("slManualReport");reportSummary.hidden=!manualSum;$("slManualReportText").textContent=fmt(sum)+" report total · "+fmt(trackedSum)+" tracked · "+fmt(manualSum)+" manual";reportSummary.querySelector(".sl-manual-tracked").style.width=(trackedSum/Math.max(1,sum)*100)+"%";reportSummary.querySelector(".sl-manual-added").style.width=(manualSum/Math.max(1,sum)*100)+"%";renderManualTaskHistory();$("slSubjects").textContent=totals.length;$("slTop").textContent=totals[0]?.[0]||"—";$("slPiePeriod").textContent=period==="today"?"Today":period==="7"?"7 days":period==="30"?"30 days":"All time";
const pie=$("slPie");let cursor=0;const stops=totals.map(([n,s])=>{const start=cursor/Math.max(1,sum)*100;cursor+=s;return color(n)+" "+start+"% "+(cursor/Math.max(1,sum)*100)+"%";});pie.style.background=stops.length?"conic-gradient("+stops.join(",")+")":"conic-gradient(rgba(120,135,160,.18) 0 100%)";pie.querySelector("span").textContent=fmt(sum);
const legend=$("slLegend");legend.replaceChildren();if(!totals.length){legend.innerHTML='<p class="sl-empty">Start studying to build your chart.</p>';}else totals.forEach(([n,s])=>{const row=document.createElement("div");row.className="sl-legend-row";const dot=document.createElement("i");dot.style.background=color(n);const name=document.createElement("span");name.textContent=n;const value=document.createElement("b");value.textContent=fmt(s);row.append(dot,name,value);legend.append(row);});
const rows=$("slRows");rows.replaceChildren();if(!totals.length)rows.innerHTML='<p class="sl-empty">No study time recorded yet.</p>';else totals.forEach(([n,s])=>{const row=document.createElement("div");row.className="sl-row";const name=document.createElement("span");name.className="sl-row-name";name.textContent=n;const track=document.createElement("span");track.className="sl-track";const fill=document.createElement("i");fill.style.width=(s/totals[0][1]*100)+"%";fill.style.background=color(n);track.append(fill);const time=document.createElement("time");time.textContent=fmt(s);row.append(name,track,time);rows.append(row);});
const bars=$("slBars");bars.replaceChildren();const last=list;const scrollBars=period==="30"||period==="all";bars.classList.toggle("sl-bars-scroll",scrollBars);$("slBarsPeriod").textContent=period==="today"?"Today":period==="7"?"Last 7 days":period==="30"?"Last 30 days":"All recorded days";bars.style.gridTemplateColumns=scrollBars?"none":`repeat(${Math.max(1,last.length)}, minmax(28px, 1fr))`;const barValues=last.map(d=>[d,totalsFor([d])]);const max=Math.max(1,...barValues.map(([,values])=>values.reduce((a,r)=>a+r[1],0)));barValues.forEach(([d,values])=>{const total=values.reduce((a,r)=>a+r[1],0);const col=document.createElement("div");col.className="sl-day";const val=document.createElement("b");val.textContent=total?fmt(total):"";const stack=document.createElement("div");stack.className="sl-stack";values.forEach(([n,s])=>{const manual=Math.min(Number(s),manualSeconds(d,n));for(const [amount,isManual] of [[Number(s)-manual,false],[manual,true]]){if(!amount)continue;const seg=document.createElement("i");seg.className="sl-seg"+(isManual?" sl-manual-segment":"");seg.style.height=(amount/max*135)+"px";seg.style.background=color(n);seg.title=n+": "+fmt(amount)+(isManual?" · Manual":" · Tracked");stack.append(seg);}});const label=document.createElement("small");label.textContent=period==="today"?"Today":new Date(d+"T12:00:00+05:30").toLocaleDateString("en-US",{timeZone:"Asia/Colombo",weekday:"short"});col.append(val,stack,label);bars.append(col);});if(includeTasks)renderTasks();renderPlusReport();}
function notifyPetTask(kind) {
  window.dispatchEvent(new CustomEvent("studylab:pet-action", {detail:{kind}}));
}
function renderTasks(){window.dispatchEvent(new Event("studylab:achievement-records"));const list=$("slTasks");list.replaceChildren();$("slTaskCount").textContent=data.tasks.filter(t=>!t.done).length+" remaining";
const completed=data.tasks.filter(t=>t.done&&t.doneAt&&days().includes(t.doneAt)).length;const pending=data.tasks.filter(t=>!t.done).length;const totalForRate=completed+pending;$("slTasksDone").textContent=completed;$("slTasksPending").textContent=pending;$("slTasksRate").textContent=totalForRate?Math.round(completed/totalForRate*100)+"%":"0%";
const taskBars=$("slTaskBars");taskBars.replaceChildren();const taskDays=Array.from({length:7},(_,i)=>dateAgo(6-i));const counts=taskDays.map(day=>data.tasks.filter(t=>t.done&&t.doneAt===day).length);const maxTasks=Math.max(1,...counts);taskDays.forEach((day,i)=>{const col=document.createElement("div");col.className="sl-day";const val=document.createElement("b");val.textContent=counts[i]||"";const stack=document.createElement("div");stack.className="sl-stack";if(counts[i]){const seg=document.createElement("i");seg.className="sl-seg";seg.style.height=(counts[i]/maxTasks*105)+"px";stack.append(seg);}const label=document.createElement("small");label.textContent=new Date(day+"T12:00:00+05:30").toLocaleDateString("en-US",{timeZone:"Asia/Colombo",weekday:"short"});col.append(val,stack,label);taskBars.append(col);});const day=today(),visibleTasks=data.tasks.filter(t=>taskView==="all"||(t.done?t.doneAt===day:!t.due||t.due<=day));const daily=data.tasks.filter(t=>t.done?t.doneAt===day:!t.due||t.due<=day);taskToday.textContent=daily.filter(t=>t.done).length+" / "+daily.length+" completed today";if(!visibleTasks.length){list.innerHTML='<p class="sl-empty">No tasks in this view. Add a task or switch to All tasks.</p>';return;}visibleTasks.forEach(t=>{const row=document.createElement("label");row.className="sl-task"+(t.done?" done":"");const box=document.createElement("input");box.type="checkbox";box.checked=!!t.done;box.disabled=taskSaving||taskMode==="loading";
box.addEventListener("change",()=>{
  const done=box.checked;
  if (taskMode==="account") {
    box.checked=Boolean(t.done);
    void changeAccountTasks("studylab_xp_task_complete",{p_id:t.id,p_done:done});
  } else if (taskMode==="local") {
    t.done=done;t.doneAt=done?today():null;save();renderTasks();
    if (done) notifyPetTask("task-completed");
  }
});const title=document.createElement("span");title.className="slws-task-copy";const titleText=document.createElement("span");titleText.textContent=t.title;title.append(titleText);const details=[t.subject?[...subject.options].find(o=>o.value===t.subject)?.textContent||t.subject:"",t.due?"Due "+t.due:"",t.priority&&t.priority!=="normal"?t.priority+" priority":""].filter(Boolean);if(details.length){const small=document.createElement("small");small.textContent=details.join(" · ");title.append(small);}const edit=document.createElement("button");edit.type="button";edit.className="sl-task-study";edit.textContent="Edit";edit.disabled=taskSaving||taskMode==="loading";edit.addEventListener("click",e=>{e.preventDefault();editTask(t);});const del=document.createElement("button");del.type="button";del.textContent="×";del.setAttribute("aria-label","Delete task");del.disabled=taskSaving||taskMode==="loading";
del.addEventListener("click",e=>{
  e.preventDefault();
  if (taskMode==="account") {
    void changeAccountTasks("studylab_xp_task_delete",{p_id:t.id},()=>{if(editTaskId===t.id)resetTaskDraft();});
  } else if (taskMode==="local") {
    data.tasks=data.tasks.filter(x=>x.id!==t.id);
    if(editTaskId===t.id)resetTaskDraft();
    save();renderTasks();
  }
});const study=document.createElement("button");study.type="button";study.className="sl-task-study";study.textContent="Study";study.setAttribute("aria-label","Use task to prepare study session");study.addEventListener("click",()=>{const available=[...subject.options].filter(o=>o.value&&!o.dataset.legacySubject);const match=available.find(o=>o.value===t.subject)||(t.subject?available.find(o=>o.value==="Other"):available.find(o=>t.title.toLowerCase().includes((o.textContent||"").trim().toLowerCase())));if(match){subject.value=match.value;subject.dispatchEvent(new Event("change",{bubbles:true}));}document.getElementById("timerSection")?.scrollIntoView({behavior:"smooth",block:"start"});});row.append(box,title,study,edit,del);list.append(row);});}
const taskForm=$("slTaskForm"),taskMeta=document.createElement("div");taskMeta.className="slws-task-meta";
let taskView="today";const taskFilter=document.createElement("div");taskFilter.className="slws-task-filter";
const taskToday=document.createElement("small");taskToday.setAttribute("aria-live","polite");
for(const [v,label] of [["today","Today"],["all","All tasks"]]){const b=document.createElement("button");b.type="button";b.className="slws-button";b.textContent=label;b.dataset.taskView=v;b.setAttribute("aria-pressed",String(v===taskView));b.onclick=()=>{taskView=v;taskFilter.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.taskView===v)));renderTasks();};taskFilter.append(b);}
taskFilter.append(taskToday);taskForm.before(taskFilter);
const taskSubject=document.createElement("select"),taskDue=document.createElement("input"),taskPriority=document.createElement("select");
taskDue.type="date";taskSubject.append(new Option("Any subject",""));[...subject.options].filter(o=>o.value&&!o.dataset.legacySubject).forEach(o=>taskSubject.append(new Option(o.textContent,o.value)));
for(const v of ["Normal","High","Low"])taskPriority.append(new Option(v,v.toLowerCase()));
for(const [label,input] of [["Subject",taskSubject],["Due date (optional)",taskDue],["Priority",taskPriority]]){const l=document.createElement("label");l.textContent=label;input.setAttribute("aria-label",label);l.append(input);taskMeta.append(l);}
taskForm.before(taskMeta);
let editTaskId=null, newTaskId=null;const taskSubmit=taskForm.querySelector("button");
const cancelEdit=document.createElement("button");cancelEdit.type="button";cancelEdit.className="slws-button";cancelEdit.textContent="Cancel edit";cancelEdit.hidden=true;taskForm.after(cancelEdit);

taskSubmit.disabled = taskMode === "loading";
const taskSyncNote = $("slTaskSyncNote");
const localTaskMessage = accountTasks
  ? "Account task sync unavailable. Tasks are saved on this device."
  : "Tasks are saved on this device. Sign in to earn task XP.";
taskSyncNote.textContent = accountTasks ? "Loading your tasks…" : localTaskMessage;

async function refreshAccountTasks() {
  if (!accountTasks || taskLoading || taskSaving || document.hidden || !sameOwner()) return;
  const revision = taskRevision;
  taskLoading = true;
  try {
    const local = taskMode === "local" ? data.tasks : originalTasks;
    const shouldImport = !everSynced && local.length > 0;
    const result = shouldImport
      ? await xp.rpc("studylab_xp_task_import", {p_tasks:local.slice(0,100)})
      : await xp.rpc("studylab_xp_tasks");
    const tasks = shouldImport ? result?.tasks : result;
    if (revision !== taskRevision || !sameOwner()) return;
    if (!Array.isArray(tasks)) throw new Error("Account tasks unavailable");
    originalTasks = local;
    taskMode = "account";
    const waiting = shouldImport ? Number(result.waiting) || 0 : 0;
    if (!waiting) {
      everSynced = true;
      try { localStorage.setItem(importedKey,"1"); } catch (_) {}
    }
    taskSyncNote.textContent = waiting
      ? "Some older tasks are saved on this device and will sync when you make space."
      : "Tasks sync across your devices. Your first three new completions each day earn 4 XP.";
    taskSubmit.disabled = false;
    const changed = JSON.stringify(data.tasks) !== JSON.stringify(tasks);
    data.tasks = tasks;
    if (changed || revision === 0) renderTasks();
  } catch (_) {
    if (revision !== taskRevision || !sameOwner()) return;
    if (taskMode === "account" || everSynced) {
      taskSyncNote.textContent = "Couldn’t refresh account tasks. Reconnect to try again.";
      return;
    }
    taskMode = "local";
    taskSyncNote.textContent = localTaskMessage;
    taskSubmit.disabled = false;
    renderTasks();
  } finally {
    taskLoading = false;
  }
}

async function changeAccountTasks(name, args, afterSave) {
  if (taskMode !== "account" || taskSaving || !sameOwner()) return;
  taskSaving = true;
  taskRevision++;
  taskSubmit.disabled = true;
  renderTasks();
  try {
    const response = await xp.rpc(name,args);
    if (!sameOwner()) return;
    const tasks = Array.isArray(response) ? response : response?.tasks;
    if (!Array.isArray(tasks)) throw new Error("Task response unavailable");
    data.tasks = tasks;
    if (name === "studylab_xp_task_save" && args.p_create) notifyPetTask("task-added");
    if (name === "studylab_xp_task_complete" && args.p_done) notifyPetTask("task-completed");
    if (response?.awarded) {
      notice("Task complete · +" + response.awarded + " XP");
      xp.refreshOwn();
    } else if (response?.reason === "daily_limit") {
      notice("Task complete. You’ve reached today’s task XP limit.");
    }
    afterSave?.();
  } catch (error) {
    if (sameOwner()) notice(error?.message || "Couldn’t save your task. Please try again.");
  } finally {
    taskSaving = false;
    taskSubmit.disabled = !sameOwner();
    if (sameOwner()) renderTasks();
  }
}
function resetTaskDraft(){taskSubject.querySelector('option[data-legacy-subject="true"]')?.remove();editTaskId=null;newTaskId=null;$("slTaskInput").value="";taskSubject.value="";taskDue.value="";taskPriority.value="normal";taskSubmit.textContent="Add task";cancelEdit.hidden=true;}
cancelEdit.addEventListener("click",resetTaskDraft);
function editTask(t){taskSubject.querySelector('option[data-legacy-subject="true"]')?.remove();editTaskId=t.id;$("slTaskInput").value=t.title;if(t.subject&&![...taskSubject.options].some(o=>o.value===t.subject)){const o=new Option(t.subject,t.subject);o.hidden=true;o.dataset.legacySubject="true";taskSubject.append(o);}taskSubject.value=t.subject||"";taskDue.value=t.due||"";taskPriority.value=t.priority||"normal";taskSubmit.textContent="Save task";cancelEdit.hidden=false;$("slTaskInput").focus();}
taskForm.addEventListener("submit",e=>{
  e.preventDefault();
  const title=$("slTaskInput").value.trim();
  if (!title || taskSaving || taskMode === "loading") return;
  const meta={title,subject:taskSubject.value,due:taskDue.value,priority:taskPriority.value};
  if (taskMode === "account") {
    const id = editTaskId || (newTaskId ||= crypto.randomUUID());
    void changeAccountTasks("studylab_xp_task_save", {
      p_id:id,p_title:meta.title,p_subject:meta.subject,p_due:meta.due||null,
      p_priority:meta.priority,p_create:!editTaskId
    }, resetTaskDraft);
    return;
  }
  if(editTaskId){
    const old=data.tasks.find(x=>x.id===editTaskId);
    if(old)Object.assign(old,meta);
  }else{
    if(data.tasks.length>=100){notice("Task limit reached. Remove a task before adding another.");return;}
    data.tasks.unshift({id:Date.now().toString(36)+Math.random().toString(36).slice(2),...meta,done:false,doneAt:null,createdAt:today()});
  }
  originalTasks=data.tasks;
  save();
  if (!editTaskId) notifyPetTask("task-added");
  resetTaskDraft();
  renderTasks();
});
$("slTasks").tabIndex=0;
$("slTasks").setAttribute("aria-label","Study tasks");
window.StudyLabWorkspace?.mountRoom(panel,$("slTasks").closest(".sl-card"));
panel.querySelectorAll("[data-period]").forEach(b=>b.addEventListener("click",()=>{period=b.dataset.period;panel.querySelectorAll("[data-period]").forEach(x=>{const on=x===b;x.classList.toggle("active",on);x.setAttribute("aria-pressed",String(on));});render();}));
render();
const streakPanel=document.createElement("section");streakPanel.className="room-panel sl-streak-panel";streakPanel.id="slStreakPanel";
streakPanel.innerHTML='<div class="sl-head"><div><h2>Progress</h2><p class="sl-sub">Your StudyLab level and study consistency</p></div></div><div class="sl-streak-grid"><article><span>Current streak</span><strong id="slCurrentStreak">0 days</strong></article><article><span>Best streak</span><strong id="slBestStreak">0 days</strong></article><article><span>Active days · 7 days</span><strong id="slActiveDays">0 / 7</strong></article><article><span>Weekly focus</span><strong id="slWeeklyFocus">—</strong></article></div><p class="sl-foot" id="slStreakNote"></p>';
const leaderboard=document.getElementById("leaderboardSection");if(leaderboard)leaderboard.insertAdjacentElement("afterend",streakPanel);else panel.insertAdjacentElement("afterend",streakPanel);
// Legacy .sl-streak-panel style append removed: styles live in assets/css/study-room.css
function renderStreaks(){
  const summary=getStreakSummary();
  $("slCurrentStreak").textContent=summary.current+" "+(summary.current===1?"day":"days");
  $("slBestStreak").textContent=summary.best+" "+(summary.best===1?"day":"days");
  $("slActiveDays").textContent=summary.activeDays+" / 7";
  $("slStreakNote").textContent=summary.needsToday?"Study today to continue your streak.":"A day counts after one recorded study minute.";
  window.dispatchEvent(new Event("studylab:study-history-updated"));
}
function showWeeklyFocus(state){
  const label=state?.ready?fmt(Number(state.weekSeconds)||0)+" / 7h":"—";
  if ($("slWeeklyFocus").textContent!==label) $("slWeeklyFocus").textContent=label;
}
xp?.mountProgress(streakPanel);
window.StudyLabPreparation?.mount(streakPanel);
showWeeklyFocus(window.StudyRoomTimer?.getState?.());
window.addEventListener("studylab:study-room-timer",event=>showWeeklyFocus(event.detail));

// 5-view navigation controller lives in study-room.js Shell Controller (keeps #leaderboardList mounted).
renderStreaks();
// Account readiness can resolve after the mobile navigation has mounted.
window.dispatchEvent(new Event("studylab:study-room-analytics-ready"));

// Cloud daily credit is authoritative for all days with server records.
// Older browser-only days remain visible locally, without being uploaded or
// counted in shared ranks, until they can be independently verified.
function renderManualTaskHistory(){const block=$("slManualTaskList"),list=$("slManualTaskRows");if(!block||!list)return;list.replaceChildren();const rows=sameOwner()?(window.StudyRoomManual?.getSessions?.()||[]):[];block.hidden=!rows.length;for(const row of rows.slice(0,10)){const line=document.createElement("div");line.className="sl-manual-history-row";const text=document.createElement("div"),name=document.createElement("strong"),detail=document.createElement("small"),duration=document.createElement("span");name.textContent=row.task_name;detail.textContent=row.subject+" · "+row.local_day+" · Manual";duration.textContent=fmt(row.seconds);text.append(name,detail);line.append(text,duration);list.append(line);}}
function renderSessionHistory(){
 const target=$("slSessionHistory");if(!target)return;target.replaceChildren();
 const manualRows=sameOwner()?(window.StudyRoomManual?.getSessions?.()||[]).map(s=>({...s,manual:true})):[];const sessions=[...cloudSessions,...manualRows].sort((a,b)=>new Date(b.ended_at)-new Date(a.ended_at));
 if(!sessions.length){const p=document.createElement("p");p.className="sl-empty";p.textContent=cloudEnabled?"No confirmed cloud study sessions yet.":"Cloud history unavailable; your existing local tracking is preserved.";target.append(p);return;}
 // Show only the latest five tracked or manual sessions here.
 for(const row of sessions.slice(0,5)){
  const line=document.createElement("div");line.className="sl-row";
  const name=document.createElement("span");name.className="sl-row-name";name.textContent=row.subject||"Other";if(row.manual){const tag=document.createElement("small");tag.className="sl-manual-history-tag";tag.textContent="Manual · "+row.task_name;name.append(tag);}
  const date=document.createElement("span");date.textContent=new Date(row.ended_at).toLocaleDateString("en-GB",{timeZone:"Asia/Colombo",month:"short",day:"numeric",year:"numeric"});
  const duration=document.createElement("time");duration.textContent=fmt(Number(row.seconds)||0);
  line.append(name,date,duration);target.append(line);
 }
}
function getStreakSummary(){
 const source=trackedDaySource();const activeDays=Object.keys(source).filter(day=>Object.values(source[day]||{}).reduce((sum,seconds)=>sum+(Number(seconds)||0),0)>=60).sort();
 const set=new Set(activeDays);let current=0,best=0,run=0,previous=null;
 const needsToday=!set.has(today())&&set.has(dateAgo(1));
 const offset=needsToday?1:0;
 while(set.has(dateAgo(current+offset)))current++;
 activeDays.forEach(day=>{const stamp=Date.parse(day+"T12:00:00+05:30");run=previous!==null&&stamp-previous===86400000?run+1:1;best=Math.max(best,run);previous=stamp;});
 return {current,best,needsToday,activeDays:Array.from({length:7},(_,i)=>dateAgo(i)).filter(day=>set.has(day)).length};
}
// Read-only facts for the desktop achievement collection. Never infer a
// goal, revision milestone or shared challenge from unrelated XP.
function getAchievementFacts(){
 if(!sameOwner()||!uid||window.StudyLabAccount?.getUser?.()?.is_anonymous)return {};
 const facts={};
 if(cloudEnabled){
  const subjects={};let total=0,days=0;
  for(const day of Object.values(cloudDays||{})){
   let dayTotal=0;
   for(const [name,seconds] of Object.entries(day||{})){
    const amount=Math.max(0,Number(seconds)||0);dayTotal+=amount;total+=amount;
    if(name!=="Other")subjects[name]=(subjects[name]||0)+amount;
   }
   if(dayTotal>=60)days++;
  }
  facts.session=cloudSessions.some(row=>Number(row.seconds)>0);
  facts.hour=total>=3600;facts.subjects=Object.values(subjects).filter(x=>x>=60).length>=3;
  facts.routine=days>=7;facts.balance=Object.values(subjects).filter(x=>x>=3600).length>=3;
  facts.milestone=total>=36000;
 }
 if(taskMode==="account")facts.tasks=data.tasks.filter(t=>t.done).length>=10;
 return facts;
}
window.StudyRoomHistory={getStreakSummary,refresh:refreshCloudHistory,getAchievementFacts};
let cloudHistoryLoadedAt=0;
async function pullCloudHistory(){
 try{
  const account=window.StudyLabAccount;
  if(!account?.ready)return;
  await account.ready;
  const uid=account.getUser?.()?.id;
  if(!uid||!account.client)return;
  const [daily,sessions]=await Promise.all([
   account.client.from("study_room_personal_daily").select("local_day,subject,seconds").eq("user_id",uid).gte("local_day",dateAgo(365)),
   account.client.from("study_room_personal_sessions").select("session_id,subject,started_at,ended_at,seconds").eq("user_id",uid).order("ended_at",{ascending:false}).limit(40)
  ]);
  if(daily.error)throw daily.error;if(sessions.error)throw sessions.error;
  const days={};for(const row of daily.data||[]){days[row.local_day]||={};days[row.local_day][row.subject]=(Number(days[row.local_day][row.subject])||0)+(Number(row.seconds)||0);}
  cloudDays=days;cloudSessions=sessions.data||[];cloudEnabled=true;cloudHistoryLoadedAt=Date.now();
  const note=$("slHistoryStorageNote");if(note)note.textContent="Confirmed study time and subject history sync to your StudyLab account. Existing older browser-only study history stays on this device.";
  const marker=panel.querySelector(".sl-local");if(marker)marker.textContent="● CLOUD TIME";
  render(false);renderStreaks();renderSessionHistory();
 }catch(error){console.warn("Study Room cloud history sync:",error?.message||error);const note=$("slHistoryStorageNote");if(note)note.textContent="Couldn’t refresh cloud study history. Your local history is still available.";renderSessionHistory();}
}
// Always enqueue an explicit Pause/End refresh after a request already in flight.
// A dropped request here is what made saved totals appear late even after Pause.
function refreshCloudHistory(){
 cloudRefreshQueue=cloudRefreshQueue.then(pullCloudHistory,pullCloudHistory);
 return cloudRefreshQueue;
}
function refreshAccountData(){
  // Tasks load once on entry and after an explicit reconnect; history is loaded
  // only when its panel is opened or a study session is committed.
  void refreshAccountTasks();
}
window.addEventListener("studylab:manual-study-updated",()=>{if(!sameOwner())return;render(false);renderSessionHistory();});
window.addEventListener("online",refreshAccountData);
refreshAccountData();
const historyTarget=$("slSessionHistory");
if(historyTarget && "IntersectionObserver" in window){
  const historyObserver=new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting)){
      void refreshCloudHistory();
      historyObserver.disconnect();
    }
  },{threshold:0.05});
  historyObserver.observe(historyTarget);
}
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden && historyTarget?.getClientRects().length && Date.now()-cloudHistoryLoadedAt>5*60*1000)
    void refreshCloudHistory();
});
})();

/* ── 7. Listen Music Panel (Spotify, YouTube, Local Audio IndexedDB) ── */
/* StudyLab Study Room music panel and personal Spotify playlist library. */
(function () {
  "use strict";

  const trigger = document.getElementById("slRoomMusicTrigger");
  if (!trigger || document.getElementById("slRoomMusicPanel")) return;

  const LIBRARY_TABLE = "studylab_spotify_playlists";
  const GUEST_LIBRARY_KEY = "studylab-music-guest-playlists-v1";
  const YOUTUBE_LIBRARY_TABLE = "studylab_youtube_playlists";
  const YOUTUBE_GUEST_LIBRARY_KEY = "studylab-youtube-guest-playlists-v1";
  const LAST_PLAYED_KEY = "studylab-music-last-playlist-v1";
  const MAX_PLAYLISTS = 10;
  const MAX_YOUTUBE_PLAYLISTS = 5;
  const account = window.StudyLabAccount || null;
  let activeUser = null;
  let savedPlaylists = [];
  let savedYouTubePlaylists = [];
  let libraryMode = "guest";
  let currentPlaylist = null;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const button = (text, className) => {
    const node = make("button", className, text);
    node.type = "button";
    return node;
  };

  const readJson = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value == null ? fallback : value;
    } catch (_) { return fallback; }
  };

  const writeJson = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  };

  const panel = make("aside", "sl-room-music-panel");
  panel.id = "slRoomMusicPanel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-label", "Study Room music player");

  const header = make("div", "sl-room-music-head");
  const titleGroup = make("div", "sl-room-music-heading");
  titleGroup.append(
    make("span", "sl-room-music-kicker", "LIVE STUDY ROOM"),
    make("h2", "", "Listen Music")
  );
  const close = button("×", "sl-room-music-close");
  close.setAttribute("aria-label", "Close music panel");
  header.append(titleGroup, close);

  const tabs = make("div", "sl-room-music-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Music sources");
  const sections = Object.create(null);
  const tabButtons = Object.create(null);

  function addTab(key, label) {
    const tab = button(label, "sl-room-music-tab");
    tab.dataset.musicTab = key;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", "slRoomMusicSection-" + key);
    tabs.append(tab);
    tabButtons[key] = tab;
    const section = make("section", "sl-room-music-section");
    section.id = "slRoomMusicSection-" + key;
    section.dataset.musicSection = key;
    section.setAttribute("role", "tabpanel");
    sections[key] = section;
    return section;
  }

  function selectTab(key) {
    if (!sections[key]) return;
    for (const name of Object.keys(sections)) {
      const active = name === key;
      sections[name].hidden = !active;
      tabButtons[name].classList.toggle("active", active);
      tabButtons[name].setAttribute("aria-selected", String(active));
      tabButtons[name].tabIndex = active ? 0 : -1;
    }
  }

  function parseSpotifyUrl(rawValue, playlistsOnly) {
    let url;
    try { url = new URL(String(rawValue || "").trim()); }
    catch (_) { return null; }
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!["open.spotify.com", "spotify.com", "www.spotify.com"].includes(url.hostname.toLowerCase())) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] && /^intl-[a-z]{2}(?:-[a-z]{2})?$/i.test(parts[0])) parts.shift();
    if (parts[0] === "embed") parts.shift();
    const type = parts[0], id = parts[1];
    if (playlistsOnly && type !== "playlist") return null;
    if (!["playlist", "album", "track", "artist", "show", "episode"].includes(type)) return null;
    if (!id || !/^[A-Za-z0-9]{10,64}$/.test(id) || parts.length !== 2) return null;
    return {
      type, id,
      url: "https://open.spotify.com/" + type + "/" + id,
      embedUrl: "https://open.spotify.com/embed/" + type + "/" + id + "?utm_source=generator",
      height: type === "track" || type === "episode" ? 152 : 352
    };
  }

  function parseYouTubeUrl(rawValue) {
    let url;
    try { url = new URL(String(rawValue || "").trim()); }
    catch (_) { return null; }
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (!["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
          "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) return null;
    const listId = url.searchParams.get("list") || "";
    const videoPattern = /^[A-Za-z0-9_-]{6,32}$/;
    const listPattern = /^[A-Za-z0-9_-]{10,80}$/;
    let videoId = "";
    let playlistEndpoint = false;
    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] || "";
    } else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] === "watch") videoId = url.searchParams.get("v") || "";
      else if (parts[0] === "live" || parts[0] === "shorts") videoId = parts[1] || "";
      else if (parts[0] === "embed") {
        if (parts[1] === "videoseries") playlistEndpoint = true;
        else videoId = parts[1] || "";
      } else if (parts[0] === "playlist") playlistEndpoint = true;
    }
    if (videoId && !videoPattern.test(videoId)) return null;
    if (playlistEndpoint && !listId) return null;
    if (playlistEndpoint && !listPattern.test(listId)) return null;
    if (!videoId && !playlistEndpoint) return null;
    // A watch/shorts/short URL is always a single video, even if YouTube appends
    // a list parameter for recommendations or playback context.
    const isPlaylist = playlistEndpoint;
    const isMixPlaylist = isPlaylist && /^RD/i.test(listId);
    const ytOrigin = /^https?:\/\//i.test(window.location?.origin || "")
      ? "&origin=" + encodeURIComponent(window.location.origin)
      : "";
    const embedUrl = isPlaylist
      ? "https://www.youtube.com/embed/videoseries?list=" + encodeURIComponent(listId) + "&index=0&rel=0" + ytOrigin
      : "https://www.youtube.com/embed/" + videoId + "?rel=0" + ytOrigin;
    return {
      type: isPlaylist ? "playlist" : "video",
      playlistId: isPlaylist ? listId : "",
      videoId: isPlaylist ? "" : videoId,
      unsupportedMix: isMixPlaylist,
      embedUrl,
      openUrl: isPlaylist ? "https://www.youtube.com/playlist?list=" + encodeURIComponent(listId) : url.href,
      title: isMixPlaylist ? "YouTube Mix playlist" : isPlaylist ? "YouTube playlist" : "YouTube video",
      height: 315
    };
  }

  async function getSpotifyMetadata(playlistUrl) {
    const endpoint = "https://open.spotify.com/oembed?url=" + encodeURIComponent(playlistUrl);
    const response = await fetch(endpoint, { method: "GET", mode: "cors", credentials: "omit" });
    if (!response.ok) throw new Error("Spotify playlist details are unavailable.");
    const data = await response.json();
    const title = String(data?.title || "").trim().slice(0, 200);
    const thumbnail = String(data?.thumbnail_url || "");
    const safeThumbnail = /^https:\/\/i\.scdn\.co\//i.test(thumbnail) ? thumbnail : "";
    if (!title) throw new Error("Spotify did not return a playlist name.");
    return { title, thumbnail_url: safeThumbnail };
  }

  const spotifySection = addTab("spotify", "Spotify");


  const library = make("section", "sl-room-music-library");
  const libraryHead = make("div", "sl-room-music-library-head");
  const libraryTitle = make("strong", "", "My Playlists");
  const libraryCount = make("span", "sl-room-music-library-count", "0 / 10");
  libraryHead.append(libraryTitle, libraryCount);
  const libraryStatus = make("p", "sl-room-music-status", "Loading your playlists…");
  libraryStatus.setAttribute("role", "status");
  libraryStatus.setAttribute("aria-live", "polite");
  const libraryList = make("div", "sl-room-music-library-list");
  library.append(libraryHead, libraryStatus, libraryList);

  const form = make("form", "sl-room-music-browser");
  form.dataset.musicForm = "spotify";
  const addressLabel = make("label", "sl-room-music-address-label", "ADD A PUBLIC SPOTIFY PLAYLIST");
  const address = make("input", "sl-room-music-address");
  address.id = "slRoomMusicAddress-spotify";
  addressLabel.htmlFor = address.id;
  address.type = "url";
  address.name = "musicUrl";
  address.required = true;
  address.autocomplete = "url";
  address.spellcheck = false;
  address.placeholder = "https://open.spotify.com/playlist/...";
  address.setAttribute("aria-label", "Paste a public Spotify playlist link");
  const addControls = make("div", "sl-room-music-browser-controls");
  const addButton = button("Add playlist", "sl-room-music-load");
  addButton.type = "submit";
  addControls.append(addButton);
  form.append(addressLabel, address, addControls);
  const spotifyStatus = make("p", "sl-room-music-status", "");
  spotifyStatus.setAttribute("role", "status");
  spotifyStatus.setAttribute("aria-live", "polite");

  const spotifyPlayer = make("div", "sl-room-music-player");
  function renderPlayerPlaceholder(target, icon, heading, hint) {
    const box = make("div", "sl-room-music-player-placeholder");
    box.append(
      make("div", "sl-room-music-placeholder-icon", icon),
      make("strong", "", heading),
      make("span", "", hint)
    );
    target.replaceChildren(box);
    target.hidden = false;
  }
  renderPlayerPlaceholder(spotifyPlayer, "♫", "No Spotify playlist loaded", "Select a saved playlist below or paste a public link.");

  function setStatus(node, message, state) {
    node.textContent = message;
    if (state) node.dataset.state = state;
    else delete node.dataset.state;
  }

  function createPlayer(provider, parsed, title, openUrl) {
    const player = provider === "spotify" ? spotifyPlayer : providerPlayers.youtube;
    if (player._slEmbedObserver) {
      try { player._slEmbedObserver.disconnect(); } catch (_) {}
      player._slEmbedObserver = null;
    }

    const playerHead = make("div", "sl-room-music-player-head");
    playerHead.append(make("strong", "", title));
    const external = make("a", "sl-room-music-external", "Open " + (provider === "spotify" ? "Spotify" : "YouTube"));
    external.href = openUrl;
    external.target = "_blank";
    external.rel = "noopener noreferrer";
    playerHead.append(external);

    // YouTube auto-generated Mix/Radio playlists (list=RD...) cannot be embedded by YouTube (Error 153).
    if (provider === "youtube" && parsed.unsupportedMix) {
      const box = make("div", "sl-room-music-mix-fallback");
      box.append(
        make("div", "sl-room-music-placeholder-icon", "▶"),
        make("strong", "", "YouTube Mix can't play inside a frame"),
        make("span", "", "YouTube blocks auto-generated Mix playlists (RD...) in embedded players. Use a normal public playlist (PL...), a single video link, or open this Mix in YouTube.")
      );
      const openBtn = make("a", "sl-room-music-load sl-room-music-mix-btn", "Open Mix in YouTube");
      openBtn.href = openUrl;
      openBtn.target = "_blank";
      openBtn.rel = "noopener noreferrer";
      box.append(openBtn);
      player.replaceChildren(playerHead, box);
      player.hidden = false;
      return;
    }

    const wrap = make("div", "sl-room-music-embed-wrap");
    wrap.dataset.provider = provider;
    const isTrack = provider === "spotify" && parsed.height <= 160;
    const targetHeight = isTrack ? 152 : 352;
    wrap.style.position = "relative";
    wrap.style.display = "block";
    wrap.style.width = "100%";
    wrap.style.minWidth = "0";
    wrap.style.height = targetHeight + "px";
    wrap.style.borderRadius = "12px";
    wrap.style.overflow = "hidden";
    wrap.style.background = "transparent";

    const frame = document.createElement("iframe");
    frame.className = "sl-room-music-embed-frame";
    frame.title = title;
    frame.setAttribute("width", "100%");
    frame.setAttribute("height", String(targetHeight));
    frame.setAttribute("frameborder", "0");
    frame.style.position = "absolute";
    frame.style.inset = "0";
    frame.style.display = "block";
    frame.style.width = "100%";
    frame.style.height = "100%";
    frame.style.minWidth = "100%";
    frame.style.minHeight = "100%";
    frame.style.maxWidth = "none";
    frame.style.border = "0";
    frame.loading = "eager";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share";
    frame.setAttribute("allowfullscreen", "");
    frame.src = parsed.embedUrl;
    wrap.append(frame);

    const helper = make("div", "sl-room-music-embed-helper");
    const helperText = make("span", "", "Not loading? ");
    const helperLink = make("a", "", "Open in " + (provider === "spotify" ? "Spotify" : "YouTube"));
    helperLink.href = openUrl;
    helperLink.target = "_blank";
    helperLink.rel = "noopener noreferrer";
    helper.append(helperText, helperLink);

    player.replaceChildren(playerHead, wrap, helper);
    player.hidden = false;
    player.style.display = "block";
    player.style.width = "100%";
    player.style.boxSizing = "border-box";

    const syncFrameSize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width >= 80 && rect.height >= 80) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        frame.setAttribute("width", String(w));
        frame.setAttribute("height", String(h));
        frame.style.width = w + "px";
        frame.style.height = h + "px";
      }
    };
    if (typeof window.ResizeObserver === "function") {
      const ro = new ResizeObserver(syncFrameSize);
      ro.observe(wrap);
      player._slEmbedObserver = ro;
    }
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(() => {
        syncFrameSize();
        try { panel.scrollTo({ top: 0, behavior: "smooth" }); } catch (_) {}
      });
    }
    setTimeout(syncFrameSize, 250);
    if (provider === "spotify") {
      currentPlaylist = parsed.type === "playlist" ? { id: parsed.id, url: parsed.url, title } : null;
      if (currentPlaylist) writeJson(LAST_PLAYED_KEY, { id: parsed.id, url: parsed.url, title });
    }
  }

  async function determineLibraryMode() {
    if (!account?.client || !account?.getUser) return "guest";
    try {
      if (account.startup && typeof account.startup.then === "function") await account.startup;
      activeUser = account.getUser();
      if (activeUser?.id && !activeUser.is_anonymous) return "cloud";
    } catch (_) {}
    activeUser = account.getUser?.() || null;
    return "guest";
  }

  function renderLibrary() {
    libraryList.replaceChildren();
    libraryCount.textContent = savedPlaylists.length + " / " + MAX_PLAYLISTS;
    if (!savedPlaylists.length) {
      libraryList.append(make("p", "sl-room-music-empty", "Your saved playlists will appear here."));
      return;
    }
    const last = readJson(LAST_PLAYED_KEY, null);
    savedPlaylists.forEach(item => {
      const row = make("div", "sl-room-music-saved-row");
      const play = button("", "sl-room-music-saved-play");
      play.setAttribute("aria-label", "Play " + item.playlist_name);
      if (item.thumbnail_url) {
        const image = document.createElement("img");
        image.src = item.thumbnail_url;
        image.alt = "";
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";
        play.append(image);
      } else play.append(make("span", "sl-room-music-saved-art", "♫"));
      const copy = make("span", "sl-room-music-saved-copy");
      copy.append(make("strong", "", item.playlist_name));
      const meta = make("small", last?.id === item.spotify_playlist_id ? "sl-room-music-last-listened" : "sl-room-music-card-subtitle", last?.id === item.spotify_playlist_id ? "Last listened" : "Public Spotify playlist");
      copy.append(meta);
      play.append(copy);
      play.addEventListener("click", () => {
        const parsed = parseSpotifyUrl(item.spotify_url, true);
        if (!parsed) {
          setStatus(libraryStatus, "This saved Spotify link is no longer valid.", "error");
          return;
        }
        writeJson(LAST_PLAYED_KEY, { id: item.spotify_playlist_id, url: item.spotify_url, title: item.playlist_name });
        createPlayer("spotify", parsed, item.playlist_name, item.spotify_url);
        setStatus(spotifyStatus, "Playlist loaded. Press Play inside Spotify's player.", "success");
        renderLibrary();
      });
      const actions = make("div", "sl-room-music-card-actions");
      const spotifyLink = make("a", "sl-room-music-open-spotify", "Open Spotify");
      spotifyLink.href = item.spotify_url;
      spotifyLink.target = "_blank";
      spotifyLink.rel = "noopener noreferrer";
      const remove = iconButton("remove", "Remove " + item.playlist_name, "sl-room-music-icon-button sl-room-music-remove");
      remove.addEventListener("click", () => void removePlaylist(item));
      actions.append(spotifyLink, remove);
      row.append(play, actions);
      libraryList.append(row);
    });
  }

  async function loadLibrary() {
    libraryMode = await determineLibraryMode();
    if (libraryMode === "cloud") {
      const result = await account.client.from(LIBRARY_TABLE)
        .select("id,spotify_playlist_id,spotify_url,playlist_name,thumbnail_url,created_at")
        .order("created_at", { ascending: true });
      if (result.error) throw result.error;
      savedPlaylists = Array.isArray(result.data) ? result.data : [];
      setStatus(libraryStatus, "Synced to your StudyLab account.", "success");
    } else {
      savedPlaylists = readJson(GUEST_LIBRARY_KEY, []);
      if (!Array.isArray(savedPlaylists)) savedPlaylists = [];
      setStatus(libraryStatus, "Saved on this device (sign in to sync).", "info");
    }
    renderLibrary();
  }

  async function addPlaylist(rawUrl) {
    const parsed = parseSpotifyUrl(rawUrl, true);
    if (!parsed) throw new Error("Enter a valid public Spotify playlist link.");
    if (savedPlaylists.some(item => item.spotify_playlist_id === parsed.id)) {
      setStatus(spotifyStatus, "That playlist is already in your library.", "success");
      return;
    }
    if (savedPlaylists.length >= MAX_PLAYLISTS) throw new Error("Your library is full. Remove a playlist before adding another.");
    const metadata = await getSpotifyMetadata(parsed.url);
    const record = {
      spotify_playlist_id: parsed.id,
      spotify_url: parsed.url,
      playlist_name: metadata.title,
      thumbnail_url: metadata.thumbnail_url
    };
    if (libraryMode === "cloud") {
      const result = await account.client.from(LIBRARY_TABLE)
        .insert({ ...record, user_id: activeUser.id })
        .select("id,spotify_playlist_id,spotify_url,playlist_name,thumbnail_url,created_at")
        .single();
      if (result.error) {
        if (result.error.code === "23505") {
          await loadLibrary();
          setStatus(spotifyStatus, "That playlist is already in your library.", "success");
          return;
        }
        if (result.error.code === "23514" || /maximum|10 playlists/i.test(result.error.message || "")) {
          await loadLibrary();
          throw new Error("Your library is full. Remove a playlist before adding another.");
        }
        throw result.error;
      }
      savedPlaylists.push(result.data);
    } else {
      const localRecord = { ...record, id: parsed.id, created_at: new Date().toISOString() };
      savedPlaylists.push(localRecord);
      if (!writeJson(GUEST_LIBRARY_KEY, savedPlaylists)) throw new Error("This browser could not save your playlist list.");
    }
    renderLibrary();
    setStatus(spotifyStatus, "Added “" + metadata.title + "” to My Playlists.", "success");
    address.value = "";
  }

  async function removePlaylist(item) {
    try {
      if (libraryMode === "cloud") {
        const result = await account.client.from(LIBRARY_TABLE).delete().eq("id", item.id);
        if (result.error) throw result.error;
      } else {
        savedPlaylists = savedPlaylists.filter(entry => entry.spotify_playlist_id !== item.spotify_playlist_id);
        if (!writeJson(GUEST_LIBRARY_KEY, savedPlaylists)) throw new Error("Could not update this device's playlist list.");
      }
      savedPlaylists = savedPlaylists.filter(entry => entry.spotify_playlist_id !== item.spotify_playlist_id);
      renderLibrary();
      setStatus(libraryStatus, "Playlist removed.", "success");
    } catch (error) {
      setStatus(libraryStatus, error.message || "Could not remove this playlist.", "error");
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    addButton.disabled = true;
    setStatus(spotifyStatus, "Getting the original playlist name from Spotify…");
    try {
      await addPlaylist(address.value);
    } catch (error) {
      setStatus(spotifyStatus, error.message || "Could not add this playlist.", "error");
    } finally { addButton.disabled = false; }
  });

  spotifySection.append(spotifyPlayer, form, spotifyStatus, library);

  const youtubeSection = addTab("youtube", "YouTube");

  const youtubeLibrary = make("section", "sl-room-music-library");
  const youtubeLibraryHead = make("div", "sl-room-music-library-head");
  youtubeLibraryHead.append(
    make("strong", "", "My YouTube Playlists"),
    make("span", "sl-room-music-library-count", "0 / " + MAX_YOUTUBE_PLAYLISTS)
  );
  const youtubeLibraryCount = youtubeLibraryHead.querySelector(".sl-room-music-library-count");
  const youtubeLibraryStatus = make("p", "sl-room-music-status", "Loading your YouTube playlists…");
  youtubeLibraryStatus.setAttribute("role", "status");
  youtubeLibraryStatus.setAttribute("aria-live", "polite");
  const youtubeLibraryList = make("div", "sl-room-music-library-list");
  youtubeLibrary.append(youtubeLibraryHead, youtubeLibraryStatus, youtubeLibraryList);

  const youtubeForm = make("form", "sl-room-music-browser");
  youtubeForm.dataset.musicForm = "youtube";
  const youtubeLabel = make("label", "sl-room-music-address-label", "PASTE A VIDEO OR PLAYLIST LINK");
  const youtubeAddress = make("input", "sl-room-music-address");
  youtubeAddress.id = "slRoomMusicAddress-youtube";
  youtubeLabel.htmlFor = youtubeAddress.id;
  youtubeAddress.type = "url";
  youtubeAddress.name = "musicUrl";
  youtubeAddress.required = true;
  youtubeAddress.placeholder = "https://www.youtube.com/playlist?list=...";
  const youtubeControls = make("div", "sl-room-music-browser-controls");
  const youtubeLoad = button("Load player", "sl-room-music-load");
  youtubeLoad.type = "submit";
  const youtubeSave = button("Save playlist", "sl-room-music-load sl-room-music-save-youtube");
  youtubeSave.type = "button";
  youtubeSave.disabled = true;
  youtubeControls.append(youtubeLoad, youtubeSave);
  youtubeForm.append(youtubeLabel, youtubeAddress, youtubeControls);
  const youtubeStatus = make("p", "sl-room-music-status", "");
  youtubeStatus.setAttribute("role", "status");
  const youtubePlayer = make("div", "sl-room-music-player");
  renderPlayerPlaceholder(youtubePlayer, "▶", "No YouTube video or playlist loaded", "Paste a YouTube link below or pick a saved playlist.");
  const providerPlayers = { youtube: youtubePlayer };

  function renderYouTubeLibrary() {
    youtubeLibraryList.replaceChildren();
    youtubeLibraryCount.textContent = savedYouTubePlaylists.length + " / " + MAX_YOUTUBE_PLAYLISTS;
    if (!savedYouTubePlaylists.length) {
      youtubeLibraryList.append(make("p", "sl-room-music-empty", "Your saved YouTube playlists will appear here."));
      return;
    }
    savedYouTubePlaylists.forEach(item => {
      const row = make("div", "sl-room-music-saved-row");
      const play = button("", "sl-room-music-saved-play");
      play.setAttribute("aria-label", "Play " + item.playlist_name);
      play.append(make("span", "sl-room-music-saved-art sl-room-music-youtube-art", "▶"));
      const copy = make("span", "sl-room-music-saved-copy");
      copy.append(make("strong", "", item.playlist_name));
      copy.append(make("small", "", "Saved playlist · plays from the first item"));
      play.append(copy);
      play.addEventListener("click", () => {
        const parsed = parseYouTubeUrl(item.youtube_url);
        if (!parsed || parsed.type !== "playlist") {
          setStatus(youtubeLibraryStatus, "This saved YouTube playlist link is no longer valid.", "error");
          return;
        }
        createPlayer("youtube", parsed, item.playlist_name, item.youtube_url);
        setStatus(youtubeStatus, "Playlist loaded from its first item. YouTube controls the playback order.", "success");
      });
      const actions = make("div", "sl-room-music-card-actions");
      const external = make("a", "sl-room-music-open-spotify", "Open YouTube");
      external.href = item.youtube_url;
      external.target = "_blank";
      external.rel = "noopener noreferrer";
      const remove = iconButton("remove", "Remove " + item.playlist_name, "sl-room-music-icon-button sl-room-music-remove");
      remove.addEventListener("click", () => void removeYouTubePlaylist(item));
      actions.append(external, remove);
      row.append(play, actions);
      youtubeLibraryList.append(row);
    });
  }

  async function loadYouTubeLibrary() {
    const mode = await determineLibraryMode();
    libraryMode = mode;
    if (mode === "cloud") {
      const result = await account.client.from(YOUTUBE_LIBRARY_TABLE)
        .select("id,youtube_playlist_id,youtube_url,playlist_name,created_at")
        .order("created_at", { ascending: true });
      if (result.error) throw result.error;
      savedYouTubePlaylists = Array.isArray(result.data) ? result.data : [];
      setStatus(youtubeLibraryStatus, "Synced to your StudyLab account.", "success");
    } else {
      savedYouTubePlaylists = readJson(YOUTUBE_GUEST_LIBRARY_KEY, []);
      if (!Array.isArray(savedYouTubePlaylists)) savedYouTubePlaylists = [];
      setStatus(youtubeLibraryStatus, "Saved on this device (sign in to sync).", "info");
    }
    renderYouTubeLibrary();
  }

  async function saveYouTubePlaylist(parsed) {
    if (!parsed || parsed.type !== "playlist" || !parsed.playlistId) {
      throw new Error("Only YouTube playlist links can be saved. Individual videos are not stored.");
    }
    if (savedYouTubePlaylists.some(item => item.youtube_playlist_id === parsed.playlistId)) {
      setStatus(youtubeStatus, "That YouTube playlist is already in your library.", "success");
      return;
    }
    if (savedYouTubePlaylists.length >= MAX_YOUTUBE_PLAYLISTS) {
      throw new Error("Your YouTube playlist library is full. Remove a playlist before adding another.");
    }
    const record = {
      youtube_playlist_id: parsed.playlistId,
      youtube_url: parsed.openUrl,
      playlist_name: "YouTube playlist · " + parsed.playlistId.slice(-7)
    };
    if (libraryMode === "cloud") {
      const result = await account.client.from(YOUTUBE_LIBRARY_TABLE)
        .insert({ ...record, user_id: activeUser.id })
        .select("id,youtube_playlist_id,youtube_url,playlist_name,created_at")
        .single();
      if (result.error) {
        if (result.error.code === "23505") {
          await loadYouTubeLibrary();
          setStatus(youtubeStatus, "That YouTube playlist is already in your library.", "success");
          return;
        }
        if (result.error.code === "23514" || /maximum|5 playlists/i.test(result.error.message || "")) {
          await loadYouTubeLibrary();
          throw new Error("Your YouTube playlist library is full. Remove a playlist before adding another.");
        }
        throw result.error;
      }
      savedYouTubePlaylists.push(result.data);
    } else {
      savedYouTubePlaylists.push({ ...record, id: parsed.playlistId, created_at: new Date().toISOString() });
      if (!writeJson(YOUTUBE_GUEST_LIBRARY_KEY, savedYouTubePlaylists)) {
        savedYouTubePlaylists.pop();
        throw new Error("This browser could not save your YouTube playlist list.");
      }
    }
    renderYouTubeLibrary();
    setStatus(youtubeStatus, "YouTube playlist saved to My YouTube Playlists.", "success");
  }

  async function removeYouTubePlaylist(item) {
    try {
      if (libraryMode === "cloud") {
        const result = await account.client.from(YOUTUBE_LIBRARY_TABLE).delete().eq("id", item.id);
        if (result.error) throw result.error;
      } else {
        savedYouTubePlaylists = savedYouTubePlaylists.filter(entry => entry.youtube_playlist_id !== item.youtube_playlist_id);
        if (!writeJson(YOUTUBE_GUEST_LIBRARY_KEY, savedYouTubePlaylists)) throw new Error("Could not update this device's YouTube playlist list.");
      }
      savedYouTubePlaylists = savedYouTubePlaylists.filter(entry => entry.youtube_playlist_id !== item.youtube_playlist_id);
      renderYouTubeLibrary();
      setStatus(youtubeLibraryStatus, "YouTube playlist removed.", "success");
    } catch (error) {
      setStatus(youtubeLibraryStatus, error.message || "Could not remove this YouTube playlist.", "error");
    }
  }

  function refreshYouTubeSaveButton() {
    const parsed = parseYouTubeUrl(youtubeAddress.value);
    youtubeSave.disabled = !parsed || parsed.type !== "playlist";
  }
  youtubeAddress.addEventListener("input", refreshYouTubeSaveButton);
  youtubeForm.addEventListener("submit", event => {
    event.preventDefault();
    const parsed = parseYouTubeUrl(youtubeAddress.value);
    if (!parsed) {
      setStatus(youtubeStatus, "Use a valid YouTube video or playlist link.", "error");
      renderPlayerPlaceholder(youtubePlayer, "▶", "No YouTube video or playlist loaded", "Paste a valid YouTube video or playlist link.");
      return;
    }
    createPlayer("youtube", parsed, parsed.title, parsed.openUrl);
    setStatus(youtubeStatus, parsed.type === "playlist"
      ? "Playlist loaded from its first item. Playback follows YouTube's playlist order."
      : "Video loaded. This video link is not saved to your playlist library.", "success");
  });
  youtubeSave.addEventListener("click", async () => {
    const parsed = parseYouTubeUrl(youtubeAddress.value);
    youtubeSave.disabled = true;
    try { await saveYouTubePlaylist(parsed); }
    catch (error) { setStatus(youtubeStatus, error.message || "Could not save this YouTube playlist.", "error"); }
    finally { refreshYouTubeSaveButton(); }
  });
  youtubeSection.append(youtubePlayer, youtubeForm, youtubeStatus, youtubeLibrary);

  const localSection = addTab("local", "Local Audio");

  const LOCAL_DB_NAME = "studylab-local-music";
  const LOCAL_DB_VERSION = 1;
  const LOCAL_STORE = "tracks";
  const MAX_LOCAL_TRACK_BYTES = 100 * 1024 * 1024;
  let localDbPromise = null;
  let localTracks = [];
  let localObjectUrl = "";
  let activeLocalTrackId = "";
  let shuffleEnabled = false;
  let repeatMode = 0; // 0 = off, 1 = all, 2 = one
  let shuffleBag = [];
  let playbackHistory = [];

  function openLocalMusicDb() {
    if (localDbPromise) return localDbPromise;
    localDbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("This browser does not support IndexedDB. Try a current version of Chrome, Edge or Firefox."));
        return;
      }
      const request = window.indexedDB.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(LOCAL_STORE)) db.createObjectStore(LOCAL_STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open local music storage."));
      request.onblocked = () => reject(new Error("Local music storage is busy in another StudyLab tab. Close the other tab and retry."));
    });
    return localDbPromise;
  }

  async function localStoreRequest(method, value) {
    const db = await openLocalMusicDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(LOCAL_STORE, method === "getAll" ? "readonly" : "readwrite");
      const store = transaction.objectStore(LOCAL_STORE);
      const request = method === "getAll" ? store.getAll() : store[method](value);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Local music storage request failed."));
      transaction.onabort = () => reject(transaction.error || new Error("The browser could not save this audio file."));
      transaction.onerror = () => reject(transaction.error || new Error("The browser could not save this audio file."));
    });
  }

  const formatBytes = bytes => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return (bytes / Math.pow(1024, index)).toFixed(index ? 1 : 0) + " " + units[index];
  };
  const formatTime = seconds => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const value = Math.floor(seconds);
    return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
  };

  const localCard = make("div", "sl-room-music-local");
  const localToolbar = make("div", "sl-room-music-local-toolbar");
  const fileInput = make("input", "sl-room-music-file");
  fileInput.id = "slRoomMusicFile";
  fileInput.type = "file";
  fileInput.multiple = true;
  fileInput.accept = "audio/*";
  fileInput.setAttribute("aria-label", "Choose one or more audio files from this device");
  fileInput.tabIndex = -1;
  fileInput.setAttribute("aria-hidden", "true");
  fileInput.style.display = "none";
  const addMusic = button("", "sl-room-music-add");
  addMusic.setAttribute("aria-label", "Add music files");
  addMusic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add music files</span>';
  addMusic.addEventListener("click", () => fileInput.click());
  const libraryToggle = button("Library (0)", "sl-room-music-library-toggle");
  libraryToggle.setAttribute("aria-expanded", "false");
  const localStorageInfo = make("p", "sl-room-music-storage-info", "Checking browser storage…");
  const localClear = button("Clear whole list", "sl-room-music-clear-local");
  localClear.disabled = true;
  localToolbar.append(addMusic, libraryToggle, localClear);
  const localDrawer = make("section", "sl-room-music-local-drawer");
  localDrawer.hidden = true;
  const localDrawerHead = make("div", "sl-room-music-local-drawer-head");
  localDrawerHead.append(make("strong", "", "Your music"));
  const localTrackList = make("div", "sl-room-music-local-list");
  localTrackList.setAttribute("role", "list");
  localTrackList.setAttribute("aria-label", "Your local music library");
  const localFooter = make("div", "sl-room-music-local-footer");
  localFooter.append(localStorageInfo);
  localDrawer.append(localDrawerHead, localTrackList, localFooter);
  libraryToggle.addEventListener("click", () => {
    localDrawer.hidden = !localDrawer.hidden;
    libraryToggle.setAttribute("aria-expanded", String(!localDrawer.hidden));
    localDrawer.classList.toggle("is-open", !localDrawer.hidden);
  });
  localCard.append(fileInput, localToolbar, localDrawer);

  const player = make("div", "sl-room-music-custom-player");
  player.setAttribute("aria-label", "Local music player");
  const nowPlaying = make("div", "sl-room-music-now-playing");
  const nowArt = make("div", "sl-room-music-now-art", "♫");
  nowArt.setAttribute("aria-hidden", "true");
  const nowCopy = make("div", "sl-room-music-now-copy");
  const nowEyebrow = make("span", "sl-room-music-now-eyebrow", "NOW PLAYING");
  const nowTitle = make("strong", "sl-room-music-now-title", "Choose a track");
  nowTitle.title = "No track selected";
  const nowSubtitle = make("small", "sl-room-music-now-subtitle", "Your personal library");
  nowCopy.append(nowEyebrow, nowTitle, nowSubtitle);
  nowPlaying.append(nowArt, nowCopy);

  const audio = make("audio", "sl-room-music-audio");
  audio.controls = false;
  audio.preload = "metadata";
  audio.setAttribute("aria-hidden", "true");
  audio.tabIndex = -1;

  const progressWrap = make("div", "sl-room-music-progress-wrap");
  const progress = make("input", "sl-room-music-progress");
  progress.type = "range";
  progress.min = "0";
  progress.max = "1000";
  progress.step = "1";
  progress.value = "0";
  progress.setAttribute("aria-label", "Seek through current track");
  const timeRow = make("div", "sl-room-music-time-row");
  const currentTime = make("span", "sl-room-music-current-time", "0:00");
  const totalTime = make("span", "sl-room-music-total-time", "0:00");
  timeRow.append(currentTime, totalTime);
  progressWrap.append(progress, timeRow);

  const controls = make("div", "sl-room-music-controls");
  const leftControl = make("div", "sl-room-music-control-side");
  const centerControl = make("div", "sl-room-music-control-center");
  const rightControl = make("div", "sl-room-music-control-side sl-room-music-volume");
  const iconPaths = {
    shuffle: "M16 3h5v5M4 20l5.5-5.5M20 4l-7.5 7.5M15 16l2 2 4-4M4 4l5 5",
    previous: "M19 20 9 12l10-8v16ZM5 19V5",
    play: "m7 4 13 8-13 8z",
    pause: "M8 5v14M16 5v14",
    next: "m5 4 10 8-10 8V4ZM19 5v14",
    repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
    volume: "M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
    muted: "M11 5 6 9H3v6h3l5 4V5ZM16 9l5 6M21 9l-5 6",
    remove: "M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"
  };
  function setIcon(node, name) {
    node.replaceChildren();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", iconPaths[name] || iconPaths.play);
    svg.append(path);
    node.append(svg);
  }
  function iconButton(name, label, className) {
    const node = button("", className || "sl-room-music-icon-button");
    node.setAttribute("aria-label", label);
    node.title = label;
    setIcon(node, name);
    return node;
  }

  const shuffleButton = iconButton("shuffle", "Shuffle off", "sl-room-music-icon-button sl-room-music-shuffle");
  const previousButton = iconButton("previous", "Previous track", "sl-room-music-icon-button");
  const playButton = iconButton("play", "Play", "sl-room-music-play-button");
  const nextButton = iconButton("next", "Next track", "sl-room-music-icon-button");
  const repeatButton = iconButton("repeat", "Repeat off", "sl-room-music-icon-button sl-room-music-repeat");
  const repeatBadge = make("span", "sl-room-music-repeat-badge", "1");
  repeatButton.append(repeatBadge);
  repeatBadge.hidden = true;
  leftControl.append(shuffleButton, repeatButton);
  centerControl.append(previousButton, playButton, nextButton);
  const volumeButton = iconButton("volume", "Mute", "sl-room-music-icon-button sl-room-music-volume-button");
  const volume = make("input", "sl-room-music-volume-range");
  volume.type = "range";
  volume.min = "0";
  volume.max = "1";
  volume.step = "0.01";
  volume.value = "0.8";
  volume.setAttribute("aria-label", "Volume");
  rightControl.append(volumeButton, volume);
  controls.append(leftControl, centerControl, rightControl);
  player.append(nowPlaying, progressWrap, controls, audio);

  const localStatus = make("p", "sl-room-music-status", "Your local music library is ready to set up.");
  localStatus.setAttribute("role", "status");
  localStatus.setAttribute("aria-live", "polite");
  const duplicateToast = make("div", "sl-room-music-duplicate-toast");
  duplicateToast.setAttribute("role", "status");
  duplicateToast.setAttribute("aria-live", "polite");
  duplicateToast.hidden = true;
  const duplicateToastText = make("span", "", "");
  const duplicateToastClose = button("×", "sl-room-music-toast-close");
  duplicateToastClose.setAttribute("aria-label", "Dismiss duplicate file message");
  duplicateToast.append(duplicateToastText, duplicateToastClose);
  let duplicateToastTimer = 0;
  function showDuplicateToast(filename) {
    duplicateToastText.textContent = "“" + filename + "” is already in your library.";
    duplicateToast.hidden = false;
    duplicateToast.classList.add("is-visible");
    clearTimeout(duplicateToastTimer);
    duplicateToastTimer = window.setTimeout(() => {
      duplicateToast.classList.remove("is-visible");
      duplicateToast.hidden = true;
    }, 3000);
  }
  duplicateToastClose.addEventListener("click", () => {
    clearTimeout(duplicateToastTimer);
    duplicateToast.classList.remove("is-visible");
    duplicateToast.hidden = true;
  });
  localCard.append(duplicateToast);

  async function refreshLocalStorageInfo() {
    try {
      const estimate = await navigator.storage?.estimate?.();
      const persisted = await navigator.storage?.persisted?.();
      if (estimate && Number.isFinite(estimate.usage) && Number.isFinite(estimate.quota)) {
        localStorageInfo.textContent = formatBytes(estimate.usage) + " used of " + formatBytes(estimate.quota) + " available" +
          (persisted ? " · protected" : "");
      } else {
        localStorageInfo.textContent = "Stored on this device · browser storage limits apply";
      }
    } catch (_) {
      localStorageInfo.textContent = "Stored on this device · browser storage limits apply";
    }
  }

  function activeTrack() {
    return localTracks.find(track => track.id === activeLocalTrackId) || null;
  }
  function updatePlayerState() {
    const track = activeTrack();
    nowTitle.textContent = track ? track.name : "Choose a track";
    nowTitle.title = track ? track.name : "No track selected";
    nowSubtitle.textContent = track ? formatBytes(track.size) : "Your personal library";
    const playing = !audio.paused && !audio.ended;
    setIcon(playButton, playing ? "pause" : "play");
    playButton.setAttribute("aria-label", playing ? "Pause" : "Play");
    playButton.title = playing ? "Pause" : "Play";
    shuffleButton.classList.toggle("is-active", shuffleEnabled);
    shuffleButton.setAttribute("aria-pressed", String(shuffleEnabled));
    shuffleButton.setAttribute("aria-label", shuffleEnabled ? "Shuffle on" : "Shuffle off");
    shuffleButton.title = shuffleEnabled ? "Shuffle on" : "Shuffle off";
    repeatButton.classList.toggle("is-active", repeatMode !== 0);
    repeatButton.classList.toggle("is-repeat-one", repeatMode === 2);
    repeatButton.setAttribute("aria-pressed", String(repeatMode !== 0));
    repeatBadge.hidden = repeatMode !== 2;
    repeatButton.setAttribute("aria-label", ["Repeat off", "Repeat all", "Repeat one"][repeatMode]);
    repeatButton.title = ["Repeat off", "Repeat all", "Repeat one"][repeatMode];
    localTrackList.querySelectorAll(".sl-room-music-local-row").forEach(row => {
      const active = row.dataset.trackId === activeLocalTrackId;
      row.classList.toggle("is-active", active);
      row.classList.toggle("is-playing", active && playing);
      const action = row.querySelector(".sl-room-music-local-play");
      if (action) action.setAttribute("aria-current", active ? "true" : "false");
    });
  }
  function updateProgress() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const ratio = duration > 0 ? Math.min(1, current / duration) : 0;
    progress.value = String(Math.round(ratio * 1000));
    progress.style.setProperty("--range-fill", (ratio * 100) + "%");
    currentTime.textContent = formatTime(current);
    totalTime.textContent = formatTime(duration);
  }
  function renderLocalTracks() {
    localTrackList.replaceChildren();
    localClear.disabled = !localTracks.length;
    libraryToggle.textContent = "View list (" + localTracks.length + ")";
    libraryToggle.disabled = !localTracks.length;
    if (!localTracks.length) {
      localDrawer.hidden = true;
      libraryToggle.setAttribute("aria-expanded", "false");
      localDrawer.classList.remove("is-open");
    }
    if (!localTracks.length) {
      localTrackList.append(make("p", "sl-room-music-empty", "Your library is empty. Add audio files to get started."));
      updatePlayerState();
      return;
    }
    localTracks.forEach(track => {
      const row = make("div", "sl-room-music-local-row");
      row.dataset.trackId = track.id;
      row.setAttribute("role", "listitem");
      const play = button("", "sl-room-music-local-play");
      const art = make("span", "sl-room-music-local-note", "♫");
      art.setAttribute("aria-hidden", "true");
      const copy = make("span", "sl-room-music-local-copy");
      copy.append(make("strong", "", track.name), make("small", "", formatBytes(track.size)));
      const playingMark = make("span", "sl-room-music-row-state", "♫");
      playingMark.setAttribute("aria-hidden", "true");
      play.append(art, copy, playingMark);
      play.setAttribute("aria-label", "Play " + track.name);
      play.addEventListener("click", () => void playLocalTrack(track.id, true));
      const remove = iconButton("remove", "Remove " + track.name, "sl-room-music-icon-button sl-room-music-remove-track");
      remove.addEventListener("click", () => void removeLocalTrack(track.id));
      row.append(play, remove);
      localTrackList.append(row);
    });
    updatePlayerState();
  }

  async function loadLocalTracks() {
    try {
      localTracks = (await localStoreRequest("getAll") || []).sort((a, b) =>
        String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base" }));
      renderLocalTracks();
      setStatus(localStatus, localTracks.length
        ? localTracks.length + " track" + (localTracks.length === 1 ? "" : "s") + " in your library."
        : "Your local music library is empty. Add audio files to get started.", "success");
      await refreshLocalStorageInfo();
    } catch (error) {
      setStatus(localStatus, error.message || "Local music storage is unavailable.", "error");
      localStorageInfo.textContent = "IndexedDB is unavailable or blocked in this browser.";
    }
  }

  async function playLocalTrack(id, autoplay) {
    try {
      const track = localTracks.find(item => item.id === id);
      if (!track) throw new Error("This track is no longer in your local library.");
      shuffleBag = shuffleBag.filter(trackId => trackId !== id);
      if (activeLocalTrackId && activeLocalTrackId !== id && autoplay) {
        playbackHistory.push(activeLocalTrackId);
        if (playbackHistory.length > 100) playbackHistory.shift();
      }
      if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
      localObjectUrl = URL.createObjectURL(track.audioBlob);
      activeLocalTrackId = id;
      audio.src = localObjectUrl;
      audio.load();
      updatePlayerState();
      updateProgress();
      setStatus(localStatus, "Loaded: " + track.name, "success");
      if (autoplay) {
        try { await audio.play(); }
        catch (_) { setStatus(localStatus, "Track loaded. Press Play to start playback.", "info"); }
      }
    } catch (error) {
      setStatus(localStatus, error.message || "Could not load this track.", "error");
    }
  }

  function refillShuffleBag() {
    shuffleBag = localTracks.map(track => track.id).filter(id => id !== activeLocalTrackId);
    for (let i = shuffleBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffleBag[i], shuffleBag[j]] = [shuffleBag[j], shuffleBag[i]];
    }
  }
  async function playNextTrack(fromEnded) {
    if (!localTracks.length) return;
    if (repeatMode === 2 && fromEnded) {
      audio.currentTime = 0;
      try { await audio.play(); } catch (_) {}
      return;
    }
    let nextId = "";
    if (shuffleEnabled && localTracks.length > 1) {
      if (!shuffleBag.length) refillShuffleBag();
      nextId = shuffleBag.shift() || "";
    } else {
      const index = localTracks.findIndex(track => track.id === activeLocalTrackId);
      if (index >= 0 && index < localTracks.length - 1) nextId = localTracks[index + 1].id;
      else if (repeatMode === 1) nextId = localTracks[0].id;
    }
    if (!nextId) {
      if (fromEnded) updatePlayerState();
      return;
    }
    await playLocalTrack(nextId, true);
  }

  async function playPreviousTrack() {
    if (!activeLocalTrackId) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      updateProgress();
      return;
    }
    let previousId = playbackHistory.pop() || "";
    if (!previousId) {
      const index = localTracks.findIndex(track => track.id === activeLocalTrackId);
      if (index > 0) previousId = localTracks[index - 1].id;
      else if (repeatMode === 1 && localTracks.length > 1) previousId = localTracks[localTracks.length - 1].id;
    }
    if (previousId && localTracks.some(track => track.id === previousId)) await playLocalTrack(previousId, true);
    else {
      audio.currentTime = 0;
      updateProgress();
    }
  }

  async function removeLocalTrack(id) {
    try {
      await localStoreRequest("delete", id);
      localTracks = localTracks.filter(track => track.id !== id);
      shuffleBag = shuffleBag.filter(trackId => trackId !== id);
      playbackHistory = playbackHistory.filter(trackId => trackId !== id);
      if (activeLocalTrackId === id) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
        localObjectUrl = "";
        activeLocalTrackId = "";
        updateProgress();
        const next = localTracks[0];
        if (next) await playLocalTrack(next.id, false);
      }
      renderLocalTracks();
      await refreshLocalStorageInfo();
      setStatus(localStatus, "Track removed from this device.", "success");
    } catch (error) {
      setStatus(localStatus, error.message || "Could not remove this track.", "error");
    }
  }

  fileInput.addEventListener("change", async () => {
    const files = Array.from(fileInput.files || []);
    if (!files.length) return;
    fileInput.disabled = true;
    addMusic.disabled = true;
    let added = 0;
    let skipped = 0;
    try {
      try { await navigator.storage?.persist?.(); } catch (_) {}
      const supported = ["mp3", "m4a", "aac", "ogg", "opus", "wav", "flac"];
      for (const file of files) {
        const extension = String(file.name || "").toLowerCase().split(".").pop();
        if (!(String(file.type || "").startsWith("audio/") || supported.includes(extension))) {
          skipped++;
          continue;
        }
        if (file.size > MAX_LOCAL_TRACK_BYTES) {
          skipped++;
          setStatus(localStatus, "Skipped " + file.name + ": each file must be 100 MB or smaller.", "error");
          continue;
        }
        const normalizeFilename = value => String(value || "").normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
        const normalizedName = normalizeFilename(file.name);
        const duplicate = localTracks.some(track =>
          normalizeFilename(track.name) === normalizedName ||
          (track.name === file.name && track.size === file.size));
        if (duplicate) {
          skipped++;
          showDuplicateToast(file.name);
          continue;
        }
        const record = {
          id: (window.crypto?.randomUUID?.() || ("track-" + Date.now() + "-" + Math.random().toString(36).slice(2))),
          name: String(file.name || "Audio track").slice(0, 240),
          type: file.type || "application/octet-stream",
          size: file.size,
          lastModified: Number(file.lastModified) || 0,
          addedAt: new Date().toISOString(),
          audioBlob: file
        };
        await localStoreRequest("put", record);
        localTracks.push(record);
        added++;
      }
      localTracks.sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base" }));
      renderLocalTracks();
      if (added) setStatus(localStatus, added + " track" + (added === 1 ? "" : "s") + " saved on this device." +
        (skipped ? " " + skipped + " skipped (unsupported, duplicate or over 100 MB)." : ""), "success");
      else if (skipped) setStatus(localStatus, "No new tracks were added. " + skipped + " file(s) were skipped.", "info");
      await refreshLocalStorageInfo();
    } catch (error) {
      setStatus(localStatus, error.message || "The browser could not store these files. Check available device storage.", "error");
      await loadLocalTracks();
    } finally {
      fileInput.disabled = false;
      addMusic.disabled = false;
      fileInput.value = "";
    }
  });

  localClear.addEventListener("click", async () => {
    if (!localTracks.length || !window.confirm("Remove every track from this device's StudyLab music library?")) return;
    try {
      const db = await openLocalMusicDb();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(LOCAL_STORE, "readwrite");
        const request = transaction.objectStore(LOCAL_STORE).clear();
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error("Could not clear the local library."));
        request.onerror = () => reject(request.error || new Error("Could not clear the local library."));
      });
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
      localObjectUrl = "";
      activeLocalTrackId = "";
      shuffleBag = [];
      playbackHistory = [];
      updateProgress();
      renderLocalTracks();
      await refreshLocalStorageInfo();
      setStatus(localStatus, "Your local music library was cleared from this device.", "success");
    } catch (error) {
      setStatus(localStatus, error.message || "Could not clear the local library.", "error");
    }
  });

  shuffleButton.addEventListener("click", () => {
    shuffleEnabled = !shuffleEnabled;
    shuffleBag = [];
    updatePlayerState();
  });
  repeatButton.addEventListener("click", () => {
    repeatMode = (repeatMode + 1) % 3;
    updatePlayerState();
  });
  previousButton.addEventListener("click", () => void playPreviousTrack());
  nextButton.addEventListener("click", () => void playNextTrack(false));
  playButton.addEventListener("click", async () => {
    if (!activeLocalTrackId) {
      if (localTracks[0]) await playLocalTrack(localTracks[0].id, true);
      return;
    }
    if (audio.paused) {
      try { await audio.play(); } catch (_) { setStatus(localStatus, "Playback could not start. Try selecting the track again.", "error"); }
    } else audio.pause();
    updatePlayerState();
  });
  progress.addEventListener("input", () => {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const ratio = Number(progress.value) / 1000;
    progress.style.setProperty("--range-fill", (ratio * 100) + "%");
    if (duration > 0) {
      audio.currentTime = ratio * duration;
      currentTime.textContent = formatTime(audio.currentTime);
    }
  });
  volume.addEventListener("input", () => {
    audio.volume = Number(volume.value);
    audio.muted = audio.volume === 0;
    volume.style.setProperty("--range-fill", (audio.muted ? 0 : audio.volume * 100) + "%");
    setIcon(volumeButton, audio.muted ? "muted" : "volume");
    volumeButton.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
    volumeButton.title = audio.muted ? "Unmute" : "Mute";
  });
  volumeButton.addEventListener("click", () => {
    audio.muted = !audio.muted;
    if (!audio.muted && audio.volume === 0) {
      audio.volume = 0.8;
      volume.value = "0.8";
    }
    volume.style.setProperty("--range-fill", (audio.muted ? 0 : audio.volume * 100) + "%");
    setIcon(volumeButton, audio.muted ? "muted" : "volume");
    volumeButton.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
    volumeButton.title = audio.muted ? "Unmute" : "Mute";
  });
  audio.volume = 0.8;
  volume.style.setProperty("--range-fill", "80%");
  audio.addEventListener("loadedmetadata", updateProgress);
  audio.addEventListener("durationchange", updateProgress);
  audio.addEventListener("timeupdate", updateProgress);
  audio.addEventListener("play", updatePlayerState);
  audio.addEventListener("pause", updatePlayerState);
  audio.addEventListener("ended", () => {
    if (repeatMode === 2) {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } else void playNextTrack(true);
  });

  localSection.append(localCard, player, localStatus);
  void loadLocalTracks();

  panel.append(header, tabs, spotifySection, youtubeSection, localSection);
  document.body.append(panel);

  function openPanel() {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    trigger.classList.add("active");
    selectTab("spotify");
  }

  function closePanel() {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    trigger.classList.remove("active");
    trigger.focus({ preventScroll: true });
  }

  for (const key of Object.keys(sections)) tabButtons[key].addEventListener("click", () => selectTab(key));
  close.addEventListener("click", closePanel);
  trigger.setAttribute("aria-controls", panel.id);
  trigger.setAttribute("aria-expanded", "false");
  trigger.addEventListener("click", () => panel.hidden ? openPanel() : closePanel());
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) closePanel();
  });
  window.addEventListener("beforeunload", () => {
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
  });

  void loadLibrary().catch(error => {
    setStatus(libraryStatus, "Playlist library could not load. " + (error.message || "Check your connection."), "error");
    renderLibrary();
  });
  void loadYouTubeLibrary().catch(error => {
    setStatus(youtubeLibraryStatus, "YouTube playlist library could not load. " + (error.message || "Check your connection."), "error");
    renderYouTubeLibrary();
  });
})();

/* ── 8. Device Notifications, Chimes & Push Subscriptions ── */
/* StudyLab device notifications for Study Room target and Pomodoro events. */
(() => {
  "use strict";
  const root = document.querySelector("#timerSection");
  if (!root || root.dataset.slDeviceNotificationsReady === "true") return;
  root.dataset.slDeviceNotificationsReady = "true";

  const api = window.StudyRoomTimer;
  const ENABLE_KEY = "studylab:study-room-device-notifications:v1";
  const SOUND_KEY = "studylab:study-room-timer-sound:v1";
  let audioContext = null;
  let lastTargetReachedAt = null;
  let memberStateInitialized = false;
  let toastHost = null;
  let pushEnabled = localStorage.getItem(ENABLE_KEY) === "on";

  const enabled = () => pushEnabled && localStorage.getItem(ENABLE_KEY) === "on";
  const soundEnabled = () => localStorage.getItem(SOUND_KEY) !== "off";

  function ensureAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      if (!audioContext) audioContext = new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      return audioContext;
    } catch (_) { return null; }
  }

  function playSound() {
    if (!soundEnabled()) return;
    const context = ensureAudio();
    if (!context) return;
    const schedule = () => {
      if (!soundEnabled() || context.state !== "running") return;
      try {
        const now = context.currentTime;
        [784, 988].forEach((frequency, index) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          const start = now + index * 0.12;
          oscillator.type = "sine";
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.035, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(start);
          oscillator.stop(start + 0.18);
        });
      } catch (_) {}
    };
    if (context.state === "running") schedule();
    else context.resume().then(schedule).catch(() => {});
  }

  function showToast(title, body) {
    if (!toastHost) {
      toastHost = document.createElement("div");
      toastHost.className = "sl-device-notification-host";
      toastHost.setAttribute("aria-live", "polite");
      toastHost.setAttribute("aria-atomic", "false");
      document.body.append(toastHost);
    }
    const toast = document.createElement("div");
    toast.className = "sl-device-notification";
    const heading = document.createElement("strong");
    heading.textContent = title;
    const message = document.createElement("span");
    message.textContent = body;
    const close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Dismiss notification");
    close.textContent = "×";
    close.addEventListener("click", () => toast.remove());
    toast.append(heading, message, close);
    toastHost.append(toast);
    window.setTimeout(() => toast.remove(), 6500);
  }

  function announce(title, body, withSound = true) {
    showToast(title, body);
    if (withSound) playSound();
  }

  function decodeVapidKey(value) {
    const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
  }

  async function waitForClient() {
    for (let attempt = 0; attempt < 40; attempt++) {
      const client = api?.getClient?.();
      const userId = api?.getUserId?.();
      if (client && userId) return { client, userId };
      await new Promise(resolve => window.setTimeout(resolve, 250));
    }
    throw new Error("Study Room account is still connecting. Try again in a moment.");
  }

  async function getRegistration() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw new Error("This browser does not support device push notifications.");
    }
    await navigator.serviceWorker.register("/service-worker.js");
    return navigator.serviceWorker.ready;
  }

  async function enableDeviceNotifications() {
    if (!("Notification" in window)) throw new Error("This browser does not support notifications.");
    const permissionRequest = Notification.permission === "default"
      ? Notification.requestPermission()
      : Promise.resolve(Notification.permission);
    const permission = await permissionRequest;
    if (permission !== "granted") {
      throw new Error(permission === "denied"
        ? "Notifications are blocked in browser or device settings."
        : "Notification permission was not granted.");
    }

    const { client, userId } = await waitForClient();
    const { data: config, error: configError } = await client.functions.invoke("study-room-push-config");
    if (configError) throw configError;
    if (!config?.configured || !config?.publicKey) {
      throw new Error("Device notifications are not configured on the StudyLab server yet.");
    }

    const registration = await getRegistration();
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(config.publicKey)
      });
    }
    const serialized = subscription.toJSON();
    const { error } = await client.from("study_room_notification_subscriptions").upsert({
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh: serialized.keys?.p256dh,
      auth: serialized.keys?.auth,
      expiration_time: subscription.expirationTime
    }, { onConflict: "endpoint" });
    if (error) throw error;

    pushEnabled = true;
    localStorage.setItem(ENABLE_KEY, "on");
    updateControls();
    showToast("Device notifications enabled", "StudyLab can now alert this device about target and Pomodoro events.");
  }

  async function disableDeviceNotifications() {
    const { client, userId } = await waitForClient();
    const registration = await getRegistration();
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await client.from("study_room_notification_subscriptions")
        .delete().eq("endpoint", subscription.endpoint).eq("user_id", userId);
      await subscription.unsubscribe();
    }
    pushEnabled = false;
    localStorage.setItem(ENABLE_KEY, "off");
    updateControls();
    showToast("Device notifications disabled", "This browser will no longer receive StudyLab push alerts.");
  }

  function updateControls() {
    const toggle = document.querySelector(".sl-device-notification-toggle");
    if (toggle) {
      toggle.textContent = enabled() ? "Device alerts on" : "Enable device alerts";
      toggle.setAttribute("aria-pressed", String(enabled()));
    }
    const status = document.querySelector(".sl-device-notification-status");
    if (status) status.textContent = enabled()
      ? "This device is subscribed to StudyLab alerts."
      : "Get device notifications when your target or Pomodoro phase finishes.";
  }

  function mountControls() {
    // V8: Keep sound/alerts enabled by default without cluttering the Timer card with setup buttons.
    if (localStorage.getItem(SOUND_KEY) === null) {
      try { localStorage.setItem(SOUND_KEY, "on"); } catch (_) {}
    }
    return;
    const top = root.querySelector(".sl-study-mode-top");
    if (!top || top.querySelector(".sl-device-notification-toggle")) return;
    const wrap = document.createElement("div");
    wrap.className = "sl-device-notification-controls";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "sl-device-notification-toggle";
    toggle.addEventListener("click", async () => {
      toggle.disabled = true;
      try {
        if (enabled()) await disableDeviceNotifications();
        else await enableDeviceNotifications();
      } catch (error) {
        showToast("Notification setup", error?.message || "Could not update notification settings.");
      } finally {
        toggle.disabled = false;
        updateControls();
      }
    });
    const test = document.createElement("button");
    test.type = "button";
    test.className = "sl-device-notification-test";
    test.textContent = "Test sound";
    test.addEventListener("click", () => {
      ensureAudio();
      playSound();
      showToast("Sound test", "If you heard the short chime, notification audio is working.");
    });
    const status = document.createElement("p");
    status.className = "sl-device-notification-status";
    wrap.append(toggle, test, status);
    top.insertAdjacentElement("afterend", wrap);
    updateControls();
  }

  function onPomodoroTransition(event) {
    if (enabled()) return; // The server push path handles subscribed devices.
    const { from, to } = event.detail || {};
    if (from === "focus" && to === "break") {
      showToast("Focus complete. Break started", "Take a 5-minute break.");
    } else if (from === "break" && to === "focus") {
      showToast("Break finished. Back to focus", "Your next 25-minute focus session has started.");
    } else if (from === "focus" && to === "complete") {
      showToast("Pomodoro complete", "You finished all your selected focus cycles.");
    } else if ((from === "idle" || from === "complete" || from === "stopped") && to === "focus") {
      announce("Focus session started", "Your 25-minute focus session has begun.");
    }
  }

  function onMemberState(event) {
    const reachedAt = event.detail?.session_target_reached_at || null;
    if (!memberStateInitialized) {
      memberStateInitialized = true;
      lastTargetReachedAt = reachedAt;
      return;
    }
    if (!reachedAt) {
      lastTargetReachedAt = null;
      return;
    }
    if (reachedAt === lastTargetReachedAt) return;
    lastTargetReachedAt = reachedAt;
    if (!enabled()) announce("Daily study target reached", "You completed your selected Study Room target.");
  }

  document.addEventListener("pointerdown", ensureAudio, { capture: true, once: true });
  document.addEventListener("keydown", ensureAudio, { capture: true, once: true });
  window.addEventListener("studylab:study-room-pomodoro-transition", onPomodoroTransition);
  window.addEventListener("studylab:study-room-member-state", onMemberState);
  window.addEventListener("studylab:study-room-notification-sound", () => {
    if (!enabled()) playSound();
  });
  navigator.serviceWorker?.addEventListener("message", event => {
    if (event.data?.type !== "STUDYLAB_PUSH_NOTIFICATION") return;
    const payload = event.data.payload || {};
    announce(payload.title || "StudyLab", payload.body || "You have a Study Room update.");
  });

  // Legacy toast & control styles removed (no backdrop-filter blur): styled in assets/css/study-room.css

  mountControls();
  if (api?.getMember?.()) {
    memberStateInitialized = true;
    lastTargetReachedAt = api.getMember().session_target_reached_at || null;
  }
})();

/* ── 9. Theme-Aware Ambient Particles & Goal Celebration (Pet Event) ── */
/* Permanent theme-aware doodle ambience; each reached goal only celebrates with the pet. */
(() => {
  'use strict';
  const EFFECT_KEY = 'studylab:study-room-ambient-effect-v1';
  const LAST_GOAL_KEY = 'studylab:study-room-last-goal-v1';
  const PET_CELEBRATION_DURATION = 4000;
  const SCIENCE_EQUATIONS = [
    // Physics
    'F = ma', 'E = mc²', 'v = u + at', 'v² = u² + 2as', 's = ut + ½at²',
    'V = IR', 'P = VI = I²R', 'KE = ½mv²', 'PE = mgh', 'p = mv',
    'F = Δp/Δt', 'c = fλ', 'n₁ sinθ₁ = n₂ sinθ₂', '1/f = 1/u + 1/v',
    'PV = nRT', 'F = GMm/r²', 'g = GM/r²', 'E = hf', 'λ = h/p',
    'τ = rF sinθ', 'ω = 2πf', 'a = -ω²x', 'Φ = BA cosθ', 'ε = -dΦ/dt',
    'Q = CV', 'R = ρL/A', 'ΔU = Q - W', 'P = W/t',
    // Combined Mathematics
    '∫ f(x) dx', 'dy/dx', 'd/dx(xⁿ) = nxⁿ⁻¹', 'a² + b² = c²', 'eⁱπ + 1 = 0',
    'sin²θ + cos²θ = 1', 'tanθ = sinθ/cosθ', 'x = (-b±√(b²-4ac))/2a',
    'lim x→0 sinx/x = 1', '∑ n = n(n+1)/2', 'log(ab) = log a + log b',
    'nCr = n!/r!(n-r)!', 'det|A| = ad - bc', 'y = mx + c', 'f′(x)',
    'z = r(cosθ + i sinθ)', 'S∞ = a/(1-r)', '∫₀^∞ e⁻ˣ dx = 1',
    // Chemistry
    'pH = -log[H⁺]', 'pH + pOH = 14', 'ΔG = ΔH - TΔS', 'n = m/M',
    'C₁V₁ = C₂V₂', 'Kc = [C][D]/[A][B]', 'Kp = Kc(RT)^Δn', 'q = mcΔT',
    'E°cell = E°cat - E°an', '2H₂ + O₂ → 2H₂O', 'CH₄ + 2O₂ → CO₂ + 2H₂O',
    'CaCO₃ ⇌ CaO + CO₂', 'N₂ + 3H₂ ⇌ 2NH₃', 'H₂SO₄', 'NaOH', 'NH₃',
    'C₆H₆', 'sp³ · sp² · sp', 'Ksp = [A⁺][B⁻]', 'Fe³⁺ + e⁻ → Fe²⁺',
    // Biology
    '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂', 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O',
    'ATP → ADP + Pᵢ', 'DNA → RNA → Protein', 'A = T, G ≡ C',
    'ψ = ψs + ψp', '2n → n (Meiosis)', '2n → 2n (Mitosis)',
    'p² + 2pq + q² = 1', 'CO = HR × SV', 'NADP⁺ + H⁺ → NADPH',
    'mRNA · tRNA · rRNA', 'Glycolysis → Krebs → ETC'
  ];
  const LESSON_DIAGRAMS = [
    // Benzene hexagon ring
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="32,8 52,20 52,44 32,56 12,44 12,20"/><circle cx="32" cy="32" r="11"/></svg>',
    // Sine wave
    '<svg viewBox="0 0 80 44" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="2" y1="22" x2="78" y2="22" stroke-opacity="0.45"/><path d="M4 22 C14 4, 24 4, 34 22 S54 40, 64 22 S74 4, 78 16"/></svg>',
    // Right-angle triangle with theta
    '<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="8,48 56,48 8,10"/><path d="M8 38 H18 V48"/><path d="M44 48 A12 12 0 0 0 46 40"/></svg>',
    // Atom orbits
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="32" cy="32" r="3.5" fill="currentColor"/><ellipse cx="32" cy="32" rx="24" ry="9"/><ellipse cx="32" cy="32" rx="24" ry="9" transform="rotate(60 32 32)"/><ellipse cx="32" cy="32" rx="24" ry="9" transform="rotate(120 32 32)"/></svg>',
    // Erlenmeyer flask
    '<svg viewBox="0 0 60 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M23 10 H37 M25 10 V24 L11 50 Q9 54 14 54 H46 Q51 54 49 50 L35 24 V10"/><line x1="17" y1="42" x2="43" y2="42" stroke-dasharray="3 3"/></svg>',
    // Resistor circuit
    '<svg viewBox="0 0 80 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16 H18 L22 7 L29 25 L36 7 L43 25 L50 7 L57 25 L61 16 H78"/></svg>',
    // DNA helix snippet
    '<svg viewBox="0 0 44 68" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M10 4 C34 18, 10 34, 34 48 C18 58, 14 62, 10 64"/><path d="M34 4 C10 18, 34 34, 10 48 C26 58, 30 62, 34 64"/><line x1="16" y1="12" x2="28" y2="12"/><line x1="15" y1="30" x2="29" y2="30"/><line x1="16" y1="48" x2="28" y2="48"/></svg>',
    // Parabola + coordinate axes
    '<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><line x1="32" y1="4" x2="32" y2="52" stroke-opacity="0.45"/><line x1="6" y1="46" x2="58" y2="46" stroke-opacity="0.45"/><path d="M12 8 Q32 68 52 8"/></svg>'
  ];
  const THEME_PARTICLES = {
    charcoal: SCIENCE_EQUATIONS,
    dark: SCIENCE_EQUATIONS,
    mint: SCIENCE_EQUATIONS,
    'midnight-blue': SCIENCE_EQUATIONS,
    pinky: SCIENCE_EQUATIONS,
    'forest-green': SCIENCE_EQUATIONS,
    lavender: SCIENCE_EQUATIONS,
    'warm-sand': SCIENCE_EQUATIONS,
    ocean: SCIENCE_EQUATIONS
  };
  let layer = null;

  const read = key => {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); }
    catch (_) { return null; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  };
  const remove = key => { try { localStorage.removeItem(key); } catch (_) {} };
  const random = (min, max) => min + Math.random() * (max - min);

  function currentTheme() {
    const raw = document.body?.dataset.roomTheme ||
      document.documentElement?.dataset.roomTheme || 'midnight-blue';
    return THEME_PARTICLES[raw] ? raw : 'midnight-blue';
  }

  function ensureLayer() {
    if (layer?.isConnected) return layer;
    layer = document.getElementById('slStudyRoomAmbient');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'slStudyRoomAmbient';
      layer.className = 'sl-room-ambient';
      layer.setAttribute('aria-hidden', 'true');
      document.body.append(layer);
    }
    return layer;
  }

  function renderParticles() {
    if (document.body?.dataset.roomDoodles === 'off') {
      if (layer?.isConnected) layer.remove();
      layer = null;
      return;
    }
    const theme = currentTheme();
    const mode = document.body?.dataset.roomMode === 'light' ? 'light' : 'dark';
    const key = theme + ':' + mode;
    if (layer?.isConnected && layer.dataset.theme === key) return;
    const host = ensureLayer();
    const symbols = THEME_PARTICLES[theme] || THEME_PARTICLES['midnight-blue'];
    host.dataset.theme = key;
    host.replaceChildren();
    // Shuffle & scatter small subtle Physics, Maths, Chemistry & Biology equations
    const pool = [...symbols];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const isMobile = Boolean(window.matchMedia?.('(max-width: 680px)')?.matches);
    const count = isMobile ? 16 : 34;
    const cols = isMobile ? 3 : 6;
    const rowsCount = Math.ceil(count / cols);
    for (let i = 0; i < count; i++) {
      const particle = document.createElement('span');
      particle.className = 'sl-room-ambient-particle sl-eq-particle';
      particle.textContent = pool[i % pool.length];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cellW = 94 / cols;
      const cellH = 90 / rowsCount;
      const x = 3 + col * cellW + random(0.4, cellW * 0.72);
      const y = 4 + row * cellH + random(0.4, cellH * 0.72);
      particle.style.setProperty('--x', x.toFixed(2) + '%');
      particle.style.setProperty('--y', y.toFixed(2) + '%');
      particle.style.setProperty('--size', random(10.5, 13.5).toFixed(1) + 'px');
      particle.style.setProperty('--eq-opacity', (mode === 'light' ? random(0.09, 0.14) : random(0.10, 0.16)).toFixed(3));
      particle.style.setProperty('--base-rot', random(-14, 14).toFixed(1) + 'deg');
      particle.style.setProperty('--duration', random(28, 52).toFixed(1) + 's');
      particle.style.setProperty('--delay', (-random(0, 40)).toFixed(1) + 's');
      particle.style.setProperty('--drift-x', random(-14, 14).toFixed(1) + 'px');
      particle.style.setProperty('--drift-y', random(-18, 18).toFixed(1) + 'px');
      particle.style.setProperty('--rotation', random(-6, 6).toFixed(1) + 'deg');
      host.append(particle);
    }
    // Add subtle lesson-related SVG diagrams (benzene, sine wave, right triangle, atom, flask, resistor, DNA, parabola)
    const diagPool = [...LESSON_DIAGRAMS];
    for (let i = diagPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [diagPool[i], diagPool[j]] = [diagPool[j], diagPool[i]];
    }
    const diagCount = isMobile ? 5 : 10;
    for (let i = 0; i < diagCount; i++) {
      const el = document.createElement('span');
      el.className = 'sl-room-ambient-particle sl-diag-particle';
      el.innerHTML = diagPool[i % diagPool.length];
      const sideX = i % 2 === 0 ? random(3, 44) : random(54, 91);
      const y = 6 + (i / diagCount) * 84 + random(-3, 3);
      el.style.setProperty('--x', sideX.toFixed(2) + '%');
      el.style.setProperty('--y', Math.max(4, Math.min(90, y)).toFixed(2) + '%');
      el.style.setProperty('--diag-size', random(isMobile ? 38 : 46, isMobile ? 52 : 68).toFixed(0) + 'px');
      el.style.setProperty('--diag-opacity', (mode === 'light' ? random(0.11, 0.17) : random(0.13, 0.20)).toFixed(3));
      el.style.setProperty('--base-rot', random(-18, 18).toFixed(1) + 'deg');
      el.style.setProperty('--duration', random(34, 58).toFixed(1) + 's');
      el.style.setProperty('--delay', (-random(0, 42)).toFixed(1) + 's');
      el.style.setProperty('--drift-x', random(-12, 12).toFixed(1) + 'px');
      el.style.setProperty('--drift-y', random(-16, 16).toFixed(1) + 'px');
      el.style.setProperty('--rotation', random(-8, 8).toFixed(1) + 'deg');
      host.append(el);
    }
  }

  function sameCompletedSession(previous, state) {
    if (!previous || Date.now() - Number(previous.triggeredAt || 0) > 24 * 60 * 60 * 1000) return false;
    const subject = String(state.subject || '');
    const target = Number(state.targetSeconds) || 0;
    if (previous.subject !== subject || Number(previous.targetSeconds) !== target) return false;
    if (state.sessionStartedAt && previous.sessionStartedAt) {
      return state.sessionStartedAt === previous.sessionStartedAt;
    }
    if (state.targetReachedAt && previous.targetReachedAt) {
      return state.targetReachedAt === previous.targetReachedAt;
    }
    return Boolean(state.targetReachedAt || previous.sessionStartedAt);
  }

  function handleGoal(state) {
    const previous = read(LAST_GOAL_KEY);
    if (sameCompletedSession(previous, state)) {
      if (state.targetReachedAt && !previous.targetReachedAt) {
        previous.targetReachedAt = state.targetReachedAt;
        write(LAST_GOAL_KEY, previous);
      }
      return;
    }

    const triggeredAt = Date.now();
    const sessionKey = state.sessionStartedAt || state.targetReachedAt ||
      [state.subject || 'subject', Number(state.targetSeconds) || 0, triggeredAt].join(':');
    write(LAST_GOAL_KEY, {
      sessionKey,
      sessionStartedAt: state.sessionStartedAt || null,
      targetReachedAt: state.targetReachedAt || null,
      subject: String(state.subject || ''),
      targetSeconds: Number(state.targetSeconds) || 0,
      triggeredAt
    });
    window.dispatchEvent(new CustomEvent('studylab:study-room-goal-celebration', {
      detail: {
        duration: PET_CELEBRATION_DURATION,
        subject: state.subject || '',
        targetSeconds: Number(state.targetSeconds) || 0,
        elapsedSeconds: Number(state.elapsedSeconds) || 0
      }
    }));
  }

  window.addEventListener('studylab:study-room-timer', event => {
    const state = event.detail || {};
    const target = Number(state.targetSeconds) || 0;
    if (!state.sessionActive || target <= 0) return;
    if (Number(state.elapsedSeconds) >= target || state.targetReachedAt) handleGoal(state);
  });

  // Doodles controls both static illustrations AND this drifting ambient.
  // Goal completion does not add particles, restart them, or change the layer.
  if (document.documentElement.dataset.slPhone) return;
  window.addEventListener('studylab:room-theme-change', renderParticles);
  window.addEventListener('studylab:room-mode-change', renderParticles);
  document.addEventListener('studylab:room-mode-change', renderParticles);
  document.addEventListener('studylab:room-theme-change', renderParticles);
  const themeObserver = new MutationObserver(renderParticles);
  themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-room-theme','data-room-mode','data-room-doodles'] });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-room-theme'] });
  // The old expiring effect setting is obsolete; appearance is no longer timed.
  remove(EFFECT_KEY);
  renderParticles();
})();

/* ── 10. Draggable Mini Timer, PiP & Standalone Sync ── */
/* StudyLab floating timer. Uses the same authoritative session controls as the main room. */
(() => {
  "use strict";
  const api = window.StudyRoomTimer;
  if (!api || document.getElementById("slMiniTimerLauncher")) return;

  const STYLE_KEY = "sl_mini_timer_style";
  const STYLES = ["card", "ring", "pill"];
  const STYLE_META = {
    card: { label: "Micro Card", pip: [268, 118], win: [284, 152] },
    ring: { label: "Ring Bar", pip: [316, 78], win: [332, 112] },
    pill: { label: "Island Pill", pip: [260, 62], win: [276, 96] }
  };

  const PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  const PAUSE_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
  const STOP_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  const LAYOUT_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/></svg>';
  const DETACH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/></svg>';
  const CLOSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

  const readStyle = () => {
    try {
      const saved = localStorage.getItem(STYLE_KEY);
      return STYLES.includes(saved) ? saved : "card";
    } catch (_) { return "card"; }
  };
  let currentStyle = readStyle();

  const saveStyle = next => {
    currentStyle = STYLES.includes(next) ? next : "card";
    try { localStorage.setItem(STYLE_KEY, currentStyle); } catch (_) {}
  };

  const nextStyle = () => STYLES[(STYLES.indexOf(currentStyle) + 1) % STYLES.length];

  const fmt = s => {
    s = Math.max(0, Math.floor(Number(s) || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    const p = v => String(v).padStart(2, "0");
    return h > 0 ? `${p(h)}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
  };

  const shortSubject = raw => {
    const t = String(raw || "").trim();
    if (!t) return "";
    return t.replace(/Combined Mathematics/i, "Maths").replace(/Information & Communication Technology/i, "ICT");
  };

  function getMiniMarkup() {
    return `
      <div class="sl-mt-progress-top"><i data-mt-bar></i></div>
      <div class="sl-mt-ring-wrap" aria-hidden="true">
        <svg viewBox="0 0 36 36">
          <circle class="bg" cx="18" cy="18" r="15"></circle>
          <circle class="fg" data-mt-ring cx="18" cy="18" r="15" stroke-dasharray="94.25" stroke-dashoffset="0"></circle>
        </svg>
        <span class="sl-mt-dot" data-mt-dot></span>
      </div>
      <div class="sl-mt-top sl-mini-timer-head">
        <div class="sl-mt-meta">
          <span class="sl-mt-dot" data-mt-dot></span>
          <strong data-mt-state>Ready</strong>
          <span class="sl-mt-subj" data-mt-subj></span>
        </div>
        <div class="sl-mt-top-actions sl-mini-head-actions">
          <button type="button" class="sl-mt-ghost sl-mt-style-btn" data-mt-style title="Switch layout (${STYLE_META[nextStyle()].label})" aria-label="Switch mini timer layout">${LAYOUT_SVG}</button>
          <button type="button" class="sl-mt-ghost sl-mini-detach" title="Open independent timer window" aria-label="Open independent timer window">${DETACH_SVG}</button>
          <button type="button" class="sl-mt-ghost sl-mini-close" title="Close mini timer" aria-label="Close mini timer">${CLOSE_SVG}</button>
        </div>
      </div>
      <div class="sl-mt-main">
        <div class="sl-mt-clock-group">
          <div class="sl-mini-timer-clock clock" role="timer">00:00</div>
          <div class="sl-mt-sub sl-mini-timer-status status">Connecting…</div>
        </div>
        <div class="sl-mt-btns sl-mini-timer-actions">
          <button type="button" class="sl-mt-btn primary" data-mt-toggle aria-label="Start or pause timer">${PLAY_SVG}<span class="sl-mt-toggle-label">Start</span></button>
          <button type="button" class="sl-mt-btn icon-only danger" data-action="end" title="End session" aria-label="End session">${STOP_SVG}</button>
          <button type="button" class="sl-mt-ghost sl-mt-inline-style sl-mt-style-btn" data-mt-style title="Switch layout (${STYLE_META[nextStyle()].label})" aria-label="Switch mini timer layout">${LAYOUT_SVG}</button>
          <button type="button" class="sl-mt-ghost sl-mt-inline-close sl-mini-close" title="Close mini timer" aria-label="Close mini timer">${CLOSE_SVG}</button>
        </div>
      </div>
      <div class="sl-mt-progress-bottom"><i data-mt-bar></i></div>
    `;
  }

  const launcher = document.createElement("button");
  launcher.id = "slMiniTimerLauncher";
  launcher.className = "sl-mini-timer-launcher";
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open mini study timer");
  launcher.setAttribute("aria-expanded", "false");
  launcher.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg><span>Mini timer</span>';
  document.body.append(launcher);

  const panel = document.createElement("aside");
  panel.className = "sl-mini-timer-panel sl-mt-shell";
  panel.dataset.mtStyle = currentStyle;
  panel.hidden = true;
  panel.setAttribute("aria-label", "Floating study timer");
  panel.innerHTML = getMiniMarkup();
  document.body.append(panel);

  let pipWindow = null;
  let standaloneWindow = null;

  function applyStyleToAll(resizePip = false) {
    panel.dataset.mtStyle = currentStyle;
    const tip = `Switch layout (${STYLE_META[nextStyle()].label})`;
    for (const root of [panel, pipWindow && !pipWindow.closed ? pipWindow.document.querySelector(".sl-mt-shell") : null]) {
      if (!root) continue;
      root.dataset.mtStyle = currentStyle;
      root.querySelectorAll("[data-mt-style]").forEach(btn => { btn.title = tip; });
    }
    if (pipWindow && !pipWindow.closed) {
      pipWindow.document.documentElement.dataset.mtStyle = currentStyle;
      if (resizePip) {
        const [w, h] = STYLE_META[currentStyle].pip;
        try { pipWindow.resizeTo(w, h); } catch (_) {}
      }
    }
  }

  function paint(root, state) {
    if (!root || !state) return;
    const shown = window.StudyRoomPomodoro?.getDisplayState?.(state) || state;
    const sec = shown.displaySeconds ?? shown.elapsedSeconds ?? 0;
    const rawStatus = state.ready ? (shown.displayStatus || state.status || "Ready") : "Connecting";
    const statusLower = String(rawStatus).toLowerCase();
    const isBreak = statusLower.includes("break");
    const isPaused = statusLower.includes("paused");
    const isStudying = Boolean(state.isStudying && !isPaused);
    const dotClass = isBreak ? "is-break" : isStudying ? "is-studying" : isPaused ? "is-paused" : "is-ready";
    const subj = shortSubject(state.subject);

    let pct = 1;
    if (typeof shown.progress === "number" && Number.isFinite(shown.progress)) {
      pct = Math.max(0, Math.min(1, shown.progress));
    } else if (shown.totalSeconds > 0) {
      pct = Math.max(0, Math.min(1, sec / shown.totalSeconds));
    } else if (!state.sessionActive) {
      pct = 0;
    }

    const clock = root.querySelector(".sl-mini-timer-clock,.clock");
    if (clock) clock.textContent = fmt(sec);

    const stateEl = root.querySelector("[data-mt-state]");
    if (stateEl) stateEl.textContent = rawStatus;

    const subjEl = root.querySelector("[data-mt-subj]");
    if (subjEl) subjEl.textContent = subj ? `· ${subj}` : "";

    const subEl = root.querySelector(".sl-mt-sub");
    if (subEl) subEl.textContent = state.ready ? rawStatus + (subj ? ` · ${subj}` : "") : "Connecting…";

    root.querySelectorAll("[data-mt-dot]").forEach(dot => {
      dot.className = "sl-mt-dot " + dotClass;
    });
    root.querySelectorAll("[data-mt-bar]").forEach(bar => {
      bar.style.width = `${(pct * 100).toFixed(1)}%`;
    });
    const dashOffset = 94.25 * (1 - pct);
    root.querySelectorAll("[data-mt-ring]").forEach(ring => {
      ring.style.strokeDashoffset = dashOffset.toFixed(2);
    });

    const toggle = root.querySelector("[data-mt-toggle]");
    if (toggle) {
      const running = Boolean(state.isStudying);
      toggle.dataset.nextAction = running ? "pause" : "start";
      toggle.disabled = !state.ready;
      toggle.title = running ? "Pause session" : "Start session";
      const label = toggle.querySelector(".sl-mt-toggle-label");
      const iconHtml = running ? PAUSE_SVG : PLAY_SVG;
      if (label) {
        toggle.innerHTML = iconHtml + `<span class="sl-mt-toggle-label">${running ? "Pause" : "Start"}</span>`;
      } else {
        toggle.innerHTML = iconHtml;
      }
    }

    const endBtn = root.querySelector('[data-action="end"]');
    if (endBtn) endBtn.disabled = !state.ready || !state.sessionActive;
  }

  async function run(action) {
    try { await api[action](); } catch (error) { console.error("StudyLab mini timer action failed", error); }
  }

  function openIndependentWindow(opener = window) {
    if (standaloneWindow && !standaloneWindow.closed) { standaloneWindow.focus(); return; }
    const [width, height] = STYLE_META[currentStyle].win;
    standaloneWindow = opener.open("study-room-mini.html", "StudyLabIndependentTimer", `popup,width=${width},height=${height},resizable=yes`);
    if (standaloneWindow) standaloneWindow.focus();
    else { panel.hidden = false; launcher.setAttribute("aria-expanded", "true"); }
  }

  function bind(root, closeFn) {
    root.querySelectorAll(".sl-mini-close").forEach(btn => btn.addEventListener("click", closeFn));
    root.querySelectorAll(".sl-mini-detach").forEach(btn => btn.addEventListener("click", () => openIndependentWindow(pipWindow || window)));
    root.querySelectorAll("[data-mt-style]").forEach(btn => btn.addEventListener("click", () => {
      saveStyle(nextStyle());
      applyStyleToAll(true);
      paint(root, api.getState());
    }));
    const toggle = root.querySelector("[data-mt-toggle]");
    if (toggle) {
      toggle.addEventListener("click", () => {
        const st = api.getState();
        run(st?.isStudying ? "pause" : "start");
      });
    }
    root.querySelectorAll('[data-action="end"]').forEach(btn => btn.addEventListener("click", () => run("end")));
    paint(root, api.getState());
  }

  bind(panel, () => { panel.hidden = true; launcher.setAttribute("aria-expanded", "false"); });

  function syncPomodoroMode() {
    const active = window.StudyRoomPomodoro?.getMode?.() === "pomodoro";
    for (const root of [panel, pipWindow && !pipWindow.closed ? pipWindow.document : null]) {
      const detach = root?.querySelector(".sl-mini-detach");
      if (detach) {
        detach.disabled = active;
        detach.title = active ? "Use the main Study Room for Pomodoro sessions" : "Open independent timer window";
      }
    }
  }
  window.addEventListener("studylab:study-room-pomodoro-mode", syncPomodoroMode);
  syncPomodoroMode();

  function syncPipRoomAppearance() {
    if (!pipWindow || pipWindow.closed) return;
    const root = pipWindow.document.documentElement;
    const cs = getComputedStyle(document.body);
    root.dataset.roomTheme = document.body.dataset.roomTheme || "charcoal";
    root.dataset.roomMode = document.body.dataset.roomMode || "dark";
    root.dataset.roomModeChoice = document.body.dataset.roomModeChoice || "dark";
    root.dataset.theme = root.dataset.roomMode;
    for (const v of ["--sl-bg-base","--sl-panel-strong","--sl-card","--sl-border","--sl-border-strong","--sl-text","--sl-muted","--sl-accent","--sl-accent-2","--sl-accent-soft","--sl-button-text"]) {
      const val = cs.getPropertyValue(v).trim();
      if (val) root.style.setProperty(v, val);
    }
  }
  document.addEventListener("studylab:room-theme-change", syncPipRoomAppearance);
  document.addEventListener("studylab:room-mode-change", syncPipRoomAppearance);

  const PIP_CSS = `
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden!important;background:var(--sl-panel-strong,#0f1526);color:var(--sl-text,#eef2ff);font:12px/1.3 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
    .sl-mt-shell{position:relative;width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;background:var(--sl-panel-strong,#0f1526);color:var(--sl-text,#eef2ff);overflow:hidden;user-select:none}
    .sl-mt-progress-top,.sl-mt-progress-bottom{position:absolute;left:0;right:0;height:2.5px;background:color-mix(in srgb,var(--sl-text,#fff) 8%,transparent);pointer-events:none;z-index:2}
    .sl-mt-progress-top{top:0}
    .sl-mt-progress-bottom{bottom:0;display:none}
    .sl-mt-progress-top>i,.sl-mt-progress-bottom>i{display:block;height:100%;width:0%;background:var(--sl-accent,#6aa2ff);transition:width .35s linear}
    .sl-mt-dot{width:7px;height:7px;border-radius:99px;background:#34d399;flex:none}
    .sl-mt-dot.is-studying{background:#34d399;box-shadow:0 0 0 3px rgba(52,211,153,.22);animation:mtPulse 1.8s infinite}
    .sl-mt-dot.is-paused{background:#f59e0b}
    .sl-mt-dot.is-break{background:var(--sl-accent,#6aa2ff);box-shadow:0 0 0 3px var(--sl-accent-soft,rgba(106,162,255,.22));animation:mtPulse 2.2s infinite}
    .sl-mt-dot.is-ready{background:var(--sl-muted,#94a3b8)}
    @keyframes mtPulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.22);opacity:.72}}
    .sl-mt-ghost{width:22px;height:22px;border-radius:6px;border:0;background:transparent;color:var(--sl-muted,#94a3b8);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;flex:none;transition:background .15s,color .15s}
    .sl-mt-ghost:hover:not(:disabled){background:color-mix(in srgb,var(--sl-text,#fff) 10%,transparent);color:var(--sl-text,#fff)}
    .sl-mt-ghost:disabled{opacity:.35;cursor:not-allowed}
    .sl-mt-ghost svg{width:13px;height:13px}
    .sl-mt-btn{border:1px solid var(--sl-border,rgba(255,255,255,.14));background:var(--sl-card,rgba(255,255,255,.06));color:var(--sl-text,#eef2ff);display:inline-flex;align-items:center;justify-content:center;gap:5px;font:inherit;font-size:11px;font-weight:700;cursor:pointer;padding:0;border-radius:9px;height:30px;flex:none;transition:transform .14s,border-color .16s,background .16s}
    .sl-mt-btn:hover:not(:disabled){border-color:color-mix(in srgb,var(--sl-accent,#6aa2ff) 55%,var(--sl-border,rgba(255,255,255,.14)))}
    .sl-mt-btn:active:not(:disabled){transform:scale(.94)}
    .sl-mt-btn:disabled{opacity:.38;cursor:not-allowed}
    .sl-mt-btn.primary{background:var(--sl-accent,#6aa2ff);border-color:transparent;color:var(--sl-button-text,#061126);padding:0 11px}
    .sl-mt-btn.icon-only{width:30px}
    .sl-mt-btn.danger:hover:not(:disabled){color:#f87171;border-color:rgba(248,113,113,.5);background:rgba(248,113,113,.12)}
    .sl-mt-btn svg{width:13px;height:13px;flex:none}
    /* Layout A: Micro Card */
    .sl-mt-shell[data-mt-style="card"]{padding:12px 13px 11px}
    .sl-mt-shell[data-mt-style="card"] .sl-mt-ring-wrap,
    .sl-mt-shell[data-mt-style="card"] .sl-mt-sub,
    .sl-mt-shell[data-mt-style="card"] .sl-mt-inline-style,
    .sl-mt-shell[data-mt-style="card"] .sl-mt-inline-close{display:none}
    .sl-mt-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
    .sl-mt-meta{display:flex;align-items:center;gap:6px;min-width:0;font-size:11px;font-weight:600;color:var(--sl-muted,#94a3b8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .sl-mt-meta strong{color:var(--sl-text,#eef2ff);font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
    .sl-mt-top-actions{display:flex;align-items:center;gap:2px;flex:none}
    .sl-mt-main{display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
    .sl-mt-clock-group{min-width:0;flex:1 1 auto}
    .sl-mini-timer-clock{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:29px;font-weight:700;letter-spacing:-.04em;line-height:1;font-variant-numeric:tabular-nums}
    .sl-mt-btns{display:flex;align-items:center;gap:6px;flex:none}
    /* Layout B: Ring Bar */
    .sl-mt-shell[data-mt-style="ring"]{flex-direction:row;align-items:center;gap:10px;padding:0 10px}
    .sl-mt-shell[data-mt-style="ring"] .sl-mt-progress-top,
    .sl-mt-shell[data-mt-style="ring"] .sl-mt-top,
    .sl-mt-shell[data-mt-style="ring"] .sl-mt-toggle-label{display:none}
    .sl-mt-ring-wrap{position:relative;width:36px;height:36px;flex:none;display:grid;place-items:center}
    .sl-mt-ring-wrap svg{width:36px;height:36px;transform:rotate(-90deg)}
    .sl-mt-ring-wrap circle{fill:none;stroke-width:3}
    .sl-mt-ring-wrap .bg{stroke:color-mix(in srgb,var(--sl-text,#fff) 10%,transparent)}
    .sl-mt-ring-wrap .fg{stroke:var(--sl-accent,#6aa2ff);stroke-linecap:round;transition:stroke-dashoffset .35s linear}
    .sl-mt-ring-wrap .sl-mt-dot{position:absolute;width:6px;height:6px}
    .sl-mt-shell[data-mt-style="ring"] .sl-mt-main{flex:1 1 auto;min-width:0;align-items:center;gap:8px}
    .sl-mt-shell[data-mt-style="ring"] .sl-mini-timer-clock{font-size:19px;line-height:1.05;letter-spacing:-.03em}
    .sl-mt-sub{font-size:10.5px;color:var(--sl-muted,#94a3b8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}
    .sl-mt-shell[data-mt-style="ring"] .sl-mt-btn.primary,
    .sl-mt-shell[data-mt-style="ring"] .sl-mt-btn.icon-only{width:28px;height:28px;padding:0;border-radius:8px}
    /* Layout C: Island Pill */
    .sl-mt-shell[data-mt-style="pill"]{flex-direction:row;align-items:center;gap:8px;padding:0 8px 0 11px}
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-progress-top,
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-ring-wrap,
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-top,
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-toggle-label{display:none}
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-progress-bottom{display:block;left:12px;right:12px;height:2px}
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-main{flex:1 1 auto;min-width:0;align-items:center;gap:7px}
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-clock-group{display:flex;align-items:center;gap:7px;min-width:0}
    .sl-mt-shell[data-mt-style="pill"] .sl-mini-timer-clock{font-size:15.5px;letter-spacing:-.02em}
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-sub{margin:0;font-size:10.5px;max-width:74px}
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-btn.primary,
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-btn.icon-only{width:26px;height:26px;padding:0;border-radius:99px}
    .sl-mt-shell[data-mt-style="pill"] .sl-mt-btns{gap:4px}
  `;

  async function openPictureInPicture() {
    if (pipWindow && !pipWindow.closed) { pipWindow.focus(); return; }
    try {
      const [w, h] = STYLE_META[currentStyle].pip;
      pipWindow = await window.documentPictureInPicture.requestWindow({ width: w, height: h });
      window.StudyRoomPresenceController?.addWindow(pipWindow);
      const doc = pipWindow.document;
      doc.title = "StudyLab Mini Timer";
      doc.body.className = "sl-mini-window";
      const style = doc.createElement("style");
      style.textContent = PIP_CSS;
      doc.head.append(style);
      doc.body.innerHTML = `<section class="sl-mt-shell pip" data-mt-style="${currentStyle}">${getMiniMarkup()}</section>`;
      const root = doc.querySelector(".sl-mt-shell");
      syncPipRoomAppearance();
      applyStyleToAll(false);
      syncPomodoroMode();
      bind(root, () => pipWindow?.close());
      doc.addEventListener("keydown", e => { if (e.key === "Escape") pipWindow?.close(); });
      pipWindow.setInterval(() => {
        if (pipWindow && !pipWindow.closed) paint(pipWindow.document.querySelector(".sl-mt-shell"), api.getState());
      }, 500);
      pipWindow.addEventListener("pagehide", () => {
        pipWindow = null;
        launcher.setAttribute("aria-expanded", "false");
      });
      launcher.setAttribute("aria-expanded", "true");
    } catch (error) {
      console.info("Document Picture-in-Picture unavailable; using the in-page mini timer.", error);
      panel.hidden = false;
      launcher.setAttribute("aria-expanded", "true");
    }
  }

  launcher.addEventListener("click", () => {
    if (pipWindow && !pipWindow.closed) { pipWindow.focus(); return; }
    if (window.documentPictureInPicture?.requestWindow) openPictureInPicture();
    else {
      panel.hidden = !panel.hidden;
      launcher.setAttribute("aria-expanded", String(!panel.hidden));
    }
  });

  // In-page live paint loop
  setInterval(() => {
    if (!panel.hidden) paint(panel, api.getState());
  }, 500);

  // Draggable fallback panel
  const head = panel.querySelector(".sl-mini-timer-head");
  let drag = null;
  panel.addEventListener("pointerdown", event => {
    if (event.button !== 0 || drag || event.target.closest("button,select")) return;
    if (currentStyle === "card" && !event.target.closest(".sl-mini-timer-head")) return;
    const rect = panel.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX - rect.left, y: event.clientY - rect.top };
    panel.setPointerCapture(event.pointerId);
  });
  panel.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const rect = panel.getBoundingClientRect();
    const left = Math.max(4, Math.min(event.clientX - drag.x, innerWidth - rect.width - 4));
    const top = Math.max(4, Math.min(event.clientY - drag.y, innerHeight - rect.height - 4));
    panel.style.left = left + "px";
    panel.style.top = top + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
  });
  const endDrag = event => { if (drag?.id === event.pointerId) drag = null; };
  panel.addEventListener("pointerup", endDrag);
  panel.addEventListener("pointercancel", endDrag);
})();

/* ── V8: Scrolling / Rolling Digit Timer Animation ── */
(() => {
  'use strict';
  const el = document.getElementById('sessionTimer');
  if (!el) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastText = '';

  function renderDigits(text) {
    const clean = String(text || '00:00:00').trim();
    if (clean === lastText && el.querySelector('.sl-digit-slot')) return;
    const prev = lastText;
    lastText = clean;
    if (reduced) {
      if (el.textContent !== clean) el.textContent = clean;
      return;
    }
    const chars = clean.split('');
    const prevChars = prev.split('');
    const existingSlots = [...el.querySelectorAll('.sl-digit-slot')];
    if (existingSlots.length !== chars.length) {
      el.replaceChildren();
      chars.forEach(ch => {
        const slot = document.createElement('span');
        slot.className = 'sl-digit-slot' + (ch === ':' ? ' is-sep' : '');
        const val = document.createElement('span');
        val.className = 'sl-digit-val';
        val.textContent = ch;
        slot.append(val);
        el.append(slot);
      });
      el.setAttribute('aria-label', clean);
      return;
    }
    chars.forEach((ch, i) => {
      if (ch === prevChars[i]) return;
      const slot = existingSlots[i];
      const val = slot.querySelector('.sl-digit-val');
      if (!val) return;
      val.textContent = ch;
      val.classList.remove('is-rolling');
      void val.offsetWidth;
      val.classList.add('is-rolling');
    });
    el.setAttribute('aria-label', clean);
  }

  let internal = false;
  const observer = new MutationObserver(() => {
    if (internal) return;
    const raw = (el.textContent || '').trim();
    if (!/^[0-9:]+$/.test(raw)) return;
    internal = true;
    observer.disconnect();
    renderDigits(raw);
    observer.observe(el, { childList: true, characterData: true, subtree: true });
    internal = false;
  });
  internal = true;
  renderDigits(el.textContent || '00:00:00');
  internal = false;
  observer.observe(el, { childList: true, characterData: true, subtree: true });
})();

/* ── V9: Subject Pills, Circular SVG Progress Ring, Header Sound Slot & Bottom-Left Floating Utils Bar ── */
(() => {
  'use strict';

  /* 1) Move Sound button into top-right of #timerSection header (preserves JS listeners) */
  function placeSoundButton() {
    const slot = document.getElementById('slSessionSoundSlot');
    const btn = document.querySelector('#timerSection .sl-study-sound');
    if (slot && btn && btn.parentElement !== slot) {
      slot.appendChild(btn);
    }
  }
  placeSoundButton();
  setTimeout(placeSoundButton, 300);

  /* 2) Clickable Subject Pills synced 1-to-1 with authoritative #studySubject <select> */
  const select = document.getElementById('studySubject');
  const pillsRoot = document.getElementById('slSubjectPills');
  const ringSubject = document.getElementById('slRingSubject');
  const labelFor = (val) => val === 'Information & Communication Technology (ICT)' ? 'ICT' : val;
  const shortLabel = (val) => {
    const l = labelFor(val);
    return l === 'Combined Mathematics' ? 'Combined Maths' : l;
  };

  function getFallbackSubjects() {
    if (!select) return [];
    return [...select.options]
      .filter(o => o.value && !o.disabled)
      .map(o => o.value);
  }

  function syncSubjectPills() {
    if (!pillsRoot || !select) return;
    const current = select.value;
    pillsRoot.querySelectorAll('.sl-subject-pill').forEach(btn => {
      const active = btn.dataset.subject === current;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (ringSubject) {
      ringSubject.textContent = current ? shortLabel(current) : 'Select subject';
    }
  }

  function renderSubjectPills(values) {
    if (!pillsRoot || !select) return;
    const list = (values && values.length ? values : getFallbackSubjects()).slice(0, 7);
    if (!list.length) return;
    // Ensure every subject exists as an option in #studySubject
    list.forEach(val => {
      if (![...select.options].some(o => o.value === val)) {
        const opt = new Option(labelFor(val), val);
        select.add(opt);
      }
    });
    pillsRoot.replaceChildren();
    list.forEach(val => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sl-subject-pill';
      btn.dataset.subject = val;
      btn.textContent = shortLabel(val);
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', () => {
        if (select.disabled) return;
        select.value = val;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        syncSubjectPills();
      });
      pillsRoot.appendChild(btn);
    });
    syncSubjectPills();
  }

  if (select && pillsRoot) {
    // Immediate render from #studySubject options so pills are NEVER blank
    renderSubjectPills(getFallbackSubjects());
    select.addEventListener('change', syncSubjectPills);
    // Upgrade to user's saved 3 A/L subjects once StudyLabAccount finishes loading
    (async () => {
      try {
        const account = window.StudyLabAccount;
        if (account?.ready) {
          await account.ready;
          const profile = await account.getProfile();
          let subjects = Array.isArray(profile?.study_subjects)
            ? profile.study_subjects.filter(Boolean).slice(0, 3)
            : [];
          if (subjects.length !== 3) {
            const defaults = {
              'Physical Science': ['Combined Mathematics', 'Physics', 'Chemistry'],
              'Biological Science': ['Biology', 'Chemistry', 'Physics']
            };
            subjects = defaults[profile?.study_stream] || [];
          }
          if (subjects.length) {
            renderSubjectPills(subjects);
          }
        }
      } catch (_) {}
    })();
  }

  /* 3) V13: 4 Switchable Creative Timer Animations (Horizon, Dial, Capsule, Hourglass) */
  const VISUAL_KEY = 'studylab:timer-visual-mode:v1';
  const VISUAL_MODES = ['horizon', 'dial', 'capsule', 'hourglass', 'flip'];
  const stage = document.getElementById('slTimerStage');
  const prevBtn = document.getElementById('slVisualPrev');
  const nextBtn = document.getElementById('slVisualNext');
  const dots = [...document.querySelectorAll('#slVisualDots .sl-visual-dot')];

  const cardBorderArc = document.getElementById('slCardBorderArc');
  const horizonArc = document.getElementById('slTimerArc');
  const liquidFill = document.getElementById('slLiquidFill');
  const liquidLine = document.getElementById('slLiquidLine');
  const dialTicksHost = document.getElementById('slDialTicks');
  const dialArc = document.getElementById('slDialArc');
  const capsuleLiquid = document.getElementById('slCapsuleLiquid');
  const sandTop = document.getElementById('slSandTop');
  const sandTopDip = document.getElementById('slSandTopDip');
  const sandBot = document.getElementById('slSandBot');
  const pctLabel = document.getElementById('slVisualPct');
  const progressBar = document.getElementById('goalProgressBar');
  const kicker = document.getElementById('slRingKicker');
  const sessionLabel = document.getElementById('sessionLabel');

  // Build 60 precision radial ticks for Mode 1 (Dial)
  const dialTicks = [];
  if (dialTicksHost) {
    const ns = 'http://www.w3.org/2000/svg';
    dialTicksHost.replaceChildren();
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const angle = (i * 6 - 90) * Math.PI / 180;
      const rOuter = 86;
      const rInner = major ? 74 : 79;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (100 + rInner * Math.cos(angle)).toFixed(2));
      line.setAttribute('y1', (100 + rInner * Math.sin(angle)).toFixed(2));
      line.setAttribute('x2', (100 + rOuter * Math.cos(angle)).toFixed(2));
      line.setAttribute('y2', (100 + rOuter * Math.sin(angle)).toFixed(2));
      line.setAttribute('stroke-width', major ? '2.4' : '1.4');
      line.setAttribute('class', 'sl-dial-tick');
      dialTicksHost.appendChild(line);
      dialTicks.push(line);
    }
  }

  let visualIdx = 0;
  try {
    const saved = localStorage.getItem(VISUAL_KEY);
    const found = VISUAL_MODES.indexOf(saved);
    if (found !== -1) visualIdx = found;
  } catch (_) {}

  function setVisualMode(nextIdx) {
    visualIdx = ((nextIdx % VISUAL_MODES.length) + VISUAL_MODES.length) % VISUAL_MODES.length;
    const modeName = VISUAL_MODES[visualIdx];
    if (stage) stage.dataset.timerVisual = modeName;
    dots.forEach((d, i) => {
      const active = i === visualIdx;
      d.classList.toggle('is-active', active);
      d.setAttribute('aria-selected', String(active));
    });
    try { localStorage.setItem(VISUAL_KEY, modeName); } catch (_) {}
  }
  prevBtn?.addEventListener('click', () => setVisualMode(visualIdx - 1));
  nextBtn?.addEventListener('click', () => setVisualMode(visualIdx + 1));
  dots.forEach((dot, i) => dot.addEventListener('click', () => setVisualMode(i)));
  setVisualMode(visualIdx);

  function updateVisuals() {
    let pct = 0;
    if (progressBar && progressBar.style.width) {
      const parsed = parseFloat(progressBar.style.width);
      if (Number.isFinite(parsed)) pct = Math.max(0, Math.min(100, parsed));
    }
    const dashOffset = (100 - pct).toFixed(2);

    // Mode 0: Horizon Fill + Border Trace
    if (cardBorderArc) cardBorderArc.setAttribute('stroke-dashoffset', dashOffset);
    if (horizonArc) horizonArc.setAttribute('stroke-dashoffset', dashOffset);
    if (liquidFill && liquidLine) {
      // Circle bottom y=182, top y=18 (height 164)
      const levelY = 182 - (pct / 100) * 164;
      liquidFill.setAttribute('y', levelY.toFixed(1));
      liquidLine.setAttribute('y1', levelY.toFixed(1));
      liquidLine.setAttribute('y2', levelY.toFixed(1));
      liquidLine.style.opacity = pct > 0.5 && pct < 99.5 ? '0.9' : '0';
    }

    // Mode 1: Radial Tick Dial
    if (dialArc) dialArc.setAttribute('stroke-dashoffset', dashOffset);
    if (dialTicks.length) {
      const litCount = Math.round((pct / 100) * dialTicks.length);
      for (let i = 0; i < dialTicks.length; i++) {
        dialTicks[i].classList.toggle('is-lit', i < litCount);
      }
    }

    // Mode 2: Fluid Wave Capsule (top y=14, bottom y=180)
    if (capsuleLiquid) {
      const capY = 180 - (pct / 100) * 162;
      capsuleLiquid.setAttribute('transform', 'translate(0,' + capY.toFixed(1) + ')');
    }

    // Mode 3: Sand Hourglass
    if (sandTop && sandTopDip && sandBot) {
      const remaining = 1 - pct / 100;
      const topY = 92 - remaining * 68; // full=24, empty=92
      sandTop.setAttribute('y', topY.toFixed(1));
      sandTop.setAttribute('height', Math.max(0, 96 - topY).toFixed(1));
      const dipDepth = topY + Math.min(8, (1 - remaining) * 14);
      sandTopDip.setAttribute('d', `M20 ${topY.toFixed(1)} Q58 ${dipDepth.toFixed(1)} 96 ${topY.toFixed(1)} V18 H20 Z`);

      // Bottom sand conical mound grows from y=172 up toward y=114
      const botBaseY = 172 - (pct / 100) * 44;
      const botPeakY = botBaseY - Math.min(18, (pct / 100) * 26);
      sandBot.setAttribute('d', `M18 ${botBaseY.toFixed(1)} Q58 ${botPeakY.toFixed(1)} 98 ${botBaseY.toFixed(1)} V176 H18 Z`);
    }

    if (pctLabel) {
      pctLabel.textContent = (pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(1)) + '% full';
    }

    if (kicker && sessionLabel) {
      const txt = (sessionLabel.textContent || '').toLowerCase();
      if (txt.includes('break')) kicker.textContent = 'BREAK';
      else if (txt.includes('studying') && !txt.includes('not studying') && !txt.includes('paused')) kicker.textContent = 'STUDYING';
      else if (txt.includes('paused')) kicker.textContent = 'PAUSED';
      else kicker.textContent = 'READY';
    }
  }
  if (progressBar) {
    new MutationObserver(updateVisuals).observe(progressBar, { attributes: true, attributeFilter: ['style'] });
  }
  if (sessionLabel) {
    new MutationObserver(updateVisuals).observe(sessionLabel, { childList: true, characterData: true, subtree: true });
  }
  updateVisuals();

  /* 4) Non-overlapping Bottom-Left Floating Utils Bar (#slMiniTimerLauncher + Chat button) */
  function ensureUtilsBar() {
    let bar = document.getElementById('slFloatingUtilsBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'slFloatingUtilsBar';
      bar.className = 'sl-floating-utils-bar';
      document.body.appendChild(bar);
    }
    return bar;
  }

  function findChatLauncher() {
    return document.querySelector(
      'body.study-room-page .sl-chat-toggle,' +
      'body.study-room-page .study-chat-toggle,' +
      'body.study-room-page .sl-chat-launcher,' +
      'body.study-room-page .study-chat-launcher,' +
      'body.study-room-page #chatToggle,' +
      'body.study-room-page #chatToggleBtn,' +
      'body.study-room-page #studyChatToggle,' +
      'body.study-room-page #studyLabChatToggle,' +
      'body.study-room-page .chat-fab,' +
      'body.study-room-page .chat-float-btn,' +
      'body.study-room-page [data-chat-toggle],' +
      'body.study-room-page button[aria-controls*="chat" i]:not(.sl-chat-close):not(.sl-room-music-trigger)'
    );
  }

  function dockFloatingLaunchers() {
    const bar = ensureUtilsBar();
    const mini = document.getElementById('slMiniTimerLauncher') || document.querySelector('.sl-mini-timer-launcher');
    const chat = findChatLauncher();
    if (mini && mini.parentElement !== bar) {
      mini.classList.add('sl-util-pill-btn');
      bar.prepend(mini);
    }
    if (chat && chat.parentElement !== bar) {
      chat.classList.add('sl-util-pill-btn');
      bar.appendChild(chat);
    }
  }

  dockFloatingLaunchers();
  const utilObs = new MutationObserver(() => dockFloatingLaunchers());
  utilObs.observe(document.body, { childList: true, subtree: true });
  // Disconnect late observer after 15s to save CPU once chat.js has mounted
  setTimeout(() => utilObs.disconnect(), 15000);
})();

/* ── V16: Bulletproof Portaled Dropdown UI + Folding Flip-Clock + Fullscreen Timer ── */
(() => {
  'use strict';

  function bootV16() {
    /* ── 1) Portaled Custom Dropdowns (Hours, Minutes & Focus cycles) ── */
    const openMenus = new Set();

    function closeAll(except = null) {
      openMenus.forEach(entry => {
        if (entry === except) return;
        entry.close(false);
      });
    }

    function enhanceSelect(select, { isCycles = false } = {}) {
      if (!select || select.dataset.slCustomSelectReady === 'true') return;
      select.dataset.slCustomSelectReady = 'true';

      const parent = select.parentElement;
      const hostRow = select.closest('.room-target-part, .sl-pomodoro-info');

      const wrap = document.createElement('div');
      wrap.className = 'sl-custom-select' + (isCycles ? ' is-cycles' : '');

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'sl-custom-select-trigger';
      trigger.setAttribute('aria-haspopup', 'listbox');
      trigger.setAttribute('aria-expanded', 'false');
      if (select.getAttribute('aria-label')) {
        trigger.setAttribute('aria-label', select.getAttribute('aria-label'));
      }

      const valueLabel = document.createElement('span');
      valueLabel.className = 'sl-custom-select-value';

      const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      chevron.setAttribute('viewBox', '0 0 24 24');
      chevron.setAttribute('fill', 'none');
      chevron.setAttribute('stroke', 'currentColor');
      chevron.setAttribute('stroke-width', '2.4');
      chevron.setAttribute('stroke-linecap', 'round');
      chevron.setAttribute('stroke-linejoin', 'round');
      chevron.setAttribute('aria-hidden', 'true');
      chevron.setAttribute('class', 'sl-custom-select-chevron');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'm6 9 6 6 6-6');
      chevron.appendChild(path);

      trigger.append(valueLabel, chevron);

      // Portal menu directly to document.body so parent overflow / z-index never clip or block scroll
      const menu = document.createElement('div');
      menu.className = 'sl-custom-select-menu' + (isCycles ? ' is-cycles' : '');
      menu.setAttribute('role', 'listbox');
      menu.hidden = true;
      menu.style.setProperty('display', 'none', 'important');
      menu.style.setProperty('pointer-events', 'none', 'important');
      document.body.appendChild(menu);

      // Stop wheel events on the menu from being stolen by page containers
      menu.addEventListener('wheel', e => {
        e.stopPropagation();
      }, { passive: true });

      select.classList.add('sl-native-select-hidden');
      select.tabIndex = -1;
      parent.insertBefore(wrap, select);
      wrap.append(select, trigger);

      let isOpen = false;
      let highlightIdx = -1;

      function getOptionButtons() {
        return [...menu.querySelectorAll('.sl-custom-select-option')];
      }

      function positionMenu() {
        const anchor = (hostRow || trigger).getBoundingClientRect();
        const menuWidth = Math.max(isCycles ? 140 : 116, Math.round(anchor.width));
        menu.style.minWidth = menuWidth + 'px';
        menu.style.width = menuWidth + 'px';

        const maxH = 248;
        const spaceBelow = window.innerHeight - anchor.bottom - 10;
        const spaceAbove = anchor.top - 10;
        const openUp = spaceBelow < 165 && spaceAbove > spaceBelow;
        const availH = Math.max(120, Math.min(maxH, openUp ? spaceAbove : spaceBelow));
        menu.style.maxHeight = availH + 'px';

        let left = anchor.right - menuWidth;
        if (left < 8) left = 8;
        if (left + menuWidth > window.innerWidth - 8) left = window.innerWidth - menuWidth - 8;
        menu.style.left = Math.round(left) + 'px';

        if (openUp) {
          const renderedH = Math.min(availH, menu.offsetHeight || availH);
          menu.style.top = Math.max(8, Math.round(anchor.top - renderedH - 6)) + 'px';
        } else {
          menu.style.top = Math.round(Math.max(8, anchor.bottom + 6)) + 'px';
        }
      }

      function sync() {
        const selectedOpt = select.options[select.selectedIndex] || select.options[0];
        valueLabel.textContent = selectedOpt ? selectedOpt.textContent.trim() : '';
        trigger.disabled = Boolean(select.disabled);
        const invalid = select.getAttribute('aria-invalid') === 'true';
        trigger.setAttribute('aria-invalid', invalid ? 'true' : 'false');
        if (hostRow) hostRow.classList.toggle('is-invalid', invalid);
        getOptionButtons().forEach(btn => {
          const active = btn.dataset.value === select.value;
          btn.classList.toggle('is-selected', active);
          btn.setAttribute('aria-selected', String(active));
        });
      }

      function buildOptions() {
        menu.replaceChildren();
        [...select.options].forEach(opt => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'sl-custom-select-option';
          btn.setAttribute('role', 'option');
          btn.dataset.value = opt.value;
          btn.disabled = Boolean(opt.disabled);
          const text = document.createElement('span');
          text.textContent = opt.textContent.trim();
          const check = document.createElement('span');
          check.className = 'sl-custom-select-check';
          check.setAttribute('aria-hidden', 'true');
          check.textContent = '✓';
          btn.append(text, check);
          btn.addEventListener('pointerdown', e => {
            e.stopPropagation();
          });
          btn.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            if (btn.disabled) return;
            select.value = opt.value;
            select.dispatchEvent(new Event('input', { bubbles: true }));
            select.dispatchEvent(new Event('change', { bubbles: true }));
            sync();
            close(true);
          });
          menu.appendChild(btn);
        });
        sync();
      }

      function scrollOptionIntoMenu(btn) {
        if (!btn) return;
        const top = btn.offsetTop;
        const bottom = top + btn.offsetHeight;
        if (top < menu.scrollTop) menu.scrollTop = top - 4;
        else if (bottom > menu.scrollTop + menu.clientHeight) menu.scrollTop = bottom - menu.clientHeight + 4;
      }

      function highlight(idx) {
        const opts = getOptionButtons().filter(b => !b.disabled);
        if (!opts.length) return;
        highlightIdx = ((idx % opts.length) + opts.length) % opts.length;
        getOptionButtons().forEach(b => b.classList.remove('is-highlighted'));
        opts[highlightIdx].classList.add('is-highlighted');
        scrollOptionIntoMenu(opts[highlightIdx]);
      }

      function open() {
        if (select.disabled) return;
        closeAll(entry);
        buildOptions();
        isOpen = true;
        if (!menu.isConnected) document.body.appendChild(menu);
        menu.hidden = false;
        menu.removeAttribute('hidden');
        menu.classList.add('is-open');
        menu.style.setProperty('display', 'block', 'important');
        menu.style.setProperty('visibility', 'visible', 'important');
        menu.style.setProperty('opacity', '1', 'important');
        menu.style.setProperty('pointer-events', 'auto', 'important');
        menu.style.setProperty('z-index', '9500', 'important');
        positionMenu();
        wrap.classList.add('is-open');
        if (hostRow) hostRow.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        const selectedBtn = menu.querySelector('.sl-custom-select-option.is-selected');
        if (selectedBtn) {
          menu.scrollTop = Math.max(0, selectedBtn.offsetTop - Math.floor(menu.clientHeight / 2) + Math.floor(selectedBtn.offsetHeight / 2));
          const all = getOptionButtons().filter(b => !b.disabled);
          highlightIdx = all.indexOf(selectedBtn);
        }
      }

      function close(restoreFocus = false) {
        if (!isOpen) return;
        isOpen = false;
        menu.hidden = true;
        menu.setAttribute('hidden', '');
        menu.classList.remove('is-open');
        menu.style.setProperty('display', 'none', 'important');
        menu.style.setProperty('pointer-events', 'none', 'important');
        wrap.classList.remove('is-open');
        if (hostRow) hostRow.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        highlightIdx = -1;
        if (restoreFocus) trigger.focus({ preventScroll: true });
      }

      const entry = { close, menu, wrap, positionMenu, isOpen: () => isOpen };
      openMenus.add(entry);

      trigger.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        if (isOpen) close(false);
        else open();
      });

      trigger.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (!isOpen) open();
          else highlight(highlightIdx + 1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (!isOpen) open();
          else highlight(highlightIdx - 1);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!isOpen) open();
          else {
            const highlighted = menu.querySelector('.sl-custom-select-option.is-highlighted');
            if (highlighted) highlighted.click();
            else close(true);
          }
        } else if (e.key === 'Escape' && isOpen) {
          e.preventDefault();
          e.stopPropagation();
          close(true);
        } else if (e.key === 'Tab' && isOpen) {
          close(false);
        }
      });

      if (hostRow) {
        hostRow.addEventListener('click', e => {
          if (e.target.closest('.sl-custom-select')) return;
          e.preventDefault();
          e.stopPropagation();
          if (isOpen) close(false);
          else {
            trigger.focus({ preventScroll: true });
            open();
          }
        });
      }

      select.addEventListener('change', sync);
      select.addEventListener('input', sync);
      const attrObs = new MutationObserver(() => {
        if (!isOpen) buildOptions();
        sync();
      });
      attrObs.observe(select, { attributes: true, attributeFilter: ['disabled', 'aria-invalid'], childList: true });

      let lastVal = select.value;
      let lastDis = select.disabled;
      setInterval(() => {
        if (select.value !== lastVal || select.disabled !== lastDis) {
          lastVal = select.value;
          lastDis = select.disabled;
          sync();
        }
      }, 300);

      buildOptions();
    }

    window.addEventListener('scroll', e => {
      openMenus.forEach(entry => {
        if (!entry.isOpen()) return;
        if (e.target && entry.menu.contains(e.target)) return;
        entry.positionMenu();
      });
    }, true);
    window.addEventListener('resize', () => {
      openMenus.forEach(entry => {
        if (entry.isOpen()) entry.positionMenu();
      });
    });

    document.addEventListener('click', e => {
      if (!e.target.closest('.sl-custom-select') && !e.target.closest('.sl-custom-select-menu')) {
        closeAll();
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && openMenus.size) closeAll();
    });

    function initDropdowns() {
      enhanceSelect(document.getElementById('targetHours'));
      enhanceSelect(document.getElementById('targetMinutes'));
      enhanceSelect(document.querySelector('.sl-pomodoro-cycle-select'), { isCycles: true });
    }
    initDropdowns();
    setTimeout(initDropdowns, 350);
    setTimeout(initDropdowns, 1200);
    const domObs = new MutationObserver(initDropdowns);
    const timerSection = document.getElementById('timerSection');
    if (timerSection) domObs.observe(timerSection, { childList: true, subtree: true });

    /* ── 2) Split-Flap Folding Flip-Clock Engine (Inline Mode 5 + Fullscreen) ── */
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function setFlipCard(card, nextVal) {
      if (!card) return;
      const prevVal = card.dataset.val || '00';
      if (prevVal === nextVal) return;

      const topSpan = card.querySelector('.sl-flip-top span');
      const bottomSpan = card.querySelector('.sl-flip-bottom span');
      const frontSpan = card.querySelector('.sl-flip-leaf-front span');
      const backSpan = card.querySelector('.sl-flip-leaf-back span');

      if (reducedMotion || !topSpan || !bottomSpan || !frontSpan || !backSpan) {
        if (topSpan) topSpan.textContent = nextVal;
        if (bottomSpan) bottomSpan.textContent = nextVal;
        card.dataset.val = nextVal;
        return;
      }

      card.dataset.val = nextVal;
      frontSpan.textContent = prevVal;
      backSpan.textContent = nextVal;
      topSpan.textContent = nextVal;
      bottomSpan.textContent = prevVal;

      card.classList.remove('is-flipping');
      void card.offsetWidth;
      card.classList.add('is-flipping');

      clearTimeout(card._flipTimer);
      card._flipTimer = setTimeout(() => {
        if (bottomSpan) bottomSpan.textContent = nextVal;
        card.classList.remove('is-flipping');
      }, 500);
    }

    function parseHMS(rawText) {
      const clean = String(rawText || '00:00:00').trim().replace(/[^0-9:]/g, '');
      const parts = clean.split(':').filter(Boolean);
      if (parts.length === 3) {
        return [parts[0].padStart(2, '0'), parts[1].padStart(2, '0'), parts[2].padStart(2, '0')];
      }
      if (parts.length === 2) {
        return ['00', parts[0].padStart(2, '0'), parts[1].padStart(2, '0')];
      }
      return ['00', '00', '00'];
    }

    function syncFlipClocks(rawText) {
      const [hh, mm, ss] = parseHMS(rawText);
      setFlipCard(document.getElementById('slCardFlip-h'), hh);
      setFlipCard(document.getElementById('slCardFlip-m'), mm);
      setFlipCard(document.getElementById('slCardFlip-s'), ss);
      setFlipCard(document.getElementById('slFsFlip-h'), hh);
      setFlipCard(document.getElementById('slFsFlip-m'), mm);
      setFlipCard(document.getElementById('slFsFlip-s'), ss);
    }

    /* ── 3) Fullscreen Focus Timer Overlay Controller (Lazy-safe!) ── */
    function getFsEls() {
      return {
        btn: document.getElementById('slTimerFullscreenBtn'),
        overlay: document.getElementById('slFullscreenTimerOverlay'),
        close: document.getElementById('slFsCloseBtn'),
        playPause: document.getElementById('slFsPlayPauseBtn'),
        end: document.getElementById('slFsEndBtn'),
        statusText: document.getElementById('slFsStatusText'),
        subjectText: document.getElementById('slFsSubjectText'),
        joinBtn: document.getElementById('joinStudy'),
        pauseBtn: document.getElementById('pauseStudy'),
        leaveBtn: document.getElementById('leaveStudy'),
        sessionTimer: document.getElementById('sessionTimer'),
        ringKicker: document.getElementById('slRingKicker'),
        ringSubject: document.getElementById('slRingSubject'),
        sessionPanel: document.getElementById('sessionPanel')
      };
    }

    function syncFullscreenState() {
      const els = getFsEls();
      if (els.sessionTimer) {
        const raw = els.sessionTimer.getAttribute('aria-label') || els.sessionTimer.textContent || '00:00:00';
        syncFlipClocks(raw);
      }
      if (!els.overlay) return;
      const isRunning = Boolean(els.sessionPanel && els.sessionPanel.classList.contains('is-studying'));
      const hasSession = Boolean(els.leaveBtn && !els.leaveBtn.disabled);
      if (els.playPause) {
        els.playPause.classList.toggle('is-running', isRunning);
        const label = isRunning ? 'Pause timer' : (hasSession ? 'Continue timer' : 'Start timer');
        els.playPause.setAttribute('aria-label', label);
        els.playPause.title = label;
        els.playPause.disabled = isRunning
          ? Boolean(els.pauseBtn?.disabled)
          : (hasSession ? Boolean(els.pauseBtn?.disabled) : Boolean(els.joinBtn?.disabled));
      }
      if (els.end) els.end.disabled = Boolean(els.leaveBtn?.disabled);
      if (els.statusText && els.ringKicker) els.statusText.textContent = els.ringKicker.textContent || 'READY';
      if (els.subjectText && els.ringSubject) els.subjectText.textContent = els.ringSubject.textContent || 'Select subject';
    }

    function openFullscreen() {
      const els = getFsEls();
      if (!els.overlay) return;
      closeAll();
      els.overlay.hidden = false;
      els.overlay.style.display = 'flex';
      syncFullscreenState();
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch (_) {}
    }

    function closeFullscreen() {
      const els = getFsEls();
      if (!els.overlay || els.overlay.hidden) return;
      els.overlay.hidden = true;
      els.overlay.style.display = 'none';
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      } catch (_) {}
    }

    // Delegated click handlers so timing/mount order never breaks fullscreen controls
    document.addEventListener('click', e => {
      if (e.target.closest('#slTimerFullscreenBtn')) {
        e.preventDefault();
        openFullscreen();
        return;
      }
      if (e.target.closest('#slFsCloseBtn')) {
        e.preventDefault();
        closeFullscreen();
        return;
      }
      if (e.target.closest('#slFsPlayPauseBtn')) {
        e.preventDefault();
        const els = getFsEls();
        const isRunning = Boolean(els.sessionPanel && els.sessionPanel.classList.contains('is-studying'));
        const hasSession = Boolean(els.leaveBtn && !els.leaveBtn.disabled);
        if (isRunning || hasSession) els.pauseBtn?.click();
        else els.joinBtn?.click();
        setTimeout(syncFullscreenState, 60);
        return;
      }
      if (e.target.closest('#slFsEndBtn')) {
        e.preventDefault();
        const els = getFsEls();
        els.leaveBtn?.click();
        setTimeout(syncFullscreenState, 60);
      }
    });

    document.addEventListener('keydown', e => {
      const els = getFsEls();
      if (e.key === 'Escape' && els.overlay && !els.overlay.hidden) {
        closeFullscreen();
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const els = getFsEls();
      if (!document.fullscreenElement && els.overlay && !els.overlay.hidden) {
        els.overlay.hidden = true;
        els.overlay.style.display = 'none';
      }
    });

    const els = getFsEls();
    if (els.sessionTimer) {
      new MutationObserver(syncFullscreenState).observe(els.sessionTimer, {
        childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['aria-label']
      });
    }
    if (els.sessionPanel) {
      new MutationObserver(syncFullscreenState).observe(els.sessionPanel, { attributes: true, attributeFilter: ['class'] });
    }
    if (els.ringKicker) {
      new MutationObserver(syncFullscreenState).observe(els.ringKicker, { childList: true, characterData: true, subtree: true });
    }
    if (els.ringSubject) {
      new MutationObserver(syncFullscreenState).observe(els.ringSubject, { childList: true, characterData: true, subtree: true });
    }
    [els.joinBtn, els.pauseBtn, els.leaveBtn].forEach(b => {
      if (b) new MutationObserver(syncFullscreenState).observe(b, { attributes: true, attributeFilter: ['disabled'] });
    });
    window.addEventListener('studylab:study-room-timer', syncFullscreenState);
    syncFullscreenState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootV16, { once: true });
  } else {
    bootV16();
  }
})();

/* ═══════════════════════════════════════════════════════════════════════════
   V19: Single linked #slStudyWorkspace docking between Timer (full-width row 3)
        and Tracker views — exact same DOM node, zero duplication
   ═══════════════════════════════════════════════════════════════════════════ */
(function initSharedWorkspaceDock() {
  function syncWorkspaceDock() {
    if (document.documentElement.hasAttribute('data-sl-phone')) return;
    const ws = document.getElementById('slStudyWorkspace');
    const trackerPanel = document.getElementById('slLocalStudyAnalytics');
    const timerDock = document.getElementById('slTimerWorkspaceDock');
    if (!ws || !trackerPanel || !timerDock) return;

    let home = document.getElementById('slTrackerWorkspaceHome');
    if (!home) {
      home = document.createElement('div');
      home.id = 'slTrackerWorkspaceHome';
      home.hidden = true;
      if (ws.parentNode) {
        ws.parentNode.insertBefore(home, ws);
      } else {
        trackerPanel.appendChild(home);
      }
    }

    const activeView = document.body?.dataset?.slActiveView || 'timer';
    if (activeView === 'timer') {
      if (ws.parentNode !== timerDock) {
        timerDock.appendChild(ws);
      }
    } else if (home.parentNode) {
      if (ws.parentNode !== home.parentNode || ws.previousElementSibling !== home) {
        home.insertAdjacentElement('afterend', ws);
      }
    }
  }

  function bootWorkspaceDock() {
    syncWorkspaceDock();

    const bodyEl = document.body;
    if (bodyEl && window.MutationObserver) {
      const obs = new MutationObserver(() => syncWorkspaceDock());
      obs.observe(bodyEl, { attributes: true, attributeFilter: ['data-sl-active-view'] });
    }

    let tries = 0;
    const poll = setInterval(() => {
      tries += 1;
      const ws = document.getElementById('slStudyWorkspace');
      if (ws || tries >= 25) {
        syncWorkspaceDock();
        clearInterval(poll);
      }
    }, 120);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootWorkspaceDock, { once: true });
  } else {
    bootWorkspaceDock();
  }
})();