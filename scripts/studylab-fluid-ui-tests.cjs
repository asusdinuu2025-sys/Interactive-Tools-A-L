const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {JSDOM}=require('jsdom');
const read=p=>fs.readFileSync(p,'utf8');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function setup({reduce=false,transparent=false,phone=false}={}){
 const dom=new JSDOM('<!doctype html><html class="sl-page-ready"><body><nav class="sl-phone-nav"><button aria-current="page">Home</button><button>Study</button></nav><div id="stat">120</div><div id="source"><div class="room-avatar"></div></div><div id="profile"></div></body></html>',{url:'https://studylab.invalid/index.html',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,d=w.document,root=d.documentElement,queries=new Map(),effects=[];
 if(phone)root.dataset.slPhone='true';
 w.matchMedia=q=>{
  if(!queries.has(q))queries.set(q,{matches:q.includes('reduced-motion')?reduce:q.includes('reduced-transparency')?transparent:false,listeners:[],addEventListener(type,fn){this.listeners.push(fn);}});
  return queries.get(q);
 };
 w.Element.prototype.animate=function(frames,options){const record={node:this,frames,options,cancelled:false,cancel(){this.cancelled=true}};effects.push(record);return record;};
 const rect=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const measure=(node,geometry)=>{node.getClientRects=()=>[geometry];node.getBoundingClientRect=()=>geometry;};
 const group=d.querySelector('nav'),buttons=[...group.children],stat=d.getElementById('stat'),source=d.getElementById('source'),profile=d.getElementById('profile');
 measure(group,rect(20,400,200,54));measure(buttons[0],rect(24,405,96,44));measure(buttons[1],rect(120,405,96,44));
 measure(stat,rect(0,10,90,26));measure(source,rect(0,0,60,60));measure(source.firstElementChild,rect(8,8,40,40));measure(profile,rect(100,100,300,300));
 w.eval(read('assets/js/main.js'));
 return {dom,w,d,root,queries,effects,group,buttons,stat,source,profile,api:w.StudyLabFluidUI};
}
test('Sliding indicator follows selected control without inserting a child or changing accessibility state',async()=>{
 const h=setup({phone:true});try{
  h.api.syncSegments();await pause(50);
  assert.equal(h.group.children.length,2);
  assert.equal(h.group.hasAttribute('data-sl-fluid-pill'),true);
  assert.equal(h.group.style.getPropertyValue('--sl-pill-x'),'4px');
  assert.equal(h.group.style.getPropertyValue('--sl-pill-w'),'96px');
  h.buttons[0].removeAttribute('aria-current');h.buttons[1].setAttribute('aria-current','page');
  await pause(50);
  assert.equal(h.group.style.getPropertyValue('--sl-pill-x'),'100px');
  h.buttons[1].removeAttribute('aria-current');await pause(50);
  assert.equal(h.group.hasAttribute('data-sl-fluid-pill'),false);
 }finally{h.dom.window.close();}
});
test('Reduced transparency is persisted and system accessibility takes precedence',()=>{
 const h=setup();try{
  assert.equal(h.root.hasAttribute('data-sl-reduce-transparency'),false);
  assert.equal(h.api.setTransparency(true),true);assert.equal(h.root.hasAttribute('data-sl-reduce-transparency'),true);
  assert.equal(h.w.localStorage.getItem('studylab-reduced-transparency-v1'),'on');
  h.api.setTransparency(false);assert.equal(h.root.hasAttribute('data-sl-reduce-transparency'),false);
  const q=h.queries.get('(prefers-reduced-transparency: reduce)');q.matches=true;q.listeners.forEach(fn=>fn());
  assert.equal(h.root.hasAttribute('data-sl-reduce-transparency'),true);h.api.setTransparency(false);
  assert.equal(h.api.transparencyEnabled(),true);
 }finally{h.dom.window.close();}
});
test('Numerical statistics update immediately, animate genuine changes only, skip guest placeholders and Lite mode',()=>{
 const h=setup();try{
  h.api.setMetric(h.stat,125);assert.equal(h.stat.textContent,'125');assert.equal(h.effects.length,1);
  assert.equal(h.effects[0].options.duration,220);
  h.api.setMetric(h.stat,125);assert.equal(h.effects.length,1);
  h.api.setMetric(h.stat,'—');assert.equal(h.effects[0].cancelled,true);assert.equal(h.effects.length,1);
  h.api.setMetric(h.stat,130);assert.equal(h.effects.length,1);
  h.root.dataset.slLite='on';h.api.setMetric(h.stat,131);assert.equal(h.stat.textContent,'131');assert.equal(h.effects.length,1);
 }finally{h.dom.window.close();}
});
test('Profile origin is clamped and motion preference suppresses it',()=>{
 const h=setup();try{
  h.api.profileOrigin(h.profile,h.source);
  assert.equal(h.profile.style.getPropertyValue('--sl-profile-x'),'-28px');
  h.root.dataset.slLite='on';h.api.profileOrigin(h.profile,h.source);
  assert.equal(h.profile.style.getPropertyValue('--sl-profile-x'),'');
 }finally{h.dom.window.close();}
});
test('Scroll memory is per-route, bounded and not stored in localStorage',()=>{
 const h=setup();try{
  const m=h.api.createScrollMemory();m.save('home',428);m.save('learn',180);m.save('ranks',92);
  assert.equal(m.get('home'),428);assert.equal(m.get('learn'),180);assert.equal(m.get('new'),0);
  m.save('home',350);assert.equal(m.get('home'),350);
  for(let i=0;i<33;i++)m.save('route'+i,i+1);
  assert.equal(m.get('home'),0);assert.equal(m.get('route32'),33);
  assert.equal(h.w.localStorage.getItem('scroll'),null);
 }finally{h.dom.window.close();}
});
test('Scroll edge state follows page scroll without overlaying content',async()=>{
 const h=setup();try{
  Object.defineProperty(h.w,'scrollY',{value:48,configurable:true});
  h.w.dispatchEvent(new h.w.Event('scroll'));await pause(50);
  assert.equal(h.root.hasAttribute('data-sl-scroll-edge'),true);
  Object.defineProperty(h.w,'scrollY',{value:0,configurable:true});h.w.dispatchEvent(new h.w.Event('scroll'));await pause(50);
  assert.equal(h.root.hasAttribute('data-sl-scroll-edge'),false);
 }finally{h.dom.window.close();}
});
test('Scoped styles and integration preserve existing routes, search and popup lifecycle',()=>{
 const css=read('assets/css/main.css'),phone=read('assets/js/studylab-phone.js'),search=read('assets/js/study-dashboard.js');
 assert.match(css,/--sl-fluid-spring:cubic-bezier/);
 assert.match(css,/data-sl-fluid-pill\]::before/);
 assert.match(css,/data-sl-reduce-transparency/);
 assert.match(read('assets/css/studylab-phone.css'),/backdrop-filter:blur\(14px\) saturate\(125%\)/);
 assert.match(read('assets/css/studylab-desktop-home.css'),/transition:width 260ms var\(--sl-fluid-ease\)/);
 assert.match(read('assets/css/study-room-illustrated-glass.css'),/#goalProgressBar,\.slr-focus-track/);
 assert.match(read('assets/css/studylab-profile-view.css'),/sl-fluid-profile-enter 280ms/);
 assert.match(read('assets/css/studylab-plus.css'),/sl-fluid-popup-enter 260ms/);
 assert.match(phone,/homeScroll\?\.save\(previousRoute\|\|'home-overview',window\.scrollY\)/);
 assert.match(phone,/roomScroll\?\.get\(view\)/);
 assert.match(search,/panel\.inert=true/);
 assert.match(search,/if\(!button\.classList\.contains\("is-open"\)\)return/);
 assert.match(read('assets/js/studylab-workspace.js'),/Reduce transparency/);
 assert.doesNotMatch(read('assets/js/main.js').split('/* Fluid UI layer:')[1],/\.rpc\(|\.from\(|fetch\(/);
});
