/* Shared viewport selection, resize and preview overrides without network or browser dependencies. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const script = fs.readFileSync('assets/js/studylab-layout.js', 'utf8');
const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0';
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile/15E148';
const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18 Safari/605.1.15';

function start({w, h, ua = desktop, touch = 0, screenWidth = 1920, screenHeight = 1080,
  host = 'studylablk.netlify.app', query = '', hasMeta = true, storage = new Map(), standalone = false,
  stable = false, path = '/index.html', deferStyles = false}) {
  const root = {dataset: {}, hasAttribute(name) {
    const key = name.replace(/^data-/, '').replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    return Object.prototype.hasOwnProperty.call(this.dataset, key);
  }};
  const links = [];
  const pendingStyles = new Map();
  const events = [];
  const windowHandlers = new Map();
  const documentHandlers = new Map();
  const viewport = {content: 'width=device-width, initial-scale=1'};
  let callback;
  const window = {
    innerWidth: w, innerHeight: h,
    addEventListener: (type, fn) => windowHandlers.set(type, fn),
    dispatchEvent: event => events.push(event.detail)
  };
  const document = {
    documentElement: root,
    currentScript: {
      src: 'https://' + host + '/assets/js/studylab-layout.js',
      hasAttribute: name => name === 'data-sl-layout-stable-shell' ? stable : standalone
    },
    head: {append(node) {
      links.push(node.href);
      if (deferStyles) pendingStyles.set(new URL(node.href).pathname.split('/').pop(), node);
      else node.load();
    }},
    createElement: () => ({setAttribute() {}, addEventListener(name, listener) {this[name] = listener;}, remove() {}}),
    querySelector: () => hasMeta ? viewport : null,
    addEventListener: (type, fn) => documentHandlers.set(type, fn)
  };
  vm.runInNewContext(script, {
    document, window, navigator: {userAgent: ua, maxTouchPoints: touch},
    location: {hostname: host, search: query, pathname: path},
    screen: {width: screenWidth, height: screenHeight},
    matchMedia: () => ({matches: touch > 0}),
    requestAnimationFrame(fn) { callback = fn; return 1; },
    CustomEvent: class { constructor(type, options) { this.detail = options.detail; } },
    sessionStorage: {getItem: k => storage.get(k) || null,
      setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k)},
    URL, URLSearchParams
  });
  function resize(width, height, editing = false) {
    window.innerWidth = width;
    window.innerHeight = height;
    document.activeElement = {matches: () => editing};
    windowHandlers.get('resize')?.();
    callback?.();
    callback = null;
  }
  return {root, links, events, resize,
    settle(file, event = 'load') {pendingStyles.get(file)[event]();}};
}

const pick = options => start(options).root.dataset.slLayout;
for (const [w, h, expected] of [
  [320, 640, 'phone'], [390, 844, 'phone'], [844, 390, 'phone'], [599, 900, 'phone'],
  [600, 900, 'tablet'], [820, 1180, 'tablet'], [1023, 800, 'tablet'], [1180, 820, 'tablet'],
  [1201, 820, 'laptop'], [1366, 768, 'laptop'], [1599, 1080, 'laptop'],
  [1600, 1080, 'desktop'], [1920, 1080, 'desktop']
]) assert.equal(pick({w, h}), expected, w + 'x' + h);

assert.equal(pick({w: 844, h: 390, ua: iphone, touch: 5, screenWidth: 390, screenHeight: 844}), 'phone');
assert.equal(pick({w: 1180, h: 820, ua: ipad, touch: 5, screenWidth: 820, screenHeight: 1180}), 'tablet');
assert.equal(pick({w: 980, h: 1200, hasMeta: false}), 'laptop');
const context = {w: 390, h: 844, host: 'deploy-preview-139--studylablk.netlify.app', storage: new Map()};
assert.equal(pick({...context, query: '?view=tablet'}), 'tablet');
assert.equal(pick({...context, query: '?view=phone'}), 'phone');
assert.equal(pick({...context, w: 1920}), 'phone');
assert.equal(pick({...context, w: 1920, query: '?view=default'}), 'desktop');
assert.equal(pick({...context, w: 1920}), 'desktop');
assert.equal(pick({...context, host: 'studylablk.netlify.app', query: '?view=tablet'}), 'phone');

const standalone = start({w: 390, h: 844, standalone: true});
assert.equal(standalone.root.dataset.slLayout, 'phone');
assert.equal(standalone.root.dataset.slPhone, undefined);
assert.equal(standalone.links.length, 0);
standalone.resize(820, 1180);
assert.equal(standalone.root.dataset.slTablet, 'true');
assert.equal(standalone.links.filter(href => href.includes('studylab-tablet.css')).length, 1);

const responsive = start({w: 820, h: 1180});
responsive.resize(820, 400, true);
assert.equal(responsive.root.dataset.slLayout, 'tablet', 'keyboard should not switch layout');
responsive.resize(390, 844);
assert.equal(responsive.root.dataset.slPhone, 'true');
assert.equal(responsive.root.dataset.slTablet, undefined);
responsive.resize(1366, 768);
assert.equal(responsive.root.dataset.slPhone, undefined);
responsive.resize(820, 1180);
assert.equal(responsive.root.dataset.slTablet, 'true');
assert.equal(responsive.links.filter(href => href.includes('studylab-tablet.css')).length, 1);
assert.deepEqual(responsive.events.map(event => event.layout), ['phone', 'laptop', 'tablet']);

const mountedPhone = start({w: 390, h: 844, stable: true});
mountedPhone.resize(844, 390);
mountedPhone.resize(1366, 768);
assert.equal(mountedPhone.root.dataset.slPhone, 'true', 'keep mounted Home/Room phone state');
const mountedWide = start({w: 1366, h: 768, stable: true});
mountedWide.resize(820, 1180);
mountedWide.resize(390, 844);
assert.equal(mountedWide.root.dataset.slTablet, 'true', 'retain shared Home/Room DOM');
async function checkDelayedStyles() {
  const page = start({w: 1366, h: 768, path: '/maths.html', deferStyles: true});
  page.resize(820, 1180);
  assert.equal(page.root.dataset.slLayout, 'laptop', 'keep the existing layout until CSS arrives');
  page.resize(390, 844);
  page.settle('studylab-tablet.css');
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(page.events.length, 0, 'ignore styles that loaded for an earlier viewport');
  page.settle('studylab-phone.css', 'error');
  page.settle('studylab-phone-performance.css');
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(page.root.dataset.slLayout, 'laptop', 'keep the existing layout on CSS failure');
  page.resize(391, 844);
  page.settle('studylab-phone.css');
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(page.root.dataset.slLayout, 'phone');
  assert.equal(page.links.filter(href => href.includes('studylab-phone.css')).length, 2);
  assert.deepEqual(page.events.map(event => event.layout), ['phone']);
}

checkDelayedStyles().then(() => {
  console.log('PASS: viewport families, keyboard guard, preview persistence and delayed layout CSS');
}).catch(error => {console.error(error); process.exitCode = 1;});
