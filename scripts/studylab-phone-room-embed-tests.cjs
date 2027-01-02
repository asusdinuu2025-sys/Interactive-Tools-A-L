/* Regression coverage for the mobile Study Room iframe readiness contract. */
const assert = require('node:assert/strict');
const fs = require('node:fs');

const phone = fs.readFileSync('assets/js/studylab-phone.js', 'utf8');
const room = fs.readFileSync('study-room.html', 'utf8');
const home = fs.readFileSync('index.html', 'utf8');

assert.match(phone, /await Promise\.race\(\[\s*Promise\.resolve\(account\?\.startup\)/,
  'Mobile entry must wait for account startup with a bounded recovery path.');
assert.doesNotMatch(phone, /frameReady\s*=\s*true;\s*roomWait\.hidden\s*=\s*true;\s*frame\.hidden\s*=\s*false/,
  'A timeout must never mark an unrendered iframe as ready.');
assert.match(phone, /await frameWindow\.StudyLabLayoutReady/,
  'The parent must wait for the child layout and mobile stylesheets.');
assert.match(phone, /studylab:phone-room-ready/,
  'The parent must listen for the child readiness handshake.');
assert.match(phone, /new window\.parent\.CustomEvent\(\s*'studylab:phone-room-ready'/,
  'The embedded child must explicitly notify its parent after readiness.');
assert.doesNotMatch(room, /sl-mobile-loader-failsafe/,
  'The child page must not hide the loading state on an arbitrary timer.');
assert.match(room, /studylab-phone\.js\?v=20270102-room-unstick-v2/,
  'The embedded mobile Study Room must not keep a stale cached phone runtime.');
assert.match(home, /studylab-phone\.js\?v=20270102-room-unstick-v2/,
  'Home and embedded Study Room must use the same current phone runtime.');
assert.match(phone, /node\._slReadyTimeout = setTimeout/,
  'A real failure timeout must recover instead of leaving an endless loader.');
const styleScripts = [...room.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).filter(source => source.includes('StudyLabRoomStyleGroup('));
assert.equal(styleScripts.length, 4,
  'The Study Room must register four device-specific style groups.');
assert.ok(styleScripts.some(source => source.includes('study-room-phone-core.css')));
assert.ok(styleScripts.some(source => source.includes('study-room-illustrated-glass.css')));
assert.ok(styleScripts.some(source => source.includes('study-room-mini-glass.css')));
assert.ok(styleScripts.some(source => source.includes('study-room.css?v=')));
assert.doesNotMatch(room, /<link\b[^>]*href=["']assets\/css\/study-room\.css\?v=/,
  'The full redesigned stylesheet must not be statically loaded on phones.');

console.log('Mobile Study Room iframe readiness and device-specific stylesheet checks passed.');
