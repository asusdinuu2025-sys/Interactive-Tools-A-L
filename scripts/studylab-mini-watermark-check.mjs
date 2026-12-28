/* Isolated decorative watermark and Midnight Blue mini timer regression.
   Aiming to protect all active Study Room time/presence/state logic. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
const room=read("study-room.html");
const standalone=read("study-room-mini.html");
const pipJs=read("assets/js/study-room-mini-timer.js");
const mini=read("assets/css/study-room-mini-glass.css");
const illustrated=read("assets/css/study-room-illustrated-glass.css");
const themeCss=read("assets/css/study-room-themes.css");
assert.doesNotMatch(room,/slr-room-name-watermark|slr-theme-illustrations|room-science-bg/,"Legacy Study Room watermarks and background illustrations must be absent");
assert.doesNotMatch(room,/study-room-illustrated-glass\.css|study-room-mini-glass\.css|study-room-themes\.css/,"Legacy Study Room appearance styles must not load");
assert.match(room,/data-theme="charcoal"/);
assert.match(room,/study-room-prototype\.css\?v=20261228-reference-interface-v1/);
for(const t of ["midnight-blue","ocean","forest-green","pinky","lavender","warm-sand","mint","charcoal"]){
  assert.ok(themeCss.includes('data-room-theme="'+t+'"') || ["mint","charcoal"].some(x=>t===x&&themeCss.includes('data-room-theme-choice="'+x+'"')),
    "Theme support unexpectedly changed: "+t);
}
assert.match(mini,/:root\[data-room-theme="midnight-blue"\]\{--mini-base:#0b1030;/);
assert.match(mini,/body\.study-room-page\[data-room-theme="midnight-blue"\]\{/);
assert.match(mini,/--mini-accent:#838cff/);
assert.match(mini,/:root\[data-room-theme="ocean"\]\[data-room-mode="dark"\]\{--mini-base:#0c1c24;/);
assert.match(mini,/--mini-accent:#65d6e8/);


assert.match(room,/study-room-mini-timer\.js\?v=20261115-mini-color-css-v3/);
assert.match(standalone,/study-room-mini-glass\.css\?v=20261115-midnight-indigo-v2/);
assert.match(pipJs,/study-room-mini-glass\.css\?v=20261115-midnight-indigo-v2/);
assert.match(pipJs,/window\.StudyRoomPresenceController\?\.addWindow\(pipWindow\)/);
assert.match(pipJs,/api\.getState\(\)/);
console.log("Mini-timer color and reference Study Room background-removal checks passed.");
