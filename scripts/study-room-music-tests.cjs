const assert = require("node:assert/strict");
const {readFileSync, existsSync} = require("node:fs");
const {JSDOM} = require("jsdom");
const read = path => readFileSync(path, "utf8");

const room = read("study-room.html");
const index = read("index.html");
const phone = read("assets/js/studylab-phone.js");
const learn = read("assets/js/studylab-phone-learn.js");
const script = read("assets/js/study-room-music.js");
const css = read("assets/css/study-room-music.css");
const workflow = read(".github/workflows/release-checks.yml");

assert.match(room, /id="slRoomMusicTrigger"/);
assert.match(room, /assets\/js\/study-room-music\.js/);
assert.match(room, /assets\/css\/study-room-music\.css/);
assert.doesNotMatch(index, /study-music\.html|study-music-home-card/);
assert.doesNotMatch(phone, /study-music\.html/);
assert.doesNotMatch(learn, /study-music\.html/);
assert.doesNotMatch(script, /supabase|StudyLabAccount|createSignedUrl|api\.spotify\.com|youtube\.googleapis\.com|linkIdentity|signInWithOAuth|netlify\.app\/\.netlify\/functions/i);
assert.doesNotMatch(script, /\bfetch\s*\(|\bXMLHttpRequest\b|localStorage|sessionStorage/i);
assert.match(script, /URL\.createObjectURL/);
assert.match(script, /youtube-nocookie\.com\/embed/);
assert.match(script, /open\.spotify\.com\/embed/);
assert.match(script, /target\s*=\s*"_blank"/);
assert.match(css, /\.sl-room-music-panel\s*\{[\s\S]*position:\s*fixed/);
assert.match(css, /\.sl-room-music-panel\[hidden\]\s*\{\s*display:\s*none/);
assert.match(workflow, /scripts\/study-room-music-tests\.cjs/);
assert.equal(existsSync("supabase/migrations/20261227110000_studylab_study_music.sql"), false,
  "the music feature must not add a database migration");

async function createDom() {
  const dom = new JSDOM(
    '<!doctype html><html data-theme="dark"><body><section class="room-panel-head">' +
    '<span class="room-live">Shared room</span><button type="button" id="slRoomMusicTrigger">Listen Music</button>' +
    '</section></body></html>',
    {
      url: "https://studylablk.com/study-room.html",
      runScripts: "outside-only",
      pretendToBeVisual: true
    }
  );
  const w = dom.window;
  w.HTMLElement.prototype.scrollTo = function () {};
  w.HTMLMediaElement.prototype.load = function () {};
  w.URL.createObjectURL = () => "blob:https://studylablk.com/local-track";
  w.URL.revokeObjectURL = () => {};
  w.eval(script);
  await new Promise(resolve => setTimeout(resolve, 0));
  return {dom, w};
}

function submitLink(w, provider, url) {
  const form = w.document.querySelector('[data-music-form="' + provider + '"]');
  const input = form.querySelector("input[name=musicUrl]");
  input.value = url;
  form.dispatchEvent(new w.Event("submit", {bubbles: true, cancelable: true}));
}

(async () => {
  const {dom, w} = await createDom();
  const trigger = w.document.getElementById("slRoomMusicTrigger");
  trigger.click();

  const panel = w.document.getElementById("slRoomMusicPanel");
  assert.ok(panel && !panel.hidden, "Listen Music opens the floating panel");
  assert.equal(panel.getAttribute("role"), "dialog");
  assert.equal(w.document.querySelectorAll('[data-music-tab]').length, 3,
    "Spotify, YouTube and Local Audio tabs are available");

  submitLink(w, "spotify", "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=sample");
  const spotifyFrame = w.document.querySelector('[data-music-section="spotify"] iframe');
  assert.ok(spotifyFrame, "a valid Spotify playlist creates an embedded player");
  assert.match(spotifyFrame.src, /open\.spotify\.com\/embed\/playlist\/37i9dQZF1DXcBWIGoYBM5M/);
  assert.equal(w.document.querySelector("#slRoomMusicAddress-spotify").id,
    w.document.querySelector('label[for="slRoomMusicAddress-spotify"]').htmlFor,
    "the provider address field has an associated label");
  assert.equal(spotifyFrame.style.height, "352px", "playlist embeds use the playlist player height");

  w.document.querySelector('[data-music-tab="youtube"]').click();
  submitLink(w, "youtube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  const youtubeFrame = w.document.querySelector('[data-music-section="youtube"] iframe');
  assert.ok(youtubeFrame, "a valid YouTube video creates an embedded player");
  assert.match(youtubeFrame.src, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
  assert.equal(youtubeFrame.style.height, "315px", "video embeds use the video player height");

  submitLink(w, "youtube", "https://www.youtube.com/playlist?list=PL1234567890123456789");
  assert.match(w.document.querySelector('[data-music-section="youtube"] iframe').src,
    /youtube-nocookie\.com\/embed\/videoseries\?list=PL1234567890123456789/);

  submitLink(w, "spotify", "https://evil.example/playlist/37i9dQZF1DXcBWIGoYBM5M");
  assert.equal(w.document.querySelector('[data-music-section="spotify"] iframe'), null,
    "non-provider hosts are rejected");
  assert.equal(w.document.querySelector('[data-music-section="spotify"] .sl-room-music-status').dataset.state, "error");

  w.document.querySelector('[data-music-tab="local"]').click();
  assert.ok(w.document.getElementById("slRoomMusicFile"), "local file picker is present");
  assert.ok(w.document.querySelector(".sl-room-music-audio[controls]"), "local audio uses native controls");
  const fileInput = w.document.getElementById("slRoomMusicFile");
  const localFile = new w.File(["audio-data"], "focus-track.mp3", {type: "audio/mpeg"});
  Object.defineProperty(fileInput, "files", {configurable: true, value: [localFile]});
  fileInput.dispatchEvent(new w.Event("change", {bubbles: true}));
  assert.match(w.document.querySelector(".sl-room-music-audio").src, /^blob:/,
    "local playback uses an in-memory object URL rather than uploading the file");
  assert.match(w.document.querySelector('[data-music-section="local"] .sl-room-music-status').textContent,
    /focus-track\.mp3/);

  w.document.dispatchEvent(new w.KeyboardEvent("keydown", {key: "Escape", bubbles: true}));
  assert.equal(panel.hidden, true, "Escape closes the floating panel");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  dom.window.close();
  console.log("PASS: music links embed without auth, data APIs, database, Storage or serverless calls; local audio remains device-only.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});