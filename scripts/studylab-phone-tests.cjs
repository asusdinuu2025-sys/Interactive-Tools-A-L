
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

const deviceScript = readFileSync('assets/js/studylab-phone-device.js', 'utf8');
const shellScript = readFileSync('assets/js/studylab-phone.js', 'utf8');
const feedScript = readFileSync('assets/js/feed-drawer.js', 'utf8');
const home = readFileSync('index.html', 'utf8');

function fixture({ua, width, height, touch, hash = ''}) {
  const dom = new JSDOM(home, {
    url: 'https://studylab.invalid/index.html' + hash,
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const {window} = dom;
  Object.defineProperties(window.navigator, {
    userAgent: {value: ua},
    maxTouchPoints: {value: touch ? 5 : 0}
  });
  Object.defineProperties(window.screen, {width: {value: width}, height: {value: height}});
  window.matchMedia = () => ({matches: false});
  window.scrollTo = () => {};
  window.eval(deviceScript);
  return dom;
}

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile/15E148';
const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0.0.0 Mobile Safari/537.36';
const ipad = 'Mozilla/5.0 (iPad; CPU OS 18_4 like Mac OS X) Mobile/15E148';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18 Safari/605.1.15';
const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0';
for (const [ua, width, height, touch, expected] of [
  [iphone, 320, 640, true, true],
  [iphone, 844, 390, true, true],
  [android, 430, 932, true, true],
  [android, 430, 932, false, false],
  [android, 800, 1280, true, false],
  [ipad, 768, 1024, true, false],
  [mac, 1180, 820, true, false],
  [desktop, 390, 844, false, false],
  [desktop, 390, 844, true, false],
  [desktop, 1440, 900, false, false]
]) {
  const dom = fixture({ua, width, height, touch});
  const {document} = dom.window;
  assert.equal(document.documentElement.hasAttribute('data-sl-phone'), expected);
  assert.equal(Boolean(document.querySelector('link[href*="studylab-phone.css"]')), expected);
  if (!expected) {
    const sidebar = document.getElementById('studyLabHomeNavigation');
    dom.window.eval(shellScript);
    assert.equal(document.getElementById('studyLabHomeNavigation'), sidebar);
    assert.equal(document.querySelector('.sl-phone-nav'), null);
  }
  dom.window.close();
}

const dom = fixture({ua: iphone, width: 390, height: 844, touch: true, hash: '#learn'});
const {window} = dom;
const {document} = window;
const launcher = document.getElementById('live-study-room-section');
const advertise = document.querySelector('[data-advertiser-launch]');
window.eval(shellScript);
window.eval(feedScript);

function navigate(hash) {
  window.history.replaceState(null, '', '#' + hash);
  window.dispatchEvent(new window.HashChangeEvent('hashchange'));
}

assert.equal(document.getElementById('studyLabHomeNavigation'), null);
assert.equal(document.querySelectorAll('.sl-phone-nav').length, 1);
assert.deepEqual([...document.querySelector('.sl-phone-nav').children].map(link => link.textContent),
  ['Home', 'Learn', 'Study', 'Social', 'More']);
assert.equal(document.getElementById('live-study-room-section'), launcher);
assert.equal(document.querySelector('#phone-more [data-advertiser-launch]'), advertise);
assert.equal(document.querySelectorAll('.sl-feed-panel').length, 1);
assert.equal(document.querySelector('.sl-feed-floating-shortcut'), null);
assert.equal(document.documentElement.dataset.slPhoneView, 'learn');
navigate('study-social');
assert.equal(document.querySelector('.sl-feed-panel').getAttribute('aria-hidden'), 'false');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent, 'Social');
navigate('phone-more');
assert.equal(document.querySelector('.sl-feed-panel').getAttribute('aria-hidden'), 'true');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent, 'More');
dom.window.close();

console.log('PASS: phone-only device selection, unchanged desktop DOM, single phone navigation, shared controls and Social route.');
