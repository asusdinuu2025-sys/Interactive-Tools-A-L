/* StudyLab Live Study Room — prototype shell adapter.
   Reorganizes the existing production modules into the supplied five-view design.
   Responsive shell only; existing production modules remain the source of all data and behaviour. */
(() => {
  "use strict";

  const d = document;
  const html = d.documentElement;
  const body = d.body;
  if (!body?.classList.contains("study-room-page")) return;

  const layoutType = String(html.dataset.slLayout || "").toLowerCase();
  const compactDevice = html.hasAttribute("data-sl-phone") ||
    layoutType === "tablet" || layoutType === "phone" ||
    window.matchMedia("(max-width: 900px)").matches;
  if (body.dataset.slPrototypeLayout === "on") return;

  const $ = id => d.getElementById(id);
  const make = (tag, className, text) => {
    const node = d.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  };
  const viewIds = {
    timer: "slViewTimer",
    tracker: "slViewTracker",
    ranks: "slViewRanks",
    preparation: "slViewPreparation",
    progress: "slViewProgress"
  };
  const navView = {
    timer: "timer",
    tracker: "tracker",
    ranks: "ranks",
    preparation: "preparation",
    streaks: "progress"
  };
  let mounted = false;
  let rankObserver = null;
  let ringObserver = null;

  function addDoodles(roomPage) {
    if (roomPage.querySelector(".doodles-layer")) return;
    const layer = make("div", "doodles-layer");
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML = '<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false" aria-hidden="true">' +
      '<g fill="none" stroke="currentColor" stroke-width="1.2">' +
      '<circle cx="250" cy="285" r="64"/><circle cx="250" cy="285" r="48" stroke-dasharray="6 6"/>' +
      '<circle cx="1165" cy="690" r="64"/><circle cx="1165" cy="690" r="48" stroke-dasharray="6 6"/>' +
      '</g><g fill="currentColor" font-family="Georgia,serif" font-size="25">' +
      '<text x="88" y="112">∫ f(x) dx</text><text x="1110" y="108">∑ F = ma</text>' +
      '<text x="92" y="560">a² + b² = c²</text><text x="1190" y="580">E = mc²</text>' +
      '<text x="650" y="805">lim x→0</text>' +
      '</g></svg>';
    roomPage.prepend(layer);
  }

  function setupTimer(timer, analytics) {
    const session = timer.querySelector(":scope > .sl-session-column");
    const attendance = timer.querySelector(":scope > .sl-attendance-column");
    const head = timer.querySelector(":scope > .room-panel-head");
    if (!session || !attendance || timer.querySelector(":scope > .sl-timer-bento")) return;

    timer.classList.add("sl-panel");
    if (head) {
      head.classList.add("sl-timer-panel-head");
      const heading = head.querySelector("h2");
      if (heading) heading.textContent = "Your study session";
    }
    session.classList.add("sl-card", "sl-session-column-card");
    attendance.classList.add("sl-card", "sl-attendance-column-card");
    const liveGrid = attendance.querySelector("#peopleGrid");
    if (liveGrid && !liveGrid.parentElement?.classList.contains("sl-live-cards-scroll")) {
      const scroller = make("div", "sl-live-cards-scroll");
      liveGrid.before(scroller);
      scroller.append(liveGrid);
    }
    const grid = make("div", "sl-timer-bento");
    const right = make("div", "sl-timer-right-stack");
    const summary = analytics?.querySelector(":scope > .sl-summary");
    const quick = make("article", "sl-card sl-quick-analytics");
    quick.append(
      make("div", "sl-quick-analytics-head", "Quick Analytics"),
      make("p", "sl-sub", "Your confirmed study activity")
    );
    if (summary) {
      summary.classList.add("sl-quick-summary");
      quick.append(summary);
    } else {
      quick.hidden = true;
    }
    right.append(attendance);
    grid.append(session, right);
    timer.append(grid);

    const sessionPanel = $("sessionPanel");
    const timerText = $("sessionTimer");
    if (sessionPanel && timerText && !sessionPanel.querySelector(".sl-timer-ring")) {
      const ns = "http://www.w3.org/2000/svg";
      const svg = d.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 220 220");
      svg.setAttribute("class", "sl-timer-ring");
      svg.setAttribute("aria-hidden", "true");
      const track = d.createElementNS(ns, "circle");
      track.setAttribute("cx", "110");
      track.setAttribute("cy", "110");
      track.setAttribute("r", "96");
      track.setAttribute("class", "sl-timer-ring-track");
      const arc = d.createElementNS(ns, "circle");
      arc.setAttribute("cx", "110");
      arc.setAttribute("cy", "110");
      arc.setAttribute("r", "96");
      arc.setAttribute("class", "sl-timer-ring-progress");
      arc.setAttribute("id", "slTimerRingProgress");
      arc.setAttribute("stroke-dasharray", "603.19");
      arc.setAttribute("stroke-dashoffset", "603.19");
      svg.append(track, arc);
      sessionPanel.prepend(svg);
      const goalBar = $("goalProgressBar");
      const syncRing = () => {
        if (!goalBar) return;
        const raw = String(goalBar.style.width || "").trim();
        const match = raw.match(/^([\d.]+)%$/);
        const fraction = match ? Math.max(0, Math.min(1, Number(match[1]) / 100)) : 0;
        arc.setAttribute("stroke-dashoffset", String(603.19 * (1 - fraction)));
      };
      if (goalBar) {
        ringObserver = new MutationObserver(syncRing);
        ringObserver.observe(goalBar, { attributes: true, attributeFilter: ["style"] });
      }
      syncRing();
    }
    return { quick, right };
  }

  function setupTracker(panel, quick, workspaceTarget) {
    if (!panel || panel.dataset.slPrototypeTracker === "ready") return;
    const head=panel.querySelector(":scope > .room-panel-head");
    const periods=panel.querySelector(":scope > .sl-tabs");
    const taskCard=panel.querySelector("#slTaskForm")?.closest(".sl-card");
    const taskSummary=panel.querySelector("#slTaskBars")?.closest(".sl-card");
    const sessionCard=panel.querySelector("#slSessionHistory")?.closest(".sl-card");
    const plusReport=panel.querySelector(":scope > .sl-plus-study-report");
    const overview=make("section","sl-tracker-pane"); overview.dataset.trackerPane="overview";
    const sessions=make("section","sl-tracker-pane"); sessions.dataset.trackerPane="sessions"; sessions.hidden=true;
    const tabs=make("div","sl-workspace-tabs"); tabs.setAttribute("role","tablist");
    for(const [key,label] of [["overview","Overview"],["sessions","Recent sessions"]]){
      const b=make("button","sl-workspace-tab",label); b.type="button"; b.dataset.trackerTab=key;
      b.setAttribute("role","tab"); b.setAttribute("aria-selected",String(key==="overview"));
      b.classList.toggle("active",key==="overview");
      b.addEventListener("click",()=>{
        overview.hidden=key!=="overview"; sessions.hidden=key!=="sessions";
        tabs.querySelectorAll("button").forEach(x=>{
          const active=x.dataset.trackerTab===key; x.classList.toggle("active",active);
          x.setAttribute("aria-selected",String(active));
        });
      });
      tabs.append(b);
    }
    for(const child of [...panel.children]){
      if([head,periods,taskCard,taskSummary].includes(child)) continue;
      if(child===sessionCard||child===plusReport) sessions.append(child); else overview.append(child);
    }
    // Existing task form/list are moved intact, preserving account sync and XP handlers.
    if(workspaceTarget&&!workspaceTarget.querySelector(".sl-workspace-panel")){
      const workspace=make("section","sl-panel sl-workspace-panel");
      const workspaceHead=make("div","sl-workspace-header"), intro=make("div","sl-workspace-intro");
      const title=make("h2","","My Study Workspace"); title.id="slWorkspaceTitle";
      intro.append(title,make("p","","Tasks, study resources, recent activity and private notes."));
      const count=$("slTaskCount"); if(count) count.classList.add("sl-workspace-task-count");
      workspaceHead.append(intro); if(count) workspaceHead.append(count);
      const tabbar=make("div","sl-task-workspace-tabs"); tabbar.setAttribute("role","tablist");
      const paneWrap=make("div","sl-task-workspace-panes"), panes={}, buttons={};
      for(const [key,label] of [["tasks","Tasks"],["library","Library"],["recent","Recent"],["notes","Notes"]]){
        const pane=make("section","sl-task-workspace-pane"); pane.dataset.workspacePane=key;
        pane.hidden=key!=="tasks"; panes[key]=pane; paneWrap.append(pane);
        const b=make("button","sl-task-workspace-tab",label); b.type="button"; b.dataset.workspaceTab=key;
        b.setAttribute("role","tab"); b.setAttribute("aria-selected",String(key==="tasks")); b.classList.toggle("active",key==="tasks");
        b.addEventListener("click",()=>{
          Object.entries(panes).forEach(([name,target])=>target.hidden=name!==key);
          Object.entries(buttons).forEach(([name,control])=>{
            const active=name===key; control.classList.toggle("active",active); control.setAttribute("aria-selected",String(active));
          });
        });
        buttons[key]=b; tabbar.append(b);
      }
      if(taskCard){
        taskCard.classList.remove("sl-wide");
        const h=taskCard.querySelector(".sl-head h3"); if(h) h.textContent="Tasks";
        panes.tasks.append(taskCard);
      } else panes.tasks.append(make("p","sl-empty","Your StudyLab task list is loading."));
      if(taskSummary){
        taskSummary.classList.remove("sl-wide");
        const h=taskSummary.querySelector(".sl-head h3"); if(h) h.textContent="Recent task activity";
        panes.recent.append(taskSummary);
      } else panes.recent.append(make("p","sl-empty","Recent task activity will appear here."));
      const libraryIntro=make("div","sl-workspace-pane-intro");
      libraryIntro.append(make("h3","","Quick task templates"),make("p","","Choose a subject to place a ready-to-edit task in your Tasks tab."));
      const templates=make("div","sl-workspace-template-grid");
      const subject=$("studySubject"), taskSubject=taskCard?.querySelector(".slws-task-meta select"), taskInput=$("slTaskInput");
      const subjectOptions=[...(subject?.options||[])].filter(o=>o.value&&!o.disabled&&!o.dataset.legacySubject&&o.value!=="Other");
      subjectOptions.forEach(option=>{
        const b=make("button","sl-workspace-template"); b.type="button";
        b.append(make("strong","","Revise key concepts"),make("span","",option.textContent.trim()));
        b.addEventListener("click",()=>{
          if(taskInput) taskInput.value="Revise key concepts";
          if(taskSubject) taskSubject.value=option.value;
          buttons.tasks.click(); taskInput?.focus();
        });
        templates.append(b);
      });
      if(!subjectOptions.length) templates.append(make("p","sl-empty","Subject templates will appear when your subjects finish loading."));
      panes.library.append(libraryIntro,templates);
      const notesIntro=make("div","sl-workspace-pane-intro");
      notesIntro.append(make("h3","","Private study notes"),make("p","","Saved on this device only. These notes are not synced to your account."));
      const notes=make("textarea","sl-workspace-notes"); notes.setAttribute("aria-label","Private Study Room notes");
      notes.placeholder="Write a reminder, formula to revisit, or next study step…"; notes.rows=6;
      const status=make("p","sl-workspace-note-status","Saved locally on this device.");
      let owner="guest"; try{owner=window.StudyLabAccount?.getUser?.()?.id||"guest";}catch(_){}
      const noteKey="studylab-room-workspace-notes-v1:"+String(owner);
      try{notes.value=localStorage.getItem(noteKey)||"";}catch(_){}
      notes.addEventListener("input",()=>{
        try{localStorage.setItem(noteKey,notes.value);status.textContent="Saved locally on this device.";}
        catch(_){status.textContent="Browser storage is unavailable; these notes could not be saved.";}
      });
      panes.notes.append(notesIntro,notes,status);
      workspace.append(workspaceHead,tabbar,paneWrap); workspaceTarget.append(workspace);
    }
    const h=head?.querySelector("h2"); if(h) h.textContent="My Study Analytics";
    panel.replaceChildren(...[head,periods,quick,tabs,overview,sessions].filter(Boolean));
    panel.dataset.slPrototypeTracker="ready";
  }
  function setupProgress(panel) {
    if (!panel || panel.dataset.slPrototypeCollections === "ready") return;
    const details = [...panel.querySelectorAll(":scope > details.sl-room-collection")];
    if (!details.length) return;

    const tabs = make("nav", "sl-progress-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Progress collections");
    const panes = make("div", "sl-progress-collection-panes");
    const progressSlot = panel.querySelector(":scope > .sl-xp-progress");

    const definitions = [
      ["levels", "Level Collection"],
      ["achievements", "Achievements"]
    ];
    definitions.forEach(([key, label], index) => {
      const detail = details.find(item => item.dataset.collectionKey === key);
      if (!detail) return;
      const pane = make("section", "sl-progress-collection-pane");
      pane.dataset.progressCollection = key;
      pane.hidden = index !== 0;
      const summary = detail.querySelector("summary");
      if (summary) summary.hidden = true;
      detail.open = true;
      pane.append(detail);
      panes.append(pane);

      const button = make("button", "sl-progress-tab", label);
      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(index === 0));
      if (index === 0) button.classList.add("active");
      button.addEventListener("click", () => {
        for (const item of panes.children) item.hidden = item.dataset.progressCollection !== key;
        for (const item of tabs.querySelectorAll("button")) {
          const active = item.dataset.progressTab === key;
          item.classList.toggle("active", active);
          item.setAttribute("aria-selected", String(active));
        }
      });
      button.dataset.progressTab = key;
      tabs.append(button);
    });

    if (progressSlot?.parentNode === panel) progressSlot.after(tabs, panes);
    else panel.append(tabs, panes);
    panel.dataset.slPrototypeCollections = "ready";
  }

  function parseStudyTime(value) {
    const text = String(value || "").trim();
    const clock = text.match(/^(\d{1,3}):([0-5]?\d)(?::([0-5]?\d))?$/);
    if (clock) return Number(clock[1]) * (clock[3] !== undefined ? 3600 : 60) +
      Number(clock[2]) * (clock[3] !== undefined ? 60 : 1) + Number(clock[3] || 0);
    const hours = Number((text.match(/(\d+(?:\.\d+)?)\s*h/i) || [])[1] || 0);
    const minutes = Number((text.match(/(\d+(?:\.\d+)?)\s*m/i) || [])[1] || 0);
    const seconds = Number((text.match(/(\d+(?:\.\d+)?)\s*s/i) || [])[1] || 0);
    return hours * 3600 + minutes * 60 + seconds;
  }

  function refreshRankMeters(list) {
    const rows = [...(list?.querySelectorAll(".room-rank") || [])];
    const values = rows.map(row => parseStudyTime(row.querySelector(".room-time")?.textContent));
    const max = Math.max(0, ...values);
    rows.forEach((row, index) => {
      const ratio = max > 0 ? Math.max(0, Math.min(1, values[index] / max)) : 0;
      row.classList.add("sl-rank-meter-row");
      row.style.setProperty("--sl-rank-fill", (ratio * 100).toFixed(1) + "%");
    });
  }

  function createAppearanceControls() {
    const wrap = make("div", "sl-reference-controls");
    const modeGroup = make("div", "sl-reference-mode-group");
    modeGroup.id = "modeSwitchGroup";
    modeGroup.setAttribute("role", "group");
    modeGroup.setAttribute("aria-label", "Colour mode");

    const themes = [
      ["charcoal", "Charcoal"], ["mint", "Mint"], ["midnight", "Midnight Blue"],
      ["pinky", "Pinky"], ["forest", "Forest Green"], ["lavender", "Lavender"],
      ["sand", "Warm Sand"], ["ocean", "Ocean"]
    ];
    const legacyTheme = {
      charcoal: "charcoal", mint: "mint", midnight: "midnight", pinky: "pinky",
      forest: "forest", lavender: "lavender", sand: "sand", ocean: "ocean",
      "midnight-blue": "midnight", "forest-green": "forest", "warm-sand": "sand",
      "dark": "charcoal", "light": "mint"
    };
    const legacyRoomTheme = {
      charcoal: "charcoal", mint: "mint", midnight: "midnight-blue", pinky: "pinky",
      forest: "forest-green", lavender: "lavender", sand: "warm-sand", ocean: "ocean"
    };
    const validModes = ["light", "dark", "system"];
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
    let modeChoice = read("studylab-room-mode-choice-v3") ||
      read("studylab-study-room-mode-choice-v2") || read("studylab-room-mode-v1") || read("etools-theme") ||
      body.dataset.roomModeChoice || "dark";
    if (!validModes.includes(modeChoice)) modeChoice = "dark";
    let themeChoice = read("studylab-room-theme-v3") ||
      legacyTheme[read("studylab-room-appearance-v1")] ||
      legacyTheme[body.dataset.roomTheme] || "charcoal";
    if (!themes.some(([value]) => value === themeChoice)) themeChoice = "charcoal";
    let doodlesChoice = read("studylab-room-doodles-v2") ||
      read("studylab-room-doodles-v1") || body.dataset.roomDoodles || "on";
    doodlesChoice = doodlesChoice === "off" ? "off" : "on";

    const themeLabel = make("label", "sl-reference-theme-label", "Theme");
    const themeSelect = make("select", "sl-reference-theme-select");
    themeSelect.id = "themeSelect";
    themeSelect.setAttribute("aria-label", "Choose Study Room theme");
    themes.forEach(([value, label]) => {
      const option = make("option", "", label);
      option.value = value;
      themeSelect.append(option);
    });
    themeLabel.append(themeSelect);

    const modeButtons = [];
    for (const [value, label, glyph] of [
      ["light", "Light", "☼"], ["dark", "Dark", "☾"], ["system", "System", "▣"]
    ]) {
      const button = make("button", "mode-btn", glyph + " " + label);
      button.type = "button";
      button.dataset.modeChoice = value;
      button.addEventListener("click", () => {
        modeChoice = value;
        applyAppearance(true);
      });
      modeButtons.push(button);
      modeGroup.append(button);
    }

    const doodlesButton = make("button", "sl-reference-doodles");
    doodlesButton.id = "doodlesBtn";
    doodlesButton.type = "button";
    doodlesButton.setAttribute("aria-pressed", "true");
    doodlesButton.innerHTML = '<span aria-hidden="true">✧</span><span>Doodles: <strong id="doodlesLabel">On</strong></span>';

    function applyAppearance(persist) {
      const resolved = modeChoice === "system" ? (media.matches ? "dark" : "light") : modeChoice;
      html.dataset.theme = themeChoice;
      html.dataset.mode = resolved;
      html.dataset.modeChoice = modeChoice;
      html.dataset.doodles = doodlesChoice;
      body.dataset.roomTheme = legacyRoomTheme[themeChoice] || themeChoice;
      body.dataset.roomModeChoice = modeChoice;
      body.dataset.roomMode = resolved;
      body.dataset.roomDoodles = doodlesChoice;
      modeButtons.forEach(button => {
        const active = button.dataset.modeChoice === modeChoice;
        button.classList.toggle("tab-pill", active);
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      themeSelect.value = themeChoice;
      const label = doodlesButton.querySelector("#doodlesLabel");
      if (label) label.textContent = doodlesChoice === "on" ? "On" : "Off";
      doodlesButton.setAttribute("aria-pressed", String(doodlesChoice === "on"));
      if (persist) {
        try {
          localStorage.setItem("studylab-room-mode-choice-v3", modeChoice);
          localStorage.setItem("studylab-room-theme-v3", themeChoice);
          localStorage.setItem("studylab-room-doodles-v2", doodlesChoice);
          localStorage.setItem("studylab-room-appearance-v1", body.dataset.roomTheme);
          localStorage.setItem("studylab-room-doodles-v1", doodlesChoice);
        } catch (_) {}
      }
    }

    themeSelect.addEventListener("change", () => {
      themeChoice = themeSelect.value;
      applyAppearance(true);
    });
    doodlesButton.addEventListener("click", () => {
      doodlesChoice = doodlesChoice === "on" ? "off" : "on";
      applyAppearance(true);
    });
    if (media.addEventListener) media.addEventListener("change", () => {
      if (modeChoice === "system") applyAppearance(false);
    });
    applyAppearance(false);
    wrap.append(modeGroup, themeLabel, doodlesButton);
    return wrap;
  }

  function mount() {
    if (mounted) return true;
    const roomPage = d.querySelector(".room-page");
    const roomTop = d.querySelector(".room-top");
    const hero = d.querySelector(".room-hero");
    const roomLayout = d.querySelector(".room-layout");
    const nav = roomLayout?.querySelector(".sl-room-nav");
    const content = roomLayout?.querySelector(".sl-room-content");
    const timer = $("timerSection");
    const analytics = $("slLocalStudyAnalytics");
    const leaderboard = $("leaderboardSection");
    const preparation = $("slPreparationPanel");
    const progress = $("slStreakPanel");
    const stats = d.querySelector(".room-stats");
    const siteHeader = d.querySelector(".site-header.room-site-header");
    const leave = siteHeader?.querySelector(".room-back");
    const brand = roomTop?.querySelector(":scope > div:first-child");
    const controls = roomTop?.querySelector(".room-dashboard-controls");
    const music = $("slRoomMusicTrigger");

    if (!roomPage || !roomTop || !roomLayout || !nav || !content ||
        !timer || !analytics || !leaderboard || !preparation || !progress || !stats) return false;

    const shell=make("div","sl-prototype-shell");
    const topbar=make("header","sl-prototype-topbar topbar");
    const left=make("div","sl-prototype-left"), actions=make("div","sl-prototype-actions");
    const metricStrip=make("section","sl-prototype-metrics");
    metricStrip.setAttribute("aria-label","Live Study Room metrics");
    const leaveButton=leave||make("a","room-back","Leave Study Room");
    const liveStatus=controls?.querySelector("#roomLiveLabel");

    if(leaveButton){
      leaveButton.classList.add("sl-prototype-leave","sl-btn");
      leaveButton.textContent="Leave";
      leaveButton.setAttribute("aria-label","Leave Study Room and return to StudyLab Home");
      left.append(leaveButton);
    }
    if(brand){
      brand.classList.add("sl-prototype-brand");
      const mark=brand.querySelector("img")?.cloneNode(true)||make("span","sl-prototype-brand-mark","SL");
      mark.className="sl-prototype-brand-mark";
      mark.setAttribute("aria-hidden","true");
      const copy=make("span","sl-prototype-brand-copy");
      const title=make("h1","sl-prototype-brand-title","Live Study Room");
      const subtitle=make("span","sl-prototype-brand-subtitle");
      if(liveStatus){
        liveStatus.classList.add("sl-prototype-live-label");
        liveStatus.textContent="Shared session";
        subtitle.append(liveStatus);
      } else subtitle.append(make("span","","Shared session"));
      copy.append(title,subtitle);
      brand.replaceChildren(mark,copy);
      left.append(brand);
    }

    if(controls){
      controls.hidden=true;
      controls.setAttribute("aria-hidden","true");
      controls.style.display="none";
    }
    actions.append(createAppearanceControls());
    if(music){
      music.classList.add("sl-prototype-music","sl-btn","sl-btn-primary");
      music.textContent="Listen Music";
      music.setAttribute("aria-label","Open StudyLab Music player");
      actions.append(music);
    }

    const metricLabels=["Studying now","This week","Room status","Weekly rank"];
    [...stats.querySelectorAll(":scope > .room-stat")].forEach((item,index)=>{
      item.classList.add("sl-metric-card");
      const label=item.querySelector("span");
      if(label&&metricLabels[index])label.textContent=metricLabels[index];
    });
    stats.classList.add("sl-metric-grid");
    metricStrip.append(stats);
    topbar.append(left,actions);

    addDoodles(roomPage);
    const timerParts=setupTimer(timer, analytics);

    nav.classList.add("sl-rail");
    content.classList.add("main-shell");
    nav.setAttribute("role", "tablist");
    nav.setAttribute("aria-label", "Study Room views");
    const viewMap = {};
    Object.entries(viewIds).forEach(([key, id]) => {
      const view = make("section", "view-section");
      view.id = id;
      view.dataset.roomView = key;
      view.setAttribute("role", "tabpanel");
      view.setAttribute("aria-label", ({
        timer: "Study timer",
        tracker: "Study tracker",
        ranks: "Study leaderboard",
        preparation: "3A Preparation",
        progress: "Study progress"
      })[key]);
      view.hidden = key !== "timer";
      view.classList.toggle("active", key === "timer");
      viewMap[key] = view;
    });

    const summary = timer.querySelector(".sl-quick-summary");
    if (summary) summary.classList.add("sl-summary");
    content.replaceChildren(
      viewMap.timer,
      viewMap.tracker,
      viewMap.ranks,
      viewMap.preparation,
      viewMap.progress
    );
    viewMap.timer.append(timer);
    viewMap.tracker.append(analytics);
    viewMap.ranks.append(leaderboard);
    viewMap.preparation.append(preparation);
    viewMap.progress.append(progress);

    timer.classList.add("sl-panel");
    analytics.classList.add("sl-panel");
    leaderboard.classList.add("sl-panel");
    preparation.classList.add("sl-panel");
    progress.classList.add("sl-panel");
    setupTracker(analytics, timerParts?.quick, timerParts?.right);
    setupProgress(progress);

    const navLinks = [...nav.querySelectorAll("[data-room-nav]")];
    navLinks.forEach(link => {
      const key = navView[link.dataset.roomNav];
      if (!key) return;
      link.classList.add("sl-rail-link","rail-item");
      link.setAttribute("role", "tab");
      link.setAttribute("aria-controls", viewIds[key]);
      link.setAttribute("aria-selected", String(key === "timer"));
    });

    function showView(key, updateHash = true) {
      if (!viewMap[key]) return;
      Object.entries(viewMap).forEach(([name, view]) => {
        const active = name === key;
        view.hidden = !active;
        view.classList.toggle("active", active);
      });
      navLinks.forEach(link => {
        const active = navView[link.dataset.roomNav] === key;
        link.classList.toggle("active", active);
        link.setAttribute("aria-selected", String(active));
      });
      body.dataset.slActiveView = key;
      if (updateHash) {
        const target = {
          timer: "timerSection",
          tracker: "slLocalStudyAnalytics",
          ranks: "leaderboardSection",
          preparation: "slPreparationPanel",
          progress: "slStreakPanel"
        }[key];
        if (target && history.replaceState) history.replaceState(null, "", "#" + target);
      }
      window.dispatchEvent(new CustomEvent("studylab:room-view-change", { detail: { view: key } }));
    }

    d.addEventListener("studylab:room-view-request", event => showView(event.detail?.view));
    if (html.hasAttribute("data-sl-phone")) {
      navLinks.forEach(link => {
        link.addEventListener("click", event => {
          const key = navView[link.dataset.roomNav];
          if (!key) return;
          event.preventDefault();
          showView(key);
        });
      });
    }
    d.addEventListener("click", event => {
      const rankLink = event.target.closest?.('a[href="#leaderboardSection"], .room-rank-link');
      if (rankLink) {
        event.preventDefault();
        showView("ranks");
        return;
      }
      const taskStudy = event.target.closest?.(".sl-task-study");
      if (taskStudy) showView("timer");
    }, true);

    const rankList = $("leaderboardList");
    if (rankList) {
      rankObserver = new MutationObserver(() => refreshRankMeters(rankList));
      rankObserver.observe(rankList, { childList: true, subtree: true, characterData: true });
      refreshRankMeters(rankList);
    }

    roomTop.remove();
    hero?.remove();
    siteHeader?.remove();
    shell.append(topbar, metricStrip, roomLayout);
    roomPage.prepend(shell);
    body.dataset.slPrototypeLayout = "on";
    body.dataset.slPrototypeDevice = compactDevice ? "compact" : "desktop";
    mounted = true;
    showView("timer", false);
    return true;
  }

  function waitForModules() {
    if (mount()) return;
    const target = d.querySelector(".room-page") || body;
    const observer = new MutationObserver(() => {
      if (mount()) observer.disconnect();
    });
    observer.observe(target, { childList: true, subtree: true });
    window.setTimeout(() => observer.disconnect(), 30000);
  }

  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", waitForModules, { once: true });
  else waitForModules();

  window.StudyLabPrototypeLayout = Object.freeze({
    showView: key => d.dispatchEvent(new CustomEvent("studylab:room-view-request", { detail: { view: key } }))
  });
})();