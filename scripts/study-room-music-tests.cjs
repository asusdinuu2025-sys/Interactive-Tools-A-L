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
const migrationPath = "supabase/migrations/20261227130000_studylab_spotify_playlist_library.sql";
const migration = read(migrationPath);
const urlCheckMigration = read("supabase/migrations/20261227140000_fix_studylab_spotify_playlist_url_check.sql");

assert.match(room, /id="slRoomMusicTrigger"/);
assert.match(room, /assets\/js\/study-room-music\.js\?v=20261227-account-playlists-v3/);
assert.match(room, /assets\/css\/study-room-music\.css/);
assert.doesNotMatch(index, /study-music\.html|study-music-home-card/);
assert.doesNotMatch(phone, /study-music\.html/);
assert.doesNotMatch(learn, /study-music\.html/);
assert.match(script, /studylab_spotify_playlists/);
assert.match(script, /open\.spotify\.com\/oembed/);
assert.match(script, /studylab-music-last-playlist-v1/);
assert.match(script, /MAX_PLAYLISTS = 10/);
assert.match(script, /is_anonymous/);
assert.match(script, /URL\.createObjectURL/);
assert.match(script, /youtube-nocookie\.com\/embed/);
assert.match(script, /open\.spotify\.com\/embed/);
assert.match(css, /\.sl-room-music-library/);
assert.match(css, /\.sl-room-music-saved-row/);
assert.match(workflow, /scripts\/study-room-music-tests\.cjs/);
assert.match(migration, /enable row level security/i);
assert.match(migration, /auth\.uid\(\)/i);
assert.match(migration, /is_anonymous/i);
assert.match(migration, /advisory_xact_lock/i);
assert.match(migration, /at most 10/i);
assert.ok(urlCheckMigration.includes("open[.]spotify[.]com"));
assert.match(urlCheckMigration, /drop constraint if exists studylab_spotify_playlists_spotify_url_check/i);
assert.equal(existsSync("supabase/migrations/20261227110000_studylab_study_music.sql"), false,
  "the obsolete uploader migration must remain absent");

async function createDom() {
  const dom = new JSDOM(
    '<!doctype html><html data-theme="dark"><body><section class="room-panel-head">' +
    '<span class="room-live">Shared room</span><button type="button" id="slRoomMusicTrigger">Listen Music</button>' +
    '</section></body></html>',
    { url: "https://studylablk.com/study-room.html", runScripts: "outside-only", pretendToBeVisual: true }
  );
  const w = dom.window;
  w.HTMLElement.prototype.scrollTo = function () {};
  w.HTMLMediaElement.prototype.load = function () {};
  w.URL.createObjectURL = () => "blob:https://studylablk.com/local-track";
  w.URL.revokeObjectURL = () => {};
  w.fetch = async url => ({
    ok: true,
    json: async () => ({
      title: "Study Focus Mix",
      thumbnail_url: "https://i.scdn.co/image/ab67616d00000000000000000000000000000000"
    })
  });
  w.eval(script);
  await new Promise(resolve => setTimeout(resolve, 0));
  return {dom, w};
}

function submitLink(w, provider, url) {
  const form = w.document.querySelector('[data-music-form="' + provider + '"]');
  const input = form.querySelector("input[name=musicUrl]") || form.querySelector("input[type=url]");
  input.value = url;
  form.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
}

(async () => {
  const {dom, w} = await createDom();
  const trigger = w.document.getElementById("slRoomMusicTrigger");
  trigger.click();

  const panel = w.document.getElementById("slRoomMusicPanel");
  assert.ok(panel && !panel.hidden, "Listen Music opens the floating panel");
  assert.equal(panel.getAttribute("role"), "dialog");
  assert.equal(panel.querySelectorAll("[data-music-tab]").length, 3,
    "Spotify, YouTube and Local Audio tabs are available");
  assert.match(w.document.querySelector(".sl-room-music-library-status")?.textContent || 
    w.document.querySelector(".sl-room-music-library .sl-room-music-status").textContent,
    /Guest library|saved only|Loading/);

  submitLink(w, "spotify", "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=sample");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(w.document.querySelectorAll(".sl-room-music-saved-row").length, 1,
    "a public Spotify playlist can be saved to the guest device library");
  assert.match(w.document.querySelector(".sl-room-music-saved-copy strong").textContent, /Study Focus Mix/,
    "the original playlist name comes from Spotify oEmbed metadata");
  assert.equal(w.document.querySelector(".sl-room-music-open-spotify").href,
    "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
    "Spotify playlist metadata includes a direct attribution link");
  assert.match(w.localStorage.getItem("studylab-music-guest-playlists-v1"), /37i9dQZF1DXcBWIGoYBM5M/);

  w.document.querySelector(".sl-room-music-saved-play").click();
  assert.match(w.document.querySelector('[data-music-section="spotify"] iframe').src,
    /open\.spotify\.com\/embed\/playlist\/37i9dQZF1DXcBWIGoYBM5M/);
  assert.match(w.localStorage.getItem("studylab-music-last-playlist-v1"), /Study Focus Mix/);

  w.document.querySelector('[data-music-tab="youtube"]').click();
  submitLink(w, "youtube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  assert.match(w.document.querySelector('[data-music-section="youtube"] iframe').src,
    /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);

  submitLink(w, "youtube", "https://www.youtube.com/playlist?list=PL1234567890123456789");
  assert.match(w.document.querySelector('[data-music-section="youtube"] iframe').src,
    /youtube-nocookie\.com\/embed\/videoseries\?list=PL1234567890123456789/);

  w.document.querySelector('[data-music-tab="local"]').click();
  assert.ok(w.document.getElementById("slRoomMusicFile"), "local file picker is present");
  assert.ok(w.document.querySelector(".sl-room-music-audio[controls]"), "local audio uses native controls");
  const fileInput = w.document.getElementById("slRoomMusicFile");
  const localFile = new w.File(["audio-data"], "focus-track.mp3", { type: "audio/mpeg" });
  Object.defineProperty(fileInput, "files", { configurable: true, value: [localFile] });
  fileInput.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.match(w.document.querySelector(".sl-room-music-audio").src, /^blob:/);

  w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(panel.hidden, true, "Escape closes the floating panel without destroying its player");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  dom.window.close();
  console.log("PASS: Spotify playlist library, metadata, local last-played memory, YouTube embeds and local audio.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
