const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {JSDOM} = require("jsdom");
const read = path => readFileSync(path, "utf8");
const html = read("study-music.html");
const script = read("assets/js/studylab-study-music.js");
const migration = read("supabase/migrations/20261227110000_studylab_study_music.sql");
const adminApi = read("assets/js/studylab-admin-api.js");
const adminGrowth = read("assets/js/studylab-admin-growth.js");
const home = read("index.html");
const phone = read("assets/js/studylab-phone.js");
const phoneLearn = read("assets/js/studylab-phone-learn.js");
const workflow = read(".github/workflows/release-checks.yml");
assert.match(html, /Study Music/);
assert.match(html, /studylab-account\.js/);
assert.match(html, /studylab-study-music\.js/);
assert.match(html, /studylab-study-music\.css/);
assert.match(migration, /create table if not exists public\.studylab_music_tracks/i);
assert.match(migration, /is_published or \(select public\.studylab_social_is_admin\(\)\)/i);
assert.match(migration, /studylab-study-music[\s\S]*false,[\s\S]*26214400/i);
assert.match(migration, /create policy "StudyLab music published playback or admin"[\s\S]*to anon, authenticated[\s\S]*tracks\.is_published/i);
assert.match(migration, /array\['audio\/mpeg','audio\/mp4','audio\/aac','audio\/ogg','audio\/wav','audio\/flac'\]/i);
assert.match(migration, /storage\.objects for insert to authenticated[\s\S]*studylab_social_is_admin/i);
assert.match(migration, /storage\.objects for delete to authenticated[\s\S]*studylab_social_is_admin/i);
assert.match(migration, /storage\\.objects for select to anon, authenticated[\\s\\S]*tracks\\.is_published/i);
assert.match(adminApi, /async function uploadStudyMusic/);
assert.match(adminApi, /if \(preview \|\| connectedPreview\) throw Error\("Music uploads require the live admin dashboard\."/);
assert.match(adminApi, /async function setStudyMusicPublished/);
assert.match(adminApi, /async function removeStudyMusic/);
assert.match(adminGrowth, /Study Music Library/);
assert.match(adminGrowth, /Upload and publish/);
assert.match(adminGrowth, /refreshMusicLibrary\(\)/);
assert.match(home, /study-music\.html/);
assert.match(phone, /link\('Study Music', 'study-music\.html'\)/);
assert.match(phoneLearn, /\['Study Music', 'study-music\.html', 'music'\]/);
assert.match(phoneLearn, /music: 'M9 18V5/);
assert.match(workflow, /scripts\/studylab-study-music-tests\.cjs/);
assert.doesNotMatch(script, /\.innerHTML\s*=/, "music metadata must be inserted as text, not HTML");

const hostileTitle = "<img src=x onerror=alert(1)>";
const track = {
  id: "d89f3642-6b1a-4cc1-8a4e-8f90b8c3df10",
  title: hostileTitle,
  artist: "StudyLab Test Artist",
  storage_path: "tracks/d89f3642-6b1a-4cc1-8a4e-8f90b8c3df10.mp3",
  sort_order: 0,
  created_at: "2026-12-27T00:00:00Z"
};
const client = {
  from(table) {
    assert.equal(table, "studylab_music_tracks");
    return {
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      then(resolve, reject) { return Promise.resolve({data: [track], error: null}).then(resolve, reject); }
    };
  },
  storage: {
    from(bucket) {
      assert.equal(bucket, "studylab-study-music");
      return {async createSignedUrl(path, expiresIn) {
        assert.equal(path, track.storage_path);
        assert.equal(expiresIn, 3600);
        return {data: {signedUrl: "https://zpvatyxdbshjuqgtexzw.supabase.co/storage/v1/object/sign/studylab-study-music/" + path + "?token=test"}, error: null};
      }};
    }
  }
};
(async () => {
  const dom = new JSDOM(html, {url: "https://studylablk.com/study-music.html", runScripts: "outside-only", pretendToBeVisual: true});
  const w = dom.window;
  w.matchMedia = () => ({matches: false, addEventListener(){}});
  w.HTMLMediaElement.prototype.play = () => Promise.resolve();
  w.StudyLabAccount = {client, startup: Promise.resolve(true), ready: Promise.resolve(true)};
  w.eval(script);
  const music = w.StudyLabMusic;
  assert.ok(music);
  const spotify = music.parseSpotify("https://open.spotify.com/intl-en/playlist/37i9dQZF1DXcBWIGoYBM5M?si=test");
  assert.equal(spotify?.type, "playlist");
  assert.equal(spotify?.embedUrl, "https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M");
  assert.equal(music.parseSpotify("https://open.spotify.com.evil.example/track/37i9dQZF1DXcBWIGoYBM5M"), null);
  const youtube = music.parseYouTube("https://youtu.be/dQw4w9WgXcQ");
  assert.equal(youtube?.type, "video");
  assert.equal(youtube?.embedUrl, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  const playlist = music.parseYouTube("https://www.youtube.com/playlist?list=PL1234567890");
  assert.equal(playlist?.type, "playlist");
  assert.equal(playlist?.embedUrl, "https://www.youtube-nocookie.com/embed/videoseries?list=PL1234567890");
  assert.equal(music.parseYouTube("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ"), null);
  const spotifyInput = w.document.getElementById("slMusicSpotifyUrl");
  spotifyInput.value = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";
  w.document.getElementById("slMusicSpotifyForm").dispatchEvent(new w.Event("submit", {bubbles: true, cancelable: true}));
  assert.equal(w.document.querySelector("#slMusicSpotifyPlayer iframe").src, spotify.embedUrl);
  assert.equal(JSON.parse(w.localStorage.getItem("studylab-study-music-links-v1")).spotify.length, 1);
  w.document.querySelector('[data-music-tab="youtube"]').click();
  assert.equal(w.document.getElementById("slMusicPanelSpotify").hidden, true);
  assert.equal(w.document.getElementById("slMusicPanelYouTube").hidden, false);
  const youtubeInput = w.document.getElementById("slMusicYouTubeUrl");
  youtubeInput.value = "https://youtu.be/dQw4w9WgXcQ";
  w.document.getElementById("slMusicYouTubeForm").dispatchEvent(new w.Event("submit", {bubbles: true, cancelable: true}));
  assert.equal(w.document.querySelector("#slMusicYouTubePlayer iframe").src, youtube.embedUrl);
  await new Promise(resolve => setTimeout(resolve, 0));
  const title = w.document.querySelector(".sl-music-track-copy strong");
  assert.equal(title.textContent, hostileTitle);
  assert.equal(w.document.querySelector(".sl-music-track img"), null);
  w.document.querySelector(".sl-music-track button").click();
  assert.match(w.document.getElementById("slMusicAudio").src, /studylab-study-music\/tracks\//);
  assert.match(w.document.getElementById("slMusicNowPlaying").textContent, /Now playing:/);
  dom.window.close();
  console.log("PASS: Spotify and YouTube links are host-validated and embedded safely; local playback, saved links, and published audio-library loading work.");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
