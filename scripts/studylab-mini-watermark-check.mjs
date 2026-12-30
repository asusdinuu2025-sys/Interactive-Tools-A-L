/* Study Room native doodle layer and redesigned mini timer regression. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
const room=read("study-room.html");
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
assert.match(room,/study-room\.js\?v=20261231-redesign-v21/);
assert.doesNotMatch(room,/<link\\b[^>]*href="[^"]*study-room-illustrated-glass\\.css/);
assert.doesNotMatch(room,/interior-neon-glass\\.css/);
assert.match(room,/StudyLabRoomStyleGroup\\("phone-theme"[\\s\\S]*?study-room-illustrated-glass\\.css[\\s\\S]*?\\], true, document\\.currentScript\\)/,
  "Legacy illustrated styling is requested only by the phone layout group");
assert.doesNotMatch(room,/<link\\b[^>]*href="[^"]*assets\\/css\\/study-room\\.css/);
assert.match(room,/StudyLabRoomStyleGroup\\("redesign"[\\s\\S]*?assets\\/css\\/study-room\\.css[\\s\\S]*?\\], false, document\\.currentScript\\)/,
  "Redesigned Study Room CSS is requested only outside phone layouts");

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
