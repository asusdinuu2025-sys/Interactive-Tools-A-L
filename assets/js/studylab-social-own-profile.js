/* Own profile summary, reusing existing profile editor, avatar and follower APIs. */
(function(){
"use strict";
const d=document,E=(tag,txt,cls)=>{const n=d.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;};
const B=(label,fn)=>{const b=E("button",label,"sl-social-modal-button");b.type="button";b.onclick=fn;return b;};
let serial=0;const versions=new WeakMap();let mobileHost=null,mobileDialog=null;
async function showProfile(options={}){mobileDialog?.close();const ok=await window.StudyLabProfileView?.open(options);if(!ok)window.StudyLabAuthGateway?.open("login");}

  function mountVerification(rail, first = false) {
    const card = E("section", null, "sl-feed-verification");
    card.setAttribute("aria-label", "Verification badge");
    const note = E("p", "You need a registered StudyLab account and a completed student profile to request a badge. No identity documents are needed.");
    note.id = "sl-social-verification-note";
    const status = E("p", "", "sl-feed-verification-status");
    status.id = "sl-social-verification-status";
    status.tabIndex = -1;
    status.setAttribute("role", "status");
    const apply = B("Request verification badge", () => void activate());
    apply.classList.add("sl-feed-verification-button");
    apply.setAttribute("aria-describedby", note.id + " " + status.id);
    card.append(apply, note, status);
    if (first) rail.prepend(card);
    else rail.append(card);

    let busy = false;
    let generation = 0;
    let poll = null;
    let owner = null;
    let state = "";
    let socialOpen = d.body.classList.contains("sl-community-open");

    function display(next, message = "") {
      state = next;
      apply.textContent = next === "verified" ? "Verified" :
        next === "pending" ? "Request sent" : "Request verification badge";
      apply.dataset.state = next;
      apply.disabled = busy || next === "verified" || next === "pending" || next === "cooldown";
      status.textContent = message;
      status.hidden = !message;
      clearTimeout(poll);
      if (socialOpen && !d.hidden && (next === "pending" || next === "cooldown")) {
        poll = setTimeout(() => void refresh(), 30000);
      }
    }

    async function refresh() {
      if (!socialOpen || d.hidden || busy) return;
      const version = ++generation;
      const account = window.StudyLabAccount;
      try {
        await account?.ready;
        if (version !== generation || busy || !socialOpen) return;
        const user = account?.getUser?.();
        const id = user?.id || null;
        if (id !== owner) {
          owner = id;
          display("");
        }
        if (!id || user.is_anonymous) {
          display("");
          return;
        }
        const [badge, request] = await Promise.all([
          account.client.from("studylab_verifications").select("user_id").eq("user_id", id).maybeSingle(),
          account.client.from("studylab_verification_requests").select("status,reviewed_at").eq("user_id", id).maybeSingle(),
        ]);
        if (version !== generation || busy || !socialOpen || account.getUser()?.id !== id) return;
        if (!badge.error && badge.data) {
          if (state !== "verified") window.StudyLabNameMark?.refresh?.(id);
          display("verified", "Your StudyLab account has a verification badge.");
        } else if (!request.error && request.data?.status === "pending") {
          display("pending", "Request sent. Awaiting admin review.");
        } else if (badge.error || request.error) {
          display(state, "Could not confirm badge status. Check your connection and try again.");
        } else if (Date.now() - Date.parse(request.data?.reviewed_at) < 7 * 86400000) {
          if (state === "verified") window.StudyLabNameMark?.refresh?.(id);
          display("cooldown", "Your request was recently reviewed. You can request again seven days after the review.");
        } else {
          if (state === "verified") window.StudyLabNameMark?.refresh?.(id);
          display("");
        }
      } catch (_) {
        if (version === generation && !busy && socialOpen) {
          display(state, "Could not confirm badge status. Check your connection and try again.");
        }
      }
    }

    async function activate(completedUserId) {
      if (busy || !socialOpen || state === "verified" || state === "pending" || state === "cooldown") return;
      const account = window.StudyLabAccount;
      busy = true;
      ++generation;
      display("");
      try {
        await account?.ready;
        const user = account?.getUser?.();
        if (!socialOpen || (completedUserId && completedUserId !== user?.id)) return;
        if (!user?.id || user.is_anonymous) {
          if (!window.StudyLabAuthGateway) throw Error("Sign-in is temporarily unavailable.");
          window.StudyLabAuthGateway.open("login");
          return;
        }
        owner = user.id;
        const editor = window.StudyLabStudentProfile;
        if (!editor) throw Error("The student profile editor is temporarily unavailable.");
        const profile = await account.getProfile(true);
        if (account.getUser()?.id !== user.id || !socialOpen) return;
        if (!editor.isVerificationComplete(profile)) {
          if (completedUserId) throw Error("Save all required profile details before requesting a badge.");
          await editor.openForVerification(apply, () => void activate(user.id));
          return;
        }
        const { data, error } = await account.client.rpc("studylab_request_verification");
        if (account.getUser()?.id !== user.id) return;
        if (error) throw error;
        if (data === "pending") display("pending", "Request sent. Awaiting admin review.");
        else if (data === "verified") {
          window.StudyLabNameMark?.refresh?.(user.id);
          display("verified", "Your StudyLab account has a verification badge.");
        } else if (data === "profile_incomplete") {
          if (completedUserId) throw Error("Save all required profile details before requesting a badge.");
          await editor.openForVerification(apply, () => void activate(user.id));
        } else if (data === "approved" || data === "rejected") {
          display("cooldown", "Your request was recently reviewed. You can request again seven days after the review.");
        } else throw Error("StudyLab could not confirm your request.");
      } catch (_) {
        display("", "Could not send your request. Try again.");
      } finally {
        busy = false;
        apply.disabled = state === "pending" || state === "verified" || state === "cooldown";
        if (account?.getUser?.()?.id !== owner && state) void refresh();
      }
    }

    window.addEventListener("studylab:social-visibility", event => {
      socialOpen = !!event.detail?.open;
      if (socialOpen) void refresh();
      else {
        ++generation;
        clearTimeout(poll);
      }
    });
    window.addEventListener("studylab-social-refresh", refresh);
    window.addEventListener("focus", refresh);
    d.addEventListener("visibilitychange", () => {
      if (!d.hidden) void refresh();
      else clearTimeout(poll);
    });
    window.StudyLabAccount?.client?.auth?.onAuthStateChange?.((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") setTimeout(refresh, 0);
    });
    void refresh();
    return card;
  }
async function render(host){
 const token=++serial,account=window.StudyLabAccount;versions.set(host,token);host.replaceChildren(E("p","Loading your profile…"));
 try{
  await account?.ready;
  const user=account?.getUser?.();if(token!==versions.get(host)||!host.isConnected)return;
  host.replaceChildren();
  if (host !== mobileHost || !mobileDialog?.classList.contains("sl-social-profile-phone")) host.append(E("h3","Your profile"));
  if(!user||user.is_anonymous){host.append(E("p","Sign in to view and edit your profile."),B("Sign in",()=>{mobileDialog?.close();window.StudyLabAuthGateway?.open("login");}));return;}
  const [profile,counts,posts]=await Promise.all([account.getProfile(true),window.StudyLabFollow?.stats(user.id).catch(()=>null),Promise.resolve(account.client.from("studylab_social_posts").select("id",{head:true,count:"exact"}).eq("author_id",user.id)).catch(()=>null)]);
  if(token!==versions.get(host)||!host.isConnected||account.getUser()?.id!==user.id)return;
  const avatar=E("div",null,"sl-pv-avatar sl-social-own-avatar");avatar.classList.toggle("sl-pv-avatar-female",profile?.gender==="female");avatar.innerHTML='<svg viewBox="0 0 24 24" width="35" height="35" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>';
  const name=E("strong",null,"sl-social-own-name sl-social-identity"),username=E("small",profile?.username?"@"+profile.username:"Username not set"),bio=E("p",profile?.bio||"No bio yet.","sl-social-own-bio");
  name.append(E("span",profile?.display_name||"Student","sl-social-identity-text"));
  host.append(avatar,name,username,bio);window.StudyLabAvatar?.decorate(avatar,user.id);window.StudyLabNameMark?.decorate(name,user.id);
  const stats=E("div",null,"sl-social-own-counts");
  stats.append(E("span",(posts?.error?"—":posts?.count??"—")+" posts","sl-social-post-count"));
  for(const k of ["followers","following"]){const b=B((counts?.[k]??"—")+" "+k,()=>showProfile({listType:k}));stats.append(b);}
  host.append(stats);
 }catch(_){if(token===versions.get(host)&&host.isConnected)host.replaceChildren(E("p","Profile temporarily unavailable."),B("Open profile",()=>showProfile()));}
}
function openMobile(phone){
 if(mobileDialog?.open)return;
 const dialog=E("dialog",null,"sl-social-modal sl-social-mobile-profile"),host=E("section",null,"sl-social-own-profile");
 mobileHost=host;mobileDialog=dialog;
 if(phone){
  dialog.classList.add("sl-social-profile-phone");
  const heading=E("header",null,"sl-social-profile-heading"),title=E("h2","Your profile");title.id="sl-social-own-profile-title";
  const close=B("",()=>dialog.close());close.className="sl-social-profile-close";close.setAttribute("aria-label","Close your profile");
  close.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  heading.append(title,close);dialog.append(heading);dialog.setAttribute("aria-labelledby",title.id);
 }else{
  const heading=E("div",null,"sl-social-modal-actions");heading.append(B("Close",()=>dialog.close()));
  dialog.append(heading);dialog.setAttribute("aria-label","Your profile");
 }
 dialog.append(host);
 dialog.addEventListener("close",()=>{dialog.remove();if(mobileDialog===dialog){mobileDialog=null;mobileHost=null;}});
 dialog.addEventListener("cancel",e=>{e.preventDefault();dialog.close();});
 d.body.append(dialog);try{dialog.showModal();void render(host);}catch(_){dialog.remove();mobileDialog=null;mobileHost=null;showProfile();}
}
function mount(){
 const rail=d.querySelector(".sl-feed-right-rail");
 if(!rail||rail.hasAttribute("data-sl-own-profile-mounted"))return;
 rail.setAttribute("data-sl-own-profile-mounted", "");
 const isCompact=()=>Boolean(rail.closest(".sl-phone-community"));
 const left=d.querySelector(".sl-feed-left-rail");
 const compactHead=d.querySelector(".sl-phone-social-tools");
 const wideHead=d.querySelector(".sl-feed-panel [data-feed-close]")?.parentElement;
 const verificationHost=isCompact()?rail:left;
 const verification=verificationHost?mountVerification(verificationHost,isCompact()):null;
 const host=E("section",null,"sl-feed-members-card sl-social-own-profile");
 const button=B("My profile",()=>openMobile(isCompact()));
 button.classList.add("sl-social-profile-shortcut");
 function syncProfilePlacement(){
  const compact=isCompact();
  const focused=d.activeElement;
  const head=compact?compactHead:wideHead;
  if(head&&button.parentNode!==head)head.prepend(button);
  if(compact){
   if(verification&&verification.parentNode!==rail)rail.prepend(verification);
   host.remove();
   if(host.contains(focused))button.focus({preventScroll:true});
  }else{
   if(verification&&left&&verification.parentNode!==left)left.append(verification);
   if(host.parentNode!==rail){
    rail.prepend(host);
    if(d.body.classList.contains("sl-community-open"))void render(host);
   }
  }
  if((focused===button||verification?.contains(focused))&&d.activeElement!==focused&&
     !focused.closest("[hidden],details:not([open])"))focused.focus({preventScroll:true});
 }
 syncProfilePlacement();
 window.addEventListener("studylab:layout-change",syncProfilePlacement);
 window.addEventListener("studylab:social-visibility",event=>{if(event.detail?.open&&host.isConnected)void render(host);});
 for(const event of ["studylab-profile-updated","studylab:follow-changed","studylab-avatar-updated"])window.addEventListener(event,()=>{
  if(!d.body.classList.contains("sl-community-open"))return;
  if(host.isConnected)void render(host);
  if(mobileHost)void render(mobileHost);
 });
}
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
