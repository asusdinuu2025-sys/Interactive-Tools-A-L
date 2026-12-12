const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {JSDOM}=require('jsdom');
const source=fs.readFileSync('assets/js/studylab-pet.js','utf8');
const css=fs.readFileSync('assets/css/studylab-pet.css','utf8');
const start=source.indexOf('  const glidePhysics =');
const end=source.indexOf('  function glideAllowed()',start);
const physics=vm.runInNewContext('(()=>{const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));'+source.slice(start,end)+';return {glidePhysics,nearWall,advanceGlide};})()');
const bounds={minX:40,maxX:360,minY:80,maxY:680};
test('Friction slows motion, corner impact reflects both axes and loses energy',()=>{
 let step=physics.advanceGlide({vx:1000,vy:1000},350,670,bounds,.032);
 assert.equal(step.bump,true);assert.ok(step.vx<0&&step.vy<0);
 assert.ok(Math.hypot(step.vx,step.vy)<Math.hypot(1000,1000));
 assert.ok(step.x<360&&step.x>340);assert.ok(step.y<680&&step.y>660);
 const next=physics.advanceGlide(step,step.x,step.y,bounds,.016);
 assert.ok(next.x<360&&next.y<680);assert.equal(next.bump,false);
});
test('Slow approach warns near a wall, not while moving away or stationary',()=>{
 assert.equal(physics.nearWall(348,300,20,0,bounds),true);
 assert.equal(physics.nearWall(348,300,-20,0,bounds),false);
 assert.equal(physics.nearWall(348,300,0,0,bounds),false);
 assert.equal(physics.nearWall(200,300,20,0,bounds),false);
});
test('Tiny viewports remain bounded without oscillating against a collapsed axis',()=>{
 const tiny={minX:40,maxX:40,minY:80,maxY:80};
 const n=physics.advanceGlide({vx:900,vy:900},40,80,tiny,.04);
 assert.equal(n.x,40);assert.equal(n.y,80);assert.equal(n.vx,0);assert.equal(n.vy,0);
});
test('Every trajectory loses energy and settles within the hard motion budget',()=>{
 for(const [vx,vy] of [[1500,0],[100,100],[0,-1500],[-800,-500]]){
  let g={vx,vy},x=200,y=300,elapsed=0;
  while(Math.hypot(g.vx,g.vy)>=physics.glidePhysics.minSpeed&&elapsed<physics.glidePhysics.maxDuration){
   const n=physics.advanceGlide(g,x,y,bounds,.016);
   assert.ok(n.x>=bounds.minX&&n.x<=bounds.maxX&&n.y>=bounds.minY&&n.y<=bounds.maxY);
   assert.ok(Math.hypot(n.vx,n.vy)<=Math.hypot(g.vx,g.vy)+1e-9);
   g=n;x=n.x;y=n.y;elapsed+=16;
  }
  assert.ok(elapsed<=4020);
 }
});
function setup({phone=false,lite=false,reduce=false}={}){
 const dom=new JSDOM('<!doctype html><body></body>',{url:'https://studylab.invalid/',pretendToBeVisual:true,runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 w.innerWidth=400;w.innerHeight=760;
 if(phone)d.documentElement.dataset.slPhone='true';
 if(lite)d.documentElement.dataset.slLite='on';
 w.matchMedia=q=>({matches:reduce&&q.includes('reduced-motion'),addEventListener(){}});
 let clock=1000,seq=0;const frames=new Map();
 Object.defineProperty(w.performance,'now',{value:()=>clock});
 w.requestAnimationFrame=fn=>{frames.set(++seq,fn);return seq;};
 w.cancelAnimationFrame=id=>frames.delete(id);
 w.eval(source);
 const pet=d.querySelector('.sl-pet-character');
 function tick(ms){clock+=ms;const run=[...frames.values()];frames.clear();run.forEach(fn=>fn(clock));}
 function pos(){return phone?[parseFloat(pet.style.left),parseFloat(pet.style.top)]:pet.style.transform.match(/translate3d\(([^,]+), ([^,]+),/).slice(1,3).map(Number.parseFloat);}
 function pointer(type,x,y,id=1){const e=new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:y,button:0});Object.defineProperty(e,'pointerId',{value:id});pet.dispatchEvent(e);}
 return {dom,w,d,pet,tick,pos,pointer};
}
test('Live pet glides, warns, bounces and settles across Free and Plus model selections',()=>{
 for(const model of ['default','codex','desk','rover','ghost','hood','tempo','orbit','cloud']){
  const h=setup({phone:model==='ghost'||model==='cloud'});try{
   h.pet.dataset.plusModel=model;h.pet.dataset.plusSunglasses='on';h.pet.dataset.plusMouth='none';
   const [x,y]=h.pos();
   h.pointer('pointerdown',x,y);h.tick(16);
   h.pointer('pointermove',345,y);h.tick(10);h.pointer('pointerup',345,y);
   assert.equal(h.pet.dataset.petGlide,'true',model);
   const phone=model==='ghost'||model==='cloud';
   const key=phone?'studylab-phone-pet-position':'studylab-pet-x';
   assert.ok(h.w.localStorage.getItem(key),model+' saves release anchor');
   let hit=false,near=false;
   for(let i=0;i<255;i++){h.tick(16);hit ||= h.pet.dataset.petGlideFace==='bump';near ||= h.pet.dataset.petGlideFace==='near';}
   assert.ok(hit,model+' must bounce');assert.equal(h.pet.hasAttribute('data-pet-glide'),false);
   assert.equal(h.pet.dataset.plusSunglasses,'on');assert.equal(h.pet.dataset.plusMouth,'none');
   assert.ok(h.pos()[0]>=0&&h.pos()[0]<=400);
  }finally{h.dom.window.close();}
 }
});
test('Held release, cancel, regrab and accessibility modes do not launch unwanted movement',()=>{
 for(const mode of ['hold','cancel','lite','reduce','catch']){
  const h=setup({lite:mode==='lite',reduce:mode==='reduce'});
  try{
   const [x,y]=h.pos();h.pointer('pointerdown',x,y);h.tick(16);h.pointer('pointermove',340,y);
   h.tick(mode==='hold'?200:10);h.pointer(mode==='cancel'?'pointercancel':'pointerup',340,y);
   if(mode==='catch'){assert.equal(h.pet.dataset.petGlide,'true');h.pointer('pointerdown',...h.pos(),2);h.pointer('pointerup',...h.pos(),2);}
   assert.equal(h.pet.hasAttribute('data-pet-glide'),false,mode);
  }finally{h.dom.window.close();}
 }
});
test('Reactions preserve sunglasses, hidden mouths and model geometry',()=>{
 assert.match(css,/data-pet-glide-face="near"/);
 assert.match(css,/data-pet-glide-face="bump"/);
 assert.match(css,/not\(\[data-plus-mouth="none"\],\[data-plus-model="orbit"\],\[data-plus-model="cloud"\]\)/);
 assert.match(css,/data-pet-glide="true"\][^{]*\{\s*transition:none!important/);
 assert.doesNotMatch(source.slice(start,end),/fetch\(|localStorage|\.rpc\(/);
});

test('Slow final approach shows nervous face without needing a collision and clears on regrab',()=>{
 const h=setup();try{
  const [x,y]=h.pos();h.pointer('pointerdown',x,y);h.tick(16);h.pointer('pointermove',345,y);
  h.tick(140);h.pointer('pointermove',347,y);h.tick(10);h.pointer('pointerup',347,y);
  assert.equal(h.pet.dataset.petGlide,'true');
  h.tick(16);assert.equal(h.pet.dataset.petGlideFace,'near');
  let bump=false;
  for(let i=0;i<255;i++){h.tick(16);bump ||= h.pet.dataset.petGlideFace==='bump';}
  assert.equal(bump,false);assert.equal(h.pet.hasAttribute('data-pet-glide'),false);
  assert.equal(h.pet.dataset.petGlideFace,'near');
  h.pointer('pointerdown',...h.pos(),2);
  assert.equal(h.pet.hasAttribute('data-pet-glide-face'),false);
  h.pointer('pointerup',...h.pos(),2);
 }finally{h.dom.window.close();}
});

test('Four-second budget and continuous collision motion are refresh-rate independent',()=>{
 assert.equal(physics.glidePhysics.maxDuration,4000);
 const roomy={minX:0,maxX:5000,minY:0,maxY:5000};
 let g={vx:1500,vy:0},x=500,y=500,elapsed=0;
 while(Math.hypot(g.vx,g.vy)>=physics.glidePhysics.minSpeed&&elapsed<4000){
  const n=physics.advanceGlide(g,x,y,roomy,.016);g=n;x=n.x;y=n.y;elapsed+=16;
 }
 assert.ok(elapsed>3500&&elapsed<=4000);
 const full=physics.advanceGlide({vx:1100,vy:700},350,670,bounds,.032);
 const half=physics.advanceGlide({vx:1100,vy:700},350,670,bounds,.016);
 const rest=physics.advanceGlide(half,half.x,half.y,bounds,.016);
 for(const key of ['x','y','vx','vy'])assert.ok(Math.abs(full[key]-rest[key])<1e-7,key);
});
