const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const read=p=>fs.readFileSync(p,"utf8");
const main=read("assets/js/main.js"),room=read("assets/js/study-room-enhancements.js");
const themeKey="studylab-room-mode-v1",roomKey="studylab-study-room-mode-choice-v2",paletteKey="studylab-room-appearance-v1";
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function setup({phone=false,tablet=false,roomPage=false,reduce=false,lite=false,normal=false,boot=false,native=false,systemDark=true}={}){
 const options=["midnight-blue","charcoal","mint","pinky","forest-green","lavender","warm-sand","ocean"];
 const appearance=roomPage?'<div id="roomAppearance"><button id="roomAppearanceTrigger">Appearance</button><span id="roomAppearanceCurrent"></span><div id="roomAppearanceMenu" hidden>'+["dark","light","system"].map(m=>'<button data-room-mode-choice="'+m+'">'+m+'</button>').join("")+options.map(p=>'<button data-room-theme-choice="'+p+'">'+p+'</button>').join("")+'</div></div>':"";
 const dom=new JSDOM('<!doctype html><html><head></head><body><button data-theme-toggle>Theme</button>'+appearance+'</body></html>',{url:"https://studylab.invalid/"+(roomPage?"study-room.html":"index.html"),runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document,root=d.documentElement,body=d.body;
 if(phone)root.dataset.slPhone="true";
 if(tablet)root.dataset.slTablet="true";
 if(roomPage)body.classList.add("study-room-page");
 if(boot)root.classList.add("sl-booting");
 if(lite)w.localStorage.setItem("studylab-performance-mode","lite");
 else if(normal)w.localStorage.setItem("studylab-performance-mode","normal");
 w.localStorage.setItem(themeKey,"dark");
 if(roomPage){body.dataset.roomModeChoice="dark";body.dataset.roomMode="dark";body.dataset.roomTheme="midnight-blue";w.localStorage.setItem(roomKey,"dark");}
 const media=new Map();
 w.matchMedia=query=>{
  if(!media.has(query))media.set(query,{matches:query.includes("reduced-motion")?reduce:query.includes("color-scheme")?systemDark:false,listeners:[],addEventListener(type,fn){this.listeners.push(fn)}});
  return media.get(query);
 };
 const snapshots=[];
 if(native)d.startViewTransition=apply=>{
   let done;
   const finished=new Promise(resolve=>done=resolve);
   const record={apply,done,skipped:false,finished,ready:Promise.resolve(),skipTransition(){this.skipped=true;done();}};
   snapshots.push(record);return record;
 };
 w.eval(main);
 if(roomPage)w.eval(room);
 d.dispatchEvent(new w.Event("DOMContentLoaded"));
 return {dom,w,d,root,body,snapshots,media,click:()=>d.querySelector("[data-theme-toggle]").click()};
}
test("Wide theme changes animate only on request and rapid choices commit once",async()=>{
 const h=setup({native:true});try{
  assert.equal(h.root.dataset.theme,"dark");assert.equal(h.snapshots.length,0);
  h.click();assert.equal(h.snapshots.length,1);assert.ok(h.root.classList.contains("sl-theme-crossfade"));
  h.click();assert.equal(h.snapshots[0].skipped,true);assert.equal(h.root.dataset.theme,"light");assert.equal(h.snapshots.length,2);
  h.snapshots[0].apply();assert.equal(h.root.dataset.theme,"light","skipped callback is idempotent");
  h.snapshots[1].apply();assert.equal(h.root.dataset.themeMode,"system");assert.equal(h.root.dataset.theme,"dark");
  h.snapshots[1].done();await pause(0);assert.ok(!h.root.classList.contains("sl-theme-crossfade"));
  assert.equal(h.w.localStorage.getItem(themeKey),"system");
 }finally{h.dom.window.close();}
});
for(const phone of [false,true])test("CSS color fallback commits immediately and cleans up on "+(phone?"phone":"older browser"),async()=>{
 const h=setup({phone,native:phone,normal:phone});try{
  h.click();assert.equal(h.root.dataset.theme,"light");assert.equal(h.snapshots.length,0);
  assert.ok(h.root.classList.contains("sl-theme-colors"));
  h.click();assert.equal(h.root.dataset.themeMode,"system");assert.equal(h.root.dataset.theme,"dark");
  assert.ok(h.root.classList.contains("sl-theme-colors"));
  await pause(340);assert.ok(!h.root.classList.contains("sl-theme-colors"));
 }finally{h.dom.window.close();}
});
for(const flag of ["reduce","boot"])test("No extra theme animation in "+flag+" mode",()=>{
 const h=setup({native:true,[flag]:true});try{
  h.click();assert.equal(h.root.dataset.theme,"light");assert.equal(h.snapshots.length,0);
  assert.ok(!h.root.classList.contains("sl-theme-colors"));assert.ok(!h.root.classList.contains("sl-theme-crossfade"));
 }finally{h.dom.window.close();}
});
test("Phone performance optimization preserves motion and removes Lite mode",()=>{
 const h=setup({native:true,phone:true,lite:true});try{
  const button=h.d.querySelector("[data-performance-toggle]");
  assert.ok(button);
  assert.equal(h.root.dataset.slPerformance,"optimized");
  assert.match(button.textContent,/Performance on/);
  assert.doesNotMatch(button.textContent,/Lite/i);
  h.click();
  assert.ok(h.root.classList.contains("sl-theme-colors"),"theme color motion remains enabled");
  button.click();
  assert.equal(h.root.dataset.slPerformance,undefined);
  assert.match(button.textContent,/Performance off/);
 }finally{h.dom.window.close();}
});
test("Tablet Performance toggle preserves Normal preference and applies reversible optimization",()=>{
 const h=setup({tablet:true,normal:true});try{
  const button=h.d.querySelector("[data-performance-toggle]");
  assert.ok(button);
  assert.equal(h.root.dataset.slPerformance,undefined);
  assert.match(button.textContent,/Performance off/);
  assert.equal(h.w.localStorage.getItem("studylab-performance-optimization-v2"),"off");
  button.click();
  assert.equal(h.root.dataset.slPerformance,"optimized");
  assert.ok(h.d.getElementById("sl-performance-optimization-rules"));
  assert.match(button.textContent,/Performance on/);
  assert.match(button.querySelector("svg").innerHTML,/M20 4/,"restore the original leaf icon when enabled");
  button.click();
  assert.equal(h.root.dataset.slPerformance,undefined);
  assert.equal(h.d.getElementById("sl-performance-optimization-rules"),null);
  assert.equal(h.w.localStorage.getItem("studylab-performance-optimization-v2"),"off");
 }finally{h.dom.window.close();}
});
test("Midnight Blue Light mode has desktop and tablet palette rules",()=>{
 const roomCss=read("assets/css/study-room-themes.css");
 const tabletCss=read("assets/css/studylab-tablet.css");
 assert.match(roomCss,/data-room-theme="midnight-blue"\]\[data-room-mode="light"/);
 assert.match(tabletCss,/:has\(body\.study-room-page\[data-room-mode="light"\]\)/);
});
test("Study Room mode and palette transition without overwriting Home preferences",()=>{
 const h=setup({roomPage:true});try{
  assert.equal(h.body.dataset.roomTheme,"midnight-blue");assert.ok(!h.root.classList.contains("sl-theme-colors"));
  for(const palette of ["pinky","mint","charcoal","forest-green","lavender","warm-sand","ocean","midnight-blue"]){
   h.d.querySelector('[data-room-theme-choice="'+palette+'"]').click();
   assert.equal(h.body.dataset.roomTheme,palette);assert.equal(h.w.localStorage.getItem(paletteKey),palette);
   assert.ok(h.root.classList.contains("sl-theme-colors"));
  }
  h.d.querySelector('[data-room-mode-choice="light"]').click();
  assert.equal(h.root.dataset.theme,"dark","Study Room mode must not overwrite the site's global theme");assert.equal(h.body.dataset.roomMode,"light");
  assert.equal(h.w.localStorage.getItem(roomKey),"light");assert.equal(h.w.localStorage.getItem(themeKey),"dark");
  h.w.dispatchEvent(new h.w.StorageEvent("storage",{key:themeKey,newValue:"dark"}));
  assert.equal(h.root.dataset.theme,"dark","global theme remains isolated from the independent wide room mode");
 }finally{h.dom.window.close();}
});
test("Tablet Study Room mode controls do not swallow other click handlers",()=>{
 const h=setup({tablet:true,roomPage:true});try{
  const mode=h.d.querySelector('[data-room-mode-choice="light"]');
  let bubbled=0;
  h.d.addEventListener("click",event=>{if(event.target.closest("[data-room-mode-choice]"))bubbled++;});
  mode.click();
  assert.equal(h.body.dataset.roomMode,"light");
  assert.equal(h.w.localStorage.getItem(roomKey),"light");
  assert.equal(bubbled,1,"the mode click must remain available to normal delegated handlers");
  const unrelated=h.d.createElement("button");unrelated.id="roomAction";h.body.append(unrelated);
  let actionClicks=0;h.d.addEventListener("click",event=>{if(event.target.id==="roomAction")actionClicks++;});
  unrelated.click();
  assert.equal(actionClicks,1,"unrelated Study Room buttons must keep their click path");
 }finally{h.dom.window.close();}
});
test("System changes use fallback and retain saved choice",()=>{
 const h=setup({phone:true,normal:true});try{
  h.click();h.click();assert.equal(h.root.dataset.themeMode,"system");
  const query=h.media.get("(prefers-color-scheme: dark)");query.matches=false;query.listeners.forEach(fn=>fn());
  assert.equal(h.root.dataset.theme,"light");assert.equal(h.root.dataset.themeMode,"system");
  assert.equal(h.w.localStorage.getItem(themeKey),"system");assert.ok(h.root.classList.contains("sl-theme-colors"));
 }finally{h.dom.window.close();}
});
test("Study Room first paint uses the immediate ready contract without a retry gate",()=>{
 const html=read("study-room.html");
 assert.match(html,/window\.StudyLabFirstPaintReady\s*=\s*Promise\.resolve\(['"]ready['"]\)/,
  "Study Room must resolve its first-paint readiness immediately");
 assert.match(html,/<html\b(?=[^>]*\bdata-studylab-room(?:\s|>))/,
  "Study Room page identity must remain present");
 assert.ok(html.includes("assets/js/study-room.js?v="),
   "Study Room must load the current unified runtime");
  "Study Room must load the current unified runtime");
 assert.doesNotMatch(html,/data-sl-first-paint-pending|data-sl-first-paint-delayed|sl-first-paint-retry|function showRetry/,
  "The removed retry overlay and interaction gate must not return");
 assert.doesNotMatch(html,/assets\/js\/study-room-enhancements\.js/,
  "The obsolete Study Room enhancements script must not be reintroduced");
});
test("Transitions target paint properties, not page navigation or layout",()=>{
 const css=read("assets/css/main.css"),nav=read("assets/css/page-transitions.css");
 assert.match(css,/sl-theme-old-fade 220ms/);
 assert.match(css,/transition-property:background-color,color,border-color,box-shadow!important/);
 assert.match(css,/prefers-reduced-motion: no-preference/);
 assert.doesNotMatch(nav,/@view-transition\s*\{\s*navigation:\s*auto/);
 assert.doesNotMatch(room,/classList\.add\(['"]slr-crown-avatar|filter:drop-shadow\(0 0 3px var\(--slr-neon/);
 assert.match(read("assets/js/studylab-phone.js"),/StudyLabThemeMotion\.run\(apply,root\.dataset\.theme!==effective\)/);
});
