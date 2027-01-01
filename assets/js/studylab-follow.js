/* StudyLab follows: one lightweight relationship service shared by Social,
   profile cards and Study Room. Never reads private profile fields. */
(function () {
  "use strict";
  if (window.StudyLabFollow) return;
  const relationships = new Map();
  const pendingReads = new Map();
  const busyIds = new Set();
  const buttons = new Set();
  const CACHE_MS = 10 * 60 * 1000;
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  let toastTimer = null;
  let toastHideTimer = null;
  let viewerId = "";
  let followRealtimeReady = false;
  function showCompleteProfileToast() {
    let toast=document.getElementById("slFollowProfileToast");
    if(!toast){
      toast=document.createElement("div");
      toast.id="slFollowProfileToast";
      toast.className="sl-follow-profile-toast";
      toast.setAttribute("role","status");
      toast.setAttribute("aria-live","polite");
      document.body.appendChild(toast);
    }
    toast.textContent="First Complete Your Profile to follow others";
    toast.hidden=false;
    toast.classList.remove("is-hiding");
    if(toastTimer)clearTimeout(toastTimer);
    if(toastHideTimer)clearTimeout(toastHideTimer);
    toastTimer=setTimeout(()=>toast.classList.add("is-hiding"),3800);
    toastHideTimer=setTimeout(()=>{toast.hidden=true;},4250);
  }
  function hasBasicProfile(p){
    return Boolean(p?.display_name && !/^Student\d{4}$/.test(String(p.display_name)) &&
      p?.username && p?.exam_year && p?.study_stream);
  }

  function account() {
    const value = window.StudyLabAccount;
    if (!value?.client || !value?.getUser) throw new Error("StudyLab sign-in is unavailable.");
    return value;
  }
  function currentId() { return account().getUser()?.id || ""; }
  function valid(id) { return typeof id === "string" && UUID.test(id); }
  function syncViewer() {
    const id = currentId();
    if (id !== viewerId) {
      viewerId = id;
      relationships.clear();
      pendingReads.clear();
      busyIds.clear();
    }
    return id;
  }
  async function client() {
    const value=account();
    if(value.ready)await value.ready;
    if(!value.getUser()?.id)throw new Error("Sign in to your StudyLab account first.");
    return value.client;
  }
  function updateButtons(id) {
    for (const button of [...buttons]) {
      // Buttons are registered BEFORE the caller appends them to a card.
      // Do not unregister a fresh, detached button before its async lookup
      // completes. Prune only buttons that were previously mounted.
      if(button.isConnected) button.dataset.followWasMounted="true";
      if(!button.isConnected && button.dataset.followWasMounted==="true"){
        buttons.delete(button);continue;
      }
      if(button.dataset.followTarget !== id)continue;
      const relationship = relationships.get(id);
      const following = relationship?.following === true;
      const followBack = !following && relationship?.followsYou === true;
      const working=busyIds.has(id);
      const followOnly = button.dataset.followOnly === "true";
      const label = following ? "Following" : !followOnly && followBack ? "Follow Back" : "Follow";
      button.textContent = working ? "Updating…" : label;
      if (followOnly && (following || followBack)) button.dataset.followUnavailable = "true";
      else delete button.dataset.followUnavailable;
      button.classList.toggle("is-following",following);
      button.classList.toggle("is-follow-back",followBack);
      button.setAttribute("aria-pressed",String(following));
      button.disabled=working;
      button.setAttribute("aria-label",working?"Updating following":label);
    }
  }
  async function prefetch(ids, { refresh = false } = {}) {
    await account().ready;
    const uid = syncViewer();
    if (!valid(uid)) return;
    const targets = [...new Set((ids || []).filter(id => valid(id) && id !== uid))];
    const pending = new Set(targets.map(id => pendingReads.get(id)).filter(Boolean));
    const missing = targets.filter(id =>
      !pendingReads.has(id) && (refresh || !relationships.get(id)?.checkedAt || Date.now() - relationships.get(id).checkedAt >= CACHE_MS));
    // Batch to avoid a network request per feed card.
    for (let i = 0; i < missing.length; i += 40) {
      const block = missing.slice(i, i + 40);
      const previous = block.map(id => relationships.get(id));
      const request = (async () => {
        const db = await client();
        if (currentId() !== uid) return;
        const [outgoing, incoming] = await Promise.all([
          db.from("studylab_follows").select("following_id").eq("follower_id", uid).in("following_id", block),
          db.from("studylab_follows").select("follower_id").eq("following_id", uid).in("follower_id", block),
        ]);
        if (outgoing.error || incoming.error) throw outgoing.error || incoming.error;
        if (syncViewer() !== uid) return;
        const following = new Set((outgoing.data || []).map(row => row.following_id));
        const followers = new Set((incoming.data || []).map(row => row.follower_id));
        block.forEach((id, index) => {
          if (pendingReads.get(id) !== request) return;
          const latest = relationships.get(id);
          relationships.set(id, {
            // A successful local write can complete while this read is in flight.
            following: latest && latest !== previous[index] ? latest.following : following.has(id),
            followsYou: followers.has(id),
            checkedAt: Date.now(),
          });
          updateButtons(id);
        });
      })().finally(() => {
        for (const id of block) if (pendingReads.get(id) === request) pendingReads.delete(id);
      });
      for (const id of block) pendingReads.set(id, request);
      pending.add(request);
    }
    await Promise.all(pending);
  }
  async function isFollowing(id) {
    const uid = syncViewer();
    if (!valid(id) || id === uid) return false;
    if (!relationships.has(id)) await prefetch([id]);
    return syncViewer() === uid && relationships.get(id)?.following === true;
  }
  async function setFollowing(id,shouldFollow) {
    const uid=syncViewer();
    if(!valid(id)||!uid||id===uid)throw new Error("Choose another student.");
    if(busyIds.has(id))return relationships.get(id)?.following===true;
    busyIds.add(id);updateButtons(id);
    try {
      const db=await client();
      if(shouldFollow){
        // Check BEFORE inserting: an incomplete student can still view profiles,
        // but must complete their own basic profile before following anyone.
        const own=account().getUser();
        const myProfile=await account().getProfile(true);
        if(own?.is_anonymous || !hasBasicProfile(myProfile)){
          showCompleteProfileToast();
          return relationships.get(id)?.following===true;
        }
        const {error}=await db.from("studylab_follows").insert({follower_id:uid,following_id:id});
        if(error&&error.code!=="23505")throw error;
      }else{
        const {error}=await db.from("studylab_follows").delete().eq("follower_id",uid).eq("following_id",id);
        if(error)throw error;
      }
      if (syncViewer() !== uid) return false;
      relationships.set(id, {...relationships.get(id), following:shouldFollow, checkedAt:Date.now()});
      window.dispatchEvent(new CustomEvent("studylab:follow-changed",{
        detail:{targetId:id,following:shouldFollow}
      }));
      return shouldFollow;
    }finally{
      if (syncViewer() === uid) busyIds.delete(id);
      updateButtons(id);
    }
  }
  async function toggle(id){
    const state=await isFollowing(id);
    return setFollowing(id,!state);
  }
  function makeButton(id,options={}) {
    if(!valid(id)||id===syncViewer())return null;
    const button=document.createElement("button");
    button.type="button";
    button.className="sl-follow-btn"+(options.compact?" is-compact":"")+(options.followOnly?" is-follow-only":"");
    button.dataset.followTarget=id;
    if(options.followOnly)button.dataset.followOnly="true";
    button.textContent="Follow";
    button.setAttribute("aria-pressed","false");
    buttons.add(button);
    updateButtons(id);
    if (options.refresh || !relationships.get(id)?.checkedAt || Date.now()-relationships.get(id).checkedAt>=CACHE_MS) {
      prefetch([id], { refresh: options.refresh }).catch(err=>{
        console.warn("StudyLab following state:",err);
        button.title="Following status unavailable";
      });
    }
    button.addEventListener("click",async event=>{
      event.stopPropagation();
      if(button.disabled||button.dataset.followUnavailable)return;
      button.disabled=true;
      try{await toggle(id);}
      catch(err){
        button.title=err?.message||"Could not change following status.";
        window.dispatchEvent(new CustomEvent("studylab:follow-error",{
          detail:{message:button.title}
        }));
      }
      finally{updateButtons(id);}
    });
    return button;
  }
  function refreshMountedButtons() {
    if (document.hidden) return;
    const targets = [];
    for (const button of buttons) {
      if (button.isConnected) {
        if (!button.closest("[hidden], [inert], [aria-hidden='true']")) targets.push(button.dataset.followTarget);
      } else if (button.dataset.followWasMounted) {
        buttons.delete(button);
      }
    }
    if (targets.length) void prefetch(targets,{refresh:!followRealtimeReady}).catch(() => {});
  }
  window.addEventListener("focus", refreshMountedButtons);
  document.addEventListener("visibilitychange", refreshMountedButtons);
  async function startRealtime(){
    const value=window.StudyLabAccount;
    if(!value?.ready)return;
    try{
      await value.ready;
      const uid=syncViewer();
      if(!uid||!value.client)return;
      if(typeof value.client.channel!=="function")return;
      const channel=value.client.channel("studylab-follow-invalidations-"+uid);
      if(typeof channel?.on!=="function"||typeof channel?.subscribe!=="function")return;
      const apply=(payload,field)=>{
        const row=payload.new||payload.old;
        if(!row)return;
        const target=field==="following"?row.following_id:row.follower_id;
        if(!valid(target)||target===uid)return;
        const current=relationships.get(target)||{};
        relationships.set(target,{...current,[field]:payload.eventType==="DELETE"?false:true,checkedAt:Date.now()});
        updateButtons(target);
      };
      channel.on("postgres_changes",{event:"*",schema:"public",table:"studylab_follows",filter:"follower_id=eq."+uid},p=>apply(p,"following"));
      channel.on("postgres_changes",{event:"*",schema:"public",table:"studylab_follows",filter:"following_id=eq."+uid},p=>apply(p,"followsYou"));
      channel.subscribe(status=>{followRealtimeReady=status==="SUBSCRIBED";});
    }catch(error){console.warn("StudyLab follow realtime unavailable:",error);}
  }
  void startRealtime();
  window.setInterval(refreshMountedButtons, 10 * 60 * 1000);
  async function lookup(ids) {
    const selected=[...new Set((ids||[]).filter(valid))].slice(0,40);
    if(!selected.length)return [];
    const db=await client();
    const {data,error}=await db.rpc("studylab_public_student_lookup",{
      p_user_ids:selected,p_query:null,p_limit:40
    });
    if(error)throw error;
    return data||[];
  }
  async function search(query) {
    const text=String(query||"").trim().replace(/^@/,"");
    if(text.length<2)return [];
    const db=await client();
    const {data,error}=await db.rpc("studylab_public_student_lookup",{
      p_query:text.slice(0,55),p_user_ids:null,p_limit:20
    });
    if(error)throw error;
    return data||[];
  }
  async function getProfile(id) {
    if(!valid(id))return null;
    const found=await lookup([id]);
    return found.find(item=>item.user_id===id)||null;
  }
  async function stats(id){
    if(!valid(id))return {followers:0,following:0,isFollowing:false};
    const db=await client();
    const [fans,following]=await Promise.all([
      db.from("studylab_follows").select("follower_id",{count:"exact",head:true}).eq("following_id",id),
      db.from("studylab_follows").select("following_id",{count:"exact",head:true}).eq("follower_id",id)
    ]);
    if(fans.error)throw fans.error;
    if(following.error)throw following.error;
    const followingMe=id===currentId()?false:await isFollowing(id);
    return {followers:fans.count||0,following:following.count||0,isFollowing:followingMe};
  }
  async function list(type,id){
    if(!valid(id)||!["followers","following"].includes(type))return [];
    const db=await client();
    const inbound=type==="followers";
    const {data,error}=await db.from("studylab_follows")
      .select(inbound?"follower_id":"following_id")
      .eq(inbound?"following_id":"follower_id",id)
      .order("created_at",{ascending:false}).limit(40);
    if(error)throw error;
    const ids=(data||[]).map(item=>item[inbound?"follower_id":"following_id"]);
    const profiles=await lookup(ids);
    const byId=new Map(profiles.map(p=>[p.user_id,p]));
    return ids.map(i=>byId.get(i)).filter(Boolean);
  }
  window.StudyLabFollow=Object.freeze({
    currentId,prefetch,isFollowing,setFollowing,toggle,makeButton,lookup,search,
    getProfile,stats,list
  });
})();
