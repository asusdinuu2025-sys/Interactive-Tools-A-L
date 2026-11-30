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
    for (const [key, text] of [["left", "Left pop-up"], ["right", "Right pop-up"], ["center", "Centre pop-up"]]) {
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
    const submit = node("button", "Submit for review");
    const close = node("button", "Close");
    close.type = "button";
    close.addEventListener("click", () => dialog?.close());
    const status = node("p");
    status.setAttribute("role", "status");
    const list = node("ul");
    const panel = dialog;
    panel.addEventListener("close", () => {
      panel.remove();
      if (dialog === panel) dialog = null;
    });
    form.append(options, ...fields, submit);
    panel.append(title, node("p", "Ads are reviewed before publication. Approved pop-ups run for seven days."),
      form, status, node("h3", "Recent submissions"), list, close);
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
        const state = ad.review_state === "pending" ? "Awaiting review" : ad.review_state === "removed" ? "Removed"
          : Date.parse(ad.expires_at) <= Date.now() ? "Expired" : ad.paused ? "Paused" : "Published";
        list.append(node("li", ad.title + " · " + state));
      }
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (account.getUser()?.id !== userId) return;
      submit.disabled = true;
      try {
        const destination = new URL(link.value);
        if (destination.protocol !== "https:" || destination.username || destination.password) {
          throw Error("Use an HTTPS destination without credentials.");
        }
        const result = await client.rpc("studylab_advertiser_submit_popup", {
          p_placement: options.value, p_title: headline.value, p_body: description.value,
          p_link: destination.href, p_label: label.value, p_seconds: Number(seconds.value),
        });
        if (result.error) throw result.error;
        form.reset();
        status.textContent = "Submitted for review.";
        await load();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
    void load().catch(() => { status.textContent = "Could not load your ads."; });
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
    const footer = document.querySelector("footer");
    if (!footer) return;
    launcher = node("button", "My StudyLab ads");
    launcher.type = "button";
    launcher.addEventListener("click", () => open(user.id));
    footer.append(launcher);
  }

  const refresh = () => { void refreshAccess().catch(() => {}); };
  window.addEventListener("studylab-home-entered", refresh);
  client.auth?.onAuthStateChange(() => setTimeout(refresh, 0));
  refresh();
})();
