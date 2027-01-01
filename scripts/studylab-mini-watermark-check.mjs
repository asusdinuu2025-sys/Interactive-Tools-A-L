/* Study Room native doodle layer and redesigned mini timer regression. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
const room=read("study-room.html");
const phoneRoom=read("study-room-phone.html");
const standalone=read("study-room-mini.html");
const roomRuntime=read("assets/js/study-room.js");
const roomCss=read("assets/css/study-room.css");

assert.doesNotMatch(room,/class="slr-room-name-watermark"/,
  "The removed decorative watermark must not return to the redesigned Study Room");
assert.doesNotMatch(room,/class="slr-theme-illustrations"/,
  "Legacy illustrated corner layer must not return to the redesigned Study Room");
assert.match(room,/data-room-doodles="on"/);
assert.match(room,/<div class="sl-doodles-layer" aria-hidden="true"><\/div>/);
assert.match(room,/id="roomDoodlesToggle"/);
assert.match(roomCss,/\.sl-doodles-layer\s*\{/);
assert.match(roomCss,/body\.study-room-page\[data-room-doodles="off"\] \.sl-doodles-layer/);
assert.match(roomRuntime,/const DOODLES_KEY = 'studylab-room-doodles-v1'/);
assert.match(roomRuntime,/doodlesBtn\?\.addEventListener\('click', \(\) => applyDoodles\(body\.dataset\.roomDoodles !== 'on', true\)\)/);

assert.match(room,/study-room\.css\?v=20261231-redesign-v21/);
assert.match(room, /<script\b[^>]*src=["']assets\/js\/(?:study-room|studylab-phone-room)\.js(?:\?v=[^"']*)?["'][^>]*>/,
  "Study Room runtime must remain loaded with its current asset version");
const roomLinkTags = [...room.matchAll(/<link\b[^>]*>/g)].map(match => match[0]);
assert.ok(!roomLinkTags.some(tag => tag.includes("study-room-illustrated-glass.css")),
  "Legacy illustrated CSS must not be loaded by a static link");
assert.ok(!room.includes("interior-neon-glass.css"),
  "Legacy neon CSS must stay out of Study Room");
const phoneThemeGroup = room.slice(
  room.indexOf('window.StudyLabRoomStyleGroup("phone-theme"'),
  room.indexOf('window.StudyLabRoomStyleGroup("phone-details"')
);
assert.ok(phoneThemeGroup.includes("assets/css/study-room-illustrated-glass.css"),
  "Phone-only theme group preserves the legacy illustrated style");
assert.ok(phoneThemeGroup.includes("], true, document.currentScript);"),
  "Legacy illustrated styling is requested only by the phone layout group");
assert.ok(!roomLinkTags.some(tag => tag.includes("assets/css/study-room.css")),
  "Redesigned Study Room CSS must not be loaded by a static link");
const redesignGroup = room.slice(room.indexOf('window.StudyLabRoomStyleGroup("redesign"'));
assert.ok(redesignGroup.includes("assets/css/study-room.css?v=20261231-redesign-v21"));
assert.ok(redesignGroup.includes("], false, document.currentScript);"),
  "Redesigned Study Room CSS is requested only outside phone layouts");

/* PR #207 must leave phones on the complete pre-redesign Study Room page. */
const layoutLoader=room.indexOf("studylab-layout.js");
const phoneRedirect=room.indexOf("new URL('study-room-phone.html'");
assert.ok(layoutLoader>=0&&phoneRedirect>layoutLoader,
  "Phone routing must run after the shared device classifier");
assert.match(room,/if \(!document\.documentElement\.hasAttribute\('data-sl-phone'\)\) return;/,
  "Only the phone device class may enter the legacy phone route");
assert.match(room,/phonePage\.search = window\.location\.search/);
assert.match(room,/phonePage\.hash = window\.location\.hash/);
assert.match(room,/window\.location\.replace\(phonePage\.href\)/);
assert.match(phoneRoom,/study-room-phone-core\.css/,
  "Phone route must use the pre-redesign Study Room core styles");
assert.match(phoneRoom,/assets\/js\/study-room-realtime\.js/,
  "Phone route must keep the pre-redesign Study Room runtime");
assert.match(phoneRoom,/assets\/js\/studylab-phone-legacy\.js/,
  "Phone route must keep the pre-redesign phone shell runtime");
assert.doesNotMatch(phoneRoom,/assets\/css\/study-room\.css/,
  "Phone route must not load the PR #207 redesigned stylesheet");
assert.doesNotMatch(phoneRoom,/assets\/js\/study-room\.js/,
  "Phone route must not load the PR #207 consolidated runtime");
for(const asset of [
  "studylab-preparation-phone-legacy.css",
  "studylab-workspace-phone-legacy.css",
  "study-room-music-phone-legacy.css",
  "studylab-preparation-phone-legacy.js",
  "studylab-workspace-phone-legacy.js",
  "study-room-music-phone-legacy.js"
]){
  assert.ok(phoneRoom.includes(asset),"Phone route must pin legacy support asset: "+asset);
}

const themes=["charcoal","mint","midnight-blue","pinky","forest-green","lavender","warm-sand","ocean"];
for(const theme of themes){
  assert.ok(room.includes('data-room-theme-choice="'+theme+'"'),
    "Study Room theme choice missing: "+theme);
  assert.ok(standalone.includes('html[data-room-theme="'+theme+'"]'),
    "Standalone mini timer theme missing: "+theme);
  assert.ok(roomRuntime.includes("'"+theme+"'"),
    "Study Room runtime theme token missing: "+theme);
}
const styleStart=standalone.indexOf("<style>");
const styleEnd=standalone.indexOf("</style>",styleStart);
const bodyStart=standalone.indexOf('<body class="sl-mini-window">');
assert.ok(styleStart>=0&&styleEnd>styleStart&&styleEnd<bodyStart,
  "Standalone mini timer must contain its complete CSS before body paint");
assert.match(standalone,/html\[data-room-theme="midnight-blue"\]\s*\{\s*--sl-bg-base:\s*#070d1f;/);
assert.match(standalone,/html\[data-room-theme="ocean"\]\s*\{/);
assert.ok(standalone.indexOf("function apply()")<bodyStart,
  "Standalone theme hydration must run before body paint");
assert.ok(standalone.includes("root.dataset.roomTheme = theme;"));
assert.ok(standalone.includes("root.dataset.roomMode = effective;"));
assert.ok(standalone.includes('src="assets/js/study-room-mini-standalone.js?v=20261103-target-away-v1-plus-9"'),
  "Standalone timer heartbeat script must remain loaded");

const pipOpen=roomRuntime.indexOf("async function openPictureInPicture()");
const pipStyle=roomRuntime.indexOf("doc.head.append(style);",pipOpen);
const pipMarkup=roomRuntime.indexOf("doc.body.innerHTML =",pipOpen);
assert.ok(roomRuntime.includes("const PIP_CSS = `"),"Inline Picture-in-Picture stylesheet missing");
assert.ok(pipOpen>=0&&pipStyle>pipOpen&&pipMarkup>pipStyle,
  "Picture-in-Picture styles must be installed before timer markup");
assert.ok(roomRuntime.includes("window.StudyRoomPresenceController?.addWindow(pipWindow)"),
  "Picture-in-Picture presence tracking must remain active");
assert.ok(roomRuntime.includes("api.getState()"),
  "Mini timer must continue using the authoritative room state");

console.log("Study Room native doodles and redesigned mini timer checks passed.");
