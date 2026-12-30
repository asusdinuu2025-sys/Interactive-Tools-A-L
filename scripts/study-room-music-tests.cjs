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
const youtubeMigration = read("supabase/migrations/20261227150000_studylab_youtube_playlist_library.sql");

assert.match(room, /id="slRoomMusicTrigger"/);
assert.match(room, /assets\/js\/study-room-music\.js\?v=20261230-spotify-embed-player-v3/);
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
assert.match(script, /www\.youtube\.com\/embed/);
assert.match(script, /MAX_YOUTUBE_PLAYLISTS = 5/);
assert.match(script, /studylab_youtube_playlists/);
assert.match(youtubeMigration, /enable row level security/i);
assert.match(youtubeMigration, /auth\.uid\(\)/i);
assert.match(youtubeMigration, /at most 5/i);
assert.match(youtubeMigration, /advisory_xact_lock/i);
assert.match(script, /open\.spotify\.com\/embed/);
assert.match(script, /embed\/iframe-api\/v1/);
assert.match(script, /createController\(spotifyEmbedMount/);
assert.match(script, /loadEntity\(parsed\.url\)/);
assert.match(script, /playback_started/);
assert.match(script, /encrypted-media/);
assert.match(css, /\.sl-room-music-library/);
assert.match(css, /\.sl-room-music-saved-row/);
assert.match(script, /studylab-local-music/);
assert.match(script, /indexedDB\.open/);
assert.match(script, /audioBlob: file/);
assert.match(script, /MAX_LOCAL_TRACK_BYTES = 100 \* 1024 \* 1024/);
assert.match(script, /navigator\.storage\?\.estimate/);
assert.match(css, /\.sl-room-music-local-row/);
assert.match(css, /scrollbar-width:\s*none/);
assert.match(css, /::-webkit-scrollbar\s*\{\s*display:\s*none/);
assert.match(css, /sl-room-music-panel\s*\{[^}]*overflow-y:\s*auto/s);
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
  w.HTMLElement.prototype.scrollTo = function (options) {
    this.scrollTop = options?.top || 0;
    this.dataset.testPanelScrollTop = String(this.scrollTop);
  };
  w.HTMLElement.prototype.getBoundingClientRect = function () {
    if (this.classList.contains("sl-room-music-panel")) {
      return { top: 0, bottom: 240, left: 0, right: 430, width: 430, height: 240 };
    }
    if (this.classList.contains("sl-room-music-player")) {
      return { top: 420, bottom: 800, left: 0, right: 400, width: 400, height: 380 };
    }
    return { top: 0, bottom: 40, left: 0, right: 300, width: 300, height: 40 };
  };
  w.requestAnimationFrame = callback => { callback(0); return 1; };
  w.HTMLElement.prototype.scrollIntoView = function () { this.dataset.testScrolledIntoView = "true"; };
  w.HTMLMediaElement.prototype.load = function () {};
  w.URL.createObjectURL = () => "blob:https://studylablk.com/local-track";
  w.indexedDB = (() => {
    const databases = new Map();
    return {
      open(name) {
        const request = {};
        setTimeout(() => {
          let db = databases.get(name);
          const isNew = !db;
          if (!db) {
            const stores = new Map();
            db = {
              objectStoreNames: { contains: storeName => stores.has(storeName) },
              createObjectStore(storeName) { stores.set(storeName, new Map()); },
              transaction(storeName) {
                const records = stores.get(storeName);
                return {
                  objectStore() {
                    return {
                      getAll() {
                        const result = { result: [] };
                        setTimeout(() => { result.result = Array.from(records.values()); result.onsuccess?.(); }, 0);
                        return result;
                      },
                      put(value) {
                        const result = { result: value.id };
                        setTimeout(() => { records.set(value.id, value); result.onsuccess?.(); }, 0);
                        return result;
                      },
                      delete(key) {
                        const result = {};
                        setTimeout(() => { records.delete(key); result.onsuccess?.(); }, 0);
                        return result;
                      },
                      clear() {
                        const result = {};
                        setTimeout(() => { records.clear(); result.onsuccess?.(); }, 0);
                        return result;
                      }
                    };
                  }
                };
              }
            };
            databases.set(name, db);
          }
          request.result = db;
          if (isNew) request.onupgradeneeded?.();
          request.onsuccess?.();
        }, 0);
        return request;
      }
    };
  })();

  w.URL.revokeObjectURL = () => {};
  w.fetch = async url => ({
    ok: true,
    json: async () => ({
      title: "Study Focus Mix",
      thumbnail_url: "https://i.scdn.co/image/ab67616d00000000000000000000000000000000"
    })
  });
  w.__studyLabSpotifyIframeAPI = {
    createController(element, options, callback) {
      const iframe = w.document.createElement("iframe");
      iframe.src = "https://open.spotify.com/embed/playlist/" + options.url.split("/").pop();
      iframe.width = String(options.width);
      iframe.height = String(options.height);
      iframe.setAttribute("allow", "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture");
      element.replaceWith(iframe);
      const listeners = Object.create(null);
      const controller = {
        addListener(name, listener) { listeners[name] = listener; },
        loadEntity(url) {
          iframe.src = "https://open.spotify.com/embed/playlist/" + url.split("/").pop();
          listeners.ready?.();
        },
        play() {
          listeners.playback_started?.({ data: { playingURI: "spotify:track:sample" } });
          listeners.playback_update?.({ data: { isPaused: false, isBuffering: false, playingURI: "spotify:track:sample" } });
        },
        pause() {
          listeners.playback_update?.({ data: { isPaused: true, isBuffering: false, playingURI: "spotify:track:sample" } });
        },
        destroy() {}
      };
      w.__studyLabSpotifyController = controller;
      setTimeout(() => {
        callback(controller);
        setTimeout(() => listeners.ready?.(), 0);
      }, 0);
      return controller;
    }
  };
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
  await new Promise(resolve => setTimeout(resolve, 10));
  const spotifyFrameFromInput = w.document.querySelector('[data-music-section="spotify"] iframe');
  assert.ok(spotifyFrameFromInput, "submitting a Spotify playlist link creates its official embedded player");
  assert.match(spotifyFrameFromInput.src,
    /open\.spotify\.com\/embed\/playlist\/37i9dQZF1DXcBWIGoYBM5M/);
  assert.equal(spotifyFrameFromInput.getAttribute("height"), "352");
  assert.match(spotifyFrameFromInput.getAttribute("allow") || "", /encrypted-media/,
    "Spotify embed must allow encrypted media for full-song playback");
  const spotifyPlayerStatus = w.document.querySelector('[data-music-section="spotify"] .sl-room-music-player-status');
  const playSpotifyButton = w.document.querySelector(".sl-room-music-spotify-play");
  const spotifyReadyDeadline = Date.now() + 3000;
  while (Date.now() < spotifyReadyDeadline &&
      (!/Playlist loaded/.test(spotifyPlayerStatus.textContent) || playSpotifyButton.disabled)) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.match(spotifyPlayerStatus.textContent, /Playlist loaded/,
    "Spotify's ready event must finish loading the playlist");
  assert.equal(playSpotifyButton.disabled, false, "Play playlist becomes available after Spotify's player is ready");
  playSpotifyButton.click();
  assert.match(spotifyPlayerStatus.textContent, /Now playing a track/);
  w.document.querySelector(".sl-room-music-spotify-pause").click();
  assert.match(spotifyPlayerStatus.textContent, /Playback paused/);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(Number(panel.dataset.testPanelScrollTop) > 0,
    "loading a Spotify embed scrolls the music panel itself to the visible player");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(w.document.querySelectorAll(".sl-room-music-saved-row").length, 1,
    "a public Spotify playlist can be saved to the guest device library");
  assert.match(w.document.querySelector(".sl-room-music-saved-copy strong").textContent, /Study Focus Mix/,
    "the original playlist name comes from Spotify oEmbed metadata");
  assert.equal(w.document.querySelector(".sl-room-music-open-spotify").href,
    "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
    "Spotify playlist metadata includes a direct attribution link");
  assert.ok(w.document.querySelector(".sl-room-music-card-actions .sl-room-music-remove"),
    "saved Spotify playlists use an icon-only remove action");
  assert.ok(w.document.querySelector(".sl-room-music-card-actions .sl-room-music-open-spotify"),
    "saved Spotify playlists expose a compact external link");
  assert.equal(w.document.querySelector(".sl-room-music-open-spotify").textContent, "Open Spotify",
    "Spotify external action has no arrow glyph");
  assert.match(w.localStorage.getItem("studylab-music-guest-playlists-v1"), /37i9dQZF1DXcBWIGoYBM5M/);

  w.document.querySelector(".sl-room-music-saved-play").click();
  assert.ok(w.document.querySelector(".sl-room-music-last-listened"),
    "the selected playlist receives its compact last-listened badge");
  assert.match(w.document.querySelector('[data-music-section="spotify"] iframe').src,
    /open\.spotify\.com\/embed\/playlist\/37i9dQZF1DXcBWIGoYBM5M/);
  assert.match(w.localStorage.getItem("studylab-music-last-playlist-v1"), /Study Focus Mix/);

  w.document.querySelector('[data-music-tab="youtube"]').click();
  submitLink(w, "youtube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  const youtubeVideoFrame = w.document.querySelector('[data-music-section="youtube"] iframe');
  assert.match(youtubeVideoFrame.src, /www\.youtube\.com\/embed\/dQw4w9WgXcQ\?rel=0/);
  assert.equal(youtubeVideoFrame.getAttribute("referrerpolicy"), "strict-origin-when-cross-origin");
  youtubeVideoFrame.dispatchEvent(new w.Event("load"));
  assert.match(w.document.querySelector('[data-music-section="youtube"] .sl-room-music-player-status').textContent,
    /YouTube returned an embedded page/);
  assert.doesNotMatch(youtubeVideoFrame.src, /videoseries|[?&]list=/,
    "a direct video URL plays only that video");
  assert.equal(w.localStorage.getItem("studylab-youtube-guest-playlists-v1"), null,
    "loading a direct video never saves it");
  submitLink(w, "youtube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RDdQw4w9WgXcQ");
  assert.match(w.document.querySelector('[data-music-section="youtube"] iframe').src,
    /www\.youtube\.com\/embed\/dQw4w9WgXcQ\?rel=0/,
    "a video URL remains a single video even when YouTube appends a list parameter");
  assert.equal(w.localStorage.getItem("studylab-youtube-guest-playlists-v1"), null,
    "video links with recommendation lists are not saved as playlists");

  const youtubePlaylistUrl = "https://www.youtube.com/playlist?list=PL1234567890123456789";
  submitLink(w, "youtube", youtubePlaylistUrl);
  const youtubePlaylistFrame = w.document.querySelector('[data-music-section="youtube"] iframe');
  assert.ok(panel.contains(youtubePlaylistFrame), "YouTube embed stays inside the floating music panel");
  assert.equal(youtubePlaylistFrame.getAttribute("width"), "100%");
  assert.equal(youtubePlaylistFrame.getAttribute("height"), "315");
  assert.match(youtubePlaylistFrame.src,
    /www\.youtube\.com\/embed\/videoseries\?list=PL1234567890123456789&index=0&rel=0/,
    "playlist embeds start at the first item and use YouTube playlist mode");
  const youtubeInput = w.document.querySelector('[data-music-form="youtube"] input[type=url]');
  youtubeInput.dispatchEvent(new w.Event("input", { bubbles: true }));
  w.document.querySelector(".sl-room-music-save-youtube").click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(w.document.querySelectorAll('[data-music-section="youtube"] .sl-room-music-saved-row').length, 1,
    "saving a playlist adds it to the separate YouTube library");
  assert.equal(w.document.querySelector('[data-music-section="youtube"] .sl-room-music-open-spotify').textContent, "Open YouTube",
    "YouTube external action has no arrow glyph");
  assert.match(w.localStorage.getItem("studylab-youtube-guest-playlists-v1"), /PL1234567890123456789/);

  for (const id of [
    "PL2234567890123456789", "PL3234567890123456789",
    "PL4234567890123456789", "PL5234567890123456789"
  ]) {
    youtubeInput.value = "https://www.youtube.com/playlist?list=" + id;
    youtubeInput.dispatchEvent(new w.Event("input", { bubbles: true }));
    w.document.querySelector(".sl-room-music-save-youtube").click();
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  assert.equal(w.document.querySelectorAll('[data-music-section="youtube"] .sl-room-music-saved-row').length, 5,
    "YouTube library accepts up to five playlists");
  youtubeInput.value = "https://www.youtube.com/playlist?list=PL6234567890123456789";
  youtubeInput.dispatchEvent(new w.Event("input", { bubbles: true }));
  w.document.querySelector(".sl-room-music-save-youtube").click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(w.document.querySelectorAll('[data-music-section="youtube"] .sl-room-music-saved-row').length, 5,
    "YouTube library rejects a sixth playlist");
  assert.match(w.document.querySelector('[data-music-section="youtube"] .sl-room-music-status[data-state="error"]')?.textContent || "",
    /full/i);

  w.document.querySelector('[data-music-tab="local"]').click();
  assert.ok(w.document.querySelector(".sl-room-music-file"), "local file picker is present");
  assert.ok(w.document.querySelector(".sl-room-music-audio"), "local audio element remains available behind custom controls");
  assert.equal(w.document.querySelector(".sl-room-music-audio").controls, false, "native audio controls are disabled");
  assert.ok(w.document.querySelector(".sl-room-music-add"), "styled upload button replaces the browser file picker");
  assert.equal(w.document.querySelector(".sl-room-music-file").style.display, "none", "native file input is visually hidden");
  assert.ok(w.document.querySelector(".sl-room-music-progress"), "custom seek bar is rendered");
  assert.ok(w.document.querySelector(".sl-room-music-shuffle"), "shuffle control is rendered");
  assert.ok(w.document.querySelector(".sl-room-music-repeat"), "repeat control is rendered");
  assert.ok(w.document.querySelector(".sl-room-music-repeat-badge"), "repeat-one indicator is rendered");
  assert.ok(w.document.querySelector(".sl-room-music-volume-range"), "custom volume slider is rendered");
  assert.ok(w.document.querySelector(".sl-room-music-now-title"), "now-playing title is rendered");
  assert.ok(w.document.querySelector(".sl-room-music-play-button"), "custom play/pause control is rendered");
  assert.ok(w.document.querySelector(".sl-room-music-library-toggle"), "local library drawer toggle is rendered");
  assert.match(w.document.querySelector(".sl-room-music-library-toggle").textContent, /^View list/);
  assert.match(w.document.querySelector(".sl-room-music-clear-local").textContent, /Clear whole list/);
  assert.equal(w.document.querySelector(".sl-room-music-local-toolbar").children.length, 3,
    "local audio actions stay together in a three-button toolbar");
  assert.equal(w.document.querySelector(".sl-room-music-local-drawer").hidden, true,
    "local library drawer starts collapsed");
  assert.ok(w.document.querySelector(".sl-room-music-duplicate-toast").hidden,
    "duplicate toast starts hidden");
  assert.match(css, /--room-panel-bg/);
  assert.match(css, /--room-accent/);
  const fileInput = w.document.getElementById("slRoomMusicFile");
  const localFile = new w.File(["audio-data"], "focus-track.mp3", { type: "audio/mpeg", lastModified: 123 });
  Object.defineProperty(fileInput, "files", { configurable: true, value: [localFile] });
  fileInput.dispatchEvent(new w.Event("change", { bubbles: true }));
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(w.document.querySelectorAll(".sl-room-music-local-row").length, 1,
    "uploaded audio is saved into the browser's IndexedDB library");
  assert.match(w.document.querySelector(".sl-room-music-local-status")?.textContent || 
    w.document.querySelector('[data-music-section="local"] .sl-room-music-status').textContent, /saved on this device/i);
  w.document.querySelector(".sl-room-music-local-play").click();
  assert.match(w.document.querySelector(".sl-room-music-audio").src, /^blob:/,
    "saved audio can be loaded back from IndexedDB for playback");
  assert.match(w.document.querySelector(".sl-room-music-storage-info").textContent, /used of .* available|Stored on this device/i);

  w.document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(panel.hidden, true, "Escape closes the floating panel without destroying its player");
  assert.equal(trigger.getAttribute("aria-expanded"), "false");

  dom.window.close();
  console.log("PASS: Spotify playlist library, metadata, local last-played memory, YouTube embeds and local audio.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
