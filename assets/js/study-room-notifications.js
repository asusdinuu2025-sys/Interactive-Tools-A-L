/* StudyLab device notifications for Study Room target and Pomodoro events. */
(() => {
  "use strict";
  const root = document.querySelector("#timerSection");
  if (!root || root.dataset.slDeviceNotificationsReady === "true") return;
  root.dataset.slDeviceNotificationsReady = "true";

  const api = window.StudyRoomTimer;
  const ENABLE_KEY = "studylab:study-room-device-notifications:v1";
  const SOUND_KEY = "studylab:study-room-timer-sound:v1";
  const SUPABASE_URL = window.STUDYLAB_SUPABASE_URL || "https://zpvatyxdbshjuqgtexzw.supabase.co";
  let audioContext = null;
  let lastTargetReachedAt = null;
  let lastPomodoroPhase = null;
  let toastHost = null;
  let pushEnabled = localStorage.getItem(ENABLE_KEY) === "on";

  const enabled = () => pushEnabled && localStorage.getItem(ENABLE_KEY) === "on";
  const soundEnabled = () => localStorage.getItem(SOUND_KEY) !== "off";

  function ensureAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      if (!audioContext) audioContext = new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
      return audioContext;
    } catch (_) { return null; }
  }

  function playSound() {
    if (!soundEnabled()) return;
    const context = ensureAudio();
    if (!context) return;
    const schedule = () => {
      if (!soundEnabled() || context.state !== "running") return;
      try {
        const now = context.currentTime;
        [784, 988].forEach((frequency, index) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          const start = now + index * 0.12;
          oscillator.type = "sine";
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.035, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(start);
          oscillator.stop(start + 0.18);
        });
      } catch (_) {}
    };
    if (context.state === "running") schedule();
    else context.resume().then(schedule).catch(() => {});
  }

  function showToast(title, body) {
    if (!toastHost) {
      toastHost = document.createElement("div");
      toastHost.className = "sl-device-notification-host";
      toastHost.setAttribute("aria-live", "polite");
      toastHost.setAttribute("aria-atomic", "false");
      document.body.append(toastHost);
    }
    const toast = document.createElement("div");
    toast.className = "sl-device-notification";
    const heading = document.createElement("strong");
    heading.textContent = title;
    const message = document.createElement("span");
    message.textContent = body;
    const close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Dismiss notification");
    close.textContent = "×";
    close.addEventListener("click", () => toast.remove());
    toast.append(heading, message, close);
    toastHost.append(toast);
    window.setTimeout(() => toast.remove(), 6500);
  }

  function announce(title, body, withSound = true) {
    showToast(title, body);
    if (withSound) playSound();
  }

  function decodeVapidKey(value) {
    const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
    return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
  }

  async function waitForClient() {
    for (let attempt = 0; attempt < 40; attempt++) {
      const client = api?.getClient?.();
      const userId = api?.getUserId?.();
      if (client && userId) return { client, userId };
      await new Promise(resolve => window.setTimeout(resolve, 250));
    }
    throw new Error("Study Room account is still connecting. Try again in a moment.");
  }

  async function getRegistration() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw new Error("This browser does not support device push notifications.");
    }
    await navigator.serviceWorker.register("/service-worker.js");
    return navigator.serviceWorker.ready;
  }

  async function enableDeviceNotifications() {
    if (!("Notification" in window)) throw new Error("This browser does not support notifications.");
    const permissionRequest = Notification.permission === "default"
      ? Notification.requestPermission()
      : Promise.resolve(Notification.permission);
    const permission = await permissionRequest;
    if (permission !== "granted") {
      throw new Error(permission === "denied"
        ? "Notifications are blocked in browser or device settings."
        : "Notification permission was not granted.");
    }

    const { client, userId } = await waitForClient();
    const { data: config, error: configError } = await client.functions.invoke("study-room-push-config");
    if (configError) throw configError;
    if (!config?.configured || !config?.publicKey) {
      throw new Error("Device notifications are not configured on the StudyLab server yet.");
    }

    const registration = await getRegistration();
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidKey(config.publicKey)
      });
    }
    const serialized = subscription.toJSON();
    const { error } = await client.from("study_room_notification_subscriptions").upsert({
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh: serialized.keys?.p256dh,
      auth: serialized.keys?.auth,
      expiration_time: subscription.expirationTime
    }, { onConflict: "endpoint" });
    if (error) throw error;

    pushEnabled = true;
    localStorage.setItem(ENABLE_KEY, "on");
    updateControls();
    showToast("Device notifications enabled", "StudyLab can now alert this device about target and Pomodoro events.");
  }

  async function disableDeviceNotifications() {
    const { client, userId } = await waitForClient();
    const registration = await getRegistration();
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await client.from("study_room_notification_subscriptions")
        .delete().eq("endpoint", subscription.endpoint).eq("user_id", userId);
      await subscription.unsubscribe();
    }
    pushEnabled = false;
    localStorage.setItem(ENABLE_KEY, "off");
    updateControls();
    showToast("Device notifications disabled", "This browser will no longer receive StudyLab push alerts.");
  }

  function updateControls() {
    const toggle = document.querySelector(".sl-device-notification-toggle");
    if (toggle) {
      toggle.textContent = enabled() ? "Device alerts on" : "Enable device alerts";
      toggle.setAttribute("aria-pressed", String(enabled()));
    }
    const status = document.querySelector(".sl-device-notification-status");
    if (status) status.textContent = enabled()
      ? "This device is subscribed to StudyLab alerts."
      : "Get device notifications when your target or Pomodoro phase finishes.";
  }

  function mountControls() {
    const top = root.querySelector(".sl-study-mode-top");
    if (!top || top.querySelector(".sl-device-notification-toggle")) return;
    const wrap = document.createElement("div");
    wrap.className = "sl-device-notification-controls";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "sl-device-notification-toggle";
    toggle.addEventListener("click", async () => {
      toggle.disabled = true;
      try {
        if (enabled()) await disableDeviceNotifications();
        else await enableDeviceNotifications();
      } catch (error) {
        showToast("Notification setup", error?.message || "Could not update notification settings.");
      } finally {
        toggle.disabled = false;
        updateControls();
      }
    });
    const test = document.createElement("button");
    test.type = "button";
    test.className = "sl-device-notification-test";
    test.textContent = "Test sound";
    test.addEventListener("click", () => {
      ensureAudio();
      playSound();
      showToast("Sound test", "If you heard the short chime, notification audio is working.");
    });
    const status = document.createElement("p");
    status.className = "sl-device-notification-status";
    wrap.append(toggle, test, status);
    top.insertAdjacentElement("afterend", wrap);
    updateControls();
  }

  function onPomodoroTransition(event) {
    if (enabled()) return; // The server push path handles subscribed devices.
    const { from, to } = event.detail || {};
    if (from === "focus" && to === "break") {
      showToast("Focus complete. Break started", "Take a 5-minute break.");
    } else if (from === "break" && to === "focus") {
      showToast("Break finished. Back to focus", "Your next 25-minute focus session has started.");
    } else if (from === "focus" && to === "complete") {
      showToast("Pomodoro complete", "You finished all your selected focus cycles.");
    } else if ((from === "idle" || from === "complete" || from === "stopped") && to === "focus") {
      announce("Focus session started", "Your 25-minute focus session has begun.");
    }
  }

  function onMemberState(event) {
    const reachedAt = event.detail?.session_target_reached_at || null;
    if (!reachedAt || reachedAt === lastTargetReachedAt) return;
    if (lastTargetReachedAt === null) {
      lastTargetReachedAt = reachedAt;
      return;
    }
    lastTargetReachedAt = reachedAt;
    if (!enabled()) announce("Daily study target reached", "You completed your selected Study Room target.");
  }

  document.addEventListener("pointerdown", ensureAudio, { capture: true, once: true });
  document.addEventListener("keydown", ensureAudio, { capture: true, once: true });
  window.addEventListener("studylab:study-room-pomodoro-transition", onPomodoroTransition);
  window.addEventListener("studylab:study-room-member-state", onMemberState);
  window.addEventListener("studylab:study-room-notification-sound", () => {
    if (!enabled()) playSound();
  });
  navigator.serviceWorker?.addEventListener("message", event => {
    if (event.data?.type !== "STUDYLAB_PUSH_NOTIFICATION") return;
    const payload = event.data.payload || {};
    announce(payload.title || "StudyLab", payload.body || "You have a Study Room update.");
  });

  const style = document.createElement("style");
  style.textContent = `
    .sl-device-notification-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 12px}
    .sl-device-notification-toggle,.sl-device-notification-test{border:1px solid rgba(120,190,220,.22);border-radius:999px;padding:8px 12px;background:rgba(70,140,180,.09);color:inherit;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer}
    .sl-device-notification-toggle[aria-pressed="true"]{background:rgba(40,190,145,.14);border-color:rgba(70,220,175,.35)}
    .sl-device-notification-status{flex-basis:100%;margin:0;color:var(--text-muted);font-size:.73rem;line-height:1.45}
    .sl-device-notification-host{position:fixed;z-index:10050;top:calc(14px + env(safe-area-inset-top));right:14px;display:grid;gap:9px;width:min(360px,calc(100vw - 28px));pointer-events:none}
    .sl-device-notification{position:relative;display:grid;gap:4px;padding:13px 40px 13px 15px;border:1px solid rgba(105,205,220,.28);border-radius:15px;background:rgba(13,25,42,.94);color:#f5fbff;box-shadow:0 12px 38px rgba(0,0,0,.28);backdrop-filter:blur(16px);pointer-events:auto;animation:slDeviceToastIn .2s ease-out}
    .sl-device-notification strong{font-size:.85rem}.sl-device-notification span{font-size:.78rem;line-height:1.45;opacity:.82}
    .sl-device-notification button{position:absolute;right:10px;top:8px;border:0;background:transparent;color:inherit;font-size:1.2rem;cursor:pointer}
    @keyframes slDeviceToastIn{from{opacity:0;transform:translateY(-7px)}to{opacity:1;transform:translateY(0)}}
    @media(prefers-reduced-motion:reduce){.sl-device-notification{animation:none}}
    html[data-theme="light"] .sl-device-notification{background:rgba(248,252,255,.97);color:#17283b;border-color:rgba(75,130,170,.2)}
  `;
  document.head.append(style);
  mountControls();
  if (api?.getMember?.()?.session_target_reached_at) {
    lastTargetReachedAt = api.getMember().session_target_reached_at;
  }
  if (api?.getPomodoroState) {
    const state = api.getPomodoroState();
    lastPomodoroPhase = state?.phase || null;
  }
})();
