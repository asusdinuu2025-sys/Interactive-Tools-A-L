(function () {
  "use strict";
  const account = window.StudyLabAccount;
  if (!account?.client) return;
  const client = account.client;
  let generation = 0;
  let launcher;
  let dialog;

  function node(tag, text) {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    return item;
  }

  function open(userId) {
    if (dialog) return;
    dialog = node("dialog");
    dialog.className = "sl-advertiser-dialog";
    dialog.setAttribute("aria-labelledby", "sl-advertiser-title");
    const title = node("h2", "My StudyLab ads");
    title.id = "sl-advertiser-title";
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
    const submit = node("button", "Purchase 7 days");
    submit.disabled = true;
    const close = node("button", "Close");
    close.type = "button";
    close.addEventListener("click", () => dialog?.close());
    const status = node("p");
    status.setAttribute("role", "status");
    const paymentStatus = node("p", "Checking checkout availability…");
    paymentStatus.setAttribute("role", "status");
    const preview = node("article");
    preview.className = "sl-advertiser-preview";
    const previewTitle = node("strong");
    const previewText = node("p");
    const previewLabel = node("span");
    preview.append(node("small", "Sponsored · Preview"), previewTitle, previewText, previewLabel);
    const placementLabel = node("p");
    function previewCreative() {
      const placement = options.selectedOptions[0];
      placementLabel.textContent = placement.textContent + " · " + seconds.value + " seconds";
      preview.dataset.placement = placement.value;
      previewTitle.textContent = headline.value.trim() || "Campaign title";
      previewText.textContent = description.value.trim() || "Your campaign description";
      previewLabel.textContent = label.value.trim() || "Call to action";
    }
    form.addEventListener("input", previewCreative);
    form.addEventListener("change", previewCreative);
    previewCreative();
    const list = node("ul");
    const panel = dialog;
    let checkout;
    let paymentsAvailable = false;
    panel.addEventListener("close", () => {
      panel.remove();
      if (dialog === panel) dialog = null;
      launcher?.focus();
    });
    form.append(options, ...fields, submit);
    panel.append(title, paymentStatus, form, placementLabel, preview, status,
      node("h3", "Your campaigns"), list, close);
    document.body.append(panel);
    panel.showModal();

    async function load() {
      const { data, error } = await client.rpc("studylab_advertiser_campaigns");
      if (!panel.isConnected || account.getUser()?.id !== userId) return;
      if (error) {
        status.textContent = error.message;
        return;
      }
      list.replaceChildren();
      for (const ad of data || []) {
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
      try {
        const destination = new URL(link.value);
        if (destination.protocol !== "https:" || destination.username || destination.password) {
          throw Error("Use an HTTPS destination without credentials.");
        }
        if (!await checkout.available()) throw Error("Payments are currently unavailable.");
        await checkout.openCheckout("ad", {placement:options.value, title:headline.value, body:description.value,
          link:destination.href, label:label.value, seconds:Number(seconds.value)});
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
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
    void load().catch(() => { status.textContent = "Could not load your ads."; });
    void loadWorkspace().then(() => {
      if (paymentsAvailable) list.querySelectorAll("button").forEach(button => { button.disabled = false; });
    });
  }

  async function refreshAccess() {
    const version = ++generation;
    launcher?.remove();
    dialog?.close();
    await account.ready;
    const user = account.getUser?.();
    if (!user || user.is_anonymous) return;
    const { error } = await client.rpc("studylab_advertiser_campaigns");
    if (version !== generation || error || account.getUser()?.id !== user.id) return;
    const home = document.querySelector("[data-advertiser-home]");
    if (!home) return;
    launcher = node("button", "My StudyLab ads");
    launcher.className = "sl-home-advertiser-launch";
    launcher.type = "button";
    launcher.setAttribute("aria-haspopup", "dialog");
    launcher.addEventListener("click", () => open(user.id));
    home.append(launcher);
  }

  const refresh = () => { void refreshAccess().catch(() => {}); };
  window.addEventListener("studylab-home-entered", refresh);
  client.auth?.onAuthStateChange(event => {
    if (event !== "TOKEN_REFRESHED") setTimeout(refresh, 0);
  });
  refresh();
})();
