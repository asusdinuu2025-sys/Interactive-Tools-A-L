/* Lift the existing pet over native modal backdrops and loaders without stealing focus. */
(function(){
"use strict";
function mount(stage){
 if(!stage||stage.dataset.layerMounted)return;
 stage.dataset.layerMounted="true";
 let lastModal=null,lastLoading=false,queued=false,raised=false;
 const canRaise=typeof stage.showPopover==="function"&&typeof stage.hidePopover==="function";
 function lower(){
  if(raised){try{stage.hidePopover();}catch(_){}raised=false;}
  if(stage.hasAttribute("popover"))stage.removeAttribute("popover");if(stage.classList.contains("sl-pet-elevated"))stage.classList.remove("sl-pet-elevated");
 }
 function sync(){
  queued=false;
  if(!stage.isConnected)return;
  const gateway=document.getElementById("studylab-auth-gateway");
  const authOpen=Boolean(gateway&&!gateway.hidden);
  const loader=document.getElementById("studylabLoader");
  const loading=document.documentElement.classList.contains("sl-booting")||Boolean(loader&&!loader.classList.contains("is-exiting"));
  const dialogs=Array.from(document.querySelectorAll("dialog[open]"));
  const modal=dialogs[dialogs.length-1]||null;
  if(authOpen||stage.classList.contains("is-disabled")||(!modal&&!loading)){
   lower();lastModal=null;lastLoading=false;return;
  }
  if(!canRaise)return;
  let open=false;try{open=stage.matches(":popover-open");}catch(_){}
  if(!raised||!open||modal!==lastModal||loading!==lastLoading){
   if(raised){try{stage.hidePopover();}catch(_){}}
   stage.setAttribute("popover","manual");stage.classList.add("sl-pet-elevated");
   try{stage.showPopover();raised=true;}catch(_){lower();}
  }
  lastModal=modal;lastLoading=loading;
 }
 function schedule(){if(!queued){queued=true;requestAnimationFrame(sync);}}
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.type==="attributes"?(r.target===stage||r.target===document.documentElement||r.target.id==="studylabLoader"||r.target.id==="studylab-auth-gateway"||r.target.tagName==="DIALOG"):Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).some(n=>n.nodeType===1&&(n.tagName==="DIALOG"||n.id==="studylabLoader"||n.id==="studylab-auth-gateway"||n.querySelector?.("dialog[open],#studylabLoader,#studylab-auth-gateway")))))schedule();
 });
 observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["open","hidden","class"]});
 window.addEventListener("pageshow",schedule);
 window.addEventListener("pagehide",()=>{lower();},{passive:true});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule();});
 schedule();
}
window.StudyLabPetLayer=Object.freeze({mount});
})();
