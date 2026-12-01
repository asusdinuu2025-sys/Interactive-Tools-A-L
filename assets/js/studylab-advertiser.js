(function () {
  "use strict";
  const account = window.StudyLabAccount;
  if (!account?.client) return;
  const client = account.client;
  let generation = 0;
  let checkedUserId;
  const launcher = document.querySelector("[data-advertiser-launch]");
  if (!launcher) return;
  launcher.setAttribute("aria-haspopup", "dialog");
  let dialog;


  function node(tag, text) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    return item;
  }

  function open(userId, campaigns, accessMessage = "") {
    if (dialog) return;
    dialog = node("dialog");
    dialog.className = "sl-advertiser-dialog sl-advertiser-studio";
    dialog.setAttribute("aria-labelledby", "sl-advertiser-title");
    const title = node("h2", "My StudyLab ads");
    title.id = "sl-advertiser-title";
    const close = node("button", "Close");
    close.type = "button";
    close.addEventListener("click", () => dialog?.close());
    const panel = dialog;
    panel.addEventListener("close", () => {
      panel.remove();
      if (dialog === panel) dialog = null;
      launcher.focus({preventScroll:true});
    });
    if (accessMessage) {
      panel.append(title, node("p", accessMessage), close);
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
    const prices = Object.freeze({banner:499,left:999,right:999,center:1499});
    const formatPrice = value => "Rs. " + value.toLocaleString("en-LK");
    const placementButtons = [];
    const placementGroup = node("div");
    placementGroup.className = "sl-advertiser-placements";
    placementGroup.setAttribute("role","group");
    placementGroup.setAttribute("aria-label","Pop-up position");
    let selectedMode = null;
    const options = node("select");
    for (const [key, text] of [["banner", "Announcement banner"], ["left", "Left pop-up"], ["right", "Right pop-up"], ["center", "Centre pop-up"]]) {
      const option = node("option", text);
      option.value = key;
      options.append(option);
    }
    options.setAttribute("aria-label", "Placement");
    options.hidden = true;
    function selectMode(mode) {
      selectedMode = mode;
      options.value = mode === "banner" ? "banner" : "center";
      editor.hidden = false;
      for (const button of modeButtons) button.setAttribute("aria-pressed",String(button.dataset.mode === mode));
      previewCreative();
    }
    for (const [mode,name,price,detail] of [
      ["banner","Announcement ads","Rs. 499","Appear in the existing announcement carousel."],
      ["popup","Pop-up ads","From Rs. 999","Choose a left, right or centre panel. Plus members skip paid pop-ups."]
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
      button.append(visual,node("strong",name),node("b",price),node("small","7 days"),node("span",detail));
      button.addEventListener("click",()=>selectMode(mode));
      modeButtons.push(button);
      modeChooser.append(button);
    }
    for (const [value,name] of [["left","Left"],["center","Centre"],["right","Right"]]) {
      const button = node("button");
      button.type = "button";
      button.dataset.position = value;
      button.setAttribute("aria-pressed","false");
      button.append(node("strong",name),node("small",formatPrice(prices[value])));
      button.onclick = () => { options.value = value; previewCreative(); };
      placementButtons.push(button);
      placementGroup.append(button);
    }
    const fields = [["Title", "text", 100], ["Description", "text", 250],
      ["HTTPS destination", "url", 1500], ["Button text", "text", 24],
      ["Display seconds", "number", 0]].map(([label, type, limit]) => {
      const field = node("input");
      field.type = type;
      field.placeholder = label;
      field.setAttribute("aria-label", label);
      field.required = true;
      if (limit) field.maxLength = limit;
      return field;
    });
    const [headline, description, link, label, seconds] = fields;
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
    let uploaded = null;
    let previewUrl = "";
    function clearPreviewUrl() {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = "";
    }
    panel.addEventListener("close", clearPreviewUrl, {once:true});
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
    preview.append(node("small", "Sponsored · Preview"), previewImage, previewTitle, previewText, previewLabel);
    const placementLabel = node("p");
    const priceLabel = node("strong");
    priceLabel.className = "sl-advertiser-price";
    const summary = node("div");
    summary.className = "sl-advertiser-summary";
    summary.append(node("span","Total · 7-day campaign"),priceLabel,submit);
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
    previewFrame.append(preview);
    const fieldLabel = (text, control) => {
      const wrapper = node("label",text);
      wrapper.append(control);
      return wrapper;
    };
    const secondsField = fieldLabel("Automatic close (5–30 seconds)",seconds);
    function previewCreative() {
      const placement = options.selectedOptions[0];
      const isBanner = placement.value === "banner";
      placementLabel.textContent = placement.textContent + (isBanner ? " · 7 days" : " · " + seconds.value + " seconds · 7 days");
      placementGroup.hidden = isBanner;
      secondsField.hidden = isBanner;
      previewFrame.dataset.placement = placement.value;
      priceLabel.textContent = formatPrice(prices[placement.value]) + ".00";
      submit.textContent = "Pay & Publish · " + formatPrice(prices[placement.value]);
      imageHint.textContent = isBanner ? "Suggested square artwork: 600 × 600 px · PNG, JPEG or WebP · up to 2 MB" : "Suggested portrait artwork: 900 × 1200 px, or square: 1080 × 1080 px · PNG, JPEG or WebP · up to 2 MB";
      for (const button of placementButtons) button.setAttribute("aria-pressed",String(button.dataset.position === placement.value));
      preview.dataset.placement = placement.value;
      preview.dataset.adAccent = accent.value;
      previewTitle.textContent = headline.value.trim() || "Campaign title";
      previewText.textContent = description.value.trim() || "Your campaign description";
      previewLabel.textContent = label.value.trim() || "Call to action";
    }
    image.addEventListener("change", () => {
      clearPreviewUrl();
      uploaded = null;
      const file = image.files[0];
      previewImage.hidden = !file;
      imageInfo.textContent = "";
      if (file && (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size > 2097152)) {
        image.value = "";
        previewImage.hidden = true;
        previewImage.removeAttribute("src");
        imageInfo.textContent = "Choose a PNG, JPEG or WebP under 2 MB.";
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
    form.addEventListener("input", previewCreative);
    form.addEventListener("change", previewCreative);
    previewCreative();
    const list = node("ul");
    let checkout;
    let paymentsAvailable = false;
    const controls = node("div");
    controls.className = "sl-advertiser-fields";
    controls.append(node("h3","Customize your advertisement"), options, placementGroup,
      fieldLabel("Title",headline),fieldLabel("Description",description),fieldLabel("Destination URL (HTTPS)",link),
      fieldLabel("Button text",label),secondsField,fieldLabel("Accent colour",accent),imageField);
    const previewColumn = node("div");
    previewColumn.className = "sl-advertiser-preview-column";
    previewColumn.append(node("h3","Live preview"),previewTools,placementLabel,previewFrame,
      node("small","Preview is illustrative; the published ad uses StudyLab’s existing announcement or pop-up layout."));
    form.append(controls,previewColumn,summary);
    editor.append(form,status);
    panel.append(title, node("h3", "Choose your advertisement type"), modeChooser,paymentStatus,editor,
      node("h3", "Your campaigns"), list, close);
    document.body.append(panel);
    panel.showModal();

    function renderCampaigns() {
      if (!campaigns.length) list.append(node("li", "No campaigns yet."));
      for (const ad of campaigns) {
        const removed = ad.review_state === "removed";
        const expired = Date.parse(ad.expires_at) <= Date.now();
        const state = removed ? "Removed" : expired ? "Expired" : ad.paused ? "Paused" : "Published";
        const row = node("li", ad.title + " · " + state + " ");
        if (!removed && !expired && window.StudyLabCampaignTime) row.append(window.StudyLabCampaignTime.stamp(ad.expires_at));
        if (!removed) {
          const renew = node("button", "Purchase another week");
          renew.type = "button";
          renew.disabled = !paymentsAvailable;
          renew.onclick = async () => {
            try {
              if (account.getUser()?.id !== userId || !paymentsAvailable) return;
              if (!await checkout.available()) throw Error("Payments are currently unavailable.");
              await checkout.openCheckout("renew", {campaign: ad.id, placement: ad.placement});
            } catch (error) { status.textContent = error.message; }
          };
          row.append(renew);
        }

        list.append(row);

      }
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!selectedMode || account.getUser()?.id !== userId || !paymentsAvailable) return;
      submit.disabled = true;
      image.disabled = true;
      try {
        const destination = new URL(link.value);
        if (destination.protocol !== "https:" || destination.username || destination.password) {
          throw Error("Use an HTTPS destination without credentials.");
        }
        if (!await checkout.available()) throw Error("Payments are currently unavailable.");
        const file = image.files[0];
        if (file && !uploaded) {
          const extensions = {"image/png":"png", "image/jpeg":"jpg", "image/webp":"webp"};
          const extension = extensions[file.type];
          if (!extension || file.size > 2097152) throw Error("Choose a PNG, JPEG or WebP under 2 MB.");
          const path = userId + "/" + crypto.randomUUID() + "." + extension;
          const {error} = await client.storage.from("studylab-ad-images").upload(path, file);
          if (error) throw Error("Image upload failed. Try again.");
          uploaded = path;
        }
        if (!panel.open || account.getUser()?.id !== userId) return;
        await checkout.openCheckout("ad", {placement:options.value, title:headline.value, body:description.value,
          link:destination.href, label:label.value, seconds:options.value === "banner" ? 15 : Number(seconds.value), image_path:uploaded, accent:accent.value});
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = !paymentsAvailable;
        image.disabled = false;
      }
    });
    async function loadWorkspace() {
      try {
        checkout = await import("./studylab-checkout.mjs");
        paymentsAvailable = await checkout.available();
      } catch (_) {}
      if (!panel.isConnected || account.getUser()?.id !== userId) return;
      paymentStatus.textContent = paymentsAvailable ? "Campaigns start after verified payment."
        : "Checkout is unavailable. You can preview a campaign and view existing ads.";
      submit.disabled = !paymentsAvailable;
    }
    renderCampaigns();
    void loadWorkspace().then(() => {
      if (paymentsAvailable) list.querySelectorAll("button").forEach(button => { button.disabled = false; });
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
        open(null, [], "Sign in to create and manage campaigns.");
        return;
      }
      const { data, error } = await client.rpc("studylab_advertiser_campaigns");
      if (version !== generation || account.getUser()?.id !== user.id) return;
      let message = "";
      if (error?.code === "42501") message = "Sign in with a registered account to create campaigns.";
      else if (error?.code === "PGRST202" || error?.code === "42883") message = "Campaign publishing is awaiting database setup on this deployment.";
      else if (error || !Array.isArray(data)) message = "The advertiser workspace is unavailable right now.";
      open(user.id, data || [], message);
    } catch (_) {
      if (version === generation) open(null, [], "The advertiser workspace is unavailable right now.");
    } finally {
      if (version === generation) launcher.disabled = false;
    }
  }

  launcher.addEventListener("click", () => { if (!dialog) void checkAccess(); });
  client.auth?.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || (event === "SIGNED_IN" && checkedUserId !== undefined && session?.user?.id !== checkedUserId)) {
      generation++;
      checkedUserId = undefined;
      launcher.disabled = false;
      dialog?.close();
    }
  });
})();
