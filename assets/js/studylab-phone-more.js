/* ==========================================================================
   StudyLab More Page — Mobile UI Prototype Enhancer (v3)
   Scope: STRICTLY html[data-sl-phone] on #phone-more
   - Real profile banner using StudyLabAccount + StudyLabAvatar + StudyLabPlus
   - Guaranteed Pet (left) + Plus Studio (right) in Customization 2-col grid
   - Interactive Workspace Settings bottom sheet (alerts, theme & preferences)
   - Preserves all existing Study & community, Membership & Settings actions
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  if (!root.hasAttribute('data-sl-phone')) return;

  const ICONS = {
    chev: '<svg class="sl-pm-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    spark: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3Z"/></svg>',
    clock: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    chart: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 16v-4m4 4V8m4 8v-6"/></svg>',
    tasks: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m8 12 3 3 5-6"/></svg>',
    chat: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/></svg>',
    diamond: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M2 9h20"/></svg>',
    dollar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
    megaphone: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
    sliders: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
    bulb: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2v.3h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z"/></svg>',
    exit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    bell: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>'
  };

  function el(tag, cls, html) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    return node;
  }

  function normLabel(node) {
    return (node?.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function isGenericName(s) {
    const v = String(s || '').replace(/\s+/g, ' ').trim();
    return !v || /^(guest|guest account|account|profile|sign in|log in|login|open studylab|open account|complete profile|account options)/i.test(v);
  }

  /* ===== Real Pet State (matches assets/js/studylab-pet.js keys) ===== */
  function getPetState() {
    let enabled = true;
    let eye = 'cyan';
    let size = 100;
    try {
      const eRaw = localStorage.getItem('studylab-pet-enabled');
      if (eRaw === 'false' || eRaw === '0') enabled = false;
      else if (eRaw === 'true' || eRaw === '1') enabled = true;

      const eyeRaw = localStorage.getItem('studylab-pet-eye');
      if (eyeRaw) eye = eyeRaw.toLowerCase();

      const sizeRaw = localStorage.getItem('studylab-pet-size');
      if (sizeRaw && Number.isFinite(Number(sizeRaw))) size = Math.round(Number(sizeRaw));
    } catch (_) {}
    const eyeHex = eye.includes('pink') ? '#f472b6' : '#38e8ff';
    const eyeLabel = eye.includes('pink') ? 'Pink' : 'Cyan';
    return { enabled, eyeHex, eyeLabel, size };
  }

  function enhancePetPanel(more) {
    const panel = document.getElementById('studylabPetPanel');
    if (!panel) return;
    if (!panel.querySelector('.sl-pm-pet-preview')) {
      const preview = el('div', 'sl-pm-pet-preview', '<div class="sl-pm-preview-bot" aria-hidden="true"><span class="eye"></span><span class="eye"></span></div>');
      const head = panel.querySelector('.sl-pet-panel-head');
      if (head) head.after(preview);
      else panel.prepend(preview);
    }
    // Hide duplicate native Pet Studio row so only the prototype purple pill row shows
    for (const nativeRow of panel.querySelectorAll('.sl-pet-setting:not(.sl-pm-pet-studio-row)')) {
      if (normLabel(nativeRow).includes('pet studio')) {
        nativeRow.hidden = true;
        nativeRow.style.setProperty('display', 'none', 'important');
      }
    }
    if (!panel.querySelector('.sl-pm-pet-studio-row')) {
      const row = el('div', 'sl-pet-setting sl-pm-pet-studio-row');
      row.innerHTML = '<span>Pet Studio</span><button type="button" class="sl-pm-pet-studio-btn">Customize ✦</button>';
      row.querySelector('.sl-pm-pet-studio-btn').addEventListener('click', () => {
        panel.hidden = true;
        const launcher = document.getElementById('studylabPetLauncher');
        if (launcher) {
          launcher.setAttribute('aria-expanded', 'false');
          launcher.classList.remove('is-open');
        }
        if (typeof window.StudyLabPlus?.openStudio === 'function') {
          void window.StudyLabPlus.openStudio('pet');
        }
      });
      const footer = panel.querySelector('.sl-pet-panel-footer');
      if (footer) footer.before(row);
      else panel.append(row);
    }
    if (panel.dataset.slPmPanelBound !== '1') {
      panel.dataset.slPmPanelBound = '1';
      panel.addEventListener('click', () => setTimeout(() => { syncPetCard(more); syncPetPreview(panel); }, 80));
      panel.addEventListener('input', () => { syncPetCard(more); syncPetPreview(panel); });
    }
    syncPetPreview(panel);
  }

  function syncPetPreview(panel) {
    if (!panel) return;
    const pet = getPetState();
    const preview = panel.querySelector('.sl-pm-pet-preview');
    const bot = panel.querySelector('.sl-pm-preview-bot');
    if (!preview || !bot) return;
    const glow = pet.eyeHex === '#f472b6' ? 'rgba(244, 114, 182, 0.22)' : 'rgba(56, 232, 255, 0.18)';
    preview.style.setProperty('--sl-pm-preview-eye', pet.eyeHex);
    preview.style.setProperty('--sl-pm-preview-glow', glow);
    bot.classList.toggle('off', !pet.enabled);
    const scale = Math.max(0.72, Math.min(1.18, pet.size / 100));
    bot.style.transform = `scale(${scale.toFixed(2)})`;
  }

  function ensurePetPanelVisible(panel, launcher, more) {
    if (!panel) return;
    if (panel.parentElement && panel.parentElement !== document.body && panel.parentElement.closest('[hidden]')) {
      document.body.append(panel);
    }
    enhancePetPanel(more);
    panel.hidden = false;
    panel.style.zIndex = '2147483000';
    panel.style.pointerEvents = 'auto';
    if (launcher) {
      launcher.setAttribute('aria-expanded', 'true');
      launcher.classList.add('is-open');
    }
    syncPetPreview(panel);
  }

  function bindPetCardClick(petEl, more) {
    if (petEl.dataset.slPmPetBound === '1') return;
    petEl.dataset.slPmPetBound = '1';
    petEl.classList.remove('is-site-loading-hidden');
    if (petEl.id === 'studylabPetLauncher') {
      petEl.addEventListener('click', () => {
        const panel = document.getElementById('studylabPetPanel');
        const wasHidden = panel ? panel.hidden : true;
        setTimeout(() => {
          if (panel && !panel.hidden) {
            enhancePetPanel(more);
            panel.style.zIndex = '2147483000';
            panel.style.pointerEvents = 'auto';
          } else if (panel && wasHidden) {
            ensurePetPanelVisible(panel, petEl, more);
          }
          syncPetCard(more);
        }, 40);
      });
    } else {
      petEl.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const launcher = document.getElementById('studylabPetLauncher');
        const panel = document.getElementById('studylabPetPanel');
        const wasHidden = panel ? panel.hidden : true;
        if (launcher && launcher !== petEl) {
          launcher.click();
        }
        setTimeout(() => {
          if (panel && panel.hidden && wasHidden) {
            ensurePetPanelVisible(panel, launcher, more);
          } else if (panel && !panel.hidden) {
            enhancePetPanel(more);
            panel.style.zIndex = '2147483000';
            panel.style.pointerEvents = 'auto';
          }
          syncPetCard(more);
        }, 40);
      });
    }
  }

  function petCardMarkup(pet) {
    return `
      <div class="sl-pm-custom-top">
        <div class="sl-pm-mini-bot${pet.enabled ? '' : ' off'}" aria-hidden="true">
          <span class="eye"></span><span class="eye"></span>
        </div>
        <span class="sl-pm-status-pill${pet.enabled ? '' : ' off'}">${pet.enabled ? 'On' : 'Off'}</span>
      </div>
      <div>
        <div class="sl-pm-card-title">Pet</div>
        <div class="sl-pm-card-sub">${pet.enabled ? `${pet.eyeLabel} · ${pet.size}%` : 'Disabled'}</div>
      </div>`;
  }

  /* ===== Real Profile Banner (StudyLabAccount + StudyLabAvatar + StudyLabPlus) ===== */
  let profileSyncRunning = false;
  let lastProfileUserId = '';
  let lastPlusState = { active: false, expiresAt: null, demo: false };

  function buildProfileBanner(more) {
    let banner = more.querySelector('.sl-pm-profile-banner');
    if (!banner) {
      banner = el('section', 'sl-pm-profile-banner');
      banner.setAttribute('aria-label', 'Account summary');
      const avatar = el('div', 'sl-pm-profile-avatar');
      const meta = el('div', 'sl-pm-profile-meta');
      const nameRow = el('div', 'sl-pm-profile-name-row');
      const nameSpan = el('span', 'sl-pm-profile-name', 'Guest');
      const plusPill = el('span', 'sl-pm-plus-pill', '✦ Plus');
      plusPill.style.display = 'none';
      const sub = el('div', 'sl-pm-profile-sub', 'Sign in to sync & earn XP');
      nameRow.append(nameSpan, plusPill);
      meta.append(nameRow, sub);
      const manageBtn = el('button', 'sl-pm-manage-btn', 'Sign in');
      manageBtn.type = 'button';
      manageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (lastPlusState.active) {
          if (typeof window.StudyLabPlus?.openStudio === 'function') {
            void window.StudyLabPlus.openStudio('cover');
          } else {
            more.querySelector('.sl-pm-plus-spotlight')?.click();
          }
        } else {
          document.getElementById('profileButton')?.click();
        }
      });
      banner.addEventListener('click', () => {
        document.getElementById('profileButton')?.click();
      });
      banner.append(avatar, meta, manageBtn);
      more.prepend(banner);
    }

    void syncProfileBanner(more);
  }

  function applyBannerUI(more, { user, profile, plus }) {
    const banner = more.querySelector('.sl-pm-profile-banner');
    if (!banner) return;
    const avatar = banner.querySelector('.sl-pm-profile-avatar');
    const nameSpan = banner.querySelector('.sl-pm-profile-name');
    const plusPill = banner.querySelector('.sl-pm-plus-pill');
    const sub = banner.querySelector('.sl-pm-profile-sub');
    const manageBtn = banner.querySelector('.sl-pm-manage-btn');

    const isGuest = !user || Boolean(user.is_anonymous);
    const rawName = !isGuest
      ? (profile?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || (user.email ? user.email.split('@')[0] : ''))
      : '';
    const displayName = !isGuest && !isGenericName(rawName) ? String(rawName).trim() : (isGuest ? 'Guest' : 'Student');
    const isPlus = !isGuest && Boolean(plus?.active);
    lastPlusState = { active: isPlus, expiresAt: plus?.expiresAt || null, demo: Boolean(plus?.demo) };

    nameSpan.textContent = displayName;
    plusPill.style.display = isPlus ? 'inline-flex' : 'none';
    plusPill.textContent = plus?.demo ? '✦ Plus demo' : '✦ Plus';

    if (isPlus) {
      let exp = '';
      if (plus?.expiresAt) {
        try {
          const dt = new Date(plus.expiresAt);
          if (!Number.isNaN(dt.getTime())) exp = `Expires ${dt.toLocaleDateString()}`;
        } catch (_) {}
      }
      sub.textContent = exp || 'StudyLab Plus active';
      manageBtn.textContent = 'Manage';
    } else if (!isGuest) {
      sub.textContent = 'Free plan · All tools unlocked';
      manageBtn.textContent = 'Profile';
    } else {
      sub.textContent = 'Sign in to sync & earn XP';
      manageBtn.textContent = 'Sign in';
    }

    const uid = !isGuest && user?.id ? String(user.id) : '';
    const avatarSig = uid + ':' + (profile?.gender || '');
    if (lastProfileUserId !== avatarSig) {
      lastProfileUserId = avatarSig;
      if (window.StudyLabAvatarIcon?.markup) {
        avatar.innerHTML = window.StudyLabAvatarIcon.markup(isGuest ? null : profile?.gender);
      } else {
        const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'SL';
        avatar.textContent = initials;
      }
      if (uid && window.StudyLabAvatar?.decorate) {
        avatar.classList.add('sl-pm-has-avatar-host');
        try {
          window.StudyLabAvatar.decorate(avatar, uid);
        } catch (_) {}
      }
    }
  }

  async function syncProfileBanner(more) {
    if (profileSyncRunning) return;
    profileSyncRunning = true;
    try {
      const account = window.StudyLabAccount;
      if (account?.ready) {
        await account.ready.catch(() => null);
      }
      const user = account?.getUser?.() || null;
      const isGuest = !user || Boolean(user.is_anonymous);
      let profile = null;
      if (!isGuest) {
        try {
          profile = account?.getProfile ? await account.getProfile() : (account?.profile || null);
        } catch (_) {
          profile = account?.profile || null;
        }
      }
      let plus = null;
      if (!isGuest && typeof window.StudyLabPlus?.status === 'function') {
        try {
          plus = await window.StudyLabPlus.status();
        } catch (_) {}
      }
      applyBannerUI(more, { user, profile, plus });
    } catch (_) {
      applyBannerUI(more, { user: null, profile: null, plus: null });
    } finally {
      profileSyncRunning = false;
    }
  }

  /* ===== Workspace Settings Bottom Sheet (Alerts, Theme & Preferences) ===== */
  function getStoredPrefs() {
    try {
      return JSON.parse(localStorage.getItem('studylab-workspace-settings-v1')) || {};
    } catch (_) {
      return {};
    }
  }

  function saveLiteMode(enabled) {
    try {
      const cur = getStoredPrefs();
      cur.lite = Boolean(enabled);
      localStorage.setItem('studylab-workspace-settings-v1', JSON.stringify(cur));
      root.dataset.slLite = cur.lite ? 'on' : 'off';
      window.dispatchEvent(new Event('studylab-workspace-settings'));
      return true;
    } catch (_) {
      return false;
    }
  }

  function closeSettingsSheet() {
    const backdrop = document.getElementById('slPmSettingsBackdrop');
    if (backdrop) {
      backdrop.classList.remove('open');
      setTimeout(() => { backdrop.hidden = true; }, 220);
    }
  }

  function buildToggleRow({ title, desc, checked, disabled, onChange }) {
    const row = el('label', 'sl-pm-sheet-row');
    const copy = el('span', 'sl-pm-sheet-copy');
    const strong = document.createElement('strong');
    strong.textContent = title;
    const small = document.createElement('small');
    small.textContent = desc;
    copy.append(strong, small);

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'sl-pm-switch';
    input.setAttribute('role', 'switch');
    input.checked = Boolean(checked);
    input.disabled = Boolean(disabled);
    input.addEventListener('change', () => onChange(input.checked, input));
    row.append(copy, input);
    return { row, input };
  }

  function openWorkspaceSettingsSheet() {
    let backdrop = document.getElementById('slPmSettingsBackdrop');
    if (!backdrop) {
      backdrop = el('div', 'sl-pm-sheet-backdrop');
      backdrop.id = 'slPmSettingsBackdrop';
      backdrop.hidden = true;

      const sheet = el('div', 'sl-pm-sheet');
      sheet.setAttribute('role', 'dialog');
      sheet.setAttribute('aria-modal', 'true');
      sheet.setAttribute('aria-label', 'Workspace settings');

      const handle = el('div', 'sl-pm-sheet-handle');
      const head = el('div', 'sl-pm-sheet-head');
      const headCopy = el('div');
      headCopy.innerHTML = '<strong>Workspace settings</strong><small>Alerts, theme &amp; preferences</small>';
      const closeBtn = el('button', 'sl-pm-sheet-close', ICONS.close);
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'Close workspace settings');
      closeBtn.addEventListener('click', closeSettingsSheet);
      head.append(headCopy, closeBtn);

      const body = el('div', 'sl-pm-sheet-body');
      sheet.append(handle, head, body);
      backdrop.append(sheet);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeSettingsSheet();
      });
      document.body.append(backdrop);
    }

    const body = backdrop.querySelector('.sl-pm-sheet-body');
    body.replaceChildren();

    // 1. Appearance / Theme
    const themeLabel = el('div', 'sl-pm-sheet-sec-label', 'Appearance');
    const themeGroup = el('div', 'sl-pm-sheet-theme-seg');
    const currentTheme = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    for (const [val, label] of [['dark', 'Dark'], ['light', 'Light']]) {
      const btn = el('button', 'sl-pm-theme-opt' + (val === currentTheme ? ' active' : ''), label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
        if (next !== val) {
          const toggle = document.querySelector('[data-theme-toggle]');
          if (toggle) toggle.click();
          else {
            root.setAttribute('data-theme', val);
            try { localStorage.setItem('studylab-theme', val); } catch (_) {}
          }
        }
        themeGroup.querySelectorAll('.sl-pm-theme-opt').forEach((b) => b.classList.toggle('active', b === btn));
      });
      themeGroup.append(btn);
    }
    body.append(themeLabel, themeGroup);

    // 2. Alerts & Notifications
    const alertLabel = el('div', 'sl-pm-sheet-sec-label', 'Alerts');
    const alertBtn = el('button', 'sl-pm-sheet-action');
    alertBtn.type = 'button';
    const notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'default';
    const permText = notifPerm === 'granted' ? 'Browser alerts enabled' : (notifPerm === 'denied' ? 'Blocked in browser settings' : 'View notifications & reminders');
    alertBtn.innerHTML = `
      <span class="sl-pm-sq-icon sl-pm-tint-blue">${ICONS.bell}</span>
      <span class="sl-pm-sheet-copy"><strong>Notifications &amp; alerts</strong><small>${permText}</small></span>
      ${ICONS.chev}`;
    alertBtn.addEventListener('click', () => {
      closeSettingsSheet();
      const notifBtn = document.querySelector('[data-notifications-toggle], #studyNotificationsButton, #notificationsButton, .sl-notif-btn');
      if (notifBtn) {
        setTimeout(() => notifBtn.click(), 180);
      } else if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => {});
      }
    });
    body.append(alertLabel, alertBtn);

    // 3. Preferences (wired directly to real StudyLab workspace APIs)
    const prefLabel = el('div', 'sl-pm-sheet-sec-label', 'Preferences');
    const prefCard = el('div', 'sl-pm-sheet-card');

    const litePrefs = getStoredPrefs();
    prefCard.append(buildToggleRow({
      title: 'Lite Mode',
      desc: 'Reduce decorative blur, animation and background effects.',
      checked: litePrefs.lite === true,
      onChange: (checked) => saveLiteMode(checked)
    }).row);

    const fluid = window.StudyLabFluidUI;
    if (fluid) {
      prefCard.append(buildToggleRow({
        title: 'Reduce transparency',
        desc: 'Use solid navigation and dialog surfaces.',
        checked: fluid.transparencyEnabled?.(),
        disabled: fluid.systemReducedTransparency?.(),
        onChange: (checked) => fluid.setTransparency?.(checked)
      }).row);
    }

    const feedback = window.StudyLabDeviceFeedback;
    if (feedback) {
      prefCard.append(buildToggleRow({
        title: 'Visual error feedback',
        desc: 'Brief shake for invalid entries or rejected actions.',
        checked: feedback.shakeEnabled?.(),
        onChange: (checked) => feedback.setShake?.(checked)
      }).row);

      if (feedback.hapticsSupported?.()) {
        prefCard.append(buildToggleRow({
          title: 'Haptic feedback',
          desc: 'Optional vibration for switches, errors and refresh.',
          checked: feedback.hapticsEnabled?.(),
          onChange: (checked) => feedback.setHaptics?.(checked)
        }).row);
      }
    }

    const note = el('p', 'sl-pm-sheet-note', 'Settings are saved on this device.');
    body.append(prefLabel, prefCard, note);

    backdrop.hidden = false;
    requestAnimationFrame(() => backdrop.classList.add('open'));
  }

  /* ===== Section Helpers ===== */
  function getSectionItems(section) {
    const rowsWrap = section.querySelector(':scope > .sl-phone-rows');
    const host = rowsWrap || section;
    const items = [...host.querySelectorAll(':scope > button, :scope > a')];
    return { rowsWrap, items };
  }

  function enhanceCustomization(section, more) {
    if (!section) return;
    let grid = section.querySelector(':scope > .sl-pm-custom-grid');

    if (!grid) {
      const { rowsWrap, items } = getSectionItems(section);
      if (!items.length && !document.getElementById('studylabPetLauncher')) return;
      grid = el('div', 'sl-pm-custom-grid');

      let petEl = null;
      let studioEl = null;

      for (const item of items) {
        const text = normLabel(item);
        if (item.id === 'studylabPetLauncher' || text.includes('pet')) petEl = item;
        else if (text.includes('plus studio') || text.includes('studio')) studioEl = item;
      }

      if (!petEl) {
        const docPet = document.getElementById('studylabPetLauncher');
        if (docPet) petEl = docPet;
      }

      // Always guarantee Pet card on the LEFT (never leave empty slot!)
      if (!petEl) {
        petEl = el('button', 'sl-pm-enhanced-row sl-pm-custom-card sl-pm-pet-card');
        petEl.type = 'button';
        petEl.dataset.slPmPetFallback = '1';
      } else {
        petEl.classList.add('sl-pm-enhanced-row', 'sl-pm-custom-card', 'sl-pm-pet-card');
      }
      const petState = getPetState();
      more.style.setProperty('--sl-pm-pet-eye', petState.eyeHex);
      petEl.innerHTML = petCardMarkup(petState);
      bindPetCardClick(petEl, more);
      grid.append(petEl);

      // Plus Studio card on the RIGHT
      if (!studioEl) {
        studioEl = el('button', 'sl-pm-enhanced-row sl-pm-custom-card sl-pm-tint-violet');
        studioEl.type = 'button';
        studioEl.addEventListener('click', () => {
          if (typeof window.StudyLabPlus?.openStudio === 'function') void window.StudyLabPlus.openStudio('cover');
        });
      } else {
        studioEl.classList.add('sl-pm-enhanced-row', 'sl-pm-custom-card', 'sl-pm-tint-violet');
      }
      studioEl.innerHTML = `
        <div class="sl-pm-custom-top">
          <span class="sl-pm-sq-icon">${ICONS.spark}</span>
          ${ICONS.chev}
        </div>
        <div>
          <div class="sl-pm-card-title">Plus Studio</div>
          <div class="sl-pm-card-sub">Covers, cards &amp; auras</div>
        </div>`;
      grid.append(studioEl);

      if (rowsWrap) rowsWrap.remove();
      section.append(grid);
      section.dataset.slPmEnhanced = '1';
    } else {
      // Ensure Pet card didn't get overwritten or duplicated when studylabPetLauncher mounts late
      const petCards = grid.querySelectorAll('.sl-pm-pet-card');
      if (!petCards.length) {
        const petEl = document.getElementById('studylabPetLauncher') || el('button', 'sl-pm-enhanced-row sl-pm-custom-card sl-pm-pet-card');
        petEl.type = 'button';
        petEl.classList.add('sl-pm-enhanced-row', 'sl-pm-custom-card', 'sl-pm-pet-card');
        const petState = getPetState();
        more.style.setProperty('--sl-pm-pet-eye', petState.eyeHex);
        petEl.innerHTML = petCardMarkup(petState);
        bindPetCardClick(petEl, more);
        grid.prepend(petEl);
      }
      // Remove any raw unenhanced #studylabPetLauncher that studylab-phone.js prepended inside section
      const strayPet = section.querySelector(':scope > #studylabPetLauncher');
      if (strayPet && !grid.contains(strayPet)) {
        const existingFallback = grid.querySelector('[data-sl-pm-pet-fallback="1"]');
        strayPet.classList.add('sl-pm-enhanced-row', 'sl-pm-custom-card', 'sl-pm-pet-card');
        const petState = getPetState();
        more.style.setProperty('--sl-pm-pet-eye', petState.eyeHex);
        strayPet.innerHTML = petCardMarkup(petState);
        bindPetCardClick(strayPet, more);
        if (existingFallback) existingFallback.replaceWith(strayPet);
        else grid.prepend(strayPet);
      }
    }
  }

  function syncPetCard(more) {
    const petCard = more.querySelector('.sl-pm-pet-card');
    if (!petCard) return;
    const pet = getPetState();
    more.style.setProperty('--sl-pm-pet-eye', pet.eyeHex);
    const bot = petCard.querySelector('.sl-pm-mini-bot');
    const pill = petCard.querySelector('.sl-pm-status-pill');
    const sub = petCard.querySelector('.sl-pm-card-sub');
    if (bot) bot.classList.toggle('off', !pet.enabled);
    if (pill) {
      pill.classList.toggle('off', !pet.enabled);
      pill.textContent = pet.enabled ? 'On' : 'Off';
    }
    if (sub) sub.textContent = pet.enabled ? `${pet.eyeLabel} · ${pet.size}%` : 'Disabled';
  }

  function enhanceStudyBento(section) {
    if (!section || section.dataset.slPmEnhanced === '1') return;
    const { rowsWrap, items } = getSectionItems(section);
    if (!items.length) return;
    section.dataset.slPmEnhanced = '1';

    const map = [
      { match: 'live study room', tint: 'sl-pm-tint-blue',  icon: ICONS.clock, title: 'Live Study Room', sub: 'Study live' },
      { match: 'my reports',      tint: 'sl-pm-tint-cyan',  icon: ICONS.chart, title: 'My Reports',      sub: 'Study analytics' },
      { match: 'my tasks',        tint: 'sl-pm-tint-green', icon: ICONS.tasks, title: 'My Tasks',        sub: 'Daily checklist' },
      { match: 'studylab chat',   tint: 'sl-pm-tint-sky',   icon: ICONS.chat,  title: 'StudyLab Chat',   sub: 'Peer messages' }
    ];

    const grid = el('div', 'sl-pm-bento-grid');
    for (const item of items) {
      const text = normLabel(item);
      const spec = map.find((m) => text.includes(m.match));
      item.classList.add('sl-pm-enhanced-row', 'sl-pm-bento-tile');
      if (spec) {
        item.classList.add(spec.tint);
        item.innerHTML = `
          <span class="sl-pm-sq-icon">${spec.icon}</span>
          <span class="sl-pm-bento-text">
            <div class="sl-pm-bento-name">${spec.title}</div>
            <div class="sl-pm-bento-sub">${spec.sub}</div>
          </span>`;
      }
      grid.append(item);
    }
    if (rowsWrap) rowsWrap.remove();
    section.append(grid);
  }

  function enhanceMembership(section) {
    if (!section || section.dataset.slPmEnhanced === '1') return;
    const { rowsWrap, items } = getSectionItems(section);
    if (!items.length) return;
    section.dataset.slPmEnhanced = '1';

    let spotlight = null;
    const group = el('div', 'sl-pm-menu-group');

    for (const item of items) {
      const text = normLabel(item);
      if (text.includes('plus studio') || item.hasAttribute('data-sidebar-plus')) {
        item.classList.add('sl-pm-hidden-dup');
        continue;
      }

      if (text.includes('buy plus')) {
        item.classList.add('sl-pm-enhanced-row', 'sl-pm-plus-spotlight');
        item.innerHTML = `
          <span class="sl-pm-plus-spot-icon">${ICONS.diamond}</span>
          <span class="sl-pm-plus-spot-body">
            <div class="sl-pm-plus-spot-title">Buy Plus Membership</div>
            <div class="sl-pm-plus-spot-sub">Rs. 199/mo · Themes, reports &amp; perks</div>
          </span>
          <span class="sl-pm-plus-spot-cta">Plans</span>`;
        spotlight = item;
        continue;
      }

      item.classList.add('sl-pm-enhanced-row', 'sl-pm-menu-row');
      if (text.includes('pricing')) {
        item.classList.add('sl-pm-tint-violet');
        item.innerHTML = `
          <span class="sl-pm-sq-icon">${ICONS.dollar}</span>
          <span class="sl-pm-menu-body">
            <div class="sl-pm-menu-title">Pricing</div>
            <div class="sl-pm-menu-sub">Compare Free &amp; StudyLab Plus</div>
          </span>
          ${ICONS.chev}`;
      } else if (text.includes('publish ads') || text.includes('advertise')) {
        item.classList.add('sl-pm-tint-amber');
        item.innerHTML = `
          <span class="sl-pm-sq-icon">${ICONS.megaphone}</span>
          <span class="sl-pm-menu-body">
            <div class="sl-pm-menu-title">Publish ads</div>
            <div class="sl-pm-menu-sub">Promote classes &amp; resources</div>
          </span>
          ${ICONS.chev}`;
      }
      group.append(item);
    }

    if (rowsWrap) rowsWrap.remove();
    if (spotlight) {
      section.append(spotlight);
      group.classList.add('attached');
    }
    if (group.children.length) section.append(group);
  }

  function enhanceSettings(section) {
    if (!section || section.dataset.slPmEnhanced === '1') return;
    const { rowsWrap, items } = getSectionItems(section);
    if (!items.length) return;
    section.dataset.slPmEnhanced = '1';

    const group = el('div', 'sl-pm-menu-group');
    for (const item of items) {
      const text = normLabel(item);
      item.classList.add('sl-pm-enhanced-row', 'sl-pm-menu-row');
      if (text.includes('workspace settings')) {
        item.classList.add('sl-pm-tint-blue');
        item.dataset.slPmWorkspaceSettings = '1';
        item.innerHTML = `
          <span class="sl-pm-sq-icon">${ICONS.sliders}</span>
          <span class="sl-pm-menu-body">
            <div class="sl-pm-menu-title">Workspace settings</div>
            <div class="sl-pm-menu-sub">Alerts, theme &amp; preferences</div>
          </span>
          ${ICONS.chev}`;
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openWorkspaceSettingsSheet();
        }, true);
      } else if (text.includes('feedback')) {
        item.classList.add('sl-pm-tint-rose');
        item.innerHTML = `
          <span class="sl-pm-sq-icon">${ICONS.bulb}</span>
          <span class="sl-pm-menu-body">
            <div class="sl-pm-menu-title">Feedback</div>
            <div class="sl-pm-menu-sub">Report bugs or suggest features</div>
          </span>
          ${ICONS.chev}`;
      } else if (text.includes('exit phone preview')) {
        item.classList.add('sl-pm-tint-amber');
        item.innerHTML = `
          <span class="sl-pm-sq-icon">${ICONS.exit}</span>
          <span class="sl-pm-menu-body">
            <div class="sl-pm-menu-title">Exit phone preview</div>
            <div class="sl-pm-menu-sub">Return to desktop layout</div>
          </span>
          ${ICONS.chev}`;
      }
      group.append(item);
    }
    if (rowsWrap) rowsWrap.remove();
    section.append(group);
  }

  function enhanceMorePane() {
    const more = document.getElementById('phone-more');
    if (!more) return false;

    buildProfileBanner(more);

    const sections = [...more.querySelectorAll(':scope > section.sl-phone-menu-group, :scope > .sl-phone-section')];
    for (const sec of sections) {
      const heading = normLabel(sec.querySelector('h2, .sl-phone-section-heading'));
      if (heading.includes('customization')) enhanceCustomization(sec, more);
      else if (heading.includes('study')) enhanceStudyBento(sec);
      else if (heading.includes('membership')) enhanceMembership(sec);
      else if (heading.includes('settings')) enhanceSettings(sec);
    }

    syncPetCard(more);
    return sections.length > 0 && sections.every((s) => s.dataset.slPmEnhanced === '1');
  }

  function init() {
    enhanceMorePane();
    let tries = 0;
    const poll = setInterval(() => {
      tries += 1;
      const done = enhanceMorePane();
      if (done && tries >= 10) clearInterval(poll);
      if (tries >= 50) clearInterval(poll);
    }, 120);

    // Keep profile banner synced on auth/Plus/avatar updates
    for (const evt of ['studylab:plus-changed', 'studylab:plus-refresh-from-room', 'studylab:avatar-changed', 'studylab-account-changed']) {
      document.addEventListener(evt, () => {
        const more = document.getElementById('phone-more');
        if (more) {
          lastProfileUserId = '';
          void syncProfileBanner(more);
        }
      });
    }

    window.addEventListener('hashchange', () => {
      if (location.hash === '#phone-more') {
        const more = document.getElementById('phone-more');
        if (more) {
          enhanceMorePane();
          syncPetCard(more);
          void syncProfileBanner(more);
        }
      }
    });

    window.addEventListener('storage', () => {
      const more = document.getElementById('phone-more');
      if (more) {
        syncPetCard(more);
        void syncProfileBanner(more);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSettingsSheet();
    });

    // Observe #phone-more in case studylab-phone.js appends #studylabPetLauncher after enhancement
    const obsTarget = document.getElementById('phone-more');
    if (obsTarget) {
      new MutationObserver(() => {
        const strayPet = obsTarget.querySelector('section > #studylabPetLauncher');
        if (strayPet) enhanceMorePane();
      }).observe(obsTarget, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
