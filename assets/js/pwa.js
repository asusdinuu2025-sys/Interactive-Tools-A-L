/* StudyLab PWA installation and minimal Yes/No installation status. */
(function () {
  "use strict";

  const button = document.getElementById("installStudyLabButton");
  const dialog = document.getElementById("pwaInstallHelp");
  const dialogText = document.getElementById("pwaInstallHelpText");
  const dialogSteps = document.getElementById("pwaInstallHelpSteps");
  const closeButton = document.getElementById("pwaInstallHelpClose");
  if (!button) return;

  let deferredPrompt = null;
  let markingPromise = null;
  let installedHere = false;
  let installBusy = false;
  const storageKey = "studylab-pwa-promotion-v1";
  let localState = {};
  try { localState = JSON.parse(localStorage.getItem(storageKey) || "{}") || {}; } catch (_) {}
  if (typeof localState !== "object" || Array.isArray(localState)) localState = {};
  function remember(values) {
    localState = { ...localState, ...values };
    try { localStorage.setItem(storageKey, JSON.stringify(localState)); } catch (_) {}
  }

  // Best-effort operational telemetry, deduplicated server-side by account/day.
  // No extra identifying attributes are transmitted.
  function trackPromotion(event) {
    // Deploy previews may share the production database. Do not count test traffic.
    if (!["studylablk.com","www.studylablk.com","studylablk.netlify.app"].includes(location.hostname)) return;
    try {
      const account = window.StudyLabAccount;
      if (!account?.getUser?.()?.id || !account.client?.rpc) return;
      void Promise.resolve(account.client.rpc("studylab_pwa_promotion_event",{p_event:event})).catch(()=>{});
    } catch (_) {}
  }
  function confirmPromotionInstall() {
    const uid = window.StudyLabAccount?.getUser?.()?.id;
    if (uid && localState.clickedBy === uid &&
        Date.now() >= localState.clickedAt && Date.now()-localState.clickedAt < 7*86400000) {
      trackPromotion("installed");
      remember({clickedBy:null,clickedAt:null});
    }
  }
  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: minimal-ui)").matches ||
      navigator.standalone === true ||
      document.referrer.startsWith("android-app://");
  }

  function getPlatform() {
    const value = String(navigator.userAgentData?.platform || navigator.platform || "").toLowerCase();
    const ua = navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua) || (value.includes("mac") && navigator.maxTouchPoints > 1)) return "iOS";
    if (/Android/i.test(ua)) return "Android";
    if (value.includes("win")) return "Windows";
    if (value.includes("android")) return "Android";
    if (/iphone|ipad|ipod/.test(value)) return "iOS";
    if (value.includes("mac")) return "macOS";
    if (value.includes("linux")) return "Linux";
    return "Other";
  }

  function getBrowser() {
    const ua = navigator.userAgent || "";
    if (/Edg\//.test(ua)) return "Edge";
    if (/OPR\//.test(ua)) return "Opera";
    if (/Firefox\//.test(ua)) return "Firefox";
    if (/CriOS\//.test(ua) || /Chrome\//.test(ua)) return "Chrome";
    if (/Safari\//.test(ua)) return "Safari";
    return "Other";
  }

  async function markInstalled() {
    if (markingPromise) return markingPromise;
    markingPromise = (async function () {
      const account = window.StudyLabAccount;
      if (!account?.ready || !account?.client) return;
      await account.ready;
      const user = account.getUser?.();
      if (!user?.id) return;

      const { error } = await account.client
        .from("studylab_profiles")
        .update({
          pwa_installed: "Yes",
          updated_at: new Date().toISOString()
        })
        .eq("id", user.id);

      if (error) throw error;
    })().catch(error => {
      console.warn("StudyLab PWA installation status:", error);
    }).finally(() => {
      markingPromise = null;
    });
    return markingPromise;
  }

  function hideInstallButton() {
    button.hidden = true;
    button.setAttribute("aria-hidden", "true");
  }

  function showInstallHelp() {
    const platform = getPlatform();
    const browser = getBrowser();
    let intro = "Install StudyLab from your browser menu. The installed app stays online and receives updates from the StudyLab website.";
    let steps = [];

    if (platform === "iOS") {
      intro = "On iPhone or iPad, add StudyLab to your Home Screen using Safari.";
      steps = ["Open this page in Safari.", "Tap the Share button.", "Choose “Add to Home Screen”.", "Tap Add. StudyLab will appear on your Home Screen."];
    } else if (platform === "macOS" && browser === "Safari") {
      intro = "Safari can add StudyLab to your Mac Dock as a web app.";
      steps = ["Open StudyLab in Safari.", "Choose File in the menu bar.", "Select “Add to Dock”.", "Confirm the app name and choose Add."];
    } else if (browser === "Edge") {
      steps = ["Open the Edge menu (⋯).", "Choose Apps, then “Install this site as an app”.", "Confirm Install."];
    } else if (browser === "Chrome") {
      steps = ["Open the Chrome menu (⋮).", "Choose “Install StudyLab” or “Cast, save, and share” → “Install page as app”.", "Confirm Install."];
    } else if (browser === "Safari") {
      steps = ["Open StudyLab in Safari.", "Choose File → “Add to Dock” if available.", "Confirm the installation."];
    } else {
      intro = "This browser may not support installing websites as desktop apps. Open StudyLab in the latest Chrome or Microsoft Edge to install it.";
      steps = ["Copy the StudyLab website address.", "Open it in Chrome or Microsoft Edge.", "Use the browser’s Install option in the address bar or menu."];
    }

    if (dialog && typeof dialog.showModal === "function") {
      if (dialog.open) return;
      dialogText.textContent = intro;
      dialogSteps.replaceChildren();
      steps.forEach(step => {
        const item = document.createElement("li");
        item.textContent = step;
        dialogSteps.appendChild(item);
      });
      dialog.showModal();
    } else {
      window.alert(intro + "\n\n" + steps.map((step, index) => (index + 1) + ". " + step).join("\n"));
    }
  }

  async function requestInstall() {
    if (installBusy || installedHere || isStandalone()) return;
    if (!deferredPrompt) {
      showInstallHelp();
      return;
    }
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    delete button.dataset.nativePrompt;
    installBusy = true;
    try {
      // Invoke directly in the user's click handler, before any await.
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === "accepted") {
        // The appinstalled event is the confirmed installation signal.
        // Avoid promoting again while the browser finishes installing.
        remember({ dismissedAt: Date.now() });
      }
    } catch (error) {
      console.warn("StudyLab PWA install prompt:", error);
      if (!installedHere) showInstallHelp();
    } finally {
      installBusy = false;
    }
  }
  button.addEventListener("click", requestInstall);

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    // A new browser installation offer can indicate a previous uninstall.
    installedHere = false;
    if (localState.installed) remember({ installed: false });
    button.hidden = false;
    button.removeAttribute("aria-hidden");
    button.dataset.nativePrompt = "available";
  });

  window.addEventListener("appinstalled", function () {
    installedHere = true;
    deferredPrompt = null;
    remember({ installed: true });
    confirmPromotionInstall();
    markInstalled();
    hideInstallButton();
  });

  if (isStandalone()) {
    installedHere = true;
    remember({ installed: true });
    Promise.resolve(window.StudyLabAccount?.startup).then(confirmPromotionInstall).catch(()=>{});
    hideInstallButton();
    markInstalled();
  }

  if (closeButton && dialog) {
    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
  }


  // A non-modal Home-only promotion. Reuses the original installation button,
  // browser event and platform-specific help; never triggers installation by itself.
  function mountPromotion() {
    if (window.top !== window || !/^\/(?:index(?:\.html)?)?\/?$/i.test(location.pathname) || isStandalone()) return;
    const DAY = 86400000;
    const defaults = { enabled: true, delay_seconds: 15, cooldown_days: 7, audience: "all" };
    let settings = defaults;
    let entered = false, configured = false, enteredAt = 0, shown = false, stopped = false;
    let box = null, observer = null, timer = 0, checking = false, queued = false;
    let activeSession = false, sampledAt = 0, sampledUser = "";
    let account = window.StudyLabAccount;

    function hide() { if (box) box.hidden = true; }
    function stop() {
      stopped = true; hide(); clearTimeout(timer); observer?.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("focusin", schedule);
      document.removeEventListener("focusout", schedule);
      window.removeEventListener("hashchange", schedule);
      window.removeEventListener("studylab:layout-change", schedule);
      window.removeEventListener("studylab-home-entered", enter);
      window.removeEventListener("beforeinstallprompt", schedule);
      window.removeEventListener("appinstalled", stop);
    }
    function schedule() {
      if (stopped || !entered || !configured) return;
      if (queued) return;
      queued = true;
      setTimeout(() => { queued = false; void evaluate(); }, 100);
    }
    function eligiblePlatform() {
      // On Chromium, no event may mean the app is already installed or the
      // browser has chosen not to offer installation. Do not guess.
      return !!deferredPrompt || getPlatform() === "iOS" ||
        (getPlatform() === "macOS" && getBrowser() === "Safari");
    }
    function visible(selector) {
      return Array.from(document.querySelectorAll(selector)).some(el =>
        !el.hidden && el.getClientRects().length > 0 &&
        getComputedStyle(el).visibility !== "hidden");
    }
    function safeHome() {
      const root = document.documentElement;
      if (document.hidden || window.StudyLabBanned ||
          root.dataset.slPhoneMounting !== undefined ||
          root.dataset.slPhoneAwayMini !== undefined) return false;
      const gateway = document.getElementById("studylab-auth-gateway");
      if (gateway && !gateway.hidden) return false;
      if (root.dataset.slPhone && root.dataset.slPhoneView !== "home") return false;
      if (location.hash && !["#home", "#overview"].includes(location.hash)) return false;
      if (visible('dialog[open],.slpopup-toast,.sl-pv-dialog:not([hidden]),.sl-plus-dialog:not([hidden]),[aria-modal="true"],.sl-mini-timer-panel:not([hidden]),.sl-phone-away-mini:not([hidden])')) return false;
      if (document.activeElement?.matches("input,textarea,select,[contenteditable=true]")) return false;
      return true;
    }
    function audienceAllowed(user) {
      const guest = !user || user.is_anonymous === true;
      return settings.audience === "all" ||
        (settings.audience === "guest" && guest) ||
        (settings.audience === "registered" && !guest);
    }
    function cooldownActive() {
      if (!Number.isFinite(localState.dismissedAt)) return false;
      return settings.cooldown_days === 0 ||
        Date.now() - localState.dismissedAt < settings.cooldown_days * DAY;
    }
    function dismiss() {
      remember({ dismissedAt: Date.now() });
      stop();
    }
    function mountBox() {
      const node = document.createElement("aside");
      node.className = "sl-pwa-promotion";
      node.hidden = true;
      node.setAttribute("aria-label", "Install StudyLab");
      const title = document.createElement("strong");
      title.textContent = "Install StudyLab";
      const logo = document.createElement("img");
      logo.src = "/assets/icon/studylab-192.png";
      logo.alt = "";
      logo.width = 44; logo.height = 44;
      const heading = document.createElement("div");
      heading.className = "sl-pwa-promotion-heading";
      const text = document.createElement("div");
      const subtitle = document.createElement("span");
      subtitle.textContent = "Your study space, one tap away.";
      text.append(title, subtitle);
      const close = document.createElement("button");
      close.type = "button"; close.className = "sl-pwa-promotion-close";
      close.textContent = "×"; close.setAttribute("aria-label", "Dismiss installation suggestion");
      close.addEventListener("click", dismiss);
      heading.append(logo, text, close);
      const message = document.createElement("p");
      message.textContent = "Quick access, full-screen studying and automatic updates. No app store needed.";
      const install = document.createElement("button");
      install.type = "button"; install.className = "sl-pwa-promotion-install";
      install.textContent = "Download StudyLab";
      install.addEventListener("click", () => {
        remember({ dismissedAt: Date.now(), clickedAt:Date.now(), clickedBy:account?.getUser?.()?.id || null });
        trackPromotion("click");
        stop();
        // Keep the browser's trusted click activation for the native prompt.
        void requestInstall();
      });
      const later = document.createElement("button");
      later.type = "button"; later.className = "sl-pwa-promotion-later";
      later.textContent = "Maybe later";
      later.addEventListener("click", dismiss);
      node.append(heading, message, install, later);
      document.body.append(node);
      return node;
    }
    async function evaluate() {
      if (stopped || !entered || !configured || checking) return;
      if (installedHere || isStandalone()) { stop(); return; }
      const user = account?.getUser?.();
      if (!user?.id || !settings.enabled || !audienceAllowed(user) || cooldownActive() ||
          (localState.installed && !deferredPrompt) || !eligiblePlatform() || !safeHome()) {
        hide(); return;
      }
      const wait = settings.delay_seconds * 1000 - (Date.now() - enteredAt);
      if (wait > 0) { clearTimeout(timer); timer = setTimeout(schedule, wait); return; }
      if (user?.id && !user.is_anonymous) {
        // Reuse the existing session state source, with at most one read per
        // minute. No promotion if we cannot establish that the timer is idle.
        if (sampledUser !== user.id || Date.now() - sampledAt >= 60000) {
          checking = true; hide();
          const uid = user.id;
          try {
            const result = await account.client.from("study_room_live")
              .select("session_active").eq("user_id", uid).maybeSingle();
            activeSession = !!result.error || !!result.data?.session_active;
          } catch (_) { activeSession = true; }
          finally { checking = false; sampledUser = uid; sampledAt = Date.now(); }
          schedule(); return;
        }
        if (activeSession) { hide(); clearTimeout(timer); timer = setTimeout(schedule, 60000); return; }
      }
      if (!box) box = mountBox();
      if (!safeHome()) { hide(); return; }
      if (!shown) { shown = true; box.hidden = false; trackPromotion("impression"); }
      else if (box.hidden) box.hidden = false;
      if (user?.id && !user.is_anonymous) { clearTimeout(timer); timer=setTimeout(schedule,60000); }
    }
    async function enter() {
      if (entered || stopped) return;
      try { await window.StudyLabBanGuardReady; } catch (_) { return; }
      if (entered || stopped) return;
      if (window.StudyLabBanned || !account?.getUser?.()?.id ||
          (document.getElementById("studylab-auth-gateway") && !document.getElementById("studylab-auth-gateway").hidden)) return;
      entered = true; enteredAt = Date.now();
      // Fail closed until the configuration migration is installed.
      try {
        const result = await account.client.rpc("studylab_pwa_promotion_settings");
        if (!result.error && result.data && typeof result.data.enabled === "boolean") {
          const s = result.data;
          settings = {
            enabled: s.enabled,
            delay_seconds: [5,15,30,60].includes(s.delay_seconds) ? s.delay_seconds : 15,
            cooldown_days: [0,1,3,7].includes(s.cooldown_days) ? s.cooldown_days : 7,
            audience: ["all","guest","registered"].includes(s.audience) ? s.audience : "all"
          };
        } else {
          // If live configuration cannot be read, do not risk showing a disabled promotion.
          settings = { ...defaults, enabled: false };
        }
      } catch (_) { settings = { ...defaults, enabled: false }; }
      if (stopped) return;
      configured = true;
      if (!settings.enabled || cooldownActive()) { stop(); return; }
      observer = new MutationObserver(records => {
        if (records.some(r => !box || (r.target !== box && !box.contains(r.target)))) schedule();
      });
      observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden","open","aria-modal"]});
      observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-sl-phone","data-sl-phone-view","data-sl-phone-mounting","data-sl-phone-away-mini"]});
      schedule();
    }
    window.addEventListener("studylab-home-entered", enter);
    window.addEventListener("beforeinstallprompt", schedule);
    window.addEventListener("appinstalled", stop);
    window.addEventListener("hashchange", schedule);
    window.addEventListener("studylab:layout-change", schedule);
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("focusin", schedule);
    document.addEventListener("focusout", schedule);
    window.addEventListener("pagehide", stop, {once:true});
    Promise.resolve(account?.startup).then(() => Promise.resolve(window.StudyLabBanGuardReady)).then(enter).catch(() => {});
  }
  mountPromotion();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/service-worker.js?v=1.0.2", {
        scope: "/",
        updateViaCache: "none"
      }).catch(error => {
        console.warn("StudyLab PWA service worker registration:", error);
      });
    }, { once: true });
  }
})();
