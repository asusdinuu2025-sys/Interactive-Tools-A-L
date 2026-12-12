const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {JSDOM}=require("jsdom");
const prep=fs.readFileSync("assets/js/studylab-preparation.js","utf8");
const plus=fs.readFileSync("assets/js/studylab-plus.js","utf8");
const settle=()=>new Promise(resolve=>setTimeout(resolve,25));
async function fixture({phone=false,guest=false,active=false}={}){
 const dom=new JSDOM('<!doctype html><html><body><section id="progress"></section></body></html>',{url:"https://deploy-preview-170--studylablk.netlify.app/study-room.html"+(phone?"#slPreparationPanel":""),runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document;
 d.documentElement.dataset.slLayout="desktop";
 if(phone)d.documentElement.dataset.slPhone="true";
 w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};
 w.HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");this.dispatchEvent(new w.Event("close"));};
 const calls=[];
 const user={id:"00000000-0000-4000-8000-000000000001",is_anonymous:guest};
 w.StudyLabAccount={ready:Promise.resolve(),getUser:()=>user,client:{rpc:async(name)=>{calls.push(name);if(name==="studylab_plus_status")return {data:{active,enabled:true}};if(name==="studylab_preparation_get")return {data:{stream:"Physical Science",subjects:["Combined Mathematics","Physics","Chemistry"].map(subject=>({subject,configured:true,score:20,components:[0,0,0,0,0],units:[],minutes:0,tasks_done:0,tasks_total:0}))}};throw Error("Unexpected RPC: "+name);}}};
 w.eval(plus);w.eval(prep);
 w.StudyLabPreparation.mount(d.getElementById("progress"));
 await settle();
 return {dom,w,d,calls};
}
for(const phone of [false,true])test("Free "+(phone?"phone":"desktop")+" opens the existing Plus purchase window without navigation",async()=>{
 const f=await fixture({phone});
 try{
 const {d,w,calls}=f,location=w.location.href;
 const cta=d.querySelector(".sl-prep-lock-banner button");
 assert.equal(cta.textContent,"Get StudyLab Plus");
 assert.equal(d.querySelector(".sl-prep-lock-banner a"),null);
 assert.equal(d.querySelector(".sl-prep-lock-shell .sl-prep-content").inert,true);
 assert.equal(calls.includes("studylab_preparation_get"),false);
 cta.click();await settle();
 let dialog=d.querySelector(".sl-plus-plans[open]");
 assert.ok(dialog);
 assert.match(dialog.textContent,/Unlock 3A Preparation/);
 assert.match(dialog.querySelector(".sl-plus-plan.is-plus ul").textContent,/3A Preparation & Subject Balance/);
 assert.doesNotMatch(dialog.querySelector(".sl-plus-plan:not(.is-plus) ul").textContent,/Subject Balance/);
 assert.equal(w.location.href,location);
 assert.equal(calls.some(name=>/checkout|purchase/.test(name)),false);
 dialog.close();
 if(!phone){
 const overlay=d.querySelector("button.sl-prep-lock-overlay");
 assert.ok(overlay);overlay.click();await settle();
 assert.ok(d.querySelector(".sl-plus-plans[open]"));
 }else assert.equal(d.querySelector(".sl-prep-lock-overlay"),null);
 }finally{f.dom.window.close();}
});
test("Guests retain account requirement and cannot fetch private preparation",async()=>{
 const f=await fixture({guest:true,phone:true});
 try{
 f.d.querySelector(".sl-prep-lock-banner button").click();await settle();
 const dialog=f.d.querySelector(".sl-plus-plans[open]");
 assert.ok(dialog);
 assert.match(dialog.querySelector(".sl-plus-plan.is-plus .sl-plus-action").textContent,/Sign in or create account/);
 assert.equal(f.calls.includes("studylab_preparation_get"),false);
 }finally{f.dom.window.close();}
});
test("Active Plus opens private preparation without an upgrade prompt",async()=>{
 const f=await fixture({active:true,phone:true});
 try{
 assert.ok(f.d.querySelector(".sl-prep-emblems"));
 assert.equal(f.d.querySelector(".sl-prep-lock-banner"),null);
 assert.equal(f.d.querySelector(".sl-plus-plans"),null);
 assert.ok(f.calls.includes("studylab_preparation_get"));
 }finally{f.dom.window.close();}
});
