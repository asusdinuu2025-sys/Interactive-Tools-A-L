/* Public-text moderation preflight. The database independently requires the server's one-use approval. */
(function(){
  "use strict";
  let noticePending=null,accepted=false;
  const modeCache=new WeakMap();
  const approvalRequired=error=>String(error?.code||"")==="23514"&&String(error?.message||"").startsWith("Guardian: moderation approval required.");
  function invalidateMode(client,surface){const cached=modeCache.get(client);cached?.delete(surface);}
  window.StudyLabGuardianNotice=async function(){
    let seen=accepted;try{seen=seen||sessionStorage.getItem("studylab-guardian-notice-v1")==="yes";}catch(_){}
    if(seen)return;
    if(!noticePending)noticePending=new Promise(resolve=>{
      const d=window.document,dialog=d.createElement("dialog");dialog.className="sl-guardian-notice";dialog.setAttribute("aria-label","Community safety notice");
      const h=d.createElement("h2");h.textContent="A quick privacy reminder";
      const p=d.createElement("p");p.textContent="StudyLab uses automated safety screening for public messages and posts. Submitted text is sent to OpenAI for moderation. Please do not include private contact details or sensitive personal information.";
      const buttons=d.createElement("div");buttons.className="sl-guardian-notice-actions";
      const cancel=d.createElement("button"),ok=d.createElement("button");cancel.type=ok.type="button";cancel.textContent="Cancel";ok.textContent="Continue";ok.className="is-primary";
      let done=false;const prior=d.activeElement;
      const finish=value=>{if(done)return;done=true;dialog.remove();prior?.focus?.({preventScroll:true});resolve(value);};
      cancel.onclick=e=>{e.stopPropagation();finish(false);};ok.onclick=e=>{e.stopPropagation();finish(true);};
      dialog.addEventListener("cancel",e=>{e.preventDefault();e.stopPropagation();finish(false);});
      dialog.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();e.preventDefault();finish(false);}});
      buttons.append(cancel,ok);dialog.append(h,p,buttons);d.body.append(dialog);
      try{dialog.showModal();cancel.focus();}catch(_){dialog.setAttribute("open","");dialog.classList.add("sl-guardian-fallback");cancel.focus();}
    }).then(value=>{if(value){accepted=true;try{sessionStorage.setItem("studylab-guardian-notice-v1","yes");}catch(_){}}return value;}).finally(()=>{noticePending=null;});
    if(!await noticePending)throw Error("Guardian: message not submitted.");
  };
  window.StudyLabGuardianCheck=async function(client,surface,text,forceRefresh=false){
    if(!client||!['chat','posts','comments'].includes(surface))throw Error("Guardian: invalid moderation request.");
    let surfaces=modeCache.get(client);if(!surfaces){surfaces=new Map();modeCache.set(client,surfaces);}
    let enabled=surfaces.get(surface);
    if(forceRefresh||!enabled||enabled.expiresAt<Date.now()){
      const mode=await client.rpc("studylab_guardian_mode",{p_surface:surface});
      if(mode.error)throw Error("Guardian: safety service unavailable. Please retry.");
      enabled={value:mode.data===true,expiresAt:Date.now()+5000};surfaces.set(surface,enabled);
    }
    if(!enabled.value)return false;
    await window.StudyLabGuardianNotice();
    const result=await client.functions.invoke("studylab-guardian-live",{body:{surface,text}});
    if(result.error)throw Error("Guardian: safety service unavailable. Please retry.");
    if(result.data?.status==="blocked")throw Error("Guardian: this text was flagged by safety checks. Edit it or contact a moderator if you believe this is a mistake.");
    if(result.data?.status==="rate")throw Error("Guardian: too many recent submissions. Please try again shortly.");
    if(result.data?.status==="off"){invalidateMode(client,surface);return false;}
    if(result.data?.status!=="allowed")throw Error("Guardian: safety service unavailable. Please retry.");
    return true;
  };
  // Retry only when PostgreSQL explicitly confirms that Guardian became active
  // after a cached OFF check. Unknown writes are never retried.
  window.StudyLabGuardianInsert=async function(client,surface,text,write){
    if(typeof write!=="function")throw Error("Guardian: invalid write operation.");
    await window.StudyLabGuardianCheck(client,surface,text);
    let result=await write();
    if(approvalRequired(result?.error)){
      invalidateMode(client,surface);
      const checked=await window.StudyLabGuardianCheck(client,surface,text,true);
      if(!checked)return result;
      result=await write();
    }
    return result;
  };
})();