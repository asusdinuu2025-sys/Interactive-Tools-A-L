
(function () {
  'use strict';

  // A single release switch for the phone presentation. Device identity is
  // stable when rotating, opening the keyboard, or resizing a desktop window.
  const enabled = true;
  const root = document.documentElement;
  const onPreview = /^deploy-preview-\d+--studylablk\.netlify\.app$/.test(location.hostname) ||
    ['localhost', '127.0.0.1'].includes(location.hostname);
  let forcePhone = false;
  if (onPreview) {
    const view = new URLSearchParams(location.search).get('view');
    const key = 'studylab-preview-phone-view';
    forcePhone = view === 'phone';
    try {
      if (view === 'phone') sessionStorage.setItem(key, 'phone');
      if (view === 'default') sessionStorage.removeItem(key);
      if (view === null) forcePhone = sessionStorage.getItem(key) === 'phone';
    } catch (_) {}
  }
  const ua = navigator.userAgent;
  const phone = /iPhone|iPod|Windows Phone/i.test(ua) ||
    (/Android/i.test(ua) && (navigator.userAgentData?.mobile ?? /\bMobile\b/i.test(ua)));
  const shortSide = Math.min(screen.width, screen.height);
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  if (!enabled || (!forcePhone && (!phone || /iPad/i.test(ua) || shortSide > 600 || !touch))) return;
  if (forcePhone) root.dataset.slPhonePreview = 'true';
  // Resource-only pages do not all load the shared account UI. Reuse a single
  // SDK client on those pages, and never create a second client if the account
  // already owns one. Lazy initialization keeps the phone first paint cheap.
  let phoneClientPromise;
  window.StudyLabPhoneGetClient = function () {
    if (window.StudyLabAccount?.client) return Promise.resolve(window.StudyLabAccount.client);
    if (phoneClientPromise) return phoneClientPromise;
    phoneClientPromise = (async () => {
      if (!window.supabase?.createClient) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          const timeout = setTimeout(() => {script.remove(); reject(Error('StudyLab auth library timed out'));}, 10000);
          script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.99.2/dist/umd/supabase.js';
          script.async = true;
          script.onload = () => {clearTimeout(timeout); resolve();};
          script.onerror = () => {clearTimeout(timeout); script.remove(); reject(Error('StudyLab auth library unavailable'));};
          document.head.append(script);
        });
      }
      if (window.StudyLabAccount?.client) return window.StudyLabAccount.client;
      return window.supabase.createClient(
        'https://zpvatyxdbshjuqgtexzw.supabase.co',
        'sb_publishable_zd8S3PcyicJX6Cgyh0ez8A_sUSTCuiB',
        {auth:{persistSession:true,autoRefreshToken:false,detectSessionInUrl:false}}
      );
    })().catch(() => null);
    return phoneClientPromise;
  };

  root.dataset.slPhone = 'true';
  // Keep the shared desktop markup out of the first phone paint. The phone
  // shell releases this gate after its route and navigation have been mounted.
  root.dataset.slPhoneMounting = 'true';
  const viewport = document.querySelector('meta[name=viewport]');
  if (viewport && !viewport.content.includes('viewport-fit')) viewport.content += ', viewport-fit=cover';
  const styles = ['studylab-phone.css?v=18'];
  if (location.pathname === '/' || /(?:^|\/)index(?:\.html)?\/?$/i.test(location.pathname)) {
    styles.push('studylab-phone-learn.css?v=2', 'studylab-phone-social.css?v=3');
  }
  for (const path of styles) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = 'assets/css/' + path;
    sheet.setAttribute('blocking', 'render');
    document.head.append(sheet);
  }
})();
