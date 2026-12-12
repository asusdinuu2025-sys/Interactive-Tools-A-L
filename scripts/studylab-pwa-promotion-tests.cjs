const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {JSDOM}=require("jsdom");
const source=fs.readFileSync(path.resolve(__dirname,"../assets/js/pwa.js"),"utf8");
const flush=()=>new Promise(resolve=>setTimeout(resolve,250));
async function fixture(options={}){
  const dom=new JSDOM('<!doctype html><html data-theme="dark"><body><button id="installStudyLabButton">Install</button><div id="studylab-auth-gateway" hidden></div><dialog id="pwaInstallHelp"><p id="pwaInstallHelpText"></p><ol id="pwaInstallHelpSteps"></ol><button id="pwaInstallHelpClose"></button></dialog></body></html>',{url:options.preview?"https://deploy-preview-170--studylablk.netlify.app/":"https://studylablk.com/",runScripts:"outside-only",pretendToBeVisual:true});
  const w=dom.window;let clock=100000;let prompts=0;const events=[];
  w.Date.now=()=>clock;
  w.matchMedia=q=>({matches:!!options.standalone&&q.includes("standalone"),addEventListener(){},removeEventListener(){}});
  w.StudyLabAccount={startup:Promise.resolve(true),getUser:()=>({id:"fixture-user",is_anonymous:!options.registered}),client:{
    rpc:async(name,args)=>{if(name==="studylab_pwa_promotion_event"){events.push(args.p_event);return {data:null,error:null};}return {data:{enabled:options.enabled!==false,delay_seconds:5,cooldown_days:7,audience:options.audience||"all"},error:options.settingsError||null};},
    from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{session_active:!!options.active},error:null})})})})
  }};
  w.StudyLabBanGuardReady=Promise.resolve();
  if(options.dismissed)w.localStorage.setItem("studylab-pwa-promotion-v1",JSON.stringify({dismissedAt:clock}));
  if(options.gateway)w.document.querySelector("#studylab-auth-gateway").hidden=false;
  if(options.phoneView){w.document.documentElement.dataset.slPhone="true";w.document.documentElement.dataset.slPhoneView=options.phoneView;}
  if(options.popup){const node=w.document.createElement("aside");node.className="slpopup-toast";node.getClientRects=()=>[{width:100,height:100}];w.document.body.append(node);}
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
  return {w,dom,card:()=>w.document.querySelector(".sl-pwa-promotion:not([hidden])"),prompts:()=>prompts,events};
}
test("eligible guest gets direct install prompt on click, once",async()=>{
  const f=await fixture();try{assert.ok(f.card());f.card().querySelector(".sl-pwa-promotion-install").click();await flush();assert.equal(f.prompts(),1);assert.equal(f.card(),null);assert.deepEqual(f.events,["impression","click"]);f.w.dispatchEvent(new f.w.Event("appinstalled"));assert.deepEqual(f.events,["impression","click","installed"]);f.w.dispatchEvent(new f.w.Event("appinstalled"));assert.deepEqual(f.events,["impression","click","installed"]);}finally{f.dom.window.close();}
});
for(const [name,options] of [["standalone",{standalone:true}],["dismissed",{dismissed:true}],["disabled",{enabled:false}],["no install offer",{noPrompt:true}],["active study session",{registered:true,active:true}],["welcome gateway",{gateway:true}],["phone study view",{phoneView:"room"}],["existing popup",{popup:true}],["registered-only guest",{audience:"registered"}],["settings failure",{settingsError:{code:"PGRST202"}}]]){
  test("suppresses "+name,async()=>{const f=await fixture(options);try{assert.equal(f.card(),null);}finally{f.dom.window.close();}});
}
test("iPad uses existing manual installation instructions",async()=>{
  const f=await fixture({ios:true});try{assert.ok(f.card());f.card().querySelector(".sl-pwa-promotion-install").click();assert.equal(f.w.document.querySelector("dialog").hasAttribute("open"),true);assert.match(f.w.document.querySelector("#pwaInstallHelpText").textContent,/iPhone or iPad/);assert.equal(f.prompts(),0);}finally{f.dom.window.close();}
});
test("close records cooldown and hides promotion",async()=>{
  const f=await fixture();try{assert.ok(f.card());f.card().querySelector(".sl-pwa-promotion-close").click();assert.equal(f.card(),null);assert.ok(JSON.parse(f.w.localStorage.getItem("studylab-pwa-promotion-v1")).dismissedAt);}finally{f.dom.window.close();}
});

test("promotion resumes after another popup is dismissed",async()=>{const f=await fixture({popup:true});try{assert.equal(f.card(),null);f.w.document.querySelector(".slpopup-toast").remove();await flush();assert.ok(f.card());assert.deepEqual(f.events,["impression"]);}finally{f.dom.window.close();}});

test("preview does not contribute to production metrics",async()=>{const f=await fixture({preview:true});try{assert.ok(f.card());f.card().querySelector(".sl-pwa-promotion-install").click();assert.deepEqual(f.events,[]);}finally{f.dom.window.close();}});
