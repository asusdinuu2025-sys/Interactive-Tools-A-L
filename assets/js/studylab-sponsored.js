(function () {
  "use strict";
  const seenKey = "studylab-sponsored-popup-day";
  let pending = false;
  let current;

  function adImage(client, path) {
    if (typeof path !== "string" || !/^[a-f0-9-]+\/[a-z0-9-]+[.](png|jpg|webp)$/.test(path)) return "";
    return client.storage.from("studylab-ad-images").getPublicUrl(path).data.publicUrl;
  }

  async function banners(client) {
    try {
      const { data } = await client.rpc("studylab_sponsored_campaigns", { p_popup: false });
      return (Array.isArray(data) ? data : []).map((item) => ({
        id: "sponsored-" + item.id, kind: "paid-sponsor", title: item.title, body: item.body,
        target_path: item.link, cta_label: item.label, art_key: "none", ends_at: item.expires_at, sponsored_image: adImage(client, item.image_path),
        design: {color:item.accent === "violet" ? "purple" : item.accent},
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
    return !document.hidden && !window.StudyLabBanned && (!gateway || gateway.hidden);
  }

  function hasOfficialMessage() {
    return Boolean(document.querySelector(".slpopup-toast:not([data-sponsored])"));
  }

  async function openPopup() {
    if (pending || current || !homeVisible() || hasOfficialMessage()) return;
    pending = true;
    try {
      const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date());
      if (localStorage.getItem(seenKey) === day) return;
      const account = window.StudyLabAccount;
      await account?.ready;
      const user = account?.getUser?.();
      if (!user || user.is_anonymous || !account.client) return;
      const { data, error } = await account.client.rpc("studylab_sponsored_campaigns", { p_popup: true });
      const item = data?.[0];
      if (error || !item || !homeVisible() || hasOfficialMessage() || account.getUser()?.id !== user.id) return;
      const url = new URL(item.link);
      if (url.protocol !== "https:" || url.username || url.password || Date.parse(item.expires_at) <= Date.now()) return;
      const box = document.createElement("aside");
      box.className = "slpopup-toast slpopup-sponsored";
      box.dataset.sponsored = "true";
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
      link.href = url.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer sponsored";
      const duration = Math.min(30000, Math.max(5000, Number(item.seconds) * 1000 || 15000),
        Date.parse(item.expires_at) - Date.now());
      localStorage.setItem(seenKey, day);
      box.style.setProperty("--slpopup-seconds", duration / 1000 + "s");
      box.append(dismiss, badge);
      const imageUrl = adImage(account.client, item.image_path);
      if (imageUrl) {
        const image = document.createElement("img");
        image.alt = "";
        image.src = imageUrl;
        box.append(image);
      }
      box.append(title, description, link);
      document.body.append(box);
      current = { box, timer: setTimeout(close, duration) };
    } catch (_) {
      // A missing campaign service or storage permission leaves Home usable.
    } finally {
      pending = false;
    }
  }

  window.StudyLabSponsored = Object.freeze({ banners });
  const schedule = () => setTimeout(openPopup, 1500);
  window.addEventListener("studylab-home-entered", schedule);
  document.addEventListener("studylab:plus-changed", close);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); });
  new MutationObserver(() => {
    if (current && (hasOfficialMessage() || !homeVisible())) close();
  }).observe(document.body, { childList: true });
  Promise.resolve(window.StudyLabAccount?.startup).then(schedule).catch(() => {});
})();
