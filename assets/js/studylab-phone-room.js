/* ==========================================================================
   StudyLab Live Study Room — Mobile Prototype UI Controller
   Scope: STRICTLY html[data-sl-phone] on study-room.html
   Keeps 100% of existing backend, realtime, Supabase, XP, ranking,
   Plus wallpaper, music, chat, and timer logic untouched.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  if (!root.hasAttribute('data-sl-phone')) return;
  if (!document.body?.classList.contains('study-room-page')) return;

  const TAB_ICONS = {
    timerSection: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6"/></svg>',
    slStudyWorkspace: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    'phone-attendance': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    leaderboardSection: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
    slStreakPanel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>',
    slLocalStudyAnalytics: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/></svg>',
    slPreparationPanel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/></svg>'
  };

  const HDR_ICONS = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    brush: '<svg class="sl-pr-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9.06 11.9 8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08"/><path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z"/></svg>',
    music: '<svg class="sl-pr-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    sun: '<svg class="sl-pr-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg class="sl-pr-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
  };

  function injectAmbientOrb() {
    if (document.querySelector('.sl-room-ambient-orb')) return;
    const orb = document.createElement('div');
    orb.className = 'sl-room-ambient-orb';
    orb.setAttribute('aria-hidden', 'true');
    document.body.prepend(orb);
  }

  function enhanceHeader() {
    const header = document.querySelector('header.sl-room-header');
    if (!header) return;

    const back = header.querySelector('.room-back');
    if (back && !back.dataset.slPrEnhanced) {
      back.dataset.slPrEnhanced = '1';
      back.innerHTML = HDR_ICONS.back;
      back.setAttribute('aria-label', 'Back to Home');
    }

    const title = header.querySelector('.sl-brand-title');
    if (title) title.textContent = 'Study Room';

    const controls = header.querySelector('.room-dashboard-controls');
    if (!controls) return;

    const brush = document.getElementById('roomAppearanceTrigger');
    if (brush && !brush.querySelector('.sl-pr-ico')) {
      brush.insertAdjacentHTML('afterbegin', HDR_ICONS.brush);
      brush.setAttribute('aria-label', 'Select room theme');
      brush.title = 'Select room theme';
    }

    const music = document.getElementById('slRoomMusicTrigger');
    if (music && !music.querySelector('.sl-pr-ico')) {
      music.innerHTML = HDR_ICONS.music;
      music.setAttribute('aria-label', 'Listen Music');
      music.title = 'Listen Music';
    }

    if (!document.getElementById('slPhoneDoodleBtn')) {
      const doodleBtn = document.createElement('button');
      doodleBtn.type = 'button';
      doodleBtn.id = 'slPhoneDoodleBtn';
      doodleBtn.title = 'Toggle math doodles';
      doodleBtn.setAttribute('aria-label', 'Toggle math doodles');
      doodleBtn.textContent = '∑';
      const syncDoodle = () => {
        const isOn = document.body.dataset.roomDoodles !== 'off';
        doodleBtn.classList.toggle('active', isOn);
        doodleBtn.setAttribute('aria-pressed', String(isOn));
      };
      syncDoodle();
      doodleBtn.addEventListener('click', () => {
        const next = document.body.dataset.roomDoodles === 'off' ? 'on' : 'off';
        document.body.dataset.roomDoodles = next;
        try { localStorage.setItem('studylab-room-doodles-v1', next); } catch (_) {}
        syncDoodle();
      });
      if (music) music.before(doodleBtn);
      else controls.append(doodleBtn);
    }

    if (!document.getElementById('slPhoneThemeBtn')) {
      const themeBtn = document.createElement('button');
      themeBtn.type = 'button';
      themeBtn.id = 'slPhoneThemeBtn';
      themeBtn.title = 'Switch dark / light theme';
      themeBtn.setAttribute('aria-label', 'Switch dark or light theme');
      const syncTheme = () => {
        const isLight = root.dataset.theme === 'light';
        themeBtn.innerHTML = isLight ? HDR_ICONS.sun : HDR_ICONS.moon;
      };
      syncTheme();
      themeBtn.addEventListener('click', () => {
        const next = root.dataset.theme === 'light' ? 'dark' : 'light';
        root.dataset.theme = next;
        root.dataset.themeMode = next;
        root.dataset.mode = next;
        document.body.dataset.roomMode = next;
        document.body.dataset.roomModeChoice = next;
        try {
          localStorage.setItem('studylab-study-room-mode-choice-v2', next);
          localStorage.setItem('studylab-room-mode-v1', next);
          localStorage.setItem('etools-theme', next);
        } catch (_) {}
        syncTheme();
      });
      new MutationObserver(syncTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
      controls.append(themeBtn);
    }

    syncLiveCount();
  }

  function syncLiveCount() {
    const label = document.getElementById('roomLiveLabel');
    const countEl = document.getElementById('activeCount');
    if (!label) return;
    let syncing = false;
    const update = () => {
      if (syncing) return;
      const raw = (countEl?.textContent || '').trim();
      const desired = /^\d+$/.test(raw) ? ('· ' + raw + ' live') : '· 0 live';
      if (label.textContent !== desired) {
        syncing = true;
        label.textContent = desired;
        syncing = false;
      }
    };
    update();
    if (countEl) {
      new MutationObserver(update).observe(countEl, { childList: true, characterData: true, subtree: true });
    }
    new MutationObserver(update).observe(label, { childList: true, characterData: true, subtree: true });
  }

  function enhanceTimerParity() {
    const timerSection = document.getElementById('timerSection');
    if (!timerSection) return;
    const column = timerSection.querySelector('.sl-session-column');
    const session = document.getElementById('sessionPanel');
    const readout = document.getElementById('slTimerReadout') || session?.querySelector('.sl-ring-center');
    const kicker = document.getElementById('slRingKicker') || session?.querySelector('.room-session-kicker');

    // 1. Restore #slRingKicker ("READY") back inside the circle ring center
    //    so it never collides with the top-left rank pill.
    if (kicker && readout && kicker.parentElement !== readout) {
      readout.prepend(kicker);
      if ((kicker.textContent || '').trim().toLowerCase() === 'study timer') {
        kicker.textContent = 'READY';
      }
    }

    // 2. Move top-left daily rank pill directly into #sessionPanel (never inside #slTimerReadout)
    //    and match prototype wording ("Today rank #6" / "Today rank —").
    const rankPill = session?.querySelector('.sl-phone-own-daily-rank');
    if (rankPill && session) {
      if (rankPill.parentElement !== session) {
        session.prepend(rankPill);
      }
      const oldHeading = session.querySelector('.sl-phone-timer-heading');
      if (oldHeading && oldHeading.children.length === 0) {
        oldHeading.remove();
      }
      if (!rankPill.dataset.slPrRankSync) {
        rankPill.dataset.slPrRankSync = '1';
        let updatingRank = false;
        const formatRank = () => {
          if (updatingRank) return;
          const txt = (rankPill.textContent || '').replace(/\s+/g, ' ').trim();
          const m = txt.match(/(#\d+|—|-)/);
          const val = m ? m[1] : '—';
          const desired = 'Today rank ' + val;
          if (txt !== desired) {
            updatingRank = true;
            rankPill.innerHTML = 'Today rank <strong>' + val + '</strong>';
            updatingRank = false;
          }
        };
        formatRank();
        new MutationObserver(formatRank).observe(rankPill, { childList: true, characterData: true, subtree: true });
      }
    }

    // 3. Move subject pills container cleanly above #sessionPanel
    if (column && session) {
      const subjectRow = column.querySelector('.sl-phone-room-subject') || document.getElementById('slSubjectPills')?.parentElement;
      if (subjectRow && subjectRow !== session && subjectRow.parentElement === column && subjectRow.compareDocumentPosition(session) & Node.DOCUMENT_POSITION_PRECEDING) {
        column.insertBefore(subjectRow, session);
      }
    }

    // 4. Match prototype "Maths" label on Combined Maths pill without changing value
    const pills = document.getElementById('slSubjectPills');
    if (pills) {
      const syncPillLabels = () => {
        for (const btn of pills.querySelectorAll('button')) {
          const txt = (btn.textContent || '').trim();
          if (txt === 'Combined Maths' || txt === 'Combined Mathematics') {
            btn.setAttribute('aria-label', txt);
            btn.textContent = 'Maths';
          }
        }
      };
      syncPillLabels();
      if (!pills.dataset.slPrObserved) {
        pills.dataset.slPrObserved = '1';
        new MutationObserver(syncPillLabels).observe(pills, { childList: true, subtree: true });
      }
    }

    // 5. Match prototype CTA text ("Start studying") when idle
    const joinBtn = document.getElementById('joinStudy');
    if (joinBtn && !joinBtn.dataset.slPrCtaSync) {
      joinBtn.dataset.slPrCtaSync = '1';
      let updatingCta = false;
      const syncCta = () => {
        if (updatingCta) return;
        const txt = (joinBtn.textContent || '').trim();
        if (txt === 'Start') {
          updatingCta = true;
          joinBtn.textContent = 'Start studying';
          updatingCta = false;
        }
      };
      syncCta();
      new MutationObserver(syncCta).observe(joinBtn, { childList: true, characterData: true, subtree: true });
    }
  }

  function enhanceTabsRail() {
    const rail = document.querySelector('.sl-phone-segments');
    if (!rail || rail.dataset.slPrTabs === '1') return;
    rail.dataset.slPrTabs = '1';

    let indicator = rail.querySelector('.sl-room-tab-indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'sl-room-tab-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      rail.prepend(indicator);
    }

    for (const a of rail.querySelectorAll('.sl-phone-segment')) {
      const id = (a.getAttribute('href') || '').replace(/^#/, '');
      if (TAB_ICONS[id] && !a.querySelector('svg')) {
        a.insertAdjacentHTML('afterbegin', TAB_ICONS[id]);
      }
    }

    const moveIndicator = () => {
      const active = rail.querySelector('.sl-phone-segment[aria-current]');
      if (!active) return;
      indicator.style.width = active.offsetWidth + 'px';
      indicator.style.transform = 'translateX(' + (active.offsetLeft - 4) + 'px)';
    };

    const obs = new MutationObserver(() => requestAnimationFrame(moveIndicator));
    for (const a of rail.querySelectorAll('.sl-phone-segment')) {
      obs.observe(a, { attributes: true, attributeFilter: ['aria-current'] });
    }
    window.addEventListener('resize', moveIndicator, { passive: true });
    requestAnimationFrame(moveIndicator);
    setTimeout(moveIndicator, 120);
    setTimeout(moveIndicator, 420);
  }

  function ensureStylesheetLast() {
    const link = document.querySelector('link[href*="studylab-phone-room.css"]');
    if (link && link.parentNode === document.head && document.head.lastElementChild !== link) {
      document.head.appendChild(link);
    }
  }

  function ensureActiveTabVisible() {
    const rail = document.querySelector('.sl-phone-segments');
    if (!rail) return;
    const active = rail.querySelector('.sl-phone-segment[aria-current]');
    if (!active) return;
    const href = active.getAttribute('href') || '';
    if (href === '#timerSection') {
      rail.scrollLeft = 0;
    } else {
      const left = active.offsetLeft - 12;
      if (left < rail.scrollLeft || left + active.offsetWidth > rail.scrollLeft + rail.clientWidth) {
        rail.scrollLeft = Math.max(0, left);
      }
    }
  }

  function enhanceTasksParity() {
    const ws = document.getElementById('slStudyWorkspace');
    if (!ws) return;
    const meta = ws.querySelector('.slws-task-meta');
    if (!meta) return;

    // 1. Shorten "Due date (optional)" -> "Due date", show clean "Date" placeholder
    //    when empty, and ensure tapping anywhere on the box opens the date picker.
    const dueInput = meta.querySelector('input[type="date"]');
    if (dueInput) {
      const dueLabel = dueInput.closest('label');
      if (dueLabel) {
        for (const node of dueLabel.childNodes) {
          if (node.nodeType === Node.TEXT_NODE) {
            const raw = (node.textContent || '').trim();
            if (/^due date/i.test(raw) && raw !== 'Due date') {
              node.textContent = 'Due date';
            }
          }
        }
        const syncDateState = () => {
          const hasVal = Boolean(dueInput.value);
          dueLabel.classList.toggle('sl-date-has-val', hasVal);
          dueInput.classList.toggle('sl-date-has-val', hasVal);
        };
        syncDateState();
        if (!dueInput.dataset.slPrDateInit) {
          dueInput.dataset.slPrDateInit = '1';
          dueInput.addEventListener('input', syncDateState);
          dueInput.addEventListener('change', syncDateState);
          dueLabel.addEventListener('click', (ev) => {
            if (ev.target === dueLabel && typeof dueInput.showPicker === 'function') {
              try { dueInput.showPicker(); } catch (_) {}
            }
          });
          dueInput.addEventListener('click', () => {
            if (typeof dueInput.showPicker === 'function') {
              try { dueInput.showPicker(); } catch (_) {}
            }
          });
        }
      }
    }

    // 2. Limit Task subject dropdown to the user's profile-selected subjects
    //    (matching #slSubjectPills on mobile + "Any subject").
    const allSelects = [...meta.querySelectorAll('select')];
    const subjSelect = allSelects.find((s) =>
      s.id === 'taskSubject' ||
      (s.options.length > 0 && /any subject/i.test(s.options[0].textContent || ''))
    );
    const pills = document.getElementById('slSubjectPills');
    const studySelect = document.getElementById('studySubject');
    if (subjSelect && pills) {
      const normalize = (str) => (str || '')
        .toLowerCase()
        .replace(/combined\s+mathematics/g, 'combined maths')
        .replace(/\bmaths\b/g, 'combined maths')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

      const syncTaskSubjects = () => {
        const pillBtns = [...pills.querySelectorAll('button')];
        if (!pillBtns.length) return;
        const allowedNames = new Set(
          pillBtns.map((b) => normalize(b.getAttribute('aria-label') || b.textContent))
        );
        const sourceOptions = studySelect
          ? [...studySelect.options].filter((o) => o.value && !o.dataset.legacySubject)
          : [];
        const matched = sourceOptions.filter((o) => {
          const nText = normalize(o.textContent);
          const nVal = normalize(o.value);
          return allowedNames.has(nText) || allowedNames.has(nVal);
        });
        if (!matched.length) return;

        const currentVal = subjSelect.value;
        const nextVals = ['', ...matched.map((o) => o.value)];
        const existingVals = [...subjSelect.options].map((o) => o.value);
        if (existingVals.length === nextVals.length && existingVals.every((v, i) => v === nextVals[i])) {
          return;
        }
        subjSelect.replaceChildren();
        subjSelect.append(new Option('Any subject', ''));
        for (const o of matched) {
          const label = (o.textContent || '').replace(/^Combined Mathematics$/i, 'Combined Maths');
          subjSelect.append(new Option(label, o.value));
        }
        if (nextVals.includes(currentVal)) {
          subjSelect.value = currentVal;
        } else {
          subjSelect.value = '';
        }
      };
      syncTaskSubjects();
      if (!pills.dataset.slPrTaskSubjObs) {
        pills.dataset.slPrTaskSubjObs = '1';
        new MutationObserver(syncTaskSubjects).observe(pills, { childList: true, subtree: true });
      }
    }
  }

  function init() {
    ensureStylesheetLast();
    injectAmbientOrb();
    enhanceHeader();
    enhanceTimerParity();
    enhanceTasksParity();
    keepWorkspaceInTasksOnly();
    enhanceTabsRail();
    ensureActiveTabVisible();

    // Re-apply header chevron if another script overwrites .room-back
    const header = document.querySelector('header.sl-room-header');
    if (header) {
      const obs = new MutationObserver(() => {
        const back = header.querySelector('.room-back');
        if (back && !back.querySelector('svg')) {
          back.innerHTML = HDR_ICONS.back;
        }
      });
      obs.observe(header, { childList: true, subtree: true });
    }

    // studylab-phone.js may mount .sl-phone-segments / .sl-phone-own-daily-rank slightly after us
    if (!document.querySelector('.sl-phone-segments') || !document.querySelector('.sl-phone-own-daily-rank')) {
      let tries = 0;
      const poll = setInterval(() => {
        tries += 1;
        ensureStylesheetLast();
        enhanceHeader();
        enhanceTimerParity();
        enhanceTasksParity();
        keepWorkspaceInTasksOnly();
        if (document.querySelector('.sl-phone-segments')) {
          enhanceTabsRail();
          ensureActiveTabVisible();
          if (document.querySelector('.sl-phone-own-daily-rank') || tries >= 12) {
            clearInterval(poll);
          }
        } else if (tries >= 30) {
          clearInterval(poll);
        }
      }, 100);
    }
  }

  function keepWorkspaceInTasksOnly() {
    const ws = document.getElementById('slStudyWorkspace');
    const content = document.querySelector('.sl-room-content');
    if (!ws || !content) return;

    // Never let desktop #slTimerWorkspaceDock or #slLocalStudyAnalytics hold #slStudyWorkspace on mobile
    if (ws.parentElement !== content) {
      content.appendChild(ws);
    }

    const VIEW_MAP = {
      timerSection: 'timer',
      leaderboardSection: 'ranks',
      slStreakPanel: 'streaks',
      slLocalStudyAnalytics: 'tracker',
      slPreparationPanel: 'preparation'
    };

    const syncVisibility = () => {
      const activeSeg = document.querySelector('.sl-phone-segment[aria-current]');
      const activeId = (activeSeg?.getAttribute('href') || '#timerSection').replace(/^#/, '');
      const isTasks = activeId === 'slStudyWorkspace';
      ws.toggleAttribute('data-sl-phone-inactive', !isTasks);

      // Keep body.dataset.slActiveView synced with the mobile tab rail so
      // study-room.css never pushes #leaderboardSection off-screen or hides
      // Reports / Progress / 3A Prep on mobile.
      if (VIEW_MAP[activeId] && document.body.dataset.slActiveView !== VIEW_MAP[activeId]) {
        document.body.dataset.slActiveView = VIEW_MAP[activeId];
      }
    };
    syncVisibility();

    if (!ws.dataset.slPrRouteSync) {
      ws.dataset.slPrRouteSync = '1';
      window.addEventListener('hashchange', () => setTimeout(syncVisibility, 0));
      const rail = document.querySelector('.sl-phone-segments');
      if (rail) {
        new MutationObserver(syncVisibility).observe(rail, {
          attributes: true,
          subtree: true,
          attributeFilter: ['aria-current']
        });
      }
      // Also guard against any later script re-docking #slStudyWorkspace
      const dock = document.getElementById('slTimerWorkspaceDock');
      if (dock) {
        new MutationObserver(() => {
          if (ws.parentElement === dock && content) {
            content.appendChild(ws);
            syncVisibility();
          }
        }).observe(dock, { childList: true });
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
