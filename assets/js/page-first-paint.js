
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
    root.removeAttribute('data-sl-phone-mounting');
    document.getElementById('studylabLoader')?.remove();
    resolvePaint(root.dataset.slUiReadiness||'fallback');
  }
  function afterLayout(){
    Promise.resolve(window.StudyLabLayoutReady).catch(()=>{}).then(()=>{
      if(!done)frame=requestAnimationFrame(finish);
    });
  }
  // The existing 12-second hard escape is retained; no new fixed delay.
  deadline=setTimeout(finish,12000);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',afterLayout,{once:true});
  else afterLayout();
  // Never restore a pending overlay from BFCache or interrupt live state.
  window.addEventListener('pagehide',finish,{once:true});
})();
