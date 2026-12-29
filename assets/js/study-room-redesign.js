/* Rebuild the visible Study Room shell around the existing live feature nodes. */
(function () {
  "use strict";

  const page = document.querySelector(".room-page");
  const sourceLayout = page?.querySelector(".room-layout");
  if (!page || !sourceLayout || document.getElementById("slRoomReferenceShell")) return;

  const shell = document.createElement("div");
  shell.className = "sl-room-reference-shell";
  shell.id = "slRoomReferenceShell";
  shell.innerHTML = `
    <div class="sl-ref-doodles" aria-hidden="true">
      <svg viewBox="0 0 1200 900" preserveAspectRatio="none">
        <text x="6%" y="18%">∫ f(x) dx</text>
        <text x="72%" y="16%">∑ F = ma</text>
        <text x="84%" y="54%">E = mc²</text>
        <text x="12%" y="76%">a² + b² = c²</text>
        <text x="68%" y="84%">lim x→0</text>
        <circle cx="88%" cy="28%" r="64"></circle>
        <circle cx="14%" cy="42%" r="48" stroke-dasharray="6 6"></circle>
      </svg>
    </div>
    <nav class="sl-ref-rail" aria-label="Study Room views">
      <a class="rail-item rail-home" href="index.html" aria-label="Return to StudyLab Home">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m3 10.5 9-7.5 9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/></svg><span>Home</span>
      </a>
      <button class="rail-item active" type="button" data-view-target="timer" aria-controls="view-timer" aria-pressed="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg><span>Timer</span>
      </button>
      <button class="rail-item" type="button" data-view-target="tracker" aria-controls="view-tracker" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M4 19h16M7 16V9m5 7V5m5 11v-4"/></svg><span>Tracker</span>
      </button>
      <button class="rail-item" type="button" data-view-target="ranks" aria-controls="view-ranks" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M8 21h8m-4-4v4m-5-9V4h10v8a5 5 0 0 1-10 0Zm10-6h3a2 2 0 0 1-2 4h-1M7 6H4a2 2 0 0 0 2 4h1"/></svg><span>Ranks</span>
      </button>
      <button class="rail-item" type="button" data-view-target="prep" aria-controls="view-prep" aria-pressed="false" hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m12 3-8 18h3.2l1.6-4h6.4l1.6 4H20zM10 14l2-5.2 2 5.2z"/></svg><span>3A Prep</span>
      </button>
      <button class="rail-item" type="button" data-view-target="progress" aria-controls="view-progress" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="m12 3 2.6 5.6L20 11l-5.4 2.4L12 19l-2.6-5.6L4 11l5.4-2.4z"/></svg><span>Progress</span>
      </button>
    </nav>`;
  document.body.insertBefore(shell, page);
  page.classList.add("sl-ref-main");

  const header = document.createElement("header");
  header.className = "sl-ref-header";
  header.innerHTML = `
    <div class="sl-ref-header-left">
      <div class="sl-ref-leave-slot"></div>
      <div class="sl-ref-brand"></div>
    </div>
    <div class="sl-ref-metric-slot"></div>
    <div class="sl-ref-controls"></div>`;
  page.insertBefore(header, page.firstChild);

  const oldHeader = document.querySelector(".room-site-header");
  const leaveLink = oldHeader?.querySelector(".room-back");
  if (leaveLink) {
    leaveLink.className = "sl-btn sl-ref-leave";
    leaveLink.title = "Leave Study Room";
    leaveLink.setAttribute("aria-label", "Leave Study Room");
    leaveLink.innerHTML = '<svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10M10 12h11m-4-4 4 4-4 4"/></svg><span class="sl-ref-leave-text">Leave</span>';
    header.querySelector(".sl-ref-leave-slot").append(leaveLink);
  }
  oldHeader?.remove();

  const top = page.querySelector(".room-top");
  const brand = top?.querySelector("h1")?.parentElement;
  if (brand) {
    const brandSlot = header.querySelector(".sl-ref-brand");
    brandSlot.innerHTML = `
      <div class="sl-ref-brand-lockup">
        <span class="sl-ref-brand-mark" aria-hidden="true">SL</span>
        <span class="sl-ref-brand-copy"><strong>Live Study Room</strong><small><i class="pulse-dot"></i> Shared session</small></span>
      </div>`;
    brand.remove();
  }
  const controls = top?.querySelector(".room-dashboard-controls");
  if (controls) header.querySelector(".sl-ref-controls").append(...controls.children);
  const controlSlot = header.querySelector(".sl-ref-controls");
  const themeSelect = document.createElement("select");
  themeSelect.id = "themeSelect";
  themeSelect.className = "sl-btn sl-ref-theme-select";
  themeSelect.setAttribute("aria-label", "Room theme");
  themeSelect.innerHTML = `
    <option value="charcoal">Charcoal</option><option value="mint">Mint</option>
    <option value="midnight">Midnight Blue</option><option value="pinky">Pinky</option>
    <option value="forest">Forest Green</option><option value="lavender">Lavender</option>
    <option value="sand">Warm Sand</option><option value="ocean">Ocean</option>`;
  const themeTrigger = controlSlot.querySelector(".room-appearance-trigger");
  const themeMenu = controlSlot.querySelector(".room-appearance-menu");
  const themeOptions = [...(themeMenu?.querySelectorAll("[data-room-theme-choice]") || [])];
  const normalizeTheme = value => ({ "midnight-blue":"midnight", "forest-green":"forest", "warm-sand":"sand" }[value] || value || "charcoal");
  themeSelect.value = normalizeTheme(document.body.dataset.roomTheme);
  themeSelect.addEventListener("change", () => {
    themeOptions.find(option => normalizeTheme(option.dataset.roomThemeChoice) === themeSelect.value)?.click();
  });
  themeOptions.forEach(option => {
    const observer = new MutationObserver(() => {
      if (option.getAttribute("aria-checked") === "true") themeSelect.value = normalizeTheme(option.dataset.roomThemeChoice);
    });
    observer.observe(option, { attributes: true, attributeFilter: ["aria-checked"] });
  });
  if (themeTrigger) themeTrigger.hidden = true;
  if (themeMenu) themeMenu.hidden = true;
  if (themeTrigger) themeTrigger.parentElement?.append(themeSelect);
  const stats = page.querySelector(".room-stats");
  if (stats) {
    stats.classList.add("sl-ref-metrics");
    const referenceLabels = ["Studying now", "This week", "Room status", "Weekly rank"];
    [...stats.querySelectorAll(".room-stat")].forEach((item, index) => {
      const label = item.querySelector("span");
      if (label && referenceLabels[index]) label.textContent = referenceLabels[index];
    });
    header.querySelector(".sl-ref-metric-slot").append(stats);
  }
  top?.remove();
  page.querySelector(".room-hero")?.remove();

  const musicTrigger = document.getElementById("slRoomMusicTrigger");
  if (musicTrigger) {
    musicTrigger.className = "sl-btn sl-btn-primary sl-ref-music";
    musicTrigger.innerHTML = '<svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg><span>Music</span>';
    header.querySelector(".sl-ref-controls").append(musicTrigger);
  }
  const liveLabel = document.getElementById("roomLiveLabel");
  if (liveLabel) liveLabel.hidden = true;
  const modeControl = header.querySelector(".room-mode-control");
  if (modeControl) {
    modeControl.id = "modeSwitchGroup";
    modeControl.className = "sl-ref-mode-group";
    modeControl.querySelector(".room-mode-label")?.remove();
    modeControl.querySelectorAll(".room-mode-option").forEach(button => {
      button.className = "mode-btn";
      button.dataset.modeChoice = button.dataset.roomModeChoice;
      button.textContent = button.dataset.modeChoice[0].toUpperCase() + button.dataset.modeChoice.slice(1);
      button.classList.toggle("active", button.getAttribute("aria-pressed") === "true");
    });
  }
  const doodles = header.querySelector("#roomDoodlesToggle");
  if (doodles) {
    doodles.className = "sl-btn sl-ref-doodles";
    doodles.title = "Toggle background doodles";
    doodles.setAttribute("aria-label", "Toggle background doodles");
    doodles.innerHTML = '<span>Doodles:</span> <strong id="doodlesLabel"></strong>';
    const label = doodles.querySelector("#doodlesLabel");
    const syncDoodlesLabel = () => { if (label) label.textContent = document.body.dataset.roomDoodles === "off" ? "Off" : "On"; };
    syncDoodlesLabel();
    new MutationObserver(syncDoodlesLabel).observe(document.body, { attributes: true, attributeFilter: ["data-room-doodles"] });
  }

  const views = document.createElement("div");
  views.className = "sl-ref-views";
  views.innerHTML = `
    <section id="view-timer" class="sl-ref-view active" aria-label="Live study session">
      <div class="sl-ref-timer-grid">
        <div class="sl-ref-timer-slot"></div>
        <div class="sl-ref-timer-side">
          <div class="sl-ref-workspace"></div>
        </div>
      </div>
    </section>
    <section id="view-tracker" class="sl-ref-view" aria-label="Study tracker" hidden><div class="sl-ref-tracker-slot"></div></section>
    <section id="view-ranks" class="sl-ref-view" aria-label="Study leaderboard" hidden><div class="sl-ref-ranks-slot"></div></section>
    <section id="view-prep" class="sl-ref-view" aria-label="A/L preparation" hidden><div class="sl-ref-prep-slot"></div></section>
    <section id="view-progress" class="sl-ref-view" aria-label="Study progress and achievements" hidden><div class="sl-ref-progress-slot"></div></section>`;
  page.insertBefore(views, sourceLayout);

  const slots = {
    timer: views.querySelector(".sl-ref-timer-slot"),
    tracker: views.querySelector(".sl-ref-tracker-slot"),
    ranks: views.querySelector(".sl-ref-ranks-slot"),
    prep: views.querySelector(".sl-ref-prep-slot"),
    progress: views.querySelector(".sl-ref-progress-slot"),
    workspace: views.querySelector(".sl-ref-workspace")
  };
  function moveInto(id, target) {
    const node = document.getElementById(id);
    if (!node || !target || node.parentElement === target) return node;
    node.classList.add("sl-panel");
    target.append(node);
    return node;
  }

  moveInto("timerSection", slots.timer);
  moveInto("leaderboardSection", slots.ranks);

  // Keep the realtime script's stable IDs; only improve the visible wording.
  const actionLabels = [
    ["joinStudy", "Start session"],
    ["pauseStudy", "Take a break"],
    ["leaveStudy", "Finish session"]
  ];
  actionLabels.forEach(([id, label]) => {
    const button = document.getElementById(id);
    if (button) button.textContent = label;
  });
  const subjectLabel = document.querySelector('label[for="studySubject"]');
  if (subjectLabel) subjectLabel.textContent = "What are you studying?";
  const targetLabel = document.querySelector('label[for="targetHours"]');
  if (targetLabel) targetLabel.textContent = "Session target";
  const timerHeading = document.querySelector("#timerSection > .room-panel-head h2");
  if (timerHeading) {
    const icon = timerHeading.querySelector("img");
    timerHeading.textContent = "Your focus session";
    if (icon) timerHeading.prepend(icon);
  }
  const rankHeading = document.querySelector("#leaderboardSection > .room-panel-head h2");
  if (rankHeading) rankHeading.textContent = "Study rankings";
  sourceLayout.querySelector(".sl-room-nav")?.remove();
  sourceLayout.hidden = true;

  function placeAsyncPanels() {
    const analytics = moveInto("slLocalStudyAnalytics", slots.tracker);
    const streaks = moveInto("slStreakPanel", slots.progress);
    const preparation = moveInto("slPreparationPanel", slots.prep);
    const tasks = document.getElementById("slTasks")?.closest(".sl-card");
    if (tasks && !slots.workspace.contains(tasks)) {
      tasks.classList.add("sl-ref-workspace-card");
      slots.workspace.append(tasks);
    }
    const prepNavigation = shell.querySelector('[data-view-target="prep"]');
    if (prepNavigation) prepNavigation.hidden = !preparation;
    return Boolean(analytics || streaks || preparation);
  }
  placeAsyncPanels();
  const panelObserver = new MutationObserver(placeAsyncPanels);
  panelObserver.observe(page, { childList: true, subtree: true });
  window.addEventListener("pagehide", () => panelObserver.disconnect(), { once: true });

  const navButtons = [...shell.querySelectorAll("[data-view-target]")];
  const viewSections = [...views.querySelectorAll(".sl-ref-view")];
  function showView(name) {
    const target = viewSections.find(section => section.id === "view-" + name);
    if (!target) return;
    viewSections.forEach(section => {
      const active = section === target;
      section.hidden = !active;
      section.classList.toggle("active", active);
    });
    navButtons.forEach(button => {
      const active = button.dataset.viewTarget === name;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }
  navButtons.forEach(button => button.addEventListener("click", () => showView(button.dataset.viewTarget)));
  document.addEventListener("click", event => {
    const link = event.target instanceof window.Element
      ? event.target.closest('a[href^="#"]')
      : null;
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    const target = document.getElementById(id);
    const view = target?.closest(".sl-ref-view");
    if (view) showView(view.id.slice("view-".length));
  }, true);

  const footer = page.querySelector(".room-footer-note");
  if (footer) {
    footer.classList.add("sl-ref-footer");
    views.after(footer);
  }
})();
