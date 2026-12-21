/* StudyLab seasonal snowfall: active in Sri Lanka from Dec 21 through Dec 27, 2026. */
(() => {
  'use strict';

  const TIME_ZONE = 'Asia/Colombo';
  const START = '2026-12-21';
  const END = '2026-12-27';

  function sriLankaDate() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const part = type => parts.find(item => item.type === type)?.value || '';
    return part('year') + '-' + part('month') + '-' + part('day');
  }

  const today = sriLankaDate();
  if (today < START || today > END) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const root = document.documentElement;
  if (root.dataset.slSnowMounted === '1') return;
  root.dataset.slSnowMounted = '1';

  const style = document.createElement('style');
  style.id = 'sl-seasonal-snow-style';
  style.textContent = `
    #sl-seasonal-snow {
      position: fixed;
      inset: 0;
      z-index: 9998;
      overflow: hidden;
      pointer-events: none;
      contain: strict;
      opacity: .78;
    }
    #sl-seasonal-snow .sl-snowflake {
      position: absolute;
      top: -12px;
      left: var(--snow-left);
      width: var(--snow-size);
      height: var(--snow-size);
      color: rgba(255,255,255,.96);
      font-family: system-ui, sans-serif;
      font-size: var(--snow-size);
      font-style: normal;
      line-height: 1;
      text-shadow: 0 0 7px rgba(210,235,255,.75);
      opacity: var(--snow-opacity);
      transform: translate3d(0,0,0);
      animation: sl-snow-fall var(--snow-duration) linear var(--snow-delay) infinite;
      will-change: transform;
    }
    @keyframes sl-snow-fall {
      0% { transform: translate3d(0,-12px,0); }
      50% { transform: translate3d(var(--snow-drift),50vh,0); }
      100% { transform: translate3d(var(--snow-drift-end),110vh,0); }
    }
    @media (max-width: 600px) {
      #sl-seasonal-snow { opacity: .62; }
    }
    @media (prefers-reduced-motion: reduce) {
      #sl-seasonal-snow { display: none !important; }
    }
  `;
  document.head.appendChild(style);

  const layer = document.createElement('div');
  layer.id = 'sl-seasonal-snow';
  layer.setAttribute('aria-hidden', 'true');

  const count = window.matchMedia?.('(max-width: 600px)').matches ? 20 : 32;
  const fragment = document.createDocumentFragment();

  // Keep a natural mix: 70% tiny snow specks, 20% medium flakes, 10% larger ❄️.
  const particleTypes = [
    ...Array(Math.round(count * 0.7)).fill('tiny'),
    ...Array(Math.round(count * 0.2)).fill('medium'),
    ...Array(count - Math.round(count * 0.7) - Math.round(count * 0.2)).fill('large')
  ];
  for (let i = particleTypes.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [particleTypes[i], particleTypes[j]] = [particleTypes[j], particleTypes[i]];
  }

  particleTypes.forEach(type => {
    const flake = document.createElement('i');
    flake.className = 'sl-snowflake';
    if (type === 'tiny') {
      flake.textContent = '*';
      flake.style.setProperty('--snow-size', (4 + Math.random() * 3).toFixed(1) + 'px');
      flake.style.setProperty('--snow-opacity', (0.35 + Math.random() * 0.35).toFixed(2));
    } else if (type === 'medium') {
      flake.textContent = 'o';
      flake.style.setProperty('--snow-size', (7 + Math.random() * 3).toFixed(1) + 'px');
      flake.style.setProperty('--snow-opacity', (0.45 + Math.random() * 0.35).toFixed(2));
    } else {
      flake.textContent = '❄️';
      flake.style.setProperty('--snow-size', (23 + Math.random() * 7).toFixed(1) + 'px');
      flake.style.setProperty('--snow-opacity', (0.82 + Math.random() * 0.18).toFixed(2));
    }
    flake.style.setProperty('--snow-left', (Math.random() * 100).toFixed(2) + '%');
    flake.style.setProperty('--snow-duration', (type === 'large' ? 16 + Math.random() * 9 : 10 + Math.random() * 13).toFixed(1) + 's');
    flake.style.setProperty('--snow-delay', (-Math.random() * 22).toFixed(1) + 's');
    const drift = (Math.random() - 0.5) * 54;
    flake.style.setProperty('--snow-drift', drift.toFixed(1) + 'px');
    flake.style.setProperty('--snow-drift-end', (drift * -0.45).toFixed(1) + 'px');
    fragment.appendChild(flake);
  });
  layer.appendChild(fragment);
  (document.body || document.documentElement).appendChild(layer);
})();
