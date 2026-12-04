const assert=require("node:assert/strict"),fs=require("node:fs"),{JSDOM}=require("jsdom");
const wait=()=>new Promise(r=>setTimeout(r,45));

async function checkViewportPlacement() {
  const dom = new JSDOM('<!doctype html><body></body>', {
    url: 'https://studylab.invalid/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  const w = dom.window;
  const root = w.document.documentElement;
  const viewport = new w.EventTarget();
  w.visualViewport = viewport;
  w.matchMedia = () => ({matches: true});
  let measurePet;
  w.ResizeObserver = class {
    constructor(callback) { measurePet = callback; }
    observe() {}
  };
  const positionKey = 'studylab-phone-pet-position';
  const savedPhonePosition = JSON.stringify({x: .8, y: .85});
  w.localStorage.setItem(positionKey, savedPhonePosition);
  w.localStorage.setItem('studylab-pet-x', '1050');
  w.localStorage.setItem('studylab-pet-y', '650');

  function resize(width, height, visible = {}) {
    w.innerWidth = width;
    w.innerHeight = height;
    Object.assign(viewport, {width, height, offsetLeft: 0, offsetTop: 0}, visible);
    viewport.dispatchEvent(new w.Event('resize'));
    return new Promise(resolve => w.requestAnimationFrame(() => w.requestAnimationFrame(resolve)));
  }

  try {
    await resize(1366, 768);
    w.eval(fs.readFileSync('assets/js/studylab-pet.js', 'utf8'));
    const pet = w.document.querySelector('.sl-pet-character');
    const wide = () => pet.style.transform.match(/translate3d\(([^,]+), ([^,]+),/).slice(1, 3).map(parseFloat);
    const phone = () => [parseFloat(pet.style.left), parseFloat(pet.style.top)];
    assert.deepEqual(wide(), [1050, 650]);

    await resize(1366, 768, {width: 740, height: 400, offsetLeft: 110, offsetTop: 60});
    assert.deepEqual(wide(), [805, 378]);
    await resize(1366, 768);
    assert.deepEqual(wide(), [1050, 650]);

    root.setAttribute('data-sl-phone', 'true');
    await resize(390, 844);
    assert.deepEqual(phone(), [390 * .8, 844 * .85]);
    await resize(844, 390, {width: 540, height: 350, offsetLeft: 120, offsetTop: 10});
    assert.equal(phone()[0], 615);
    assert.equal(w.localStorage.getItem(positionKey), savedPhonePosition);

    function pointer(type, id, x, y) {
      const event = new w.MouseEvent(type, {bubbles: true, clientX: x, clientY: y, button: 0});
      Object.defineProperty(event, 'pointerId', {value: id});
      pet.dispatchEvent(event);
    }

    const landscapePosition = phone();
    pointer('pointerdown', 1, ...landscapePosition);
    pointer('pointermove', 1, 240, 160);
    assert.deepEqual(phone(), [240, 160]);
    pointer('lostpointercapture', 1, 240, 160);
    assert.deepEqual(phone(), landscapePosition);
    assert.equal(w.localStorage.getItem(positionKey), savedPhonePosition);

    pointer('pointerdown', 2, ...landscapePosition);
    pointer('pointermove', 2, 300, 180);
    pointer('pointerup', 2, 300, 180);
    assert.notEqual(w.localStorage.getItem(positionKey), savedPhonePosition);

    root.removeAttribute('data-sl-phone');
    await resize(1366, 768);
    assert.deepEqual(wide(), [1050, 650]);
    assert.equal(pet.style.left, '');
    assert.equal(pet.style.top, '');

    root.setAttribute('data-sl-phone', 'true');
    await resize(844, 390);
    assert.deepEqual(phone(), [300, 180]);

    Object.defineProperties(pet, {offsetWidth: {value: 92}, offsetHeight: {value: 92}});
    const slider = w.document.querySelector('#studylabPetPanel input[type="range"]');
    slider.value = '140';
    slider.dispatchEvent(new w.Event('input'));
    measurePet();
    await resize(844, 390);
    pointer('pointerdown', 3, ...phone());
    pointer('pointermove', 3, 1000, 370);
    assert.deepEqual(phone(), [844 - 92 * .7, 390 - 92 * .7 - 6]);
    pointer('pointerup', 3, 1000, 370);

    assert.equal(w.document.querySelectorAll('#studylabPetStage').length, 1);
    console.log('PASS: one pet keeps separate phone and wide anchors, clamps to the visual viewport, and recovers from lost pointer capture.');
  } finally {
    w.close();
  }
}

(async()=>{const dom=new JSDOM('<!doctype html><html><body><div id="studylabPetStage"><div class="sl-pet-character"></div></div></body></html>',{url:"https://studylablk.netlify.app/study-room",pretendToBeVisual:true,runScripts:"outside-only"});const w=dom.window,d=w.document,stage=d.getElementById("studylabPetStage");let raises=0,lowers=0,shown=false;
try{
 stage.showPopover=()=>{shown=true;raises++;};stage.hidePopover=()=>{shown=false;lowers++;};const matches=stage.matches.bind(stage);stage.matches=s=>s===":popover-open"?shown:matches(s);
 w.eval(fs.readFileSync("assets/js/studylab-pet-layer.js","utf8"));w.StudyLabPetLayer.mount(stage);await wait();assert.equal(shown,false);const idleRaises=raises;await wait();assert.equal(raises,idleRaises);
 const first=d.createElement("dialog");first.open=true;d.body.append(first);await wait();assert.equal(shown,true);assert.equal(stage.getAttribute("popover"),"manual");assert.equal(d.querySelectorAll("#studylabPetStage").length,1);
 const second=d.createElement("dialog");second.open=true;d.body.append(second);await wait();assert.equal(shown,true);assert.ok(raises>=2);assert.ok(lowers>=1);
 second.remove();first.remove();await wait();assert.equal(shown,false);assert.equal(stage.hasAttribute("popover"),false);
 d.documentElement.classList.add("sl-booting");await wait();assert.equal(shown,true);
 const gateway=d.createElement("div");gateway.id="studylab-auth-gateway";d.body.append(gateway);await wait();assert.equal(shown,false);
 gateway.hidden=true;await wait();assert.equal(shown,true);stage.classList.add("is-disabled");await wait();assert.equal(shown,false);
 stage.classList.remove("is-disabled");d.documentElement.classList.remove("sl-booting");await wait();assert.equal(shown,false);
 const css=fs.readFileSync("assets/css/studylab-pet.css","utf8");assert.match(css,/sl-pet-elevated\[popover\]/);assert.match(css,/sl-pet-elevated::backdrop/);
 console.log("PASS: pet top-layer lifecycle for nested dialogs and loading, auth gate, disabled state, single pet and nonblocking backdrop.");
}finally{w.close();}})().catch(e=>{console.error(e);process.exitCode=1});

checkViewportPlacement().catch(error => { console.error(error); process.exitCode = 1; });
