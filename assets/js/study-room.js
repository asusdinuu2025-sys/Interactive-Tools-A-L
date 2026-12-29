/* StudyLab Live Study Room — desktop presentation controller.
   Existing scripts remain authoritative for themes, sessions, attendance,
   leaderboard data, the floating timer, music and phone navigation. */
(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  if (!body || !body.classList.contains("study-room-page")) return;

  // The phone shell is mounted and controlled by studylab-phone.js.
  // Do not bind desktop navigation or rearrange its timer DOM.
  if (root.hasAttribute("data-sl-phone") || window.matchMedia("(max-width: 760px)").matches) return;

  const $ = (id) => document.getElementById(id);
  const CIRCUMFERENCE = 326.7;

  function initNavigation() {
    const links = Array.from(document.querySelectorAll(".sl-room-nav .sl-nav-link[data-room-nav]"));
    if (!links.length) return;

    const setActive = (activeLink) => {
      links.forEach((link) => {
        const active = link === activeLink;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };

    const syncFromHash = () => {
      const match = links.find((link) => link.getAttribute("href") === window.location.hash);
      if (match) setActive(match);
      else if (!window.location.hash) setActive(links.find((link) => link.dataset.roomNav === "timer") || links[0]);
    };

    links.forEach((link) => {
      link.addEventListener("click", () => setActive(link));
    });
    window.addEventListener("hashchange", syncFromHash);
    syncFromHash();

    if ("IntersectionObserver" in window) {
      const ids = ["timerSection", "slLocalStudyAnalytics", "leaderboardSection", "slPreparationPanel", "slStreakPanel"];
      const observer = new IntersectionObserver((entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const link = links.find((item) => item.getAttribute("href") === "#" + visible.target.id);
        if (link) setActive(link);
      }, { rootMargin: "-18% 0px -62% 0px", threshold: [0, 0.15, 0.35, 0.6] });

      ids.forEach((id) => {
        const section = $(id);
        if (section) observer.observe(section);
      });
    }
  }

  function initTimerProgressRing() {
    const sessionPanel = $("sessionPanel");
    const timer = $("sessionTimer");
    const goalBar = $("goalProgressBar");
    const label = $("sessionLabel");
    if (!sessionPanel || !timer || $("slrArcProgress")) return;

    const wrap = document.createElement("div");
    wrap.className = "slr-arc-wrap";
    wrap.innerHTML = `<svg class="slr-arc-svg" viewBox="0 0 120 120" aria-hidden="true">
      <circle class="slr-arc-track" cx="60" cy="60" r="52"></circle>
      <circle id="slrArcProgress" class="slr-arc-progress" cx="60" cy="60" r="52"
        stroke-dasharray="${CIRCUMFERENCE}" stroke-dashoffset="${CIRCUMFERENCE}"></circle>
    </svg>`;

    const content = document.createElement("div");
    content.className = "slr-arc-content";
    content.appendChild(timer);
    if (label) content.appendChild(label);
    wrap.appendChild(content);
    sessionPanel.insertBefore(wrap, sessionPanel.firstChild);

    const arc = $("slrArcProgress");
    const sync = () => {
      if (!goalBar || !arc) return;
      const percentage = Math.max(0, Math.min(100, parseFloat(goalBar.style.width) || 0));
      arc.setAttribute("stroke-dashoffset", String(CIRCUMFERENCE * (1 - percentage / 100)));
    };
    sync();
    if (goalBar && "MutationObserver" in window) {
      new MutationObserver(sync).observe(goalBar, {
        attributes: true,
        attributeFilter: ["style"]
      });
    }
  }

  initNavigation();
  initTimerProgressRing();
})();
