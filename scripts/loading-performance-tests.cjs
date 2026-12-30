const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {JSDOM} = require('jsdom');
const read = p => fs.readFileSync(p,'utf8');
function harness(url='https://example.org/index.html') {
  const dom = new JSDOM('<html><head><link rel="stylesheet" href="assets/css/studylab-pet.css"></head><body></body></html>', {url,runScripts:'outside-only',pretendToBeVisual:true});
  const w = dom.window, timers = new Map(), frames = new Map(); let id=0;
  w.matchMedia = () => ({matches:false,addEventListener(){},removeEventListener(){}});
  w.setTimeout = (fn,ms) => {timers.set(++id,{fn,ms});return id;};
  w.clearTimeout = id => timers.delete(id);
  w.setInterval = () => ++id; w.clearInterval = () => {};
  w.requestAnimationFrame = fn => {frames.set(++id,fn);return id;};
  w.cancelAnimationFrame = id => frames.delete(id);
  const tick = ms => { for(const [id,t] of [...timers]) if(t.ms===ms){timers.delete(id);t.fn();} };
  const frame = () => { const queued=[...frames];frames.clear();for(const [,fn] of queued) fn(100); };
  return {dom,w,timers,frames,tick,frame};
}
async function flush(){for(let i=0;i<8;i++)await Promise.resolve();}
(async()=>{
  for(const saved of ['dark','light','system','invalid']) {
    const h=harness();h.w.localStorage.setItem('studylab-room-mode-v1',saved);
    h.w.sessionStorage.setItem('studylab-first-entry-in-tab-v2','1');
    h.w.eval(read('assets/js/page-boot.js'));
    assert.equal(h.w.document.documentElement.dataset.theme,saved==='light'||saved==='system'?'light':'dark');
    assert(h.w.document.documentElement.classList.contains('sl-booting'));
    h.w.document.dispatchEvent(new h.w.Event('DOMContentLoaded'));h.tick(0);await flush();h.frame();h.frame();
    assert(!h.w.document.documentElement.classList.contains('sl-booting'));
    h.dom.window.close();
  }
  // Tool documents sharing StudyLab’s theme resolve it before page styles.
  for (const file of fs.readdirSync("tools", {recursive: true}).filter(path => path.endsWith(".html"))) {
    const html = read(path.join("tools", file));
    const themeTag = /<script\s+src="\.\.\/\.\.\/assets\/js\/main\.js"\s*><\/script>/;
    const theme = html.search(themeTag);
    if (theme < 0) continue;
    const firstStyle = html.search(/<style\b|<link\s[^>]*rel="stylesheet"/i);
    assert.ok(theme < html.indexOf("</head>") && (firstStyle < 0 || theme < firstStyle),
      file + " loads the shared theme before its page styles");
  }

  // Fresh Home uses the chemistry intro. A load of a new document uses
  // rings on other entries. A cached document restores directly.
  for (const [palette, roomMode, expected] of [
    [null, null, 'system'], ['ocean', null, 'dark'], ['pinky', 'light', 'light']
  ]) {
    const h = harness('https://example.org/study-room.html');
    const root = h.w.document.documentElement;
    root.setAttribute('data-studylab-room', '');
    h.w.localStorage.setItem('studylab-room-mode-v1', 'dark');
    if (palette) h.w.localStorage.setItem('studylab-room-appearance-v1', palette);
    if (roomMode) h.w.localStorage.setItem('studylab-study-room-mode-choice-v2', roomMode);
    h.w.eval(read('assets/js/page-boot.js'));
    assert.equal(root.dataset.themeMode, expected);
    assert.equal(root.dataset.theme, expected === 'system' ? 'light' : expected);
    h.dom.window.close();
  }
  {
    const first=harness();
    first.w.eval(read('assets/js/page-boot.js'));
    const root=first.w.document.documentElement;
    assert(root.classList.contains('sl-first-intro'), 'fresh Home tab must show flask');
    assert(!root.classList.contains('sl-booting'), 'flask and rings must not overlap');
    assert.equal(first.w.sessionStorage.getItem('studylab-first-entry-in-tab-v2'),'1');
    const oldLoader=first.w.document.createElement('div');oldLoader.id='studylabLoader';
    first.w.document.body.append(oldLoader);
    first.w.dispatchEvent(new first.w.Event('pagehide'));
    assert(!first.w.document.getElementById('studylabLoader'), 'pagehide clears old flask');
    assert(!root.classList.contains('sl-first-intro'));
    first.dom.window.close();

    const returning=harness();
    returning.w.localStorage.setItem('studylab-first-welcome-intro-v2','1');
    returning.w.eval(read('assets/js/page-boot.js'));
    assert(returning.w.document.documentElement.classList.contains('sl-first-intro'),
      'returning student in fresh Home tab must also get flask');
    assert(!returning.w.document.documentElement.classList.contains('sl-booting'));
    returning.dom.window.close();

    const refresh=harness();
    Object.defineProperty(refresh.w.performance,'getEntriesByType',
      {value:()=>[{type:'reload'}],configurable:true});
    refresh.w.eval(read('assets/js/page-boot.js'));
    assert(refresh.w.document.documentElement.classList.contains('sl-booting'),
      'refresh must show the four rotating arcs');
    assert(!refresh.w.document.documentElement.classList.contains('sl-first-intro'));
    refresh.dom.window.close();

    const back=harness();
    Object.defineProperty(back.w.performance,'getEntriesByType',
      {value:()=>[{type:'back_forward'}],configurable:true});
    back.w.eval(read('assets/js/page-boot.js'));
    assert(back.w.document.documentElement.classList.contains('sl-booting'),
      'history navigation without BFCache must show rotating arcs');
    assert(!back.w.document.documentElement.classList.contains('sl-first-intro'));
    back.dom.window.close();

    const sameTab=harness();
    sameTab.w.sessionStorage.setItem('studylab-first-entry-in-tab-v2','1');
    sameTab.w.eval(read('assets/js/page-boot.js'));
    assert(sameTab.w.document.documentElement.classList.contains('sl-booting'),
      'returning to Home in same tab must show arcs');
    assert(!sameTab.w.document.documentElement.classList.contains('sl-first-intro'));
    sameTab.dom.window.close();

    const inner=harness('https://example.org/study-room.html');
    inner.w.eval(read('assets/js/page-boot.js'));
    assert(inner.w.document.documentElement.classList.contains('sl-booting'),
      'entering another StudyLab page must show rotating arcs');
    assert(!inner.w.document.documentElement.classList.contains('sl-first-intro'));
    inner.dom.window.close();

    const restored=harness();
    restored.w.sessionStorage.setItem('studylab-first-entry-in-tab-v2','1');
    restored.w.eval(read('assets/js/page-boot.js'));
    restored.w.document.dispatchEvent(new restored.w.Event('DOMContentLoaded'));
    restored.tick(0);await flush();restored.frame();restored.frame();
    assert(!restored.w.document.documentElement.classList.contains('sl-booting'));
    restored.w.dispatchEvent(new restored.w.Event('pagehide'));
    const restoreEvent=new restored.w.Event('pageshow');
    Object.defineProperty(restoreEvent,'persisted',{value:true});
    restored.w.dispatchEvent(restoreEvent);
    assert(!restored.w.document.documentElement.classList.contains('sl-booting'),
      'BFCache Back/Forward must immediately show the existing document');
    assert(restored.w.document.documentElement.classList.contains('sl-page-ready'),
      'a page left during startup is ready when restored');
    restored.tick(300);
    assert(!restored.w.document.documentElement.classList.contains('sl-booting'),
      'restored page must never remain blurred after rings finish');
    restored.dom.window.close();

    const home=read('index.html');
    assert(home.includes('sl-dropper-reagent'),'flask must contain matching green reagent');
    assert(home.includes('sl-flask-mark-a'),'intro uses science-themed background marks');
    assert(home.includes('html:not(.sl-first-intro) #studylabLoader'),
      'flask is hidden from the first paint on all non-fresh loads');
  }
  // Only four independent quarter-rings, not a GIF/canvas or progress bar.
  {
    const css=read('assets/css/page-boot.css');
    assert(css.includes('backdrop-filter: blur(3px)'));
    assert(css.includes('transform: translateZ(0)'), 'SL orbits/text must retain their own sharp compositing layer');
    assert(css.includes('#sl-boot-loader::before'), 'blur must stay in the loader background layer');
    assert(css.includes('.sl-boot-orbits, .sl-boot-name'), 'logo and text need their own foreground');
    assert(!/html\.sl-booting::before\s*\{[^}]*backdrop-filter/.test(css),
      'root overlay must not backdrop-blur the foreground logo');
    assert(css.includes('prefers-reduced-motion: reduce'));
    assert(css.includes('sl-boot-arc-rotate'));
    assert(css.includes('--rotation: -360deg'));
    assert(css.includes('--rotation: 360deg'));
    assert(!css.includes('sl-booting body { visibility: hidden'),
      'the live page must stay behind the translucent loader');
  }
  // The brand intro is always white even when the user's page uses a
  // light theme; cross-document transitions must not dim new loader frames.
  {
    const intro=read('assets/js/loader-splash.js');
    assert(intro.includes("text: 'rgba(245,252,255,'"));
    assert(!intro.includes("text: 'rgba(14,86,119,'"));
    const transition=read('assets/css/page-transitions.css');
    assert(transition.includes('::view-transition-new(root) { animation: none; opacity: 1; }'));
    assert(!/@view-transition\s*\{\s*navigation:\s*auto/.test(transition),
      'links must paint their destination without an outgoing document snapshot');
  }
  // Slow auth/CMS cannot indefinitely hide a usable page.
  {
    const h=harness();h.w.sessionStorage.setItem('studylab-first-entry-in-tab-v2','1');
    h.w.StudyLabContentReady=new Promise(()=>{});
    h.w.eval(read('assets/js/page-boot.js'));h.w.document.dispatchEvent(new h.w.Event('DOMContentLoaded'));h.tick(0);await flush();
    assert(h.w.document.documentElement.classList.contains('sl-booting'));
    h.tick(3000);await flush();h.frame();h.frame();assert(!h.w.document.documentElement.classList.contains('sl-booting'));h.dom.window.close();
  }
  // Managed Home/Room: readiness depends on layout, not the optional CMS or
  // account network. No minimum animation time; slow styles cannot flash old UI.
  {
    const h=harness();h.w.sessionStorage.setItem('studylab-first-entry-in-tab-v2','1');
    h.w.document.querySelector('link[rel="stylesheet"]').remove();
    let ready;h.w.StudyLabLayoutReady=new Promise(resolve=>{ready=resolve;});
    h.w.StudyLabContentReady=new Promise(()=>{});
    h.w.eval(read('assets/js/page-boot.js'));h.w.eval(read('assets/js/page-first-paint.js'));
    const root=h.w.document.documentElement;
    assert(root.hasAttribute('data-sl-first-paint-pending'));
    h.w.document.dispatchEvent(new h.w.Event('DOMContentLoaded'));h.tick(0);await flush();h.frame();
    assert(root.hasAttribute('data-sl-first-paint-pending'),'slow layout must remain covered');
    h.tick(12000);await flush();h.frame();
    assert(root.hasAttribute('data-sl-first-paint-pending'),'desktop timeout must keep the older shell covered');
    assert(h.w.document.getElementById('sl-first-paint-retry'),'slow desktop gets a recovery control');
    const sheet=h.w.document.createElement('link');
    sheet.rel='stylesheet';sheet.href='/layout.css';h.w.document.head.append(sheet);
    ready('ready');await flush();h.frame();
    assert(root.hasAttribute('data-sl-first-paint-pending'),'local stylesheet must finish before revealing the shell');
    sheet.dispatchEvent(new h.w.Event('load'));await flush();h.frame();
    assert(!h.w.document.getElementById('sl-first-paint-retry'),'late readiness removes the recovery control');
    assert(!root.hasAttribute('data-sl-first-paint-pending'),'reveal after layout and stylesheet readiness');
    assert(!root.classList.contains('sl-booting'));assert(root.classList.contains('sl-page-ready'));
    h.dom.window.close();
    const fresh=harness();fresh.w.document.querySelector('link[rel="stylesheet"]').remove();
    fresh.w.StudyLabLayoutReady=Promise.resolve('ready');
    fresh.w.eval(read('assets/js/page-boot.js'));fresh.w.eval(read('assets/js/page-first-paint.js'));
    const loader=fresh.w.document.createElement('div');loader.id='studylabLoader';fresh.w.document.body.append(loader);
    fresh.w.document.dispatchEvent(new fresh.w.Event('DOMContentLoaded'));await flush();fresh.frame();
    assert(!fresh.w.document.documentElement.classList.contains('sl-first-intro'),'no fixed first-intro duration');
    assert(!fresh.w.document.getElementById('studylabLoader'));
    fresh.dom.window.close();
  }
  // Storage denied and a blocked script/parser still recover via the hard deadline.
  {
    const h=harness();Object.defineProperty(h.w,'localStorage',{get(){throw Error('denied');}});
    h.w.eval(read('assets/js/page-boot.js'));h.tick(12000);
    assert(!h.w.document.documentElement.classList.contains('sl-booting'));h.dom.window.close();
  }
  for(const page of ['index.html','study-room.html']) {
    const h=harness('https://example.org/'+page);
    h.w.localStorage.setItem('studylab-pet-enabled','false');
    h.w.eval(read('assets/js/studylab-pet.js'));
    assert.equal(h.frames.size,0,'disabled pet must not schedule animation work');
    assert.equal(h.w.document.querySelectorAll('link[href*="studylab-pet.css"]').length,1);
    h.w.document.querySelector('[data-pet-enable]').click();
    assert(h.frames.size>0,'enable must restart pet animation');
    h.w.document.querySelector('[data-pet-disable]').click();h.frame();
    assert.equal(h.frames.size,0,'disable must stop animation work');
    h.w.document.querySelector('[data-pet-enable]').click();
    Object.defineProperty(h.w.document,'hidden',{value:true,configurable:true});h.frame();
    assert.equal([...h.frames.values()].filter(fn=>fn.name==='lifeLoop').length,0,'hidden tab must stop pet loop');
    Object.defineProperty(h.w.document,'hidden',{value:false,configurable:true});h.w.document.dispatchEvent(new h.w.Event('visibilitychange'));
    assert(h.frames.size>0,'visible tab must resume pet loop');h.dom.window.close();
  }
  {
    const h = harness();
    const {w} = h;
    w.eval(read("assets/js/studylab-pet.js"));
    const pet = w.document.querySelector(".sl-pet-character");
    assert.equal(pet.querySelector(".sl-pet-hem"), null);
    pet.dataset.plusModel = "orbit";
    function pointer(type, x, y) {
      const event = new w.MouseEvent(type, {bubbles:true,clientX:x,clientY:y,button:0});
      Object.defineProperty(event, "pointerId", {value: 1});
      pet.dispatchEvent(event);
    }
    pointer("pointerdown", 700, 350);
    for (let step = 1; step <= 15; step++) {
      pointer("pointermove", 700 + step * 7, 350 + step * 4);
      h.frame();
    }
    const rotation = parseFloat(pet.style.getPropertyValue("--pet-heading"));
    assert.ok(Math.abs(rotation) < 8, "Droplet art already faces down-right along the drag path");
    pointer("pointerup", 805, 410);
    h.dom.window.close();
  }
  for (const page of ["index.html","study-room.html","physics.html"]) {
    const h=harness("https://example.org/"+page);
    const {w}=h;
    const own="test-pet-owner";
    let time=100000, profile={display_name:"Dinusha",gender:"female"};
    w.Date.now=()=>time;
    w.StudyLabAccount={ready:Promise.resolve(),getUser:()=>({id:own}),getProfile:async()=>profile};
    w.eval(read("assets/js/studylab-pet.js"));
    await flush();
    const pet=w.document.querySelector(".sl-pet-character"), speech=w.document.querySelector("[data-pet-thought-text]");
    assert.equal(pet.dataset.eye,"pink");
    w.document.querySelector('[data-pet-eye="cyan"]').click();
    assert.equal(w.localStorage.getItem("studylab-pet-eye:"+own),"cyan");
    for(const model of ["default","codex","desk","rover","ghost","hood","tempo","cloud","orbit"]){
      pet.dataset.plusModel=model;
      w.dispatchEvent(new w.Event("wheel"));
      time+=6999;
      h.tick(7000);
      assert.notEqual(pet.dataset.state,"sleeping",model+" stays awake before seven seconds");
      time+=1;
      h.tick(1);
      assert.equal(pet.dataset.state,"sleeping",model+" sleeps at seven seconds");
      assert.ok(pet.querySelector(".sl-pet-zzz"));
      w.dispatchEvent(new w.Event("touchstart"));
      assert.equal(pet.dataset.state,"delighted",model+" wakes immediately on touch");
    }
    pet.getBoundingClientRect=()=>({left:640,top:280,width:90,height:80});
    function pointer(type,x,y) {
      const event=new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:y,button:0});
      Object.defineProperty(event,"pointerId",{value:1});
      pet.dispatchEvent(event);
    }
    pointer("pointerdown",685,295);pointer("pointerup",685,295);
    assert.equal(pet.dataset.state,"hit");
    assert.match(speech.textContent,/stop, Dinusha/i);
    for(let i=0;i<2;i++){pointer("pointerdown",685,295);pointer("pointerup",685,295);}
    assert.equal(pet.dataset.state,"angry");
    assert.equal(pet.dataset.danger,"true");
    time+=5100;
    h.tick(5100);
    assert.equal(pet.dataset.danger,"false");
    pointer("pointerdown",685,300);pointer("pointermove",695,300);
    assert.equal(pet.dataset.state,"scared");
    pointer("pointermove",800,300);
    assert.equal(pet.dataset.state,"dizzy");
    pointer("pointerup",800,300);
    function roomTimer(sessionPresenceState){
      w.dispatchEvent(new w.CustomEvent("studylab:study-room-timer",{detail:{ready:true,sessionPresenceState}}));
    }
    roomTimer("away");roomTimer("present");
    assert.equal(pet.dataset.state,"delighted");
    assert.match(speech.textContent,/back/i);
    const key="studylab-pet-memory-v2:"+own;
    assert.ok(JSON.parse(w.localStorage.getItem(key)).observations>0);
    assert.doesNotMatch(w.localStorage.getItem(key),/Dinusha/,"Names stay out of reaction memory");
    w.confirm=()=>true;
    w.document.querySelector(".sl-pet-reset-memory").click();
    assert.equal(JSON.parse(w.localStorage.getItem(key)).observations,0);
    h.dom.window.close();
  }
  // Math responses should retain readable text until both lazy assets settle.
  for (const cssEvent of ["load", "error"]) {
    const h = harness();
    const {w} = h;
    const answer = w.document.createElement("div");
    w.document.body.append(answer);
    w.marked = {parse: text => text};
    w.DOMPurify = {sanitize: text => text};
    w.eval(read("assets/js/ai-response-renderer.js"));
    w.StudyLabAIRenderer.render(answer, "$x$");
    w.katex = {render: (_, element) => { element.textContent = "styled equation"; }};
    w.document.querySelector("script[src*=katex]").dispatchEvent(new w.Event("load"));
    await flush();
    assert.equal(answer.textContent, "\\(x\\)");
    w.document.getElementById("studylab-ai-katex-css").dispatchEvent(new w.Event(cssEvent));
    await flush();
    assert.equal(answer.textContent, cssEvent === "load" ? "styled equation" : "\\(x\\)");
    h.dom.window.close();
  }

  // Repeat splash must never even acquire the canvas or schedule a frame.
  {
    const h=harness();h.w.document.body.innerHTML='<div id="studylabLoader"><canvas id="studylabSplashCanvas"></canvas></div>';
    h.w.sessionStorage.setItem('studylabSplashSeenV1','1');h.w.eval(read('assets/js/loader-splash.js'));assert.equal(h.frames.size,0);h.dom.window.close();
  }
  // Check actual deployment output: same style order/content, fewer requests,
  // no missing assets and stable content hashes on repeated builds.
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'studylab-css-'));
  try {
    fs.cpSync('assets',path.join(temp,'assets'),{recursive:true});
    const pages=fs.readdirSync('.').filter(x=>x.endsWith('.html'));
    for(const page of pages)fs.copyFileSync(page,path.join(temp,page));
    const build=()=>spawnSync(process.execPath,[path.resolve('scripts/bundle-styles.mjs')],{cwd:temp,encoding:'utf8'});
    const result=build();assert.equal(result.status,0,result.stderr);console.log(result.stdout.trim());
    const styleSequence=html=>[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*rel="stylesheet"[^>]*href="([^"?]+)(?:\?[^"]*)?"[^>]*>/g)].flatMap(m=>{
      if(m[1]!==undefined)return ['inline:'+m[1]];
      const href=m[2];if(href.includes('sl-bundle-'))return [...read(path.join(temp,href)).matchAll(/\/\* (assets\/css\/[^\n]+) \*\//g)].map(x=>x[1]);return [href];
    });
    for(const page of pages){
      const source=read(page),built=read(path.join(temp,page));
      assert.deepEqual(styleSequence(built),styleSequence(source),page+' cascade order');
      if(page==='index.html')console.log('Homepage stylesheet links:',(source.match(/rel="stylesheet"/g)||[]).length,'→',(built.match(/rel="stylesheet"/g)||[]).length);
      for(const m of built.matchAll(/href="(assets\/css\/sl-bundle-[^"]+)"/g)){
        const bundle=read(path.join(temp,m[1]));
        const members=[...bundle.matchAll(/\/\* (assets\/css\/[^\n]+) \*\//g)].map(x=>x[1]);
        const expected=members.map(p=>`/* ${p} */\n${read(p)}\n`).join('\n');
        assert.equal(bundle,expected,'every CSS rule preserved byte-for-byte');
      }
    }
    const once=read(path.join(temp,'index.html'));assert.equal(build().status,0);assert.equal(read(path.join(temp,'index.html')),once);
    // Build-time HTML injection must be correct, limited and repeatable.
    const sync=()=>spawnSync(process.execPath,[path.resolve('scripts/sync-page-boot.mjs')],{cwd:temp,encoding:'utf8'});
    const synced=sync();assert.equal(synced.status,0,synced.stderr);
    const firstRender=read(path.join(temp,'index.html'));
    assert.equal((firstRender.match(/id="sl-boot-loader"/g)||[]).length,1);
    assert.equal((firstRender.match(/class="sl-boot-ring"/g)||[]).length,4);
    assert(firstRender.includes('studylab-192.png?v=sl-infinity-20261127'));
    assert(firstRender.includes('<strong class="sl-boot-name">StudyLab</strong>'));
    assert.equal((firstRender.match(/id="sl-page-boot"/g)||[]).length,1);
    assert.equal(sync().status,0);
    assert.equal(read(path.join(temp,'index.html')),firstRender,
      'running loader injection twice must never duplicate markup');
    const syncedRoom=read(path.join(temp,'study-room.html'));
    const bootOverlay=source=>source.match(/<!-- StudyLab boot overlay:[\s\S]*?<!-- \/StudyLab boot overlay -->/)?.[0];
    const generatedRoomOverlay=bootOverlay(syncedRoom);
    const approvedRoomScene=read('assets/html/study-room-equation-boot.html').trimEnd();
    assert.ok(generatedRoomOverlay,'build output contains the generated Study Room loader');
    assert.ok(generatedRoomOverlay.includes(approvedRoomScene),
      'generated room loader includes the approved equation-scene template');
    assert.equal((syncedRoom.match(/class="sl-room-equation-boot"/g)||[]).length,1);
    assert.equal((syncedRoom.match(/id="sl-room-equation-boot-style"/g)||[]).length,1);
    assert.equal((syncedRoom.match(/id="sl-boot-loader"/g)||[]).length,1);
    assert.equal((syncedRoom.match(/class="sl-boot-ring"/g)||[]).length,4,'direct mobile room retains original rings');
    assert.equal((bootOverlay(syncedRoom).match(/class="sl-eq-fragment"/g)||[]).length,6);
    assert.match(bootOverlay(syncedRoom),/Assembling your study space/);
    assert.match(syncedRoom,/html\[data-studylab-room\]:not\(\[data-sl-phone\]\) #sl-boot-loader > \.sl-room-equation-boot/);
    const roomDoc=new JSDOM(syncedRoom).window.document;
    const approved=read('assets/js/studylab-phone.js').match(/assembly\.innerHTML = `(<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" class="sl-phone-equation-scene"[\s\S]*?<\/svg>)`;/)?.[1];
    assert.ok(approved,'approved phone scene present');
    assert.equal(roomDoc.querySelector('.sl-room-equation-boot svg').outerHTML,new JSDOM(approved).window.document.querySelector('svg').outerHTML,'wide loader uses identical SVG geometry');
    for(const page of pages.filter(x=>x!=='study-room.html')){
      const source=read(path.join(temp,page));
      assert.ok(!source.includes('id="sl-room-equation-boot-style"'),page+' keeps existing boot visual');
    }

    for (const page of pages) {
      const source = read(page).replace(/\r\n/g, '\n');
      const head = source.slice(0, source.indexOf('</head>'));
      const syncedPage = read(path.join(temp, page)).replace(/\r\n/g, '\n');
      if (source.includes('assets/js/main.js')) {
        const bootBlock = html => html.match(/<!-- StudyLab early appearance\/loading:[\s\S]*?<!-- \/StudyLab early appearance\/loading -->/)?.[0];
        if (page === 'study-room.html') {
          // Study Room keeps its own synchronous theme/mode hydration in source.
          // The shared loader/first-paint block is added to its deploy output by
          // sync-page-boot.mjs, so it must be checked after generation instead.
          const roomHydration = source.match(/<!-- Early theme\/mode\/boot hydration \(runs before styles paint to prevent FOUC\) -->[\s\S]*?<\/script>/)?.[0];
          assert.ok(roomHydration, page + ' keeps its source-specific early theme/mode hydration');
          assert.ok(roomHydration.includes('window.StudyLabFirstPaintReady = Promise.resolve'),
            page + ' marks the initial room layout ready before shared scripts');
          const firstStyle = source.search(/<link\b[^>]*rel="stylesheet"/i);
          assert.ok(firstStyle >= 0 && source.indexOf(roomHydration) < firstStyle,
            page + ' resolves its initial theme before stylesheets');

          const generatedBoot = bootBlock(syncedPage);
          assert.ok(generatedBoot, page + ' receives the shared early boot block in build output');
          for (const [asset, label] of [
            ['assets/css/page-boot.css', 'shared boot styles'],
            ['assets/css/page-first-paint.css', 'first-paint styles'],
            ['assets/js/page-boot.js', 'shared boot runtime'],
            ['assets/js/page-first-paint.js', 'first-paint runtime']
          ]) {
            assert.ok(generatedBoot.includes(read(asset).trimEnd()), page + ' injects ' + label);
          }
          assert.ok(generatedBoot.includes('id="sl-room-equation-boot-style"'),
            page + ' injects the Study Room equation-scene styles');
          assert.equal((syncedPage.match(/id="sl-boot-loader"/g) || []).length, 1,
            page + ' has one generated loader in build output');
        } else {
          assert.ok(bootBlock(source), page + ' has early boot in its source');
          assert.equal(bootBlock(source), bootBlock(syncedPage), page + ' uses the same boot code locally and in deploys');
          assert.equal((source.match(/id="sl-boot-loader"/g) || []).length, 1, page + ' has one loader before build');
        }
      }
      if (/src="assets\/js\/studylab-pet(?:-room)?\.js\b/.test(source)) {
        assert.equal((head.match(/data-sl-pet-style/g) || []).length, 1, page + ' loads pet CSS before paint');
      }
      if (source.includes('assets/js/studylab-plus.js')) {
        assert.ok(head.includes('assets/css/studylab-plus-ranks.css'), page + ' loads rank CSS before paint');
      }
    }
    // The deployment versioner is deterministic, keeps old version prefixes,
    // and changes the layout URL when a dynamically loaded CSS file changes.
    const version=()=>spawnSync(process.execPath,[path.resolve('scripts/version-assets.mjs')],{cwd:temp,encoding:'utf8'});
    const v=version();assert.equal(v.status,0,v.stderr);
    const versioned=read(path.join(temp,'index.html'));
    assert.match(versioned,/studylab-layout\.js\?v=[^"]+&amp;rev=[a-f0-9]{16}/);
    assert.equal(version().status,0);assert.equal(read(path.join(temp,'index.html')),versioned);
    const layoutTag=html=>html.match(/studylab-layout\.js\?[^"]+/)[0];
    fs.appendFileSync(path.join(temp,'assets/css/studylab-phone.css'),'\n/* changed layout dependency */\n');
    assert.equal(version().status,0);
    assert.notEqual(layoutTag(read(path.join(temp,'index.html'))),layoutTag(versioned),'dynamic CSS invalidates layout fingerprint');
    const room = read('study-room.html');
    assert.ok(room.indexOf('assets/css/study-room-manual.css') < room.indexOf('</head>'),
      'manual study panel is styled before the room paints');

    // The Study Room requests the redesigned core only on tablet/laptop/desktop.
    // Phone devices use the archived phone core/theme stack instead, without
    // downloading both style systems or changing the phone runtime.
    const roomStyleRegistrationScripts = [...room.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
      .map(match => match[1])
      .filter(source => source.includes('StudyLabRoomStyleGroup('));
    assert.equal(roomStyleRegistrationScripts.length,4,'four device-specific Study Room style groups are registered');
    function roomStylesFor(layout) {
      const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>',
        {url:'https://example.org/study-room.html',runScripts:'dangerously'});
      const {window} = dom;
      window.document.documentElement.dataset.slLayout = layout;
      for (const source of roomStyleRegistrationScripts) {
        const script = window.document.createElement('script');
        script.textContent = source;
        window.document.head.append(script);
        script.remove();
      }
      const styles = [...window.document.querySelectorAll('link[data-sl-room-device-style]')]
        .map(link => ({group:link.dataset.slRoomDeviceStyle,path:new URL(link.href).pathname}));
      return {dom,window,styles};
    }
    const phoneStyles = roomStylesFor('phone');
    const phonePaths = phoneStyles.styles.map(item => item.path);
    assert.ok(phonePaths.includes('/assets/css/study-room-phone-core.css'));
    assert.ok(phonePaths.includes('/assets/css/study-room-illustrated-glass.css'));
    assert.ok(phonePaths.includes('/assets/css/study-room-mini-glass.css'));
    assert.ok(!phonePaths.includes('/assets/css/study-room.css'),
      'phone must not request the redesigned Study Room core');
    phoneStyles.dom.window.close();

    for (const layout of ['tablet','laptop','desktop']) {
      const deviceStyles = roomStylesFor(layout);
      const paths = deviceStyles.styles.map(item => item.path);
      assert.deepEqual(paths,['/assets/css/study-room.css'],
        layout + ' requests only the redesigned Study Room core');
      deviceStyles.dom.window.close();
    }

    const resizeStyles = roomStylesFor('phone');
    resizeStyles.window.document.documentElement.dataset.slLayout = 'tablet';
    resizeStyles.window.dispatchEvent(new resizeStyles.window.CustomEvent('studylab:layout-change'));
    const tabletAfterResize = [...resizeStyles.window.document.querySelectorAll('link[data-sl-room-device-style]')]
      .map(link => new URL(link.href).pathname);
    assert.deepEqual(tabletAfterResize,['/assets/css/study-room.css'],
      'phone-to-tablet changes unload phone CSS and load the redesigned core');
    resizeStyles.dom.window.close();

  } finally {fs.rmSync(temp,{recursive:true,force:true});}
  console.log('PASS: early themes, slow/failed startup recovery, disabled/hidden pet suspension and restart, repeat splash, CSS cascade/content preservation and bundle idempotence.');
})().then(()=>{
  const result=spawnSync(process.execPath,[path.join(__dirname,"studylab-xp-tests.cjs")],{stdio:"inherit"});
  if(result.error)throw result.error;
  assert.equal(result.status,0,"XP release checks");
}).catch(e=>{console.error(e);process.exitCode=1;});
