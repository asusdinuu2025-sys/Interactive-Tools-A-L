
(function () {
  'use strict';

  // A single release switch for the phone presentation. Device identity is
  // stable when rotating, opening the keyboard, or resizing a desktop window.
  const enabled = true;
  const ua = navigator.userAgent;
  const phone = /iPhone|iPod|Windows Phone/i.test(ua) ||
    (/Android/i.test(ua) && (navigator.userAgentData?.mobile ?? /\bMobile\b/i.test(ua)));
  const shortSide = Math.min(screen.width, screen.height);
  if (!enabled || !phone || /iPad/i.test(ua) || shortSide > 600 ||
      !(navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches)) return;

  const root = document.documentElement;
  root.dataset.slPhone = 'true';
  const viewport = document.querySelector('meta[name=viewport]');
  if (viewport && !viewport.content.includes('viewport-fit')) viewport.content += ', viewport-fit=cover';
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = 'assets/css/studylab-phone.css?v=1';
  sheet.setAttribute('blocking', 'render');
  document.head.append(sheet);
})();
