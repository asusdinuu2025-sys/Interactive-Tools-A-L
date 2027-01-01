"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = path => fs.readFileSync(path, "utf8");

const room = read("assets/js/study-room.js");
const phonePresence = read("assets/js/study-room-presence.js");
const phoneRoom = read("assets/js/study-room-realtime.js");
const home = read("assets/js/home-panels.js");
const follow = read("assets/js/studylab-follow.js");
const avatar = read("assets/js/studylab-avatar.js");
const plus = read("assets/js/studylab-plus.js");
const xp = read("assets/js/studylab-xp.js");

for (const [name, source] of [["desktop presence", room], ["phone presence", phonePresence]]) {
  assert.match(source, /AWAY_GRACE_MS\s*=\s*90000/, name + " uses 90-second away grace");
  assert.match(source, /PULSE_MS\s*=\s*60000/, name + " uses 60-second heartbeat");
}
assert.match(room, /rankRefreshInterval\s*=\s*setInterval\([\s\S]*?boardVisible[\s\S]*?240000\)/,
  "desktop shared-board fallback is four minutes and visibility-gated");
assert.match(phoneRoom, /rankRefreshInterval\s*=\s*setInterval\([\s\S]*?boardVisible[\s\S]*?240000\)/,
  "phone shared-board fallback is four minutes and visibility-gated");
assert.match(room, /pomodoroRefreshInterval\s*=\s*setInterval\([\s\S]*?60000\)/,
  "desktop Pomodoro state fallback is 60 seconds");
assert.match(phoneRoom, /pomodoroRefreshInterval\s*=\s*setInterval\([\s\S]*?60000\)/,
  "phone Pomodoro state fallback is 60 seconds");
assert.doesNotMatch(room, /setInterval\(refreshAccountData,\s*60000\)/,
  "personal history is no longer polled every minute");
assert.match(room, /historyObserver\.observe\(historyTarget\)/,
  "personal history loads when its panel becomes visible");
assert.match(follow, /CACHE_MS\s*=\s*10\s*\*\s*60\s*\*\s*1000/,
  "follow relationship cache uses ten minutes");
assert.doesNotMatch(follow, /35000/,
  "35-second follow polling is removed");
assert.match(follow, /studylab-follow-invalidations/,
  "follow relationship changes use Realtime invalidation");
assert.match(avatar, /CACHE_MS\s*=\s*20\s*\*\s*60\s*\*\s*1000/,
  "avatar metadata cache uses twenty minutes");
assert.match(avatar, /studylab-avatar-invalidations/,
  "avatar changes use Realtime invalidation");
assert.doesNotMatch(avatar, /setInterval\(/,
  "avatar metadata has no periodic full-card sweep");
assert.match(plus, /until:Date\.now\(\)\+30\*60\*1000/,
  "Plus appearance cache uses thirty minutes");
assert.doesNotMatch(plus, /setInterval\(\(\)=>\{if\(!d\.hidden&&d\.querySelector\("\[data-sl-plus-user\]"\)\)/,
  "Plus appearance no longer has a minute polling loop");
assert.match(xp, /setInterval\(fetchBoard, 240000\)/,
  "XP ranking fallback uses four minutes");
assert.match(xp, /!panel\.getClientRects\(\)\.length/,
  "XP rankings refresh only while their panel is visible");
assert.match(home, /lastStatusCheck < 300000/,
  "platform status is cached for five minutes");
assert.match(home, /study_room_change_signals/,
  "Home leaderboard listens to compact state-change signals");
assert.match(home, /refreshPomodoro\(\);[\s\S]*?60000/,
  "Home Pomodoro refresh uses a 60-second fallback");
console.log("StudyLab request-optimization checks passed.");
