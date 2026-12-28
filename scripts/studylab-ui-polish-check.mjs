/* Targeted UI regression checks: this patch must not touch StudyLab
   avatar data, Chat history, subject time crediting, or Supabase schema. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=path=>readFileSync(path,"utf8");
const profile=source("assets/js/studylab-profile-view.js");
const profileCss=source("assets/css/studylab-follow.css");
const chat=source("assets/js/chat.js");
const chatCss=source("assets/css/chat.css");
const roomHtml=source("study-room.html");
const roomCss=source("assets/css/study-room-prototype.css");
const roomJs=source("assets/js/study-room-prototype.js");
const homeHtml=source("index.html");

// Bio now has one displayed/editor container, never two stacked cards.
assert.match(profile,/bioSummary\.append\(bioEditor\)/);
assert.match(profile,/cover\.append\(header, identity, bioSummary, counts\)/);
assert.match(profile,/dialog\.append\(cover,avatarEditor,actions,followAction,joined,viewStatus\)/);
assert.doesNotMatch(profile,/dialog\.append\(header,identity,avatarEditor,bioSummary,bioEditor,/);
assert.match(profile,/bioNode\.hidden=opening/);
assert.match(profile,/bioEditor\.hidden=!opening/);
assert.match(profile,/bioInput\.rows = 1/);
assert.match(profile,/Math\.min\(146,Math\.max\(45,bioInput\.scrollHeight\)\)/);
assert.match(profile,/bioEditToggle\.querySelector\("span"\)\.textContent=opening\?"Cancel":"Edit"/);
assert.match(profile,/account\.saveBio\(bioInput\.value\)/);
assert.match(profile,/35 characters/);
assert.match(profileCss,/\.sl-pv-bio-summary \.sl-pv-bio-editor/);
assert.match(profileCss,/\.sl-pv-bio-summary \.sl-pv-description\[hidden\]/);

// Original chat permissions, history limit, message logic remain present.
assert.match(chat,/maxMessages: 100/);
assert.match(chat,/maxLength: 500/);
assert.match(chat,/rateLimitMs: 2500/);
assert.match(chat,/study-chat-expand/);
assert.match(chat,/data-chat-expand/);
assert.match(chat,/setExpanded\(!isExpanded\)/);
assert.match(chat,/panel\.classList\.toggle\("is-expanded",isExpanded\)/);
assert.match(chat,/aria-pressed/);
assert.match(chat,/study-chat-message-name-text/);
assert.match(chat,/StudyLabNameMark\?\.decorate\(name,row\.user_id\)/);
assert.match(chat,/study-chat-option-delete/);
assert.match(chat,/iconSvg/);
assert.match(chat,/study-chat-context/);
assert.match(chat,/values\.reply_to=replyTarget/);
assert.match(chat,/query\.update\(\{reaction:symbol\}\)/);
assert.match(chat,/\.update\(\{message\}\)\.eq\("id",editingId\)\.eq\("user_id",userId\)/);

// Expanded CSS must defeat the Home sidebar's important width override.
assert.match(chatCss,/\.study-chat-panel\.is-expanded/);
assert.match(chatCss,/body:not\(\.study-room-page\) \.study-chat-panel\.is-expanded/);
assert.match(chatCss,/width:min\(700px,calc\(100vw - 285px\)\)!important/);
assert.match(chatCss,/\.study-chat-head-actions/);
assert.match(chatCss,/\.study-chat-message-name-text/);
assert.match(chatCss,/\.study-chat-message-name > \.sl-name-mark/);
assert.match(chatCss,/\.study-chat-message-menu\{/);
assert.match(chatCss,/background:#213750!important/);
assert.match(chatCss,/\.study-chat-option-delete/);
assert.match(chatCss,/\.study-chat-compose\{\s*display:grid!important/);
assert.match(chatCss,/grid-template-columns:minmax\(0,1fr\) 43px/);
assert.match(chatCss,/\.study-chat-context\{\s*grid-column:1\/-1/);

// Study Room now uses the supplied eight-palette reference interface rather than
// the former illustrated-glass, watermark and neon background layers.
assert.match(roomHtml, /data-mode="dark" data-theme="charcoal" data-doodles="on"/);
assert.match(roomHtml, /study-room-prototype\.css\?v=20261228-reference-interface-v1/);
assert.doesNotMatch(roomHtml, /slr-theme-illustrations|slr-room-name-watermark|room-science-bg/);
assert.doesNotMatch(roomHtml, /interior-neon-doodles\.js|studylab-seasonal-snow\.js/);
assert.doesNotMatch(roomHtml, /(?:study-room-themes|study-room-liquid-glass|study-room-illustrated-glass|study-room-mini-glass|interior-neon-glass)\.css/);
for (const palette of ["charcoal","mint","midnight","pinky","forest","lavender","sand","ocean"]) {
  assert.ok(roomCss.includes('html[data-theme="'+palette+'"]'), "Missing reference palette: "+palette);
}
assert.match(roomCss, /html\[data-mode="light"\]/);
assert.match(roomCss, /radial-gradient\(900px 520px at 14% -5%, var\(--bg-grad-a\), transparent 62%\)/);
assert.match(roomCss, /radial-gradient\(850px 500px at 90% 10%, var\(--bg-grad-b\), transparent 60%\)/);
assert.match(roomJs, /id = "modeSwitchGroup"/);
assert.match(roomJs, /id = "themeSelect"/);
assert.match(roomJs, /id = "doodlesBtn"/);
assert.match(roomJs, /stroke-dasharray="6 6"/);
assert.match(roomJs, /lim x→0/);
assert.match(roomJs, /shell\.append\(topbar, metricStrip, roomLayout\)/);
console.log("Inline Bio, Chat layout/controls, badge spacing and reference Study Room interface passed.");
