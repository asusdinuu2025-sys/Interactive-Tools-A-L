
(function mountPhone() {
  'use strict';
  const root = document.documentElement;
  if (!root.dataset.slPhone) {
    window.addEventListener('studylab:layout-change', function enterPhone() {
      if (!root.dataset.slPhone) return;
      window.removeEventListener('studylab:layout-change', enterPhone);
      mountPhone();
    });
    return;
  }

  const home = document.getElementById('studyLabHomeLayout');
  const room = document.querySelector('.room-page');
  const admin = document.body.classList.contains('sl-admin-page');
  const simulator = location.pathname.endsWith('/simulation-viewer.html');
  const byId = id => document.getElementById(id);
  const find = (selector, scope = document) => scope.querySelector(selector);
  const make = (tag, attrs = {}, label) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    if (label) node.textContent = label;
    return node;
  };
  const link = (label, href, className = 'sl-phone-row') => make('a', {href, class: className}, label);
  const action = (label, callback, className = 'sl-phone-row') => {
    const node = make('button', {type: 'button', class: className}, label);
    node.addEventListener('click', callback);
    return node;
  };
  function rowsSection(title, parent) {
    const section = make('section', {class: 'sl-phone-menu-group'});
    const items = make('div', {class: 'sl-phone-rows'});
    section.append(make('h2', {}, title), items);
    parent.append(section);
    return items;
  }
  const icon = name => {
    const markup = {
      home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
      learn: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
      study: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      social: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
      account: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20a7 7 0 0 1 14 0"/>',
      more: '<path d="M4 6h16M4 12h16M4 18h16"/>',
      bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
      back: '<path d="m14 6-6 6 6 6"/>',
      papers: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
      ai: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
      membership: '<path d="M3 9l4-5h10l4 5-9 11L3 9Zm0 0h18M9 9l3 11 3-11"/>',
      tasks: '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
      maths: '<path d="M18 4H6l7 8-7 8h12"/>',
      physics: '<path d="M12 12h.01M12 3c5 0 5 18 0 18S7 3 12 3ZM4.2 7.5C6.7 3.2 22.3 12.2 19.8 16.5S1.7 11.8 4.2 7.5Zm0 9C1.7 12.2 17.3 3.2 19.8 7.5s-13.1 13.3-15.6 9Z"/>',
      chemistry: '<path d="M9 3h6m-5 0v7L4 20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1l-6-10V3M7 15h10"/>',
      biology: '<path d="M20 4C5 4 2 12 7 17s13 2 13-13ZM4 20 15 9"/>',
      ranks: '<path d="M6 9H4a2 2 0 0 1 0-4h2M18 9h2a2 2 0 0 0 0-4h-2M18 2H6v7a6 6 0 0 0 12 0zM12 15v7M8 22h8"/>',
      reports: '<path d="M3 3v18h18M7 16v-4m5 4V8m5 8V4"/>',
      metricLevel: '<path d="M12 2l3 6 6.5.9-4.7 4.6 1.1 6.5L12 17l-5.9 3 1.1-6.5-4.7-4.6L9 8z"/>',
      metricXP: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
      metricFollowers: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',
      metricFollowing: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
      metricDaily: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
      metricBatchDaily: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 3 3 6 3s6-1 6-3v-5"/>',
      metricBatchWeekly: '<path d="M5 4h14v17H5zm3-2v4m8-4v4M5 9h14m-10 4h6m-6 4h4"/>',
      settings: '<path d="M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4"/>',
      exit: '<path d="M11 4H5v16h6m3-12 4 4-4 4m4-4H9"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
      moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
      download: '<path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 17v3h14v-3"/>'
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [key, value] of Object.entries({viewBox: '0 0 24 24', 'aria-hidden': 'true',
      fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'})) svg.setAttribute(key, value);
    svg.innerHTML = markup[name] || '';
    return svg;
  };
  const iconLink = (name, label, href, className) => {
    const node = link(label, href, className);
    node.prepend(icon(name));
    return node;
  };
  const route = () => location.hash.slice(1);
  const roomHref = 'study-room.html?completeProfile=1&returnTo=%2Fstudy-room.html';
  const roomSections = new Set(['timerSection','phone-attendance','slLocalStudyAnalytics','slStudyWorkspace','leaderboardSection','slStreakPanel','slPreparationPanel']);
  let embeddedRoom = false;
  let frameTimerState = null;
  try { embeddedRoom = Boolean(room && window.parent !== window && window.parent.location.origin === location.origin && new URLSearchParams(location.search).get('phoneEmbed') === '1'); } catch (_) {}
  if (embeddedRoom) root.dataset.slPhoneEmbedded = 'true';
  const inShellRoom = hash => '#phone-room:' + (roomSections.has(hash) ? hash : 'timerSection');
  const roomLink = hash => roomHref + (hash ? '#' + hash : '');
  const main = home ? find('main.container', home) : find('main');
  const nav = make('nav', {class: 'sl-phone-nav', 'aria-label': 'StudyLab tabs'});
  const tabs = [
    ['home', 'Home', home ? '#home-overview' : 'index.html'],
    ['study', 'Study', room ? '#timerSection' : roomLink('timerSection')],
    ['social', 'Social', home ? '#study-social' : 'index.html#study-social'],
    ['learn', 'Learn', home ? '#learn' : 'index.html#learn'],
    ['more', 'More', home ? '#phone-more' : 'index.html#phone-more']
  ];
  const tabLinks = new Map(tabs.map(([name, label, href]) => {
    const node = iconLink(name, label, href, 'sl-phone-tab');
    node.dataset.slPhoneTab = name;
    nav.append(node);
    return [name, node];
  }));
  const setTab = selected => tabLinks.forEach((node, name) => {
    if (name === selected) node.setAttribute('aria-current', 'page');
    else node.removeAttribute('aria-current');
  });

  let paneAnimation;
  function animate(node, direction = 0) {
    paneAnimation?.cancel();
    paneAnimation = null;
    if (!node?.animate || root.dataset.slLite === 'on' || root.dataset.slPerformance === 'lite' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    paneAnimation = node.animate([{opacity: .88}, {opacity: 1}], {
      duration: 180, easing: 'ease-out'
    });
  }

  function bindPhonePageSwipe(currentRoute, navigate) {
    const blocked = 'input,textarea,select,button,a,[contenteditable],iframe,dialog,[role="dialog"],[data-no-swipe],.sl-phone-nav,.sl-phone-segments,#slDiscoveryCarousel,.sl-discovery-card,#studylabPetLauncher,#studylabPetPanel,.study-chat-panel,.sl-feed-stage,.sl-feed-stream,.room-panel';
    let gesture;
    document.addEventListener('touchstart', event => {
      gesture = null;
      const current = currentRoute();
      const target = event.target;
      if (!root.dataset.slPhone || !current || event.touches.length !== 1 ||
          !target?.closest || target.closest(blocked) ||
          document.querySelector('dialog[open],#studylab-auth-gateway:not([hidden]),.sl-pv-dialog:not([hidden]),.sl-plus-dialog:not([hidden])')) return;
      const touch = event.touches[0];
      if (touch.clientX < 24 || touch.clientX > innerWidth - 24) return;
      for (let node = target; node && node !== document.body; node = node.parentElement) {
        if (/^(auto|scroll)$/.test(getComputedStyle(node).overflowX) && node.scrollWidth > node.clientWidth + 2) return;
      }
      gesture = {x: touch.clientX, y: touch.clientY, id: touch.identifier, current, time: performance.now(), direction: 0};
    }, {passive: true});
    document.addEventListener('touchmove', event => {
      if (!gesture) return;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.identifier !== gesture.id) { gesture = null; return; }
      const dx = touch.clientX - gesture.x;
      const horizontalDistance = Math.abs(dx);
      const dy = Math.abs(touch.clientY - gesture.y);
      if (dy >= 22 && (!gesture.direction || dy * 2 > horizontalDistance)) { gesture = null; return; }
      if (!gesture.direction && horizontalDistance >= 18 && horizontalDistance >= dy * 2) {
        gesture.direction = Math.sign(dx);
      }
    }, {passive: true});
    document.addEventListener('touchcancel', () => { gesture = null; }, {passive: true});
    document.addEventListener('touchend', event => {
      const start = gesture;
      gesture = null;
      if (!start?.direction || currentRoute() !== start.current || performance.now() - start.time > 650 ||
          event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      if (touch.identifier !== start.id) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.sign(dx) === start.direction && Math.abs(dx) >= 72 && Math.abs(dx) >= Math.abs(dy) * 2) {
        navigate(-start.direction, start.current);
      }
    }, {passive: true});
  }

  function simulationNotice(host) {
    const key = 'studylab-phone-simulation-notice-v1';
    try { if (sessionStorage.getItem(key)) return; } catch (_) {}
    const notice = make('aside', {class: 'sl-phone-notice', 'aria-label': 'Interactive tool display'});
    notice.append(
      make('p', {}, 'For the best experience with interactive simulations and advanced study tools, use a PC, laptop or tablet.'),
      action('Dismiss', () => {
        notice.remove();
        try { sessionStorage.setItem(key, '1'); } catch (_) {}
      }, 'sl-phone-dismiss')
    );
    host.prepend(notice);
    return notice;
  }

  let resourceNotice;
  if (home) mountHome();
  else if (room) mountRoom();
  else {
    root.dataset.slPhonePage = admin ? 'admin' : simulator ? 'simulator' : 'learn';
    if (simulator && main) resourceNotice = simulationNotice(main);
    else if (!admin) {
      const header = find('.sl-subject-topbar');
      header?.classList.add('sl-phone-header');
      setTab('learn');
      const page = location.pathname.split('/').pop();
      if (['maths.html', 'physics.html', 'chemistry.html', 'biology.html', 'study-tools.html'].includes(page)) {
        if (main) resourceNotice = simulationNotice(main);
      }
    }
  }

  if (!admin && !simulator && !embeddedRoom) document.body.append(nav);
  if (!home && !room) {
    window.addEventListener('studylab:layout-change', () => {
      const active = Boolean(root.dataset.slPhone);
      nav.hidden = !active;
      if (resourceNotice) resourceNotice.hidden = !active;
    });
  }
  // Release only after the synchronous shell is in place. Home has one final
  // DOM-ready pass that moves shared controls into their phone positions.
  if (home && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => root.removeAttribute('data-sl-phone-mounting'), {once: true});
  } else {
    root.removeAttribute('data-sl-phone-mounting');
  }
  // Read-only display of the existing server session, never a second timer engine.
  if (!room && !admin && !simulator) mountOutsideRoomTimer();

  function mountOutsideRoomTimer() {
    const mini = link('', roomLink('timerSection'), 'sl-phone-mini sl-phone-away-mini');
    mini.hidden = true;
    mini.setAttribute('aria-label', 'Return to your Study Room timer');
    document.body.append(mini);
    let account, client, currentId, row, sampledAt = 0, generation = 0, busy = false;
    let refreshInterval, paintInterval;
    const fields = 'session_active,is_studying,session_presence_state,session_elapsed_seconds,session_target_seconds,last_heartbeat_at';
    const format = value => [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60]
      .map(num => String(num).padStart(2, '0')).join(':');
    function paint() {
      if (!root.dataset.slPhone) {
        mini.hidden = true;
        root.removeAttribute('data-sl-phone-away-mini');
        return;
      }
      // The away-session shortcut belongs on ordinary Home/resource views.
      // Social is a full-page feed and Study is already showing the live room,
      // so a full-width status strip there is redundant and visually intrusive.
      const phoneView = root.dataset.slPhoneView;
      if (phoneView === 'social' || phoneView === 'room') {
        mini.hidden = true;
        root.removeAttribute('data-sl-phone-away-mini');
        return;
      }
      const user = account?.getUser?.();
      const frameState = user?.id && !user.is_anonymous && frameTimerState?.userId === user.id && Date.now() - frameTimerState.at < 5000 ? frameTimerState.state : null;
      if (frameState?.ready && navigator.onLine !== false) {
        const active = Boolean(frameState.sessionActive);
        mini.hidden = !active;
        root.toggleAttribute('data-sl-phone-away-mini', active);
        const start = find('[data-sl-phone-start]');
        if (start) start.textContent = active ? 'Return to study session' : start.dataset.idleLabel || 'Start studying now';
        if (active) mini.textContent = frameState.status + ' · ' + format(Math.max(0, Math.floor(Number(frameState.elapsedSeconds) || 0)));
        return;
      }
      const valid = user?.id && !user.is_anonymous && user.id === currentId &&
        row?.session_active && Date.now() - sampledAt <= 75000 && navigator.onLine !== false;
      mini.hidden = !valid;
      root.toggleAttribute('data-sl-phone-away-mini', Boolean(valid));
      const start = find('[data-sl-phone-start]');
      if (start) start.textContent = valid ? 'Return to study session' : start.dataset.idleLabel || 'Start studying now';
      if (!valid) return;
      const base = Math.max(0, Math.floor(Number(row.session_elapsed_seconds) || 0));
      const target = Number(row.session_target_seconds) || 43200;
      const heartbeat = Date.parse(row.last_heartbeat_at || '');
      const away = row.session_presence_state === 'away';
      let elapsed = base;
      if ((away || row.is_studying) && Number.isFinite(heartbeat)) {
        const pending = Math.max(0, Math.floor((Date.now() - heartbeat) / 1000));
        elapsed += away ? Math.min(pending, Math.max(0, target - base)) : pending;
      }
      const status = away ? (elapsed >= target ? 'Target reached' : 'Away · estimated')
        : row.is_studying ? 'Studying · estimated' : 'Paused';
      mini.textContent = status + ' · ' + format(elapsed);
    }
    function clearState() {
      generation++;
      row = null;
      sampledAt = 0;
      currentId = null;
      paint();
    }
    async function refresh() {
      const user = account?.getUser?.();
      if (!user?.id || user.is_anonymous || navigator.onLine === false) { clearState(); return; }
      if (user.id !== currentId) { clearState(); currentId = user.id; }
      if (busy || document.hidden) return;
      const id = user.id, requestGeneration = generation;
      busy = true;
      try {
        const result = await client.from('study_room_live').select(fields).eq('user_id', id).maybeSingle();
        if (requestGeneration !== generation || account.getUser()?.id !== id) return;
        if (result.error) throw result.error;
        row = result.data || null;
        sampledAt = Date.now();
      } catch (_) {
        if (requestGeneration === generation) { row = null; sampledAt = 0; }
      } finally {
        busy = false;
        paint();
        if (requestGeneration !== generation && !document.hidden && navigator.onLine !== false &&
            account?.getUser?.()?.id && !account.getUser().is_anonymous) setTimeout(refresh, 0);
      }
    }
    function pausePolling() {
      clearInterval(refreshInterval);
      clearInterval(paintInterval);
      refreshInterval = paintInterval = null;
    }
    function wake() {
      if (document.hidden || !root.dataset.slPhone) { pausePolling(); paint(); return; }
      if (!refreshInterval) refreshInterval = setInterval(refresh, 60000);
      if (!paintInterval) paintInterval = setInterval(paint, 1000);
      refresh();
    }
    async function initialize() {
      account = window.StudyLabAccount;
      let fallbackUser = null, resourceOnly = false;
      if (account?.ready && account.client?.from) {
        try { await account.ready; } catch (_) { return; }
        client = account.client;
      } else if (!home && window.StudyLabPhoneGetClient) {
        // Only resource pages without an account UI use the existing SDK
        // session directly. Do not create or migrate student profiles here.
        client = await window.StudyLabPhoneGetClient();
        if (!client?.auth?.getSession) return;
        resourceOnly = true;
        account = {getUser: () => fallbackUser};
        try {
          const result = await client.auth.getSession();
          if (result.error) return;
          fallbackUser = result.data?.session?.user || null;
        } catch (_) { return; }
      } else return;
      client.auth?.onAuthStateChange?.((event, session) => {
        if (resourceOnly) fallbackUser = session?.user || null;
        if (event === 'SIGNED_OUT' || (currentId && session?.user?.id !== currentId)) clearState();
        setTimeout(wake, 0);
      });
      document.addEventListener('visibilitychange', wake);
      // showHomeRoute updates data-sl-phone-view on hashchange before this
      // listener runs, allowing the away chip to disappear immediately.
      addEventListener('hashchange', paint);
      addEventListener('pageshow', wake);
      addEventListener('studylab:layout-change', wake);
      addEventListener('online', wake);
      addEventListener('offline', clearState);
      addEventListener('pagehide', pausePolling);
      wake();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
    else initialize();
  }

  const viewport = window.visualViewport;
  if (viewport) {
    let chatScrollFrame = 0;
    function updateViewport() {
      const editing = document.activeElement?.matches('input:not([type=button]), textarea, [contenteditable=true]');
      const inset = Math.max(0, innerHeight - viewport.height);
      const keyboard = Boolean(editing && inset > 90 && Math.abs(viewport.scale - 1) < .02);
      const top = keyboard ? Math.max(0, viewport.offsetTop) : 0;
      const bottom = keyboard ? Math.max(0, inset - top) : 0;
      const topValue = Math.round(top) + 'px';
      const bottomValue = Math.round(bottom) + 'px';
      if (root.style.getPropertyValue('--sl-phone-viewport-top') === topValue &&
          root.style.getPropertyValue('--sl-phone-keyboard') === bottomValue &&
          root.hasAttribute('data-sl-phone-keyboard') === keyboard) return;

      const chatList = document.querySelector('[data-chat-panel]:not([hidden]) [data-chat-list]');
      const nearLatest = chatList && chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight < 120;
      root.style.setProperty('--sl-phone-viewport-top', topValue);
      root.style.setProperty('--sl-phone-keyboard', bottomValue);
      root.toggleAttribute('data-sl-phone-keyboard', keyboard);
      if (nearLatest && !chatScrollFrame) {
        chatScrollFrame = requestAnimationFrame(() => {
          chatScrollFrame = 0;
          if (chatList.closest('[data-chat-panel]')?.hidden === false) chatList.scrollTop = chatList.scrollHeight;
        });
      }
    }
    viewport.addEventListener('resize', updateViewport, {passive: true});
    viewport.addEventListener('scroll', updateViewport, {passive: true});
    document.addEventListener('focusin', updateViewport);
    document.addEventListener('focusout', () => requestAnimationFrame(updateViewport));
    updateViewport();
  }

  function homeProfileCard(greeting) {
    async function openProfile(listType) {
      const opened = await window.StudyLabProfileView?.open(listType ? {listType} : {});
      if (!opened) window.StudyLabAuthGateway?.open();
    }
    const element = make('section', {class: 'sl-phone-study-card'});
    const cover = make('div', {class: 'sl-phone-home-cover', 'aria-hidden': 'true'});
    const banner = make('div', {class: 'sl-phone-home-banner'});
    const identity = make('div', {class: 'sl-phone-home-identity'});
    const avatar = make('span', {class: 'sl-pv-avatar sl-phone-home-avatar', 'aria-hidden': 'true'});
    avatar.innerHTML=window.StudyLabAvatarIcon.markup();
    const avatarAction = action('', () => {
      if (!window.StudyLabProfileView?.toggleHomePhotoMenu?.(avatarAction)) void openProfile();
    }, 'sl-phone-home-avatar-trigger');
    avatarAction.setAttribute('aria-label', 'Profile picture options');
    avatarAction.setAttribute('aria-expanded', 'false');
    avatarAction.append(avatar);
    identity.append(avatarAction, greeting);
    banner.append(cover, identity);
    const progress = make('div', {class: 'sl-phone-home-progress'});
    const progressHead = make('div', {class: 'sl-phone-section-head'});
    const progressLink = action('Level details ›', () => void openProfile(), 'sl-phone-section-link');
    progressHead.append(make('h2', {}, 'Profile progress'), progressLink);
    const metrics = make('dl', {class: 'sl-phone-home-metrics'});
    progress.append(progressHead, metrics);
    const values = new Map();
    const accountMetricActions = [];
    const metricIcons = {level:'metricLevel', points:'metricXP', rank:'ranks', time:'study', followers:'metricFollowers', following:'metricFollowing', daily:'metricDaily', batchDaily:'metricBatchDaily', tasks:'tasks'};
    const guestMetrics = new Set(['points', 'followers', 'following']);
    for (const [key, label] of [['level', 'Level'], ['points', 'Total XP'], ['time', 'Total Hours'],
      ['daily', 'Daily Rank'], ['rank', 'Weekly Rank'], ['batchDaily', 'Batch Daily Rank'],
      ['followers', 'Followers'], ['following', 'Following'], ['tasks', 'Tasks Completed']]) {
      const metric = make('div', {'data-phone-metric':key});
      const term = make('dt', {}, label);
      const graphic = icon(metricIcons[key]);
      graphic.classList.add('sl-phone-metric-icon');
      term.prepend(graphic);
      const value = make('dd', key === 'rank' ? {'data-sl-phone-weekly-rank': ''} : key === 'daily' ? {'data-sl-phone-daily-rank': ''} : {});
      const batchMetric = key === 'batchDaily';
      const open = key === 'rank' || key === 'daily'
        ? () => { location.hash = inShellRoom('leaderboardSection'); }
        : key === 'time' || key === 'tasks'
          ? () => { location.hash = inShellRoom(key === 'tasks' ? 'slStudyWorkspace' : 'slLocalStudyAnalytics'); }
          : () => openProfile(key === 'followers' || key === 'following' ? key : undefined);
      const button = action('', open, 'sl-phone-home-hit');
      button.setAttribute('aria-label', key === 'rank' ? 'View Study Room ranks' :
        key === 'time' ? 'View study reports' : 'View your ' + label.toLowerCase());
      if (batchMetric) {
        button.hidden = true;
        metric.title = 'Batch ranking details are planned; this tile shows your batch position when available.';
      } else if (key !== 'rank' && key !== 'daily') {
        button.hidden = true;
        accountMetricActions.push(button);
      }
      // Keep the guest sign-in inside the value first in focus and DOM order.
      metric.append(term, value, button);
      metrics.append(metric);
      values.set(key, value);
    }
    element.append(make('h1', {class: 'sr-only'}, 'Home'), banner);

    let id = null;
    const defaultMetrics = { level: '1', time: '0h', daily: '-', rank: '-', batchDaily: '-', tasks: '0' };
    const setMetric = (key, value) => {
      const node = values.get(key);
      const fallback = defaultMetrics[key] ?? (id ? '—' : '');
      const next = value ?? fallback;
      if(['points','level','followers','following','tasks'].includes(key)&&window.StudyLabFluidUI)window.StudyLabFluidUI.setMetric(node,next);
      else node.textContent=next;
      node.parentElement.hidden = value == null && !id && !(key in defaultMetrics);
    };
    function resetMetric(key, guest) {
      setMetric(key, null);
      if (!guest || !guestMetrics.has(key)) return;
      const node = values.get(key);
      const button = action('Sign in / sign up', () => window.StudyLabAuthGateway?.open(), 'sl-phone-home-sign-in');
      button.setAttribute('aria-label', 'Sign in / sign up to see ' + node.previousElementSibling.textContent);
      node.append(button);
      node.parentElement.hidden = false;
    }
    for (const key of values.keys()) resetMetric(key, true);
    function setBatchLabel(year) {
      const tile = values.get('batchDaily').parentElement;
      tile.querySelector('dt').lastChild.textContent = 'Batch Daily Rank';
      tile.title = /^\d{4}$/.test(String(year ?? '')) ? String(year) + ' A/L · daily batch rank' : 'Your A/L exam batch daily rank';
    }
    const ownId = () => {
      const user = window.StudyLabAccount?.getUser?.();
      return user && !user.is_anonymous ? user.id : null;
    };
    const batchPanel = make('div', {class:'sl-phone-batch-rank-panel'});
    const batchHeading = make('h2', {}, 'Batch Rank');
    const batchGrid = make('div', {class:'sl-home-room-ranks', 'aria-live':'polite'});
    const batchCells = new Map();
    for (const [period,label] of [['daily','TODAY'],['weekly','THIS WEEK']]) {
      const cell = make('article', {class:'sl-home-rank-card'});
      const kicker = make('span', {class:'sl-home-rank-kicker'});
      const dot = make('i', {});
      const labelNode = document.createTextNode(label);
      kicker.append(dot,labelNode);
      const name = make('strong', {}, '—');
      const time = make('small', {}, 'Sign in to view batch leaders');
      cell.append(kicker,name,time); batchGrid.append(cell);
      batchCells.set(period,{cell,label,labelNode,name,time});
    }
    batchPanel.append(batchHeading,batchGrid);
    function paintBatchLeaders(data,message) {
      const year = String(data?.exam_year ?? '');
      batchHeading.textContent = /^\d{4}$/.test(year) ? 'Batch Rank · '+year+' A/L' : 'Batch Rank';
      for (const [period,cell] of batchCells) {
        const leader = data?.[period+'_leader'];
        const valid = typeof leader?.display_name==='string' && leader.display_name.trim() && Number(leader.seconds)>0;
        cell.labelNode.textContent = cell.label + (valid?' · #1':'');
        cell.name.textContent = valid ? leader.display_name : '—';
        window.StudyLabProfileView?.bindTarget?.(cell.cell,valid?leader.user_id:null,leader?.display_name);
        const seconds = valid ? Math.floor(Number(leader.seconds)) : 0;
        const h=Math.floor(seconds/3600), m=Math.floor(seconds/60)%60;
        const duration=seconds<60?'<1m':h?h+'h'+(m?' '+m+'m':''):m+'m';
        cell.time.textContent = valid ? duration+(period==='daily'?' focused today':' focused this week') :
          message || (year?'No study time recorded yet':'Complete your profile to view batch leaders');
      }
    }
    let accountRevision = 0;
    let appearanceRevision = 0;
    let followRevision = 0;
    let extrasPending = false, extrasAt = 0, batchUnavailable = false;
    async function refreshExtras() {
      const expected = id, revision = accountRevision;
      if (!isCurrent(expected, revision) || extrasPending || Date.now() - extrasAt < 60000) return;
      extrasPending = true; extrasAt = Date.now();
      try {
        const client = window.StudyLabAccount?.client;
        const tasks = Promise.resolve().then(() => window.StudyLabXP?.rpc?.('studylab_xp_tasks')).then(list => {
          if (isCurrent(expected, revision) && Array.isArray(list)) {
            setMetric('tasks', list.filter(task => task?.done === true).length.toLocaleString('en-US'));
          }
        }).catch(() => {});
        const batch = batchUnavailable ? Promise.resolve() : Promise.resolve().then(async () => {
          const {data,error} = await client.rpc('studylab_own_batch_study_ranks');
          if (!isCurrent(expected, revision)) return;
          if (error) {
            if (error.code === 'PGRST202' || error.code === '42883') batchUnavailable = true;
            return;
          }
          if (data && typeof data === 'object') {
            const rank = Number(data.daily_rank);
            setMetric('batchDaily', Number.isSafeInteger(rank) && rank > 0 ? '#' + rank : '—');
            setBatchLabel(data.exam_year);
          }
        }).catch(() => {});
        const leaders = Promise.resolve().then(async () => {
          const {data,error} = await client.rpc('studylab_own_batch_leaders');
          if (isCurrent(expected, revision)) paintBatchLeaders(data,error?'Batch leaders unavailable':undefined);
        }).catch(() => { if (isCurrent(expected, revision)) paintBatchLeaders(null,'Batch leaders unavailable'); });
        await Promise.all([tasks,batch,leaders]);
      } finally { if (accountRevision === revision) extrasPending = false; }
    }
    const isCurrent = (expectedId, revision) => expectedId && id === expectedId &&
      accountRevision === revision && ownId() === expectedId && element.isConnected;

    const coverContrastCache=new Map();
    const linear=v=>{v=v/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);};
    const luminance=rgb=>.2126*linear(rgb[0])+.7152*linear(rgb[1])+.0722*linear(rgb[2]);
    const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
    const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    function coverPalette(pixels){
      const sorted=pixels.map(luminance).sort((a,b)=>a-b);
      const avg=pixels.reduce((sum,p)=>sum.map((v,i)=>v+p[i]/pixels.length),[0,0,0]);
      const light=sorted[Math.floor(sorted.length*.5)]>=.32;
      const ink=light?[16,24,36]:[247,249,255];
      const tint=mix(avg,light?[240,247,255]:[12,22,42],light?.48:.60);
      // Use the actual cover colors as the tint, increasing opacity only as needed
      // for legibility. Sampling a tiny rescaled image also averages fine details.
      let opacity=.22;
      const inkL=luminance(ink);
      for(;opacity<.90;opacity+=.04){
        if(pixels.every(p=>contrast(luminance(mix(p,tint,opacity)),inkL)>=4.5))break;
      }
      return {tone:light?'light':'dark',tint:'rgba('+tint.map(Math.round).join(',')+','+Math.min(.94,opacity).toFixed(2)+')'};
    }
    function resetCoverContrast(){delete element.dataset.dhdCoverTone;element.style.removeProperty('--dhd-acrylic-tint');}
    function applyCoverContrast(isCurrent){
      if(!isCurrent())return;
      const key=element.dataset.plusCover;
      resetCoverContrast();
      if(!key||key==='default')return;
      const computed=getComputedStyle(element);
      // Reuse the established profile contrast for gradients or browsers without canvas.
      element.dataset.dhdCoverTone=computed.getPropertyValue('--cover-ink').trim().toLowerCase()==='#101824'?'light':'dark';
      const wallpaper=computed.getPropertyValue('--sl-plus-wallpaper').trim();
      const match=/^url\(["']?(\/assets\/img\/profile-wallpapers\/[a-z0-9-]+\.(?:jpg|webp))["']?\)$/.exec(wallpaper);
      if(!match||!window.Image)return;
      const path=match[1];
      if(!coverContrastCache.has(path)){
        const request=new Promise(resolve=>{
          const img=new Image();
          img.onload=()=>{
            try{
              const canvas=document.createElement('canvas');canvas.width=24;canvas.height=12;
              const ctx=canvas.getContext('2d',{willReadFrequently:true});
              if(!ctx){resolve(null);return;}
              ctx.drawImage(img,0,0,24,12);
              const raw=ctx.getImageData(0,0,24,12).data,pixels=[];
              for(let i=0;i<raw.length;i+=4)pixels.push([raw[i],raw[i+1],raw[i+2]]);
              resolve(coverPalette(pixels));
            }catch(_){resolve(null);}
          };
          img.onerror=()=>resolve(null);img.src=path;
        });
        coverContrastCache.set(path,request);
      }
      void coverContrastCache.get(path).then(palette=>{
        if(!isCurrent()||element.dataset.plusCover!==key||!palette)return;
        element.dataset.dhdCoverTone=palette.tone;element.style.setProperty('--dhd-acrylic-tint',palette.tint);
      });
    }
    function refreshAppearance() {
      const expected = id;
      const revision = accountRevision;
      const latest = ++appearanceRevision;
      const valid = () => latest === appearanceRevision && isCurrent(expected, revision);
      if (!valid()) return;
      void Promise.resolve(window.StudyLabPlus?.paintOwnAppearance?.(element, avatar, valid))
        .then(() => applyCoverContrast(valid)).catch(() => {});
    }
    async function refreshFollows() {
      const expected = id;
      const revision = accountRevision;
      const latest = ++followRevision;
      if (!isCurrent(expected, revision)) return;
      try {
        const stats = await window.StudyLabFollow?.stats?.(expected);
        if (latest !== followRevision || !isCurrent(expected, revision)) return;
        for (const key of ['followers', 'following']) {
          const count = stats?.[key];
          if (Number.isSafeInteger(count) && count >= 0) setMetric(key, count.toLocaleString('en-US'));
        }
      } catch (_) { /* Leave missing counts out of the card. */ }
    }
    function sync(user) {
      const next = user && !user.is_anonymous ? user.id : null;
      if (id === next) return;
      const hadAccount = Boolean(id);
      id = next;
      const revision = ++accountRevision;
      extrasAt = 0; extrasPending = false; batchUnavailable = false;
      paintBatchLeaders(null,next?'Loading batch ranking…':'Sign in to view batch leaders');
      for (const button of accountMetricActions) button.hidden = !next;
      delete cover.dataset.plusCover;
      delete element.dataset.plusCover;
      delete element.dataset.plusMotifs;
      resetCoverContrast();
      delete avatar.dataset.plusFrame;
      delete avatar.dataset.plusActive;
      delete avatar.dataset.gender;
      delete avatar.dataset.slAvatarUser;
      delete avatar.dataset.slAvatarUrl;
      avatar.classList.remove('sl-avatar-has-image');
      avatar.innerHTML=window.StudyLabAvatarIcon.markup();
      for (const key of values.keys()) {
        if (!['rank','daily'].includes(key) || hadAccount) resetMetric(key, !next);
      }
      if (hadAccount) {
        setBatchLabel(null);
        element.dispatchEvent(new CustomEvent('studylab:phone-goal-reset'));
        find('[data-sl-phone-today]', element).textContent = '0m';
        find('[data-sl-phone-start]', element).textContent = 'Start studying now';
      }
      if (!next) return;
      for (const key of values.keys()) setMetric(key, '—');
      setBatchLabel(null);
      Promise.resolve().then(() => window.StudyLabAccount?.getProfile?.()).then(profile => {
        if (!isCurrent(next, revision)) return;
        window.StudyLabAvatar?.setFallback?.(avatar, profile?.gender);
        if (profile?.exam_year) setBatchLabel(profile.exam_year);
      }).catch(() => {});
      void refreshExtras();
      window.StudyLabAvatar?.decorate(avatar, next);
      refreshAppearance();
      void refreshFollows();
      void window.StudyLabXP?.profileStats?.(next).then(stats => {
        if (!stats || !isCurrent(next, revision)) return;
        setMetric('level', stats.level);
        setMetric('points', stats.points);
      }).catch(() => {});
      void window.StudyLabProfileView?.studySeconds?.(window.StudyLabAccount.client, next).then(seconds => {
        if (!Number.isSafeInteger(seconds) || seconds < 0 || !isCurrent(next, revision)) return;
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor(seconds / 60) % 60;
        setMetric('time', seconds > 0 && seconds < 60 ? '<1m' :
          [hours ? hours.toLocaleString('en-US') + 'h' : '', minutes || !hours ? minutes + 'm' : ''].filter(Boolean).join(' '));
      }).catch(() => {});
    }
    document.addEventListener('studylab:plus-changed', refreshAppearance);
    window.addEventListener('studylab-profile-updated', ({detail: profile}) => {
      if (id && profile?.user_id === id) window.StudyLabAvatar?.setFallback?.(avatar, profile.gender);
      if (id) refreshAppearance();
    });
    window.addEventListener('studylab:follow-changed', () => void refreshFollows());
    return {element, progress, sync, refreshExtras, batchPanel};
  }

  function mountHome() {
    root.dataset.slPhonePage = 'home';
    find('.science-background')?.remove();
    const header = byId('home-top');
    const headerActions = find('.header-actions', header);
    header.classList.add('sl-phone-header');
    const brand = find('.brand', header);
    const brandTitle = find('.brand-title-text', brand);
    const brandMark = find('.brand-mark', brand);
    const back = iconLink('back', 'Back to learning resources', '#learn', 'sl-phone-header-back');
    back.hidden = true;
    brand.prepend(back);
    brandTitle.textContent = 'StudyLab LK';
    find('.sl-home-mobile-nav-toggle', header)?.remove();
    byId('studyLabHomeNavigation')?.remove();
    find('.sl-home-nav-shade', home)?.remove();

    const overview = byId('home-overview');
    overview.classList.remove('hero', 'sl-home-home-section');
    const copy = find('.sl-home-intro-copy', overview);
    const greeting = byId('homeGreeting');
    greeting.classList.add('sl-phone-greeting');
    greeting.querySelector('.homepage-greeting-hello')?.remove();
    greeting.querySelector('.homepage-greeting-welcome')?.remove();
    // Keep the existing workspace host for the shared Continue activity link.
    const continuation = find('[data-slws-continue]', copy);
    copy.replaceChildren();
    if (continuation) copy.append(continuation);
    find('.home-hero-title-spacer', overview)?.remove();
    const intro = find('.sl-home-intro-row', overview);
    const info = find('.homepage-overview-panel', overview);
    const discovery = byId('slDiscoveryCarousel');
    const utility = find('.homepage-utility-row', overview);
    const profileCard = homeProfileCard(greeting);
    const start = profileCard.element;
    const dailyLabel = make('span', {class: 'sl-phone-muted'}, 'Tracked today');
    const daily = make('strong', {class: 'sl-phone-today', 'data-sl-phone-today': ''}, '0m');
    const startLink = link('Start studying now', roomHref, 'sl-phone-primary');
    startLink.dataset.slPhoneStart = '';
    const studyTime = make('div', {class: 'sl-phone-study-time'});
    studyTime.append(dailyLabel, daily);
    const goal = make('div', {class:'sl-phone-home-goal'});
    const goalTrack = make('div', {class:'sl-phone-home-goal-track',role:'progressbar','aria-label':'Study session target','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':'0'});
    const goalFill = make('span'); goalTrack.append(goalFill);
    const goalMeta = make('div', {class: 'sl-phone-home-goal-meta'});
    const goalStatus = make('span', {class: 'sl-phone-home-goal-status'}, 'No daily target set');
    const goalText = make('span', {class:'sl-phone-home-goal-text'}, 'Set a study target');
    goalMeta.append(goalStatus, goalText);
    goal.append(goalTrack, goalMeta);
    function paintGoal(state) {
      const user = window.StudyLabAccount?.getUser?.();
      const valid = user?.id && state?.userId === user.id && Number(state.targetSeconds) > 0;
      const elapsed = valid ? Math.max(0,Number(state.elapsedSeconds)||0) : 0;
      const target = valid ? Number(state.targetSeconds) : 0;
      const percent = target ? Math.min(100,Math.floor(elapsed/target*100)) : 0;
      const fmt = seconds => {
        const total = Math.max(0, Math.floor(Number(seconds) || 0));
        if (total > 0 && total < 60) return '<1m';
        const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60);
        return hours ? hours + 'h' + (minutes ? ' ' + minutes + 'm' : '') : minutes + 'm';
      };
      goalFill.style.width = percent+'%';
      goalTrack.setAttribute('aria-valuenow',String(percent));
      goalStatus.textContent = target ? 'Daily target · ' + percent + '%' : 'No daily target set';
      goalText.textContent = target ? fmt(elapsed)+' / '+fmt(target) : 'Set a study target';
    }
    start.addEventListener('studylab:phone-goal-reset', () => paintGoal(null));
    addEventListener('studylab:phone-home-progress', event => {
      paintGoal(event.detail);
      if (root.dataset.slPhoneView === 'home') void profileCard.refreshExtras();
    });
    const currentStudents = make('span', {class: 'sl-phone-home-occupancy sl-phone-live-chip', 'data-sl-phone-room-occupancy': ''}, '… live');
    const heroIdentity = find('.sl-phone-home-identity', start);
    if (heroIdentity) heroIdentity.append(currentStudents);
    const todayStrip = make('div', {class: 'sl-phone-today-strip'});
    todayStrip.append(studyTime, goal);
    const ctaRow = make('div', {class: 'sl-phone-hero-cta-row'});
    const tryPlus = action('✦ Plus', () => {
      if (typeof window.StudyLabPlus?.openStudio === 'function') void window.StudyLabPlus.openStudio('cover');
    }, 'sl-phone-home-plus-link');
    tryPlus.setAttribute('aria-label', 'Try StudyLab Plus');
    ctaRow.append(startLink, tryPlus);
    start.append(todayStrip, ctaRow);
    const heroGroup = make('div', {class: 'sl-phone-home-hero-group'});
    heroGroup.append(start, profileCard.progress);
    const shortcuts = make('div', {class: 'sl-phone-shortcuts', 'aria-label': 'Study shortcuts'});
    const learnView = window.StudyLabPhoneLearn?.mount({main, openSaved: () => byId('studyQuickButton')?.click()});
    const quickTile = (ico, title, subtitle, href) => {
      const tile = link('', href, 'sl-phone-tile');
      const copyWrap = make('span', {class: 'sl-phone-tile-copy'});
      copyWrap.append(make('strong', {}, title), make('small', {}, subtitle));
      tile.append(icon(ico), copyWrap);
      return tile;
    };
    shortcuts.append(
      quickTile('papers', 'Past Papers', 'Exam Hub', learnView ? '#learn/papers' : 'exam-hub.html'),
      quickTile('ai', 'AI Tutor', 'Instant help', '#study-ai'),
      quickTile('learn', 'Lesson Packs', 'Notes & units', learnView ? '#learn/packs' : 'lesson-packs.html'),
      quickTile('tasks', 'My Tasks', 'Synced daily', roomLink('slStudyWorkspace'))
    );
    const rankingLink = quickTile('ranks', 'Rankings', 'Island & Batch', roomLink('leaderboardSection'));
    shortcuts.append(rankingLink);
    const dashboard = make('details', {class: 'sl-phone-dashboard', open: ''});
    const dashSummary = make('summary', {});
    dashSummary.append(make('span', {}, 'StudyLab dashboard'), make('span', {class: 'sl-phone-dash-chev', 'aria-hidden': 'true'}, '▾'));
    dashboard.append(dashSummary, utility);
    const quickTools = make('section', {class: 'sl-phone-quick-tools'});
    quickTools.append(make('h2', {}, 'Quick tools'), shortcuts);
    info.replaceChildren(heroGroup, discovery, intro, quickTools, dashboard);
    const existingLauncher = byId('live-study-room-section');
    if (existingLauncher) {
      startLink.href = existingLauncher.getAttribute('href');
      const occupancy = find('[data-home-room-occupancy]', existingLauncher);
      existingLauncher.className = 'sl-phone-tile sl-phone-room-link';
      const roomCopy = make('span', {class: 'sl-phone-tile-copy'});
      roomCopy.append(make('strong', {}, 'Live Study Room'));
      if (occupancy) roomCopy.append(occupancy);
      else roomCopy.append(make('small', {}, 'Join live session'));
      existingLauncher.replaceChildren(icon('study'), roomCopy);
      rankingLink.before(existingLauncher);
    }

    const rankings = byId('live-study-room');
    const rankCards = find('[data-home-room-ranks]', rankings);
    if (rankCards) {
      const rankHead = make('div', {class: 'sl-phone-section-head'});
      const title = make('h2', {id: 'live-study-room-title'}, 'Study Room rankings');
      const allRanksLink = link('All ranks ›', roomLink('leaderboardSection'), 'sl-phone-section-link');
      rankHead.append(title, allRanksLink);
      const note = make('p', {class:'sl-phone-desktop-tip'},
        'For the best experience with simulations and advanced study tools, use a PC or laptop.');
      rankings.replaceChildren(rankHead, make('h2', {class: 'sl-phone-rank-group-label'}, 'Island Rank'), rankCards, profileCard.batchPanel, note);
      discovery.after(rankings);
    }
    function applyPublishingSettings() {
      const publishing = window.StudyLabPhonePublishing;
      const content = publishing.current('content');
      const sections = publishing.current('sections');
      startLink.dataset.idleLabel = content.startLabel || 'Start studying now';
      if (startLink.dataset.sessionActive !== 'true') startLink.textContent = startLink.dataset.idleLabel;
      for (const [node, key] of [[rankings, 'rankings'], [intro, 'continueActivity'],
        [discovery, 'announcements'], [quickTools, 'quickTools'], [dashboard, 'dashboard'],
        [rankings?.querySelector('.sl-phone-desktop-tip'), 'desktopTip']]) {
        node?.toggleAttribute('data-sl-phone-unpublished', !sections[key]);
      }
      const blocks = [[discovery, 'announcements'],[rankings, 'rankings'],[intro, 'continueActivity'],
        [quickTools, 'quickTools'],[dashboard, 'dashboard']];
      const ordered = blocks.filter(([node]) => node?.parentElement === info)
        .sort((a,b) => sections[a[1]+'Order'] - sections[b[1]+'Order']).map(([node]) => node);
      if (ordered.some((node,index) => info.children[index+1] !== node)) info.append(...ordered);
      const rankingTitle = byId('live-study-room-title');
      if (rankingTitle) rankingTitle.textContent = sections.rankingsTitle || 'Study Room rankings';
      intro.style.setProperty('--sl-phone-continue-label', JSON.stringify(sections.continueActivityTitle || 'Continue activity'));
      discovery.setAttribute('aria-label', sections.announcementsTitle || 'Discover StudyLab features and announcements');
      quickTools.querySelector('h2').textContent = sections.quickToolsTitle || 'Quick tools';
      dashboard.querySelector('summary').textContent = sections.dashboardTitle || 'StudyLab dashboard';
      const defaultOpen = String(sections.dashboardOpen);
      if (dashboard.dataset.defaultOpen !== defaultOpen) {
        dashboard.open = sections.dashboardOpen;
        dashboard.dataset.defaultOpen = defaultOpen;
      }
    }
    if (window.StudyLabPhonePublishing) {
      addEventListener('studylab:phone-settings', applyPublishingSettings);
      void window.StudyLabPhonePublishing.ready.then(applyPublishingSettings);
    }

    function makeFallbackLearn() {
      const learn = make('section', {id: 'learn', class: 'sl-phone-page', 'data-sl-phone-pane': 'learn'});
      learn.append(make('h1', {}, 'Learn'));
      const subjects = make('div', {class: 'sl-phone-shortcuts sl-phone-subjects', 'aria-label': 'Subjects'});
      for (const [name, label, href] of [['maths', 'Combined Mathematics', 'maths.html'], ['physics', 'Physics', 'physics.html'],
        ['chemistry', 'Chemistry', 'chemistry.html'], ['biology', 'Biology', 'biology.html']]) {
        const subject = iconLink(name, label, href, 'sl-phone-tile');
        subject.dataset.subject = name;
        subjects.append(subject);
      }
      const search = action('Search StudyLab', () => byId('studyHeaderSearchButton')?.click());
      search.prepend(icon('search'));
      learn.append(search, make('h2', {class:'sl-phone-section-heading'}, 'Subjects'), subjects);
      const library = rowsSection('Resources', learn);
      for (const [label, href] of [['Past Papers', 'exam-hub.html'], ['Lesson Packs', 'lesson-packs.html'],
        ['Practical Simulations', '#practical-simulations'], ['Telegram Channels', 'Telegram_Channels.html'],
        ['Other A/L Resources', '#other-al-resources'], ['Study Tools', 'study-tools.html']]) library.append(link(label, href));
      library.append(action('Saved and recent resources', () => byId('studyQuickButton')?.click()),
        iconLink('ai', 'AI Tutor', '#study-ai', 'sl-phone-row'));
      return learn;
    }
    const learn = learnView?.element || makeFallbackLearn();
    const libraryBack = link('All learning resources', '#learn', 'sl-phone-library-back');
    libraryBack.hidden = true;
    main.prepend(libraryBack);

    const more = make('section', {id: 'phone-more', class: 'sl-phone-page', 'data-sl-phone-pane': 'more'});
    more.append(make('h1', {}, 'More'));
    const customization = rowsSection('Customization', more);
    const studyMenu = rowsSection('Study & community', more);
    studyMenu.append(iconLink('study', 'Live Study Room', roomLink('timerSection'), 'sl-phone-row'), link('My Reports', roomLink('slLocalStudyAnalytics')),
      link('My Tasks', roomLink('slStudyWorkspace')), link('StudyLab Chat', '#study-chat'));
    const membership = rowsSection('Membership', more);
    const plans = action('Buy Plus Membership', () => openPlus(false));
    plans.prepend(icon('membership'));
    membership.append(plans);
    const pricing = find('#home-top .sl-public-pricing-link');
    if (pricing) {
      pricing.classList.remove('dev-link');
      pricing.classList.add('sl-phone-row');
      membership.append(pricing);
    }
    const settings = rowsSection('Settings & support', more);
    settings.classList.add('sl-phone-settings');
    const studio = find('[data-sidebar-plus]');
    if (studio) {
      studio.classList.add('sl-phone-row');
      studio.onclick = () => openPlus(true);
      membership.append(studio);
      const customizeStudio = action('Plus Studio', () => openPlus(true));
      customizeStudio.prepend(icon('ai'));
      customization.append(customizeStudio);
    }
    const workspaceSettings = action('Workspace settings', () => {
      const quick = byId('studyQuickButton');
      if (quick?.getAttribute('aria-expanded') !== 'true') quick?.click();
      const settings = find('.slws-quick-extra details');
      if (settings) {
        settings.open = true;
        settings.scrollIntoView?.({block: 'nearest'});
      }
    });
    workspaceSettings.prepend(icon('settings'));
    settings.append(workspaceSettings);
    const advertise = find('[data-advertiser-launch]');
    if (advertise) {
      advertise.classList.add('sl-phone-row');
      membership.append(advertise);
    }
    for (const selector of ['[data-theme-toggle]', '[data-performance-toggle]', '#installStudyLabButton', '#profileButton']) {
      find(selector, headerActions)?.classList.add('sl-phone-header-control');
    }
    if (root.dataset.slPhonePreview) settings.append(iconLink('exit', 'Exit phone preview', '?view=default', 'sl-phone-row'));
    const roomPane = make('section', {id:'phone-room', class:'sl-phone-page sl-phone-room-pane', 'data-sl-phone-pane':'room', 'aria-label':'Live Study Room'});
    const roomWait = make('div', {class:'sl-phone-room-wait', role:'status', 'aria-live':'polite'});
    // One fixed-coordinate SVG; original StudyLab infinity mark, no remote
    // assets or new data requests. Loading lifecycle is intentionally unchanged.
    const assembly = make('div', {class:'sl-phone-equation-assembly','aria-hidden':'true'});
    assembly.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="sl-phone-equation-scene" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="sl-eq-energy" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" class="sl-eq-cyan"/><stop offset="100%" class="sl-eq-violet"/></linearGradient>
    <radialGradient id="sl-eq-aura"><stop offset="0%" class="sl-eq-aura-center"/><stop offset="100%" class="sl-eq-aura-edge"/></radialGradient>
  </defs>
  <circle cx="120" cy="120" r="64" fill="url(#sl-eq-aura)"/>
  <g class="sl-eq-orbit" fill="none"><circle cx="120" cy="120" r="49" stroke="currentColor" opacity=".17"/><circle class="sl-eq-trace" cx="120" cy="120" r="49" stroke="url(#sl-eq-energy)" stroke-width="1.6" stroke-linecap="round" pathLength="100" stroke-dasharray="24 76"/></g>
  <g class="sl-eq-connector" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-dasharray="2 4" opacity=".32">
    <path d="M120 49V68"/><path d="M49 88L78 99"/><path d="M191 88L162 99"/><path d="M49 162L78 141"/><path d="M191 162L162 141"/><path d="M120 190V172"/>
  </g>
  <g class="sl-eq-mark sl-eq-mark-top" transform="translate(120 36)"><g class="sl-eq-fragment" style="--eq-x:0px;--eq-y:9px;--eq-delay:0ms"><text y="0">∫ f(x) dx</text></g></g>
  <g class="sl-eq-mark" transform="translate(40 78)"><g class="sl-eq-fragment" style="--eq-x:8px;--eq-y:5px;--eq-delay:120ms"><text y="0">F = ma</text></g></g>
  <g class="sl-eq-mark" transform="translate(200 78)"><g class="sl-eq-fragment" style="--eq-x:-8px;--eq-y:5px;--eq-delay:240ms"><text y="0">E = hf</text></g></g>
  <g class="sl-eq-mark" transform="translate(40 174)"><g class="sl-eq-fragment" style="--eq-x:8px;--eq-y:-5px;--eq-delay:360ms"><text y="0">sin θ</text></g></g>
  <g class="sl-eq-mark" transform="translate(200 174)"><g class="sl-eq-fragment" style="--eq-x:-8px;--eq-y:-5px;--eq-delay:480ms"><text y="0">λ = h/p</text></g></g>
  <g class="sl-eq-mark" transform="translate(120 206)"><g class="sl-eq-fragment" style="--eq-x:0px;--eq-y:-9px;--eq-delay:600ms"><text y="0">Σ</text></g></g>
  <g class="sl-eq-core"><g transform="translate(86 86) scale(.1416666667)"><defs>
<linearGradient id="sl-eq-royal" gradientUnits="userSpaceOnUse" x1="218" y1="118" x2="364" y2="510">
<stop offset=".32" stop-color="#081780" stop-opacity="0"/><stop offset=".60" stop-color="#0818a0" stop-opacity=".24"/>
<stop offset=".85" stop-color="#0821dc" stop-opacity=".83"/><stop offset="1" stop-color="#082afa"/>
</linearGradient>
<radialGradient id="sl-eq-upper" gradientUnits="userSpaceOnUse" cx="0" cy="18" r="328">
<stop stop-color="#0b2391" stop-opacity=".87"/><stop offset="1" stop-color="#0b2391" stop-opacity="0"/>
</radialGradient>
<linearGradient id="sl-eq-matte" gradientUnits="userSpaceOnUse" x1="138" y1="140" x2="362" y2="358">
<stop stop-color="#fff5e1"/><stop offset=".42" stop-color="#efeee7"/><stop offset="1" stop-color="#afc4df"/>
</linearGradient>
<linearGradient id="sl-eq-ring" gradientUnits="userSpaceOnUse" x1="80" y1="63" x2="412" y2="415">
<stop stop-color="#e2ecf7"/><stop offset="1" stop-color="#b1c7e0"/>
</linearGradient>
</defs>
<rect width="480" height="480" rx="106" fill="#06063b"/><rect width="480" height="480" rx="106" fill="url(#sl-eq-upper)"/><rect width="480" height="480" rx="106" fill="url(#sl-eq-royal)"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M240 244 C193 195 161 169 117 169 C72 169 38 201 38 244 C38 287 72 319 117 319 C161 319 193 293 240 244 C287 195 319 169 363 169 C408 169 442 201 442 244 C442 287 408 319 363 319 C319 319 287 293 240 244Z" stroke="#607ba7" stroke-width="15" opacity=".77"/><path d="M229 166 C208 137 171 133 145 145 C120 157 109 185 124 207 C140 230 179 233 209 249 C238 264 250 287 237 309 C221 333 185 337 157 326 C134 317 120 301 112 284" stroke="url(#sl-eq-matte)" stroke-width="25"/><path d="M271 144 V324 H362" stroke="url(#sl-eq-matte)" stroke-width="25"/></g></g></g>
</svg>`;
    const loadingCopy=make('div',{class:'sl-phone-equation-copy'});
    loadingCopy.append(make('strong',{},'Assembling your study space…'),make('span',{},'Preparing timer, tasks, ranks and live room'));
    roomWait.append(assembly, loadingCopy);
    const roomFallback = make('div', {class:'sl-phone-room-fallback'});
    const entryMessage = make('p', {role:'status'});
    const signIn = action('Sign in or continue as Guest', () => window.StudyLabAuthGateway?.open(), 'sl-phone-primary');
    const completeProfile = action('Complete profile', () => openRoom(frameTarget, true), 'sl-phone-primary');
    const roomDirect = link('Open Study Room directly', roomHref, 'sl-phone-row');
    roomFallback.append(make('h2', {}, 'Enter the Live Study Room'), entryMessage, signIn, completeProfile, roomDirect);
    roomFallback.hidden = true;
    roomPane.append(roomWait, roomFallback);
    let frame = null, frameUser = null, frameReady = false, roomRequest = 0, frameTarget = 'timerSection';
    let frameLoadTimer = null;
    const clearFrameTimer = () => {
      if (frameLoadTimer) {
        clearTimeout(frameLoadTimer);
        frameLoadTimer = null;
      }
    };
    function clearFrame() {
      ++roomRequest;
      clearFrameTimer();
      frame?.remove();
      frame = null; frameUser = null; frameReady = false; frameTimerState = null;
    }
    function selectFrameSection() {
      if (!frameReady || !frame) return;
      try { frame.contentWindow.StudyLabPhoneOpenRoomSection?.(frameTarget); } catch (_) {}
    }
    function showRoomEntry(mode) {
      if (mode === 'direct') {
        entryMessage.textContent = 'The Live Study Room took too long to load inside this view.';
        signIn.hidden = true;
        completeProfile.hidden = true;
        roomDirect.hidden = false;
        roomDirect.href = roomLink(frameTarget);
        roomWait.hidden = true;
        roomFallback.hidden = false;
        return;
      }
      if (mode === 'profile') {
        entryMessage.textContent = 'Complete your Guest profile to enter the Live Study Room.';
      } else {
        entryMessage.textContent = 'Sign in or continue with a Guest profile. The Study Room opens when your profile is complete.';
      }
      signIn.hidden = mode !== 'sign-in';
      completeProfile.hidden = mode !== 'profile';
      roomDirect.hidden = true;
      roomDirect.href = roomLink(frameTarget);
      roomWait.hidden = true;
      roomFallback.hidden = false;
    }
    function withRoomTimeout(promise, ms) {
      let timer;
      return Promise.race([
        Promise.resolve(promise),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('Room timed out')), ms);
        })
      ]).finally(() => clearTimeout(timer));
    }
    async function openRoom(section, finishProfile = false) {
      frameTarget = roomSections.has(section) ? section : 'timerSection';
      const account = window.StudyLabAccount;
      roomWait.hidden = frameReady; roomFallback.hidden = true;
      const request = ++roomRequest;
      try { if (account?.startup) await withRoomTimeout(account.startup, 8000); } catch (_) {}
      const current = () => request === roomRequest && root.dataset.slPhoneView === 'room';
      if (!current()) return;
      const user = account?.getUser?.();
      if (frame && frameUser !== user?.id) {
        clearFrame();
        return openRoom(frameTarget, finishProfile);
      }
      // Run the auth gateway at the top level. An existing Guest session can
      // use the same profile gate and timer inside the room as other accounts.
      if (!user?.id) {
        showRoomEntry('sign-in');
        return;
      }
      if (!frame && user.is_anonymous && !finishProfile) {
        let profile;
        try {
          profile = await withRoomTimeout(account.getProfile(true), 8000);
        } catch (_) {
          if (current()) showRoomEntry('direct');
          return;
        }
        if (!current()) return;
        if (account.getUser?.()?.id !== user.id) return retryRoomEntry();
        // Use the completion marker saved by the profile form. The room
        // independently enforces its full profile validation before entry.
        if (!profile?.profile_completed_at) {
          showRoomEntry('profile');
          return;
        }
      }
      if (!frame) {
        const node = make('iframe', {class:'sl-phone-room-frame', title:'Live Study Room'});
        frame = node; frameUser = user.id; frameReady = false; node.hidden = true;
        clearFrameTimer();
        let waitingForPaint = false;
        function revealFrame(finalAttempt=false) {
          if (frame !== node || frameReady) return;
          try {
            const frameWindow = node.contentWindow;
            if (!frameWindow ||
                frameWindow.location.origin !== location.origin ||
                !/\/study-room(?:\.html)?\/?$/i.test(frameWindow.location.pathname)) {
              throw Error('Room layout unavailable');
            }
            if (!frameWindow.StudyLabPhoneOpenRoomSection) {
              throw Error('Room controls unavailable');
            }
            if(frameWindow.document.documentElement.hasAttribute('data-sl-first-paint-pending')){
              // A load event can precede the final style/mount frame. Keep the
              // parent's Equation Assembly visible until child ready (with timeout).
              if (!waitingForPaint) {
                waitingForPaint = true;
                withRoomTimeout(frameWindow.StudyLabFirstPaintReady, 6000)
                  .catch(() => {})
                  .then(() => {
                    waitingForPaint = false;
                    revealFrame(true);
                  });
              }
              return;
            }
            clearFrameTimer();
            const updateSnapshot = event => {
              if (frame === node && frameUser === user.id) {
                const state = event?.detail || frameWindow.StudyRoomTimer?.getState?.();
                frameTimerState = {userId:user.id, at:Date.now(), state};
                paintGoal(state?.sessionActive ? {userId:user.id,targetSeconds:state.targetSeconds,elapsedSeconds:state.elapsedSeconds} : null);
              }
            };
            frameWindow.addEventListener('studylab:study-room-timer', updateSnapshot);
            frameWindow.addEventListener('studylab:pet-action', event => {
              const kind = event.detail?.kind;
              if (frame !== node || frameUser !== account?.getUser?.()?.id ||
                  root.dataset.slPhoneView !== 'room' || typeof kind !== 'string' ||
                  (kind !== 'level-up' && !kind.startsWith('preparation-'))) return;
              window.dispatchEvent(new CustomEvent('studylab:pet-action', {detail: {kind}}));
            });
            updateSnapshot();
            frameReady = true; node.hidden = false; roomWait.hidden = true; selectFrameSection();
          } catch (_) {
            if(finalAttempt){clearFrame();showRoomEntry('direct');}
          }
        }
        // The child notifies us after its mobile DOM and theme are ready.
        // Full load and a hard timeout remain fallbacks so the loader never hangs.
        node.addEventListener('load', () => revealFrame(true));
        node.addEventListener('error', () => { clearFrame(); showRoomEntry('direct'); });
        node._slRevealRoom = () => revealFrame(false);
        frameLoadTimer = setTimeout(() => {
          if (frame === node && !frameReady) revealFrame(true);
        }, 12000);
        node.src = roomHref + '&phoneEmbed=1#' + frameTarget;
        roomPane.append(node);
      } else {
        roomWait.hidden = frameReady;
        selectFrameSection();
      }
    }
    addEventListener('studylab:phone-room-ready', event => {
      if(frame && event.detail?.frame === frame.contentWindow) frame._slRevealRoom?.();
    });
    function retryRoomEntry() {
      if (!frame && root.dataset.slPhoneView === 'room') openRoom(frameTarget);
    }
    addEventListener('studylab-home-entered', retryRoomEntry);
    addEventListener('studylab-profile-updated', retryRoomEntry);
    addEventListener('pageshow', event => { if (event.persisted) retryRoomEntry(); });
    // Preserve the real room document and timer when switching app tabs. No
    // second writable timer is created. Account switches invalidate the frame.
    document.addEventListener('DOMContentLoaded', () => {
      const account = window.StudyLabAccount;
      void account?.ready?.then(() => profileCard.sync(account.getUser?.()));
      account?.client?.auth?.onAuthStateChange?.((event, session) => {
        if (event === 'SIGNED_OUT') profileCard.sync(null);
        else window.setTimeout(() => profileCard.sync(account.getUser?.()), 0);
        if (frameUser && (event === 'SIGNED_OUT' || session?.user?.id !== frameUser)) {
          clearFrame();
          if (root.dataset.slPhoneView === 'room') {
            if (session?.user?.id) setTimeout(retryRoomEntry, 0);
            else showRoomEntry('sign-in');
          }
        }
      });
    }, {once:true});
    function openRoomLink(url) {
      if (!/\/study-room(?:\.html)?\/?$/i.test(url.pathname)) return false;
      location.hash = inShellRoom(url.hash.slice(1));
      return true;
    }
    window.StudyLabPhoneNavigate = url => {
      if (url.origin !== location.origin) return false;
      if (openRoomLink(url)) return true;
      if (!/^\/(?:index\.html)?$/i.test(url.pathname) || url.search || !url.hash) return false;
      location.hash = url.hash;
      return true;
    };

    document.addEventListener('click', event => {
      const a = event.target.closest?.('a[href]');
      if (!a || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || a.target === '_blank' || roomFallback.contains(a)) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (a.classList.contains('slws-activity-link') && /^\/(?:index\.html)?$/i.test(url.pathname) &&
          ['#study-social', '#study-chat', '#study-ai'].includes(url.hash)) {
        event.preventDefault();
        location.hash = url.hash;
        return;
      }
      if (openRoomLink(url)) event.preventDefault();
    });
    main.prepend(learn, more, roomPane);
    let requestedNotifications = false;
    function openRequestedNotifications() {
      const panel = byId('studyLabFeedPanel');
      if (!requestedNotifications || panel?.getAttribute('aria-hidden') !== 'false' ||
          !find('.sl-feed-notification-popover', panel)) return;
      requestedNotifications = false;
      const button = find('.sl-feed-notifications-toggle', panel);
      if (button?.getAttribute('aria-expanded') === 'false') button.click();
    }
    const notifications = action('Notifications', () => {
      requestedNotifications = true;
      if (route() !== 'study-social') location.hash = 'study-social';
      else openRequestedNotifications();
    }, 'sl-phone-icon sl-phone-header-control');
    notifications.replaceChildren(icon('bell'));
    notifications.setAttribute('aria-label', 'Notifications');
    const profile = byId('profileButton');
    if (profile) profile.before(notifications);
    else headerActions.append(notifications);

    async function openPlus(studioMode) {
      const account = window.StudyLabAccount;
      if (!account?.getUser?.()?.id) {
        try { await account?.ready; } catch (_) {}
      }
      const plus = window.StudyLabPlus;
      if (!plus) return window.StudyLabAuthGateway?.open();
      return studioMode ? plus.openStudio() : plus.open();
    }

    const learnIds = new Set(['practical-simulations', 'past-papers', 'telegram-links',
      'other-al-resources', 'free-lesson-packs', 'more-learning-resources']);
    function classify() {
      for (const section of main.children) {
        if (section === learn || section === more || section === roomPane || section === libraryBack) continue;
        section.toggleAttribute('data-sl-phone-library-item', learnIds.has(section.id));
        section.dataset.slPhonePane = learnIds.has(section.id) || section.hasAttribute('data-cms-section') ||
          (section.hasAttribute('data-cms-id') && !['live-study-room', 'social'].includes(section.id))
          ? 'library' : section.id === 'social' ? 'social-intro' : 'home';
      }
    }
    classify();
    new MutationObserver(classify).observe(main, {childList: true});
    const simulation = byId('practical-simulations');
    if (simulation) simulationNotice(simulation);

    let previousPane, previousRoute;
    const homeScroll=window.StudyLabFluidUI?.createScrollMemory();
    const swipeTabs = ['home','study','social','learn','more'];
    const swipeRoutes = ['home-overview','phone-room:timerSection','study-social','learn','phone-more'];
    bindPhonePageSwipe(() => {
      const current = route() || 'home-overview';
      if (current.startsWith('phone-room:')) return current;
      return swipeRoutes.includes(current) ? current : current === 'social' ? 'study-social' : null;
    }, (direction, current) => {
      const index = current.startsWith('phone-room:') ? 1 : swipeRoutes.indexOf(current);
      const next = swipeRoutes[index + direction];
      if (next) location.hash = next;
    });
    const utilityReturn = new Map();
    function showHomeRoute() {
      // Preserve old bookmarks without rendering the removed overview.
      if(route()==='phone-study')history.replaceState(history.state,'',inShellRoom('timerSection'));
      const current = route();
      if (previousRoute !== current && ['study-ai', 'study-chat'].includes(current)) {
        utilityReturn.set(current, previousRoute || (current === 'study-chat' ? 'phone-more' : 'home-overview'));
      }
      if(previousRoute!==undefined&&previousRoute!==current)homeScroll?.save(previousRoute||'home-overview',window.scrollY);
      const social = current === 'study-social' || current === 'social';
      // Social is a focused, full-page feed. Do not leave the floating dock
      // occupying its bottom edge; restore it automatically on other views.
      nav.hidden = social;
      const pane = social ? 'social' : current.startsWith('phone-room:') ? 'room' : current === 'phone-more' ? 'more'
        : current === 'learn' || learnView?.matches(current) || learnIds.has(current) || byId(current)?.dataset.slPhonePane === 'library'
          ? 'learn' : current === 'study-chat' ? 'more' : 'home';
      root.dataset.slPhoneView = pane;
      const featured = learnIds.has(current) && byId(current);
      root.toggleAttribute('data-sl-phone-library', Boolean(featured));
      libraryBack.hidden = !featured || Boolean(learnView);
      const backTarget = pane === 'room' || pane === 'social' ? '#home-overview' : pane === 'learn' ? (featured ? '#learn' : learnView?.back(current)) : null;
      back.hidden = !backTarget;
      if (backTarget) {
        back.href = backTarget;
        back.setAttribute('aria-label', pane === 'room' || pane === 'social' ? 'Back to Home' : 'Back to learning resources');
      }
      brandMark.hidden = Boolean(backTarget);
      brandTitle.hidden = pane === 'home';
      brandTitle.textContent = pane === 'learn' ? learnView?.title(current) || 'Learn'
        : pane === 'room' ? 'Live Study Room' : pane === 'social' ? 'Social' : pane === 'more' ? 'More' : '';
      if (pane === 'learn' && !featured) learnView?.render(current);
      for (const section of main.querySelectorAll('[data-sl-phone-library-item]')) {
        section.toggleAttribute('data-sl-phone-library-active', section === featured);
      }
      setTab(pane === 'room' ? 'study' : pane);
      if (pane === 'room') openRoom(current.split(':')[1]);
      else ++roomRequest;
      if (previousPane && (previousPane !== pane || (pane === 'learn' && previousRoute !== current))) {
        const fromIndex = swipeTabs.indexOf(previousPane === 'room' ? 'study' : previousPane);
        const toIndex = swipeTabs.indexOf(pane === 'room' ? 'study' : pane);
        const direction = fromIndex >= 0 && toIndex >= 0 ? Math.sign(toIndex - fromIndex) : 0;
        animate(pane === 'learn' ? learn : pane === 'room' ? roomPane : pane === 'more' ? more : pane === 'home' ? overview : pane === 'social' ? byId('studyLabFeedPanel') : null, direction);
      }
      if (pane === 'home' && previousPane !== 'home') void profileCard.refreshExtras();
      const routeChanged=previousRoute!==current;
      previousPane = pane;
      previousRoute = current;
      if(routeChanged)requestAnimationFrame(()=>{
        if(previousRoute===current)window.scrollTo(0,homeScroll?.get(current||'home-overview')||0);
      });
      window.StudyLabFluidUI?.syncSegments();
      window.StudyLabPhoneSocial?.(social);
      if (social) openRequestedNotifications();
      else requestedNotifications = false;
      for (const [hash, selector] of [['study-ai', '[data-ai-launcher]'], ['study-chat', '[data-chat-button]']]) {
        const trigger = find(selector);
        if (!trigger) continue;
        const open = trigger.getAttribute('aria-expanded') === 'true';
        if (current === hash && !open) trigger.click();
        if (current !== hash && open) trigger.click();
      }
    }
    function handleUtility(hash, trigger) {
      if (!trigger) return;
      const observer = new MutationObserver(() => {
        if (trigger.getAttribute('aria-expanded') !== 'true' && route() === hash) {
          history.replaceState(history.state, '', '#' + (utilityReturn.get(hash) || (hash === 'study-chat' ? 'phone-more' : 'home-overview')));
          showHomeRoute();
        }
      });
      observer.observe(trigger, {attributes: true, attributeFilter: ['aria-expanded']});
    }
    addEventListener('hashchange', showHomeRoute);
    document.addEventListener('DOMContentLoaded', () => {
      byId('studyLabFeedPanel')?.addEventListener('studylab:social-notifications-ready', openRequestedNotifications);
      const headerSearch = byId('studyHeaderSearchButton');
      if (headerSearch) {
        headerSearch.classList.add('sl-phone-header-control');
        headerSearch.replaceChildren(icon('search'));
      }
      const installBtn = byId('installStudyLabButton');
      if (installBtn) {
        installBtn.classList.add('sl-phone-header-control');
        const installIcon = find('.pwa-install-icon', installBtn);
        if (installIcon) installIcon.replaceChildren(icon('download'));
      }
      const themeToggle = find('#home-top [data-theme-toggle]');
      if (themeToggle) {
        const syncThemeIcon = () => {
          const iconWrap = find('.theme-toggle-icon', themeToggle);
          if (!iconWrap) return;
          iconWrap.replaceChildren(icon(root.getAttribute('data-theme') === 'light' ? 'sun' : 'moon'));
        };
        syncThemeIcon();
        new MutationObserver(syncThemeIcon).observe(root, {attributes: true, attributeFilter: ['data-theme']});
      }
      // Match DOM order to visual order while keeping #profileButton inside .profile-account-wrap
      if (headerActions) {
        const profileBtn = byId('profileButton');
        const profileSlot = profileBtn?.closest('.profile-account-wrap') || profileBtn;
        for (const node of [installBtn, notifications, themeToggle, headerSearch, profileSlot]) {
          if (node) headerActions.append(node);
        }
      }
      const quick = byId('studyQuickButton');
      if (quick) quick.hidden = true;
      const pet = byId('studylabPetLauncher');
      if (pet) {
        pet.classList.add('sl-phone-row');
        customization.prepend(pet);
      }
      const feedback = find('[data-feedback-button], [data-feedback-launcher]');
      if (feedback) {
        feedback.classList.add('sl-phone-row');
        settings.append(feedback);
      }
      const ai = find('[data-ai-launcher]');
      const chat = find('[data-chat-button]');
      if (ai) ai.hidden = true;
      if (chat) chat.hidden = true;
      handleUtility('study-ai', ai);
      handleUtility('study-chat', chat);
      showHomeRoute();
    }, {once: true});
    showHomeRoute();
  }

  function mountRoom() {
    root.dataset.slPhonePage = 'room';
    setTab('study');
    const header = find('.room-site-header');
    header?.classList.add('sl-phone-header');
    const backLabel = header ? find('.room-back span:last-child', header) : null;
    if (backLabel) backLabel.textContent = 'Study Room';
    for (const selector of ['.room-science-bg', '.slr-theme-illustrations', '.slr-room-name-watermark']) find(selector)?.remove();
    const rail = find('.sl-room-nav');
    const sectionNav = make('nav', {class: 'sl-phone-segments', 'aria-label': 'Study Room sections'});
    const panels = [
      ['timerSection', 'Timer'], ['slStudyWorkspace', 'Tasks'], ['phone-attendance', 'People'],
      ['leaderboardSection', 'Ranks'], ['slStreakPanel', 'Progress'], ['slLocalStudyAnalytics', 'Reports'],
      ['slPreparationPanel', '3A Prep']
    ];
    for (const [id, label] of panels) sectionNav.append(link(label, '#' + id, 'sl-phone-segment'));
    rail?.remove();
    const top = find('.room-top');
    if (top) top.hidden = true;
    const stats = find('.room-stats');
    const hero = find('.room-hero');
    if (stats && hero) hero.replaceChildren(stats);
    const content = find('.sl-room-content');
    const attendance = find('.sl-attendance-column');
    if (content && attendance) {
      attendance.id = 'phone-attendance';
      attendance.classList.add('room-panel');
      content.append(attendance);
      if (stats) attendance.prepend(stats);
    }
    const dailyRankValue = make('strong', {}, '—');
    const weeklyRank = stats?.querySelector('.room-rank-stat');
    const leaderboardHeading = find('#leaderboardSection .room-panel-head');
    if (weeklyRank && leaderboardHeading) {
      const dailyRank = make('div', {class:'room-stat room-rank-stat'});
      dailyRank.append(dailyRankValue, make('span', {}, 'Your rank today'));
      weeklyRank.querySelector('.room-rank-link')?.remove();
      const ranks = make('div', {class:'sl-phone-rank-summary', role:'group', 'aria-label':'Your study time ranks'});
      ranks.append(dailyRank, weeklyRank);
      leaderboardHeading.after(ranks);
    }
    // Fill the fourth People tile with the existing timer's tracked today total.
    const todaySource=byId('todayTotal');
    if(stats&&todaySource){
      const todayTile=make('div',{class:'room-stat sl-phone-today-stat'});
      const todayValue=make('strong',{},'—');
      todayTile.append(todayValue,make('span',{},'Your study time today'));stats.append(todayTile);
      function updateToday(){
        const parts=(todaySource.textContent.match(/(\d+):(\d{2}):(\d{2})/)||[]).slice(1).map(Number);
        if(parts.length===3){const [h,m,s]=parts;todayValue.textContent=h?h+'h '+m+'m':m?m+'m':s?'<1m':'0m';}
        else todayValue.textContent='—';
      }
      new MutationObserver(updateToday).observe(todaySource,{childList:true,characterData:true,subtree:true});updateToday();
    }
    // Analytics awaits account readiness and can mount before or after the
    // phone shell. Reconcile the existing nodes without duplicating tasks.
    function reconcileStudyPanels() {
      const analytics = byId('slLocalStudyAnalytics');
      const tasks = byId('slStudyWorkspace') || byId('slTaskForm')?.closest('.sl-card');
      if (tasks && content) {
        tasks.id = 'slStudyWorkspace';
        tasks.classList.add('room-panel');
        if (tasks.parentElement !== content) content.append(tasks);
      }
      const heading = analytics && find('h2', analytics);
      if (heading) heading.textContent = 'My Reports';
    }
    reconcileStudyPanels();
    const sectionPending = make('p', {class:'sl-phone-section-pending', role:'status'}, 'Loading study workspace…');
    sectionPending.hidden = true;
    content?.append(sectionPending);
    byId('roomDoodlesToggle')?.remove();
    const appBody = find('.room-layout');
    const tools = make('div', {class: 'sl-phone-room-tools', 'aria-label': 'Study Room tools'});
    for (const selector of ['[data-chat-button]', '#slMiniTimerLauncher']) {
      const control = find(selector);
      if (control) tools.append(control);
    }
    const miniIcon = find('#slMiniTimerLauncher img', tools);
    if (miniIcon) miniIcon.replaceWith(icon('study'));
    const timerPanel = byId('timerSection');
    const column = timerPanel ? find('.sl-session-column', timerPanel) : null;
    const session = byId('sessionPanel');
    const ownDailyRank = make('span', {class:'sl-phone-own-daily-rank'}, 'Your rank today —');
    if (column && session) {
      const installNote = find('.room-timer-install-note', column);
      column.prepend(session);

      // Older cached room markup can briefly differ during deploy propagation.
      // Treat optional decorations as optional; never abort the whole phone shell.
      const timerKicker = find('.room-session-kicker', session);
      if (timerKicker) {
        const timerHeading = make('div', {class:'sl-phone-timer-heading'});
        timerKicker.textContent = 'Study timer';
        timerKicker.before(timerHeading);
        timerHeading.append(timerKicker, ownDailyRank);
      } else {
        session.prepend(make('div', {class:'sl-phone-timer-heading'}, 'Study timer'));
      }

      const joinButton = byId('joinStudy');
      if (joinButton) joinButton.textContent = 'Start studying';
      const subjectLabel = find('label[for="studySubject"],label[for="studySubjectCombo"]', column);
      if (subjectLabel) {
        subjectLabel.textContent = 'Subject';
        const subjectRow = make('div', {class:'sl-phone-room-subject'});
        subjectLabel.before(subjectRow);
        subjectRow.append(subjectLabel);
        const combo = byId('roomSubjectCombobox');
        const select = byId('studySubject');
        if (combo) subjectRow.append(combo);
        if (select) subjectRow.append(select);
      }
      if (installNote && timerPanel) timerPanel.append(installNote);
    }
    const shortcuts = make('section', {class:'sl-phone-room-shortcuts', 'aria-label':'Study Room shortcuts'});
    const manual = byId('slManualOpen'), manualNote = byId('slManualMaintenanceNote');
    if (manual) {
      const label = manual.firstElementChild;
      if (label) label.replaceChildren('Add missed study time', make('small', {class:'sl-phone-manual-detail'}, 'Private reports only'));
      shortcuts.append(manual);
    }
    if (manualNote) shortcuts.append(manualNote);
    // The shell should still mount if an optional layout wrapper is absent.
    // Falling back to the existing content node prevents a null.before/after crash.
    if (appBody?.parentElement) appBody.before(sectionNav);
    else if (content) content.prepend(sectionNav);
    else root.append(sectionNav);

    if (column?.parentElement) column.after(shortcuts, tools);
    else if (appBody?.parentElement) appBody.after(shortcuts, tools);
    else if (timerPanel) timerPanel.append(shortcuts, tools);
    // One attendance grid and one renderer: move the original nodes to the
    // selected tab, preserving avatar decorations, callbacks and live state.
    const liveHeading=attendance?.querySelector('.room-panel-head');
    const peopleGrid=byId('peopleGrid');
    const timerPeople=make('section',{class:'sl-phone-timer-people','aria-label':'Live studying students'});
    if(timerPanel&&liveHeading&&peopleGrid)timerPanel.append(timerPeople);
    function placeAttendance(section){
      if(!liveHeading||!peopleGrid||!attendance||!timerPeople.isConnected)return;
      const host=section==='timerSection'?timerPeople:attendance;
      if(peopleGrid.parentElement!==host)host.append(liveHeading,peopleGrid);
    }

    const mini = link('', '#timerSection', 'sl-phone-mini');
    mini.hidden = true;
    mini.setAttribute('aria-label', 'Return to your Study Room timer');
    document.body.append(mini);
    let selected, selectedView;
    const roomScroll=window.StudyLabFluidUI?.createScrollMemory();
    let progressScroll = 0, collectionTrigger = null;
    const collectionRoutes = {'phone-level-collection':'levels','phone-achievements':'achievements'};
    function progressCollectionRoute(id) { return Object.prototype.hasOwnProperty.call(collectionRoutes,id) ? collectionRoutes[id] : null; }
    function prepareProgressCollections() {
      const progress = byId('slStreakPanel');
      if (!progress) return;
      if (!progress.querySelector('.sl-phone-progress-back')) {
        const back = action('Back to Progress', () => navigateProgress('slStreakPanel'), 'sl-phone-progress-back');
        back.prepend(icon('back'));
        progress.prepend(back);
      }
      for (const [id,key] of Object.entries(collectionRoutes)) {
        const details=progress.querySelector('.sl-room-collection[data-collection-key="'+key+'"]');
        if (!details || details.querySelector('.sl-phone-collection-all')) continue;
        details.open=true;
        const all=action(key==='levels'?'See all 20 levels':'See all 10 achievements', () => {
          collectionTrigger=all;
          navigateProgress(id);
        }, 'sl-phone-collection-all');
        const arrow=icon('back');arrow.classList.add('sl-phone-collection-arrow');all.append(arrow);
        details.append(all);
        // The overview header is also a shortcut; never collapse the real gallery on phones.
        details.querySelector('summary')?.addEventListener('click',event=>{
          event.preventDefault();
          if(!progressCollectionRoute(route())){collectionTrigger=all;navigateProgress(id);}
        });
      }
    }
    function navigateProgress(id) {
      if (id===route()) return;
      if (id==='slStreakPanel' && !embeddedRoom && progressCollectionRoute(route()) &&
          history.state?.slPhoneProgressFromOverview===true) {
        history.back();
        return;
      }
      const method=embeddedRoom || id==='slStreakPanel' ? 'replaceState' : 'pushState';
      history[method]({...history.state,slPhoneProgressFromOverview:id!=='slStreakPanel'&&route()==='slStreakPanel'},'', '#'+id);
      showRoomRoute();
    }
    let timerState = window.StudyRoomTimer?.getState();
    function paintDailyRank() {
      const rank = timerState?.dailyRank ? '#' + timerState.dailyRank : '—';
      if (dailyRankValue.textContent === rank) return;
      dailyRankValue.textContent = rank;
      ownDailyRank.textContent = 'Your rank today ' + rank;
    }
    const format = value => [Math.floor(value / 3600), Math.floor(value / 60) % 60, value % 60]
      .map(num => String(num).padStart(2, '0')).join(':');
    function paintMini() {
      mini.hidden = !timerState?.sessionActive || selected === 'timerSection';
      if (!mini.hidden) {
        mini.textContent = timerState.status + ' · ' + format(Math.floor(timerState.elapsedSeconds || 0));
      }
    }
    function showRoomRoute() {
      reconcileStudyPanels();
      const current = route();
      const collectionKey=progressCollectionRoute(current);
      const next = collectionKey ? 'slStreakPanel' : panels.some(([id]) => id === current) ? current : 'timerSection';
      const view=collectionKey ? current : next;
      if(selectedView&&selectedView!==view)roomScroll?.save(selectedView,window.scrollY);
      prepareProgressCollections();
      const progress=byId('slStreakPanel');
      const previousCollection=progressCollectionRoute(selectedView);
      if(selectedView==='slStreakPanel'&&collectionKey)progressScroll=window.scrollY||0;
      if(progress){
        if(collectionKey)progress.dataset.slPhoneCollectionView=collectionKey;
        else delete progress.dataset.slPhoneCollectionView;
      }
      const collectionNode=collectionKey&&progress?.querySelector('.sl-room-collection[data-collection-key="'+collectionKey+'"]');
      // A bookmarked full collection remains a valid progress route while data loads.
      sectionPending.hidden=Boolean(byId(next));
      for (const [id] of panels) {
        const node = byId(id);
        if (node) node.toggleAttribute('data-sl-phone-inactive', id !== next);
      }
      for (const node of sectionNav.children) {
        if (node.hash === '#' + next) {
          node.setAttribute('aria-current', 'location');
          const left = node.offsetLeft;
          const right = left + node.offsetWidth;
          if (left < sectionNav.scrollLeft) sectionNav.scrollLeft = left;
          else if (right > sectionNav.scrollLeft + sectionNav.clientWidth) sectionNav.scrollLeft = right - sectionNav.clientWidth;
        } else node.removeAttribute('aria-current');
      }
      if (selectedView && selectedView !== view) {
        const restore=previousCollection&&view==='slStreakPanel';
        requestAnimationFrame(() => {
          if(selectedView!==view)return;
          if(restore){
            collectionTrigger?.focus({preventScroll:true});
            window.scrollTo(0,progressScroll);
          }else window.scrollTo(0,roomScroll?.get(view)||0);
        });
        animate(collectionNode||byId(next),collectionKey?1:restore?-1:0);
      }
      selectedView=view;
      window.StudyLabFluidUI?.syncSegments();
      shortcuts.hidden = next !== 'timerSection';
      placeAttendance(next);
      const openedPreparation = selected !== next && next === 'slPreparationPanel';
      selected = next;
      paintMini();
      if (openedPreparation) window.dispatchEvent(new Event('studylab:preparation-open'));
    }
    function switchRoomSection(event) {
      const destination = event.target.closest('a[href^="#"]');
      if (!destination || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if(destination.hash==='#slStreakPanel'&&progressCollectionRoute(route())){
        navigateProgress('slStreakPanel');
        return;
      }
      if (location.hash !== destination.hash) {
        if (embeddedRoom) history.replaceState(history.state, '', destination.hash);
        else history.pushState(history.state, '', destination.hash);
      }
      showRoomRoute();
    }
    sectionNav.addEventListener('click', switchRoomSection);
    if (embeddedRoom) window.StudyLabPhoneOpenRoomSection = id => {
      if (!roomSections.has(id)) return;
      history.replaceState(history.state, '', '#' + id);
      showRoomRoute();
    };
    mini.addEventListener('click', switchRoomSection);
    addEventListener('studylab:study-room-analytics-ready', showRoomRoute);
    addEventListener('hashchange', showRoomRoute);
    addEventListener('popstate', showRoomRoute);
    if (route()) addEventListener('load', () => requestAnimationFrame(() => window.scrollTo(0, 0)), {once: true});
    addEventListener('studylab:study-room-timer', event => {
      timerState = event.detail;
      paintMini();
      paintDailyRank();
    });
    paintDailyRank();
    showRoomRoute();
    if(embeddedRoom){
      // Follow Home's theme while the persistent room is mounted, without
      // changing the independent desktop/tablet room appearance setting.
      try {
        const parentRoot=window.parent.document.documentElement;
        const syncParentTheme=()=>{
          const mode=parentRoot.dataset.themeMode||parentRoot.dataset.theme;
          const effective=parentRoot.dataset.theme;
          if(!['light','dark','system'].includes(mode)||!['light','dark'].includes(effective))return;
          const apply=()=>{
            root.dataset.theme=effective;root.dataset.themeMode=mode;
            document.body.dataset.roomMode=effective;document.body.dataset.roomModeChoice=mode;
            document.dispatchEvent(new CustomEvent('studylab:room-mode-change',{detail:{mode,effective}}));
          };
          if(window.StudyLabThemeMotion)window.StudyLabThemeMotion.run(apply,root.dataset.theme!==effective);
          else apply();
        };
        const themeObserver=new MutationObserver(syncParentTheme);
        themeObserver.observe(parentRoot,{attributes:true,attributeFilter:['data-theme','data-theme-mode']});
        syncParentTheme();
        addEventListener('pagehide',()=>themeObserver.disconnect(),{once:true});
      } catch (_) {}
      const announceReady=()=>{
        // Parent owns the loading animation; don't stack the room boot overlay.
        const notify=()=>{
          root.classList.remove('sl-booting');root.classList.add('sl-page-ready');
          try{window.parent.dispatchEvent(new window.parent.CustomEvent('studylab:phone-room-ready',{detail:{frame:window}}));}catch(_){}
        };
        if(window.StudyLabFirstPaintReady){
          let paintTimer;
          Promise.race([
            Promise.resolve(window.StudyLabFirstPaintReady),
            new Promise(resolve=>{paintTimer=setTimeout(resolve,4000);})
          ]).catch(()=>{}).then(()=>{clearTimeout(paintTimer);notify();});
        } else notify();
      };
      if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',announceReady,{once:true});
      else announceReady();
      bindPhonePageSwipe(() => window.parent.location.hash.startsWith('#phone-room:')
        ? window.parent.location.hash : null, direction => {
        window.parent.location.hash = direction > 0 ? 'study-social' : 'home-overview';
      });
    }
  }
})();
