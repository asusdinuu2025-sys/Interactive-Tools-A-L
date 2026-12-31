/* Regression checks for direct Bio editing, clear gender state, Live Study Room
   profile navigation, adaptive glass, and mini timer first-paint protection. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(path,"utf8");
const profile=read("assets/js/profile.js");
const viewer=read("assets/js/studylab-profile-view.js");
const account=read("assets/js/studylab-account.js");
const room=read("assets/js/study-room-realtime.js");
const roomHtml=read("study-room.html");
const homeHtml=read("index.html");
const themeCss=read("assets/css/studylab-follow.css");
const roomRuntime=read("assets/js/study-room.js");
const popup=read("study-room-mini.html");

// 1. Owner Bio is editable only in existing View Profile, visitors read it.
for(const [name,html] of [["Home",homeHtml],["Study Room",roomHtml]]){
  assert.ok(!html.includes('id="profileBio"'),name+" Edit Profile must have NO Bio input");
  assert.ok(!html.includes('id="profileBioCount"'),name+" old Bio counter must be gone");
  assert.ok(html.includes('id="profileForm"'),name+" current Edit Profile form must remain");
  assert.ok(html.includes('data-profile-gender="male"')&&html.includes('data-profile-gender="female"'),
    name+" existing gender picker must remain");
}
assert.ok(!profile.includes('document.getElementById("profileBio")'));
assert.ok(!profile.includes("bioWords("));
assert.ok(!account.includes("bio: bio || null"),"Normal profile save must never clear the bio");
assert.ok(account.includes("async function saveBio(value)")&&account.includes("getProfile, saveProfile, saveBio"));
assert.match(account,/\.update\(\{bio:\s*cleanBio\s*\|\|\s*null/);
assert.ok(account.includes('.eq("id", user.id)'),
  "Dedicated Save Bio must update only the signed-in user's own row");
assert.ok(account.includes("Array.from(cleanBio).length > 35"),"Bio edits must be limited to 35 characters");
assert.ok(viewer.includes("bioEditor.hidden=true")&&viewer.includes("bioEditToggle.hidden=!own"),
  "Owner can edit and visitors can only read");
assert.ok(viewer.includes("bioInput.maxLength = 240"),"Legacy longer bios must remain readable until edited");
assert.ok(viewer.includes("bioSave.addEventListener")&&viewer.includes("account.saveBio(bioInput.value)"));
assert.ok(viewer.includes('bioStatus.textContent="Bio saved."'),"Save confirmation missing");
assert.ok(viewer.includes("bioInput.setAttribute")&&viewer.includes('bioCount.textContent=count+" / 35 characters"'));

// 2. Clearly visible and accessible gender selection works in both forms.
assert.ok(profile.includes("showSelectedGender();"),"Selection feedback not wired");
assert.ok(profile.includes('profileGenderFeedback.setAttribute("aria-live","polite")'));
assert.ok(profile.includes('item.classList.toggle("is-selected", active)'));
assert.ok(profile.includes('button.classList.toggle("is-selected", active)'));
assert.ok(themeCss.includes('#profileModal .profile-gender-choice.is-selected[aria-pressed="true"]'),
  "Selected gender visual indicator must override legacy styles");
assert.ok(themeCss.includes('content:"✓"')&&themeCss.includes("sl-profile-gender-feedback"),
  "Selected gender needs visible check icon and text");

// 3. Live student names open exact shared profile card, with keyboard access.
assert.ok(room.includes('const showRoomProfile=()=>window.StudyLabProfileView?.open({userId:id})'),
  "Study Room names must open existing View Profile, not a new popup");
assert.ok(room.includes('nameTrigger.tabIndex=0')&&room.includes('event.key==="Enter"||event.key===" "'),
  "Keyboard users must be able to view Study Room profiles");
assert.ok(room.includes("room-person-follow-slot"),"Follow remains inside live student cards");
assert.ok(room.includes("slr-profile-name-trigger"));
assert.ok(themeCss.includes("slr-profile-name-trigger:focus-visible"));

// 4. Theme and light/dark mode are sourced from the Study Room's live palette.
assert.ok(themeCss.includes("body.study-room-page[data-room-theme] .sl-pv-dialog"));
assert.ok(themeCss.includes("var(--room-page-bg)")&&themeCss.includes("var(--room-accent)"));
assert.ok(themeCss.includes("body.study-room-page[data-room-mode=\"dark\"] .sl-pv-dialog"));
assert.ok(themeCss.includes("body.study-room-page[data-room-mode=\"light\"] .sl-pv-dialog"));
assert.match(themeCss,/body\.study-room-page\[data-room-theme\] \.sl-follow-btn\s*\{[^}]*--following-background:[^}]*--follow-back-background:/,
  "Every follow state must use the active Study Room palette");

// 5. Mini timer: the standalone page has its complete inline theme CSS and
// hydration script before <body>, so it does not depend on the removed
// sl-mini-glass-ready stylesheet gate.
const inlineStyleStart=popup.indexOf("<style>");
const inlineStyleEnd=popup.indexOf("</style>",inlineStyleStart);
const bodyStart=popup.indexOf('<body class="sl-mini-window">');
assert.ok(inlineStyleStart>=0&&inlineStyleEnd>inlineStyleStart&&inlineStyleEnd<bodyStart,
  "Standalone mini timer styles must be available before first body paint");
assert.ok(popup.slice(inlineStyleStart,inlineStyleEnd).includes("body.sl-mini-window"),
  "Standalone mini timer inline styles must target its page shell");
assert.ok(popup.indexOf("function apply()")<bodyStart,
  "Standalone timer theme hydration must run before body paint");
assert.ok(popup.includes("root.dataset.roomTheme = theme;"));
assert.ok(popup.includes("root.dataset.roomMode = effective;"));

// Picture-in-Picture uses a self-contained stylesheet, synchronously attached
// before timer markup is inserted. No external CSS load gate is required.
const pipOpen=roomRuntime.indexOf("async function openPictureInPicture()");
const pipStyle=roomRuntime.indexOf("doc.head.append(style);",pipOpen);
const pipMarkup=roomRuntime.indexOf("doc.body.innerHTML =",pipOpen);
assert.ok(roomRuntime.includes("const PIP_CSS = `"),"Inline PiP timer stylesheet missing");
assert.ok(pipOpen>=0&&pipStyle>pipOpen&&pipMarkup>pipStyle,
  "PiP stylesheet must be attached before timer markup is rendered");
assert.ok(roomRuntime.includes("window.StudyRoomPresenceController?.addWindow(pipWindow)"),
  "Mini timer presence logic must remain connected");
assert.ok(roomRuntime.includes("api.getState()"),
  "Mini timer must continue reading the authoritative room timer state");
assert.ok(popup.includes('src="assets/js/study-room-mini-standalone.js?v=20261103-target-away-v1-plus-9"'),
  "Standalone heartbeat timer must remain intact");

console.log("StudyLab Bio, gender, room profiles and redesigned mini timer first-paint checks passed.");
