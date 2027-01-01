/* Public-text moderation preflight. The database independently requires the server's one-use approval. */
(function(){
  "use strict";
  const noticePending=new Map(),accepted=new Set();
  const modeCache=new WeakMap();
  const approvalRequired=error=>String(error?.code||"")==="23514"&&String(error?.message||"").startsWith("Guardian: moderation approval required.");
  function invalidateMode(client,surface){const cached=modeCache.get(client);cached?.delete(surface);}
  window.StudyLabGuardianNotice=async function(filterState={}){
    const key=filterState.ai===true?"studylab-guardian-ai-notice-v1":"studylab-guardian-filter-notice-v1";
    let seen=accepted.has(key);try{seen=seen||sessionStorage.getItem(key)==="yes";}catch(_){}
    if(seen)return;
    if(!noticePending.has(key)){
      const pending=new Promise(resolve=>{
        const d=window.document,dialog=d.createElement("dialog");dialog.className="sl-guardian-notice";dialog.setAttribute("aria-label","Community safety notice");
        const h=d.createElement("h2");h.textContent=filterState.ai?"A quick privacy reminder":"Community safety check";
        const p=d.createElement("p");const active=[];if(filterState.custom_words)active.push("the custom word filter");if(filterState.spam)active.push("spam protection");if(filterState.links)active.push("suspicious-link protection");p.textContent=filterState.ai?"StudyLab uses automated safety screening for public messages and posts. Submitted text is sent to OpenAI for moderation. Please do not include private contact details or sensitive personal information.":"StudyLab applies "+(active.join(", ")||"community safety")+" before publication. Your text is not sent to OpenAI while AI moderation is off.";
        const buttons=d.createElement("div");buttons.className="sl-guardian-notice-actions";
        const cancel=d.createElement("button"),ok=d.createElement("button");cancel.type=ok.type="button";cancel.textContent="Cancel";ok.textContent="Continue";ok.className="is-primary";
        let done=false;const prior=d.activeElement;
        const finish=value=>{if(done)return;done=true;dialog.remove();prior?.focus?.({preventScroll:true});resolve(value);};
        cancel.onclick=e=>{e.stopPropagation();finish(false);};ok.onclick=e=>{e.stopPropagation();finish(true);};
        dialog.addEventListener("cancel",e=>{e.preventDefault();e.stopPropagation();finish(false);});
        dialog.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();e.preventDefault();finish(false);}});
        buttons.append(cancel,ok);dialog.append(h,p,buttons);d.body.append(dialog);
        try{dialog.showModal();cancel.focus();}catch(_){dialog.setAttribute("open","");dialog.classList.add("sl-guardian-fallback");cancel.focus();}
      }).then(value=>{if(value){accepted.add(key);try{sessionStorage.setItem(key,"yes");}catch(_){}}return value;}).finally(()=>{noticePending.delete(key);});
      noticePending.set(key,pending);
    }
    if(!await noticePending.get(key))throw Error("Guardian: message not submitted.");
  };
  window.StudyLabGuardianCheck=async function(client,surface,text,forceRefresh=false,onChecking){
    if(!client||!['chat','posts','comments'].includes(surface))throw Error("Guardian: invalid moderation request.");
    let surfaces=modeCache.get(client);if(!surfaces){surfaces=new Map();modeCache.set(client,surfaces);}
    let cached=surfaces.get(surface);
    if(forceRefresh||!cached||cached.expiresAt<Date.now()){
      const result=await client.rpc("studylab_guardian_filter_state",{p_surface:surface});
      if(result.error){
        const code=String(result.error.code||"");
        const message=String(result.error.message||"");
        const missingRpc=code==="PGRST202"||code==="42883"||
          (/studylab_guardian_filter_state/i.test(message)&&/(not found|does not exist|schema cache)/i.test(message));
        if(!missingRpc)throw Error("Guardian: safety settings unavailable. Please retry.");
        // Older production schemas may not have the state RPC yet. Permit the
        // client to attempt the write, but keep PostgreSQL's Guardian trigger
        // as the authority: active moderation still rejects unapproved writes.
        cached={value:{ai:false,spam:false,links:false,custom_words:false},expiresAt:Date.now()+5000};
      }else{
        if(!result.data||typeof result.data!=="object")throw Error("Guardian: safety settings unavailable. Please retry.");
        cached={value:result.data,expiresAt:Date.now()+5000};
      }
      surfaces.set(surface,cached);
    }
    const state=cached.value;
    const filtersActive=state.ai===true||state.spam===true||state.links===true||state.custom_words===true;
    if(!filtersActive)return false;
    if(typeof onChecking==="function")onChecking();
    await window.StudyLabGuardianNotice(state);
    if(state.ai!==true)return false;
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
  window.StudyLabGuardianInsert=async function(client,surface,text,write,onChecking){
    if(typeof write!=="function")throw Error("Guardian: invalid write operation.");
    await window.StudyLabGuardianCheck(client,surface,text,false,onChecking);
    let result=await write();
    if(approvalRequired(result?.error)){
      invalidateMode(client,surface);
      const checked=await window.StudyLabGuardianCheck(client,surface,text,true,onChecking);
      if(!checked)return result;
      result=await write();
    }
    return result;
  };
})();