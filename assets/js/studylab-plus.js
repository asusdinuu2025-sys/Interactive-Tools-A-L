/* Plus launch preview. No payment collection or browser-side entitlement grants. */
(function(root){
"use strict";
const core=["Live Study Room and standard timer","Social and Chat","Past papers and simulations","Existing profile pictures and themes","Tasks, notes and bookmarks","Guardian safety screening"];
const planned=["Plus membership badge","Blue badge while Plus is active","No sponsored pop-up ads","Premium profile covers and avatar rings","Live study card wallpapers and gradients","Daily and weekly leaderboard doodles","Custom studying cards and chat bubbles","Chat bubble colours and 5 extra message fonts","Pet body shapes, eye styles, colours and auras","Compact and micro floating timer","Advanced personal study reports","3A Preparation & Subject Balance · track all three subjects, lesson progress, past-paper practice and revision","Missed Study Time Recovery · up to 7h/day and 28h/week, personal progress only"];const future=[];
function normalize(s){return {enabled:s?.enabled===true,active:s?.active===true&&s?.enabled===true,granted:s?.granted===true,expires_at:s?.expires_at||null,billing_ready:false};}
function eligible(u){return Boolean(u?.id&&!u.is_anonymous);}
function demoAllowed(host){return /^deploy-preview-[0-9]+--studylablk\.netlify\.app$/.test(host)||["localhost","127.0.0.1"].includes(host);}
const cardBackgrounds=["space-blue","space-mint","ceramic","maker","space-lime","sunset-sketch","notebook","neon-science","charcoal","paper","cream","cotton-candy","ink","pastel","enchanted","silver-quest","math-night","math-sky","sage-quest","indigo","night-safari","peach-sorbet","sky-lagoon","lilac-light"];
const covers=[
 "default","mist","galaxy","forest","twilight","golden","prism","ocean","sunset",
 "nebula","sakura","midnight","deep-space","lavender","paris-gold","citrus","starlight",
 "celebration","moonbase","fairy-sunset","chalkboard","violet-fairy","paris-sky","arcade",
 "aurora","crystal","tropical",...cardBackgrounds
],frames=["default","violet","cyan","gold","rose","mint","silver","violet-cyan","gold-rose","mint-silver","cyan-rose","blue-gold"];
function profileCover(value){
 if(value==="mountains")return "moonbase";
 return covers.includes(value)?value:"default";
}
function validFrame(value){return frames.includes(value);}
function profileFrame(value){
 if(validFrame(value))return value;
 return value==="rainbow"||/^#[0-9a-f]{6}$/i.test(value)?"violet":"default";
}
const effects=["default","aurora","galaxy","pulse","sakura","ocean",...cardBackgrounds],bubbles=["default","violet","cyan","rose","mint","gold"],pets=["default","nebula","mint","rose","gold"],timerModes=["standard","compact","micro"];
const plans=Object.freeze([{months:1,price:199,label:"Monthly"},{months:3,price:499,label:"3 months"},{months:12,price:1799,label:"Yearly"}]);
const petShapes=["default","teardrop","square","orb"],petEyes=["default","round","pixel","arc","visor","softsquare","droplet","focused","sleepy","happy"],petGlows=["default","none","soft","neon","galaxy","spark"],petMouths=["default","smile","dot","none"];
const petModels={
 default:{name:"Original",controls:["shape","eyes","eyeColor","glow","mouth"]},
 codex:{name:"Codex",controls:["bodyColor","trimColor","eyeColor","glow"]},
 desk:{name:"Desk Bot",controls:["trimColor","eyes","eyeColor","mouth"]},
 orbit:{name:"Droplet",controls:["bodyColor","eyeColor","glow"]},
 rover:{name:"Rover",controls:["bodyColor","trimColor","eyes","mouth"]},
 cloud:{name:"Cloud Bot",controls:["bodyColor","eyeColor"]},
 ghost:{name:"Ghost",controls:["bodyColor","eyeColor","cap","sunglasses","mouth"],eyeColor:"#fffaf4"},
 hood:{name:"Hood Sprite",controls:["eyeColor"],eyeColor:"#f1e8ff"},
 tempo:{name:"Tempo Bot",controls:["eyeColor","mouth"],eyeColor:"#8bf5e7"}
};
const colorValue=(v)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():"default";
function details(v){
 const clean={shape:petShapes.includes(v?.shape)?v.shape:"default",eyes:petEyes.includes(v?.eyes)?v.eyes:"default",glow:petGlows.includes(v?.glow)?v.glow:"default",mouth:petMouths.includes(v?.mouth)?v.mouth:"default",eyeColor:colorValue(v?.eyeColor),timerAccent:"default",workspace:"default",rankDailyColor:colorValue(v?.rankDailyColor),rankWeeklyColor:colorValue(v?.rankWeeklyColor),rankPattern:[...patterns,...rankPatterns].includes(v?.rankPattern)?v.rankPattern:"default"};
 if(Object.hasOwn(petModels,v?.petModel))clean.petModel=v.petModel;
 if(v?.cap!==undefined)clean.cap=["on","witch"].includes(v.cap)?v.cap:"default";
 if(v?.sunglasses!==undefined)clean.sunglasses=v.sunglasses==="on"?"on":"default";
 for(const key of ["bodyColor","trimColor"]){if(v?.[key]!==undefined)clean[key]=key==="bodyColor"&&v[key]==="none"?"none":colorValue(v[key]);}
 return clean;
}
const rankPatterns=["ocean","botanical","creative","messages","playful"];
const patterns=["default","none","science","space","nature","music","books"],cardGlows=["default","none","soft","neon","halo"],chatFonts=["default","clean","classic","mono","italic","rog"];
function appearance(s){const active=s?.active===true;return {active,cover:active?profileCover(s.cover):"default",frame:active?profileFrame(s.frame):"default",effect:active&&effects.includes(s.effect)?s.effect:"default",bubble:active&&bubbles.includes(s.bubble)?s.bubble:"default",pet:active&&pets.includes(s.pet)?s.pet:"default",timer:active&&timerModes.includes(s.timer)?s.timer:"standard",details:details(active?s.details:null),pattern:active&&patterns.includes(s.pattern)?s.pattern:"default",cardPattern:active&&patterns.includes(s.cardPattern)?s.cardPattern:"default",cardGlow:active&&cardGlows.includes(s.cardGlow)?s.cardGlow:"default",chatFont:active&&chatFonts.includes(s.chatFont)?s.chatFont:"default",rankDailyColor:active?colorValue(s.details?.rankDailyColor??s.rankDailyColor):"default",rankWeeklyColor:active?colorValue(s.details?.rankWeeklyColor??s.rankWeeklyColor):"default",rankPattern:active&&[...patterns,...rankPatterns].includes(s.details?.rankPattern??s.rankPattern)?(s.details?.rankPattern??s.rankPattern):"default"};}
function hasPremiumDraft(s){const a=appearance({...s,active:true}),base=appearance({active:true});return JSON.stringify(a)!==JSON.stringify(base);}
function sponsored(item){return item?.kind==="sponsored"||item?.design?.preset==="sponsored";}
function filterSponsored(items){return items;}
if(typeof module!=="undefined"&&module.exports){module.exports={normalize,core,planned,eligible,demoAllowed,appearance,sponsored,filterSponsored,validFrame,covers,frames,effects,bubbles,pets,timerModes,plans,details,petShapes,petEyes,petGlows,petMouths,hasPremiumDraft,patterns,cardGlows,chatFonts};return;}
const d=root.document;
// Optional styling shared by profile, chat, live cards and both leaderboard views.
const E=(tag,text,cls)=>{const n=d.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const preview=demoAllowed(root.location.hostname);
let dialog=null,session=null,demoUser=null,demoAppearance=appearance(null);const refreshGeneration=new WeakMap();
async function status(){try{const a=root.StudyLabAccount;await a?.ready;const u=a?.getUser?.();if(!eligible(u))return normalize(null);const r=await a.client.rpc("studylab_plus_status");if(r.error||a.getUser()?.id!==u.id)return normalize(null);const state=normalize(r.data);if(state.active)trackExpiry(u.id,state.expires_at);return state;}catch(_){return normalize(null);}}
function close(){dialog?.close();}
let guestAuthDialog=null;
function guestChoiceIcon(kind){
 const svg=d.createElementNS("http://www.w3.org/2000/svg","svg");
 for(const [key,value] of Object.entries({viewBox:"0 0 24 24",width:"24",height:"24",fill:"none",stroke:"currentColor","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true",focusable:"false"}))svg.setAttribute(key,value);
 const shapes=kind==="signup"?[["circle",{cx:"9",cy:"7",r:"3.5"}],["path",{d:"M2.5 20v-1.5a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4V20M19 6v6m-3-3h6"}]]:kind==="login"?[["path",{d:"M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h12m-4-4 4 4-4 4"}]]:kind==="close"?[["path",{d:"m6 6 12 12M18 6 6 18"}]]:[["path",{d:"m9 18 6-6-6-6"}]];
 for(const [tag,attrs] of shapes){const part=d.createElementNS("http://www.w3.org/2000/svg",tag);for(const [key,value] of Object.entries(attrs))part.setAttribute(key,value);svg.append(part);}return svg;
}
function guestAccountPrompt(){
 if(guestAuthDialog?.open)return;
 const node=E("dialog",null,"sl-plus-dialog sl-plus-guest-auth");guestAuthDialog=node;
 node.setAttribute("aria-label","Sign in to use Plus");
 const header=E("header",null,"sl-plus-head"),heading=E("div"),dismiss=E("button","×","sl-plus-close");
 heading.append(E("span","STUDYLAB ACCOUNT","sl-plus-eyebrow"),E("h2","Make your design yours"));
 dismiss.replaceChildren(guestChoiceIcon("close"));dismiss.type="button";dismiss.setAttribute("aria-label","Close account options");dismiss.onclick=()=>node.close();header.append(heading,dismiss);
 const message=E("p","Create an account or sign in before applying Plus designs. You can keep exploring for free. A Plus membership is optional.");
 const status=E("p",null,"sl-plus-notice");status.hidden=true;status.setAttribute("role","status");
 const choices=E("div",null,"sl-plus-guest-choices");
 for(const [intent,title,detail] of [["signup","Create account","Connect Google and keep your current Guest session."],["login","Sign in","Switch to your existing StudyLab account. Guest data is not automatically transferred."]]){
  const button=E("button",null,"sl-plus-guest-choice");button.type="button";button.dataset.intent=intent;
  const mark=E("span",null,"sl-plus-guest-icon");mark.append(guestChoiceIcon(intent));
  const copy=E("span",null,"sl-plus-guest-copy");copy.append(E("strong",title),E("small",detail));
  const arrow=E("span",null,"sl-plus-guest-arrow");arrow.append(guestChoiceIcon("arrow"));
  button.append(mark,copy,arrow);
  button.onclick=()=>{
   const gateway=root.StudyLabAuthGateway;
   if(!gateway?.open){status.textContent="Account sign-in is temporarily unavailable.";status.hidden=false;return;}
   node.close();close();studio?.close();
   gateway.open(intent);
  };choices.append(button);
 }
 const cancel=E("button","Keep exploring","sl-plus-profile-entry");cancel.type="button";cancel.onclick=()=>node.close();
 node.append(header,message,choices,cancel,status);d.body.append(node);
 node.addEventListener("close",()=>{if(guestAuthDialog===node)guestAuthDialog=null;node.remove();},{once:true});node.showModal();
}
function currentDemo(){
 const u=root.StudyLabAccount?.getUser?.();
 if(!preview||!eligible(u))return false;
 try{
  const saved=JSON.parse(root.sessionStorage.getItem("sl-plus-demo")||"null");
  demoUser=saved?.user===u.id?u.id:null;
  demoAppearance=appearance(demoUser?saved.appearance:null);
 }catch(_){}
 return demoUser===u.id;
}
function persistDemo(){try{if(demoUser)root.sessionStorage.setItem("sl-plus-demo",JSON.stringify({user:demoUser,appearance:demoAppearance}));else root.sessionStorage.removeItem("sl-plus-demo");}catch(_){}}
let expiryTimer;
function trackExpiry(expectedUser,expiresAt){
 clearTimeout(expiryTimer);
 const delay=Date.parse(expiresAt)-Date.now();
 if(delay>0)expiryTimer=setTimeout(async()=>{
  if(root.StudyLabAccount?.getUser?.()?.id!==expectedUser)return;
  const membership=await status();
  if(membership.active)trackExpiry(expectedUser,membership.expires_at);
  else {invalidatePublicStyle(expectedUser);changed();}
 },Math.min(delay+100,2147483647));
}
let ownAppearanceRead;
function changed(){
 ownAppearanceRead=undefined;
 d.dispatchEvent(new Event("studylab:plus-changed"));
}
function notifyAppearanceSaved(userId){
 changed();
 // Phone Home and its embedded Study Room are separate documents in one tab.
 const refresh=target=>{
  try{
   if(target?.location.origin===root.location.origin&&target.StudyLabAccount?.getUser?.()?.id===userId){
    target.document.dispatchEvent(new target.Event("studylab:plus-refresh-from-room"));
   }
  }catch(_){}
 };
 if(root.parent!==root&&new URLSearchParams(root.location.search).get("phoneEmbed")==="1")refresh(root.parent);
 else refresh(d.querySelector("iframe.sl-phone-room-frame")?.contentWindow);
}
d.addEventListener("studylab:plus-refresh-from-room",()=>{
 const id=root.StudyLabAccount?.getUser?.()?.id;
 if(!id)return;
 invalidatePublicStyle(id);
 changed();
});
function setDemo(on){const u=root.StudyLabAccount?.getUser?.();if(!preview||!eligible(u))return;if(on&&demoUser!==u.id)demoAppearance=appearance(null);demoUser=on?u.id:null;persistDemo();notifyAppearanceSaved(u.id);}
async function adFree(){return false;}
async function profileState(id){
 const a=root.StudyLabAccount;if(!a?.getUser?.()?.id)await a?.ready;const u=a?.getUser?.();if(!u?.id||!id)return appearance(null);
 if(preview&&id===u.id)return currentDemo()?{...demoAppearance,active:true,demo:true}:appearance(null);
 try{const r=await withDeadline(a.client.rpc("studylab_plus_profile_state",{p_user:id}));return r.error||a.getUser()?.id!==u.id?appearance(null):appearance(r.data);}catch(_){return appearance(null);}
}
async function saveAppearance(cover,frame,extras={},prior){
 if(!covers.includes(cover)||!validFrame(frame))throw Error("Choose a valid appearance.");
 const a=root.StudyLabAccount;if(!a?.getUser?.()?.id)await a?.ready;const u=a?.getUser?.();if(!eligible(u))throw Error("Sign in first.");
 prior??=await profileState(u.id);if(a.getUser()?.id!==u.id)throw Error("Session changed.");const next=appearance({...prior,...extras,active:true,cover,frame});if(currentDemo()){demoAppearance=next;persistDemo();notifyAppearanceSaved(u.id);return;}
 const state=await status();if(!state.active||a.getUser()?.id!==u.id)throw Error("Active Plus required.");
 if(preview)throw Error("Preview is read-only for real membership. Switch to demo mode.");
 const r=await a.client.rpc("studylab_plus_save_appearance",{p_cover:next.cover,p_frame:next.frame,p_effect:next.effect,p_bubble:next.bubble,p_pet:next.pet,p_timer:next.timer,p_details:next.details,p_pattern:next.pattern,p_card_pattern:next.cardPattern,p_card_glow:next.cardGlow,p_chat_font:next.chatFont});if(r.error||a.getUser()?.id!==u.id)throw Error(r.error?.message||"Session changed.");invalidatePublicStyle(u.id);notifyAppearanceSaved(u.id);
}
async function ownAppearance(){
 const a=root.StudyLabAccount;await a?.ready;const id=a?.getUser?.()?.id;
 if(preview||!id)return profileState(id);
 if(ownAppearanceRead?.id===id)return ownAppearanceRead.promise;
 const promise=profileState(id).then(state=>{
  if(state.active)void status();
  return state;
 });
 ownAppearanceRead={id,promise};
 try{return await promise;}finally{if(ownAppearanceRead?.promise===promise)ownAppearanceRead=undefined;}
}
async function paintOwnAppearance(cover,avatar,isCurrent){
 const state=await ownAppearance();
 await loadWallpaper(state.cover);
 if(isCurrent())paintAppearance(cover,avatar,state);
}
async function savePreference(key,value){const s=await ownAppearance();if(!s.active){await open("Premium customization");return false;}const allowed={pet:pets,timer:timerModes,effect:effects,bubble:bubbles,chatFont:chatFonts};if(!allowed[key]?.includes(value))return false;await saveAppearance(s.cover,s.frame,{[key]:value});return true;}
function paintFrame(avatar,state){
 avatar.dataset.plusActive=String(state.active);
 avatar.dataset.plusFrame=state.active?state.frame:"default";
}
function paintAppearance(panel,avatar,state){
 paintFrame(avatar,state);
 panel.dataset.plusCover=state.active?state.cover:"default";
 paintMotifs(panel,"none");
}
const motifPaths={
 ocean:["M3 12q4-6 12-4l6-3-1 7 1 7-6-3q-8 2-12-4ZM7 12h.1","M8 14c0-5 2-8 4-8s4 3 4 8c0 4-8 4-8 0ZM12 6V3m-4 9-4-3m4 6-4 4m12-7 4-3m-4 6 4 4","M5 17c-6-4 1-11 5-11h4c4 0 11 7 5 11ZM8 17l-1-6m5 6V9m4 8 1-6"],
 botanical:["M5 20C3 9 11 7 20 4c0 9-4 17-13 14M4 21l10-10","M12 22V3m0 16-7-5m7 1 7-5m-7 1-5-4m5 0 4-4","M12 19c-2-6-9-6-9-12 5 0 9 2 9 7 0-5 4-7 9-7 0 6-7 6-9 12Z"],
 creative:["M8 15c0-2-3-3-3-7a7 7 0 1 1 14 0c0 4-3 5-3 7Zm1 3h6m-5 3h4","M4 16 16 4l4 4L8 20H4Zm10-10 4 4","M3 7h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm14 0h3a2 2 0 0 1 0 4h-3M2 21h17"],
 messages:["M3 4h18v13H9l-6 4Zm4 5h10m-10 4h6","M3 5h18v14H3Zm0 1 9 8 9-8","M3 10 21 3l-6 18-4-7Zm8 4L21 3"],
 playful:["M12 3c1 5 3 7 8 9-5 2-7 4-8 9-2-5-4-7-9-9 5-2 7-4 9-9Z","M12 20 4 12c-5-5 3-11 8-5 5-6 13 0 8 5Z","M3 7l5 5 4-8 4 8 5-5-2 12H5Z"],
 science:["M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M7 16h10","M12 3c4 0 8 8 8 9s-4 9-8 9-8-8-8-9 4-9 8-9Zm-8 5c3-5 18 5 16 8S2 11 4 8Zm0 8c-2-3 13-13 16-8S7 21 4 16Z","M5 20V4m0 16h16M7 16l5-6 4 3 5-8"],
 space:["M12 3a8 8 0 1 0 8 8M3 17c-2-3 15-14 18-11s-14 14-18 11Z","M9 14c0-6 4-10 11-11 0 7-4 11-10 12l-1-1ZM9 14l-5 1 1-5 5-3m0 8-1 5 5-1 3-5M5 19l-2 2","M15 3a9 9 0 1 0 6 15A8 8 0 0 1 15 3Z"],
 nature:["M3 20C3 6 13 3 21 3c0 11-5 17-13 17M4 21 17 8","M12 21V9m0 4c-8 0-10-8-10-8 7 0 10 4 10 8Zm0 4c8 0 10-8 10-8-7 0-10 4-10 8Z","M4 18h16M5 18l5-10 4 6 3-5 4 9"],
 music:["M9 18V5l12-2v13M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0Zm12-2a3 2 0 1 1-6 0 3 2 0 1 1 6 0Z","M4 13v-2a8 8 0 0 1 16 0v2M4 12h3v7H4Zm13 0h3v7h-3Z","M3 12h3l2-6 4 12 3-9 2 3h4"],
 books:["M3 4q5-2 9 2 4-4 9-2v15q-5-2-9 2-4-4-9-2ZM12 6v15","M4 20h16M6 16 18 4l3 3L9 19 4 20ZM15 7l3 3","M3 8l9-5 9 5-9 5-9-5Zm4 3v6q5 5 10 0v-6M21 8v7"]
};
function motif(pack,i){const paths=motifPaths[pack];if(!paths)return null;const svg=d.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("width","24");svg.setAttribute("height","24");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","1.35");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");const p=d.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d",paths[i%paths.length]);svg.append(p);return svg;}
function paintMotifs(panel,pack){
 if(panel.dataset.plusMotifs===pack&&(!motifPaths[pack]||panel.querySelector(":scope > .sl-plus-floats")))return;
 panel.dataset.plusMotifs=pack;panel.querySelector(":scope > .sl-plus-floats")?.remove();
 if(!motifPaths[pack])return;
 const layer=E("div",null,"sl-plus-floats");layer.setAttribute("aria-hidden","true");
 for(let i=0;i<6;i++){const n=E("span");n.dataset.particle=String(i);n.append(motif(pack,i));layer.append(n);}panel.prepend(layer);
}
const legacyCardCovers={aurora:"sky-lagoon",galaxy:"space-blue",pulse:"peach-sorbet",sakura:"lilac-light",ocean:"space-mint"};
function cardCover(effect){return cardBackgrounds.includes(effect)?effect:legacyCardCovers[effect]||"default";}
function paintCard(card,state){
 card.dataset.plusEffect="default";
 card.dataset.plusCover=cardCover(state.effect);
 card.dataset.plusCardGlow="none";
 paintMotifs(card,"none");
}
const wallpaperLoads=new Map();
function loadWallpaper(key){
 if(key==="default"||["peach-sorbet","sky-lagoon","lilac-light"].includes(key)||!root.Image?.prototype.decode)return Promise.resolve();
 if(!wallpaperLoads.has(key)){
  const image=new root.Image();
  const extension=["space-blue","space-lime"].includes(key)?"webp":"jpg";
  image.src="/assets/img/profile-wallpapers/"+key+"."+extension;
  const ready=withDeadline(image.decode()).catch(()=>{wallpaperLoads.delete(key);});
  wallpaperLoads.set(key,ready);
 }
 return wallpaperLoads.get(key);
}
async function withDeadline(promise){
 let timer;
 try{
  return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("Appearance temporarily unavailable")),2500);})]);
 }finally{clearTimeout(timer);}
}
function paintRank(row,state){
 paintMotifs(row,state.active&&state.rankPattern!=="default"?state.rankPattern:"none");
}
function paintChat(card,state){card.dataset.plusBubble=state.bubble;card.dataset.plusChatFont=state.chatFont;}

function paintProfile(panel,avatar,name,state){
 const cover=panel.querySelector(".sl-pv-cover");
 if(cover)paintAppearance(cover,avatar,state);
 else paintFrame(avatar,state);
 panel.querySelector(".sl-plus-member-badge")?.remove();
 if(state.active){const mark=E("span",state.demo?"✦ Plus demo":"✦ Plus","sl-plus-member-badge");name.append(mark);}
}
function paintPet(node,state){
 const prefs=details(state.active?state.details:null);
 const model=prefs.petModel||"default";
 const {controls,eyeColor:defaultEyeColor}=petModels[model];
 const setting=key=>controls.includes(key)?prefs[key]||"default":"default";
 node.dataset.plusPetCustom=String(state.active&&(state.pet!=="default"||model!=="default"||controls.some(key=>setting(key)!=="default")));
 node.dataset.plusModel=model;
 node.dataset.plusShape=setting("shape");
 node.dataset.plusEyes=setting("eyes")==="default"&&model==="desk"?"focused":setting("eyes");
 node.dataset.plusShell=setting("bodyColor");
 node.dataset.plusGlow=setting("glow");
 node.dataset.plusMouth=setting("mouth");
 node.dataset.plusCap=setting("cap");
 node.dataset.plusSunglasses=setting("sunglasses");
 for(const [key,property] of [["eyeColor","--sl-plus-eye-color"],["bodyColor","--sl-plus-pet-body"],["trimColor","--sl-plus-pet-trim"]]){
  const value=setting(key);
  if(value==="default"||value==="none")node.style.removeProperty(property);
  else node.style.setProperty(property,value);
 }
 const eye=setting("eyeColor");
 const artEye=setting("bodyColor")==="none"?"#fffaf4":"#151515";
 const presetEye=defaultEyeColor||{codex:"#bba0ff",desk:"#5de7ff",rover:"#5de7ff",orbit:artEye,cloud:artEye}[model];
 if(eye==="default"&&presetEye)node.style.setProperty("--sl-plus-eye-color",presetEye);
 node.dataset.plusEyeColor=eye==="default"&&!presetEye?"default":"custom";
}
let studio=null;
function showPlusDialog(node,header,loading,dispose){
 const previous=d.activeElement;
 const pending=E("p",loading,"sl-plus-loading");
 pending.setAttribute("role","status");
 node.setAttribute("aria-busy","true");
 node.addEventListener("close",()=>{
  dispose();
  node.remove();
  if(previous?.isConnected)previous.focus({preventScroll:true});
 },{once:true});
 node.append(header,pending);
 d.body.append(node);
 try{node.showModal();}catch(_){node.remove();dispose();return null;}
 return pending;
}
async function openStudio(initial="cover"){
 if(studio){if(studio.open)studio.focus();return;}
 const account=root.StudyLabAccount;if(!account?.getUser?.()?.id)await account?.ready;const user=account?.getUser?.();if(!user?.id)return guestAccountPrompt();
 const guest=Boolean(user.is_anonymous);
 // A phone's embedded Study Room must open the editor above the entire shell,
 // not inside the iframe's smaller viewport. Never cross account boundaries.
 try{
  if(d.documentElement.hasAttribute("data-sl-phone")&&d.documentElement.hasAttribute("data-sl-phone-embedded")&&
     root.parent!==root&&root.parent.location.origin===root.location.origin&&
     root.parent.document.documentElement.hasAttribute("data-sl-phone")&&
     root.parent.StudyLabAccount?.getUser?.()?.id===user.id&&
     typeof root.parent.StudyLabPlus?.openStudio==="function")return root.parent.StudyLabPlus.openStudio(initial);
 }catch(_){}
 if(studio)return;
 const editor=E("dialog",null,"sl-plus-dialog sl-plus-studio");studio=editor;editor.setAttribute("aria-label","StudyLab Plus Studio");
 const header=E("header",null,"sl-plus-head"),heading=E("div"),closeButton=E("button","×","sl-plus-close");
 heading.append(E("span","STUDYLAB · CUSTOMIZATION","sl-plus-eyebrow"),E("h2","Plus Studio"));closeButton.type="button";closeButton.setAttribute("aria-label","Close Plus Studio");closeButton.onclick=()=>editor.close();header.append(heading,closeButton);
 let updateApply;
 let petReactionTimer;
 let studioLayoutObserver;
 const pending=showPlusDialog(editor,header,"Loading your designs…",()=>{
  clearTimeout(petReactionTimer);
  studioLayoutObserver?.disconnect();
  if(updateApply)d.removeEventListener("studylab:plus-changed",updateApply);
  if(studio===editor)studio=null;
 });
 if(!pending)return;
 const savedRequest=guest?Promise.resolve(appearance(null)):profileState(user.id);
 const profileRequest=Promise.resolve().then(()=>account.getProfile?.()).catch(()=>null);
 let saved=appearance(null);
 let draft=appearance({...saved,active:true}),category=["cover","frame","effect","rank","bubble","pet"].includes(initial)?initial:"cover";
 const note=E("p","Preview your design. Plus is required to apply it.","sl-plus-notice");
 const layout=E("div",null,"sl-plus-studio-layout"),previewPane=E("section",null,"sl-plus-studio-preview"),controls=E("section",null,"sl-plus-studio-controls"),tabs=E("nav",null,"sl-plus-studio-tabs"),options=E("div",null,"sl-plus-studio-options");
 const sample=E("div",null,"sl-plus-appearance-sample"),sampleAvatar=E("div","✦","sl-plus-sample-avatar"),sampleName=E("strong","Your profile"),sampleBadge=E("small","✦ Plus","sl-plus-inline-badge");
 const sampleSubtitle=E("small","Your profile appearance");
 sampleName.append(sampleBadge);sample.append(sampleAvatar,sampleName,sampleSubtitle);
 const live=E("article",null,"room-person-card sl-plus-live-sample");const liveAvatar=E("div","S","sl-plus-sample-avatar sl-plus-live-avatar");const liveName=E("strong","Student");live.append(liveAvatar,E("small","● Studying now"),liveName,E("small","Combined Mathematics"),E("strong","00:42:18"));
 const chat=E("article",null,"study-chat-message sl-plus-chat-sample"),chatName=E("strong","You");chat.append(chatName,E("p","Ready for another study session.","study-chat-message-text"));
 function petPreview(className){
  const character=E("span",null,"sl-pet-character "+className);
  const visual=E("span",null,"sl-pet-visual");
  const face=E("span",null,"sl-pet-face");
  for(const side of ["left","right"]){
   const eye=E("span",null,"sl-pet-eye "+side);
   eye.append(E("i"));face.append(eye);
  }
  face.append(E("span",null,"sl-pet-mouth"));visual.append(face);character.append(visual);
  return character;
 }
 const petBox=E("div",null,"sl-plus-pet-preview"),pet=petPreview("sl-plus-pet-sample");
 const petBubble=E("p",null,"sl-plus-pet-bubble");
 petBubble.setAttribute("role","status");
 petBubble.hidden=true;
 petBox.append(pet,petBubble);
 function petPreviewReaction(message, expression="delighted") {
  if(category!=="pet")return;
  pet.dataset.state=expression;
  petBubble.textContent=message;
  petBubble.hidden=false;
  clearTimeout(petReactionTimer);
  petReactionTimer=setTimeout(()=>{
   pet.dataset.state="neutral";
   petBubble.hidden=true;
  },2400);
 }
 
 function studioAvatarIcon(){
  const icon=motif("messages",0);
  icon.querySelector("path").setAttribute("d","M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2Z");
  return icon;
 }
 const rankBox=E("section",null,"sl-plus-ranking-preview");
 const dailyRank=E("div",null,"room-rank sl-plus-rank-sample"),weeklyRank=E("div",null,"room-rank sl-plus-rank-sample");
 for(const [item,period] of [[dailyRank,"daily"],[weeklyRank,"weekly"]]){
  item.dataset.plusRankPeriod=period;
  const avatar=E("div",null,"room-avatar");
  avatar.setAttribute("aria-hidden","true");
  const icon=studioAvatarIcon();
  avatar.append(icon);
  item.append(E("span",period==="daily"?"1":"2","room-rank-number"),avatar);
  const info=E("div",null,"room-rank-info");info.append(E("strong","Student"),E("span",period==="daily"?"Daily leaderboard":"Weekly leaderboard"));
  item.append(info,E("span",period==="daily"?"04:35":"28:15","room-time"));rankBox.append(item);
 }
 previewPane.append(E("small","LIVE PREVIEW · NOT SAVED","sl-plus-eyebrow"),sample,live,rankBox,chat,petBox);
 const groupNames={cover:"Profile cover",frame:"Avatar ring",effect:"Study card",rank:"Ranking bars",bubble:"Chat bubble",pet:"Pet studio"};
 const label=v=>v==="default"?"Original":(v==="orb"?"Egg":v.replaceAll("-"," ").replace(/^./,letter=>letter.toUpperCase()));
 const actionBar=E("footer",null,"sl-plus-studio-actions"),reset=E("button","Reset design","sl-plus-profile-entry"),apply=E("button","Apply style","sl-plus-profile-entry sl-plus-apply"),message=E("p",null,"sl-plus-studio-message");message.setAttribute("role","status");reset.type=apply.type="button";apply.dataset.locked=String(!saved.active);actionBar.append(reset,apply);
 const appliedTabs=new Set();
 let draftRevision=0,loaded=false,resetBeforeLoad=false;
 const editedTabs=new Set();
 function updateApplyLabel(){
  apply.textContent=guest?"Sign in to apply":apply.dataset.locked!=="true"&&appliedTabs.has(category)?"Applied":"Apply style";
 }
 function refresh(){
  updateApplyLabel();
  if(category==="cover"||category==="frame")paintAppearance(sample,sampleAvatar,draft);
  if(category==="effect"){paintFrame(liveAvatar,draft);paintCard(live,draft);}
  if(category==="rank"){
   const rankStyle={...draft,rankPattern:draft.details.rankPattern};
   paintRank(dailyRank,rankStyle);paintRank(weeklyRank,rankStyle);
  }
  if(category==="bubble")paintChat(chat,draft);
  if(category==="pet")paintPet(pet,draft);
  sample.hidden=!["cover","frame"].includes(category);live.hidden=category!=="effect";rankBox.hidden=category!=="rank";chat.hidden=category!=="bubble";petBox.hidden=category!=="pet";
  for(const button of tabs.children)button.setAttribute("aria-pressed",String(button.dataset.category===category));
  for(const button of options.querySelectorAll("[data-option-key]")){
   const key=button.dataset.optionKey;
   const value=(key.startsWith("details.")?draft.details[key.slice(8)]:draft[key])??"default";
   const selected=button.dataset.choice==="custom"
    ? /^#[0-9a-f]{6}$/i.test(value)&&!Array.from(button.parentElement.children).some(tile=>tile.dataset.choice===value)
    : value===button.dataset.choice;
   button.setAttribute("aria-pressed",String(selected));
  }
 }
 function set(k,v){
  if(k==="details.petModel"&&(draft.details.petModel||"default")===v)return;
  draftRevision++;
  editedTabs.add(category);
  appliedTabs.delete(category);
  message.textContent="";
  if(k.startsWith("details."))draft.details[k.slice(8)]=v;
  else draft[k]=v;
  if(k==="details.petModel"){
   draft.pet="default";
   for(const key of ["shape","eyes","eyeColor","glow","mouth","bodyColor","trimColor","cap","sunglasses"])draft.details[key]="default";
   renderOptions();
   options.querySelector('[data-option-key="details.petModel"][data-choice="'+v+'"]')?.focus({preventScroll:true});
  }else refresh();
  if(category==="pet"){
   const replies={
    "details.petModel":"Oh, is this my new body??",
    "details.shape":"Look at my new shape!",
    "details.eyes":"How do my new eyes look?",
    "details.eyeColor":"Ooh, I like it.",
    "details.mouth":v==="none" ? "I want a mouth… good thing I have this bubble." : "Let me try my new smile!",
    "details.glow":"Ooh, look at that glow.",
    "details.cap":"My new hat fits!",
    "details.sunglasses":"Looking cool, buddy.",
    "details.bodyColor":"Fresh colours! I like it.",
    "details.trimColor":"That colour looks good on me."
   };
   if(replies[k])petPreviewReaction(replies[k],k==="details.mouth"&&v==="none"?"worried":"delighted");
  }
 }
 function tiles(title,key,values,kind){
  options.append(E("h3",title));const group=E("div",null,"sl-plus-tile-grid");for(const v of values){
   const button=E("button",null,"sl-plus-studio-tile");button.type="button";button.dataset.optionKey=key;button.dataset.choice=v;
   const swatch=E("span",null,"sl-plus-tile-swatch");if(kind==="cover")swatch.dataset.plusCover=v;
   else if(kind==="frame"){const ring=E("span",null,"sl-plus-ring-swatch");const center=E("span",null,"sl-plus-ring-center");center.append(studioAvatarIcon());ring.append(center);ring.dataset.plusFrame=v;swatch.append(ring);}
   else if(kind==="bubble"){swatch.dataset.plusBubble=v;swatch.classList.add("study-chat-message");swatch.textContent="Aa";}
   else if(kind==="effect"){swatch.dataset.plusEffect=v;swatch.classList.add("room-person-card");swatch.textContent="✧";}
   else if(kind==="pattern"){const icon=motif(v,0);if(icon)swatch.append(icon);else swatch.textContent=v==="none"?"×":"Auto";}
   else if(kind==="font"){swatch.dataset.plusChatFont=v;swatch.classList.add("sl-plus-font-swatch");swatch.textContent="Study 123";}
   else if(kind==="glow"){swatch.dataset.plusCardGlow=v;swatch.classList.add("sl-plus-glow-swatch");swatch.textContent="✧";}
   else if(kind==="color"){swatch.style.background=/^#[0-9a-f]{6}$/i.test(v)?v:"";swatch.textContent=v==="default"?"Auto":v==="none"?"×":"";}
   else if(kind==="pet"||kind==="ghost"){
    const mini=E("span",null,"sl-plus-pet-model-thumbnail");
    const robot=petPreview("sl-plus-pet-thumbnail-robot");
    const modelDetails=kind==="pet"?{petModel:v}:{petModel:"ghost",[key.slice(8)]:v};
    if(kind==="pet"&&v==="codex"){
     modelDetails.bodyColor="#5de7ff";
     modelDetails.trimColor="#5de7ff";
     modelDetails.eyeColor="#5de7ff";
    }
    if(key==="details.bodyColor"&&v==="#ffffff")modelDetails.eyeColor="#111111";
    paintPet(robot,{active:true,pet:"default",details:modelDetails});
    mini.setAttribute("aria-hidden","true");
    mini.append(robot);swatch.append(mini);
   }
   else if(key==="details.eyes"){const face=E("span",null,"sl-plus-eye-tile");face.dataset.plusEyes=v;for(const side of ["left","right"]){const eye=E("span",null,"sl-plus-eye-tile-"+side);face.append(eye);}swatch.append(face);}
   else{swatch.textContent=key==="details.eyes"?({default:"▮ ▮",round:"● ●",pixel:"■ ■",arc:"⌒ ⌒"}[v]||"✧"):key==="details.shape"?({default:"▢",teardrop:"◕",square:"□",orb:"◯"}[v]||"✧"):key==="timer"?"00:42":key==="details.mouth"?({default:"⌣",smile:"◡",dot:"•",none:"—"}[v]||"✧"):"✧";}
   const choiceLabel=kind==="ghost"?{
    "details.bodyColor":{default:"Black","#ffffff":"White"},
    "details.cap":{default:"None",on:"Cap",witch:"Witch hat"},
    "details.sunglasses":{default:"Off",on:"On"}
   }[key][v]:label(v);
   const ghostEyeLabel=key==="details.eyeColor"&&draft.details.petModel==="ghost"?{default:"White","#111111":"Black"}[v]:null;
   button.append(swatch,E("span",ghostEyeLabel||(kind==="pet"?petModels[v].name:kind==="color"&&v.startsWith("#")?v.toUpperCase():choiceLabel)));button.onclick=()=>set(key,v);group.append(button);
  }if(kind==="color"){const custom=E("button",null,"sl-plus-studio-tile");custom.type="button";custom.dataset.optionKey=key;custom.dataset.choice="custom";const swatch=E("span","◉","sl-plus-tile-swatch sl-plus-custom-swatch");custom.append(swatch,E("span","Custom"));const palette=E("div",null,"sl-plus-custom-palette");palette.hidden=true;const picker=E("input");picker.type="color";picker.setAttribute("aria-label","Custom colour");const value=k=>k.startsWith("details.")?draft.details[k.slice(8)]:draft[k];picker.value=/^#[0-9a-f]{6}$/i.test(value(key))?value(key):"#a78bfa";picker.oninput=()=>set(key,picker.value);for(const hex of ["#60a5fa","#a78bfa","#f9a8d4","#fbbf24","#34d399","#22d3ee","#e2e8f0","#f87171"]){const choice=E("button");choice.type="button";choice.style.background=hex;choice.setAttribute("aria-label",hex);choice.onclick=()=>{picker.value=hex;set(key,hex);};palette.append(choice);}palette.append(picker);custom.onclick=()=>{palette.hidden=!palette.hidden;custom.setAttribute("aria-expanded",String(!palette.hidden));};group.append(custom);options.append(group,palette);}else options.append(group);
 }
 function renderOptions(){
  options.replaceChildren();
  if(category==="cover"){tiles("Profile backgrounds","cover",covers,"cover");}
  if(category==="frame")tiles("Avatar rings","frame",frames,"frame");
  if(category==="effect"){tiles("Study card backgrounds","effect",["default",...cardBackgrounds],"cover");}
  if(category==="rank")tiles("Ranking bar doodles","details.rankPattern",[...patterns,...rankPatterns],"pattern");
  if(category==="bubble"){tiles("Chat bubble colours","bubble",bubbles,"bubble");tiles("Message typeface","chatFont",chatFonts,"font");}
  if(category==="pet"){
   const colours=["default","#5de7ff","#bba0ff","#ffb6db","#8bffcb","#ffda7a"];
   const model=draft.details.petModel||"default";
   const fields={
    shape:["Body shape",petShapes],eyes:["Eye shape",petEyes],eyeColor:["Eye colour",colours,"color"],
    glow:[model==="codex"?"Shadow":"Aura",petGlows],mouth:["Mouth",petMouths],
    cap:["Hat",["default","on","witch"],"ghost"],
    sunglasses:["Sunglasses",["default","on"],"ghost"],
    bodyColor:["Shell colour",["default","none",...colours.slice(1)],"color"],trimColor:["Trim colour",colours,"color"]
   };
   if(model==="ghost"){
    fields.bodyColor=["Cloth colour",["default","#ffffff"],"ghost"];
    fields.eyeColor=["Eye colour",["default","#111111",...colours.slice(1)],"color"];
   }
   tiles("Robot model","details.petModel",Object.keys(petModels),"pet");
   for(const key of petModels[model].controls){
    const [title,values,kind]=fields[key];
    tiles(title,"details."+key,values,kind);
   }
  }
  refresh();
 }
 for(const [key,title] of Object.entries(groupNames)){const button=E("button",title);button.type="button";button.dataset.category=key;button.onclick=()=>{category=key;renderOptions();layout.scrollTop=0;controls.scrollTop=0;};tabs.append(button);}
 reset.onclick=()=>{
  draftRevision++;
  if(!loaded)resetBeforeLoad=true;
  appliedTabs.clear();
  draft=appearance({active:true,timer:saved.timer});
  for(const key of ["petModel","bodyColor","trimColor","cap","sunglasses"]){
   if(saved.details[key]!==undefined)draft.details[key]="default";
  }
  renderOptions();message.textContent="Defaults previewed. Apply to save.";
 };
 apply.onclick=async()=>{apply.disabled=true;try{
  if(account.getUser()?.id!==user.id)throw Error("Session changed. Reopen the studio.");
  if(guest){guestAccountPrompt();return;}
  const tab=category;
  const revision=draftRevision;
  const latest=await profileState(user.id);if(account.getUser()?.id!==user.id)throw Error("Session changed.");
  
  if(!latest.active){message.textContent="Your preview is unchanged. Choose Plus to apply.";await open("your selected designs");return;}
  const changes = {
    cover: {cover:draft.cover}, frame:{frame:draft.frame}, effect:{effect:draft.effect},
    rank:{details:{...latest.details,rankPattern:draft.details.rankPattern}},
    bubble:{bubble:draft.bubble,chatFont:draft.chatFont},
    pet:{pet:draft.pet,details:{...draft.details,rankPattern:latest.details.rankPattern}}
  }[tab];
  await saveAppearance(changes.cover ?? latest.cover,changes.frame ?? latest.frame,changes,latest);
  if(revision===draftRevision)appliedTabs.add(tab);
  updateApplyLabel();
  message.textContent=groupNames[tab]+" applied successfully.";
  if(tab==="pet" && revision===draftRevision)petPreviewReaction("It’s official! I like my new look.");
 }catch(e){message.textContent=e.message||"Could not save appearance.";}finally{apply.disabled=false;}};
 controls.append(options);layout.append(controls,previewPane);editor.append(note,tabs,layout,message,actionBar);
 // Keep the same live customization engine and DOM nodes, but arrange them
 // in reading/touch order on phones. Restore desktop order on layout changes.
 const themeButton=E("button","☀","sl-plus-studio-theme");
 themeButton.type="button";themeButton.hidden=true;
 function themeControl(){
  const local=d.querySelector("[data-theme-toggle]");
  if(local)return local;
  try{
   if(root.parent!==root&&root.parent.location.origin===root.location.origin)
    return root.parent.document.querySelector("[data-theme-toggle]");
  }catch(_){}
  return null;
 }
 function updateStudioTheme(){
  const control=themeControl();
  themeButton.hidden=!editor.classList.contains("sl-plus-phone-page")||!control;
  const mode=d.documentElement.dataset.theme;
  themeButton.textContent=mode==="light"?"☾":"☀";
  themeButton.setAttribute("aria-label","Change StudyLab theme");
 }
 themeButton.onclick=()=>themeControl()?.click();
 const phoneTabs={
  cover:["Cover","M3 5h18v14H3z M3 15l5-5 4 4 3-3 6 6 M16 8h.1"],
  frame:["Ring","M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"],
  effect:["Card","M3 4h18v16H3z M6 8h5v5H6z M14 8h4 M14 11h4 M6 16h12"],
  rank:["Rank","M8 3h8v7a4 4 0 0 1-8 0z M8 5H3v3a5 5 0 0 0 5 5 M16 5h5v3a5 5 0 0 1-5 5 M12 14v6 M8 21h8"],
  bubble:["Chat","M4 4h16v12H9l-5 4z M8 9h8 M8 12h5"],
  pet:["Pet","M7 5h10a4 4 0 0 1 4 4v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a4 4 0 0 1 4-4z M12 2v3 M8 11v3 M16 11v3 M10 17h4"]
 };
 function syncTabLabels(phone){
  for(const button of tabs.children){
   const key=button.dataset.category;
   button.setAttribute("aria-label",groupNames[key]);
   if(!phone){button.textContent=groupNames[key];continue;}
   const [short,path]=phoneTabs[key];
   const ns="http://www.w3.org/2000/svg",icon=d.createElementNS(ns,"svg"),shape=d.createElementNS(ns,"path");
   for(const [k,v] of Object.entries({viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":"1.7","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))icon.setAttribute(k,v);
   shape.setAttribute("d",path);icon.append(shape);
   button.replaceChildren(icon,E("span",short));
  }
 }
 let phoneLayout=null;
 function syncStudioLayout(){
  const phone=d.documentElement.hasAttribute("data-sl-phone");
  if(phone!==phoneLayout){
   phoneLayout=phone;
   editor.classList.toggle("sl-plus-phone-page",phone);
   syncTabLabels(phone);
   if(phone){
    header.prepend(closeButton);
    if(!themeButton.isConnected)header.append(themeButton);
    closeButton.textContent="‹";
    closeButton.setAttribute("aria-label","Back from Plus Studio");
    layout.replaceChildren(previewPane,tabs,controls);
   }else{
    header.append(closeButton);
    themeButton.remove();
    closeButton.textContent="×";
    closeButton.setAttribute("aria-label","Close Plus Studio");
    editor.insertBefore(tabs,layout);
    layout.replaceChildren(controls,previewPane);
   }
  }
  updateStudioTheme();
 }
 tabs.setAttribute("aria-label","Customization categories");
 controls.setAttribute("aria-label","Customization options");
 previewPane.setAttribute("aria-label","Live design preview");
 syncStudioLayout();
 studioLayoutObserver=new MutationObserver(syncStudioLayout);
 studioLayoutObserver.observe(d.documentElement,{attributes:true,attributeFilter:["data-sl-phone","data-theme"]});
 const stillOpen=()=>studio===editor&&editor.open&&account.getUser()?.id===user.id;
 updateApply=async()=>{if(!loaded)return;const state=guest?appearance(null):await profileState(user.id);if(!stillOpen())return;apply.dataset.locked=String(!state.active);updateApplyLabel();};
 apply.disabled=true;
 d.addEventListener("studylab:plus-changed",updateApply);
 renderOptions();pending.remove();editor.removeAttribute("aria-busy");
 void profileRequest.then(profile=>{
  if(!stillOpen())return;
  const displayName=profile?.display_name;
  sampleName.firstChild.textContent=displayName||"Your profile";
  sampleSubtitle.textContent=profile?.username?"@"+profile.username:"Your profile appearance";
  liveName.textContent=displayName||"Student";
  chatName.textContent=displayName||"You";
  for(const name of rankBox.querySelectorAll(".room-rank-info strong"))name.textContent=liveName.textContent;
  for(const avatar of [sampleAvatar,liveAvatar]){
   avatar.innerHTML=root.StudyLabAvatarIcon.markup(profile?.gender);
   avatar.dataset.gender=profile?.gender==="female"?"female":"male";
  }
  root.StudyLabAvatar?.decorate(sampleAvatar,user.id);
  root.StudyLabAvatar?.decorate(liveAvatar,user.id);
  root.StudyLabNameMark?.decorate(sampleName,user.id);
  for(const badge of sampleName.querySelectorAll(".sl-plus-inline-badge"))if(badge!==sampleBadge)badge.remove();
  delete sampleName.dataset.slPlusUser;
 }).catch(()=>{});
 saved=await savedRequest;
 if(!stillOpen())return;
 const initialDraft=appearance({...saved,active:true});
 if(resetBeforeLoad){
  draft.timer=saved.timer;
  for(const key of ["petModel","bodyColor","trimColor","cap","sunglasses"]){
   if(saved.details[key]!==undefined)draft.details[key]??="default";
  }
 }else{
  const draftRankPattern=draft.details.rankPattern;
  for(const [tab,keys] of Object.entries({cover:["cover"],frame:["frame"],effect:["effect"],bubble:["bubble","chatFont"],pet:["pet","details"]})){
   if(!editedTabs.has(tab))for(const key of keys)draft[key]=initialDraft[key];
  }
  draft.details.rankPattern=editedTabs.has("rank")?draftRankPattern:initialDraft.details.rankPattern;
 }
 loaded=true;
 apply.disabled=false;
 apply.dataset.locked=String(!saved.active);
 note.textContent=guest?"Explore every design for free. Sign in or create an account to apply Plus styles.":saved.demo?"Demo mode · Changes apply only to this tab.":saved.active?"Preview your design, then apply it to your account.":"Preview every design for free. Plus is required to apply it.";
 if(category==="pet"&&saved.active&&!resetBeforeLoad&&!editedTabs.has("pet"))renderOptions();
 else refresh();
}
function profileEditor(panel,id){
 panel.querySelector(".sl-plus-customize")?.remove();
 const a=root.StudyLabAccount,u=a?.getUser?.();if(!u?.id||u.id!==id)return;
 const b=E("button","✦ Plus Studio","sl-plus-profile-entry sl-plus-customize");b.type="button";b.onclick=()=>void openStudio("cover");panel.querySelector(".sl-pv-actions")?.append(b);
}
async function refreshProfile(panel,avatar,name,id,own,valid){
 const generation=(refreshGeneration.get(panel)||0)+1;refreshGeneration.set(panel,generation);
 const stillValid=()=>valid()&&refreshGeneration.get(panel)===generation;
 if(own&&stillValid())profileEditor(panel,id);
 const state=await profileState(id);
 await loadWallpaper(state.cover);
 if(!stillValid())return;
 paintProfile(panel,avatar,name,state);
 panel.querySelector(".sl-pv-cover")?.removeAttribute("data-plus-appearance-pending");
}
function clearProfile(panel,avatar){const cover=panel.querySelector(".sl-pv-cover");if(cover)cover.dataset.plusAppearancePending="true";refreshGeneration.set(panel,(refreshGeneration.get(panel)||0)+1);panel.querySelector(".sl-plus-member-badge")?.remove();panel.querySelector(".sl-plus-customize")?.remove();delete panel.dataset.plusCover;delete panel.dataset.plusMotifs;delete avatar.dataset.plusFrame;delete avatar.dataset.plusActive;if(cover){delete cover.dataset.plusCover;paintMotifs(cover,"none");}}
async function sync(button){if(!button)return;button.hidden=true;const a=root.StudyLabAccount;await a?.ready;const u=a?.getUser?.();if(!u?.id)return;if(u.is_anonymous){if(button.isConnected&&!button.parentElement?.closest("[hidden]")){button.hidden=false;button.textContent="Explore StudyLab Plus";}return;}const uid=u.id;if(preview){if(button.isConnected&&!button.parentElement?.closest("[hidden]")){button.hidden=false;button.textContent=currentDemo()?"Manage Plus demo":"Get StudyLab Plus";}return;}const state=await status();if(a.getUser()?.id!==uid||!eligible(a.getUser())||!button.isConnected||button.parentElement?.closest("[hidden]"))return;button.hidden=!state.enabled||(state.active&&Boolean(button.closest(".sl-pv-dialog")));button.textContent=state.active?"Manage Plus":"Get StudyLab Plus";}
async function open(feature){
 if(dialog?.open)return;
 const a=root.StudyLabAccount;await a?.ready;const u=a?.getUser?.();if(!u?.id)return guestAccountPrompt();
 const guest=Boolean(u.is_anonymous);
 if(dialog?.open)return;
 session=u.id;
 const node=E("dialog",null,"sl-plus-dialog sl-plus-plans");dialog=node;node.setAttribute("aria-label","StudyLab Plus plans");
 const head=E("header",null,"sl-plus-head"),x=E("button","×","sl-plus-close");x.type="button";x.setAttribute("aria-label","Close membership plans");x.onclick=close;
 head.append(E("span","STUDYLAB MEMBERSHIP","sl-plus-eyebrow"),x);
 const pending=showPlusDialog(node,head,"Loading membership plans…",()=>{if(dialog===node){dialog=null;session=null;}});
 if(!pending)return;
 const state=guest||preview?normalize(null):await status();
 if(dialog!==node||!node.open)return;
 if(a.getUser()?.id!==u.id){node.close();return;}
 const title=E("h2",currentDemo()?"Your Plus demo":state.active?"Your StudyLab Plus":"Make StudyLab yours");
 const sub=E("p",feature?"Unlock "+String(feature):"All your learning tools stay free. Plus adds more ways to personalize.");
 const banner=E("p",guest?"Browse plans for free. Create an account or sign in before purchasing.":state.active?(state.expires_at?"Plus · Expires "+new Date(state.expires_at).toLocaleDateString():"Complimentary · No expiry"):preview?"Test mode · No real payments or membership changes":"Purchases not available yet.","sl-plus-notice");
 const grid=E("div",null,"sl-plus-grid");
 const planOrder = document.documentElement.hasAttribute('data-sl-phone') ? [true,false] : [false,true];
 for(const plus of planOrder){
  const card=E("section",null,"sl-plus-plan"+(plus?" is-plus":""));card.append(E("h3",plus?"✦ StudyLab Plus":"StudyLab Free"),E("strong",plus?"Rs. 199 / month":"Rs. 0","sl-plus-price"),E("p",plus?"Choose your billing period":"All essential learning tools"));
  if (plus) {
    const choices = E("div", null, "sl-plus-duration-grid");
    const price = card.querySelector(".sl-plus-price");
    const reward = E("p", null, "sl-plus-xp-note");
    reward.setAttribute("aria-live", "polite");
    function selectPlan(plan) {
      card.dataset.planMonths = String(plan.months);
      const amount = plan.price.toLocaleString("en-LK");
      price.textContent = "Rs. " + amount + " / " + (plan.months === 1 ? "month" : plan.months + " months");
      reward.textContent = "This purchase adds " + amount + " XP to your total once your payment is confirmed.";
      for (const item of choices.children) {
        item.setAttribute("aria-pressed", String(item.dataset.months === String(plan.months)));
      }
    }
    for (const plan of plans) {
      const choice = E("button", null, "sl-plus-duration");
      choice.type = "button";
      choice.dataset.months = String(plan.months);
      choice.append(E("strong", plan.label), E("span", "Rs. " + plan.price.toLocaleString("en-LK")),
        E("small", plan.months === 1 ? "Per month" : "Save Rs. " + (plans[0].price * plan.months - plan.price)));
      choice.addEventListener("click", () => selectPlan(plan));
      choices.append(choice);
    }
    selectPlan(plans[0]);
    card.insertBefore(reward, price.nextSibling);
    card.append(choices);
  }
  const action=E("button",plus?(currentDemo()?"Plus demo active":state.active?"Membership active":"Checkout not available yet"):(currentDemo()?"Free plan (demo)":state.active?"Free plan":"Your current plan"),"sl-plus-action");action.type="button";action.disabled=true;if(guest&&plus){action.disabled=false;action.textContent="Sign in or create account";action.onclick=guestAccountPrompt;}else if(preview&&plus){action.disabled=false;action.textContent=currentDemo()?"Switch to Free demo":"Try Plus demo";action.onclick=()=>{if(root.StudyLabAccount?.getUser?.()?.id!==session){close();return;}setDemo(!currentDemo());close();};}card.append(action);
  if (plus && !preview && state.enabled && eligible(root.StudyLabAccount?.getUser?.())) {
    import("./studylab-checkout.mjs").then(async checkout => {
      const [canPurchase, canTest] = await Promise.all([checkout.available(), checkout.testAvailable()]);
      if (root.StudyLabAccount?.getUser?.()?.id !== u.id) return;
      if (canPurchase) {
        banner.textContent = "Choose a one-time membership period.";
        action.disabled = false;
        action.textContent = state.active ? "Extend Plus" : "Purchase Plus";
        action.onclick = () => checkout.openCheckout("plus", {months:Number(card.dataset.planMonths)});
      }
      if (canTest) {
        const test = E("button", "Test Plus checkout", "sl-plus-action");
        test.type = "button";
        test.onclick = () => checkout.openCheckout("plus", {months:Number(card.dataset.planMonths)}, {test:true});
        action.after(test);
      }
    }).catch(() => {});
  }
  const list=E("ul");for(const f of (plus?["Everything in Free",...planned]:core))list.append(E("li",f));card.append(list);
  
  grid.append(card);
 }
 node.append(title,sub,banner,grid);if(future.length)node.append(E("p","Planned, not yet available: "+future.join(" · "),"sl-plus-foot"));

 node.append(E("p","Displayed prices are proposed launch prices. No charges in preview. Plus badge is separate from blue verification. Some benefits are still in development.","sl-plus-foot"));
 pending.remove();node.removeAttribute("aria-busy");
}

const badgeQueue=new Set(),badgeCache=new Map(),styleRevisions=new Map();
let badgeTimer=null,loadingBadges=false,badgeBlockedUntil=0,badgeViewer=null,authGeneration=0;
const validId=id=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const publicSurface=".room-person-card,.room-rank,.sl-xp-rank,.study-chat-message,.sl-feed-post-identity,.sl-feed-comment-identity,.sl-feed-member,.sl-social-own-profile";
function invalidatePublicStyle(id){
 styleRevisions.set(id,(styleRevisions.get(id)||0)+1);
 const entry=badgeCache.get(id);
 if(entry)entry.until=0;
}
function renderNameBadge(node,id,waitForAppearance=false){
 const own=root.StudyLabAccount?.getUser?.()?.id===id;
 const demo=own&&currentDemo(),cached=badgeCache.get(id);
 const surface=node.closest(publicSurface)||node;
 if(waitForAppearance&&!cached&&surface.dataset.plusPaintedUser!==id){
  surface.dataset.plusAppearancePending="true";
  return;
 }
 const state=demo?appearance({...demoAppearance,active:true}):cached||appearance(null);
 if(surface.matches(".room-person-card"))paintCard(surface,state);
 else if(surface.matches(".room-rank"))paintRank(surface,state);
 else if(surface.matches(".study-chat-message"))paintChat(surface,state);
 const avatar=surface.querySelector(".room-avatar,.study-chat-message-avatar,.sl-feed-avatar,.sl-feed-member-avatar,.sl-social-own-avatar");
 if(avatar)paintFrame(avatar,state);
 let mark=node.querySelector(":scope > .sl-plus-inline-badge");
 if(state.active){
  if(!mark){mark=E("small","✦ Plus","sl-plus-inline-badge");node.append(mark);}
  mark.title=demo?"Plus demo · Preview only":"StudyLab Plus";
  if(demo)mark.setAttribute("aria-label","StudyLab Plus demo");else mark.removeAttribute("aria-label");
 }else mark?.remove();
 surface.dataset.plusPaintedUser=id;
 delete surface.dataset.plusAppearancePending;
}
function decorateName(node,id){
 if(!node||node.closest(".sl-pv-dialog,.sl-plus-studio"))return;
 id=validId(id)?id:"";
 node.dataset.slPlusUser=id;
 const local=preview&&id===root.StudyLabAccount?.getUser?.()?.id;
 const lookup=id&&!local&&badgeBlockedUntil<=Date.now()&&Boolean(root.StudyLabAccount?.client);
 renderNameBadge(node,id,lookup);
 if(!lookup||badgeCache.get(id)?.until>Date.now())return;
 badgeQueue.add(id);
 if(!loadingBadges&&!badgeTimer)badgeTimer=setTimeout(flushBadges,100);
}
async function flushBadges(){
 badgeTimer=null;loadingBadges=true;
 const generation=authGeneration;
 const a=root.StudyLabAccount;
 const ids=[...badgeQueue].slice(0,100);
 ids.forEach(id=>badgeQueue.delete(id));
 const requested=new Set(ids);
 const revisions=new Map(ids.map(id=>[id,styleRevisions.get(id)]));
 try{
  await withDeadline(Promise.resolve(a?.ready));
  const viewer=a?.getUser?.();
  if(viewer?.id&&ids.length){
   badgeViewer=viewer.id;
   const result=await withDeadline(a.client.rpc("studylab_plus_public_styles",{p_users:ids}));
   if(result.error)throw result.error;
   const members=ids.map(id=>[id,appearance(result.data?.[id])]);
   await Promise.all(members.map(([,state])=>loadWallpaper(cardCover(state.effect))));
   if(generation!==authGeneration||a.getUser()?.id!==viewer.id)return;
   for(const [id,state] of members){
    if(revisions.get(id)!==styleRevisions.get(id)){
     badgeQueue.add(id);
     requested.delete(id);
     continue;
    }
    badgeCache.set(id,{...state,until:Date.now()+60000});
    badgeQueue.delete(id);
   }
  }
 }catch(_){
  if(generation===authGeneration){
   badgeBlockedUntil=Date.now()+60000;
   badgeQueue.forEach(id=>requested.add(id));
   badgeQueue.clear();
  }
 }finally{
  loadingBadges=false;
  if(generation===authGeneration)d.querySelectorAll("[data-sl-plus-user]").forEach(node=>{
   if(requested.has(node.dataset.slPlusUser))renderNameBadge(node,node.dataset.slPlusUser);
  });
  if(badgeQueue.size&&!badgeTimer)badgeTimer=setTimeout(flushBadges,100);
 }
}
function refreshNames(){d.querySelectorAll("[data-sl-plus-user]").forEach(node=>decorateName(node,node.dataset.slPlusUser));}
d.addEventListener("studylab:plus-changed",refreshNames);
d.addEventListener("visibilitychange",()=>{if(!d.hidden)refreshNames();});
setInterval(()=>{if(!d.hidden&&d.querySelector("[data-sl-plus-user]"))refreshNames();},60000);
const account=root.StudyLabAccount;
account?.client?.auth?.onAuthStateChange?.((event,session)=>{
 const uid=session?.user?.id||null;if(event==="SIGNED_OUT"||(badgeViewer&&badgeViewer!==uid)){authGeneration++;badgeCache.clear();badgeQueue.clear();styleRevisions.clear();badgeBlockedUntil=0;badgeViewer=uid;
 d.querySelectorAll("[data-sl-plus-user]").forEach(node=>renderNameBadge(node,node.dataset.slPlusUser));demoUser=null;demoAppearance=appearance(null);persistDemo();setTimeout(()=>{close();studio?.close();changed();},0);}
});

async function attachMenu(menu,closeMenu,reposition){const anchor=menu.querySelector('[data-account-action="profile"]');const account=root.StudyLabAccount;const user=account?.getUser?.();if(!anchor||!user?.id)return;const guest=Boolean(user.is_anonymous);const state=guest?normalize(null):preview?await ownAppearance():await status();if(!anchor.isConnected||account.getUser()?.id!==user.id)return;const b=E("button");b.type="button";b.setAttribute("role","menuitem");b.className="sl-plus-menu-entry";const icon=E("span","✦","account-menu-icon");icon.setAttribute("aria-hidden","true");const copy=E("span",null,"account-menu-copy");copy.append(E("strong",state.active?"Plus Studio Customizations":"Explore StudyLab Plus"),E("small",state.active?"Customize your StudyLab appearance":guest?"Preview designs and compare plans":"Explore membership plans"));b.append(icon,copy);b.onclick=()=>{closeMenu();if(state.active)void openStudio("cover");else void open();};anchor.after(b);reposition?.();}
root.StudyLabPlus=Object.freeze({attachMenu,status,sync,open,adFree,filterSponsored,refreshProfile,clearProfile,decorateName,ownAppearance,paintOwnAppearance,savePreference,openStudio,paintPet});
})(typeof window!=="undefined"?window:globalThis);
