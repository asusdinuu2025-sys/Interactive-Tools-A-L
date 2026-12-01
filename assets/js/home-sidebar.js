/* StudyLab Home sidebar: fixed glass navigation with click + scroll tracking. */
(function () {
  "use strict";
  if (window.__studyLabHomeSidebarLoaded) return;
  window.__studyLabHomeSidebarLoaded = true;

  const layout = document.getElementById("studyLabHomeLayout");
  const content = layout?.querySelector(".sl-home-content");
  const main = content?.querySelector("main.container");
  if (!layout || !content || !main) return;

  const sidebar = document.createElement("aside");
  sidebar.className = "sl-home-sidebar";
  sidebar.setAttribute("aria-label", "StudyLab home navigation");
  sidebar.id="studyLabHomeNavigation";
  sidebar.innerHTML = `
    <div class="sl-home-sidebar-head">
      <span class="sl-home-sidebar-brand-mark" aria-label="StudyLab"><img class="sl-brand-icon" src="assets/icon/studylab-pwa.svg?v=sl-infinity-20261127" width="30" height="30" alt=""></span>
      <button class="sl-home-plan-badge" type="button" aria-label="Free plan. View plans">Free</button>
      <button class="sl-home-sidebar-collapse" type="button" aria-label="Collapse navigation" aria-expanded="true" title="Collapse navigation">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg>
      </button>
    </div>
    <nav class="sl-home-sidebar-nav" aria-label="Home sections">
      <span class="sl-home-nav-indicator" aria-hidden="true"></span>
      <a class="sl-home-nav-item is-active" href="#home-overview" data-nav-id="home" aria-current="location" title="Home">
        <span class="sl-home-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7"/><path d="M5 9v12h14V9M9 21v-7h6v7"/></svg></span><span class="sl-home-nav-label">Home</span>
      </a>
      <a class="sl-home-nav-item" href="#live-study-room" data-nav-id="live-study-room" title="Live Study Room">
        <span class="sl-home-nav-icon" aria-hidden="true"><img class="sl-brand-icon" src="assets/icon/studylab-live-study-room.svg?v=sl-infinity-20261127" width="25" height="25" alt=""></span><span class="sl-home-nav-label">Live Study Room</span>
      </a>
      <a class="sl-home-nav-item" href="#practical-simulations" data-nav-id="practical-simulations" title="Practical Simulations">
        <span class="sl-home-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3"/><path d="M8 15h8M10 12h4"/></svg></span><span class="sl-home-nav-label">Practical Simulations</span>
      </a>
      <a class="sl-home-nav-item" href="#social" data-nav-id="social" title="Social">
        <span class="sl-home-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/></svg></span><span class="sl-home-nav-label">Social</span>
      </a>
      <a class="sl-home-nav-item" href="#past-papers" data-nav-id="past-papers" title="Past Papers">
        <span class="sl-home-nav-icon" aria-hidden="true"><img class="sl-brand-icon" src="assets/icon/studylab-papers-lessons.svg?v=sl-infinity-20261127" width="25" height="25" alt=""></span><span class="sl-home-nav-label">Past Papers</span>
      </a>
      <a class="sl-home-nav-item" href="#telegram-links" data-nav-id="telegram-links" title="A/L Telegram Channel Links">
        <span class="sl-home-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m21 3-7.2 18-3.7-7.1L3 10.2 21 3Z"/><path d="m10.1 13.9 4.6-4.6"/></svg></span><span class="sl-home-nav-label">A/L Telegram Channel Links</span>
      </a>
      <a class="sl-home-nav-item" href="#other-al-resources" data-nav-id="other-al-resources" title="Other A/L Resources">
        <span class="sl-home-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h6l2 2h8v12H4z"/><path d="M4 9h16"/></svg></span><span class="sl-home-nav-label">Other A/L Resources</span>
      </a>
      <a class="sl-home-nav-item" href="#free-lesson-packs" data-nav-id="free-lesson-packs" title="Free Lesson Packs">
        <span class="sl-home-nav-icon" aria-hidden="true"><img class="sl-brand-icon" src="assets/icon/studylab-papers-lessons.svg?v=sl-infinity-20261127" width="25" height="25" alt=""></span><span class="sl-home-nav-label">Free Lesson Packs</span>
      </a>
      <a class="sl-home-nav-item" href="#more-learning-resources" data-nav-id="more" title="More sections">
        <span class="sl-home-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16M4 10h16M4 15h9"/><path d="m15 17 4 4 4-4"/></svg></span><span class="sl-home-nav-label">More</span>
      </a>
    </nav>
    <div class="sl-home-sidebar-hint">Navigate your A/L workspace</div>
    <div class="sl-home-quick-actions" aria-label="StudyLab quick tools"></div>`;

  layout.insertBefore(sidebar, content);
  const quickActions = sidebar.querySelector(".sl-home-quick-actions");
  const dockItems = [document.getElementById("studylabPetLauncher"), document.querySelector(".studylab-ai-tools-row [data-ai-launcher]"), document.querySelector("[data-study-chat] [data-chat-button]"), document.querySelector("[data-sidebar-plus]"), document.querySelector("[data-advertiser-launch]")].filter(Boolean);
  const dockPlaceholders = dockItems.map(element => {
    const marker = document.createComment("StudyLab quick action position");
    element.parentNode.insertBefore(marker, element);
    return { element, marker };
  });
  const desktopDock = window.matchMedia("(min-width: 1180px)");
  const footer = document.querySelector(".site-footer");
  function syncQuickActionDock(expanded = false) {
    dockPlaceholders.forEach(({ element, marker }) => {
      if (desktopDock.matches || expanded === true) quickActions.appendChild(element);
      else if (marker.parentNode) marker.parentNode.insertBefore(element, marker);
    });
  }
  const plusButton = document.querySelector("[data-sidebar-plus]");
  if (plusButton) {
    const planBadge = sidebar.querySelector(".sl-home-plan-badge");
    let generation = 0;
    async function refreshPlusButton() {
      const current = ++generation;
      const state = await window.StudyLabPlus?.ownAppearance();
      if (current !== generation) return;
      const label = state?.active ? "Plus Studio" : "Get Plus";
      plusButton.lastElementChild.textContent = label;
      plusButton.title = label;
      planBadge.textContent = state?.active ? "Plus" : "Free";
      planBadge.dataset.plus = String(Boolean(state?.active));
      planBadge.setAttribute("aria-label", planBadge.textContent + " plan. View plans");
      plusButton.setAttribute("aria-label", label);
    }
    async function openPlanOrStudio(openStudio) {
      const account = window.StudyLabAccount;
      await account?.ready;
      if (!account?.getUser()?.id || account.getUser().is_anonymous) return account?.signInWithGoogle();
      const plus = window.StudyLabPlus;
      if (openStudio && (await plus.ownAppearance()).active) await plus.openStudio();
      else await plus.open();
    }
    plusButton.onclick = () => void openPlanOrStudio(true);
    planBadge.onclick = () => void openPlanOrStudio(false);
    document.addEventListener("studylab:plus-changed", refreshPlusButton);
    window.StudyLabAccount?.client?.auth?.onAuthStateChange(() => setTimeout(refreshPlusButton, 0));
    window.addEventListener("load", refreshPlusButton, {once:true});
    void refreshPlusButton();
  }
  syncQuickActionDock();
  desktopDock.addEventListener?.("change", syncQuickActionDock);
  const nav = sidebar.querySelector(".sl-home-sidebar-nav");
  const indicator = sidebar.querySelector(".sl-home-nav-indicator");
  const collapseButton = sidebar.querySelector(".sl-home-sidebar-collapse");
  const navItems = [...sidebar.querySelectorAll(".sl-home-nav-item")];
  // Keep the same navigation DOM and existing quick-action dock. Only presentation changes.
  const compactRail = window.matchMedia("(min-width: 800px) and (max-width: 1179.98px) and (min-height: 421px)");
  const shortTouch = window.matchMedia("(pointer: coarse) and (max-height: 520px)");
  const header=document.getElementById("home-top");
  const brand=header?.querySelector(".brand");
  const menuButton=document.createElement("button");
  menuButton.type="button";menuButton.className="sl-home-mobile-nav-toggle";
  menuButton.setAttribute("aria-label","Open navigation");menuButton.title="Open navigation";
  menuButton.setAttribute("aria-controls",sidebar.id);menuButton.setAttribute("aria-expanded","false");
  menuButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  if(brand)brand.append(menuButton);else if(header)header.append(menuButton);
  const shade=document.createElement("button");
  shade.type="button";shade.className="sl-home-nav-shade";shade.tabIndex=-1;
  shade.setAttribute("aria-label","Close navigation");shade.hidden=true;layout.insertBefore(shade,sidebar);
  let presentation="",desktopCollapsed=false,compactExpanded=false,drawerOpen=false;
  function refreshIndicator(){
    const active=navItems.find(x=>x.classList.contains("is-active"));
    if(active&&indicator){indicator.style.height=active.offsetHeight+"px";indicator.style.transform="translate3d(0,"+active.offsetTop+"px,0)";}
  }
  function setCollapsed(collapsed){
    sidebar.classList.toggle("is-collapsed",collapsed);
    collapseButton.setAttribute("aria-expanded",String(!collapsed));
    collapseButton.setAttribute("aria-label",collapsed?"Expand navigation":"Collapse navigation");
    collapseButton.title=collapsed?"Expand navigation":"Collapse navigation";
    collapseButton.innerHTML=collapsed
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg>';
  }
  function applyNavigation(){
    layout.dataset.navPresentation=presentation;
    document.documentElement.dataset.slHomeNav=presentation;
    const open=presentation==="drawer"&&drawerOpen;
    syncQuickActionDock(open || compactExpanded);
    sidebar.classList.toggle("is-mobile-open",open);
    sidebar.classList.toggle("is-compact-expanded",presentation==="rail"&&compactExpanded);
    layout.classList.toggle("is-mobile-nav-open",open);
    menuButton.setAttribute("aria-expanded",String(open));
    menuButton.setAttribute("aria-label",open?"Close navigation":"Open navigation");
    menuButton.title=open?"Close navigation":"Open navigation";
    shade.hidden=!open;
    setCollapsed(presentation==="desktop"?desktopCollapsed:presentation==="rail"?!compactExpanded:false);
    // In drawer mode a hidden sidebar must never be keyboard-focusable.
    if(presentation==="drawer"&&!open){sidebar.setAttribute("inert","");sidebar.setAttribute("aria-hidden","true");}
    else{sidebar.removeAttribute("inert");sidebar.removeAttribute("aria-hidden");}
    if(presentation==="drawer"){collapseButton.setAttribute("aria-label","Close navigation");collapseButton.title="Close navigation";collapseButton.setAttribute("aria-expanded",String(open));}
    menuButton.hidden=presentation!=="drawer";
    window.requestAnimationFrame(refreshIndicator);
  }
  function syncPresentation(){
    const next=desktopDock.matches?"desktop":compactRail.matches&&!shortTouch.matches?"rail":"drawer";
    if(next===presentation)return;
    const previous=presentation;
    presentation=next;compactExpanded=false;drawerOpen=false;
    applyNavigation();
    if(previous&&sidebar.contains(document.activeElement)&&presentation==="drawer")menuButton.focus();
  }
  function closeResponsiveNavigation(restoreFocus=false){
    if(presentation==="drawer"&&drawerOpen){drawerOpen=false;applyNavigation();if(restoreFocus)menuButton.focus();}
    if(presentation==="rail"&&compactExpanded){compactExpanded=false;applyNavigation();if(restoreFocus)collapseButton.focus();}
  }
  quickActions.addEventListener("click",()=>closeResponsiveNavigation(),true);
  menuButton.addEventListener("click",()=>{
    if(presentation!=="drawer")return;
    drawerOpen=!drawerOpen;applyNavigation();
    if(drawerOpen)collapseButton.focus();else menuButton.focus();
  });
  shade.addEventListener("click",()=>closeResponsiveNavigation(true));
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&(drawerOpen||compactExpanded)){event.preventDefault();closeResponsiveNavigation(true);return;}
    if(event.key==="Tab"&&drawerOpen){
      const controls=[sidebar.querySelector(".sl-home-plan-badge"),collapseButton,...navItems,...quickActions.querySelectorAll("button")].filter(n=>!n.hidden);
      const first=controls[0],last=controls[controls.length-1];
      if(!sidebar.contains(document.activeElement)||(event.shiftKey&&document.activeElement===first)){event.preventDefault();(event.shiftKey?last:first)?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  });
  document.addEventListener("pointerdown",event=>{
    if(compactExpanded&&!sidebar.contains(event.target))closeResponsiveNavigation();
  });
  desktopDock.addEventListener?.("change",syncPresentation);
  compactRail.addEventListener?.("change",syncPresentation);
  shortTouch.addEventListener?.("change",syncPresentation);
  window.addEventListener("resize",syncPresentation);
  syncPresentation();
  // Track the actual fixed-header height after wrapping, resizing or installing the PWA.
  function syncHeaderClearance(){
    if(!header)return;
    const bottom=header.getBoundingClientRect().bottom;
    if(bottom>0)layout.style.setProperty("--sl-responsive-header-clearance",Math.ceil(bottom+12)+"px");
  }
  if(header&&typeof ResizeObserver==="function")new ResizeObserver(syncHeaderClearance).observe(header);
  window.addEventListener("resize",syncHeaderClearance);
  window.requestAnimationFrame(syncHeaderClearance);

  // The Sections dashboard can change built-in section orders at runtime.
  // Mirror the saved live CMS order instead of freezing a different sidebar order.
  function syncNavigationOrder() {
    // Order navigation from the real DOM after published CMS rearrangements,
    // not from the original hard-coded list or a stale numeric fallback.
    const ordered=navItems.slice().sort((a,b)=>{
      if(a.dataset.navId==="home")return -1;
      if(b.dataset.navId==="home")return 1;
      if(a.dataset.navId==="more")return 1;
      if(b.dataset.navId==="more")return -1;
      const left=document.getElementById(a.dataset.navId);
      const right=document.getElementById(b.dataset.navId);
      if(left && right){
        const position=left.compareDocumentPosition(right);
        if(position & 4)return -1; // following
        if(position & 2)return 1;  // preceding
      }
      return navItems.indexOf(a)-navItems.indexOf(b);
    });
    for(const item of ordered)nav.append(item);
    const active=navItems.find(x=>x.classList.contains("is-active"));
    if(active && indicator){
      indicator.style.height=active.offsetHeight+"px";
      indicator.style.transform="translate3d(0,"+active.offsetTop+"px,0)";
    }
  }
  window.addEventListener("studylab-content-applied",()=>{
    syncNavigationOrder();
    scheduleScrollSync();
  });
  syncNavigationOrder();
  const scrollTargets = [
    ["home", "home-overview"],
    ["practical-simulations", "practical-simulations"],
    ["live-study-room", "live-study-room"],
    ["social", "social"],
    ["past-papers", "past-papers"],
    ["telegram-links", "telegram-links"],
    ["other-al-resources", "other-al-resources"],
    ["free-lesson-packs", "free-lesson-packs"],
    ["more", "more-learning-resources"]
  ].map(([navId, targetId]) => ({
    navId,
    element: document.getElementById(targetId)
  })).filter(item => item.element);

  let activeId = "home";
  let scrollFrame = 0;
  let pendingNavigation = null;

  function setActive(id) {
    const item = navItems.find(element => element.dataset.navId === id);
    if (!item) return;
    if (activeId === id && item.classList.contains("is-active")) return;

    activeId = id;
    navItems.forEach(element => {
      const active = element === item;
      element.classList.toggle("is-active", active);
      if (active) element.setAttribute("aria-current", "location");
      else element.removeAttribute("aria-current");
    });

    indicator.style.opacity = "1";
    indicator.style.height = item.offsetHeight + "px";
    indicator.style.transform = "translate3d(0," + item.offsetTop + "px,0)";

    if (item.offsetTop < nav.scrollTop || item.offsetTop + item.offsetHeight > nav.scrollTop + nav.clientHeight) {
      const targetTop = Math.max(0, item.offsetTop - nav.offsetTop - (nav.clientHeight - item.offsetHeight) / 2);
      nav.scrollTo({ top: targetTop, behavior: "smooth" });
    }
  }

  function updateSidebarFooterFade() {
    if (!footer) {
      sidebar.style.removeProperty("--sl-home-footer-opacity");
      sidebar.classList.remove("is-footer-hidden");
      document.documentElement.style.removeProperty("--sl-home-floating-footer-opacity");
      document.documentElement.style.removeProperty("--sl-home-floating-footer-lift");
      document.body.classList.remove("is-footer-near-floating-controls");
      return;
    }

    const footerRect = footer.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    // Keep the right-side shortcut row just above the footer as it enters view.
    // Use the actual footer position rather than hiding or layering buttons over it.
    const footerLift = Math.max(0, Math.ceil(viewportHeight - footerRect.top + 12));
    document.documentElement.style.setProperty("--sl-home-floating-footer-lift", footerLift + "px");
    document.documentElement.style.removeProperty("--sl-home-floating-footer-opacity");
    document.body.classList.remove("is-footer-near-floating-controls");

    // The desktop rail keeps its navigation visible and fades only its own quick-action dock.
    if (!desktopDock.matches) {
      sidebar.style.removeProperty("--sl-home-footer-opacity");
      sidebar.classList.remove("is-footer-hidden");
      return;
    }

    const sidebarRect = sidebar.getBoundingClientRect();
    const fadeLead = Math.min(160, Math.max(100, sidebarRect.height * 0.24));
    const fadeStart = sidebarRect.bottom + fadeLead;
    const fadeEnd = sidebarRect.top + 10;

    let opacity = 1;
    if (footerRect.bottom > sidebarRect.top && footerRect.top < fadeStart) {
      opacity = Math.max(0, Math.min(1, (footerRect.top - fadeEnd) / (fadeStart - fadeEnd)));
    }

    sidebar.style.setProperty("--sl-home-footer-opacity", opacity.toFixed(3));
    sidebar.classList.toggle("is-footer-hidden", opacity <= 0.025);
  }

  function syncFromScroll() {
    scrollFrame = 0;
    updateSidebarFooterFade();

    if (document.body.classList.contains("sl-community-open")) {
      setActive("social");
      return;
    }

    if (pendingNavigation) {
      const targetTop = pendingNavigation.element.getBoundingClientRect().top;
      const scrollOffset=presentation==="desktop"?112:Math.max(88,(header?.getBoundingClientRect().bottom||76)+12);
      if (Math.abs(targetTop - scrollOffset) <= 32 ||
          window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3) {
        pendingNavigation = null;
      } else {
        setActive(pendingNavigation.navId);
        return;
      }
    }

    const headerBottom = document.querySelector("header.site-header")
      ?.getBoundingClientRect().bottom || 82;
    // Activate a panel as soon as its heading enters the main viewing area,
    // not only after it passes the floating header. The old 185px cap left
    // Free Lesson Packs selected while Other A/L Resources filled the screen.
    const markerLine = Math.min(window.innerHeight*0.42,
      Math.max(headerBottom+100,window.innerHeight*0.36));
    // Re-sort on every scroll: CMS may have moved Free Lesson Packs and
    // Other A/L Resources since these targets were first collected.
    const orderedTargets=scrollTargets.filter(target=>
      target.element.isConnected && !target.element.hidden &&
      (target.navId!=="more" || [...target.element.parentElement.children]
        .slice([...target.element.parentElement.children].indexOf(target.element)+1)
        .some(node=>node.matches("section.sl-cms-section") && !node.hidden))
    ).sort((a,b)=>{
      const position=a.element.compareDocumentPosition(b.element);
      if(position & 4)return -1;
      if(position & 2)return 1;
      return 0;
    });
    let current=null;
    for(const target of orderedTargets){
      if(target.element.getBoundingClientRect().top<=markerLine)current=target;
    }
    // A 1px More anchor near the footer cannot always scroll to the
    // heading offset. Highlight it once the visitor reaches that boundary.
    const more=document.getElementById("more-learning-resources");
    const atPageEnd=window.scrollY+window.innerHeight>=
      document.documentElement.scrollHeight-3;
    if(atPageEnd && more?.getBoundingClientRect().top<=window.innerHeight-40)
      current=orderedTargets.find(target=>target.navId==="more")||current;
    setActive(current?.navId||"home");
  }

  function scheduleScrollSync() {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(syncFromScroll);
  }

  navItems.forEach(item => {
    item.addEventListener("click", event => {
      const id = item.dataset.navId;
      const targetId = id === "home" ? "home-overview"
        : id === "more" ? "more-learning-resources" : id;
      const target = document.getElementById(targetId);

      if (!target) return;
      event.preventDefault();

      pendingNavigation = { navId: id, element: target };
      setActive(id);
      closeResponsiveNavigation(presentation==="drawer");

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start"
      });

      if (window.history?.replaceState) {
        window.history.replaceState(null, "", "#" + targetId);
      }
    });
  });

  window.addEventListener("scrollend", () => {
    if (!pendingNavigation) return;
    pendingNavigation = null;
    scheduleScrollSync();
  }, { passive: true });

  const interruptPendingNavigation = () => {
    if (!pendingNavigation) return;
    pendingNavigation = null;
    scheduleScrollSync();
  };
  window.addEventListener("wheel", interruptPendingNavigation, { passive: true });
  window.addEventListener("touchstart", interruptPendingNavigation, { passive: true });
  window.addEventListener("keydown", event => {
    if (["PageDown", "PageUp", "Home", "End", "ArrowDown", "ArrowUp", " "].includes(event.key)) {
      interruptPendingNavigation();
    }
  });

  collapseButton.addEventListener("click", () => {
    if(presentation==="drawer"){closeResponsiveNavigation(true);return;}
    if(presentation==="rail")compactExpanded=!compactExpanded;
    else desktopCollapsed=!desktopCollapsed;
    applyNavigation();
  });

  const socialToggle = document.querySelector(".sl-feed-toggle");
  if (socialToggle) {
    const socialObserver = new MutationObserver(() => {
      if (socialToggle.getAttribute("aria-expanded") === "true"){closeResponsiveNavigation();setActive("social");}
      else scheduleScrollSync();
    });
    socialObserver.observe(socialToggle, { attributes: true, attributeFilter: ["aria-expanded"] });
  }

  window.addEventListener("scroll", scheduleScrollSync, { passive: true });
  window.addEventListener("resize", scheduleScrollSync);
  requestAnimationFrame(() => {
    setActive(activeId);
    scheduleScrollSync();
  });
})();
