const assert = require('node:assert/strict');
const fs = require('node:fs');
const {JSDOM} = require('jsdom');

const read = path => fs.readFileSync(path, 'utf8');
const boot = read('assets/js/page-boot.js');
const layout = read('assets/js/studylab-layout.js');
const css = read('assets/css/studylab-phone-performance.css');
const phoneCss = read('assets/css/studylab-phone.css');

// The mobile shell has its own stylesheet/mount readiness gate. The global
// boot script must not add a second wait for account/CMS network hydration.
{
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url: 'https://studylablk.netlify.app/',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const {window} = dom;
  const timers = new Map();
  const frames = [];
  let next = 0;
  window.matchMedia = () => ({matches: false});
  window.setTimeout = (fn, ms) => { timers.set(++next, {fn, ms}); return next; };
  window.clearTimeout = id => timers.delete(id);
  window.requestAnimationFrame = fn => { frames.push(fn); return ++next; };
  window.cancelAnimationFrame = () => {};
  const root = window.document.documentElement;
  root.setAttribute('data-sl-phone', 'true');
  root.setAttribute('data-sl-first-paint-pending', '');
  window.StudyLabAccount = {startup: new Promise(() => {})};
  window.StudyLabContentReady = new Promise(() => {});
  window.eval(boot);
  window.document.dispatchEvent(new window.Event('DOMContentLoaded'));
  for (const [id, timer] of [...timers]) {
    if (timer.ms === 0) { timers.delete(id); timer.fn(); }
  }
  while (frames.length) frames.shift()(16);
  assert(!root.classList.contains('sl-booting'),
    'phone must not wait for optional account/CMS promises after DOMContentLoaded');
  assert(root.hasAttribute('data-sl-first-paint-pending'),
    'the independent phone shell/style gate must still protect first paint');
  dom.window.close();
}

// The extra rendering stylesheet is requested only for phone layouts, and
// every selector is rooted at data-sl-phone to isolate tablet/desktop.
assert.match(layout, /if \(phone\) files\.push\('studylab-phone-performance\.css/);
assert.match(css, /html\[data-sl-phone\]/);
assert.match(css, /content-visibility:\s*auto/);
assert.match(css, /contain-intrinsic-size:\s*auto\s+88px/);
assert.match(css, /prefers-reduced-transparency:\s*reduce/);
assert.match(css, /prefers-reduced-motion:\s*reduce/);
assert.doesNotMatch(css, /html:not\(\[data-sl-phone\]\)/);
assert.match(phoneCss, /--ph-nav:\\s*calc\\(86px \\+ env\\(safe-area-inset-bottom\\)\\)/);
assert.match(phoneCss, /width: min\\(440px, calc\\(100vw - 24px\\)\\)/);
assert.match(phoneCss, /border-radius: 999px/);
console.log('PASS: phone-only first-paint handoff, floating dock clearance and off-screen row rendering optimizations.');
