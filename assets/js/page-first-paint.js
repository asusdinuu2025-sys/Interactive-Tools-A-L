
/* Home and full Study Room: reveal only the selected, styled UI. No minimum
   display duration and no extra account/CMS promise delaying the shell. */
(function(){
  'use strict';
  const root=document.documentElement;
  root.setAttribute('data-sl-first-paint-pending','');
  let done=false, deadline, frame;
  let resolvePaint;
  window.StudyLabFirstPaintReady=new Promise(resolve=>{resolvePaint=resolve;});
  function finish(){
    if(done)return;
    done=true;
    clearTimeout(deadline);
    if(frame)cancelAnimationFrame(frame);
    root.classList.remove('sl-booting','sl-first-intro');
    root.classList.add('sl-page-ready');
    root.removeAttribute('data-sl-first-paint-pending');
    root.removeAttribute('data-sl-first-paint-delayed');
    document.getElementById('sl-first-paint-retry')?.remove();
    root.removeAttribute('data-sl-phone-mounting');
    document.getElementById('studylabLoader')?.remove();
    resolvePaint(root.dataset.slUiReadiness||'fallback');
  }
  function showRetry(){
    if(done)return;
    // Study Room must fail open: its existing controls remain usable even if
    // layout readiness or a stylesheet fails. Other pages retain the recovery
    // prompt so their older shell stays covered until assets are ready.
    if(root.hasAttribute('data-studylab-room')){
      console.warn('StudyLab Study Room layout readiness failed; revealing the existing room.');
      finish();
      return;
    }
    if(root.hasAttribute('data-sl-phone')){finish();return;}
    root.setAttribute('data-sl-first-paint-delayed','');
    root.classList.remove('sl-first-intro');
    document.getElementById('studylabLoader')?.remove();
    if(!document.body||document.getElementById('sl-first-paint-retry'))return;
    const notice=document.createElement('section');
    notice.id='sl-first-paint-retry';
    const message=document.createElement('p');
    message.setAttribute('role','status');
    message.textContent='StudyLab LK is taking longer to load.';
    const retry=document.createElement('button');
    retry.type='button';
    retry.textContent='Reload';
    retry.addEventListener('click',()=>window.location.reload());
    notice.append(message,retry);
    document.body.append(notice);
  }
  async function afterLayout(){
    if(root.hasAttribute('data-sl-first-paint-delayed'))showRetry();
    try{
      const result=await window.StudyLabLayoutReady;
      if(done)return;
      if(root.hasAttribute('data-sl-phone')){frame=requestAnimationFrame(finish);return;}
      if(result!=='ready'){showRetry();return;}
      const sheets=[...document.querySelectorAll('link[rel="stylesheet"][href]')]
        .filter(link=>!link.disabled&&new URL(link.href,document.baseURI).origin===location.origin&&
          (!link.media||window.matchMedia(link.media).matches));
      const loaded=await Promise.all(sheets.map(link=>link.sheet?true:new Promise(resolve=>{
        link.addEventListener('load',()=>resolve(true),{once:true});
        link.addEventListener('error',()=>resolve(false),{once:true});
      })));
      if(done)return;
      if(loaded.every(Boolean))frame=requestAnimationFrame(finish);
      else showRetry();
    }catch(_){showRetry();}
  }
  deadline=setTimeout(showRetry,12000);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',afterLayout,{once:true});
  else afterLayout();
  // A restored wide page keeps its gate until the selected shell is ready.
  window.addEventListener('pagehide',()=>{if(root.hasAttribute('data-sl-phone'))finish();},{once:true});
})();
