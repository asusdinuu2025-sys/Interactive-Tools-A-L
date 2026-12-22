/* StudyLab annual seasonal snowfall.
   Runs December 21-28 in Sri Lanka time, every year. */
(() => {
  'use strict';
  const TIME_ZONE = 'Asia/Colombo';
  const START = '12-21';
  const END = '12-28';

  function sriLankaMonthDay() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE, month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const part = type => parts.find(item => item.type === type)?.value || '';
    return part('month') + '-' + part('day');
  }

  const today = sriLankaMonthDay();
  if (today < START || today > END) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const root = document.documentElement;
  const phone = window.matchMedia?.('(max-width: 600px)').matches;
  const tablet = !phone && window.matchMedia?.('(max-width: 1024px)').matches;
  const compact = phone || tablet;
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
      pointer-events: none !important;
      user-select: none;
      opacity: .78;
      isolation: isolate;
      contain: strict;
    }
    #sl-seasonal-snow.sl-snow-compact {
      width: 100%;
      height: 100vh;
      height: 100dvh;
      contain: layout style paint;
    }
    #sl-seasonal-snow, #sl-seasonal-snow * { pointer-events: none !important; }
    #sl-seasonal-snow .sl-snowflake {
      position: absolute;
      top: -32px;
      left: var(--snow-left);
      display: block;
      width: var(--snow-size);
      height: var(--snow-size);
      color: rgba(255,255,255,.96);
      font-family: system-ui, sans-serif;
      font-size: var(--snow-size);
      font-style: normal;
      font-weight: 400;
      line-height: 1;
      text-align: center;
      opacity: var(--snow-opacity);
      transform: translate3d(0,-32px,0);
      animation: sl-snow-fall var(--snow-duration) linear var(--snow-delay) infinite;
      pointer-events: none !important;
      will-change: transform;
    }
    #sl-seasonal-snow .sl-snowflake--tiny,
    #sl-seasonal-snow .sl-snowflake--medium { text-shadow: 0 0 7px rgba(210,235,255,.75); }
    #sl-seasonal-snow .sl-snowflake--large { text-shadow: none; }
    @keyframes sl-snow-fall {
      0% { transform: translate3d(0,-32px,0); }
      50% { transform: translate3d(var(--snow-drift),50vh,0); }
      100% { transform: translate3d(var(--snow-drift-end),110vh,0); }
    }
    @media (max-width: 600px) { #sl-seasonal-snow { opacity: .68; } }
    @media (prefers-reduced-motion: reduce) { #sl-seasonal-snow { display: none !important; } }
  `;
  document.head.appendChild(style);

  const layer = document.createElement('div');
  layer.id = 'sl-seasonal-snow';
  layer.setAttribute('aria-hidden', 'true');
  layer.inert = true;
  layer.style.setProperty('pointer-events', 'none', 'important');

  const count = phone ? 30 : tablet ? 42 : 64;
  const tinyCount = Math.round(count * 0.7);
  const mediumCount = Math.round(count * 0.2);
  const largeCount = count - tinyCount - mediumCount;
  const particleTypes = [
    ...Array(tinyCount).fill('tiny'),
    ...Array(mediumCount).fill('medium'),
    ...Array(largeCount).fill('large')
  ];
  const fragment = document.createDocumentFragment();

  for (let i = particleTypes.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [particleTypes[i], particleTypes[j]] = [particleTypes[j], particleTypes[i]];
  }

  particleTypes.forEach(type => {
    const flake = document.createElement('i');
    flake.className = 'sl-snowflake sl-snowflake--' + type;
    flake.textContent = type === 'tiny' ? '*' : '❄️';
    if (type === 'tiny') {
      flake.style.setProperty('--snow-size', (4 + Math.random() * 3).toFixed(1) + 'px');
      flake.style.setProperty('--snow-opacity', (0.35 + Math.random() * 0.35).toFixed(2));
    } else if (type === 'medium') {
      flake.style.setProperty('--snow-size', (11 + Math.random() * 4).toFixed(1) + 'px');
      flake.style.setProperty('--snow-opacity', (0.45 + Math.random() * 0.35).toFixed(2));
    } else {
      flake.style.setProperty('--snow-size', (23 + Math.random() * 7).toFixed(1) + 'px');
      flake.style.setProperty('--snow-opacity', (0.72 + Math.random() * 0.2).toFixed(2));
    }
    flake.style.setProperty('pointer-events', 'none', 'important');
    flake.style.setProperty('--snow-left', (Math.random() * 100).toFixed(2) + '%');
    flake.style.setProperty('--snow-duration', (type === 'large' ? 16 + Math.random() * 9 : 10 + Math.random() * 13).toFixed(1) + 's');
    flake.style.setProperty('--snow-delay', (-Math.random() * 22).toFixed(1) + 's');
    const drift = (Math.random() - 0.5) * (phone ? 36 : 54);
    flake.style.setProperty('--snow-drift', drift.toFixed(1) + 'px');
    flake.style.setProperty('--snow-drift-end', (drift * -0.45).toFixed(1) + 'px');
    fragment.appendChild(flake);
  });

  layer.appendChild(fragment);
  if (compact) {
    layer.classList.add('sl-snow-compact');
    // Keep the touch-layout overlay outside wrappers that may transform or clip it.
    root.appendChild(layer);
    const updateViewportHeight = () => {
      if (window.visualViewport) layer.style.height = Math.ceil(window.visualViewport.height) + 'px';
    };
    window.visualViewport?.addEventListener('resize', updateViewportHeight, { passive: true });
    window.addEventListener('pagehide', () => {
      window.visualViewport?.removeEventListener('resize', updateViewportHeight);
    }, { once: true });
    updateViewportHeight();
  } else {
    // Never mount the full-screen visual layer beside the document's controls.
    // Wait for <body> so the layer remains a passive decoration in the page tree.
    const mountDesktopLayer = () => {
      if (document.body && !layer.isConnected) document.body.appendChild(layer);
    };
    if (document.body) mountDesktopLayer();
    else document.addEventListener('DOMContentLoaded', mountDesktopLayer, { once: true });
  }
})();
