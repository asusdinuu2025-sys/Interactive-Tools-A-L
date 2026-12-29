/* StudyLab Live Study Room — Complete Rebuilt UI Controller (v20261229-rebuild-v2)
   Repo path: assets/js/study-room.js
   Connects the rebuilt design-referencelive-study-room UI shell to ALL real repo IDs:
   - 8 room themes + Light / Dark / System mode (exact Charcoal/Mint accent rules)
   - Math-formula background doodles toggle (data-doodles="on"|"off")
   - Slim 64px left sidebar rail navigation + IntersectionObserver active sync
   - Live circular SVG arc progress ring synced to #goalProgressBar
   - Draggable Mini Timer synced to #sessionTimer, #joinStudy, #pauseStudy, #leaveStudy
   - Corner-docked floating utility panels (Mini Timer, Chat, Listen Music)
   - Escape closes all three floating panels cleanly
*/
(() => {
  "use strict";

  const THEME_KEY = "studylab-room-theme";
  const MODE_KEY = "studylab-room-mode";
  const DOODLES_KEY = "studylab-room-doodles";
  const CIRC = 326.7;

  const THEME_LABELS = {
    "charcoal": "Charcoal",
    "mint": "Mint",
    "midnight-blue": "Midnight Blue",
    "pinky": "Pinky",
    "forest-green": "Forest Green",
    "lavender": "Lavender",
    "warm-sand": "Warm Sand",
    "ocean": "Ocean"
  };

  const body = document.body;
  if (!body || !body.classList.contains("study-room-page")) return;

  const $ = (id) => document.getElementById(id);
  const sysDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  /* ===== 1. Mode (Light / Dark / System) ===== */
  function resolveMode(pref) {
    if (pref === "light" || pref === "dark") return pref;
    return sysDark && !sysDark.matches ? "light" : "dark";
  }

  function applyMode(pref, persist = true) {
    const clean = ["light", "dark", "system"].includes(pref) ? pref : "system";
    body.setAttribute("data-room-mode", resolveMode(clean));
    body.setAttribute("data-room-mode-pref", clean);
    document.querySelectorAll("[data-room-mode-choice]").forEach((btn) => {
      const selected = btn.getAttribute("data-room-mode-choice") === clean;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-pressed", String(selected));
    });
    if (persist) { try { localStorage.setItem(MODE_KEY, clean); } catch (_) {} }
  }

  /* ===== 2. Room Theme (8 palettes) ===== */
  function applyTheme(themeId, persist = true) {
    const valid = Object.prototype.hasOwnProperty.call(THEME_LABELS, themeId) ? themeId : "charcoal";
    body.setAttribute("data-room-theme", valid);
    const labelEl = $("roomAppearanceCurrent");
    if (labelEl) labelEl.textContent = THEME_LABELS[valid];
    document.querySelectorAll("[data-room-theme-choice]").forEach((btn) => {
      const selected = btn.getAttribute("data-room-theme-choice") === valid;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-checked", String(selected));
    });
    if (persist) { try { localStorage.setItem(THEME_KEY, valid); } catch (_) {} }
  }

  /* ===== 3. Doodles Toggle ===== */
  function applyDoodles(state, persist = true) {
    const on = state !== "off";
    body.setAttribute("data-doodles", on ? "on" : "off");
    const toggle = $("roomDoodlesToggle");
    if (toggle) {
      toggle.classList.toggle("is-selected", on);
      toggle.setAttribute("aria-pressed", String(on));
      toggle.setAttribute("aria-label", on ? "Doodles on. Hide background doodles" : "Doodles off. Show background doodles");
      const s = toggle.querySelector(".room-doodles-state");
      if (s) s.textContent = on ? "On" : "Off";
    }
    if (persist) { try { localStorage.setItem(DOODLES_KEY, on ? "on" : "off"); } catch (_) {} }
  }

  function initAppearance() {
    let t = "charcoal", m = "system", d = "on";
    try {
      t = localStorage.getItem(THEME_KEY) || "charcoal";
      m = localStorage.getItem(MODE_KEY) || "system";
      d = localStorage.getItem(DOODLES_KEY) || "on";
    } catch (_) {}
    applyTheme(t, false);
    applyMode(m, false);
    applyDoodles(d, false);

    if (sysDark && sysDark.addEventListener) {
      sysDark.addEventListener("change", () => {
        if ((body.getAttribute("data-room-mode-pref") || "system") === "system") applyMode("system", false);
      });
    }
    document.querySelectorAll("[data-room-mode-choice]").forEach((btn) => {
      btn.addEventListener("click", () => applyMode(btn.getAttribute("data-room-mode-choice")));
    });
    const trigger = $("roomAppearanceTrigger");
    const menu = $("roomAppearanceMenu");
    if (trigger && menu) {
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = menu.hidden;
        menu.hidden = !open;
        trigger.setAttribute("aria-expanded", String(open));
      });
      document.querySelectorAll("[data-room-theme-choice]").forEach((btn) => {
        btn.addEventListener("click", () => {
          applyTheme(btn.getAttribute("data-room-theme-choice"));
          menu.hidden = true;
          trigger.setAttribute("aria-expanded", "false");
        });
      });
      document.addEventListener("click", (e) => {
        if (!menu.hidden && !menu.contains(e.target) && !trigger.contains(e.target)) {
          menu.hidden = true;
          trigger.setAttribute("aria-expanded", "false");
        }
      });
    }
    const doodlesToggle = $("roomDoodlesToggle");
    if (doodlesToggle) {
      doodlesToggle.addEventListener("click", () => {
        applyDoodles(body.getAttribute("data-doodles") === "on" ? "off" : "on");
      });
    }
  }

  /* ===== 4. Left Rail Active View Sync ===== */
  function initNav() {
    const links = Array.from(document.querySelectorAll(".sl-nav-link[data-room-nav]"));
    links.forEach((link) => {
      link.addEventListener("click", () => {
        links.forEach((l) => l.classList.remove("active"));
        link.classList.add("active");
      });
    });
    if ("IntersectionObserver" in window) {
      const ids = ["timerSection", "slLocalStudyAnalytics", "leaderboardSection", "slPreparationPanel", "slStreakPanel"];
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const href = "#" + entry.target.id;
            links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === href));
          }
        });
      }, { rootMargin: "-22% 0px -65% 0px" });
      ids.forEach((id) => { const el = $(id); if (el) observer.observe(el); });
    }
  }

  /* ===== 5. Circular SVG Arc Timer Sync ===== */
  function initArcSync() {
    const sessionPanel = $("sessionPanel");
    const goalBar = $("goalProgressBar");
    if (!sessionPanel || $("slrArcProgress")) return;

    const timer = $("sessionTimer");
    const label = $("sessionLabel");
    if (!timer) return;

    const wrap = document.createElement("div");
    wrap.className = "slr-arc-wrap";
    wrap.innerHTML = `<svg class="slr-arc-svg" viewBox="0 0 120 120" aria-hidden="true">
      <circle class="slr-arc-track" cx="60" cy="60" r="52"></circle>
      <circle id="slrArcProgress" class="slr-arc-progress" cx="60" cy="60" r="52" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}"></circle>
    </svg>`;
    const inner = document.createElement("div");
    inner.style.cssText = "position:relative;z-index:2;text-align:center;padding:0 12px;";
    timer.parentNode.insertBefore(wrap, timer);
    inner.appendChild(timer);
    if (label) inner.appendChild(label);
    wrap.appendChild(inner);

    const arc = $("slrArcProgress");
    const syncArc = () => {
      if (!goalBar || !arc) return;
      const pct = Math.max(0, Math.min(100, parseFloat(goalBar.style.width) || 0));
      arc.setAttribute("stroke-dashoffset", String(CIRC * (1 - pct / 100)));
    };
    syncArc();
    if (goalBar && "MutationObserver" in window) {
      new MutationObserver(syncArc).observe(goalBar, { attributes: true, attributeFilter: ["style"] });
    }
  }

  /* ===== 6. Corner-Docked Floating Panels + Draggable Mini Timer + Escape ===== */
  function closeAllFloatingPanels() {
    ["slrMiniTimerPanel", "slrMusicDockPanel"].forEach((id) => {
      const p = $(id);
      if (p) p.hidden = true;
    });
    document.querySelectorAll("[data-slr-dock-toggle]").forEach((btn) => btn.setAttribute("aria-expanded", "false"));
    const musicTrigger = $("slRoomMusicTrigger");
    if (musicTrigger) musicTrigger.setAttribute("aria-expanded", "false");
    const chatClose = document.querySelector(".study-chat-close");
    const chatPanel = document.querySelector(".study-chat-panel.is-open, .study-chat-panel.open");
    if (chatClose && chatPanel) chatClose.click();
  }

  function makeDraggable(panel, handle) {
    if (!panel || !handle) return;
    let dragging = false, sx = 0, sy = 0, ol = 0, ot = 0;
    handle.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      dragging = true;
      const r = panel.getBoundingClientRect();
      panel.style.left = r.left + "px"; panel.style.top = r.top + "px";
      panel.style.right = "auto"; panel.style.bottom = "auto";
      sx = e.clientX; sy = e.clientY; ol = r.left; ot = r.top;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      panel.style.left = Math.max(8, Math.min(window.innerWidth - panel.offsetWidth - 8, ol + e.clientX - sx)) + "px";
      panel.style.top = Math.max(8, Math.min(window.innerHeight - panel.offsetHeight - 8, ot + e.clientY - sy)) + "px";
    });
    handle.addEventListener("pointerup", () => { dragging = false; });
    handle.addEventListener("pointercancel", () => { dragging = false; });
  }

  function initFloatingPanels() {
    document.querySelectorAll("[data-slr-dock-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-slr-dock-toggle");
        const p = $(id);
        if (!p) return;
        const open = p.hidden;
        p.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
      });
    });
    document.querySelectorAll("[data-slr-close-panel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-slr-close-panel");
        const p = $(id);
        if (p) p.hidden = true;
        const t = document.querySelector(`[data-slr-dock-toggle="${id}"]`);
        if (t) t.setAttribute("aria-expanded", "false");
      });
    });

    makeDraggable($("slrMiniTimerPanel"), $("slrMiniTimerDragHandle"));

    // Mirror main timer clock & proxy Start/Pause/End buttons
    const mainTimer = $("sessionTimer");
    const miniClock = $("slrMiniTimerClock");
    if (mainTimer && miniClock && "MutationObserver" in window) {
      const sync = () => { miniClock.textContent = mainTimer.textContent || "00:00:00"; };
      sync();
      new MutationObserver(sync).observe(mainTimer, { childList: true, characterData: true, subtree: true });
    }
    const miniStart = $("slrMiniStartPauseBtn");
    const miniEnd = $("slrMiniEndBtn");
    if (miniStart) {
      miniStart.addEventListener("click", () => {
        const joinBtn = $("joinStudy"), pauseBtn = $("pauseStudy");
        if (pauseBtn && !pauseBtn.disabled) pauseBtn.click();
        else if (joinBtn) joinBtn.click();
      });
    }
    if (miniEnd) {
      miniEnd.addEventListener("click", () => {
        const leaveBtn = $("leaveStudy");
        if (leaveBtn && !leaveBtn.disabled) leaveBtn.click();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeAllFloatingPanels();
        const menu = $("roomAppearanceMenu"), trigger = $("roomAppearanceTrigger");
        if (menu && !menu.hidden) { menu.hidden = true; if (trigger) trigger.setAttribute("aria-expanded", "false"); }
      }
    });
  }

  initAppearance();
  initNav();
  initArcSync();
  initFloatingPanels();
})();