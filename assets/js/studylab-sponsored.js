(function () {
  "use strict";
  const seenKey = "studylab-sponsored-popup-v2";
  const mobile = document.documentElement.hasAttribute('data-sl-phone') ? window.StudyLabPhonePublishing : null;
  let pending = false;
  let current;

  const adImage = path => window.StudyLabAdMedia?.url(path) || "";

  function styleCreative(box,design={}) {
    const color=(v,fallback)=>/^#[0-9a-f]{6}$/i.test(v||"")?v:fallback;
    const range=(v,min,max,fallback)=>v==null||!Number.isFinite(Number(v))?fallback:Math.max(min,Math.min(max,Number(v)));
    box.style.setProperty("--ad-bg",color(design.bg_color,"#172c4e"));
    box.style.setProperty("--ad-text",color(design.text_color,"#ffffff"));
    box.style.setProperty("--ad-button",color(design.button_color,"#2563eb"));
    box.style.setProperty("--ad-dark",String(range(design.darkness,0,100,65)/100));
    box.style.setProperty("--ad-blur",range(design.blur,0,12,0)+"px");
    box.dataset.imagePosition=design.image_position==="left"?"left":"right";
    box.dataset.imageRatio=design.image_ratio==="portrait"?"portrait":"square";
    box.dataset.cornerShape=["rounded","square","round"].includes(design.corner_shape)?design.corner_shape:"rounded";
  }
  const events=new Set();
  function track(id,event) {
    const numeric=Number(String(id).replace(/^sponsored-/,""));
    if(!Number.isSafeInteger(numeric)||numeric<=0||!["impression","click"].includes(event))return;
    const account=window.StudyLabAccount;
    if(!account?.getUser?.()?.id||account.getUser().is_anonymous)return;
    const key=numeric+":"+event+":"+new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Colombo"}).format(new Date());
    if(events.has(key))return;
    events.add(key);
    Promise.resolve(account.client.rpc("studylab_record_ad_event",{p_id:numeric,p_event:event})).then(r=>{if(r.error)events.delete(key);}).catch(()=>events.delete(key));
  }
  async function banners(client) {
    try {
      const { data } = await client.rpc("studylab_sponsored_campaigns", { p_popup: false });
      return (Array.isArray(data) ? data : []).map((item) => ({
        id: "sponsored-" + item.id, kind: "paid-sponsor", title: item.title, body: item.body,
        target_path: item.link, cta_label: item.label, art_key: "none", starts_at: item.published_at, ends_at: item.expires_at,
        sponsored_image: adImage(item.design?.background_path || (!item.design || !Object.keys(item.design).length ? item.image_path : "")),
        sponsored_corner: item.design && Object.keys(item.design).length ? adImage(item.image_path) : "",
        sponsored_style:item.design||{},
        design: {color:item.accent === "violet" ? "purple" : item.accent,layout:item.design&&Object.keys(item.design).length&&item.image_path?"profile":"classic"},
      }));
    } catch (_) {
      return [];
    }
  }

  function close() {
    const active = current;
    current = null;
    if (active) {
      clearTimeout(active.timer);
      active.box.remove();
    }
  }

  function homeVisible() {
    const gateway = document.getElementById("studylab-auth-gateway");
    return (!mobile || document.documentElement.dataset.slPhoneView === 'home') &&
      !document.hidden && !window.StudyLabBanned && (!gateway || gateway.hidden) && !document.querySelector("dialog[open],.study-room-page") && !/study-room/i.test(location.pathname);
  }

  function hasOfficialMessage() {
    return Boolean(document.querySelector(".slpopup-toast:not([data-sponsored])"));
  }

  async function openPopup() {
    if (pending || current || !homeVisible() || hasOfficialMessage()) return;
    pending = true;
    try {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date());
      const account = window.StudyLabAccount;
      await account?.ready;
      const user = account?.getUser?.();
      if (!user || user.is_anonymous || !account.client) return;
      const configured = mobile?.current('ads');
      if (mobile && (!configured.popupEnabled || !configured.popupTitle || !configured.popupLink)) return;
      if (mobile) {
        const {data,error}=await account.client.rpc('studylab_plus_status');
        // An unavailable entitlement check must not show a sponsored pop-up.
        if (error || !data || data.active === true) return;
      }
      const {data:settings,error:settingsError} = mobile
        ? {data:{popup_enabled:true,min_interval:1440,daily_limit:1}}
        : await account.client.rpc("studylab_ad_settings");
      if(settingsError||!settings?.popup_enabled)return;
      const key=seenKey+(mobile?':phone':'')+":"+user.id;
      let record;
      try{record=JSON.parse(localStorage.getItem(key)||"null");}catch(_){}
      if(record?.day!==day)record={day,count:0,last:0,ads:{}};
      const interval=Math.max(15,Number(settings.min_interval)||15)*60000;
      if(record.count>=Math.min(5,Math.max(1,Number(settings.daily_limit)||2))||Date.now()-record.last<interval)return;
      const {data,error} = mobile ? {data:[{
        id:'mobile-promo', title:configured.popupTitle, body:configured.popupText, label:configured.popupCTA || 'View',
        link:configured.popupLink, placement:'center', accent:'blue', seconds:configured.popupSeconds || 12,
        expires_at:new Date(Date.now() + 60000).toISOString()
      }]} : await account.client.rpc("studylab_sponsored_campaigns", { p_popup: true });
      const item = Array.isArray(data)?data.filter(ad=>(record.ads?.[ad.id]||0)<2).sort((a,b)=>(record.ads?.[a.id]||0)-(record.ads?.[b.id]||0))[0]:null;
      if (error || !item || !homeVisible() || hasOfficialMessage() || account.getUser()?.id !== user.id) return;
      const url=item.link?new URL(item.link,mobile ? location.origin : undefined):null;
      if ((url&&(url.protocol !== "https:" || url.username || url.password)) || Date.parse(item.expires_at) <= Date.now()) return;
      const box = document.createElement("aside");
      box.className = "slpopup-toast slpopup-sponsored sl-ad-creative";
      styleCreative(box,item.design);
      box.dataset.sponsored = "true";
      if (mobile) box.dataset.phoneSponsored = "true";
      box.dataset.sponsoredPlacement = item.placement;
      box.dataset.adAccent = item.accent;
      box.setAttribute("aria-label", "Sponsored");
      const dismiss = document.createElement("button");
      dismiss.type = "button";
      dismiss.className = "slpopup-close";
      dismiss.textContent = "×";
      dismiss.setAttribute("aria-label", "Dismiss sponsored pop-up");
      dismiss.addEventListener("click", close);
      const badge = document.createElement("small");
      badge.textContent = "Sponsored";
      const title = document.createElement("strong");
      title.textContent = item.title;
      const description = document.createElement("p");
      description.className = "slpopup-message";
      description.textContent = item.body;
      const link = document.createElement("a");
      link.className = "slpopup-link";
      link.textContent = item.label;
      if(url)link.href=url.href;
      link.hidden=!url;
      link.addEventListener("click",()=>track(item.id,"click"));
      link.target = "_blank";
      link.rel = "noopener noreferrer sponsored";
      const duration = Math.min(30000, Math.max(5000, Number(item.seconds) * 1000 || 15000),
        Date.parse(item.expires_at) - Date.now());
      record.last=Date.now();record.count++;record.ads[item.id]=(record.ads[item.id]||0)+1;
      localStorage.setItem(key,JSON.stringify(record));
      box.style.setProperty("--slpopup-seconds", duration / 1000 + "s");
      const bg=adImage(item.design?.background_path);
      if(bg){const image=document.createElement("img");image.className="sl-ad-creative-background";image.alt="";image.src=bg;box.append(image);}
      box.append(dismiss, badge);
      const imageUrl = adImage(item.image_path);
      if (imageUrl) {
        const image = document.createElement("img");
        image.alt = "";
        image.className="sl-ad-creative-art";
        image.src = imageUrl;
        box.append(image);
      }
      title.hidden=!item.title;description.hidden=!item.body;
      const copy=document.createElement("div");copy.className="sl-ad-creative-copy";
      copy.append(title,description,link);box.append(copy);
      document.body.append(box);
      if(!document.hidden)track(item.id,"impression");
      current = { box, timer: setTimeout(close, duration) };
    } catch (_) {
      // A missing campaign service or storage permission leaves Home usable.
    } finally {
      pending = false;
    }
  }

  window.StudyLabSponsored = Object.freeze({ banners,styleCreative,track });
  const schedule = () => setTimeout(openPopup, 1500);
  window.addEventListener("studylab-home-entered", schedule);
  if (mobile) {
    window.addEventListener('hashchange', () => { if (homeVisible()) schedule(); else close(); });
    window.addEventListener('studylab:phone-settings', () => {
      if (!mobile.current('ads').popupEnabled) close();
      else schedule();
    });
  }
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule();else close();});
  setInterval(openPopup,900000);
  document.addEventListener("studylab:plus-changed", close);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  new MutationObserver(() => {
    if (current && (hasOfficialMessage() || !homeVisible())) close();
  }).observe(document.body, { childList: true, subtree:true, attributes:true, attributeFilter:["open"] });
  Promise.resolve(window.StudyLabAccount?.startup).then(schedule).catch(() => {});
})();
