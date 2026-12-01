const assert=require("node:assert/strict"),fs=require("node:fs"),{JSDOM}=require("jsdom");
const wait=()=>new Promise(r=>setTimeout(r,45));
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
