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

const roomLinkTags = [...room.matchAll(/<link\b[^>]*>/g)].map(match => match[0]);
assert.ok(room.includes("assets/css/study-room.css?v="),
  "Redesigned Study Room core stylesheet missing");
assert.ok(room.includes("assets/js/study-room.js?v="),
  "Desktop Study Room runtime missing");
assert.ok(room.includes("assets/js/studylab-phone-room.js?v="),
  "Dedicated phone Study Room runtime missing");
const styleRegistrationScripts = [...room.matchAll(/<script\\b[^>]*>([\\s\\S]*?)<\\/script>/g)]
  .map(match => match[1]).filter(source => source.includes('StudyLabRoomStyleGroup('));
assert.equal(styleRegistrationScripts.length,4,
  "Four device-specific Study Room style groups must be registered");
assert.ok(styleRegistrationScripts.some(source => source.includes("study-room.css?v=")),
  "Redesigned Study Room CSS must be registered for tablet/laptop/desktop");
assert.ok(redesignStyleGroup,
  "Redesigned Study Room CSS must be registered for tablet/laptop/desktop");
assert.ok(!roomLinkTags.some(tag => tag.includes("assets/css/study-room.css")),
  "Redesigned Study Room CSS must not load unconditionally on phones");
assert.ok(!roomLinkTags.some(tag => tag.includes("study-room-illustrated-glass.css")),
  "Legacy illustrated CSS must not be loaded by a static link");
assert.ok(!room.includes("interior-neon-glass.css"),
  "Legacy neon CSS must stay out of Study Room");
assert.ok(room.includes('id="roomDoodlesToggle"'),
  "Study Room doodle toggle missing");
assert.ok(room.includes('<div class="sl-doodles-layer" aria-hidden="true"></div>'),
  "Study Room native doodle layer missing");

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
