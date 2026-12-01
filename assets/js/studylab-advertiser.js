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
    dialog.className = "sl-advertiser-dialog";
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
    const options = node("select");
    for (const [key, text] of [["banner", "Announcement banner"], ["left", "Left pop-up"], ["right", "Right pop-up"], ["center", "Centre pop-up"]]) {
      const option = node("option", text);
      option.value = key;
      options.append(option);
    }
    options.setAttribute("aria-label", "Placement");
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
    const image = node("input");
    image.type = "file";
    image.accept = "image/png,image/jpeg,image/webp";
    image.setAttribute("aria-label", "Campaign image (optional)");
    const imageField = node("label", "Optional image · up to 2 MB");
    imageField.append(image);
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
    const submit = node("button", "Purchase 7 days");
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
    function previewCreative() {
      const placement = options.selectedOptions[0];
      placementLabel.textContent = placement.textContent + " · " + seconds.value + " seconds";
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
      if (file) {
        previewUrl = URL.createObjectURL(file);
        previewImage.src = previewUrl;
      } else previewImage.removeAttribute("src");
    });
    form.addEventListener("input", previewCreative);
    form.addEventListener("change", previewCreative);
    previewCreative();
    const list = node("ul");
    let checkout;
    let paymentsAvailable = false;
    form.append(options, ...fields, accent, imageField, submit);
    panel.append(title, node("h3", "Create a campaign"), paymentStatus, form, placementLabel, preview, status,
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
      if (account.getUser()?.id !== userId || !paymentsAvailable) return;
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
          link:destination.href, label:label.value, seconds:Number(seconds.value), image_path:uploaded, accent:accent.value});
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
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
