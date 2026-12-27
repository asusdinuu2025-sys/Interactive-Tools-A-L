const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {JSDOM} = require("jsdom");
const read = path => readFileSync(path, "utf8");
const room = read("study-room.html");
const index = read("index.html");
const phone = read("assets/js/studylab-phone.js");
const learn = read("assets/js/studylab-phone-learn.js");
const script = read("assets/js/study-room-music.js");
const css = read("assets/css/study-room-music.css");
const migration = read("supabase/migrations/20261227110000_studylab_study_music.sql");
const workflow = read(".github/workflows/release-checks.yml");

assert.match(room,/id="slRoomMusicTrigger"/);
assert.match(room,/assets\/js\/study-room-music\.js/);
assert.match(room,/assets\/css\/study-room-music\.css/);
assert.doesNotMatch(index,/study-music\.html|study-music-home-card/);
assert.doesNotMatch(phone,/study-music\.html/);
assert.doesNotMatch(learn,/study-music\.html/);
assert.match(script,/linkIdentity\(/);
assert.match(script,/window\.top\.location\.assign/);
assert.match(script,/searchParams\.delete\("phoneEmbed"\)/);
assert.match(script,/playlist-read-private playlist-read-collaborative/);
assert.match(script,/youtube\.readonly/);
assert.match(script,/api\.spotify\.com\/v1\/me\/playlists/);
assert.match(script,/youtube\.googleapis\.com\/youtube\/v3\/playlists/);
assert.match(script,/youtube-nocookie\.com\/embed\/videoseries/);
assert.match(script,/open\.spotify\.com\/embed\/playlist/);
assert.match(script,/createSignedUrl\(track\.storage_path/);
assert.match(script,/URL\.createObjectURL/);
assert.match(css,/\.sl-room-music-panel\s*\{[\s\S]*position:\s*fixed/);
assert.match(css,/\.sl-room-music-panel\[hidden\]\s*\{\s*display:\s*none/);
assert.match(migration,/studylab-study-music/);
assert.match(workflow,/scripts\/study-room-music-tests\.cjs/);
assert.doesNotMatch(workflow,/scripts\/studylab-study-music-tests\.cjs/);

async function createDom({spotifyToken="",youtubeToken="",identities=[]}={}) {
  const dom = new JSDOM('<!doctype html><html data-theme="dark"><body><section class="room-panel-head"><span class="room-live">Shared room</span><button type="button" id="slRoomMusicTrigger">Listen Music</button></section></body></html>',{
    url:"https://studylablk.com/study-room.html",
    runScripts:"outside-only",
    pretendToBeVisual:true
  });
  const w = dom.window;
  w.matchMedia=()=>({matches:false});
  w.HTMLElement.prototype.scrollTo=function(){};
  w.HTMLMediaElement.prototype.play=()=>Promise.resolve();
  w.URL.createObjectURL=()=> "blob:https://studylablk.com/local-track";
  w.URL.revokeObjectURL=()=>{};
  if(spotifyToken)w.sessionStorage.setItem("studylab-room-music-token-v1:spotify",JSON.stringify({token:spotifyToken,expiresAt:Date.now()+300000}));
  if(youtubeToken)w.sessionStorage.setItem("studylab-room-music-token-v1:youtube",JSON.stringify({token:youtubeToken,expiresAt:Date.now()+300000}));
  let linked = identities;
  const calls=[];
  const oauthCalls=[];
  const client={
    auth:{
      async getUserIdentities(){return {data:{identities:linked},error:null};},
      async getSession(){return {data:{session:{provider_token:null,user:{id:"student"},access_token:"study-session-access",refresh_token:"study-session-refresh"}},error:null};},
      async linkIdentity(args){calls.push(args);return {data:null,error:{message:"provider not enabled in isolated test"}};},
      async signInWithOAuth(args){oauthCalls.push(args);return {data:null,error:{message:"provider reauthorization mocked in isolated test"}};}
    },
    from(table){
      assert.equal(table,"studylab_music_tracks");
      return {select(){return this;},eq(){return this;},order(){return this;},then(resolve,reject){return Promise.resolve({data:[],error:null}).then(resolve,reject);}};
    },
    storage:{from(bucket){assert.equal(bucket,"studylab-study-music");return {async createSignedUrl(){return {data:{signedUrl:"https://example.invalid/audio.mp3"},error:null};}};}}
  };
  w.StudyLabAccount={client,getUser:()=>({id:"student"}),startup:Promise.resolve(true),ready:Promise.resolve(true)};
  w.fetch=async url=>{
    if(String(url).startsWith("https://api.spotify.com/"))return {ok:true,status:200,json:async()=>({items:[{id:"37i9dQZF1DXcBWIGoYBM5M",name:"Focus Mix",tracks:{total:12},images:[]}],offset:0,limit:50,next:null})};
    if(String(url).startsWith("https://youtube.googleapis.com/"))return {ok:true,status:200,json:async()=>({items:[{id:"PL1234567890",snippet:{title:"Study Playlist",thumbnails:{}},contentDetails:{itemCount:8}}]})};
    throw new Error("Unexpected request: "+url);
  };
  w.eval(script);
  await new Promise(resolve=>setTimeout(resolve,0));
  return {dom,w,calls,oauthCalls};
}

(async()=>{
  const {dom,w}=await createDom({
    spotifyToken:"spotify-access",
    youtubeToken:"youtube-access",
    identities:[{provider:"spotify"},{provider:"google"}]
  });
  const trigger=w.document.getElementById("slRoomMusicTrigger");
  trigger.click();
  await new Promise(resolve=>setTimeout(resolve,15));
  const panel=w.document.getElementById("slRoomMusicPanel");
  assert.ok(panel && !panel.hidden,"Listen Music should open a floating panel");
  assert.equal(panel.getAttribute("role"),"dialog");
  assert.equal(w.document.querySelectorAll(".sl-room-music-playlist").length,2,"both connected account playlist lists should load");
  const spotifyPlay=w.document.querySelector('[data-music-section="spotify"] .sl-room-music-play');
  spotifyPlay.click();
  assert.match(w.document.querySelector(".sl-room-music-embed-frame").src,/open\.spotify\.com\/embed\/playlist/);
  w.document.querySelector('[data-music-tab="youtube"]').click();
  const youtubePlay=w.document.querySelector('[data-music-section="youtube"] .sl-room-music-play');
  youtubePlay.click();
  assert.match(w.document.querySelector(".sl-room-music-embed-frame").src,/youtube-nocookie\.com\/embed\/videoseries/);
  w.document.querySelector('[data-music-tab="library"]').click();
  assert.ok(w.document.getElementById("slRoomMusicFile"));
  assert.ok(w.document.querySelector(".sl-room-music-audio[controls]"));
  w.document.getElementById("slRoomMusicFile").files;
  w.document.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
  assert.equal(panel.hidden,true,"Escape should close the floating panel");
  dom.window.close();

  const pending=await createDom({identities:[]});
  pending.w.document.getElementById("slRoomMusicTrigger").click();
  await new Promise(resolve=>setTimeout(resolve,0));
  const spotifyConnect=pending.w.document.querySelector('[data-provider="spotify"]');
  const button=pending.w.document.querySelector('[data-music-section="spotify"] .sl-room-music-connect');
  button.click();
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(pending.calls[0].provider,"spotify");
  assert.match(pending.calls[0].options.scopes,/playlist-read-private/);
  const youtubeButton=pending.w.document.querySelector('[data-music-section="youtube"] .sl-room-music-connect');
  youtubeButton.click();
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(pending.calls[1].provider,"google");
  assert.match(pending.calls[1].options.scopes,/youtube\.readonly/);
  pending.dom.window.close();

  const reauth=await createDom({identities:[{provider:"spotify"},{provider:"google"}]});
  reauth.w.document.getElementById("slRoomMusicTrigger").click();
  await new Promise(resolve=>setTimeout(resolve,0));
  reauth.w.document.querySelector('[data-music-section="spotify"] .sl-room-music-connect').click();
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(reauth.oauthCalls[0].provider,"spotify","an existing Spotify identity must reauthorize rather than attempt duplicate identity linking");
  assert.match(reauth.oauthCalls[0].options.scopes,/playlist-read-private/);
  reauth.w.document.querySelector('[data-music-section="youtube"] .sl-room-music-connect').click();
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(reauth.oauthCalls[1].provider,"google","an existing Google identity must reauthorize for YouTube rather than duplicate identity linking");
  assert.match(reauth.oauthCalls[1].options.scopes,/youtube\.readonly/);
  assert.equal(reauth.w.sessionStorage.getItem("studylab-room-music-restore-session"),null,"temporary original session is cleared after failed reauthorization");
  reauth.dom.window.close();

  console.log("PASS: Live Study Room music opens as a floating panel, linked Spotify and YouTube playlists load and embed in-room, and both first-link and reauthorization flows request the required read scopes.");
})().catch(error=>{
  console.error(error);
  process.exitCode=1;
});
