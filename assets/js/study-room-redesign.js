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
  page.classList.add("sl-ref-main", "main-shell");

  const header = document.createElement("header");
  header.className = "sl-panel sticky top-3 z-30 px-3.5 py-2 mb-4 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5";
  header.innerHTML = `
    <div class="flex items-center gap-2.5 min-w-0">
      <button type="button" id="roomLeaveButton" class="sl-btn !px-2.5 !py-1.5 text-[11px]" title="Leave Study Room">
        <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10M10 12h11m-4-4 4 4-4 4"/></svg>
        <span class="hidden sm:inline">Leave</span>
      </button>
      <div class="flex items-center gap-2">
        <div class="w-7 h-7 rounded-lg flex items-center justify-center font-extrabold text-[11px] text-white" style="background: linear-gradient(135deg, var(--accent), var(--accent-2));">SL</div>
        <div>
          <div class="text-[13px] font-bold leading-tight">Live Study Room</div>
          <div class="text-[10px] leading-tight flex items-center gap-1" style="color: var(--muted);">
            <span class="pulse-dot"></span> Shared session
          </div>
        </div>
      </div>
    </div>
    <div class="hidden xl:flex items-center gap-1 px-2 py-1 rounded-xl border" style="border-color: var(--border); background: var(--card);" id="roomHeaderMetricTicker">
      <div class="px-2.5 py-0.5 text-center border-r" style="border-color: var(--border);">
        <div class="text-[12px] font-bold" id="activeCount">—</div>
        <div class="text-[9.5px]" style="color: var(--muted);">Studying now</div>
      </div>
      <div class="px-2.5 py-0.5 text-center border-r" style="border-color: var(--border);">
        <div class="text-[12px] font-bold" id="weeklyHours">—</div>
        <div class="text-[9.5px]" style="color: var(--muted);">This week</div>
      </div>
      <div class="px-2.5 py-0.5 text-center border-r" style="border-color: var(--border);">
        <div class="text-[12px] font-bold" id="yourStatus" style="color: var(--muted);">Not studying</div>
        <div class="text-[9.5px]" style="color: var(--muted);">Room status</div>
      </div>
      <div class="px-2.5 py-0.5 text-center">
        <div class="text-[12px] font-bold" id="yourRank" style="color: var(--accent);">—</div>
        <div class="text-[9.5px]" style="color: var(--muted);">Weekly rank</div>
      </div>
    </div>
    <div class="flex items-center gap-1.5 flex-wrap" id="roomHeaderControls">
      <div class="flex items-center p-0.5 rounded-lg border" style="border-color: var(--border); background: var(--card);" id="modeSwitchGroup">
        <button type="button" class="mode-btn px-2 py-1 rounded-md text-[10.5px] font-semibold" data-room-mode-choice="light" data-mode-choice="light" style="color: var(--muted);">Light</button>
        <button type="button" class="mode-btn px-2 py-1 rounded-md text-[10.5px] font-semibold tab-pill active" data-room-mode-choice="dark" data-mode-choice="dark">Dark</button>
        <button type="button" class="mode-btn px-2 py-1 rounded-md text-[10.5px] font-semibold" data-room-mode-choice="system" data-mode-choice="system" style="color: var(--muted);">System</button>
      </div>
      <select id="themeSelect" class="sl-btn !px-2 !py-1.5 text-[11px] outline-none" aria-label="Room theme">
        <option value="charcoal">Charcoal</option><option value="mint">Mint</option>
        <option value="midnight">Midnight Blue</option><option value="pinky">Pinky</option>
        <option value="forest">Forest Green</option><option value="lavender">Lavender</option>
        <option value="sand">Warm Sand</option><option value="ocean">Ocean</option>
      </select>
      <button id="roomDoodlesToggle" type="button" class="sl-btn !px-2.5 !py-1.5 text-[11px]" title="Toggle background doodles">
        <span>Doodles:</span> <strong id="doodlesLabel" style="color: var(--accent);">On</strong>
      </button>
      <button id="slRoomMusicTrigger" type="button" class="sl-btn sl-btn-primary !px-3 !py-1.5 text-[11px]" aria-controls="slRoomMusicPanel" aria-expanded="false">
        <svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        <span>Music</span>
      </button>
    </div>`;
  page.insertBefore(header, page.firstChild);

  const oldHeader = document.querySelector(".room-site-header");
  const leaveLink = oldHeader?.querySelector(".room-back");
  header.querySelector("#roomLeaveButton")?.addEventListener("click", () => window.location.assign(leaveLink?.href || "index.html"));
  oldHeader?.remove();

  const top = page.querySelector(".room-top");
  const controls = top?.querySelector(".room-dashboard-controls");
  const oldAppearance = controls?.querySelector("#roomAppearance");
  const themeOptions = [...(oldAppearance?.querySelectorAll("[data-room-theme-choice]") || [])];
  const themeSelect = header.querySelector("#themeSelect");
  const themeToStored = { charcoal:"charcoal", mint:"mint", midnight:"midnight-blue", pinky:"pinky", forest:"forest-green", lavender:"lavender", sand:"warm-sand", ocean:"ocean" };
  const storedToTheme = Object.fromEntries(Object.entries(themeToStored).map(([key,value]) => [value,key]));
  themeSelect.value = storedToTheme[document.body.dataset.roomTheme || "midnight-blue"] || "midnight";
  themeSelect.addEventListener("change", () => themeOptions.find(option => option.dataset.roomThemeChoice === themeToStored[themeSelect.value])?.click());
  themeOptions.forEach(option => {
    const observer = new MutationObserver(() => {
      if (option.getAttribute("aria-checked") === "true") themeSelect.value = storedToTheme[option.dataset.roomThemeChoice] || "midnight";
    });
    observer.observe(option, { attributes:true, attributeFilter:["aria-checked"] });
  });
  if (oldAppearance) { oldAppearance.hidden = true; header.append(oldAppearance); }

  const modePlaceholders = [...header.querySelectorAll("#modeSwitchGroup button")];
  const originalModeButtons = [...(controls?.querySelectorAll("[data-room-mode-choice]") || [])];
  if (originalModeButtons.length === modePlaceholders.length) {
    modePlaceholders.forEach((placeholder,index) => {
      const actual = originalModeButtons[index];
      actual.className = "mode-btn px-2 py-1 rounded-md text-[10.5px] font-semibold";
      actual.dataset.modeChoice = actual.dataset.roomModeChoice;
      actual.textContent = actual.dataset.modeChoice[0].toUpperCase() + actual.dataset.modeChoice.slice(1);
      placeholder.replaceWith(actual);
    });
  }
  const modeButtons = [...header.querySelectorAll("[data-room-mode-choice]")];
  const currentMode = document.body.dataset.roomModeChoice || "system";
  modeButtons.forEach(button => {
    const selected = button.dataset.roomModeChoice === currentMode;
    button.classList.toggle("active", selected);
    button.classList.toggle("tab-pill", selected);
    button.setAttribute("aria-pressed", String(selected));
    const modeObserver = new MutationObserver(() => {
      const active = button.getAttribute("aria-pressed") === "true";
      button.classList.toggle("active", active);
      button.classList.toggle("tab-pill", active);
    });
    modeObserver.observe(button, { attributes:true, attributeFilter:["aria-pressed"] });
    window.addEventListener("pagehide", () => modeObserver.disconnect(), { once:true });
  });

  const stats = page.querySelector(".room-stats");
  const mobileMetrics = document.createElement("div");
  mobileMetrics.className = "grid grid-cols-4 gap-2 mb-4 xl:hidden";
  mobileMetrics.id = "roomMobileMetricStrip";
  mobileMetrics.innerHTML = `
    <div class="sl-card px-2.5 py-2 text-center"><div class="text-[13px] font-bold" data-metric-copy="activeCount">—</div><div class="text-[10px]" style="color: var(--muted);">Online</div></div>
    <div class="sl-card px-2.5 py-2 text-center"><div class="text-[13px] font-bold" data-metric-copy="weeklyHours">—</div><div class="text-[10px]" style="color: var(--muted);">Week</div></div>
    <div class="sl-card px-2.5 py-2 text-center"><div class="text-[13px] font-bold" id="tickerStatusMobile" data-metric-copy="yourStatus" style="color: var(--muted);">Not studying</div><div class="text-[10px]" style="color: var(--muted);">Status</div></div>
    <div class="sl-card px-2.5 py-2 text-center"><div class="text-[13px] font-bold" data-metric-copy="yourRank" style="color: var(--accent);">—</div><div class="text-[10px]" style="color: var(--muted);">Rank</div></div>`;
  if (stats) {
    ["activeCount","weeklyHours","yourStatus","yourRank"].forEach(id => {
      const value = stats.querySelector("#"+id);
      if (value) header.querySelector("#roomHeaderMetricTicker").querySelector("#"+id).replaceWith(value);
    });
    stats.remove();
    const syncMobileMetrics = () => ["activeCount","weeklyHours","yourStatus","yourRank"].forEach(id => {
      const source = header.querySelector("#"+id);
      const target = mobileMetrics.querySelector('[data-metric-copy="'+id+'"]');
      if (source && target && target.textContent !== source.textContent) target.textContent = source.textContent;
    });
    syncMobileMetrics();
    const metricObserver = new MutationObserver(syncMobileMetrics);
    ["activeCount","weeklyHours","yourStatus","yourRank"].forEach(id => {
      const source = header.querySelector("#"+id);
      if (source) metricObserver.observe(source, { childList:true, characterData:true, subtree:true, attributes:true });
    });
    window.addEventListener("pagehide", () => metricObserver.disconnect(), { once:true });
  }
  header.after(mobileMetrics);
  top?.remove();
  page.querySelector(".room-hero")?.remove();

  const oldMusicTrigger = controls?.querySelector("#slRoomMusicTrigger");
  const newMusicTrigger = header.querySelector("#slRoomMusicTrigger");
  if (oldMusicTrigger && oldMusicTrigger !== newMusicTrigger) {
    newMusicTrigger.replaceWith(oldMusicTrigger);
    oldMusicTrigger.className = "sl-btn sl-btn-primary !px-3 !py-1.5 text-[11px]";
    oldMusicTrigger.innerHTML = '<svg width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg><span>Music</span>';
  }
  const oldDoodles = controls?.querySelector("#roomDoodlesToggle");
  const newDoodles = header.querySelector("#roomDoodlesToggle");
  if (oldDoodles && oldDoodles !== newDoodles) {
    newDoodles.replaceWith(oldDoodles);
    oldDoodles.className = "sl-btn !px-2.5 !py-1.5 text-[11px]";
    oldDoodles.title = "Toggle background doodles";
    oldDoodles.innerHTML = '<span>Doodles:</span><strong id="doodlesLabel" style="color:var(--accent)">On</strong>';
  }
  const doodlesButton = header.querySelector("#roomDoodlesToggle");
  const doodlesLabel = doodlesButton?.querySelector("#doodlesLabel");
  const syncDoodles = () => {
    const enabled = document.body.dataset.roomDoodles !== "off";
    if (doodlesLabel) doodlesLabel.textContent = enabled ? "On" : "Off";
    doodlesButton?.setAttribute("aria-pressed", String(enabled));
    doodlesButton?.classList.toggle("is-selected", enabled);
  };
  syncDoodles();
  const doodlesObserver = new MutationObserver(syncDoodles);
  doodlesObserver.observe(document.body, { attributes:true, attributeFilter:["data-room-doodles"] });
  window.addEventListener("pagehide", () => doodlesObserver.disconnect(), { once:true });
  controls?.querySelector("#roomLiveLabel")?.remove();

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
