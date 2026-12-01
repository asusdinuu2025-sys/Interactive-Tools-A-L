(function () {
"use strict";
const account=window.StudyLabAccount;if(!account)return;
const root=document.createElement("div");root.id="studylab-auth-gateway";root.hidden=true;
const systemTheme=window.matchMedia?window.matchMedia("(prefers-color-scheme: light)"):null;
function syncAuthTheme(){root.dataset.authTheme=systemTheme&&systemTheme.matches?"light":"dark";}
syncAuthTheme();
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
<div class="auth-story-copy"><p class="auth-eyebrow"><i></i> YOUR LEARNING SPACE</p><h1>All Resources for<br><em>G.C.E A/L Students</em><br>in One Place.</h1><p class="auth-story-subtitle">Make room for better learning.</p><p class="auth-story-description">A focused space for your A/L journey. Find learning resources, practical simulations, interactive tools and past papers, join live study sessions in the Live Study Room, and connect with the student community, all in one place.</p><div class="auth-stats" aria-label="StudyLab highlights"><div class="auth-stat"><strong data-count-to="1000" data-count-suffix="+">0+</strong><span>Students Visited</span></div><div class="auth-stat"><strong data-count-to="100" data-count-suffix="+">0+</strong><span>Practical Simulations</span></div></div></div>
<div class="auth-features"><span>Live Study Room</span><span>Social Community</span><span>Interactive Learning</span></div><i class="auth-ring auth-ring-a"></i><i class="auth-ring auth-ring-b"></i></section>
<section class="auth-panel" role="dialog" aria-modal="true" aria-labelledby="auth-heading">
<div class="auth-panel-shine"></div><div class="auth-panel-brand"><img class="sl-brand-icon" src="/assets/icon/studylab-pwa.svg?v=sl-infinity-20261127" width="31" height="31" alt=""><span>STUDYLAB ACCOUNT</span><button type="button" class="auth-upgrade-dismiss" data-action="dismiss" aria-label="Return to StudyLab" hidden>${closeIcon}</button></div>
<div class="auth-pet" aria-hidden="true">
  <svg viewBox="0 0 48 38" width="48" height="38" focusable="false">
    <rect class="auth-pet-shell" x="1" y="1" width="46" height="36" rx="11"/>
    <path class="auth-pet-eyes" d="M15 14v6m18-6v6m-12 6q3 3 6 0"/>
  </svg>
  <span class="auth-pet-bubble">Ready to study?</span>
</div>
<div class="auth-screen" data-screen="welcome"><p class="auth-step">WELCOME</p><h2 id="auth-heading">Welcome to StudyLab</h2><p class="auth-desc">Choose how you would like to continue.</p><p class="auth-sinhala" lang="si">උසස් පෙළ සිසුන්ට අවශ්‍ය ඉගෙනුම් සම්පත්, පාඩම්, ප්‍රශ්න පත්‍ර සහ අධ්‍යයන මෙවලම් එකම තැනකින් පහසුවෙන් ලබාගන්න.</p>
<div class="auth-options">
<button type="button" class="auth-option" data-action="signup"><span class="auth-option-icon">${authIcon("auth-button-icon", "M13 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m5-7a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7m10-5v7m-3.5-3.5h7")}</span><span class="auth-option-copy"><b>New User (Sign up)</b><small>Create your StudyLab account</small></span>${optionChevron}</button>
<button type="button" class="auth-option" data-action="login"><span class="auth-option-icon auth-option-purple">${authIcon("auth-button-icon", "M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h12m-4-4 4 4-4 4")}</span><span class="auth-option-copy"><b>Existing User (Sign in)</b><small>Access your StudyLab account</small></span>${optionChevron}</button></div>
<div class="auth-or"><span>OR</span></div><button class="auth-guest" data-action="guest"><span>Continue as Guest</span><i aria-hidden="true">◉</i></button><p class="auth-note">Guest access stays available. Your session is remembered on this browser.</p></div>
<div class="auth-screen" data-screen="signup" hidden><button type="button" class="auth-back" data-action="back">${backIcon}<span>Back</span></button><p class="auth-step">NEW TO STUDYLAB</p><h2 id="auth-signup-heading">Create your account</h2><p class="auth-desc">Choose your Google account to get started. Your student profile comes next.</p><button type="button" class="auth-google" data-action="google-signup">${googleMark}<span>Sign up with Google</span>${forwardIcon}</button><p class="auth-secure">Secure sign-in powered by Google</p></div>
<div class="auth-screen" data-screen="login" hidden><button type="button" class="auth-back" data-action="back">${backIcon}<span>Back</span></button><p class="auth-step">WELCOME BACK</p><h2 id="auth-login-heading">Log in to StudyLab</h2><p class="auth-desc">Continue with the Google account you used when joining StudyLab.</p><button type="button" class="auth-google" data-action="google-login">${googleMark}<span>Sign in with Google</span>${forwardIcon}</button><p class="auth-secure">Your account and profile stay together</p></div>
<div class="auth-status" role="status" aria-live="polite" hidden></div><footer class="auth-footer"><i></i> STUDY SMART. STAY CURIOUS. <i></i></footer>
</section></main>`;
document.body.appendChild(root);
const status=root.querySelector(".auth-status"),screens=[...root.querySelectorAll("[data-screen]")],buttons=[...root.querySelectorAll("[data-action]")],panel=root.querySelector(".auth-panel");
const pet=root.querySelector(".auth-pet"),petBubble=pet.querySelector(".auth-pet-bubble");
function syncPetPreferences(){
  try {
    pet.hidden=localStorage.getItem("studylab-pet-enabled")==="false";
    petBubble.hidden=localStorage.getItem("studylab-pet-bubble")==="false";
    pet.dataset.eye=localStorage.getItem("studylab-pet-eye")==="pink"?"pink":"cyan";
  }catch(_){}
}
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
function view(name){screens.forEach(x=>x.hidden=x.dataset.screen!==name);panel.setAttribute("aria-labelledby",name==="signup"?"auth-signup-heading":name==="login"?"auth-login-heading":"auth-heading");status.hidden=true;status.textContent="";}
function message(s,type="error"){status.textContent=s;status.dataset.type=type;status.hidden=!s;}
function busy(v){buttons.forEach(b=>b.disabled=v);}
function close(){
  root.classList.add("auth-leaving");
  window.setTimeout(()=>{
    root.hidden=true;
    // Only the actual completion of the welcome/login/guest flow can release
    // pending one-time homepage pop-ups. URL-only checks are insufficient:
    // the welcome screen itself lives at /index.html.
    window.dispatchEvent(new Event("studylab-home-entered"));
  },280);
}
function authErrorMessage(error,intent){
  const raw=String(error?.message||error?.error_description||error?.msg||"").trim();
  const detail=raw.toLowerCase();
  if(/manual linking is disabled|manual linking.*disabled|linking.*disabled/.test(detail)){
    return "Guest account linking is disabled in Supabase. Enable Authentication → Settings → Allow manual linking, then try Create StudyLab account again.";
  }
  if(/provider.*not enabled|unsupported provider|google.*not enabled/.test(detail)){
    return "Google sign-in is not enabled for this Supabase project. Enable Authentication → Sign In / Providers → Google.";
  }
  if(/redirect.*(allow|url)|url.*not.*allowed|invalid redirect/.test(detail)){
    return "Supabase rejected this website's return address. Add this site's URL to Authentication → URL Configuration → Redirect URLs.";
  }
  if(/network|fetch failed|failed to fetch|load failed|timeout/.test(detail)){
    return "A network error stopped Google sign-in. Check your connection and try again.";
  }
  if(/already.*linked|identity.*exists/.test(detail)){
    return "That Google account is already linked to another StudyLab account. Choose Sign In to use it.";
  }
  if(raw) return "Google sign-in could not start: "+raw.slice(0,220);
  return intent==="signup"
    ?"StudyLab could not start Google account creation. Check the Supabase Google provider and Guest account-linking settings."
    :"StudyLab could not start Google login. Check the Supabase Google provider and redirect URL settings.";
}
async function google(intent){
  busy(true);
  message("Connecting securely to Google…","info");
  try{
    await account.signInWithGoogle(intent);
  }catch(e){
    console.warn("StudyLab Google sign-in:",e);
    busy(false);
    message(authErrorMessage(e,intent));
  }
}
async function guest(){if(account.getUser?.()?.is_anonymous){close();return;}busy(true);message("Preparing your Guest session…","info");try{await account.continueAsGuest();close();}catch(e){console.warn("StudyLab Guest sign-in:",e);busy(false);message("Guest access could not start. Check your connection and try again.");}}
root.addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(!b||b.disabled)return;switch(b.dataset.action){case"signup":view("signup");break;case"login":view("login");break;case"back":view("welcome");break;case"dismiss":if(account.getUser?.()?.id)close();break;case"guest":guest();break;case"google-signup":google("signup");break;case"google-login":google("login");break;}});
let countersAnimated=false;
function animateCounters(){if(countersAnimated)return;countersAnimated=true;const nodes=[...root.querySelectorAll("[data-count-to]")];const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;const duration=850;const start=performance.now();function frame(now){const progress=reduced?1:Math.min(1,(now-start)/duration);const eased=1-Math.pow(1-progress,3);nodes.forEach(node=>{const target=Number(node.dataset.countTo)||0;node.textContent=new Intl.NumberFormat().format(Math.round(target*eased))+(node.dataset.countSuffix||"");});if(progress<1)requestAnimationFrame(frame);}requestAnimationFrame(frame);}
function show(){syncPetPreferences();root.hidden=false;root.classList.remove("auth-leaving");animateCounters();requestAnimationFrame(()=>root.classList.add("auth-visible"));if(account.getStartupError?.()==="no-profile"){view("login");message("This Google account does not have a StudyLab profile yet. Choose New User to create one.","info");}else if(account.getStartupError?.()){message("StudyLab could not restore your saved session. Check your connection and choose an option to continue.");}if(new URLSearchParams(location.search).has("error_description"))message("Google sign-in was cancelled or could not be completed. Please try again.");}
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
window.StudyLabAuthGateway={open};
if(account.startup&&typeof account.startup.then==="function")account.startup.then(ok=>{if(!ok)show();});else show();
})();
