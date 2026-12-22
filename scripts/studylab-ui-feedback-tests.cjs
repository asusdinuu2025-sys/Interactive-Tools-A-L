const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const read=p=>fs.readFileSync(p,"utf8");
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function setup({phone=false,tablet=false,lite=false,reduced=false}={}){
 const dom=new JSDOM('<!doctype html><html><head></head><body><span id="help">Description</span><button id="control" title="Open settings" aria-describedby="help">Settings</button><button id="disabled" disabled>Disabled</button></body></html>',{url:"https://studylab.invalid/index.html",runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document,root=d.documentElement;
 if(phone)root.dataset.slPhone="true";
 if(tablet)root.dataset.slTablet="true";
 if(lite)w.localStorage.setItem("studylab-performance-mode","lite");
 w.matchMedia=q=>({matches:q.includes("hover: hover")||(reduced&&q.includes("reduced-motion")),addEventListener(){}});
 w.CSS={supports:()=>true};
 const animations=[];
 w.Element.prototype.animate=function(frames,options){const record={node:this,frames,options,cancelled:false,cancel(){this.cancelled=true}};animations.push(record);return record;};
 w.eval(read("assets/js/main.js"));
 const control=d.getElementById("control");
 function pointer(node,type,{pointerType="mouse",relatedTarget=null}={}){
  const event=new w.MouseEvent(type,{bubbles:true,button:0,relatedTarget});
  Object.defineProperties(event,{pointerId:{value:1},pointerType:{value:pointerType}});
  node.dispatchEvent(event);
 }
 return {dom,w,d,root,animations,control,pointer};
}
test("Button feedback preserves the click, uses independent scale, and releases outside the control",()=>{
 const h=setup();try{
  let clicks=0;h.control.onclick=()=>clicks++;
  h.pointer(h.control,"pointerdown");
  assert.equal(h.animations.length,1);
  assert.equal(h.animations[0].frames[1].scale,".98");
  h.pointer(h.d.body,"pointerup");
  assert.equal(h.animations[0].cancelled,true);assert.equal(h.animations[1].options.duration,140);
  h.control.click();assert.equal(clicks,1);
  h.pointer(h.control,"pointerdown");h.pointer(h.d.body,"pointercancel");
  assert.equal(h.animations.at(-1).cancelled,true);
  const count=h.animations.length;h.pointer(h.d.getElementById("disabled"),"pointerdown");
  assert.equal(h.animations.length,count);
 }finally{h.dom.window.close();}
});
test("Desktop glass tooltip uses the existing label and preserves accessibility attributes",async()=>{
 const h=setup();try{
  h.pointer(h.control,"pointerover");await pause(380);
  const tip=h.d.getElementById("sl-glass-tooltip");
  assert.equal(tip.hidden,false);assert.equal(tip.textContent,"Open settings");
  assert.equal(tip.getAttribute("role"),"tooltip");assert.equal(h.control.hasAttribute("title"),false);
  assert.equal(h.control.getAttribute("aria-describedby"),"help sl-glass-tooltip");
  h.pointer(h.control,"pointerout",{relatedTarget:h.d.body});
  assert.equal(tip.hidden,true);assert.equal(h.control.title,"Open settings");
  assert.equal(h.control.getAttribute("aria-describedby"),"help");
 }finally{h.dom.window.close();}
});
for(const mode of ["phone","tablet"])test("No custom desktop tooltip in "+mode+" mode",async()=>{
 const h=setup({phone:mode==="phone",tablet:mode==="tablet"});try{
  h.pointer(h.control,"pointerover");await pause(370);
  assert.equal(h.d.getElementById("sl-glass-tooltip"),null);
  assert.equal(h.control.title,"Open settings");
 }finally{h.dom.window.close();}
});
test("Reduced-motion preference suppresses press animation",()=>{
  const h=setup({reduced:true});try{h.pointer(h.control,"pointerdown");assert.equal(h.animations.length,0);}finally{h.dom.window.close();}
});
test("Phone performance optimization preserves press animation",()=>{
  const h=setup({phone:true,lite:true});try{
   assert.equal(h.root.dataset.slPerformance,"optimized");
   h.pointer(h.control,"pointerdown");
   assert.equal(h.animations.length,1);
  }finally{h.dom.window.close();}
});
test("Entry fade is 180ms and skeletons are content-shaped and motion-limited",()=>{
 const css=read("assets/css/main.css"),phone=read("assets/js/studylab-phone.js"),home=read("index.html"),feed=read("assets/js/studylab-social.js");
 assert.match(css,/animation:sl-page-arrive 180ms/);
 assert.match(phone,/node\.animate\(\[\{opacity: \.88\}, \{opacity: 1\}\], \{\s*duration: 180/);
 assert.match(home,/data-home-room-ranks data-rank-state="loading" aria-busy="true"/);
 assert.match(read("assets/js/home-panels.js"),/rankRoot\.removeAttribute\("aria-busy"\)/);
 assert.match(feed,/sl-feed-sk-head/);
 assert.match(css,/backdrop-filter:blur\(12px\)/);
 assert.match(css,/sl-sk-breathe 1\.2s ease-in-out 2/);
});
