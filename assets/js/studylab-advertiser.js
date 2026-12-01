(function () {
  "use strict";
  const adminAPI = window.StudyLabAdminAPI;
  const account = window.StudyLabAccount || adminAPI?.adsAccount?.();
  if (!account?.client) return;
  const client = account.client;
  let generation = 0;
  let checkedUserId;
  const launcher = document.querySelector("[data-advertiser-launch]");
  if (!launcher && !adminAPI) return;
  launcher?.setAttribute("aria-haspopup", "dialog");
  let dialog;

  async function readWorkspaceRPC(name) {
    try {
      return await client.rpc(name);
    } catch (error) {
      return { data: null, error };
    }
  }

  function node(tag, text) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    return item;
  }

  function closeIcon() {
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("width","18");svg.setAttribute("height","18");
    svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");
    const path=document.createElementNS(ns,"path");
    path.setAttribute("d","M6 6l12 12M18 6L6 18");path.setAttribute("fill","none");
    path.setAttribute("stroke","currentColor");path.setAttribute("stroke-width","2");path.setAttribute("stroke-linecap","round");
    svg.append(path);return svg;
  }

  function open(userId, campaigns, accessMessage = "", eligible = false, settings = null, initialSlots = null, campaignsError = "", admin = null) {
    if (dialog) return;
    dialog = node("dialog");
    dialog.className = "sl-advertiser-dialog sl-plus-dialog sl-advertiser-studio";
    dialog.setAttribute("aria-labelledby", "sl-advertiser-title");
    const title = node("h2", admin?.ad ? "Edit advertisement" : admin?.mode === "popup" ? "Manage Pop-up Ads" : admin ? "Manage Announcement Ads" : "StudyLab Ads");
    title.id = "sl-advertiser-title";
    const close = node("button");close.append(closeIcon());
    close.type = "button";close.className="sl-plus-close";close.setAttribute("aria-label","Close StudyLab Ads");
    close.addEventListener("click", () => dialog?.close());
    const panel = dialog;
    const header=node("header");header.className="sl-plus-head sl-ad-studio-header";
    const heading=node("div");const eyebrow=node("span",admin?"STUDYLAB ADMIN":"STUDYLAB · ADVERTISER STUDIO");eyebrow.className="sl-plus-eyebrow";
    const subtitle=node("p",admin?"Design and preview your advertisement.":"Create and manage your seven-day campaigns.");subtitle.className="sl-ad-studio-subtitle";
    heading.append(eyebrow,title,subtitle);header.append(heading,close);
    const help=node("footer");help.className="sl-ad-studio-help";
    const support=node("a","0741799958");support.href="tel:+94741799958";
    help.append(node("span","Contact us if you have trouble"),support);
    panel.addEventListener("close", () => {
      panel.remove();
      if (dialog === panel) dialog = null;
      (admin?.trigger || launcher)?.focus({preventScroll:true});
    });
    if (accessMessage) {
      panel.append(header, node("p", accessMessage), help);
      document.body.append(panel);
      panel.showModal();
      return;
    }
    const form = node("form");
    form.className = "sl-advertiser-form";
    const modeChooser = node("div");
    modeChooser.className = "sl-advertiser-mode-grid";
    modeChooser.setAttribute("aria-label", "Choose advertisement type");
    const editor = node("section");
    editor.className = "sl-advertiser-editor";
    editor.hidden = true;
    const modeButtons = [];
    const prices = Object.freeze({banner:(settings?.banner_minor??49900)/100,left:(settings?.corner_minor??99900)/100,right:(settings?.corner_minor??99900)/100,center:(settings?.center_minor??149900)/100});
    const reviewRequired = settings?.review_required !== false;
    const formatPrice = value => "Rs. " + value.toLocaleString("en-LK",{maximumFractionDigits:2});
    const publicationMessage="Sorry, ad publication is temporarily disabled. Try again later or contact admins.";
    const publicationEnabled=settings?.publication_enabled===true;
    const publicationDisabled=settings?.publication_enabled===false;
    const pricingVerified=publicationEnabled&&["banner_minor","corner_minor","center_minor"].every(k=>Number.isSafeInteger(settings[k])&&settings[k]>0);
    const explicitlyDisabled=placement=>!admin&&(publicationDisabled||(placement==="banner"
      ? settings?.banner_enabled===false||settings?.banner_publication_enabled===false
      : settings?.popup_enabled===false||settings?.popup_publication_enabled===false||settings?.[placement+"_publication_enabled"]===false));
    const formatEnabled=placement=>pricingVerified&&!explicitlyDisabled(placement)&&(placement==="banner"
      ?settings.banner_enabled===true&&settings.banner_publication_enabled===true
      :settings.popup_enabled===true&&settings.popup_publication_enabled===true&&settings[placement+"_publication_enabled"]===true);
    let slots=initialSlots;
    const popupPositions=["left","center","right"];
    const slotAvailable=placement=>placement==="banner"||(slots?.[placement]?.state==="available");
    const slotPreviewable=placement=>!explicitlyDisabled(placement)&&(placement==="banner"||slotAvailable(placement)||!slots?.[placement]||slots[placement].state==="unknown");
    const previewAllowed=placement=>(admin||!publicationDisabled)&&slotPreviewable(placement);
    const modeDisabled=mode=>mode==="banner"?explicitlyDisabled("banner"):popupPositions.every(explicitlyDisabled);
    const renewalAvailable=ad=>ad.placement==="banner"||slotAvailable(ad.placement)||
      (slots?.[ad.placement]?.state==="booked"&&String(slots[ad.placement].own_campaign_id)===String(ad.id)&&!slots[ad.placement].checkout_hold);
    function remainingTime(value) {
      const minutes=Math.ceil((Date.parse(value)-Date.now())/60000);
      if(!Number.isFinite(minutes)||minutes<=0)return "";
      if(minutes>=1440){const days=Math.ceil(minutes/1440);return days+" day"+(days===1?"":"s");}
      if(minutes>=60){const hours=Math.ceil(minutes/60);return hours+" hour"+(hours===1?"":"s");}
      return minutes+" minute"+(minutes===1?"":"s");
    }
    function slotMessage(placement){
      const slot=slots?.[placement];
      if(slot?.state==="disabled"||explicitlyDisabled(placement))return "Publication disabled by admin. Try again later.";
      if(!slot||slot.state==="unknown")return "Availability not verified · Preview only";
      if(slot.state==="available")return "Available";
      if(admin)return "This placement is currently reserved or in use.";
      if(slot.state==="review")return "Currently in use · awaiting content review. Try another option.";
      if(slot.state==="waiting")return "Currently reserved · awaiting resolution. Try another option.";
      const left=remainingTime(slot.available_at);
      if(slot.state==="checkout")return "Temporarily reserved at checkout"+(left?" · "+left+" left":"")+" · Try another option.";
      return "Currently in use"+(left?" · "+left+" left. Try again in "+left:" · Checking availability")+". Or choose another option.";
    }
    const placementButtons = [];
    const placementGroup = node("div");
    placementGroup.className = "sl-advertiser-placements";
    placementGroup.setAttribute("role","group");
    placementGroup.setAttribute("aria-label","Pop-up position");
    let selectedMode = null;
    let layoutMode="image-text-button";
    const hasText=()=>layoutMode!=="image-only";
    const hasImages=()=>layoutMode!=="text-only";
    const hasButton=()=>layoutMode==="image-text-button"||layoutMode==="text-only";
    let editing = null;
    let retainedArt = null,retainedBackground = null;
    let busy=false;
    const options = node("select");
    for (const [key, text] of [["banner", "Announcement banner"], ["left", "Left pop-up"], ["right", "Right pop-up"], ["center", "Centre pop-up"]]) {
      const option = node("option", text);
      option.value = key;
      options.append(option);
    }
    options.setAttribute("aria-label", "Placement");
    options.hidden = true;
    function selectMode(mode) {
      if(busy||editing||(!admin&&publicationDisabled)||modeDisabled(mode))return;
      selectedMode = mode;
      uploaded=null;bgUploaded=null;
      options.value = mode === "banner" ? "banner" : (["center","left","right"].find(p=>slotAvailable(p)&&previewAllowed(p))||["center","left","right"].find(slotPreviewable)||"center");
      editor.hidden = false;
      landing.hidden=true;panel.dataset.view="editor";
      changeTab("content");
      controls.scrollTop=0;
      for (const button of modeButtons) button.setAttribute("aria-pressed",String(button.dataset.mode === mode));
      previewCreative();
    }
    for (const [mode,name,price,detail] of [
      ["banner","Announcement ads",formatPrice(prices.banner),"Appear in the existing announcement carousel."],
      ["popup","Pop-up ads","From "+formatPrice(prices.left),"Choose a left, right or centre panel. Plus members skip paid pop-ups."]
    ]) {
      const button = node("button");
      button.type = "button";
      button.className = "sl-advertiser-mode-card";
      button.dataset.mode = mode;
      button.setAttribute("aria-pressed","false");
      const visual = node("span");
      visual.className = "sl-advertiser-mode-illustration";
      visual.dataset.mode = mode;
      visual.setAttribute("aria-hidden","true");
      visual.append(node("i"),node("i"),node("i"),node("b"));
      button.append(visual,node("strong",name),node("b",price),node("small","7 days"+(!pricingVerified?" · Example price · Preview only":(mode==="banner"?formatEnabled("banner"):popupPositions.some(formatEnabled))?"":" · Preview only")),node("span",detail));
      button.addEventListener("click",()=>selectMode(mode));
      modeButtons.push(button);
      modeChooser.append(button);
    }
    for (const [value,name] of [["left","Left"],["center","Centre"],["right","Right"]]) {
      const button = node("button");
      button.type = "button";
      button.dataset.position = value;
      button.setAttribute("aria-pressed","false");
      const availabilityLabel=node("small");availabilityLabel.className="sl-ad-slot-status";
      button.append(node("strong",name),node("small",admin?"No charge":formatPrice(prices[value])),availabilityLabel);
      button.onclick = () => { if(busy||editing||!previewAllowed(value))return; options.value = value; uploaded=null;bgUploaded=null;previewCreative(); };
      placementButtons.push(button);
      placementGroup.append(button);
    }
    const slotNotice=node("p");slotNotice.className="sl-ad-slot-notice";slotNotice.setAttribute("role","status");
    const refreshSlotsButton=node("button","Refresh availability");refreshSlotsButton.type="button";
    refreshSlotsButton.onclick=()=>{void refreshSlots();};
    const slotsSection=node("div");slotsSection.className="sl-ad-slot-section";
    slotsSection.append(placementGroup,slotNotice,refreshSlotsButton);
    const fields = [["Title", "text", 100], ["Description", "text", 250],
      ["HTTPS destination", "url", 1500], ["Button text", "text", 24],
      ["Display seconds", "number", 0]].map(([label, type, limit]) => {
      const field = node("input");
      field.type = type;
      field.placeholder = label;
      field.setAttribute("aria-label", label);
      field.required = false;
      if (limit) field.maxLength = limit;
      return field;
    });
    const [headline, originalDescription, link, label, seconds] = fields;
    const description=node("textarea");description.rows=3;description.maxLength=250;description.placeholder="Describe your advertisement";description.setAttribute("aria-label","Description");
    seconds.type="range";
    seconds.min = 5;
    seconds.max = 30;
    seconds.defaultValue = 15;
    seconds.step = 5;
    const image = node("input");
    image.type = "file";
    image.accept = "image/png,image/jpeg,image/webp";
    image.setAttribute("aria-label", "Campaign image (optional)");
    const imageField = node("label", "Optional campaign image");
    const imageHint = node("small");
    const imageInfo = node("small");
    imageInfo.setAttribute("role","status");
    imageField.append(imageHint,image,imageInfo);
    const accent = node("select");
    accent.setAttribute("aria-label", "Campaign colour");
    for (const value of ["blue", "violet", "green", "orange"]) {
      const option = node("option", value[0].toUpperCase() + value.slice(1));
      option.value = value;
      accent.append(option);
    }
    const background = node("input");
    background.type = "file";
    background.accept = image.accept;
    background.setAttribute("aria-label","Background image");
    const artworkLink = admin ? node("input") : null;
    const backgroundLink = admin ? node("input") : null;
    const bgInfo = node("small");
    const bgField = node("label","Background image");
    bgField.append(node("small","1200 × 480 px for banners; 900 × 1200 px for pop-ups. Automatically cropped to fit."),background,bgInfo);
    const makeRange = (min,max,value) => {
      const field=node("input"); field.type="range"; field.min=min; field.max=max; field.value=value; return field;
    };
    const makeColor = value => { const field=node("input");field.type="color";field.value=value;return field; };
    const makeSelect = choices => {
      const field=node("select");
      for(const [value,label] of choices){const opt=node("option",label);opt.value=value;field.append(opt);}
      return field;
    };
    const bgColor=makeColor("#172c4e"),textColor=makeColor("#ffffff"),buttonColor=makeColor("#2563eb");
    const darkness=makeRange(0,100,65),blur=makeRange(0,12,0);
    const imagePosition=makeSelect([["right","Right"],["left","Left"]]);
    const ratio=makeSelect([["portrait","Portrait (3:4)"],["square","Square (1:1)"]]);
    const shape=makeSelect([["rounded","Rounded"],["square","Square"],["round","Round"]]);
    const cropX=makeRange(0,100,50),cropY=makeRange(0,100,50);
    const bgX=makeRange(0,100,50),bgY=makeRange(0,100,50);
    let uploaded = null;
    let bgUploaded = null;
    let previewUrl = "";
    let bgUrl = "";
    function clearPreviewUrl() {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = "";
    }
    panel.addEventListener("close", () => {clearPreviewUrl();if(bgUrl) URL.revokeObjectURL(bgUrl);}, {once:true});
    const cancelEdit=node("button","Cancel editing");cancelEdit.type="button";cancelEdit.hidden=true;
    const removeArt=node("button","Remove artwork");removeArt.type="button";
    const removeBackground=node("button","Remove background");removeBackground.type="button";
    imageField.append(removeArt);bgField.append(removeBackground);
    let paymentsAvailable = false;
    const submit = node("button", "Pay & Publish");
    submit.type = "submit";
    submit.disabled = true;
    const status = node("p");
    status.setAttribute("role", "status");
    const paymentStatus = node("p", "Checking checkout availability…");
    paymentStatus.setAttribute("role", "status");
    const preview = node("article");
    preview.className = "sl-advertiser-preview";
    const previewTitle = node("strong");
    const previewText = node("p");
    const previewLabel = node("span");
    const previewImage = node("img");
    previewImage.alt = "";
    previewImage.hidden = true;
    const previewBackground=node("img");
    previewBackground.className="sl-ad-creative-background";
    previewBackground.alt=""; previewBackground.hidden=true;
    const previewCopy=node("div");previewCopy.className="sl-ad-creative-copy";
    previewCopy.append(previewTitle,previewText,previewLabel);
    const previewBadge=node("small","Sponsored · Preview");previewBadge.className="sl-ad-creative-badge";
    const previewDismiss=node("span");previewDismiss.append(closeIcon());previewDismiss.className="sl-ad-preview-dismiss";previewDismiss.setAttribute("aria-hidden","true");
    previewImage.className="sl-ad-creative-art";
    preview.classList.add("sl-ad-creative");
    preview.append(previewBackground,previewBadge,previewDismiss,previewImage,previewCopy);
    const placementLabel = node("p");
    const priceLabel = node("strong");
    priceLabel.className = "sl-advertiser-price";
    const summary = node("div");
    summary.className = "sl-advertiser-summary";
    summary.append(node("span","Total · 7-day campaign"),priceLabel,submit,cancelEdit);
    const previewFrame = node("div");
    previewFrame.className = "sl-advertiser-preview-frame";
    const previewTools = node("div");
    previewTools.className = "sl-advertiser-preview-tools";
    const previewDevices = [];
    for (const device of ["desktop","mobile"]) {
      const button = node("button",device === "desktop" ? "Desktop" : "Mobile");
      button.type = "button";
      button.setAttribute("aria-pressed",String(device === "desktop"));
      button.dataset.device = device;
      button.onclick = () => {
        previewFrame.dataset.device = device;
        for (const item of previewDevices) item.setAttribute("aria-pressed",String(item === button));
      };
      previewDevices.push(button);
      previewTools.append(button);
    }
    previewFrame.dataset.device = "desktop";
    const mockHeader=node("div","∞ StudyLab");mockHeader.className="sl-ad-preview-site-header";
    const mockContent=node("div");mockContent.className="sl-ad-preview-site-content";for(let i=0;i<4;i++)mockContent.append(node("span"));
    previewFrame.append(mockHeader,mockContent,preview);
    const fieldLabel = (text, control) => {
      const wrapper = node("label",text);
      wrapper.append(control);
      return wrapper;
    };
    const layoutGrid=node("div");layoutGrid.className="sl-ad-layout-grid";
    const layoutButtons=[];
    for(const [key,label] of [["image-only","Image only"],["text-only","Text only"],["image-text","Image + text"],["image-text-button","Image + text + button"]]){
      const b=node("button");b.type="button";b.dataset.layout=key;
      const sample=node("span");sample.className="sl-ad-layout-sample";if(key!=="text-only")sample.append(node("i"));if(key!=="image-only"){sample.append(node("em"),node("em"));if(key==="image-text-button"||key==="text-only")sample.append(node("b"));}b.append(sample,node("strong",label));b.onclick=()=>{if(busy)return;layoutMode=key;uploaded=null;bgUploaded=null;previewCreative();};layoutGrid.append(b);layoutButtons.push(b);
    }
    const secondsField = fieldLabel("Automatic closing time",seconds);
    const secondsValue=node("strong");secondsField.append(secondsValue);
    const secondsTicks=node("div");secondsTicks.className="sl-ad-slider-ticks";for(const t of ["5s","15s","30s"])secondsTicks.append(node("span",t));secondsField.append(secondsTicks);
    const ratioField=fieldLabel("Image format",ratio);
    const positionField=fieldLabel("Square image position",imagePosition);
    const darkValue=node("span"),blurValue=node("span");
    const darkField=fieldLabel("Background darkness",darkness);darkField.append(darkValue);
    const blurField=fieldLabel("Background blur",blur);blurField.append(blurValue);
    function previewCreative() {
      const placement = options.selectedOptions[0];
      const isBanner = placement.value === "banner";
      secondsValue.textContent=seconds.value+" seconds";
      placementLabel.textContent = placement.textContent + (isBanner ? " · 7 days" : " · " + seconds.value + " seconds · 7 days");
      placementGroup.hidden = isBanner;
      slotsSection.hidden = isBanner || !!editing;
      secondsField.hidden = isBanner;
      previewFrame.dataset.placement = placement.value;
      priceLabel.textContent = admin?"No charge":editing?"No additional charge":formatPrice(prices[placement.value])+(!pricingVerified?" (example)":"");
      submit.textContent = admin?(editing?"Save changes":"Publish for 7 days"):editing?(reviewRequired?"Save changes for review":"Save changes"):"Review campaign · " + formatPrice(prices[placement.value]);
      cancelEdit.hidden=!!admin||!editing;
      for(const button of modeButtons){button.disabled=!!editing||busy||modeDisabled(button.dataset.mode);button.title=modeDisabled(button.dataset.mode)?"Publication disabled by admin":"";}
      for(const button of placementButtons){
        const position=button.dataset.position;
        const available=slotAvailable(position);
        button.disabled=!!editing||busy||!previewAllowed(position);
        button.dataset.slotState=explicitlyDisabled(position)?"disabled":slots?.[position]?.state||"unknown";
        button.querySelector(".sl-ad-slot-status").textContent=slotMessage(position);
      }
      slotNotice.textContent=admin?"One campaign per pop-up placement. Availability is checked again at publication.":popupPositions.every(p=>!slotPreviewable(p))?"All pop-up placements are currently unavailable. Choose an announcement ad or check again later.":!isBanner&&!slotAvailable(placement.value)?slotMessage(placement.value):"One advertiser per pop-up placement. Availability is confirmed again at checkout.";
      submit.disabled=busy||(editing?!eligible:!previewAllowed(placement.value)||!!admin&&!slotAvailable(placement.value));
      imageHint.textContent = isBanner ? "Suggested square artwork: 600 × 600 px · PNG, JPEG or WebP · source up to 8 MB" : "Suggested portrait artwork: 900 × 1200 px, or square: 1080 × 1080 px · PNG, JPEG or WebP · source up to 8 MB";
      for (const button of placementButtons) button.setAttribute("aria-pressed",String(button.dataset.position === placement.value));
      preview.dataset.placement = placement.value;
      preview.dataset.adAccent = accent.value;
      preview.dataset.imagePosition=imagePosition.value;
      preview.dataset.imageRatio=isBanner?"square":ratio.value;
      preview.dataset.cornerShape=shape.value;
      preview.style.setProperty("--ad-bg",bgColor.value);
      preview.style.setProperty("--ad-text",textColor.value);
      preview.style.setProperty("--ad-button",buttonColor.value);
      preview.style.setProperty("--ad-dark",String(Number(darkness.value)/100));
      preview.style.setProperty("--ad-blur",blur.value+"px");
      previewImage.style.objectPosition=cropX.value+"% "+cropY.value+"%";
      previewBackground.style.objectPosition=bgX.value+"% "+bgY.value+"%";
      darkValue.textContent=darkness.value+"%";blurValue.textContent=blur.value+" px";
      ratioField.hidden=isBanner; positionField.hidden=!isBanner; previewDismiss.hidden=isBanner;
      for(const b of layoutButtons)b.setAttribute("aria-pressed",String(b.dataset.layout===layoutMode));
      if(admin){artworkLink.disabled=!hasImages()||busy;backgroundLink.disabled=!hasImages()||busy;}
      link.disabled=!hasButton()||busy;label.disabled=!hasButton()||busy;headline.disabled=!hasText()||busy;description.disabled=!hasText()||busy;
      previewLabel.hidden=!hasButton()||!label.value.trim()||!link.value.trim();
      previewImage.hidden=!hasImages()||(!previewUrl&&!retainedArt); previewBackground.hidden=!hasImages()||(!bgUrl&&!retainedBackground);
      removeArt.hidden=previewImage.hidden;removeBackground.hidden=previewBackground.hidden;
      previewTitle.textContent = headline.value.trim();previewTitle.hidden=!hasText()||!headline.value.trim();
      previewText.textContent = description.value.trim();previewText.hidden=!hasText()||!description.value.trim();
      previewLabel.textContent = label.value.trim() || "Call to action";
    }
    image.addEventListener("change", () => {
      clearPreviewUrl();
      uploaded = null;
      const file = image.files[0];
      if(file){retainedArt=null;if(artworkLink){artworkLink.value="";artworkLink.setCustomValidity("");}}
      previewImage.hidden = !file;
      imageInfo.textContent = "";
      if (file && (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 8388608)) {
        image.value = "";
        previewImage.hidden = true;
        previewImage.removeAttribute("src");
        imageInfo.textContent = "Choose a PNG, JPEG or WebP under 8 MB.";
        return;
      }
      if (file) {
        previewUrl = URL.createObjectURL(file);
        previewImage.src = previewUrl;
        previewImage.onload = () => {
          if (previewImage.src === previewUrl) imageInfo.textContent = previewImage.naturalWidth + " × " + previewImage.naturalHeight + " px";
        };
        previewImage.onerror = () => {
          imageInfo.textContent = "Unable to read this image.";
          image.value = "";
          previewImage.hidden = true;
          clearPreviewUrl();
        };
      } else previewImage.removeAttribute("src");
    });
    background.addEventListener("change",()=>{
      if(bgUrl)URL.revokeObjectURL(bgUrl);bgUrl="";bgUploaded=null;bgInfo.textContent="";
      const file=background.files[0];if(file){retainedBackground=null;if(backgroundLink){backgroundLink.value="";backgroundLink.setCustomValidity("");}}
      if(file && ["image/png","image/jpeg","image/webp"].includes(file.type)&&file.size<=8388608){
        bgUrl=URL.createObjectURL(file);previewBackground.src=bgUrl;
        previewBackground.onload=()=>{bgInfo.textContent=previewBackground.naturalWidth+" × "+previewBackground.naturalHeight+" px";};
        previewBackground.onerror=()=>{bgInfo.textContent="Invalid image";background.value="";URL.revokeObjectURL(bgUrl);bgUrl="";previewCreative();};
      }else if(file){background.value="";bgInfo.textContent="Choose PNG, JPEG or WebP under 8 MB.";}
      previewCreative();
    });
    removeArt.onclick=()=>{if(busy)return;image.value="";retainedArt=null;uploaded=null;if(artworkLink){artworkLink.value="";artworkLink.setCustomValidity("");}clearPreviewUrl();previewImage.removeAttribute("src");previewCreative();};
    removeBackground.onclick=()=>{if(busy)return;background.value="";retainedBackground=null;bgUploaded=null;if(backgroundLink){backgroundLink.value="";backgroundLink.setCustomValidity("");}if(bgUrl)URL.revokeObjectURL(bgUrl);bgUrl="";previewBackground.removeAttribute("src");previewCreative();};
    const retainedUrl = path => window.StudyLabAdMedia?.url(path) || "";
    function linkField(field, label, file, preview, setReference) {
      field.type = "url";
      field.maxLength = 400;
      field.placeholder = "Paste a public Supabase image URL";
      field.addEventListener("input", () => {
        const input = field.value.trim();
        const ref = window.StudyLabAdMedia?.reference(input) || "";
        field.setCustomValidity(input && !ref ? "Use a StudyLab image link copied from Admin Media." : "");
        file.value = "";
        preview.onload = null;
        preview.onerror = null;
        setReference(ref);
        if (ref) preview.src = retainedUrl(ref);
        else preview.removeAttribute("src");
      });
      return fieldLabel(label, field);
    }
    function stopEdit(){
      editing=null;retainedArt=null;retainedBackground=null;uploaded=null;bgUploaded=null;
      clearPreviewUrl();if(bgUrl)URL.revokeObjectURL(bgUrl);bgUrl="";
      image.value="";background.value="";previewImage.removeAttribute("src");previewBackground.removeAttribute("src");
      headline.value="";description.value="";link.value="";label.value="";
      bgColor.value="#172c4e";textColor.value="#ffffff";buttonColor.value="#2563eb";darkness.value=65;blur.value=0;
      editor.hidden=true;landing.hidden=false;delete panel.dataset.view;selectedMode=null;
      for(const b of modeButtons)b.setAttribute("aria-pressed","false");
      previewCreative();submit.disabled=!paymentsAvailable||!eligible;
    }
    cancelEdit.onclick=()=>{if(!busy)stopEdit();};
    function editCampaign(ad){
      if(busy||!eligible)return;
      if(editing)stopEdit();
      // Previously purchased campaigns remain editable even when new sales are disabled.
      selectedMode=ad.placement==="banner"?"banner":"popup";
      editor.hidden=false;landing.hidden=true;panel.dataset.view="editor";changeTab("content");
      editing=ad.id;
      options.value=ad.placement;
      headline.value=ad.title||"";description.value=ad.body||"";link.value=ad.link||"";label.value=ad.label||"";
      layoutMode=(ad.image_path||ad.design?.background_path)?(!ad.title&&!ad.body&&!ad.link?"image-only":ad.link?"image-text-button":"image-text"):"text-only";
      seconds.value=ad.seconds||15;accent.value=ad.accent||"blue";
      const d=ad.design||{};bgColor.value=d.bg_color||"#172c4e";textColor.value=d.text_color||"#ffffff";buttonColor.value=d.button_color||"#2563eb";
      darkness.value=d.darkness??65;blur.value=d.blur??0;imagePosition.value=d.image_position||"right";ratio.value=d.image_ratio||"portrait";shape.value=d.corner_shape||"rounded";
      clearPreviewUrl();if(bgUrl)URL.revokeObjectURL(bgUrl);bgUrl="";image.value="";background.value="";
      retainedArt=ad.image_path||null;retainedBackground=d.background_path||null;
      if (retainedArt) previewImage.src=retainedUrl(retainedArt);else previewImage.removeAttribute("src");
      if (retainedBackground) previewBackground.src=retainedUrl(retainedBackground);else previewBackground.removeAttribute("src");
      if(admin) {
        artworkLink.value=retainedUrl(retainedArt);
        backgroundLink.value=retainedUrl(retainedBackground);
      }
      previewCreative();submit.disabled=false;editor.scrollIntoView?.({block:"nearest"});
    }
    // Re-crop when controls or format change; the uploaded creative must match the current preview.
    form.addEventListener("input",()=>{uploaded=null;bgUploaded=null;});
    form.addEventListener("input", previewCreative);
    form.addEventListener("change", previewCreative);
    const list = node("ul");
    let checkout;
    const controls = node("div");
    controls.className = "sl-advertiser-fields";
    const tabs=node("nav");tabs.className="sl-ad-studio-tabs";tabs.setAttribute("aria-label","Advertisement customization categories");
    const categories=[];
    function section(key,title,caption,children){
      const tab=node("button",title);tab.type="button";tab.dataset.category=key;tab.setAttribute("aria-pressed","false");
      const section=node("section");section.className="sl-ad-studio-section";section.hidden=true;section.id="sl-ad-category-"+key;tab.setAttribute("aria-controls",section.id);
      const heading=node("h3",title);section.append(heading,node("p",caption),...children);
      tab.onclick=()=>changeTab(key);tabs.append(tab);categories.push({key,tab,section});controls.append(section);
    }
    function changeTab(key){
      for(const c of categories){const active=c.key===key;c.tab.setAttribute("aria-pressed",String(active));c.section.hidden=!active;}
      controls.scrollTop=0;
    }
    function pair(...items){const grid=node("div");grid.className="sl-ad-field-pair";grid.append(...items);return grid;}
    function advanced(title,...items){const details=node("details");details.className="sl-ad-advanced";details.append(node("summary",title),...items);return details;}
    const editorTop=node("div");editorTop.className="sl-ad-editor-top";
    const back=node("button","‹  Choose ad type");back.type="button";back.onclick=()=>{if(!busy){if(editing)stopEdit();else{editor.hidden=true;landing.hidden=false;delete panel.dataset.view;selectedMode=null;for(const b of modeButtons)b.setAttribute("aria-pressed","false");}}};
    if(admin)back.hidden=true;
    const editorTitle=node("strong","Customize your advertisement");
    const editorPaymentNotice=node("small");editorPaymentNotice.className="sl-ad-editor-payment";
    editorTop.append(back,editorTitle,editorPaymentNotice);
    controls.append(options,slotsSection);
    section("content","Content","Set the message and destination for your campaign.",[
      node("h4","Content layout"),layoutGrid,node("small","Only content used by the selected layout will be published. You can switch back without losing your draft."),fieldLabel("Title",headline),fieldLabel("Description",description),fieldLabel("Destination URL (optional, HTTPS)",link),fieldLabel("Button text",label),secondsField]);
    section("images","Images","Upload artwork and a background. Images are automatically cropped and compressed.",[
      bgField,advanced("Adjust background crop",fieldLabel("Horizontal position",bgX),fieldLabel("Vertical position",bgY)),
      imageField,
      ...(admin ? [
        linkField(artworkLink, "Artwork link", image, previewImage, ref => { clearPreviewUrl(); uploaded=null; retainedArt=ref || null; }),
        linkField(backgroundLink, "Background link", background, previewBackground, ref => {
          if(bgUrl)URL.revokeObjectURL(bgUrl);bgUrl="";bgUploaded=null;retainedBackground=ref || null;
        }),
      ] : []),
      pair(ratioField,positionField),fieldLabel("Image corners",shape),
      advanced("Adjust artwork crop",fieldLabel("Horizontal position",cropX),fieldLabel("Vertical position",cropY))]);
    section("style","Appearance","Choose colours and make your advertisement easy to read.",[
      pair(fieldLabel("Background colour",bgColor),fieldLabel("Text colour",textColor)),
      pair(fieldLabel("Button colour",buttonColor),fieldLabel("Accent colour",accent)),darkField,blurField]);
    const previewColumn = node("div");
    previewColumn.className = "sl-advertiser-preview-column";
    const previewHead=node("div");previewHead.className="sl-ad-preview-head";previewHead.append(node("h3","Live preview"),previewTools);
    placementLabel.className="sl-ad-preview-caption";
    const previewHint=node("small","Preview uses StudyLab’s existing announcement and pop-up styles.");previewHint.className="sl-ad-preview-hint";
    previewColumn.append(previewHead,placementLabel,previewFrame,previewHint);
    const controlColumn=node("div");controlColumn.className="sl-ad-control-column";controlColumn.append(tabs,controls);
    const workspace=node("div");workspace.className="sl-ad-workspace";workspace.append(controlColumn,previewColumn);
    status.className="sl-ad-editor-status";
    form.append(workspace,summary);
    editor.append(editorTop,form);
    const landing=node("div");landing.className="sl-ad-studio-landing";
    const modeHeading=node("h3","Choose your advertisement type");
    const campaignsHeading=node("h3","Your campaigns");
    const campaignPanel=node("section");campaignPanel.className="sl-ad-campaign-panel";campaignPanel.append(campaignsHeading,list);
    paymentStatus.className="sl-ad-payment-notice";
    landing.append(modeHeading,modeChooser,paymentStatus,campaignPanel);
    if(settings?.publication_enabled===false){modeHeading.hidden=true;modeChooser.hidden=true;paymentStatus.classList.add("sl-ad-publication-disabled");}
    else if(!pricingVerified){paymentStatus.classList.add("sl-ad-preview-only-notice");}
    panel.append(header,landing,editor,status);
    if(!admin)panel.append(help);
    else editorPaymentNotice.textContent=admin.ad?"Edits keep the placement, status and expiry.":"Admin publication runs for seven days and requires no payment.";
    changeTab("content");
    previewCreative();
    document.body.append(panel);
    panel.showModal();

    function renderCampaigns() {
      list.replaceChildren();
      if (!campaigns.length) list.append(node("li", campaignsError || "No campaigns yet."));
      for (const ad of campaigns) {
        const removed = ad.review_state === "removed";
        const expired = Date.parse(ad.expires_at) <= Date.now();
        const state = removed ? "Removed" : ad.review_state==="slot_conflict" ? "Paid · awaiting placement resolution" : ad.review_state==="pending" ? "Awaiting review" : expired ? "Expired" : ad.paused ? "Paused" : "Published";
        const row = node("li");row.className="sl-ad-campaign-card";
        const top=node("div");top.className="sl-ad-campaign-heading";
        const art=node("div");art.className="sl-ad-campaign-thumb";
        const url=retainedUrl(ad.image_path||ad.design?.background_path);
        if(url){const picture=node("img");picture.src=url;picture.alt="";picture.loading="lazy";art.append(picture);}else art.append(node("span","AD"));
        const copy=node("div");const name=node("strong",ad.title||"Untitled campaign");const meta=node("p",({banner:"Announcement banner",left:"Left pop-up",right:"Right pop-up",center:"Centre pop-up"})[ad.placement]||ad.placement);const badge=node("span",state);badge.className="sl-ad-campaign-state";badge.dataset.state=ad.review_state==="published"&&!expired&&!ad.paused?"active":"other";copy.append(name,meta,badge);top.append(art,copy);row.append(top);
        const pending=ad.review_state==="pending"||ad.review_state==="slot_conflict";
        const days=pending&&!ad.design?.previous_expiry?7:Math.max(0,Math.ceil((Date.parse(ad.expires_at)-Date.now())/86400000));
        const kpis=node("div");kpis.className="sl-ad-campaign-kpis";
        for(const [label,value] of [["Daily-unique impressions",ad.impressions],["Daily-unique clicks",ad.clicks],["Days remaining",days],["Click rate",Number(ad.impressions)>0?(100*Number(ad.clicks)/Number(ad.impressions)).toFixed(2)+"%":"—"]]){const card=node("div");card.append(node("small",label),node("strong",value==null?"Unavailable":typeof value==="number"?value.toLocaleString("en-LK"):String(value)));kpis.append(card);}row.append(kpis);
        if(pending)row.append(node("p",ad.design?.previous_expiry?"Creative review pending; original expiration retained.":"Campaign countdown starts after approval."));
        if (ad.review_state==="published" && !expired && window.StudyLabCampaignTime) row.append(window.StudyLabCampaignTime.stamp(ad.expires_at));

        if(Array.isArray(ad.daily_stats)&&ad.daily_stats.length){
          const detail=node("details");detail.className="sl-ad-performance";detail.append(node("summary","My advertisement performance · last 30 days"));
          const max=Math.max(1,...ad.daily_stats.map(d=>Number(d.impressions)||0));
          const chart=node("div");chart.className="sl-ad-performance-bars";
          for(const day of ad.daily_stats){
            const line=node("div");line.className="sl-ad-trend-row";
            const bar=node("span");bar.className="sl-ad-trend-bar";bar.style.width=Math.max(0,Math.min(100,100*Number(day.impressions||0)/max))+"%";
            bar.style.width="100%";bar.style.height=Math.max(0,Math.min(100,100*Number(day.impressions||0)/max))+"%";const track=node("div");track.className="sl-ad-performance-track";track.append(bar);line.title=day.day+" · "+day.impressions+" daily-unique impressions · "+day.clicks+" clicks";line.append(node("small",String(day.impressions)),track,node("small",day.day.slice(5)));chart.append(line);
          }
          detail.append(chart);row.append(detail);
        }
        if (ad.review_state==="published") {
          const action = (caption, operation, payload=()=>({}))=>{
            const b=node("button",caption);b.type="button";
            b.onclick=async()=>{const values=payload();if(!values)return;b.disabled=true;
              try{const {error}=await client.rpc("studylab_advertiser_manage",{p_id:ad.id,p_action:operation,...values});if(error)throw error;
                const {data,error:readError}=await client.rpc("studylab_advertiser_campaigns");if(readError)throw readError;
                campaigns=data||[];renderCampaigns();
              }catch(e){status.textContent=e.message;b.disabled=false;}
            };row.append(b);
          };
          if(!expired) {
            action(ad.paused?"Resume":"Pause",ad.paused?"resume":"pause");
            const edit=node("button","Edit creative");edit.type="button";edit.disabled=!eligible;edit.onclick=()=>editCampaign(ad);row.append(edit);
          }
          action("Remove","remove",()=>window.confirm("Remove this campaign? This does not automatically refund payment.")?{}:null);
          const renew = node("button", "Purchase another week");
          renew.type = "button";
          renew.disabled = !paymentsAvailable || !eligible || !formatEnabled(ad.placement) || !renewalAvailable(ad);
          if(!renewalAvailable(ad))renew.title=slotMessage(ad.placement);
          renew.onclick = async () => {
            try {
              if (account.getUser()?.id !== userId || !paymentsAvailable) return;
              await refreshSlots();
              if(!renewalAvailable(ad))throw Error(slotMessage(ad.placement));
              if (!await checkout.available()) throw Error("Payments are currently unavailable.");
              await checkout.openCheckout("renew", {campaign: ad.id, placement: ad.placement,expected_amount_minor:Math.round(prices[ad.placement]*100)});
            } catch (error) { status.textContent = error.message; }
          };
          row.append(renew);
        }

        list.append(row);

      }
    }

    let reviewed=false;
    let acceptedTerms=null;
    let reviewDialog;
    panel.addEventListener("close",()=>reviewDialog?.close(),{once:true});
    function reviewCampaign(){
      if(reviewDialog)return;
      const review=node("dialog");reviewDialog=review;review.className="sl-advertiser-dialog sl-plus-dialog sl-ad-review";review.setAttribute("aria-label","Review campaign");
      const header=node("header");header.className="sl-plus-head";const close=node("button","×");close.type="button";close.className="sl-plus-close";close.setAttribute("aria-label","Close review");close.onclick=()=>review.close();header.append(node("h2","StudyLab Ads"),close);
      const steps=node("div");steps.className="sl-ad-checkout-steps";for(const [i,label] of ["Design","Checkout","Payment","Review"].entries()){const step=node("div");step.dataset.active=String(i===1);step.append(node("b",i===0?"✓":String(i+1)),node("small",label));steps.append(step);}
      const copy=preview.cloneNode(true);copy.removeAttribute("id");copy.classList.add("sl-ad-review-creative");
      const previewBox=node("section");previewBox.className="sl-ad-review-preview";previewBox.append(node("h3","Advertisement preview"),copy);
      const details=node("section");details.className="sl-ad-review-details";details.append(node("h3","Campaign details"));
      const banner=options.value==="banner";
      for(const [label,value] of [["Advertisement type",options.selectedOptions[0].textContent],["Campaign duration","7 days"],["Display duration",banner?"Announcement carousel":seconds.value+" seconds"],["Audience",banner?"Eligible Home visitors":"Eligible free users"],["Activation",reviewRequired?"After content approval":"After payment confirmation"],["Renewal","One-time payment"]]){const row=node("div");row.append(node("span",label),node("strong",value));details.append(row);}
      const total=node("div");total.className="sl-ad-review-total";total.append(node("small",pricingVerified?"Total · LKR":"Example price · LKR (not a live quote)"),node("strong",formatPrice(prices[options.value])));
      const notice=node("p",reviewRequired?"Payment requires a verified adult advertiser. New ads are reviewed before publication.":"Payment requires a verified adult advertiser. Publication starts after payment is confirmed and the placement is available.");
      const terms=node("label");terms.className="sl-ad-review-terms";const accepted=node("input");accepted.type="checkbox";terms.append(accepted,node("span","I understand the campaign price and seven-day publication period. Refund terms must be confirmed before payment."));
      const pay=node("button","Continue to payment");pay.type="button";pay.className="sl-ad-review-pay";pay.disabled=true;
      // Do not accept a payment until actual publication terms are configured.
      const termsUrl=settings?.terms_url;
      let safeTerms=null;try{const u=new URL(termsUrl,location.origin);if(termsUrl&&u.origin===location.origin&&u.protocol==="https:")safeTerms=u;}catch(_){}
      if(safeTerms){const a=node("a","Read advertising and refund terms");a.href=safeTerms.href;a.target="_blank";a.rel="noopener noreferrer";terms.append(a);}
      else notice.textContent+=" Advertising and refund terms are not configured.";
      const enabled=Boolean(safeTerms&&paymentsAvailable&&eligible&&formatEnabled(options.value)&&slotAvailable(options.value));
      if(!enabled){notice.textContent+=" This is a design preview only. No payment or publication is available for this selection.";accepted.disabled=true;}
      accepted.onchange=()=>{pay.disabled=!accepted.checked||!enabled;};
      pay.onclick=()=>{if(pay.disabled)return;reviewed=true;acceptedTerms=termsUrl;review.close();form.requestSubmit();};
      review.append(header,steps,node("h3","Review your campaign"),previewBox,details,total,notice,terms,pay,node("small","Secure checkout powered by PayHere · No payment is taken on this screen."));
      document.body.append(review);
      review.addEventListener("close",()=>{reviewDialog=null;review.remove();},{once:true});
      review.showModal();
    }
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if(!admin&&!editing&&!reviewed){if(!busy&&selectedMode&&previewAllowed(options.value))reviewCampaign();return;}
      reviewed=false;
      if (busy||!selectedMode || account.getUser()?.id !== userId || (!editing&&(admin?!slotAvailable(options.value):!paymentsAvailable||!formatEnabled(options.value)||!slotAvailable(options.value))) || !eligible) return;
      if(admin&&!editing&&!window.confirm("Publish this age-appropriate advertisement for seven days?"))return;
      busy=true;submit.disabled = true;
      image.disabled = true;
      background.disabled = true;
      try {
        let destination="";
        if(hasButton()&&link.value.trim()){
          const url=new URL(link.value);
          if(url.protocol!=="https:"||url.username||url.password||!label.value.trim())throw Error("Use an HTTPS destination and button text.");
          destination=url.href;
        }
        if(!(hasText()&&(headline.value.trim()||description.value.trim()))&&!(hasImages()&&(image.files[0]||background.files[0]||retainedArt||retainedBackground)))throw Error("Add content for your selected layout.");
        if (!admin&&!editing&&!await checkout.available()) throw Error("Payments are currently unavailable.");
        const banner=options.value==="banner";
        async function cropAndUpload(file,width,height,x,y){
          if(!file)return null;
          if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>8388608)throw Error("Choose an image under 8 MB.");
          const bitmap=await createImageBitmap(file);
          try{
            if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>40000000)throw Error("Image dimensions are unsupported.");
            const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
            const scale=Math.max(width/bitmap.width,height/bitmap.height);
            const sw=width/scale,sh=height/scale;
            canvas.getContext("2d").drawImage(bitmap,(bitmap.width-sw)*Number(x)/100,(bitmap.height-sh)*Number(y)/100,sw,sh,0,0,width,height);
            let blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.85));
            if(!blob||blob.type!=="image/webp"||blob.size>2097152)blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.65));
            if(!blob||blob.type!=="image/webp"||blob.size>2097152)throw Error("Image could not be compressed below 2 MB.");
            if(account.getUser()?.id!==userId||!panel.open)throw Error("Session changed.");
            const path=userId+"/"+crypto.randomUUID()+".webp";
            const {error}=await client.storage.from("studylab-ad-images").upload(path,blob,{contentType:"image/webp"});
            if(error)throw Error("Image upload failed.");
            return path;
          }finally{bitmap.close();}
        }
        if(hasImages()&&image.files[0]&&!uploaded)uploaded=await cropAndUpload(image.files[0],banner?600:ratio.value==="square"?1080:900,banner?600:ratio.value==="square"?1080:1200,cropX.value,cropY.value);
        if(hasImages()&&background.files[0]&&!bgUploaded)bgUploaded=await cropAndUpload(background.files[0],banner?1200:900,banner?480:1200,bgX.value,bgY.value);
        if (!panel.open || account.getUser()?.id !== userId) return;
        const details={accepted_terms_url:acceptedTerms,placement:options.value,expected_amount_minor:Math.round(prices[options.value]*100),title:hasText()?headline.value.trim():"",body:hasText()?description.value.trim():"",
          link:destination,label:hasButton()?label.value.trim():"",seconds:banner?15:Number(seconds.value),image_path:hasImages()?(uploaded||retainedArt):null,accent:accent.value,
          background_path:hasImages()?(bgUploaded||retainedBackground):null,bg_color:bgColor.value,text_color:textColor.value,button_color:buttonColor.value,darkness:Number(darkness.value),blur:Number(blur.value),
          image_position:imagePosition.value,image_ratio:banner?"square":ratio.value,corner_shape:shape.value};
        if(admin){
          await adminAPI.campaignAction("save",{p_id:editing,p_details:details});
          panel.close();
          admin.onSaved();
        }else if(editing){
          const {error}=await client.rpc("studylab_advertiser_edit_creative",{p_id:editing,p_details:details});if(error)throw error;
          const {data,error:readError}=await client.rpc("studylab_advertiser_campaigns");
          const previousId=editing;
          stopEdit();if(readError)throw readError;campaigns=data||[];renderCampaigns();
          paymentStatus.textContent=campaigns.find(ad=>String(ad.id)===String(previousId))?.review_state==="pending"
            ?"Creative saved for review. Its original expiry remains in place.":"Creative saved. Its original expiry remains in place.";
        }else{
          await refreshSlots();
          if(!slotAvailable(details.placement))throw Error(slotMessage(details.placement));
          await checkout.openCheckout("ad",details);
        }
      } catch (error) {
        status.textContent = error.message;
      } finally {
        busy=false;
        submit.disabled = (!editing&&!paymentsAvailable) || !eligible;
        previewCreative();
        image.disabled = false;
        background.disabled = false;
      }
    });
    let refreshingSlots=false;
    async function refreshSlots(){
      if(refreshingSlots||!panel.isConnected||account.getUser()?.id!==userId)return;
      refreshingSlots=true;refreshSlotsButton.disabled=true;
      try{
        const {data,error}=await client.rpc(admin?"studylab_admin_ad_slots":"studylab_popup_availability");
        if(!panel.isConnected||account.getUser()?.id!==userId)return;
        slots=!error&&data&&typeof data==="object"&&!Array.isArray(data)?data:null;
      }catch(_){slots=null;}
      finally{
        refreshingSlots=false;refreshSlotsButton.disabled=false;
        if(panel.isConnected){previewCreative();if(!admin)renderCampaigns();}
      }
    }
    const slotTimer=setInterval(()=>{if(!document.hidden&&selectedMode==="popup"&&!busy)void refreshSlots();},60000);
    const checkoutChanged=()=>{void refreshSlots();};
    window.addEventListener("studylab:ad-checkout-changed",checkoutChanged);
    panel.addEventListener("close",()=>{clearInterval(slotTimer);window.removeEventListener("studylab:ad-checkout-changed",checkoutChanged);},{once:true});
    async function loadWorkspace() {
      try {
        checkout = await import("./studylab-checkout.mjs");
        paymentsAvailable = await checkout.available();
      } catch (_) {}
      if (!panel.isConnected || account.getUser()?.id !== userId) return;
      paymentStatus.textContent = settings?.publication_enabled===false ? publicationMessage : !pricingVerified ? "Design preview only. Live advertising settings are unavailable. You can customize either advertisement type, but purchases and publication are disabled until setup is complete." : !eligible ? "Purchasing is available to verified adult advertisers. Contact StudyLab administration to verify eligibility." : paymentsAvailable ? (reviewRequired ? "Campaigns start after verified payment and content review." : "Campaigns start once payment is confirmed and the placement is available.")
        : "Checkout is unavailable. You can preview a campaign and view existing ads.";
      editorPaymentNotice.textContent=paymentStatus.textContent;
      previewCreative();
    }
    if(admin){
      if(admin.ad)editCampaign(admin.ad);
      else selectMode(admin.mode);
      return;
    }
    renderCampaigns();
    void loadWorkspace().then(() => {
      renderCampaigns();
    });
  }

  async function checkAccess() {
    const version = ++generation;
    launcher.disabled = true;
    try {
      await account.ready;
      if (version !== generation) return;
      const user = account.getUser?.();
      checkedUserId = user?.id || null;
      if (!user || user.is_anonymous) {
        const {data:settings}=await readWorkspaceRPC("studylab_ad_settings");
        if(version!==generation)return;
        open(null, [], settings?.publication_enabled===false?"Sorry, ad publication is temporarily disabled. Try again later or contact admins.":"Sign in to create and manage campaigns.");
        return;
      }
      const [{data,error},{data:eligible,error:eligibilityError},{data:settings,error:settingsError},{data:slots,error:slotError}]=await Promise.all([
        readWorkspaceRPC("studylab_advertiser_campaigns"),
        readWorkspaceRPC("studylab_advertiser_eligible"),
        readWorkspaceRPC("studylab_ad_settings"),
        readWorkspaceRPC("studylab_popup_availability")
      ]);
      if (version !== generation || account.getUser()?.id !== user.id) return;
      let message = "";
      if (error?.code === "42501") message = "Sign in with a registered account to create campaigns.";
      else if (error?.code === "PGRST202" || error?.code === "42883") message = "Campaign publishing is awaiting database setup on this deployment.";
      else if (error || !Array.isArray(data)) message = "The advertiser workspace is unavailable right now.";
      open(user.id, Array.isArray(data)?data:[], error?.code==="42501"?message:"", !eligibilityError&&eligible===true,settingsError?null:settings,slotError?null:slots,message);
    } catch (_) {
      if (version === generation) open(null, [], "The advertiser workspace is unavailable right now.");
    } finally {
      if (version === generation) launcher.disabled = false;
    }
  }

  if(adminAPI)window.StudyLabAdminAdStudio=Object.freeze({
    async open(options){
      const user=account.getUser();
      if(!user||user.is_anonymous)throw Error("Admin access required.");
      if(dialog)return;
      const {data:slots,error}=options.mode==="popup"&&!options.ad?await client.rpc("studylab_admin_ad_slots"):{data:null};
      if(error?.code==="PGRST202")throw Error("Ad placement information is unavailable until the database update is ready.");
      if(error)throw error;
      if(!options.trigger.isConnected)return;
      open(user.id,[],"",true,null,slots,"",options);
    },
  });
  launcher?.addEventListener("click", () => { if (!dialog) void checkAccess(); });
  client.auth?.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || (event === "SIGNED_IN" && checkedUserId !== undefined && session?.user?.id !== checkedUserId)) {
      generation++;
      checkedUserId = undefined;
      if(launcher)launcher.disabled = false;
      dialog?.close();
    }
  });
})();
