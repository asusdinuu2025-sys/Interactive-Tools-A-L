(function () {
"use strict";
const account=window.StudyLabAccount;if(!account)return;
// Google only works in the top-level window. The embedded phone Study Room
// uses its parent's existing account gateway and leaves the timer in place.
if (window.parent !== window && new URLSearchParams(location.search).get("phoneEmbed") === "1") {
  try {
    if (window.parent.location.origin === location.origin) {
      window.StudyLabAuthGateway = {open: intent => window.parent.StudyLabAuthGateway?.open(intent)};
      return;
    }
  } catch (_) {}
}
const root=document.createElement("div");root.id="studylab-auth-gateway";root.hidden=true;
const systemTheme=window.matchMedia?window.matchMedia("(prefers-color-scheme: light)"):null;
function syncAuthTheme(){
  root.dataset.authTheme=document.documentElement.dataset.theme ||
    (systemTheme?.matches ? "light" : "dark");
}
syncAuthTheme();
new MutationObserver(syncAuthTheme).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});
if(systemTheme){if(systemTheme.addEventListener)systemTheme.addEventListener("change",syncAuthTheme);else if(systemTheme.addListener)systemTheme.addListener(syncAuthTheme);}
const authIcon = (className, path) => `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${path}"/></svg>`;
const backIcon = authIcon("auth-button-icon", "m10 6-6 6 6 6m-6-6h15");
const forwardIcon = authIcon("auth-arrow", "m14 6 6 6-6 6m6-6H5");
const optionChevron = authIcon("auth-arrow", "m9 5 7 7-7 7");
const closeIcon = authIcon("auth-button-icon", "m6 6 12 12M18 6 6 18");
const googleMark = '<img class="auth-google-mark" src="assets/icon/google-g.png" width="20" height="20" alt="">';
root.innerHTML=`
<div class="auth-glow auth-glow-a" aria-hidden="true"></div><div class="auth-glow auth-glow-b" aria-hidden="true"></div><div class="auth-pointer-glow" aria-hidden="true"></div><div class="auth-formula-field" aria-hidden="true"><span class="formula formula-one">F = ma</span><span class="formula formula-two">E = mc²</span><span class="formula formula-three">∫ f(x) dx</span><span class="formula formula-four">v = u + at</span><span class="formula formula-five">PV = nRT</span><span class="formula formula-six">sin²θ + cos²θ = 1</span><span class="formula formula-seven">λ = h / p</span></div>
<main class="auth-layout">
<section class="auth-story"><a class="auth-brand" href="/"><img class="sl-brand-icon" src="/assets/icon/studylab-pwa.svg?v=sl-infinity-20261127" width="42" height="42" alt=""> <span>StudyLab</span></a>
<div class="auth-story-copy"><p class="auth-eyebrow"><i></i> YOUR ACADEMIC JOURNEY</p><h1 class="auth-progression-title"><span class="auth-typing-line" data-auth-type>Study Together.</span><span class="auth-typing-line auth-type-blue" data-auth-type>Compete With Friends.</span><span class="auth-typing-line auth-type-purple" data-auth-type>Level Up Your Profile.</span></h1><p class="auth-story-subtitle auth-progression-goal"><span class="auth-typing-line" data-auth-type>Three Subjects. One Goal.</span><span class="auth-typing-line auth-type-purple" data-auth-type>Your Road to 3As.</span></p><p class="auth-story-description" data-auth-type>Earn XP, achieve your study goals, connect with other A/L students and track your progress.</p><div class="auth-stats" aria-label="StudyLab highlights"><div class="auth-stat"><strong data-count-to="1000" data-count-suffix="+">0+</strong><span>Students Visited</span></div><div class="auth-stat"><strong data-count-to="100" data-count-suffix="+">0+</strong><span>Practical Simulations</span></div></div></div>
<div class="auth-features"><span>Live Study Room</span><span>Academic Progress</span><span>Interactive Learning</span></div><i class="auth-ring auth-ring-a"></i><i class="auth-ring auth-ring-b"></i></section>
<section class="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-heading">
<div class="auth-panel-shine"></div><div class="auth-panel-brand"><img class="sl-brand-icon" src="/assets/icon/studylab-pwa.svg?v=sl-infinity-20261127" width="31" height="31" alt=""><span>STUDYLAB ACCOUNT</span><button type="button" class="auth-upgrade-dismiss" data-action="dismiss" aria-label="Return to StudyLab" hidden>${closeIcon}</button></div>
<div class="auth-live-count" role="status" aria-live="polite" data-state="loading"><i class="auth-live-dot" aria-hidden="true"></i><span>Checking live study count…</span></div>
<div class="auth-screen" data-screen="welcome"><p class="auth-step">WELCOME</p><h2 id="auth-heading">Welcome to StudyLab</h2><p class="auth-desc">Choose how you would like to continue.</p><p class="auth-sinhala" lang="si">අනෙක් සිසුන් සමඟ අධ්‍යයනය කරන්න, ඔබේ ප්‍රගතිය නිරීක්ෂණය කරන්න. උසස් පෙළ පාඩම්, ප්‍රශ්න පත්‍ර සහ අධ්‍යයන මෙවලම් එකම තැනකින් ලබාගන්න.</p>
<div class="auth-options">
<button type="button" class="auth-option" data-action="signup"><span class="auth-option-icon">${authIcon("auth-button-icon", "M13 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m5-7a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7m10-5v7m-3.5-3.5h7")}</span><span class="auth-option-copy"><b>New User (Sign up)</b><small>Create your StudyLab account</small></span>${optionChevron}</button>
<button type="button" class="auth-option" data-action="login"><span class="auth-option-icon auth-option-purple">${authIcon("auth-button-icon", "M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h12m-4-4 4 4-4 4")}</span><span class="auth-option-copy"><b>Existing User (Sign in)</b><small>Access your StudyLab account</small></span>${optionChevron}</button></div>
<div class="auth-or"><span>OR</span></div><button class="auth-guest" data-action="guest"><span>Continue as Guest</span><i aria-hidden="true">◉</i></button><p class="auth-note">Guest access stays available. Your session is remembered on this browser.</p></div>
<div class="auth-screen" data-screen="signup" hidden><button type="button" class="auth-back" data-action="back">${backIcon}<span>Back</span></button><p class="auth-step">NEW TO STUDYLAB</p><h2 id="auth-signup-heading">Create your account</h2><p class="auth-desc">Choose your Google account to get started. Your student profile comes next.</p><button type="button" class="auth-google" data-action="google-signup">${googleMark}<span>Sign up with Google</span>${forwardIcon}</button><p class="auth-secure">Secure sign-in powered by Google</p></div>
<div class="auth-screen" data-screen="login" hidden><button type="button" class="auth-back" data-action="back">${backIcon}<span>Back</span></button><p class="auth-step">WELCOME BACK</p><h2 id="auth-login-heading">Log in to StudyLab</h2><p class="auth-desc">Continue with the Google account you used when joining StudyLab.</p><button type="button" class="auth-google" data-action="google-login">${googleMark}<span>Sign in with Google</span>${forwardIcon}</button><p class="auth-secure">Your account and profile stay together</p></div>
<div class="auth-status" role="status" aria-live="polite" hidden></div><button type="button" class="auth-guest auth-retry" data-action="retry" hidden>Retry connecting</button><footer class="auth-footer"><i></i> STUDY SMART. STAY CURIOUS. <i></i></footer>
</section></main>`;
document.body.appendChild(root);
const status=root.querySelector(".auth-status"),screens=[...root.querySelectorAll("[data-screen]")],buttons=[...root.querySelectorAll("[data-action]")],panel=root.querySelector(".auth-panel");
const retryButton=root.querySelector(".auth-retry");
const liveCount=root.querySelector(".auth-live-count"),liveLabel=liveCount.querySelector("span");
let liveCountTimer=null,liveCountPending=false,liveCountGeneration=0;
function paintLiveCount(state,label){
  liveCount.dataset.state=state;
  if(liveLabel.textContent!==label)liveLabel.textContent=label;
}
async function refreshLiveCount(){
  if(root.hidden||root.classList.contains("auth-leaving")||document.hidden||liveCountPending)return;
  liveCountPending=true;
  const generation=liveCountGeneration;
  let timeout;
  try{
    const response=await Promise.race([
      Promise.resolve().then(()=>account.client?.rpc("studylab_public_live_study_count")),
      new Promise(resolve=>{timeout=window.setTimeout(()=>resolve(null),8000);})
    ]);
    if(generation!==liveCountGeneration||root.hidden||root.classList.contains("auth-leaving"))return;
    const raw=response?.data;
    const count=typeof raw==="number"||typeof raw==="string"&&/^\d+$/.test(raw)?Number(raw):NaN;
    if(response?.error||!Number.isSafeInteger(count)||count<0)throw Error("Live count unavailable");
    paintLiveCount("live",new Intl.NumberFormat().format(count)+(count===1?" Student Studying Now":" Students Studying Now"));
  }catch(_){
    if(generation===liveCountGeneration&&!root.hidden&&!root.classList.contains("auth-leaving"))paintLiveCount("unavailable","Live count unavailable");
  }finally{
    window.clearTimeout(timeout);
    liveCountPending=false;
    if(generation!==liveCountGeneration&&!root.hidden&&!root.classList.contains("auth-leaving"))void refreshLiveCount();
  }
}
function startLiveCount(){
  if(liveCountTimer!==null)return;
  paintLiveCount("loading","Checking live study count…");
  void refreshLiveCount();
  liveCountTimer=window.setInterval(refreshLiveCount,60000);
}
function stopLiveCount(){
  liveCountGeneration++;
  if(liveCountTimer!==null)window.clearInterval(liveCountTimer);
  liveCountTimer=null;
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refreshLiveCount();});
window.addEventListener("pageshow",()=>{void refreshLiveCount();});
const finePointer=window.matchMedia&&window.matchMedia("(hover: hover) and (pointer: fine)").matches;
if(finePointer){
  root.addEventListener("pointermove",e=>{
    const bounds=root.getBoundingClientRect();
    root.style.setProperty("--auth-pointer-x",(e.clientX-bounds.left)+"px");
    root.style.setProperty("--auth-pointer-y",(e.clientY-bounds.top)+"px");
    const card=panel.getBoundingClientRect();
    const nx=(e.clientX-card.left)/card.width-.5,ny=(e.clientY-card.top)/card.height-.5;
    if(e.clientX>=card.left-35&&e.clientX<=card.right+35&&e.clientY>=card.top-35&&e.clientY<=card.bottom+35){
      panel.style.setProperty("--auth-tilt-x",(-ny*5.5).toFixed(2)+"deg");
      panel.style.setProperty("--auth-tilt-y",(nx*6.5).toFixed(2)+"deg");
    }else{
      panel.style.setProperty("--auth-tilt-x","0deg");
      panel.style.setProperty("--auth-tilt-y","0deg");
    }
  });
  root.addEventListener("pointerleave",()=>{
    panel.style.setProperty("--auth-tilt-x","0deg");
    panel.style.setProperty("--auth-tilt-y","0deg");
  });
}
function view(name){screens.forEach(x=>x.hidden=x.dataset.screen!==name);panel.setAttribute("aria-labelledby",name==="signup"?"auth-signup-heading":name==="login"?"auth-login-heading":"auth-heading");status.hidden=true;status.textContent="";retryButton.hidden=true;}
function message(s,type="error"){status.textContent=s;status.dataset.type=type;status.hidden=!s;}
function busy(v){buttons.forEach(b=>b.disabled=v);}
function close(){
  root.classList.add("auth-leaving");
  stopLiveCount();
  interruptTyping();
  window.setTimeout(()=>{
    root.hidden=true;
    // Only the actual completion of the welcome/login/guest flow can release
    // pending one-time homepage pop-ups. URL-only checks are insufficient:
    // the welcome screen itself lives at /index.html.
    window.dispatchEvent(new Event("studylab-home-entered"));
  },280);
}
function authErrorMessage(error){
  const detail = [error?.code, error?.message].join(" ");
  if (/identity_already_exists|already.*linked|already.*connected/i.test(detail)) {
    return "This Google account is already connected to StudyLab. Go back and choose Existing User (Sign in).";
  }
  if (/manual linking|linking.*disabled/i.test(detail)) {
    return "StudyLab couldn’t connect Google to this Guest profile. Try again later.";
  }
  if (/network|fetch|load failed|timeout/i.test(detail)) {
    return "A connection error stopped Google sign-in. Check your connection and try again.";
  }
  return "StudyLab couldn’t open Google sign-in. Please try again.";
}
let pendingGoogle = "";
async function google(intent){
  pendingGoogle = intent;
  busy(true);
  message("Connecting securely to Google…","info");
  try{
    await account.signInWithGoogle(intent);
  }catch(error){
    pendingGoogle = "";
    busy(false);
    message(authErrorMessage(error));
    window.StudyLabDeviceFeedback?.errorFeedback(status);
  }
}
async function retry(){
  busy(true);
  message("Reconnecting to StudyLab…","info");
  const ok = await account.retryStartup();
  busy(false);
  if (ok) close();
  else showStartup();
}
window.addEventListener("pageshow", event => {
  if (!event.persisted || !pendingGoogle) return;
  const intent = pendingGoogle;
  pendingGoogle = "";
  account.clearAuthIntent?.();
  open(intent);
  message("Google sign-in didn’t finish. You can try again.","info");
});
async function guest(){if(account.getUser?.()?.is_anonymous){close();return;}busy(true);message("Preparing your Guest session…","info");try{await account.continueAsGuest();close();}catch(e){console.warn("StudyLab Guest sign-in:",e);busy(false);message("Guest access could not start. Check your connection and try again.");}}
root.addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(!b||b.disabled)return;interruptTyping();switch(b.dataset.action){case"signup":view("signup");break;case"login":view("login");break;case"back":view("welcome");break;case"dismiss":if(account.getUser?.()?.id)close();break;case"guest":guest();break;case"retry":retry();break;case"google-signup":google("signup");break;case"google-login":google("login");break;}});
let countersAnimated=false;
function animateCounters(){if(countersAnimated)return;countersAnimated=true;const nodes=[...root.querySelectorAll("[data-count-to]")];const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;const duration=850;const start=performance.now();function frame(now){const progress=reduced?1:Math.min(1,(now-start)/duration);const eased=1-Math.pow(1-progress,3);nodes.forEach(node=>{const target=Number(node.dataset.countTo)||0;node.textContent=new Intl.NumberFormat().format(Math.round(target*eased))+(node.dataset.countSuffix||"");});if(progress<1)requestAnimationFrame(frame);}requestAnimationFrame(frame);}
// Reserve the full text geometry during typing; only visual opacity changes.
// The accessible text remains complete and is not a live announcement.
const typingLines=[...root.querySelectorAll("[data-auth-type]")];
let typingPlayed=false,typingTimer=null,typingFrame=null,typingGeneration=0,typingInterrupted=false;
const reducedTyping=window.matchMedia?.("(prefers-reduced-motion: reduce)");
const stackedTyping=window.matchMedia?.("(max-width:850px)");
function finishTyping(){
  typingGeneration++;
  if(typingTimer!==null)window.clearTimeout(typingTimer);
  if(typingFrame!==null)window.cancelAnimationFrame(typingFrame);
  typingTimer=null;typingFrame=null;
  root.classList.remove("auth-typing");
  root.querySelectorAll(".auth-type-cursor").forEach(word=>word.classList.remove("auth-type-cursor"));
}
function interruptTyping(){
  typingInterrupted=true;
  if(root.classList.contains("auth-typing"))finishTyping();
}
for(const event of ["pointerdown","touchstart","wheel","keydown"]){
  root.addEventListener(event,interruptTyping,{passive:true,capture:true});
}
root.addEventListener("focusin",interruptTyping);
root.addEventListener("scroll",()=>{
  if(root.classList.contains("auth-typing")&&Math.abs(root.scrollTop)>4)interruptTyping();
},{passive:true});
reducedTyping?.addEventListener?.("change",event=>{if(event.matches)interruptTyping();});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&root.classList.contains("auth-typing"))interruptTyping();});
function revealAccountIfNeeded(){
  if(typingInterrupted||root.hidden||root.classList.contains("auth-leaving")||document.hidden||
     !stackedTyping?.matches||reducedTyping?.matches||typeof root.scrollTo!=="function")return;
  const bounds=root.getBoundingClientRect(),card=panel.getBoundingClientRect();
  if(bounds.height<=0||card.height<=0||root.scrollHeight<=root.clientHeight+4)return;
  const visibleTop=bounds.top+12,visibleBottom=bounds.bottom-12;
  if(card.top>=visibleTop&&card.bottom<=visibleBottom)return;
  // Align the account card near the top; leave the user's focus unchanged.
  const top=Math.max(0,Math.min(root.scrollHeight-root.clientHeight,root.scrollTop+card.top-bounds.top-12));
  if(Math.abs(top-root.scrollTop)>8)root.scrollTo({top,behavior:"smooth"});
}
function startTyping(){
  if(typingPlayed)return;
  typingPlayed=true;
  if(reducedTyping?.matches||document.hidden)return;
  typingInterrupted=false;
  const groups=typingLines.map(line=>{
    const words=line.textContent.trim().split(/\s+/);
    line.replaceChildren();
    return words.map((word,i)=>{
      if(i)line.append(document.createTextNode(" "));
      const span=document.createElement("span");
      span.className="auth-type-word";span.textContent=word;
      line.append(span);return span;
    });
  });
  root.classList.add("auth-typing");
  const generation=++typingGeneration;
  let line=0,index=0,previous=null;
  function step(){
    if(generation!==typingGeneration||root.hidden||root.classList.contains("auth-leaving"))return;
    previous?.classList.remove("auth-type-cursor");
    if(line>=groups.length){
      finishTyping();
      revealAccountIfNeeded();
      return;
    }
    const group=groups[line];
    if(index>=group.length){line++;index=0;typingTimer=window.setTimeout(step,180);return;}
    previous=group[index++];
    previous.classList.add("auth-type-revealed","auth-type-cursor");
    typingTimer=window.setTimeout(step,line===groups.length-1?80:190);
  }
  typingFrame=window.requestAnimationFrame(step);
}
function show(){
  root.hidden=false;
  root.classList.remove("auth-leaving");
  startLiveCount();
  animateCounters();
  startTyping();
  requestAnimationFrame(()=>root.classList.add("auth-visible"));
}
function showStartup(){
  const returned = account.getAuthReturn?.();
  const error = account.getStartupError?.();
  if (error === "no-profile") {
    open("login");
    message("This Google account does not have a StudyLab profile yet. Go back and choose New User (Sign up).","info");
  } else if (returned) {
    open(returned.intent);
    if (returned.issue === "already-linked") {
      message("This Google account is already connected to StudyLab. Go back and choose Existing User (Sign in).");
    } else if (returned.issue === "cancelled") {
      message("Google sign-in was cancelled. You can try again.","info");
    } else {
      message("StudyLab couldn’t finish Google sign-in. Please try again in the same browser.");
    }
  } else {
    open();
    if (error) {
      message("StudyLab couldn’t load your account. Check your connection and retry.");
      retryButton.hidden = typeof account.retryStartup !== "function";
    }
  }
}
function open(intent){
  const guest=Boolean(account.getUser?.()?.is_anonymous);
  root.querySelector(".auth-upgrade-dismiss").hidden=!account.getUser?.()?.id;
  busy(false);
  if(intent==="signup"||guest){
    const desc=root.querySelector('[data-screen="signup"] .auth-desc');
    if(desc)desc.textContent=guest
      ?"Connect Google to this Guest session. Your existing StudyLab profile and cloud activity will stay with you."
      :"Choose your Google account to get started. Your student profile comes next.";
  }
  if(intent==="login"||guest){
    const desc=root.querySelector('[data-screen="login"] .auth-desc');
    if(desc)desc.textContent=guest
      ?"You are using Guest access. Signing in switches to your existing account; Guest data is not automatically transferred."
      :"Continue with the Google account you used when joining StudyLab.";
  }
  show();
  view(intent==="signup"||intent==="login"?intent:"welcome");
}
let entrySettings;
function promptEnabled(feature){
  if(!entrySettings) {
    let deadline;
    entrySettings = Promise.race([
      Promise.resolve().then(()=>account.client?.rpc("studylab_platform_status"))
        .then(result=>Array.isArray(result?.data)&&!result.error?result.data:[])
        .catch(()=>[]),
      new Promise(resolve=>{deadline=setTimeout(()=>resolve([]),1800);})
    ]).finally(()=>clearTimeout(deadline));
  }
  return entrySettings.then(settings=>settings.find(setting=>setting.feature===feature)?.enabled!==false);
}
window.StudyLabAuthGateway={open,promptEnabled};
if(account.startup&&typeof account.startup.then==="function")account.startup.then(async ok=>{
  // Only explicit public-entry requests on the top-level homepage.
  // Never override an OAuth return or an account startup error.
  if(window.parent===window && /^\/(?:index\.html)?$/i.test(location.pathname) &&
     !account.getAuthReturn?.() && !account.getStartupError?.()){
    const url=new URL(location.href);
    const entry=url.searchParams.get("entry");
    if(["login","signup","plus"].includes(entry)){
      url.searchParams.delete("entry");
      try{history.replaceState(history.state,"",url.pathname+url.search+url.hash);}catch(_){}
      const user=account.getUser?.();
      if(entry==="plus"){
        if(user?.id){void window.StudyLabPlus?.open();return;}
        window.addEventListener("studylab-home-entered",()=>{
          if(account.getUser?.()?.id)void window.StudyLabPlus?.open();
        },{once:true});
        open();
        return;
      }
      if(!user?.id||user.is_anonymous){open(entry);return;}
      if(ok)return;
    }
  }
  if(ok&&!account.getAuthReturn?.())return;
  if(!account.getAuthReturn?.()&&!account.getStartupError?.() &&
      /^\/(?:index\.html)?$/i.test(location.pathname) &&
      !(await promptEnabled("entry_account_prompt")) && root.hidden){
    try{
      if(!account.getUser?.()?.id)await account.continueAsGuest();
      if(root.hidden)window.dispatchEvent(new Event("studylab-home-entered"));
      return;
    }catch(_){/* Keep manual account entry available if Guest access fails. */}
  }
  if(root.hidden)showStartup();
});else showStartup();
})();
