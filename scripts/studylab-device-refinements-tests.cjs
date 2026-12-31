const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const read=p=>fs.readFileSync(p,"utf8");
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function setup({phone=false,tablet=false,reduce=false,normal=false}={}){
 const dom=new JSDOM('<!doctype html><html class="sl-page-ready"><head></head><body><main id="surface"><a id="resource" href="/physics.html">Physics</a><a id="private" href="/study-room.html?token=test">Private</a><input id="edit"><div id="pull">Pull surface</div><div class="sl-pv-avatar-wrap"><div class="sl-pv-avatar" data-sl-zoom-photo role="button" tabindex="0" aria-label="View enlarged profile picture"><img class="sl-avatar-photo" src="/cropped.webp"></div></div></main></body></html>',{url:"https://studylab.invalid/index.html",runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document,root=d.documentElement;
 if(phone)root.dataset.slPhone="true";
 if(tablet)root.dataset.slTablet="true";
 if(normal)w.localStorage.setItem("studylab-performance-mode","normal");
 w.matchMedia=q=>({matches:q.includes("prefers-reduced-motion")?reduce:q.includes("hover: hover")?!phone&&!tablet:q.includes("pointer: coarse")?phone||tablet:false,addEventListener(){}});
 const copied=[],vibrations=[];
 Object.defineProperty(w.navigator,"clipboard",{value:{writeText:async value=>copied.push(value)}});
 Object.defineProperty(w.navigator,"vibrate",{value:ms=>vibrations.push(ms)});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event("close"));};
 w.eval(read("assets/js/main.js"));
 const img=d.querySelector(".sl-avatar-photo");
 Object.defineProperties(img,{complete:{value:true},naturalWidth:{value:320}});
 return {dom,w,d,root,copied,vibrations};
}
function context(h,id,shiftKey=false){
 const e=new h.w.MouseEvent("contextmenu",{bubbles:true,cancelable:true,shiftKey,clientX:20,clientY:40});
 h.d.getElementById(id).dispatchEvent(e);return e.defaultPrevented;
}
test("Desktop resource context menu is scoped, keyboard dismissible and copies only public same-origin links",async()=>{
 const h=setup();try{
  assert.equal(context(h,"private"),false);
  assert.equal(context(h,"edit"),false);
  assert.equal(context(h,"resource",true),false);
  assert.equal(context(h,"resource"),true);
  const menu=h.d.getElementById("sl-context-menu");
  assert.equal(menu.hidden,false);
  assert.equal(menu.querySelectorAll("svg").length,2);
  menu.lastElementChild.click();await pause(0);
  assert.deepEqual(h.copied,["https://studylab.invalid/physics.html"]);
  assert.equal(menu.hidden,true);
  assert.equal(context(h,"resource"),true);
  h.d.dispatchEvent(new h.w.KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
  assert.equal(menu.hidden,true);
 }finally{h.dom.window.close();}
});
for(const device of ["phone","tablet"])test("Touch devices retain native context menus: "+device,()=>{
 const h=setup({[device]:true});try{assert.equal(context(h,"resource"),false);assert.equal(h.d.getElementById("sl-context-menu"),null);}finally{h.dom.window.close();}
});
test("Profile zoom uses existing cropped image and restores focus",()=>{
 const h=setup({phone:true});try{
  const trigger=h.d.querySelector("[data-sl-zoom-photo]");
  trigger.querySelector("img").click();const dialog=h.d.getElementById("sl-photo-zoom");
  assert.equal(dialog.open,true);
  assert.equal(dialog.querySelector("img").src,"https://studylab.invalid/cropped.webp");
  dialog.querySelector("button").click();
  assert.equal(dialog.open,false);assert.equal(dialog.querySelector("img").hasAttribute("src"),false);
  assert.equal(h.d.activeElement,trigger);
  trigger.dispatchEvent(new h.w.KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true}));
  assert.equal(dialog.open,true);
  dialog.querySelector("button").click();
  assert.equal(h.d.querySelector(".sl-pv-zoom-photo"),null);
 }finally{h.dom.window.close();}
});
test("Haptics default off, preference is local, desktop unsupported",()=>{
 const h=setup({phone:true});try{
  const f=h.w.StudyLabDeviceFeedback;
  assert.equal(f.hapticsSupported(),true);assert.equal(f.hapticsEnabled(),false);
  assert.equal(f.setHaptics(true),true);assert.equal(f.hapticsEnabled(),true);
  assert.equal(h.w.localStorage.getItem("studylab-haptic-feedback-v1"),"on");
  assert.equal(f.setHaptics(false),true);assert.equal(f.hapticsEnabled(),false);
  assert.deepEqual(h.vibrations,[]);
 }finally{h.dom.window.close();}
 const d=setup();try{assert.equal(d.w.StudyLabDeviceFeedback.hapticsSupported(),false);}finally{d.dom.window.close();}
});
function drag(h,node,dx,dy){
 const emit=(type,x,y,touches=true)=>{
  const e=new h.w.Event(type,{bubbles:true,cancelable:true});
  Object.defineProperty(e,"touches",{value:touches?[{identifier:1,clientX:x,clientY:y}]:[]});
  node.dispatchEvent(e);return e.defaultPrevented;
 };
 emit("touchstart",100,20);const claimed=emit("touchmove",100+dx,20+dy);
 emit("touchend",100+dx,20+dy,false);return claimed;
}
test("Pull refresh requires a deliberate vertical gesture at the top and reuses registered handler",async()=>{
 const h=setup({phone:true});try{
  let calls=0,eligible=true;
  const node=h.d.getElementById("pull");
  assert.equal(drag(h,node,0,100),false);
  h.w.StudyLabPullRefresh.register("home",async()=>{calls++;},()=>eligible);
  assert.equal(drag(h,node,90,20),false);
  assert.equal(drag(h,h.d.getElementById("edit"),0,100),false);
  Object.defineProperty(h.w,"scrollY",{value:100,configurable:true});
  assert.equal(drag(h,node,0,100),false);
  Object.defineProperty(h.w,"scrollY",{value:0,configurable:true});
  assert.equal(drag(h,node,0,100),true);
  await pause(10);assert.equal(calls,1);
  assert.equal(drag(h,node,0,100),false,"cannot trigger another while busy");
  await pause(550);assert.equal(h.d.getElementById("sl-pull-refresh").hidden,true);
 }finally{h.dom.window.close();}
});
test("Shared styles preserve native disclosure/checkbox semantics and respect motion settings",()=>{
 const css=read("assets/css/main.css"),main=read("assets/js/main.js");
 assert.match(css,/details::details-content/);
 assert.match(css,/input\[type="checkbox"\]\[role="switch"\]:checked::before/);
 assert.match(css,/prefers-reduced-motion:no-preference/);
 assert.match(css,/sl-empty-arrive 220ms/);
 const roomHtml=read("study-room.html");
 assert.match(roomHtml,/<div class="room-mode-control" role="group" aria-label="Study Room appearance mode">/);
 for(const mode of ["light","dark","system"]) assert.match(roomHtml,new RegExp(`data-room-mode-choice="${mode}"`));
 assert.match(read("assets/js/studylab-profile-view.js"),/avatarNode\.toggleAttribute\("data-sl-zoom-photo",hasPhoto\)/);
 assert.doesNotMatch(read("assets/js/studylab-profile-view.js"),/sl-pv-zoom-photo/);
 assert.match(read("assets/js/study-room-realtime.js"),/StudyLabPullRefresh\?\.register\('room'/);
 assert.match(read("assets/js/home-panels.js"),/StudyLabPullRefresh\?\.register\('home'/);
 assert.match(read("assets/js/studylab-social.js"),/StudyLabPullRefresh\?\.register\('social'/);
 assert.doesNotMatch(main.slice(main.indexOf("/* Shared opt-in device refinements")),/location\.reload\(|\.rpc\(|\.from\(/);
});

test("Visual error feedback works with and without haptic hardware, and respects preferences",async()=>{
 for(const phone of [false,true]){
  const h=setup({phone,normal:phone});try{
   const node=h.d.getElementById("edit"),effects=[];
   h.w.CSS={supports:()=>true};
   node.getClientRects=()=>[{width:100,height:32}];
   node.animate=(frames,options)=>{const item={frames,options,cancelled:false,cancel(){this.cancelled=true}};effects.push(item);return item;};
   const f=h.w.StudyLabDeviceFeedback;
   assert.equal(f.shakeEnabled(),true);assert.equal(f.hapticsEnabled(),false);
   f.errorFeedback(node);assert.equal(effects.length,1);assert.equal(effects[0].options.duration,200);
   assert.deepEqual(Array.from(effects[0].frames,x=>x.translate),["0px 0","-4px 0","4px 0","-3px 0","3px 0","-1.5px 0","0px 0"]);
   assert.equal(h.vibrations.length,0);
   f.setHaptics(true);f.errorFeedback(node);
   assert.equal(effects[0].cancelled,true);assert.equal(h.vibrations.length,phone?1:0);
   f.setShake(false);f.errorFeedback(node);assert.equal(effects.length,2);
   f.setShake(true);h.root.dataset.slLite="on";f.errorFeedback(node);assert.equal(effects.length,2);
   delete h.root.dataset.slLite;node.dispatchEvent(new h.w.Event("invalid",{cancelable:true}));await pause(0);
   assert.equal(effects.length,3);
  }finally{h.dom.window.close();}
 }
 const h=setup({phone:true,reduce:true});try{
  const node=h.d.getElementById("edit");node.getClientRects=()=>[{}];
  node.animate=()=>{throw Error("must not animate with reduced motion");};
  h.w.StudyLabDeviceFeedback.setHaptics(true);h.w.StudyLabDeviceFeedback.errorFeedback(node);
  assert.equal(h.vibrations.length,0);
 }finally{h.dom.window.close();}
});
