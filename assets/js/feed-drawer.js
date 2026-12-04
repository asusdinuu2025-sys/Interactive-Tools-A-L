/* StudyLab Social floating panel. Feed data and moderation are provided by Supabase. */
(function () {
  "use strict";
  if (window.__studyLabFeedDrawerLoaded) return;
  window.__studyLabFeedDrawerLoaded = true;

  const header = document.querySelector(".site-header");
  const main = document.querySelector("main.container");
  if (!header || !main) return;

  const phoneToggle = document.querySelector('[data-sl-phone-tab="social"]');
  const isTablet = () => !phoneToggle && document.documentElement.hasAttribute("data-sl-tablet");
  const existingLayout = main.closest("#studyLabHomeLayout");
  const layout = existingLayout || document.createElement("div");
  layout.classList.add("sl-home-layout");
  layout.id = "studyLabHomeLayout";

  const content = existingLayout ? main.closest(".sl-home-content") : document.createElement("div");
  content.classList.add("sl-home-content");

  const panel = document.createElement("aside");
  panel.className = "sl-feed-panel";
  panel.id = "studyLabFeedPanel";
  panel.setAttribute("aria-label", "StudyLab Social");
  panel.setAttribute("aria-hidden", "true");
  panel.inert = true;
  panel.innerHTML = `
    <div class="sl-feed-inner">
      <div class="sl-feed-head">
        <div class="sl-feed-heading">
          <span class="sl-feed-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/></svg>
          </span>
          <div><h2 class="sl-feed-title">StudyLab Social</h2><p class="sl-feed-subtitle">Student community</p></div>
        </div>
        <div class="sl-feed-head-brand"><span class="sl-feed-mark" aria-hidden="true">✦</span><strong>StudyLab Social Network</strong></div>
        <div class="sl-feed-head-actions">
          <button class="sl-feed-refresh" type="button" aria-label="Refresh posts" title="Refresh posts"><svg class="sl-feed-refresh-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11a8 8 0 1 0-2.34 5.66"/><path d="M20 4v7h-7"/></svg></button>
          <button class="sl-feed-close" type="button" data-feed-close aria-label="Close Social panel" title="Close Social"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
        </div>
      </div>
      <form class="sl-feed-compose" aria-label="Create a feed post">
        <textarea maxlength="2000" disabled placeholder="Share something with other students..." aria-label="Write a post"></textarea>
        <div class="sl-feed-compose-foot">
          <span class="sl-feed-image-note"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></svg> Photos · up to 4 MB each · max 4 photos</span>
          <button class="sl-feed-post-button" type="button" disabled>Post</button>
        </div>
      </form>
      <div class="sl-feed-stream" role="feed" aria-label="Recent Social posts">
        <div class="sl-feed-empty">
          <span class="sl-feed-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/></svg></span>
          <h3>Your student social space starts here</h3>
          <p>Posts from StudyLab students will appear here, newest first.</p>
        </div>
      </div>
      <p class="sl-feed-setup-note" role="status">Connecting to StudyLab Social…</p>
    </div>`;

  // Full-screen layout: wider composer left, natural-flow feed centre, community rail right.
  const feedInner = panel.querySelector(".sl-feed-inner");
  const feedHead = feedInner.querySelector(".sl-feed-head");
  const headBrand = feedHead.querySelector(".sl-feed-head-brand");
  const headActions = feedHead.querySelector(".sl-feed-head-actions");
  const brandName = headBrand.querySelector("strong");
  const notificationToggle = document.createElement("button");
  notificationToggle.className = "sl-feed-notifications-toggle";
  notificationToggle.type = "button";
  notificationToggle.setAttribute("aria-label", "Notifications");
  notificationToggle.setAttribute("aria-expanded", "false");
  notificationToggle.title = "Notifications";
  notificationToggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span class="sl-feed-notification-badge" hidden></span>';
  headActions.insertBefore(notificationToggle, headActions.firstChild);

  const composer = feedInner.querySelector(".sl-feed-compose");
  const feedStage = document.createElement("div");
  feedStage.className = "sl-feed-stage";
  const leftRail = document.createElement("aside");
  leftRail.className = "sl-feed-left-rail";
  leftRail.setAttribute("aria-label", "Create a post");
  const center = document.createElement("main");
  center.className = "sl-feed-center";
  const rightRail = document.createElement("aside");
  rightRail.className = "sl-feed-right-rail";
  rightRail.setAttribute("aria-label", "StudyLab Social community");
  const communityIntro = document.createElement("section");
  communityIntro.className = "sl-feed-community-intro";
  communityIntro.innerHTML = '<div class="sl-feed-community-cover"></div><div class="sl-feed-community-intro-copy"><span class="sl-feed-community-kicker">STUDYLAB COMMUNITY</span><h2>StudyLab Social</h2><p>A shared space for A/L students</p></div>';
  const membersCard = document.createElement("section");
  membersCard.className = "sl-feed-members-card";
  membersCard.innerHTML = '<div class="sl-feed-members-heading"><strong>Community profiles</strong><span>From recent posts</span></div><div class="sl-feed-member-list" aria-live="polite"><p class="sl-feed-members-empty">Student profiles will appear here as they post.</p></div>';
  feedInner.parentNode.replaceChild(feedStage, feedInner);
  feedInner.removeChild(feedHead);
  panel.insertBefore(feedHead, feedStage);
  leftRail.append(composer);
  center.append(feedInner);
  rightRail.append(membersCard);
  feedStage.append(leftRail, center, rightRail);

  const actions = header.querySelector(".header-actions");
  if (!actions) return;
  const toggle = phoneToggle || document.createElement("button");
  toggle.classList.add("sl-feed-toggle");
  if (!phoneToggle) toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-label", "Open StudyLab Social");
  toggle.title = "StudyLab Social";
  if (!phoneToggle) toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/></svg><span>Social</span>';

  if (!phoneToggle) actions.insertBefore(toggle, actions.firstChild);

  // Add a second, labelled shortcut to the floating utility row.
  // The existing header Social icon remains in its original position and style.
  const floatingShortcut = document.createElement("button");
  floatingShortcut.className = "sl-feed-floating-shortcut";
  floatingShortcut.type = "button";
  floatingShortcut.setAttribute("aria-label", "Open StudyLab Social");
  floatingShortcut.title = "Social";
  floatingShortcut.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 13h5"/></svg><span>Social</span>';
  if (!phoneToggle) {
    floatingShortcut.addEventListener("click", () => toggle.click());
    document.body.append(floatingShortcut);
  }
  const stream = feedInner.querySelector(".sl-feed-stream");
  const community = document.createElement("details");
  const controls = document.createElement("div");
  const clip = document.createElement("div");
  {
    const chat = document.createElement("a");
    chat.className = "sl-phone-community-chat";
    chat.href = "#study-chat";
    chat.textContent = "Chat";
    chat.setAttribute("aria-label", "Open StudyLab Chat");
    chat.addEventListener("click", event => {
      if (!isTablet()) return;
      const launcher = document.querySelector("[data-chat-button]");
      if (!launcher) return;
      event.preventDefault();
      event.stopPropagation();
      closeFeed();
      if (launcher.getAttribute("aria-expanded") !== "true") launcher.click();
    });
    const toolbar = document.createElement("div");
    toolbar.className = "sl-phone-social-tools";
    toolbar.setAttribute("aria-label", "Social tools");
    const friends = document.createElement("button");
    friends.className = "sl-phone-friends";
    friends.type = "button";
    friends.textContent = "Friends";
    friends.setAttribute("aria-expanded", "false");
    friends.setAttribute("aria-controls", "slPhoneSocialFriends");
    toolbar.append(chat, friends);
    community.className = "sl-phone-community";
    community.id = "slPhoneSocialFriends";
    const summary = document.createElement("summary");
    summary.textContent = "People";
    summary.hidden = true;
    const syncFriends = () => friends.setAttribute("aria-expanded", String(community.open));
    friends.addEventListener("click", () => {
      community.open = !community.open;
      syncFriends();
    });
    community.addEventListener("toggle", syncFriends);
    controls.className = "sl-phone-feed-controls";
    clip.className = "sl-phone-feed-controls-clip";
    community.append(summary);
    clip.append(toolbar, community);
    controls.append(clip);
    feedStage.prepend(controls);
  }
  if (existingLayout) {
    if (!content.contains(header)) content.prepend(header);
  } else {
    header.before(layout);
    content.append(header, main);
    layout.append(content);
  }
  layout.append(panel);
  const backdrop = document.createElement("button");
  backdrop.className = "sl-feed-backdrop";
  backdrop.type = "button";
  backdrop.setAttribute("aria-label", "Close Social panel");
  backdrop.hidden = true;
  layout.insertBefore(backdrop, panel);

  let previousFocus = null;
  let compactFeed;
  panel.dataset.size = "full";
  function syncFeedLayout() {
    const next = Boolean(phoneToggle || isTablet());
    if (compactFeed === next) return;
    compactFeed = next;
    const open = toggle.getAttribute("aria-expanded") === "true";
    const scrollTop = stream.scrollTop;
    const focused = document.activeElement;
    const selection = composer.contains(focused) ? document.getSelection() : null;
    const anchor = selection?.anchorNode;
    const focus = selection?.focusNode;
    const anchorOffset = selection?.anchorOffset;
    const focusOffset = selection?.focusOffset;
    if (compactFeed) {
      panel.dataset.phoneFeed = "true";
      controls.hidden = false;
      clip.insertBefore(leftRail, community);
      community.append(rightRail);
    } else {
      delete panel.dataset.phoneFeed;
      feedStage.insertBefore(leftRail, center);
      feedStage.append(rightRail);
      controls.hidden = true;
    }
    brandName.textContent = compactFeed ? "Social" : "StudyLab Social Network";
    content.inert = open && compactFeed;
    backdrop.hidden = !open || compactFeed;
    stream.scrollTop = scrollTop;

    if (!open || !panel.contains(focused)) return;
    if (focused.closest("[hidden]") || (compactFeed && rightRail.contains(focused) && !community.open)) {
      panel.querySelector("[data-feed-close]").focus({preventScroll: true});
    } else if (document.activeElement !== focused) {
      focused.focus({preventScroll: true});
      if (anchor && focus && composer.contains(anchor) && composer.contains(focus)) {
        selection.setBaseAndExtent(anchor, anchorOffset, focus, focusOffset);
      }
    }
  }
  syncFeedLayout();
  window.addEventListener("studylab:layout-change", syncFeedLayout);
  panel.querySelector(".sl-feed-refresh")?.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("studylab-social-refresh"));
  });
  function closeFloatingTools() {
    [
      "[data-chat-close]",
      "[data-feedback-close]",
      "[data-ai-close]",
      "[data-pet-close]",
      "#studyQuickAccessPanel .study-quick-close",
      "#studyQuickAccessPanel [aria-label='Close Quick Access']"
    ].forEach(selector => {
      const close = document.querySelector(selector);
      if (close && close.offsetParent !== null) close.click();
    });
  }

  function setOpen(open) {
    if (phoneToggle && (toggle.getAttribute("aria-expanded") === "true") === open) return;
    if (open) {
      closeFloatingTools();
      panel.dataset.size = "full";
    }
    layout.classList.toggle("is-feed-open", open);
    document.body.classList.toggle("sl-community-open", open);
    backdrop.hidden = !open || compactFeed;
    toggle.setAttribute("aria-expanded", String(open));
    panel.setAttribute("aria-hidden", String(!open));
    panel.inert = !open;
    content.inert = open && compactFeed;
    window.dispatchEvent(new CustomEvent("studylab:social-visibility",{detail:{open}}));
    if (open) {
      previousFocus = document.activeElement;
      window.setTimeout(() => {
        if (toggle.getAttribute("aria-expanded") === "true") panel.querySelector("[data-feed-close]")?.focus({preventScroll: true});
      }, 80);
    } else {
      // Reset the notification overlay when closing Social, so it never
      // reopens with an old popover or stale expanded accessibility state.
      const notifications = panel.querySelector(".sl-feed-notification-popover");
      if (notifications) notifications.hidden = true;
      panel.querySelector(".sl-feed-notifications-toggle")?.setAttribute("aria-expanded", "false");
      if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
      if (!phoneToggle || document.activeElement === document.body) toggle.focus({ preventScroll: true });
    }
  }
  function closeFeed() {
    if (phoneToggle && ["#study-social", "#social"].includes(location.hash)) {
      location.hash = "home-overview";
    } else setOpen(false);
  }
  if (phoneToggle) window.StudyLabPhoneSocial = setOpen;
  else toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  panel.querySelector("[data-feed-close]").addEventListener("click", closeFeed);
  backdrop.addEventListener("click", closeFeed);
  document.addEventListener("keydown", event => {
    // The active account or Social modal owns focus and Escape.
    if (event.defaultPrevented) return;
    if (document.querySelector("#slProfileViewer:not([hidden]),#slProfileDeleteConfirmation:not([hidden]),#profileModal:not([hidden]),#studylab-auth-gateway:not([hidden]),.sl-social-modal[open],.sl-guardian-notice[open]")) return;
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      closeFeed();
      return;
    }
    if (event.key !== "Tab" || !isOpen || phoneToggle) return;
    const focusable = [...panel.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(element => !element.closest("[hidden],[inert],[aria-hidden='true']") &&
      (!element.closest("details:not([open])") || Boolean(element.closest("summary"))));
    if (!focusable.length) {
      event.preventDefault();
      panel.querySelector("[data-feed-close]")?.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });
  if(!phoneToggle&&location.hash==="#study-social"){history.replaceState(null,"",location.pathname+location.search);window.setTimeout(()=>{setOpen(true);window.dispatchEvent(new Event("studylab-social-refresh"));},0);}
  window.addEventListener("resize", () => {
    document.body.classList.toggle("sl-community-open", toggle.getAttribute("aria-expanded") === "true");
  });
})();
