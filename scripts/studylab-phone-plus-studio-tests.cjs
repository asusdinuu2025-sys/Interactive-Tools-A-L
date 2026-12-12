const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const js=fs.readFileSync("assets/js/studylab-plus.js","utf8");
const css=fs.readFileSync("assets/css/studylab-plus.css","utf8");
const userId="00000000-0000-4000-8000-000000000001";
const tick=()=>new Promise(r=>setTimeout(r,10));
async function fixture({phone=true,guest=false,demo=false}={}){
 const dom=new JSDOM('<!doctype html><html data-theme="dark"><body><button data-theme-toggle>Theme</button><button id="launch">Launch</button><nav class="sl-phone-nav"></nav></body></html>',{url:"https://deploy-preview-170--studylablk.netlify.app/",pretendToBeVisual:true,runScripts:"outside-only"});
 const w=dom.window,d=w.document;
 d.documentElement.dataset.slLayout=phone?"phone":"tablet";
 if(phone)d.documentElement.dataset.slPhone="true";
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};
 w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");this.dispatchEvent(new w.Event("close"));};
 const user={id:userId,is_anonymous:guest},calls=[];
 w.StudyLabAccount={ready:Promise.resolve(),getUser:()=>user,getProfile:async()=>({display_name:"Student",username:"student"}),client:{rpc:async(name)=>{calls.push(name);throw Error("Unexpected RPC "+name);}}};
 if(demo)w.sessionStorage.setItem("sl-plus-demo",JSON.stringify({user:userId,appearance:{active:true,cover:"galaxy",frame:"cyan"}}));
 d.querySelector("[data-theme-toggle]").onclick=()=>d.documentElement.dataset.theme=d.documentElement.dataset.theme==="dark"?"light":"dark";
 w.eval(js);d.querySelector("#launch").focus();await w.StudyLabPlus.openStudio();await tick();
 return {dom,w,d,calls,studio:d.querySelector(".sl-plus-studio")};
}
const tab=(f,key)=>f.studio.querySelector('[data-category="'+key+'"]').click();
const tile=(f,key,value)=>f.studio.querySelector('[data-option-key="'+key+'"][data-choice="'+value+'"]');
const pick=(f,key,value)=>{const b=tile(f,key,value);assert.ok(b,key+" "+value);b.click();};
const order=layout=>[...layout.children].map(n=>n.className);
test("phone places all six live previews above independent controls and keeps drafts",async()=>{
 const f=await fixture();
 try{
 const {studio}=f,layout=studio.querySelector(".sl-plus-studio-layout"),preview=studio.querySelector(".sl-plus-studio-preview"),controls=studio.querySelector(".sl-plus-studio-controls"),tabs=studio.querySelector(".sl-plus-studio-tabs");
 assert.ok(studio.classList.contains("sl-plus-phone-page"));
 assert.deepEqual(order(layout),["sl-plus-studio-preview","sl-plus-studio-tabs","sl-plus-studio-controls"]);
 assert.equal(studio.querySelector(".sl-plus-head").firstElementChild.getAttribute("aria-label"),"Back from Plus Studio");
 assert.equal(tabs.querySelectorAll("svg").length,6);
 assert.equal(controls.querySelectorAll('[data-option-key="cover"]').length,51);
 pick(f,"cover","galaxy");assert.equal(preview.querySelector(".sl-plus-appearance-sample").dataset.plusCover,"galaxy");
 tab(f,"frame");pick(f,"frame","gold");assert.equal(preview.querySelector(".sl-plus-sample-avatar").dataset.plusFrame,"gold");
 tab(f,"effect");pick(f,"effect","space-mint");assert.equal(preview.querySelector(".sl-plus-live-sample").dataset.plusCover,"space-mint");
 tab(f,"rank");pick(f,"details.rankPattern","ocean");assert.ok([...preview.querySelectorAll(".sl-plus-rank-sample")].every(n=>n.dataset.plusMotifs==="ocean"));
 tab(f,"bubble");pick(f,"bubble","rose");pick(f,"chatFont","italic");assert.equal(preview.querySelector(".sl-plus-chat-sample").dataset.plusBubble,"rose");assert.equal(preview.querySelector(".sl-plus-chat-sample").dataset.plusChatFont,"italic");
 tab(f,"pet");assert.equal(controls.querySelectorAll('[data-option-key="details.petModel"]').length,9);
 pick(f,"details.petModel","ghost");pick(f,"details.bodyColor","#ffffff");pick(f,"details.cap","witch");pick(f,"details.sunglasses","on");
 const pet=preview.querySelector(".sl-plus-pet-sample");assert.equal(pet.dataset.plusModel,"ghost");assert.equal(pet.dataset.plusShell,"#ffffff");assert.equal(pet.dataset.plusCap,"witch");assert.equal(pet.dataset.plusSunglasses,"on");
 for(const key of ["cover","frame","effect","rank","bubble","pet"]){
  tab(f,key);assert.equal([...preview.children].filter(n=>n.tagName!=="SMALL"&&!n.hidden).length,1);assert.equal(layout.firstElementChild,preview);assert.equal(layout.lastElementChild,controls);
 }
 tab(f,"cover");assert.equal(tile(f,"cover","galaxy").getAttribute("aria-pressed"),"true");
 tab(f,"frame");assert.equal(tile(f,"frame","gold").getAttribute("aria-pressed"),"true");
 studio.querySelector(".sl-plus-studio-theme").click();await tick();assert.equal(f.d.documentElement.dataset.theme,"light");
 studio.querySelector(".sl-plus-studio-actions button").click();tab(f,"cover");assert.equal(tile(f,"cover","default").getAttribute("aria-pressed"),"true");
 studio.querySelector(".sl-plus-close").click();assert.equal(f.d.querySelector(".sl-plus-studio"),null);assert.equal(f.d.activeElement.id,"launch");
 assert.equal(f.calls.length,0);
 }finally{f.dom.window.close();}
});
test("phone Free apply opens membership dialog, with unsaved design preserved",async()=>{
 const f=await fixture();
 try{
 pick(f,"cover","forest");f.studio.querySelector(".sl-plus-apply").click();await tick();
 const plans=f.d.querySelector(".sl-plus-plans[open]");assert.ok(plans);plans.close();
 assert.equal(tile(f,"cover","forest").getAttribute("aria-pressed"),"true");
 assert.equal(f.calls.length,0);
 }finally{f.dom.window.close();}
});
test("phone guest apply preserves account gate",async()=>{
 const f=await fixture({guest:true});
 try{
 assert.equal(f.studio.querySelector(".sl-plus-apply").textContent,"Sign in to apply");
 f.studio.querySelector(".sl-plus-apply").click();await tick();
 assert.ok(f.d.querySelector(".sl-plus-guest-auth[open]"));assert.equal(f.calls.length,0);
 }finally{f.dom.window.close();}
});
test("phone demo applies only the active category, with other draft selections retained",async()=>{
 const f=await fixture({demo:true});
 try{
 pick(f,"cover","forest");tab(f,"frame");pick(f,"frame","gold");tab(f,"cover");
 f.studio.querySelector(".sl-plus-apply").click();await tick();
 const saved=JSON.parse(f.w.sessionStorage.getItem("sl-plus-demo")).appearance;
 assert.equal(saved.cover,"forest");assert.equal(saved.frame,"cyan");
 tab(f,"frame");assert.equal(tile(f,"frame","gold").getAttribute("aria-pressed"),"true");assert.equal(f.calls.length,0);
 }finally{f.dom.window.close();}
});
test("tablet and desktop keep existing controls-left preview-right dialog; live layout changes restore order",async()=>{
 const f=await fixture({phone:false});
 try{
 const layout=f.studio.querySelector(".sl-plus-studio-layout"),tabs=f.studio.querySelector(".sl-plus-studio-tabs");
 assert.equal(f.studio.classList.contains("sl-plus-phone-page"),false);
 assert.deepEqual(order(layout),["sl-plus-studio-controls","sl-plus-studio-preview"]);
 assert.equal(tabs.parentElement,f.studio);assert.equal(tabs.firstElementChild.textContent,"Profile cover");
 f.d.documentElement.dataset.slPhone="true";await tick();
 assert.deepEqual(order(layout),["sl-plus-studio-preview","sl-plus-studio-tabs","sl-plus-studio-controls"]);
 delete f.d.documentElement.dataset.slPhone;await tick();
 assert.deepEqual(order(layout),["sl-plus-studio-controls","sl-plus-studio-preview"]);
 assert.equal(tabs.parentElement,f.studio);assert.equal(f.studio.classList.contains("sl-plus-phone-page"),false);
 }finally{f.dom.window.close();}
});
test("phone CSS scopes full screen, fixed preview and scrollable controls to phone presentation",()=>{
 assert.match(css,/html\[data-sl-phone\] \.sl-plus-studio\.sl-plus-phone-page\[open\]\{[\s\S]*?height:100dvh!important;[\s\S]*?border-radius:0!important/);
 assert.match(css,/html\[data-sl-phone\] \.sl-plus-phone-page>\.sl-plus-studio-layout\{[\s\S]*?grid-template-rows:auto auto minmax\(0,1fr\)!important;[\s\S]*?overflow:hidden!important/);
 assert.match(css,/\.sl-plus-studio-layout>\.sl-plus-studio-controls\{[\s\S]*?overflow-y:auto!important/);
});
