/* Select the presentation before the page paints. */
(() => {
  'use strict';
  const root = document.documentElement;
  const script = document.currentScript;
  const viewport = document.querySelector('meta[name=viewport]');
  const standalone = script?.hasAttribute('data-sl-layout-standalone');
  const stableShell = script?.hasAttribute('data-sl-layout-stable-shell');
  const home = !standalone && (location.pathname === '/' || /(?:^|\/)index(?:\.html)?\/?$/i.test(location.pathname));
  const room = !standalone && /(?:^|\/)study-room(?:\.html)?\/?$/i.test(location.pathname);
  const embedded = stableShell && !home && new URLSearchParams(location.search).get('phoneEmbed') === '1';
  const previewHost = /^(?:deploy-preview-\d+--studylablk\.netlify\.app|localhost|127\.0\.0\.1)$/.test(location.hostname);
  const previewKey = 'studylab-preview-layout';
  const layouts = ['phone', 'tablet', 'laptop', 'desktop'];
  let override;
  if (previewHost) {
    const view = new URLSearchParams(location.search).get('view');
    override = layouts.includes(view) ? view : null;
    try {
      if (override) sessionStorage.setItem(previewKey, override);
      else if (view !== null) sessionStorage.removeItem(previewKey);
      else {
        const saved = sessionStorage.getItem(previewKey);
        if (layouts.includes(saved)) override = saved;
        else {
          const phone = sessionStorage.getItem('studylab-preview-phone-view') === 'phone';
          const tablet = sessionStorage.getItem('studylab-preview-tablet-view') === 'tablet';
          if (phone !== tablet) override = phone ? 'phone' : 'tablet';
          if (override) sessionStorage.setItem(previewKey, override);
        }
      }
      sessionStorage.removeItem('studylab-preview-phone-view');
      sessionStorage.removeItem('studylab-preview-tablet-view');
    } catch (_) {}
  }

  function measure() {
    return {width: window.innerWidth, height: window.innerHeight};
  }

  function select({width, height}) {
    if (embedded) {
      try {
        if (window.parent !== window && window.parent.document.documentElement.dataset.slPhone) return 'phone';
      } catch (_) {}
    }
    if (override) return override;
    const {userAgent, maxTouchPoints, userAgentData} = navigator;
    const touch = maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
    const shortScreen = Math.min(screen.width, screen.height);
    const phoneHint = /iPhone|iPod|Windows Phone/i.test(userAgent) ||
      (/Android/i.test(userAgent) && (userAgentData?.mobile ?? /\bMobile\b/i.test(userAgent)));
    const tabletHint = /iPad/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) ||
      (/Android/i.test(userAgent) && shortScreen > 600);
    if ((viewport && width > 0 && (width < 600 || (width < 1024 && height > 0 && height <= 500))) ||
        (touch && phoneHint && shortScreen > 0 && shortScreen < 600 && height < 600 && width < 1200)) return 'phone';
    if ((viewport && width >= 600 && (width < 1024 ||
        (width <= 1200 && height >= 600 && height <= 900 && width / height >= 1.3))) ||
        (touch && tabletHint && width < 1440)) return 'tablet';
    return width >= 1600 ? 'desktop' : 'laptop';
  }

  const sheets = new Map();
  // Resource pages can reuse the signed-in session without creating a second
  // client when the shared account runtime is present.
  let phoneClientPromise;
  function getPhoneClient() {
    if (window.StudyLabAccount?.client) return Promise.resolve(window.StudyLabAccount.client);
    if (phoneClientPromise) return phoneClientPromise;
    phoneClientPromise = (async () => {
      if (!window.supabase?.createClient) {
        await new Promise((resolve, reject) => {
          const sdk = document.createElement('script');
          const timeout = setTimeout(() => {sdk.remove(); reject(Error('StudyLab auth library timed out'));}, 10000);
          sdk.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.99.2/dist/umd/supabase.js';
          sdk.async = true;
          sdk.onload = () => {clearTimeout(timeout); resolve();};
          sdk.onerror = () => {clearTimeout(timeout); sdk.remove(); reject(Error('StudyLab auth library unavailable'));};
          document.head.append(sdk);
        });
      }
      return window.StudyLabAccount?.client || window.supabase.createClient(
        'https://zpvatyxdbshjuqgtexzw.supabase.co',
        'sb_publishable_zd8S3PcyicJX6Cgyh0ez8A_sUSTCuiB',
        {auth: {persistSession: true, autoRefreshToken: false, detectSessionInUrl: false}}
      );
    })().catch(() => {phoneClientPromise = null; return null;});
    return phoneClientPromise;
  }

  function loadStyle(file, initial) {
    if (sheets.has(file)) return sheets.get(file);
    const sheet = document.createElement('link');
    const entry = {loaded: false};
    entry.ready = new Promise(resolve => {
      sheet.addEventListener('load', () => {
        entry.loaded = true;
        resolve(true);
      }, {once: true});
      sheet.addEventListener('error', () => {
        sheets.delete(file);
        sheet.remove();
        resolve(false);
      }, {once: true});
    });
    sheets.set(file, entry);
    sheet.rel = 'stylesheet';
    const styleUrl = new URL(script?.src ? '../css/' + file : 'assets/css/' + file, script?.src || document.baseURI);
    // Netlify build fingerprints the layout script together with its dynamic CSS
    // dependencies. All of the selected layout's styles share that revision.
    const revision = script?.src && new URL(script.src).searchParams.get('rev');
    if(revision)styleUrl.searchParams.set('rev',revision);
    sheet.href = styleUrl.href;
    if (initial) sheet.setAttribute('blocking', 'render');
    document.head.append(sheet);
    return entry;
  }

  function loadLayoutStyles(layout, initial) {
    const files = [];
    const phone = layout === 'phone' && !standalone;
    if (phone) files.push('studylab-phone.css?v=46-chat-floating-pill');
    if (phone) files.push('studylab-phone-performance.css?v=phone-perf-v1');
    if (phone && home) files.push('studylab-phone-learn.css?v=4-mobile-all-pages-v1');
    if (phone && room) files.push('studylab-phone-room.css?v=9-music-embed-rebuild');
    if (layout === 'tablet') files.push('studylab-tablet.css?v=6');
    if (home && (phone || layout === 'tablet')) files.push('studylab-phone-social.css?v=7-mobile-social-proto-v1');
    if (home && phone) files.push('studylab-phone-more.css?v=6-mobile-pet-sheet-proto');
    if (home && phone) files.push('studylab-phone-home.css?v=4-home-header-fix');
    return files.map(file => loadStyle(file, initial));
  }

  function apply(layout, initial = false) {
    const previous = root.dataset.slLayout;
    if (layout === previous) return;
    const phone = layout === 'phone' && !standalone;
    root.dataset.slLayout = layout;
    delete root.dataset.slTablet;
    delete root.dataset.slPhone;
    delete root.dataset.slPhonePreview;
    if (layout === 'tablet') root.dataset.slTablet = 'true';
    if (phone) {
      root.dataset.slPhone = 'true';
      if (override === 'phone') root.dataset.slPhonePreview = 'true';
      window.StudyLabPhoneGetClient = getPhoneClient;
      if (initial) root.dataset.slPhoneMounting = 'true';
      if (viewport && !viewport.content.includes('viewport-fit')) viewport.content += ', viewport-fit=cover';
    }
    if (!initial) window.dispatchEvent(new CustomEvent('studylab:layout-change', {detail: {layout, previous}}));
  }

  let size = measure();
  const initialLayout = select(size);
  const initialStyles=loadLayoutStyles(initialLayout, true);
  apply(initialLayout, true);
  if(stableShell){
    // The DOM-ready boundary includes deferred shell scripts and their final
    // synchronous DOM moves. Dynamic styles may still be in flight.
    window.StudyLabLayoutReady=new Promise(resolve=>{
      const settle=()=>Promise.all(initialStyles.map(style=>style.ready)).then(results=>{
        const phone=root.hasAttribute('data-sl-phone');
        const mounted=phone?Boolean(root.dataset.slPhonePage):
          home?(root.hasAttribute('data-sl-desktop-home-dashboard')||root.hasAttribute('data-sl-tablet-home-dashboard')):true;
        root.dataset.slUiReadiness=mounted&&results.every(Boolean)?'ready':'fallback';
        resolve(root.dataset.slUiReadiness);
      });
      if(document.readyState==='loading'||document.readyState==='interactive')document.addEventListener('DOMContentLoaded',settle,{once:true});
      else settle();
    });
  }
  if (root.dataset.slPhoneMounting) {
    // Reveal the original markup if the deferred phone runtime fails to load.
    document.addEventListener('DOMContentLoaded', () => {
      // Managed pages clear this gate together with the first-paint overlay.
      if(!root.hasAttribute('data-sl-first-paint-pending'))requestAnimationFrame(() => {delete root.dataset.slPhoneMounting;});
    }, {once: true});
  }
  let frame;
  let requestedLayout = initialLayout;
  let revision = 0;
  function resize() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      const next = measure();
      const editing = document.activeElement?.matches('input, textarea, select, [contenteditable]:not([contenteditable=false])');
      // Browser chrome and keyboards can change only the height. Keep the prior
      // classification while editing, and reevaluate when the control blurs.
      if (next.width === size.width && editing) return;
      size = next;
      const layout = select(size);
      if (layout === requestedLayout) return;
      requestedLayout = layout;
      const request = ++revision;
      // Home and Study Room currently mount different DOM for phone. Retain
      // the mounted shell and its live iframe, auth, and draft state.
      if (stableShell && ((layout === 'phone') !== (initialLayout === 'phone'))) {
        // Never tear down an active study iframe, auth flow or draft merely
        // because browser chrome, zoom or DevTools changed the viewport.
        // Do not mark an unapplied layout as the requested/current layout.
        requestedLayout=root.dataset.slLayout;
        return;
      }
      if (layout === root.dataset.slLayout) return;
      const styles = loadLayoutStyles(layout, false);
      if (styles.every(style => style.loaded)) {
        apply(layout);
        return;
      }
      // Keep the existing layout while its replacement loads. An older request
      // may finish after another resize and must never override the latest size.
      void Promise.all(styles.map(style => style.ready)).then(loaded => {
        if (request !== revision) return;
        if (loaded.every(Boolean)) apply(layout);
        else requestedLayout = root.dataset.slLayout;
      });
    });
  }
  if (!override && !embedded) {
    window.addEventListener('resize', resize, {passive: true});
    document.addEventListener('focusout', resize);
  }
})();
