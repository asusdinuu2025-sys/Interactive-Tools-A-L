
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
  root.dataset.slPhone = 'true';
  const viewport = document.querySelector('meta[name=viewport]');
  if (viewport && !viewport.content.includes('viewport-fit')) viewport.content += ', viewport-fit=cover';
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = 'assets/css/studylab-phone.css?v=3';
  sheet.setAttribute('blocking', 'render');
  document.head.append(sheet);
})();
