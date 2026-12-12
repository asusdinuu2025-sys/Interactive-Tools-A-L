const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {JSDOM}=require("jsdom");
const source=fs.readFileSync(path.resolve(__dirname,"../assets/js/pwa.js"),"utf8");
const flush=()=>new Promise(resolve=>setTimeout(resolve,250));
async function fixture(options={}){
  const dom=new JSDOM('<!doctype html><html data-theme="dark"><body><button id="installStudyLabButton">Install</button><div id="studylab-auth-gateway" hidden></div><dialog id="pwaInstallHelp"><p id="pwaInstallHelpText"></p><ol id="pwaInstallHelpSteps"></ol><button id="pwaInstallHelpClose"></button></dialog></body></html>',{url:"https://studylab.example/",runScripts:"outside-only",pretendToBeVisual:true});
  const w=dom.window;let clock=100000;let prompts=0;
  w.Date.now=()=>clock;
  w.matchMedia=q=>({matches:!!options.standalone&&q.includes("standalone"),addEventListener(){},removeEventListener(){}});
  w.StudyLabAccount={startup:Promise.resolve(true),getUser:()=>({id:"fixture-user",is_anonymous:!options.registered}),client:{
    rpc:async()=>({data:{enabled:options.enabled!==false,delay_seconds:5,cooldown_days:7,audience:"all"},error:null}),
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{session_active:!!options.active},error:null})})})})
  }};
  w.StudyLabBanGuardReady=Promise.resolve();
  if(options.dismissed)w.localStorage.setItem("studylab-pwa-promotion-v1",JSON.stringify({dismissedAt:clock}));
  if(options.ios){Object.defineProperty(w.navigator,"platform",{value:"MacIntel"});Object.defineProperty(w.navigator,"maxTouchPoints",{value:5});}
  const dialog=w.document.querySelector("dialog");
  dialog.showModal=()=>dialog.setAttribute("open","");
  dialog.close=()=>dialog.removeAttribute("open");
  w.eval(source);
  if(!options.ios&&!options.noPrompt){
    const evt=new w.Event("beforeinstallprompt",{cancelable:true});
    evt.prompt=async()=>{prompts++};
    evt.userChoice=Promise.resolve({outcome:"accepted"});
    w.dispatchEvent(evt);
    assert.equal(evt.defaultPrevented,true);
  }
  await flush();clock+=6000;
  w.document.dispatchEvent(new w.Event("visibilitychange"));await flush();await flush();
  return {w,dom,card:()=>w.document.querySelector(".sl-pwa-promotion:not([hidden])"),prompts:()=>prompts};
}
test("eligible guest gets direct install prompt on click, once",async()=>{
  const f=await fixture();try{assert.ok(f.card());f.card().querySelector(".sl-pwa-promotion-install").click();await flush();assert.equal(f.prompts(),1);assert.equal(f.card(),null);}finally{f.dom.window.close();}
});
for(const [name,options] of [["standalone",{standalone:true}],["dismissed",{dismissed:true}],["disabled",{enabled:false}],["no install offer",{noPrompt:true}],["active study session",{registered:true,active:true}]]){
  test("suppresses "+name,async()=>{const f=await fixture(options);try{assert.equal(f.card(),null);}finally{f.dom.window.close();}});
}
test("iPad uses existing manual installation instructions",async()=>{
  const f=await fixture({ios:true});try{assert.ok(f.card());f.card().querySelector(".sl-pwa-promotion-install").click();assert.equal(f.w.document.querySelector("dialog").hasAttribute("open"),true);assert.match(f.w.document.querySelector("#pwaInstallHelpText").textContent,/iPhone or iPad/);assert.equal(f.prompts(),0);}finally{f.dom.window.close();}
});
test("close records cooldown and hides promotion",async()=>{
  const f=await fixture();try{assert.ok(f.card());f.card().querySelector(".sl-pwa-promotion-close").click();assert.equal(f.card(),null);assert.ok(JSON.parse(f.w.localStorage.getItem("studylab-pwa-promotion-v1")).dismissedAt);}finally{f.dom.window.close();}
});
