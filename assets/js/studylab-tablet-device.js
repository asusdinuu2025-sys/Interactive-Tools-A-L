/* Select the tablet appearance by device, independent of window size or rotation. */
(() => {
  'use strict';
  const root = document.documentElement;
  const host = location.hostname;
  const preview = /^deploy-preview-\d+--studylablk\.netlify\.app$/.test(host) ||
    ['localhost', '127.0.0.1'].includes(host);
  const view = preview ? new URLSearchParams(location.search).get('view') : null;
  const previewKey = 'studylab-preview-tablet-view';
  let forceTablet = view === 'tablet';
  if (preview) {
    try {
      if (forceTablet) {
        sessionStorage.setItem(previewKey, 'tablet');
        sessionStorage.removeItem('studylab-preview-phone-view');
      } else if (view) {
        sessionStorage.removeItem(previewKey);
      } else {
        forceTablet = sessionStorage.getItem(previewKey) === 'tablet';
      }
    } catch (_) {}
  }

  const {userAgent, maxTouchPoints} = navigator;
  const shortSide = Math.min(screen.width, screen.height);
  const iPad = /iPad/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  const androidTablet = /Android/i.test(userAgent) && shortSide > 600;
  const touch = maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
  if (!forceTablet && !(touch && (iPad || androidTablet))) return;
  if (preview && view === 'phone') return;

  const styles = ['studylab-tablet.css?v=3'];
  if (location.pathname === '/' || /(?:^|\/)index(?:\.html)?\/?$/i.test(location.pathname)) {
    styles.push('studylab-phone-social.css?v=4');
  }
  const scriptURL = document.currentScript.src;
  root.dataset.slTablet = 'true';
  for (const style of styles) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = new URL('../css/' + style, scriptURL).href;
    sheet.setAttribute('blocking', 'render');
    document.head.append(sheet);
  }
})();
