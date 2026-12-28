/* =========================================================
   STUDY LAB — SHARED STUDY CHAT
   Realtime Supabase chat with profiles, replies, reactions and author controls.
   ========================================================= */

(function () {
  "use strict";

  const pagePath = window.location.pathname.replace(/\/+$/, "") || "/";
  const normalizedPath = pagePath.toLowerCase();
  const isHomePage = normalizedPath === "/" || normalizedPath.endsWith("/index.html");
  // Netlify may serve the same page through either /study-room.html or a clean /study-room route.
  const isStudyRoomPage = /\/study-room(?:\.html)?$/i.test(normalizedPath);
  if (!isHomePage && !isStudyRoomPage) return;

  const CONFIG = {
    supabaseUrl: "https://zpvatyxdbshjuqgtexzw.supabase.co",
    supabasePublishableKey: "sb_publishable_zd8S3PcyicJX6Cgyh0ez8A_sUSTCuiB",
    table: "studylab_chat_messages",
    maxMessages: 100,
    initialMessagePage: 25,
    olderMessagePage: 25,
    maxLength: 500,
    rateLimitMs: 2500,
    imageBucket:"studylab-chat-images",
    fileBucket:"studylab-chat-files",
    maxImages:3,
    maxImageBytes:1048576,
    maxSourceBytes:12*1048576,
    maxFiles:2,
    maxFileBytes:5*1048576
  };

  const CHAT_MARKUP = `
    <div class="study-chat" data-study-chat>
      <button
        type="button"
        class="study-chat-button"
        data-chat-button
        aria-expanded="false"
        aria-controls="studyLabChatPanel"
        aria-label="Open StudyLab chat"
      >
        <span class="study-chat-button-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.6-.8L4 21l1.7-4.8A8.5 8.5 0 1 1 21 11.5Z"/><path d="M9 10h7m-7 4h4"/></svg></span>
        <span>Chat</span>
        <span class="study-chat-unread" data-chat-unread hidden aria-label="Unread messages"></span>
      </button>

      <aside
        class="study-chat-panel"
        id="studyLabChatPanel"
        data-chat-panel
        hidden
        aria-label="StudyLab chat"
      >
        <div class="study-chat-head">
          <div class="study-chat-title-wrap">
            <h2 class="study-chat-title">StudyLab Chat</h2>
            <div class="study-chat-meta">
              <span class="study-chat-status-dot is-offline" data-chat-status-dot aria-hidden="true"></span>
              <span data-chat-status>Connecting…</span>
            </div>
          </div>
          <div class="study-chat-head-actions"><button type="button" class="study-chat-expand" data-chat-customize aria-expanded="false" aria-controls="studyChatPlusBar" aria-label="Show StudyLab Plus chat styles" title="Chat styles">Aa</button><button type="button" class="study-chat-expand sl-chat-mute" data-chat-mute aria-pressed="true" aria-label="Mute chat notifications" title="Mute chat notifications"></button>
            <button type="button" class="study-chat-expand" data-chat-expand
              aria-label="Expand chat window" aria-pressed="false" title="Expand chat">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/>
              </svg>
            </button>
            <button type="button" class="study-chat-close" data-chat-close aria-label="Close chat">×</button>
          </div>
        </div>

        <section class="study-chat-plus-bar" id="studyChatPlusBar" data-chat-plus-bar hidden aria-label="StudyLab Plus chat styles">
          <div class="study-chat-plus-bar-head">
            <div><strong>StudyLab Plus Styles</strong><small data-chat-plus-status>Loading your saved chat styles…</small></div>
            <button type="button" data-chat-plus-open-studio>Open Studio</button>
          </div>
          <div class="study-chat-plus-groups">
            <div class="study-chat-plus-group">
              <span>Bubble colour</span>
              <div class="study-chat-plus-options" data-chat-bubble-options role="group" aria-label="Chat bubble colour"></div>
            </div>
            <div class="study-chat-plus-group">
              <span>Message font</span>
              <div class="study-chat-plus-options" data-chat-font-options role="group" aria-label="Chat message font"></div>
            </div>
          </div>
          <div class="study-chat-plus-preview-wrap">
            <span>Live preview</span>
            <article class="study-chat-message own study-chat-plus-preview" data-chat-plus-preview>
              <strong>You</strong>
              <p class="study-chat-message-text" data-chat-plus-preview-text>Ready for another focused study session.</p>
            </article>
          </div>
        </section>

        <div class="study-chat-list" data-chat-list aria-live="polite"></div>
        <div class="study-chat-typing" data-chat-typing hidden aria-live="polite">
          <span class="study-chat-typing-dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <span data-chat-typing-label>Typing…</span>
        </div>

        <form class="study-chat-compose" data-chat-form>
          <div class="study-chat-context" data-chat-context hidden>
            <span data-chat-context-text></span>
            <button type="button" data-chat-context-cancel aria-label="Cancel reply or edit">×</button>
          </div>
          <div class="study-chat-feedback" data-chat-feedback role="status" hidden></div>
          <div class="study-chat-attachment-preview" data-chat-attachment-preview hidden></div>
          <input type="file" data-chat-image-input accept="image/jpeg,image/png,image/webp" multiple hidden aria-label="Attach up to three images" />
          <input type="file" data-chat-file-input accept=".pdf,.docx,.pptx,.txt" multiple hidden aria-label="Attach up to two study documents, 5 MB each" />
          <div class="study-chat-editorline">
            <button type="button" class="study-chat-attachments-toggle"
              data-chat-attachments-toggle aria-label="Add photo or document"
              aria-expanded="false" aria-haspopup="true" title="Attach">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M8 12.5 14.4 6a3.4 3.4 0 0 1 4.8 4.8l-8.3 8.3a5 5 0 0 1-7.1-7.1l8.6-8.6"/>
              </svg>
            </button>
            <div class="study-chat-attachment-menu" data-chat-attachment-menu hidden>
              <button type="button" class="study-chat-attach" data-chat-attach
                aria-label="Attach images" title="Add up to three images">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.3"/>
                  <path d="m4 17 5-5 3 3 3-4 5 6"/>
                </svg><span>Image</span>
              </button>
              <button type="button" class="study-chat-file-attach" data-chat-file-attach
                aria-label="Attach study documents" title="PDF, DOCX, PPTX or TXT · 5 MB each" disabled>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/>
                  <path d="M14 2v6h6M8 13h8M8 17h8"/>
                </svg><span>File</span>
              </button>
            </div>
            <div class="study-chat-input-wrap">
              <textarea class="study-chat-input" data-chat-input rows="1" maxlength="500"
                autocomplete="off" spellcheck="true" placeholder="Message…"
                aria-label="Type a study-related message"></textarea>
              <span class="study-chat-watermark">Educational purposes only • Keep it study-related</span>
            </div>
            <button type="submit" class="study-chat-send" data-chat-send disabled aria-label="Send message" title="Send">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4 20-7Z"/>
              </svg>
            </button>
            <span class="study-chat-compose-meta" data-chat-count>0/500</span>
          </div>
        </form>
      </aside>
    </div>
  `;

  if (!document.querySelector("[data-study-chat]")) {
    document.body.insertAdjacentHTML("beforeend", CHAT_MARKUP);
  }

  const root = document.querySelector("[data-study-chat]");
  if (!root) return;

  const button = root.querySelector("[data-chat-button]");
  const panel = root.querySelector("[data-chat-panel]");
  const plusToggle = panel.querySelector("[data-chat-customize]");
  const plusBar = panel.querySelector("[data-chat-plus-bar]");
  const plusStatus = panel.querySelector("[data-chat-plus-status]");
  const plusBubbleOptions = panel.querySelector("[data-chat-bubble-options]");
  const plusFontOptions = panel.querySelector("[data-chat-font-options]");
  const plusPreview = panel.querySelector("[data-chat-plus-preview]");
  const plusPreviewText = panel.querySelector("[data-chat-plus-preview-text]");
  const plusStudioButton = panel.querySelector("[data-chat-plus-open-studio]");

  const plusBubbleChoices = [
    ["default","Original"],["violet","Violet"],["cyan","Cyan"],
    ["rose","Rose"],["mint","Mint"],["gold","Gold"]
  ];
  const plusFontChoices = [
    ["default","Default"],["clean","Clean"],["classic","Classic"],
    ["mono","Mono"],["italic","Italic"],["rog","ROG"]
  ];
  let chatPlusStyleRevision = 0;
  let activeChatAppearance = null;

  function paintChatPlusPreview(state) {
    if (!plusPreview || !state) return;
    const bubbleClass = ({default:"default",cyan:"ocean",mint:"emerald",violet:"violet",gold:"amber",rose:"sunset"})[state.bubble || "default"] || "default";
    const fontClass = ({default:"standard",clean:"glow",classic:"gradient",mono:"mono",italic:"gradient",rog:"bold"})[state.chatFont || "default"] || "standard";
    plusPreview.className = "px-2.5 py-0.5 rounded-lg border text-[10.5px] plus-bubble-" + bubbleClass + " plus-font-" + fontClass;
    plusPreview.dataset.plusBubble = state.bubble || "default";
    plusPreview.dataset.plusChatFont = state.chatFont || "default";
    if (plusPreviewText) {
      plusPreviewText.dataset.plusChatFont = state.chatFont || "default";
      plusPreviewText.textContent = "Ready for another focused study session.";
    }
    for (const [container, key] of [
      [plusBubbleOptions, "bubble"],
      [plusFontOptions, "chatFont"]
    ]) {
      if (!container) continue;
      for (const chip of container.querySelectorAll("button")) {
        const selected = chip.dataset.styleValue === (state[key] || "default");
        chip.setAttribute("aria-pressed", String(selected));
        chip.classList.toggle("is-selected", selected);
        chip.classList.toggle("active", selected);
      }
    }
  }

  function renderChatPlusOptions() {
    const createOptions = (container, choices, key) => {
      if (!container) return;
      if (container.childElementCount) {
        for (const chip of container.querySelectorAll("button[data-style-value]")) {
          if (chip.dataset.chatStyleBound === "true") continue;
          chip.dataset.chatStyleBound = "true";
          chip.addEventListener("click", () => void applyChatPlusStyle(key, chip.dataset.styleValue));
        }
        return;
      }
      for (const [value, label] of choices) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "study-chat-plus-chip";
        chip.dataset.styleValue = value;
        chip.textContent = label;
        chip.setAttribute("aria-pressed", "false");
        chip.addEventListener("click", () => void applyChatPlusStyle(key, value));
        container.append(chip);
      }
    };
    createOptions(plusBubbleOptions, plusBubbleChoices, "bubble");
    createOptions(plusFontOptions, plusFontChoices, "chatFont");
  }

  async function refreshChatPlusStyles() {
    const revision = ++chatPlusStyleRevision;
    renderChatPlusOptions();
    try {
      await window.StudyLabAccount?.ready;
      const state = await window.StudyLabPlus?.ownAppearance?.();
      if (revision !== chatPlusStyleRevision || !state) return;
      activeChatAppearance = state;
      paintChatPlusPreview(state);
      if (list) list.querySelectorAll(".study-chat-message.own").forEach(article => {
        const bubble = ({default:"default",cyan:"ocean",mint:"emerald",violet:"violet",gold:"amber",rose:"sunset"})[state.bubble || "default"] || "default";
        const font = ({default:"standard",clean:"glow",classic:"gradient",mono:"mono",italic:"gradient",rog:"bold"})[state.chatFont || "default"] || "standard";
        article.classList.remove("plus-bubble-default","plus-bubble-ocean","plus-bubble-emerald","plus-bubble-violet","plus-bubble-amber","plus-bubble-sunset");
        article.classList.add("plus-bubble-" + (state.active ? bubble : "default"));
        const content = article.querySelector(".study-chat-message-text");
        content?.classList.remove("plus-font-standard","plus-font-glow","plus-font-gradient","plus-font-mono","plus-font-bold");
        content?.classList.add("plus-font-" + (state.active ? font : "standard"));
      });
      if (plusStatus) {
        plusStatus.textContent = state.active
          ? "Your saved Plus appearance"
          : "Preview styles below · Plus required to apply";
      }
    } catch (_) {
      if (plusStatus) plusStatus.textContent = "Chat styles are temporarily unavailable.";
    }
  }

  async function applyChatPlusStyle(key, value) {
    if (plusStatus) plusStatus.textContent = "Saving your chat appearance…";
    for (const chip of panel.querySelectorAll(".study-chat-plus-chip")) chip.disabled = true;
    try {
      const saved = await window.StudyLabPlus?.savePreference?.(key, value);
      if (saved) {
        await refreshChatPlusStyles();
        if (plusStatus) plusStatus.textContent = "Saved to your StudyLab account";
      } else {
        await refreshChatPlusStyles();
        if (plusStatus) plusStatus.textContent = "An active Plus membership is required to apply styles.";
      }
    } catch (error) {
      if (plusStatus) plusStatus.textContent = error?.message || "Could not save this style.";
    } finally {
      for (const chip of panel.querySelectorAll(".study-chat-plus-chip")) chip.disabled = false;
    }
  }

  function setChatPlusBar(open) {
    if (!plusBar || !plusToggle) return;
    plusBar.hidden = !open;
    plusBar.classList.toggle("hidden", !open);
    plusBar.classList.toggle("is-open", Boolean(open));
    plusToggle.setAttribute("aria-expanded", String(Boolean(open)));
    plusToggle.setAttribute("aria-label", open ? "Hide StudyLab Plus chat styles" : "Show StudyLab Plus chat styles");
    if (open) void refreshChatPlusStyles();
  }

  plusToggle?.addEventListener("click", () => setChatPlusBar(plusBar.hidden));
  plusStudioButton?.addEventListener("click", () => window.StudyLabPlus?.openStudio("bubble"));
  document.addEventListener("studylab:plus-changed", () => {
    if (plusBar && !plusBar.hidden) void refreshChatPlusStyles();
  });
  window.addEventListener("studylab:plus-refresh-from-room", () => {
    if (plusBar && !plusBar.hidden) void refreshChatPlusStyles();
  });
  // The fixed Home top bar can wrap on narrow phones. Measure its actual
  // bottom edge so the Chat title never sits behind the header.
  const mobileHomeHeader = isHomePage ? document.querySelector("header.site-header") : null;
  function syncMobileChatHeaderOffset(){
    if(!mobileHomeHeader || window.innerWidth>760)return;
    const headerBottom = mobileHomeHeader.getBoundingClientRect().bottom;
    panel.style.setProperty("--sl-chat-mobile-top", Math.max(82,Math.ceil(headerBottom+12))+"px");
  }
  if(mobileHomeHeader){
    syncMobileChatHeaderOffset();
    window.addEventListener("resize",syncMobileChatHeaderOffset,{passive:true});
    if(typeof ResizeObserver!=="undefined"){
      new ResizeObserver(syncMobileChatHeaderOffset).observe(mobileHomeHeader);
    }
  }
  const closeButton = root.querySelector("[data-chat-close]");
  const expandButton = root.querySelector("[data-chat-expand]");
  const list = root.querySelector("[data-chat-list]");
  let hasOlderMessages = false;
  let loadingOlderMessages = false;
  let initialMessagesLoaded = false;
  const form = root.querySelector("[data-chat-form]");
  const input = root.querySelector("[data-chat-input]");
  const sendButton = root.querySelector("[data-chat-send]");
  const charCount = root.querySelector("[data-chat-count]");
  const statusDot = root.querySelector("[data-chat-status-dot]");
  const statusText = root.querySelector("[data-chat-status]");
  const unread = root.querySelector("[data-chat-unread]");
  const inputWrap = root.querySelector(".study-chat-input-wrap");
  const contextBar = root.querySelector("[data-chat-context]");
  const contextText = root.querySelector("[data-chat-context-text]");
  const cancelContext = root.querySelector("[data-chat-context-cancel]");
  const feedback = root.querySelector("[data-chat-feedback]");
  const typingBar = root.querySelector("[data-chat-typing]");
  const typingLabel = root.querySelector("[data-chat-typing-label]");
  const imageInput = root.querySelector("[data-chat-image-input]");
  const fileInput = root.querySelector("[data-chat-file-input]");
  const attachButton = root.querySelector("[data-chat-attach]");
  const fileButton = root.querySelector("[data-chat-file-attach]");
  const attachmentsToggle = root.querySelector("[data-chat-attachments-toggle]");
  const attachmentsMenu = root.querySelector("[data-chat-attachment-menu]");
  let attachmentMenuClosing = 0;
  function setAttachmentMenu(open) {
    if (!attachmentsMenu || !attachmentsToggle) return;
    clearTimeout(attachmentMenuClosing);
    if (open) {
      if (attachmentsToggle.disabled) return;
      attachmentsMenu.hidden = false;
      // Next paint animates a lightweight two-choice panel.
      requestAnimationFrame(()=>{
        if(!attachmentsMenu.hidden &&
           attachmentsToggle.getAttribute("aria-expanded")==="true")
          attachmentsMenu.classList.add("is-open");
      });
    } else {
      attachmentsMenu.classList.remove("is-open");
      attachmentMenuClosing = window.setTimeout(()=>{
        if (!attachmentsMenu.classList.contains("is-open")) attachmentsMenu.hidden = true;
      },180);
    }
    attachmentsToggle.setAttribute("aria-expanded",String(open));
  }
  const attachPreview = root.querySelector("[data-chat-attachment-preview]");
  let pendingImages = [];
  let pendingFiles = [];
  let fileSharingAvailable = false;
  const chatMessageColumns = "id,message,created_at,session_id,user_id,nickname,reply_to,edited_at,image_paths";
  const selectMessageColumns = () => chatMessageColumns +
    (fileSharingAvailable ? ",file_attachments" : "");
  let typingIdleTimer=0,lastTypingSent=0,channelSubscribed=false,typingActive=false;
  const imageUrlCache = new Map();
  const fileUrlCache = new Map();

  const sessionKey =
    sessionStorage.getItem("studylab_chat_session") ||
    (window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : "guest-" + Date.now() + "-" + Math.random().toString(36).slice(2));

  sessionStorage.setItem("studylab_chat_session", sessionKey);

  let client = null;
  let userId = null;
  let nickname = "Student";
  let channel = null;
  let reconnectTimer = 0;
  let reconnectAttempts = 0;
  let reconnecting = false;
  let syncingMessages = false;
  let syncRequested = false;
  let lastChatSyncAt = 0;
  let messageEventSeq = 0;
  let isOpen = false;
  let chatMaintenance = "";
  let isExpanded = false;
  let chatPanelMotionTimer = 0;
  const composerBannerTimers = new WeakMap();
  const composerBannerRevisions = new WeakMap();
  const reducedChatMotion = () => Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.slLite === "on" ||
    document.documentElement.dataset.slPerformance === "lite"
  );
  function setComposerBannerVisible(node, visible) {
    if (!node) return;
    const revision = (composerBannerRevisions.get(node) || 0) + 1;
    composerBannerRevisions.set(node, revision);
    const pending = composerBannerTimers.get(node);
    if (pending) clearTimeout(pending);
    if (visible) {
      node.hidden = false;
      requestAnimationFrame(() => {
        if (composerBannerRevisions.get(node) === revision && !node.hidden)
          node.classList.add("is-visible");
      });
      return;
    }
    node.classList.remove("is-visible");
    if (reducedChatMotion()) {
      node.hidden = true;
      return;
    }
    const timer = window.setTimeout(() => {
      if (composerBannerRevisions.get(node) === revision &&
          !node.classList.contains("is-visible")) node.hidden = true;
    }, 240);
    composerBannerTimers.set(node, timer);
  }
  let isChatModerator = false;
  let unreadCount = 0;
  const muteButton=root.querySelector("[data-chat-mute]");
  let notificationState={enabled:true,seen:0}, notificationUser="", toastQueue=[],toastTimers=new Map(),previewPending=new Map(),previewTimer=0,previewEpoch=0,previewBusy=false;
  let chatSoundContext=null;
  function playChatNotification(){if(!notificationState.enabled||document.hidden||isOpen)return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!chatSoundContext||chatSoundContext.state==="closed")chatSoundContext=new Audio();const ctx=chatSoundContext;if(ctx.state!=="running")return;const oscillator=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;oscillator.type="sine";oscillator.frequency.value=740;gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.16,now+.018);gain.gain.exponentialRampToValueAtTime(.0001,now+.18);oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now);oscillator.stop(now+.19);oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};}catch(_){/* Audio is optional and never interrupts chat. */}}
  root.addEventListener("pointerdown",()=>{try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!chatSoundContext||chatSoundContext.state==="closed")chatSoundContext=new Audio();if(chatSoundContext.state==="suspended")void chatSoundContext.resume().catch(()=>{});}catch(_){}} ,{once:true});
  let chatImageViewer=null,chatViewerItems=[],chatViewerIndex=0;
  function ensureChatImageViewer(){
    if(chatImageViewer)return chatImageViewer;
    const dialog=document.createElement("dialog");dialog.className="sl-chat-image-viewer";dialog.setAttribute("aria-label","Chat image viewer");
    const frame=document.createElement("div");frame.className="sl-chat-image-viewer-frame";
    const image=document.createElement("img");image.className="sl-chat-image-viewer-image";image.alt="";
    const caption=document.createElement("p");caption.className="sl-chat-image-viewer-caption";
    const close=document.createElement("button");close.type="button";close.className="sl-chat-image-viewer-close";close.setAttribute("aria-label","Close image viewer");close.textContent="×";close.addEventListener("click",()=>dialog.close());
    const previous=document.createElement("button");previous.type="button";previous.className="sl-chat-image-viewer-nav is-previous";previous.setAttribute("aria-label","Previous image");previous.textContent="‹";previous.addEventListener("click",()=>showChatImage(chatViewerIndex-1));
    const next=document.createElement("button");next.type="button";next.className="sl-chat-image-viewer-nav is-next";next.setAttribute("aria-label","Next image");next.textContent="›";next.addEventListener("click",()=>showChatImage(chatViewerIndex+1));
    frame.append(image,previous,next,close,caption);dialog.append(frame);dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close();});
    dialog.addEventListener("keydown",event=>{if(event.key==="ArrowLeft"&&chatViewerItems.length>1){event.preventDefault();showChatImage(chatViewerIndex-1);}if(event.key==="ArrowRight"&&chatViewerItems.length>1){event.preventDefault();showChatImage(chatViewerIndex+1);}});
    dialog.addEventListener("close",()=>{image.removeAttribute("src");image.alt="";chatViewerItems=[];});
    document.body.append(dialog);chatImageViewer=dialog;return dialog;
  }
  function showChatImage(index){
    if(!chatViewerItems.length)return;
    chatViewerIndex=(index+chatViewerItems.length)%chatViewerItems.length;
    const dialog=ensureChatImageViewer(),image=dialog.querySelector(".sl-chat-image-viewer-image"),caption=dialog.querySelector(".sl-chat-image-viewer-caption");
    const item=chatViewerItems[chatViewerIndex];image.src=item.src;image.alt=item.alt||"Study chat image";
    caption.textContent=chatViewerItems.length>1?(chatViewerIndex+1)+" of "+chatViewerItems.length:"";
    dialog.querySelector(".is-previous").hidden=chatViewerItems.length<2;
    dialog.querySelector(".is-next").hidden=chatViewerItems.length<2;
    if(!dialog.open){if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");}
  }
  const toastHost=document.createElement("div");toastHost.className="sl-chat-toasts";toastHost.setAttribute("aria-label","Chat notifications");document.body.append(toastHost);
  const notifyKey=()=>"studylab-chat-notifications-v2:"+notificationUser;
  function saveNotifications(){if(notificationUser)try{localStorage.setItem(notifyKey(),JSON.stringify(notificationState));}catch(_){}}
  function clearToasts(){previewEpoch++;clearTimeout(previewTimer);previewTimer=0;previewPending.clear();toastQueue=[];for(const timer of toastTimers.values())clearTimeout(timer);toastTimers.clear();toastHost.replaceChildren();}
  function paintMute(){if(!muteButton)return;const enabled=notificationState.enabled;muteButton.setAttribute("aria-pressed",String(enabled));muteButton.title=enabled?"Mute chat notifications":"Enable chat notifications";muteButton.setAttribute("aria-label",muteButton.title);muteButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'+(!enabled?'<path d="M3 3l18 18"/>':'')+'</svg>';}
  function readStoredNotifications(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  }
  function readNotificationState() {
    notificationUser = userId || "";
    const activatedAt = Date.now();
    const saved = readStoredNotifications(notifyKey());
    if (typeof saved?.enabled === "boolean") {
      notificationState = {enabled: saved.enabled, seen: Number(saved.seen) || activatedAt};
    } else {
      // The old default and an old manual mute used the same value. Reset those
      // once, and keep later choices separate from any still-open older tabs.
      const legacy = readStoredNotifications("studylab-chat-notifications-v1:" + notificationUser);
      const previousSeen = Number(legacy?.seen) || 0;
      notificationState = {
        enabled: true,
        seen: legacy?.enabled === true && previousSeen ? previousSeen : Math.max(activatedAt, previousSeen),
      };
      saveNotifications();
    }
    paintMute();
  }
  function markChatSeen(){const timestamps=[...messagesById.values()].map(r=>Date.parse(r.created_at)).filter(Number.isFinite);notificationState.seen=Math.max(notificationState.seen,...timestamps, timestamps.length?0:(notificationState.seen||Date.now()));saveNotifications();setUnread(0);clearToasts();}
  function reconcileUnread(rows){if(!notificationState.enabled||isOpen&&!document.hidden){markChatSeen();return;}setUnread(rows.filter(r=>r.user_id!==userId&&Date.parse(r.created_at)>notificationState.seen).length);}
  function pumpToasts(){if(!notificationState.enabled||document.hidden||isOpen){clearToasts();return;}
    while(toastTimers.size<2&&toastQueue.length){const row=toastQueue.shift(),item=document.createElement("button");item.type="button";item.className="sl-chat-toast";item.dataset.chatToastId=String(row.id);const name=document.createElement("strong"),body=document.createElement("span");name.textContent=String(row.nickname||"Student");body.textContent=String(row.message||"New attachment");item.append(name,body);item.onclick=()=>setOpen(true);toastHost.append(item);const timer=setTimeout(()=>{toastTimers.delete(row.id);item.remove();pumpToasts();},3000);toastTimers.set(row.id,timer);}
  }
  function canPreview(){return notificationState.enabled&&!document.hidden&&!isOpen&&window.StudyLabAccount?.getUser?.()?.id===notificationUser;}
  function schedulePreview(delay=0){if(previewTimer||previewBusy||!previewPending.size||!canPreview())return;previewTimer=setTimeout(()=>{previewTimer=0;void flushPreviews();},delay);}
  async function flushPreviews(){
    if(!canPreview()||!client){clearToasts();return;}
    if(previewBusy)return;previewBusy=true;const epoch=previewEpoch;
    try{
      const now=Date.now();for(const [id,expiry] of previewPending)if(expiry<=now)previewPending.delete(id);
      const ids=[...previewPending.keys()].slice(0,20);if(!ids.length)return;
      const r=await client.rpc("studylab_chat_notification_previews",{p_ids:ids});
      if(epoch!==previewEpoch||!canPreview()||r.error||!Array.isArray(r.data))return;
      const safe=new Map(r.data.map(row=>[row.id,row]));
      for(const id of ids){const row=safe.get(id);if(!row||!previewPending.has(id)||!messagesById.has(id))continue;previewPending.delete(id);if(toastQueue.length<20)toastQueue.push(row);}
      pumpToasts();
    }catch(_){/* A missing or interrupted approval check never exposes unchecked text. */}
    finally{previewBusy=false;schedulePreview(1000);}
  }
  function notifyIncoming(row){if(!notificationState.enabled||row.user_id===userId||window.StudyLabAccount?.getUser?.()?.id!==notificationUser)return;if(isOpen&&!document.hidden){markChatSeen();return;}playChatNotification();setUnread(unreadCount+1);if(canPreview()&&previewPending.size<20){previewPending.set(row.id,Date.now()+15000);schedulePreview();}}
  paintMute();
  muteButton?.addEventListener("click",()=>{if(!notificationUser)return;notificationState.enabled=!notificationState.enabled;markChatSeen();paintMute();});
  window.addEventListener("storage",e=>{if(notificationUser&&e.key===notifyKey()){readNotificationState();clearToasts();reconcileUnread([...messagesById.values()]);}});
  document.addEventListener("visibilitychange",()=>{clearToasts();if(!document.hidden){if(isOpen)markChatSeen();else if(client)void syncChatSnapshot();}});
  let lastSentAt = 0;
  let messagesById = new Map();
  let profilesById = new Map();
  let reactionsByMessage = new Map();
  let replyTarget = null;
  let editTarget = null;
  let busyMessageAction = false;
  let instantChatMode=true, publicChatMode=false, queueRunning=false, lastQueueWrite=0;
  const pendingTextQueue=[], pendingTextCards=new Map();
  const pendingTextHost=document.createElement("div");
  pendingTextHost.className="study-chat-pending-text-host";
  pendingTextHost.setAttribute("aria-label","Your pending messages");
  const MAX_TEXT_QUEUE=4;
  let reactionSyncTimer = 0;
  const reactionRefreshIds = new Set();
  const REACTIONS = ["👍","😂","🔥","❤️"];
  // Each student keeps a recognizable color for the current browser session.
  // Names are colored, not whole incoming bubbles; your own name stays cyan.
  const senderColors = [
    ["#e7b2ff","#753ca7"],["#ffc47c","#925319"],["#8ce8ba","#23784c"],
    ["#ffacbf","#a7375b"],["#a6bbff","#445db4"],["#f8e08b","#86600b"],
    ["#91dcea","#126b86"],["#ebabe4","#913f88"],["#b6e58e","#517e1d"],
    ["#fcb4a2","#9e4a35"],["#b5b4ff","#6554a1"],["#a3e6d8","#206e67"]
  ];
  const senderColorIds = new Map();
  const occupiedSenderColors = new Set();
  function senderColor(uid){
    if(!uid) return senderColors[0];
    if(senderColorIds.has(uid)) return senderColors[senderColorIds.get(uid)];
    let hash=2166136261;
    const seed=uid+"|"+sessionKey;
    for(let i=0;i<seed.length;i++){
      hash^=seed.charCodeAt(i);
      hash=Math.imul(hash,16777619);
    }
    let index=(hash>>>0)%senderColors.length;
    for(let tries=0;tries<senderColors.length && occupiedSenderColors.has(index);tries++){
      index=(index+1)%senderColors.length;
    }
    senderColorIds.set(uid,index);
    occupiedSenderColors.add(index);
    return senderColors[index];
  }
  function resizeMessageInput(){
    if(!input)return;
    input.style.height="auto";
    const limit=99; // about 4 lines at the current font size
    const needed=Math.max(43,input.scrollHeight);
    input.style.height=Math.min(needed,limit)+"px";
    input.style.overflowY=needed>limit?"auto":"hidden";
  }
  const safeUuid = value => typeof value === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);

  async function loadChatIdentity() {
    const account = window.StudyLabAccount;
    if (!account?.ready) throw new Error("StudyLab account unavailable.");

    await account.ready;

    const user = account.getUser?.();
    if (!user?.id) throw new Error("StudyLab student account unavailable.");

    userId = user.id;
    readNotificationState();

    const profile = await account.getProfile?.();
    if (profile?.display_name) {
      nickname = profile.display_name;
    } else {
      const nicknameNumber = Array.from(userId)
        .reduce((sum, char) => sum + char.charCodeAt(0), 0) % 9000 + 1000;
      nickname = "Student " + nicknameNumber;
    }
  }

  window.addEventListener("studylab-profile-updated", event => {
    const name = event.detail?.display_name;
    if (name) nickname = name;
    if(userId){
      profilesById.delete(userId);
      loadProfiles();
    }
  });

  function setStatus(online, textValue) {
    if (chatMaintenance) {
      online = false;
      textValue = chatMaintenance;
    }
    statusDot?.classList.toggle("is-offline", !online);
    if (statusText) statusText.textContent = textValue;
  }

  function setUnread(count) {
    const numericCount = Number(count);
    unreadCount = Number.isFinite(numericCount)
      ? Math.max(0, Math.floor(numericCount))
      : 0;

    if (!unread) return;

    if (!notificationState.enabled || unreadCount === 0) {
      unread.textContent = "";
      unread.hidden = true;
      unread.removeAttribute("aria-label");
      return;
    }

    unread.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
    unread.setAttribute(
      "aria-label",
      unreadCount === 1 ? "1 unread message" : unreadCount + " unread messages"
    );
    unread.hidden = false;
  }

  function scrollToBottom(force = false) {
    if (!list) return;
    const distance =
      list.scrollHeight - list.scrollTop - list.clientHeight;

    if (force || distance < 120) {
      requestAnimationFrame(() => {
        const top = list.scrollHeight;
        if (typeof list.scrollTo === "function") {
          try {
            list.scrollTo({ top, behavior: reducedChatMotion() ? "auto" : "smooth" });
            return;
          } catch (_) { /* Older engines fall back to direct scrolling. */ }
        }
        list.scrollTop = top;
      });
    }
  }

  function clearEmptyState() {
    const empty = list?.querySelector(".study-chat-empty");
    empty?.remove();
  }

  function chatFeedback(text, isError = false) {
    if (!feedback) return;
    feedback.hidden = !text;
    feedback.textContent = text || "";
    feedback.classList.toggle("is-error", Boolean(isError));
    if(isError&&text)window.StudyLabDeviceFeedback?.errorFeedback(feedback);
  }

  function showComposerContext() {
    if (!contextBar) return;
    const active=editTarget||replyTarget;
    setComposerBannerVisible(contextBar, Boolean(active));
    if(contextText){
      const row=messagesById.get(active);
      contextText.textContent=editTarget
        ? "Editing your message"
        : "Replying to " + (row?.nickname || "a student") + ": " +
          String(row?.message || "").slice(0,90);
    }
    input.placeholder=editTarget?"Edit your message…":replyTarget?"Write a reply…":"";
    resizeMessageInput();
    updateComposer();
  }
  function clearComposerContext(clearInput = false) {
    editTarget=null;replyTarget=null;
    if(clearInput)input.value="";
    resizeMessageInput();
    showComposerContext();
  }

  // Render link and phone anchors as DOM nodes only. Never insert message
  // content as HTML; malicious markup must remain inert text.
  function linkifyMessage(textValue) {
    const fragment=document.createDocumentFragment();
    const raw=String(textValue||"");
    const pattern=/(?:https?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s<>"']*)?|(?:\+?\d[\d().\s-]{7,}\d)/gi;
    let pos=0;
    for(const match of raw.matchAll(pattern)){
      const index=match.index;
      if(index < pos)continue;
      if(index>pos)fragment.append(document.createTextNode(raw.slice(pos,index)));
      const matched=match[0];
      let candidate=matched;
      let suffix="";
      if(/^(?:https?:\/\/|www\.)/i.test(candidate)||/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}/i.test(candidate)){
        candidate=candidate.replace(/[.,;!?]+$/g,m=>{suffix=m+suffix;return "";});
        if(candidate.endsWith(")") &&
          (candidate.match(/\(/g)||[]).length < (candidate.match(/\)/g)||[]).length){
          candidate=candidate.slice(0,-1);suffix=")"+suffix;
        }
        if(raw[index-1]==="@"){fragment.append(document.createTextNode(candidate));if(suffix)fragment.append(document.createTextNode(suffix));pos=index+matched.length;continue;}
        try {
          const parsed=new URL(candidate.startsWith("www.")||!/^https?:\/\//i.test(candidate)?"https://"+candidate:candidate);
          if(["http:","https:"].includes(parsed.protocol)){
            const link=document.createElement("a");
            link.textContent=candidate;link.href=parsed.href;
            link.target="_blank";link.rel="noopener noreferrer nofollow ugc";
            fragment.append(link);
          }else fragment.append(document.createTextNode(candidate));
        }catch(_){fragment.append(document.createTextNode(candidate));}
      }else{
        const digits=candidate.replace(/\D/g,"");
        const atStart=index===0 || !/[\w@]/.test(raw[index-1]);
        if(atStart && digits.length>=9 && digits.length<=15 &&
          /^(\+|0)/.test(candidate.trim())){
          const link=document.createElement("a");
          link.textContent=candidate;
          link.href="tel:"+(candidate.trim().startsWith("+")?"+":"")+digits;
          fragment.append(link);
        }else fragment.append(document.createTextNode(candidate));
      }
      if(suffix)fragment.append(document.createTextNode(suffix));
      pos=index+matched.length;
    }
    if(pos<raw.length)fragment.append(document.createTextNode(raw.slice(pos)));
    return fragment;
  }

  function activateProfile(id) {
    if (!safeUuid(id))return;
    window.StudyLabProfileView?.open({userId:id});
  }

  function closeReactionPicker(id){
    const node=[...list.querySelectorAll(".study-chat-message")].find(x=>x.dataset.messageId===id);
    if(!node)return;
    node.classList.remove("is-reactions-open");
    const toggle=node.querySelector(".study-chat-react-toggle");
    if(toggle){toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","Show reactions to this message");}
  }
  function messageReactions(id, container, usedOnly = false) {
    const rows=reactionsByMessage.get(id)||[];
    container.replaceChildren();
    for(const symbol of REACTIONS){
      const used=rows.filter(item=>item.reaction===symbol);
      if(usedOnly && !used.length)continue;
      const chosen=used.some(item=>item.user_id===userId);
      const reaction=document.createElement("button");
      reaction.type="button";reaction.className="study-chat-reaction chat-react-pill";
      reaction.classList.toggle("is-chosen",chosen);
      reaction.classList.toggle("active",chosen);
      reaction.setAttribute("aria-pressed",String(chosen));
      reaction.setAttribute("aria-label",symbol+" reaction, "+used.length+" students");
      reaction.append(document.createTextNode(symbol));
      if(used.length){
        const counter=document.createElement("span");
        counter.textContent=String(used.length);reaction.append(counter);
      }
      reaction.addEventListener("click",()=>{
        closeReactionPicker(id);
        toggleReaction(id,symbol);
      });
      container.append(reaction);
    }
  }
  function refreshReactionUI() {
    for(const article of list.querySelectorAll(".study-chat-message")){
      const id=article.dataset.messageId;
      const usedReactions=article.querySelector(".study-chat-reactions-used");
      const reactions=article.querySelector(".study-chat-reactions");
      if(id && usedReactions)messageReactions(id,usedReactions,true);
      if(id && reactions)messageReactions(id,reactions);
    }
  }

  function renderMessage(row,animate=false,options={}) {
    if (!list || !row?.id) return;
    const existing=[...list.querySelectorAll(".study-chat-message")]
      .find(node=>node.dataset.messageId===row.id);
    messagesById.set(row.id,row);
    if(row.user_id===userId&&pendingTextCards.has(row.id))clearPendingCard(row.id);
    clearEmptyState();

    const article=existing||document.createElement("article");
    const reactionsWereOpen=existing?.classList.contains("is-reactions-open")||false;
    article.className="study-chat-message";
    article.classList.toggle("is-reactions-open",reactionsWereOpen);
    article.dataset.messageId=row.id;
    const own=Boolean(row.user_id && row.user_id===userId);
    if(own)article.classList.add("own");
    else{
      const [dark,light]=senderColor(row.user_id||row.nickname||row.session_id);
      article.style.setProperty("--sl-chat-sender-dark",dark);
      article.style.setProperty("--sl-chat-sender-light",light);
    }

    const header=document.createElement("div");
    header.className="study-chat-message-head";
    const identity=document.createElement(safeUuid(row.user_id)?"button":"div");
    identity.className="study-chat-message-author";
    if(identity.tagName==="BUTTON"){
      identity.type="button";
      identity.title="View student profile";
      identity.addEventListener("click",()=>activateProfile(row.user_id));
    }
    const avatar=document.createElement("span");
    avatar.className="study-chat-message-avatar";
    const profile=profilesById.get(row.user_id);
    const isFemale=profile?.gender==="female";
    avatar.classList.toggle("female",isFemale);
    avatar.innerHTML=window.StudyLabAvatarIcon.markup(profile?.gender);
    if(safeUuid(row.user_id))window.StudyLabAvatar?.decorate(avatar,row.user_id);
    const name=document.createElement("span");
    name.className="study-chat-message-name";
    const nameText=document.createElement("span");
    nameText.className="study-chat-message-name-text";
    nameText.textContent=profile?.display_name||row.nickname||"Student";
    nameText.title=nameText.textContent; // Full name remains available if truncated.
    name.append(nameText);
    if(safeUuid(row.user_id))window.StudyLabNameMark?.decorate(name,row.user_id);
    identity.append(avatar,name);header.append(identity);

    // Edit is always author-only. Verified Chat moderators may also remove
    // other students' messages; PostgreSQL RLS enforces this server-side.
    if(own || isChatModerator){
      const menuWrap=document.createElement("div");
      menuWrap.className="study-chat-message-menu-wrap";
      const dots=document.createElement("button");
      dots.type="button";dots.className="study-chat-message-more";
      dots.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>';
      dots.title="Message options";
      dots.setAttribute("aria-label","Message options");
      dots.setAttribute("aria-expanded","false");
      const menu=document.createElement("div");
      menu.className="study-chat-message-menu";menu.hidden=true;
      const actions=[];
      if(own) actions.push(["Edit",()=>{
        replyTarget=null;editTarget=row.id;
        input.value=row.message||"";
        showComposerContext();input.focus();
        chatFeedback("");
      }]);
      actions.push(["Delete",()=>deleteMessage(row.id)]);
      for(const [label,handler] of actions){
        const option=document.createElement("button");
        option.type="button";
        option.className=label==="Delete"?"study-chat-option-delete":"study-chat-option-edit";
        const iconSvg=document.createElementNS("http://www.w3.org/2000/svg","svg");
        iconSvg.setAttribute("viewBox","0 0 24 24");
        iconSvg.setAttribute("fill","none");
        iconSvg.setAttribute("stroke","currentColor");
        iconSvg.setAttribute("stroke-width","1.9");
        iconSvg.setAttribute("stroke-linecap","round");
        iconSvg.setAttribute("stroke-linejoin","round");
        iconSvg.setAttribute("aria-hidden","true");
        const iconPath=document.createElementNS("http://www.w3.org/2000/svg","path");
        iconPath.setAttribute("d",label==="Delete"
          ?"M4 7h16M10 4h4m-7 3 1 13h8l1-13M10 11v6m4-6v6"
          :"M4 20h4l11-11a2.5 2.5 0 0 0-4-4L4 16v4Zm9-13 4 4");
        iconSvg.append(iconPath);
        option.append(iconSvg,document.createTextNode(label));
        option.addEventListener("click",event=>{
          event.stopPropagation();menu.hidden=true;dots.setAttribute("aria-expanded","false");
          handler();
        });
        menu.append(option);
      }
      dots.addEventListener("click",event=>{
        event.stopPropagation();
        for(const open of document.querySelectorAll(".study-chat-message-menu:not([hidden])"))open.hidden=true;
        const isOpening=menu.hidden;
        menu.hidden=!isOpening;dots.setAttribute("aria-expanded",String(isOpening));
      });
      menuWrap.append(dots,menu);header.append(menuWrap);
    }

    const body=document.createElement("div");
    body.className="study-chat-message-text";
    const savedAppearance = activeChatAppearance;
    if (own && savedAppearance?.active) {
      const bubble = ({default:"default",cyan:"ocean",mint:"emerald",violet:"violet",gold:"amber",rose:"sunset"})[savedAppearance.bubble || "default"] || "default";
      const font = ({default:"standard",clean:"glow",classic:"gradient",mono:"mono",italic:"gradient",rog:"bold"})[savedAppearance.chatFont || "default"] || "standard";
      article.classList.add("plus-bubble-" + bubble);
      body.classList.add("plus-font-" + font);
    }
    if(row.reply_to){
      const quote=document.createElement("button");
      quote.type="button";quote.className="study-chat-reply-quote";
      const source=messagesById.get(row.reply_to);
      quote.textContent=source
        ? "↳ "+source.nickname+": "+String(source.message||"").slice(0,76)
        : "↳ Previous message unavailable";
      quote.addEventListener("click",()=>{
        const target=[...list.querySelectorAll(".study-chat-message")]
          .find(el=>el.dataset.messageId===row.reply_to);
        target?.scrollIntoView({behavior:"smooth",block:"nearest"});
        target?.classList.add("is-highlighted");
        if(target)setTimeout(()=>target.classList.remove("is-highlighted"),1350);
      });
      body.append(quote);
    }
    const text=document.createElement("span");
    text.className="study-chat-message-content";
    text.append(linkifyMessage(row.message));
    body.append(text);
    const paths=Array.isArray(row.image_paths)
      ? row.image_paths.filter(x=>typeof x==="string" && x.startsWith(String(row.user_id)+"/"))
        .slice(0,CONFIG.maxImages) : [];
    if(paths.length){
      if(row.message==="📷 Photo")text.hidden=true;
      const gallery=document.createElement("div");
      gallery.className="study-chat-image-gallery";
      gallery.dataset.count=String(paths.length);
      for(const path of paths){
        const tile=document.createElement("a");
        tile.className="study-chat-image-tile is-loading";
        tile.target="_blank";tile.rel="noopener noreferrer";
        tile.setAttribute("aria-label","Open chat attachment");
        const image=document.createElement("img");
        image.alt="Study chat image";image.loading="lazy";
        tile.addEventListener("click",event=>{
          if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
          event.preventDefault();
          const available=[...gallery.querySelectorAll("img[data-full-image-url]")].map(item=>({src:item.dataset.fullImageUrl,alt:item.alt}));
          const selected=available.findIndex(item=>item.src===image.dataset.fullImageUrl);
          if(selected>=0){chatViewerItems=available;showChatImage(selected);}
        });
        tile.append(image);gallery.append(tile);
        const cached=imageUrlCache.get(path);
        if(cached?.expires>Date.now()){
          tile.href=cached.url;image.src=cached.url;image.dataset.fullImageUrl=cached.url;
          tile.classList.remove("is-loading");
        }else if(client){
          client.storage.from(CONFIG.imageBucket).createSignedUrl(path,3600)
            .then(({data,error})=>{
              if(error || !data?.signedUrl || !tile.isConnected){
                tile.classList.add("is-unavailable");return;
              }
              const url=data.signedUrl;
              imageUrlCache.set(path,{url,expires:Date.now()+3500000});
              tile.href=url;image.src=url;image.dataset.fullImageUrl=url;tile.classList.remove("is-loading");
            }).catch(()=>tile.classList.add("is-unavailable"));
        }
      }
      body.append(gallery);
    }
    // A private signed link is created only for paths owned by this message.
    // File names are always text nodes, never executable markup.
    const files=Array.isArray(row.file_attachments) ? row.file_attachments
      .filter(item=>item && typeof item.path==="string" &&
        typeof item.name==="string" &&
        item.path.startsWith(String(row.user_id)+"/"+row.id+"/") &&
        /\/[0-1]\.(pdf|docx|pptx|txt)$/.test(item.path)).slice(0,CONFIG.maxFiles):[];
    if(files.length){
      if(row.message==="📎 File")text.hidden=true;
      const attachments=document.createElement("div");
      attachments.className="study-chat-document-list";
      for(const file of files){
        const link=document.createElement("a");
        link.className="study-chat-document is-loading";
        link.target="_blank";link.rel="noopener noreferrer";
        link.title="Preparing private document link";
        const icon=document.createElement("span");
        icon.className="study-chat-document-icon";
        icon.setAttribute("aria-hidden","true");
        icon.textContent="📄";
        const copy=document.createElement("span");
        copy.className="study-chat-document-copy";
        const filename=document.createElement("strong");
        filename.textContent=file.name.slice(0,120);
        const detail=document.createElement("small");
        const bytes=Number(file.size)||0;
        detail.textContent=(bytes?Math.max(1,Math.round(bytes/1024))+" KB · ":"")+
          String(file.path.split(".").pop()).toUpperCase()+" · private file";
        copy.append(filename,detail);
        link.append(icon,copy);
        attachments.append(link);
        const cached=fileUrlCache.get(file.path);
        if(cached?.expires>Date.now()){
          link.href=cached.url;link.download=file.name;
          link.classList.remove("is-loading");
          link.title="Open or download document";
        }else if(client){
          client.storage.from(CONFIG.fileBucket).createSignedUrl(file.path,3600)
            .then(({data,error})=>{
              if(!link.isConnected)return;
              if(error || !data?.signedUrl){
                link.classList.replace("is-loading","is-unavailable");
                link.title="File is unavailable";return;
              }
              fileUrlCache.set(file.path,{url:data.signedUrl,expires:Date.now()+3500000});
              link.href=data.signedUrl;link.download=file.name;
              link.title="Open or download document";
              link.classList.remove("is-loading");
            }).catch(()=>{
              link.classList.replace("is-loading","is-unavailable");
              link.title="File is unavailable";
            });
        }
      }
      body.append(attachments);
    }

    // Telegram-style: used reactions and counts stay on the bubble;
    // unused choices stay hidden inside the existing React picker.
    const usedReactions=document.createElement("div");
    usedReactions.className="study-chat-reactions-used";
    usedReactions.setAttribute("aria-label","Message reaction counts");
    messageReactions(row.id,usedReactions,true);
    const reactions=document.createElement("div");
    reactions.className="study-chat-reactions";
    messageReactions(row.id,reactions);
    const footer=document.createElement("div");
    footer.className="study-chat-message-foot";
    const footerActions=document.createElement("div");
    footerActions.className="study-chat-message-foot-actions";
    const reply=document.createElement("button");
    reply.type="button";reply.className="study-chat-message-reply";
    reply.textContent="↩ Reply";
    reply.addEventListener("click",()=>{
      if(editTarget)input.value="";
      editTarget=null;replyTarget=row.id;
      showComposerContext();input.focus();chatFeedback("");
    });
    const react=document.createElement("button");
    react.type="button";react.className="study-chat-react-toggle";
    react.textContent="☺ React";
    react.setAttribute("aria-label","Show reactions to this message");
    react.setAttribute("aria-expanded",String(reactionsWereOpen));
    react.addEventListener("click",()=>{
      for(const open of list.querySelectorAll(".study-chat-message.is-reactions-open"))
        if(open.dataset.messageId!==row.id)closeReactionPicker(open.dataset.messageId);
      const visible=article.classList.toggle("is-reactions-open");
      react.setAttribute("aria-expanded",String(visible));
      react.setAttribute("aria-label",visible?"Hide reactions":"Show reactions to this message");
    });
    footerActions.append(reply,react);
    const timestamp=document.createElement("span");
    timestamp.className="study-chat-message-time";
    timestamp.textContent=formatTime(row.created_at)+(row.edited_at?" · edited":"");
    footer.append(footerActions,timestamp);
    article.replaceChildren(header,body,usedReactions,reactions,footer);
    if(safeUuid(row.user_id))window.StudyLabPlus?.decorateName?.(name,row.user_id);

    if(!existing){
      if(animate && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
        article.classList.add("is-entering");
      if(options.prepend){
        const firstMessage=list.querySelector(".study-chat-message");
        list.insertBefore(article,firstMessage||list.firstChild);
      }else{
        list.appendChild(article);
      }
    }
    // Dates are derived from actual message timestamps, not stored separately.
    if(!existing&&!options.deferLayout)refreshDateSeparators();
    if(!options.deferLayout)placePendingText();
  }

  async function loadProfiles() {
    const ids=[...new Set([...messagesById.values()]
      .map(row=>row.user_id).filter(safeUuid))];
    if(!ids.length)return;
    const missing=ids.filter(id=>!profilesById.has(id));
    try {
      if(missing.length){
        const batches=[];
        for(let i=0;i<missing.length;i+=40)batches.push(missing.slice(i,i+40));
        const results=await Promise.all(batches.map(ids=>window.StudyLabFollow?.lookup(ids)||[]));
        const byId=new Map(results.flat().filter(p=>p?.user_id).map(p=>[p.user_id,p]));
        for(const id of missing)profilesById.set(id,byId.get(id)||{user_id:id});
        for(const row of [...messagesById.values()]){
          if(missing.includes(row.user_id))refreshMessageIdentity(row);
        }
      }
      // StudyLabAvatar internally caches photos for 90 seconds, so this never
      // re-fetches existing avatars on every new message.
      await window.StudyLabAvatar?.prefetch(ids).catch(()=>{});
    }catch(error){console.warn("Chat profile labels unavailable:",error);}
  }

  function refreshMessageIdentity(row){
    const article=[...list.querySelectorAll(".study-chat-message")]
      .find(node=>node.dataset.messageId===row.id);
    if(!article)return;
    const profile=profilesById.get(row.user_id);
    const avatar=article.querySelector(".study-chat-message-avatar");
    if(avatar){
      avatar.classList.toggle("female",profile?.gender==="female");
      avatar.innerHTML=window.StudyLabAvatarIcon.markup(profile?.gender);
      if(safeUuid(row.user_id))window.StudyLabAvatar?.decorate(avatar,row.user_id);
    }
    const name=article.querySelector(".study-chat-message-name");
    const nameText=name?.querySelector(".study-chat-message-name-text");
    if(nameText){
      nameText.textContent=profile?.display_name||row.nickname||"Student";
      nameText.title=nameText.textContent;
      if(safeUuid(row.user_id))window.StudyLabNameMark?.decorate(name,row.user_id);
      window.StudyLabPlus?.decorateName?.(name,row.user_id);
    }
  }

  function refreshReplyQuotes(){
    for(const row of messagesById.values()){
      if(!row.reply_to)continue;
      const source=messagesById.get(row.reply_to);
      if(!source)continue;
      const article=[...list.querySelectorAll(".study-chat-message")]
        .find(node=>node.dataset.messageId===row.id);
      const quote=article?.querySelector(".study-chat-reply-quote");
      if(quote)quote.textContent="↳ "+(source.nickname||"Student")+": "+String(source.message||"").slice(0,76);
    }
  }

  async function loadReactions(onlyIds) {
    if(!client || !messagesById.size)return;
    const ids=(onlyIds||[...messagesById.keys()])
      .filter(id=>messagesById.has(id));
    if(!ids.length)return;
    const {data,error}=await client.from("studylab_chat_reactions")
      .select("message_id,user_id,reaction").in("message_id",ids);
    if(error){console.warn("Chat reactions unavailable:",error);return;}
    const next=new Map();
    for(const item of data||[]){
      if(!next.has(item.message_id))next.set(item.message_id,[]);
      next.get(item.message_id).push(item);
    }
    if(!onlyIds)reactionsByMessage=next;
    else for(const id of ids)reactionsByMessage.set(id,next.get(id)||[]);
    refreshReactionUI();
  }

  async function toggleReaction(id,symbol) {
    if(!client||!userId||!REACTIONS.includes(symbol)||!messagesById.has(id))return;
    const active=(reactionsByMessage.get(id)||[]).find(r=>r.user_id===userId);
    const query=client.from("studylab_chat_reactions");
    // Insert a new reaction, update ONLY its emoji when switching, or delete
    // it when tapped twice. Column-level grants forbid changing owner/target.
    let result;
    if(active?.reaction===symbol){
      result=await query.delete().eq("message_id",id).eq("user_id",userId);
    }else if(active){
      result=await query.update({reaction:symbol})
        .eq("message_id",id).eq("user_id",userId);
    }else{
      result=await query.insert({message_id:id,user_id:userId,reaction:symbol});
    }
    const {error}=result;
    if(error){chatFeedback("Reaction failed. Please try again.",true);return;}
    chatFeedback("");await loadReactions([id]);
  }

  async function deleteMessage(id) {
    const message=messagesById.get(id);
    if(!client || !userId || !message || (!isChatModerator && message.user_id!==userId))return;
    const moderating=message.user_id!==userId;
    const confirmation=moderating
      ? "As a Chat moderator, permanently delete this student's message? This action will be privately logged."
      : "Delete your message? This cannot be undone.";
    if(!window.confirm(confirmation))return;
    // Moderators select by message ID; ordinary users are also constrained
    // by their own user ID. Server-side RLS is the final authority.
    let request=client.from(CONFIG.table).delete().eq("id",id);
    if(!isChatModerator)request=request.eq("user_id",userId);
    const {data,error}=await request.select("id");
    if(error || !data?.length){
      chatFeedback(moderating?"Moderator deletion was not authorized or the message is gone."
        :"Could not delete message.",true);
      return;
    }
    chatFeedback("");
    messageEventSeq+=1;
    deleteMessageLocally(id);
    if(Array.isArray(message.image_paths) && message.image_paths.length){
      const {error:storageError}=await client.storage.from(CONFIG.imageBucket)
        .remove(message.image_paths);
      if(storageError)console.warn("Chat image cleanup:",storageError);
    }
    const documents=Array.isArray(message.file_attachments)
      ? message.file_attachments.map(item=>item?.path).filter(Boolean):[];
    if(documents.length){
      const {error:storageError}=await client.storage.from(CONFIG.fileBucket).remove(documents);
      if(storageError)console.warn("Chat document cleanup:",storageError);
    }
  }
  function deleteMessageLocally(id) {
    previewPending.delete(id);toastQueue=toastQueue.filter(row=>row.id!==id);const timer=toastTimers.get(id);if(timer){clearTimeout(timer);toastTimers.delete(id);toastHost.querySelectorAll("[data-chat-toast-id]").forEach(node=>{if(node.dataset.chatToastId===String(id))node.remove();});pumpToasts();}
    messagesById.delete(id);reactionsByMessage.delete(id);reconcileUnread([...messagesById.values()]);
    for(const element of list.querySelectorAll(".study-chat-message")){
      if(element.dataset.messageId!==id)continue;
      if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)element.remove();
      else {element.classList.add("is-exiting");setTimeout(()=>element.remove(),220);}
    }
    if(editTarget===id||replyTarget===id)clearComposerContext();
    if(messagesById.size===0)renderInitial([]);
    else{
      for(const row of [...messagesById.values()]){
        if(row.reply_to===id)renderMessage({...row,reply_to:null});
      }
      refreshDateSeparators();
    }
  }

  function dateKey(date){
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),
      String(date.getDate()).padStart(2,"0")].join("-");
  }
  function dateLabel(date){
    const today=new Date();today.setHours(0,0,0,0);
    const midnight=new Date(date);midnight.setHours(0,0,0,0);
    if(midnight.getTime()===today.getTime())return "Today";
    const yesterday=new Date(today);yesterday.setDate(today.getDate()-1);
    if(midnight.getTime()===yesterday.getTime())return "Yesterday";
    return date.toLocaleDateString(undefined,{
      day:"numeric",month:"long",
      ...(date.getFullYear()!==today.getFullYear()?{year:"numeric"}:{})
    });
  }
  function refreshDateSeparators(){
    if(!list)return;
    const available=new Map([...list.querySelectorAll(".study-chat-date-separator[data-date-key]")]
      .map(item=>[item.dataset.dateKey,item]));
    let previousKey="";
    for(const node of list.querySelectorAll(".study-chat-message")){
      const row=messagesById.get(node.dataset.messageId);
      if(!row?.created_at)continue;
      const date=new Date(row.created_at);
      if(!Number.isFinite(date.getTime()))continue;
      const key=dateKey(date);
      if(key===previousKey)continue;
      const label=dateLabel(date);
      const separator=available.get(key)||document.createElement("div");
      separator.className="study-chat-date-separator";
      separator.dataset.dateKey=key;
      separator.textContent=label;
      separator.setAttribute("role","separator");
      separator.setAttribute("aria-label","Messages from "+label);
      if(node.previousElementSibling!==separator)list.insertBefore(separator,node);
      available.delete(key);
      previousKey=key;
    }
    available.forEach(separator=>separator.remove());
  }

  function makeMessageSkeleton(){
    const skeleton=document.createElement("div");
    skeleton.className="study-chat-message-skeleton";
    skeleton.setAttribute("aria-hidden","true");
    skeleton.innerHTML='<span class="study-chat-skeleton-avatar"></span><span class="study-chat-skeleton-lines"><i></i><i></i><i></i></span>';
    return skeleton;
  }

  function showInitialMessageSkeletons(){
    if(!list)return;
    list.replaceChildren();
    const status=document.createElement("div");
    status.className="study-chat-loading-status";
    status.setAttribute("role","status");
    status.textContent="Loading recent messages…";
    list.append(status,makeMessageSkeleton(),makeMessageSkeleton(),makeMessageSkeleton());
  }

  function renderInitial(rows) {
    if (!list) return;
    list.innerHTML = "";
    messagesById = new Map();

    if (!rows?.length) {
      const empty = document.createElement("div");
      empty.className = "study-chat-empty";
      empty.textContent = "No messages yet. Start a study-related conversation.";
      list.appendChild(empty);
      placePendingText();
      return;
    }

    rows.slice(-CONFIG.initialMessagePage).forEach(row=>renderMessage(row,false,{deferLayout:true}));
    refreshDateSeparators();
    placePendingText();
    scrollToBottom(true);
  }

  function formatTime(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return "";
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function updateComposer() {
    const length = input?.value.length || 0;
    const unavailable = !client || Boolean(chatMaintenance);
    if (charCount) charCount.textContent = length + "/" + CONFIG.maxLength;
    inputWrap?.classList.toggle("has-text", length > 0);
    if(attachButton)attachButton.disabled = unavailable || busyMessageAction || Boolean(editTarget);
    if(attachmentsToggle)attachmentsToggle.disabled = unavailable || busyMessageAction ||
      Boolean(editTarget);
    if(fileButton)fileButton.disabled = unavailable || !fileSharingAvailable ||
      busyMessageAction || Boolean(editTarget);
    if (sendButton) {
      sendButton.disabled =
        (!length && !pendingImages.length && !pendingFiles.length) ||
        length > CONFIG.maxLength ||
        unavailable ||
        busyMessageAction ||
        (pendingTextQueue.length>0 && (!instantChatMode || Boolean(editTarget) || Boolean(pendingImages.length+pendingFiles.length))) ||
        pendingTextQueue.length>=MAX_TEXT_QUEUE ||
        (!editTarget && Date.now() - lastSentAt < CONFIG.rateLimitMs) ||
        (!editTarget && (!instantChatMode||pendingImages.length||pendingFiles.length) && Date.now()-lastQueueWrite<CONFIG.rateLimitMs);
    }
  }

  function showSetupState() {
    if (!list) return;
    list.innerHTML = `
      <div class="study-chat-setup">
        <strong>Chat is being prepared</strong>
        Run <code>supabase/studylab_backend_setup.sql</code> once in your Supabase SQL Editor, with Anonymous Sign-Ins enabled, then refresh this page.
      </div>
    `;
  }

  async function loadMessages() {
    if (!client) return;
    if (await checkChatMaintenance()) return;

    showInitialMessageSkeletons();

    const { data, error } = await client
      .from(CONFIG.table)
      .select(selectMessageColumns())
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(CONFIG.initialMessagePage+1);

    if (error) {
      console.warn("StudyLab Chat load:", error);
      setStatus(false, "Chat setup required");
      showSetupState();
      return;
    }

    const newest=data||[];
    hasOlderMessages=newest.length>CONFIG.initialMessagePage;
    const rows=newest.slice(0,CONFIG.initialMessagePage).reverse();
    initialMessagesLoaded=true;
    renderInitial(rows);reconcileUnread(newest);list?.addEventListener("scroll",onMessageListScroll,{passive:true});
    // Separate, read-only student identity lookup: never expose private
    // student profile fields or require individual profile queries per bubble.
    loadProfiles();
    loadReactions();
  }

  function onMessageListScroll(){
    if(list?.scrollTop<42)void loadOlderMessages();
  }

  async function loadOlderMessages(){
    if(!client||!list||!initialMessagesLoaded||!hasOlderMessages||loadingOlderMessages)return;
    const oldest=list.querySelector(".study-chat-message");
    const cursor=oldest&&messagesById.get(oldest.dataset.messageId);
    if(!cursor?.created_at||!cursor?.id){hasOlderMessages=false;return;}
    loadingOlderMessages=true;
    const loadingNodes=[makeMessageSkeleton(),makeMessageSkeleton()];
    loadingNodes.forEach(node=>list.insertBefore(node,list.firstChild));
    const loadingHeight=list.scrollHeight;
    try{
      const {data,error}=await client.from(CONFIG.table)
        .select(selectMessageColumns())
        .or(`created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`)
        .order("created_at",{ascending:false})
        .order("id",{ascending:false})
        .limit(CONFIG.olderMessagePage+1);
      if(error)throw error;
      const page=data||[];
      hasOlderMessages=page.length>CONFIG.olderMessagePage;
      const visibleRows=page.slice(0,CONFIG.olderMessagePage);
      visibleRows.forEach(row=>renderMessage(row,false,{prepend:true,deferLayout:true}));
      if(visibleRows.length){
        refreshDateSeparators();
        refreshReplyQuotes();
        placePendingText();
        void loadProfiles();
        void loadReactions(visibleRows.map(row=>row.id));
      }else hasOlderMessages=false;
    }catch(error){
      console.warn("StudyLab Chat older messages:",error);
      hasOlderMessages=true;
    }finally{
      loadingNodes.forEach(node=>node.remove());
      const contentDelta=list.scrollHeight-loadingHeight;
      // Keep the message the student was reading at the same viewport position.
      list.scrollTop=Math.max(0,list.scrollTop+contentDelta);
      loadingOlderMessages=false;
    }
  }

  async function checkChatMaintenance() {
    try {
      const {data} = await client.rpc("studylab_platform_status");
      const setting = Array.isArray(data) && data.find(feature => feature.feature === "chat");
      if (!setting) return Boolean(chatMaintenance);
      const previous = chatMaintenance;
      chatMaintenance = setting.enabled ? "" : setting.message || "Chat is temporarily unavailable.";
      if (previous !== chatMaintenance) {
        if (chatMaintenance) {
          renderInitial([]);
          setAttachmentMenu(false);
          publishTyping(false);
          setUnread(0);
        }
        setStatus(channelSubscribed, channelSubscribed ? "Live" : "Connecting…");
        updateComposer();
      }
    } catch (_) {
      // Keep the last confirmed state during a connection interruption.
    }
    return Boolean(chatMaintenance);
  }


  // Reconcile the newest 100 messages after an interrupted Realtime channel.
  // Preserve the composer and user interaction state rather than resetting Chat.
  async function syncChatSnapshot() {
    if (!client || !list) return;
    if (syncingMessages) { syncRequested = true; return; }
    syncingMessages = true;
    lastChatSyncAt = Date.now();
    const startEvents = messageEventSeq;
    try {
      if (await checkChatMaintenance()) return;
      const {data,error} = await client.from(CONFIG.table)
        .select(selectMessageColumns())
        .order("created_at",{ascending:false})
        .order("id",{ascending:false})
        .limit(CONFIG.maxMessages);
      if (error) { console.warn("Chat catch-up unavailable:",error); return; }
      if (startEvents !== messageEventSeq || busyMessageAction) {
        syncRequested = true; return;
      }
      const rows = (data || []).reverse();
      const snapshotIds = new Set(rows.map(row=>row.id));
      const nearBottom = list.scrollHeight-list.scrollTop-list.clientHeight<140;
      const previousTop = list.scrollTop;
      const fields = ["message","created_at","edited_at","reply_to","nickname","image_paths"];
      if(fileSharingAvailable)fields.push("file_attachments");
      let addedMessage=false;
      let newestLoaded=[...messagesById.values()].reduce((newest,row)=>{
        if(!newest)return row;
        const delta=Date.parse(row.created_at)-Date.parse(newest.created_at);
        return delta>0||(delta===0&&String(row.id)>String(newest.id))?row:newest;
      },null);
      const hadNoLoadedMessages=!newestLoaded;
      const candidates=hadNoLoadedMessages?rows.slice(-CONFIG.initialMessagePage):rows;
      for (const row of candidates) {
        const previous = messagesById.get(row.id);
        if(!previous){
          const newer=!newestLoaded||Date.parse(row.created_at)>Date.parse(newestLoaded.created_at)||
            (Date.parse(row.created_at)===Date.parse(newestLoaded.created_at)&&String(row.id)>String(newestLoaded.id));
          if(!newer)continue;
          renderMessage(row,false,{deferLayout:true});addedMessage=true;newestLoaded=row;
        }
        else if(fields.some(field=>
          JSON.stringify(previous[field]) !== JSON.stringify(row[field])))renderMessage(row);
      }
      const oldestSnapshotRow=rows[0];
      const oldestTimestamp=oldestSnapshotRow?Date.parse(oldestSnapshotRow.created_at):NaN;
      const renderedNodes=new Map([...list.querySelectorAll(".study-chat-message")]
        .map(node=>[node.dataset.messageId,node]));
      for(const [id,previous] of [...messagesById]){
        if(snapshotIds.has(id))continue;
        const timestamp=Date.parse(previous.created_at);
        const withinSnapshot=!oldestSnapshotRow||rows.length<CONFIG.maxMessages||
          timestamp>oldestTimestamp||
          (timestamp===oldestTimestamp&&String(previous.id)>=String(oldestSnapshotRow.id));
        if(!withinSnapshot)continue;
        messagesById.delete(id);
        reactionsByMessage.delete(id);
        renderedNodes.get(String(id))?.remove();
        if(editTarget===id||replyTarget===id)clearComposerContext();
      }
      if(hadNoLoadedMessages&&rows.length===CONFIG.maxMessages)hasOlderMessages=true;
      if (!rows.length&&messagesById.size===0) renderInitial([]);
      else {
        if(addedMessage)refreshDateSeparators();
        placePendingText();
        if(nearBottom)scrollToBottom(true);
        else list.scrollTop=previousTop;
      }
      reconcileUnread(rows);
      await loadProfiles();
      await loadReactions();
    }catch(error){console.warn("Chat catch-up failed:",error);}
    finally {
      syncingMessages=false;
      if(syncRequested){
        syncRequested=false;
        window.setTimeout(()=>syncChatSnapshot(),500);
      }
    }
  }

  function refreshTyping() {
    if(!typingBar || !channel || !isOpen || document.hidden){
      if(typingBar)typingBar.hidden=true;
      return;
    }
    const values=Object.values(channel.presenceState() || {}).flat();
    const other=values.filter(item=>item && item.typing && item.id!==userId &&
      Date.now()-Number(item.updatedAt||0)<7000);
    typingBar.hidden=!other.length;
    if(other.length && typingLabel)
      typingLabel.textContent=other.length===1
        ? String(other[0].nickname||"Someone")+" is typing…"
        : "Students are typing…";
  }
  function publishTyping(typing) {
    clearTimeout(typingIdleTimer);
    if(!channelSubscribed || !channel || !userId)return;
    const now=Date.now();
    if(typing && (!isOpen || document.hidden || chatMaintenance))return;
    // Presence updates are rate-limited by Supabase. Track on state change,
    // then at most once every 6 seconds while continually typing.
    if(typing){
      if(!typingActive || now-lastTypingSent>=6000){
        typingActive=true;
        lastTypingSent=now;
        channel.track({id:userId,nickname,typing:true,updatedAt:now})
          .catch(error=>console.warn("Chat typing presence:",error?.message));
      }
      typingIdleTimer=setTimeout(()=>publishTyping(false),2800);
      return;
    }
    if(typingActive){
      typingActive=false;
      lastTypingSent=now;
      channel.track({id:userId,nickname,typing:false,updatedAt:now})
        .catch(()=>{});
    }
  }
  function scheduleChatReconnect(immediate = false) {
    if (!client || channelSubscribed || reconnecting ||
        document.hidden || navigator.onLine === false) return;
    if(reconnectTimer){
      if(!immediate)return;
      clearTimeout(reconnectTimer);
    }
    const delay=immediate?0:
      Math.min(30000,1500*2**Math.min(reconnectAttempts,4))+
      Math.floor(Math.random()*350);
    reconnectAttempts+=1;
    reconnectTimer=window.setTimeout(async()=>{
      reconnectTimer=0;
      if(channelSubscribed || reconnecting ||
          document.hidden || navigator.onLine===false)return;
      reconnecting=true;
      const old=channel;
      channel=null; // Discard callbacks from this retired channel.
      try {
        if(old && typeof client.removeChannel==="function")
          await client.removeChannel(old);
      }catch(error){console.warn("Chat channel cleanup:",error);}
      finally{reconnecting=false;}
      if(!channel && !document.hidden && navigator.onLine!==false){
        try{subscribe();}
        catch(error){
          console.warn("Chat resubscribe failed:",error);
          scheduleChatReconnect();
        }
      }
    },delay);
  }

  function subscribe() {
    if(!client || channel)return;
    const next=client
      .channel("studylab-chat-room",{config:{presence:{key:sessionKey}}})
      .on("postgres_changes",
        {event:"*",schema:"public",table:CONFIG.table},
        payload=>{
          if(channel!==next)return;
          messageEventSeq+=1;
          if(payload.eventType==="DELETE"){
            deleteMessageLocally(payload.old?.id);
            return;
          }
          const row=payload.new;
          if(!row?.id)return;
          if(pendingTextCards.has(row.id)&&row.user_id===userId)clearPendingCard(row.id);
          const wasKnown=messagesById.has(row.id);
          const wasNearBottom=list &&
            list.scrollHeight-list.scrollTop-list.clientHeight<140;
          renderMessage(row,payload.eventType==="INSERT");
          if(payload.eventType==="INSERT"){
            if(!wasKnown)notifyIncoming(row);
            if(wasNearBottom || row.session_id===sessionKey)scrollToBottom(true);
            loadProfiles();
          }else if(wasKnown)loadProfiles();
        })
      .on("postgres_changes",
        {event:"*",schema:"public",table:"studylab_chat_reactions"},
        payload=>{
          if(channel!==next)return;
          const id=payload.new?.message_id || payload.old?.message_id;
          if(id)reactionRefreshIds.add(id);
          clearTimeout(reactionSyncTimer);
          reactionSyncTimer=setTimeout(()=>{
            const changed=[...reactionRefreshIds];
            reactionRefreshIds.clear();
            loadReactions(changed.length?changed:undefined);
          },140);
        })
      .on("presence",{event:"sync"},()=>{
        if(channel===next)refreshTyping();
      });
    // Set channel before subscribe(): some channel mocks and implementations
    // invoke the status callback synchronously.
    channel=next;
    next.subscribe((status,error)=>{
      if(channel!==next)return;
      if(status==="SUBSCRIBED"){
        channelSubscribed=true;
        clearTimeout(reconnectTimer);
        reconnectTimer=0;
        reconnectAttempts=0;
        setStatus(true,"Live");
        publishTyping(false);
        void syncChatSnapshot();
      }else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED"){
        channelSubscribed=false;
        typingActive=false;
        if(error)console.warn("StudyLab Chat realtime "+status+":",error);
        setStatus(false,navigator.onLine===false
          ?"Offline · waiting for connection"
          :"Reconnecting live updates · messages still refresh periodically");
        if(typingBar)typingBar.hidden=true;
        scheduleChatReconnect();
      }
    });
  }

  function clearPendingImages() {
    for(const item of pendingImages)URL.revokeObjectURL(item.previewUrl);
    pendingImages=[];
    if(imageInput)imageInput.value="";
    renderPendingImages();
  }
  function clearPendingFiles(){
    pendingFiles=[];
    if(fileInput)fileInput.value="";
    renderPendingImages();
  }
  function renderPendingImages() {
    if(!attachPreview)return;
    attachPreview.replaceChildren();
    for(const item of pendingImages){
      const tile=document.createElement("span");
      tile.className="study-chat-pending-tile";
      const img=document.createElement("img");
      img.alt="Image ready to attach";img.src=item.previewUrl;
      const remove=document.createElement("button");
      remove.type="button";remove.textContent="×";
      remove.setAttribute("aria-label","Remove attached image");
      remove.addEventListener("click",()=>{
        pendingImages=pendingImages.filter(x=>x!==item);
        URL.revokeObjectURL(item.previewUrl);
        renderPendingImages();updateComposer();
      });
      tile.append(img,remove);attachPreview.append(tile);
    }
    for(const item of pendingFiles){
      const tile=document.createElement("span");
      tile.className="study-chat-pending-document";
      const label=document.createElement("span");
      label.textContent="📎 "+item.file.name;
      label.title=item.file.name;
      const remove=document.createElement("button");
      remove.type="button";remove.textContent="×";
      remove.setAttribute("aria-label","Remove "+item.file.name);
      remove.addEventListener("click",()=>{
        pendingFiles=pendingFiles.filter(x=>x!==item);
        renderPendingImages();updateComposer();
      });
      tile.append(label,remove);attachPreview.append(tile);
    }
    if(pendingImages.length || pendingFiles.length){
      const caption=document.createElement("small");
      caption.className="study-chat-pending-count";
      const parts=[];
      if(pendingImages.length)parts.push(pendingImages.length+"/3 images · 1 MB each");
      if(pendingFiles.length)parts.push(pendingFiles.length+"/2 documents · 5 MB each");
      caption.textContent=parts.join(" · ");
      attachPreview.append(caption);
    }
    setComposerBannerVisible(attachPreview, Boolean(pendingImages.length || pendingFiles.length));
  }

  const fileTypes={
    pdf:"application/pdf",
    docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",
    txt:"text/plain"
  };
  async function validateChatFile(file){
    const extension=String(file?.name||"").split(".").pop().toLowerCase();
    if(!Object.hasOwn(fileTypes,extension))
      throw Error("Attach PDF, DOCX, PPTX or TXT study files only.");
    if(file.size<1 || file.size>CONFIG.maxFileBytes)
      throw Error("Each document must be between 1 byte and 5 MB.");
    if(file.name.length>120 || /[\x00-\x1f\x7f]/.test(file.name))
      throw Error("Document name must be under 120 characters.");
    if(file.type && file.type!=="application/octet-stream" &&
        file.type!==fileTypes[extension])
      throw Error("File extension and document type do not match.");
    // Basic magic-byte checks reject obvious extension spoofing, but are
    // not malware scanning. Open shared documents with normal caution.
    if(typeof file.slice==="function" && typeof file.arrayBuffer==="function"){
      const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
      if(extension==="pdf" &&
          String.fromCharCode(...bytes.slice(0,5))!=="%PDF-")
        throw Error("The selected PDF does not have a PDF header.");
      if(["docx","pptx"].includes(extension) &&
          !(bytes[0]===0x50 && bytes[1]===0x4b))
        throw Error("The selected Office file is not a valid document package.");
    }
    return {file,extension,mime:fileTypes[extension]};
  }
  async function handleFileSelection(event){
    const files=[...(event.target.files||[])];
    if(fileInput)fileInput.value="";
    if(!files.length)return;
    if(!fileSharingAvailable){
      chatFeedback("Document sharing is not enabled on this deployment yet.",true);
      return;
    }
    if(editTarget){chatFeedback("Finish editing before attaching files.",true);return;}
    if(files.length+pendingFiles.length>CONFIG.maxFiles){
      chatFeedback("Up to two documents per message (5 MB each).",true);return;
    }
    if(fileButton)fileButton.disabled=true;
    try{
      const checked=await Promise.all(files.map(validateChatFile));
      pendingFiles.push(...checked);
      renderPendingImages();chatFeedback("");
    }catch(error){chatFeedback(error.message||"Unable to attach document.",true);}
    finally{updateComposer();}
  }

  async function compressChatImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) ||
        file.size > CONFIG.maxSourceBytes)
      throw Error("Choose a JPG, PNG, or WebP file under 12 MB.");
    const url = URL.createObjectURL(file);
    let bitmap, source, w = 0, h = 0;
    try {
      if (typeof createImageBitmap === "function") {
        bitmap = await createImageBitmap(file);
        source = bitmap; w = bitmap.width; h = bitmap.height;
      } else {
        source = await new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = reject; image.src = url;
        });
        w = source.naturalWidth; h = source.naturalHeight;
      }
      if (!w || !h || w * h > 60000000)
        throw Error("Unsupported image dimensions.");
      let scale = Math.min(1, 1280 / Math.max(w, h));
      for (let n = 0; n < 8; n++) {
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw Error("Image compression is unavailable in this browser.");
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        const quality = n < 3 ? [0.82, 0.70, 0.58][n] : 0.58;
        const blob = await new Promise(resolve =>
          canvas.toBlob(resolve, "image/webp", quality));
        if (blob && blob.type === "image/webp" &&
            blob.size > 0 && blob.size <= CONFIG.maxImageBytes)
          return blob;
        scale *= 0.8;
      }
      throw Error("Image could not be compressed under 1 MB.");
    } finally {
      bitmap?.close?.();
      URL.revokeObjectURL(url);
    }
  }
  async function handleImageSelection(event) {
    const files = Array.from(event.target.files || []);
    if (imageInput) imageInput.value = "";
    if (!files.length) return;
    if (editTarget) {
      chatFeedback("Finish editing before attaching images.", true); return;
    }
    if (files.length + pendingImages.length > CONFIG.maxImages) {
      chatFeedback("Up to three images per message.", true); return;
    }
    attachButton.disabled = true;
    try {
      for (const file of files) {
        const blob = await compressChatImage(file);
        pendingImages.push({ blob, previewUrl: URL.createObjectURL(blob) });
      }
      renderPendingImages(); chatFeedback("");
    } catch (error) {
      chatFeedback(error.message || "Image could not be prepared.", true);
    } finally {
      updateComposer();
    }
  }

  function messageFailure(error, editing) {
    if(String(error?.message||"").startsWith("Guardian:")) return String(error.message);
    const reason=String(error?.message || "").toLowerCase();
    const code=String(error?.code || "").toUpperCase();
    if (/wait before sending|rate.limit|too many requests/.test(reason) || code==="429")
      return "Please wait a moment before sending another message.";
    if (/jwt|token|session|not authenticated|auth.uid|unauthorized/.test(reason) || code==="PGRST301")
      return "Your chat session needs refreshing. Sign out and sign back in if it persists.";
    if (/permission|row-level|policy|42501/.test(reason) || code==="42501")
      return "Message blocked by chat permissions. Refresh your account and retry.";
    if (/foreign key/.test(reason) || code==="23503")
      return "The message you replied to is no longer available. Cancel reply and retry.";
    if (code==="23514" || /check constraint|too long|nickname/.test(reason))
      return "This message does not meet the chat limits. Check the text and selected images.";
    if (/failed to fetch|network|timeout|websocket|load failed|connection|offline/.test(reason))
      return "Connection interrupted. Your text and attachments are still here. Retry sending.";
    if (/document|file|storage|bucket|mime|size/.test(reason))
      return "Attachment upload failed. Check file limits and try again.";
    if (/image/.test(reason))
      return "Image upload failed. Check your selected images and try again.";
    // Preserve text on failure, and provide a traceable error code without
    // revealing raw SQL statements or other students' information.
    return (editing?"Could not edit message":"Message could not be sent") +
      (code && /^[0-9A-Z]{3,12}$/.test(code)?" ("+code+").":"; please retry.");
  }
  // A temporary Realtime disconnection must not block REST inserts.
  // Retry an explicit expired-token error once, using the SAME message ID.
  // Do not retry unknown failures: a successful write may have returned
  // without an acknowledgement and an extra write would duplicate it.
  function staleChatSession(error) {
    const code=String(error?.code||"").toUpperCase();
    const reason=String(error?.message||"").toLowerCase();
    return code==="PGRST301" || code==="401" ||
      /jwt expired|token expired|invalid jwt|invalid token|jwt issued at future|session expired/.test(reason);
  }
  async function writeChatMessage(work) {
    let result=await work();
    if (!result?.error || !staleChatSession(result.error) ||
        typeof client?.auth?.refreshSession!=="function") return result;
    const refreshed=await client.auth.refreshSession();
    if (refreshed.error || !refreshed.data?.session?.user?.id)
      return result;
    if (refreshed.data.session.user.id!==userId)
      return {error:new Error("Your signed-in account changed. Reload StudyLab chat.")};
    result=await work();
    return result;
  }

  // Local-only outbox: never put pending content in the public message map or Realtime.
  function placePendingText(){
    if(!list)return;
    if(pendingTextCards.size){if(list.lastElementChild!==pendingTextHost)list.appendChild(pendingTextHost);}
    else pendingTextHost.remove();
  }
  function updatePendingCard(item,state,detail){
    let card=pendingTextCards.get(item.id);
    if(!card){
      card=document.createElement("article");card.className="study-chat-local-pending";
      card.dataset.localMessageId=item.id;
      const name=document.createElement("strong");name.textContent="You";
      const body=document.createElement("div");body.className="study-chat-local-text";body.textContent=item.message;
      const meta=document.createElement("div");meta.className="study-chat-local-state";meta.setAttribute("role","status");
      const actions=document.createElement("div");actions.className="study-chat-local-actions";
      card.append(name,body,meta,actions);pendingTextCards.set(item.id,card);pendingTextHost.append(card);
    }
    card.dataset.state=state;
    card.querySelector(".study-chat-local-state").textContent=detail;
    const actions=card.querySelector(".study-chat-local-actions");actions.replaceChildren();
    if(state==="failed"){
      const revise=document.createElement("button");revise.type="button";revise.textContent="Edit draft";
      revise.onclick=()=>{
        if(input.value.trim()||editTarget||pendingImages.length||pendingFiles.length){chatFeedback("Finish your current draft first.",true);return;}
        input.value=item.message;
        if(item.replyTo&&messagesById.has(item.replyTo))replyTarget=item.replyTo;
        clearPendingCard(item.id);showComposerContext();input.focus();updateComposer();
      };
      const dismiss=document.createElement("button");dismiss.type="button";dismiss.textContent="Dismiss";dismiss.onclick=()=>clearPendingCard(item.id);
      actions.append(revise,dismiss);
    }
    placePendingText();
  }
  function clearPendingCard(id){
    pendingTextCards.get(id)?.remove();pendingTextCards.delete(id);placePendingText();
  }
  async function loadInstantChatMode(){
    try{
      const r=await client.rpc("studylab_guardian_chat_mode");
      if(!r.error&&["instant","strict","public"].includes(r.data)){instantChatMode=r.data!=="strict";publicChatMode=r.data==="public";updateComposer();}
    }catch(_){}
  }
  function queueText(message,now){
    const item={id:crypto.randomUUID(),message,replyTo:replyTarget,actor:userId,client,nickname:String(nickname||"Student").trim().slice(0,40)||"Student"};
    pendingTextQueue.push(item);lastSentAt=now;
    // Keep at most six failed local cards; never remove active queued messages.
    const failed=[...pendingTextCards.entries()].filter(([,n])=>n.dataset.state==="failed");
    if(failed.length>=6)clearPendingCard(failed[0][0]);
    updatePendingCard(item,"pending","Waiting for safety check · only you can see this");
    input.value="";clearComposerContext();publishTyping(false);chatFeedback("");updateComposer();scrollToBottom(true);
    window.setTimeout(updateComposer,CONFIG.rateLimitMs+20);
    void drainTextQueue();
  }
  async function drainTextQueue(){
    if(queueRunning)return;queueRunning=true;
    try{
      while(pendingTextQueue.length){
        const item=pendingTextQueue[0];
        try{
          if(client!==item.client||userId!==item.actor)throw Error("Guardian: chat account changed. Reload before sending.");
          updatePendingCard(item,"pending","Checking safety · only you can see this");
          // Approval is still required BEFORE the public INSERT. No unchecked content is broadcast.
          // Space successful writes to respect the existing DB chat rate limit.
          const wait=Math.max(0,CONFIG.rateLimitMs+50-(Date.now()-lastQueueWrite));
          if(wait)await new Promise(resolve=>window.setTimeout(resolve,wait));
          const values={id:item.id,message:item.message,session_id:sessionKey,user_id:item.actor,nickname:item.nickname,image_paths:[]};
          if(item.replyTo&&messagesById.has(item.replyTo))values.reply_to=item.replyTo;
          // Only the server can authorize experimental delivery. A stale preference
          // or unavailable worker must fall back to the ordinary preflight.
          let result;
          const sameAccount=()=>{if(client!==item.client||userId!==item.actor)throw Error("Guardian: chat account changed. Reload before sending.");};
          if(publicChatMode && typeof window.StudyLabGuardianNotice==="function"){
            await window.StudyLabGuardianNotice();
            sameAccount();
            result=await writeChatMessage(()=>item.client.from(CONFIG.table).insert(values));
          }
          if(!result || (result.error?.code==="23514"&&String(result.error.message||"").startsWith("Guardian: moderation approval required."))){
            updatePendingCard(item,"pending","Checking safety · only you can see this");
            await window.StudyLabGuardianCheck(item.client,"chat",item.message);
            sameAccount();
            result=await writeChatMessage(()=>item.client.from(CONFIG.table).insert(values));
          }
          if(result.error)throw result.error;
          lastQueueWrite=Date.now();
          window.setTimeout(updateComposer,CONFIG.rateLimitMs+20);
          clearPendingCard(item.id);
          if(!messagesById.has(item.id)){messageEventSeq+=1;renderMessage({...values,created_at:new Date().toISOString()},true);}
          scrollToBottom(true);
        }catch(error){
          // A lost acknowledgement can coincide with a successful Realtime INSERT.
          // Never auto-retry an unknown write or create a duplicate message.
          if(messagesById.has(item.id))clearPendingCard(item.id);
          else updatePendingCard(item,"failed",messageFailure(error,false));
        }finally{pendingTextQueue.shift();updateComposer();}
      }
    }finally{queueRunning=false;updateComposer();}
  }

  async function sendMessage() {
    if (chatMaintenance) return;
    if(!client || !input || busyMessageAction)return;
    const message=input.value.trim();
    if((!message && !pendingImages.length && !pendingFiles.length) ||
        message.length>CONFIG.maxLength){
      updateComposer();return;
    }
    const now=Date.now();
    if(!editTarget && now-lastSentAt<CONFIG.rateLimitMs)return;
    if(pendingTextQueue.length>=MAX_TEXT_QUEUE)return;
    if(instantChatMode&&!editTarget&&!pendingImages.length&&!pendingFiles.length){
      queueText(message,now);return;
    }
    if(pendingTextQueue.length){chatFeedback("Your pending messages are being sent. Please try again shortly.",true);return;}
    if(!editTarget&&Date.now()-lastQueueWrite<CONFIG.rateLimitMs){chatFeedback("Please wait a moment before sending another message.",true);return;}
    busyMessageAction=true;
    if(!editTarget)lastSentAt=now;
    updateComposer();chatFeedback("");
    try {
      const editingId=editTarget;
      await window.StudyLabGuardianCheck(client,"chat",message||(pendingImages.length?"📷 Photo":"📎 File"));
      let error;
      if(editingId){
        if(messagesById.get(editingId)?.user_id!==userId)
          throw new Error("Only the author can edit this message.");
        ({error}=await writeChatMessage(() => client.from(CONFIG.table)
          .update({message}).eq("id",editingId).eq("user_id",userId)));
      }else{
        const id=crypto.randomUUID();
        const uploaded=[];
        const uploadedFiles=[];
        try {
          for(let i=0;i<pendingImages.length;i++){
            const path=userId+"/"+id+"/"+i+".webp";
            const result=await client.storage.from(CONFIG.imageBucket)
              .upload(path,pendingImages[i].blob,{contentType:"image/webp",upsert:false});
            if(result.error)throw result.error;
            uploaded.push(path);
          }
          for(let i=0;i<pendingFiles.length;i++){
            const item=pendingFiles[i];
            // The server also enforces owner / message ID / allowed extensions.
            const path=userId+"/"+id+"/"+i+"."+item.extension;
            const result=await client.storage.from(CONFIG.fileBucket)
              .upload(path,item.file,{contentType:item.mime,upsert:false});
            if(result.error)throw result.error;
            uploadedFiles.push({path,name:item.file.name,size:item.file.size});
          }
          const values={
            id,message:message||(pendingImages.length?"📷 Photo":"📎 File"),
            session_id:sessionKey,
            user_id:userId,nickname:String(nickname||"Student").trim().slice(0,40)||"Student",
            image_paths:uploaded
          };
          if(fileSharingAvailable && uploadedFiles.length)
            values.file_attachments=uploadedFiles;
          if(replyTarget && messagesById.has(replyTarget))values.reply_to=replyTarget;
          ({error}=await writeChatMessage(() => client.from(CONFIG.table).insert(values)));
          if(error)throw error;
          lastQueueWrite=Date.now();
          // A successful server insert must be visible to its author even if
          // the WebSocket channel is temporarily disconnected.
          if(!messagesById.has(id)){
            messageEventSeq+=1;
            renderMessage({...values,created_at:new Date().toISOString()},true);
            scrollToBottom(true);
          }
        }catch(uploadError){
          if(uploaded.length){
            try{await client.storage.from(CONFIG.imageBucket).remove(uploaded);}
            catch(cleanupError){console.warn("Chat image upload rollback:",cleanupError);}
          }
          if(uploadedFiles.length){
            try{await client.storage.from(CONFIG.fileBucket)
              .remove(uploadedFiles.map(item=>item.path));}
            catch(cleanupError){console.warn("Chat file upload rollback:",cleanupError);}
          }
          throw uploadError;
        }
      }
      if(error)throw error;
      input.value="";
      clearPendingImages();
      clearPendingFiles();
      clearComposerContext();resizeMessageInput();updateComposer();
      publishTyping(false);
    }catch(error){
      console.warn("StudyLab Chat message action:",error);
      chatFeedback(messageFailure(error,Boolean(editTarget)),true);
      if(!editTarget)lastSentAt=0;
    }finally{
      busyMessageAction=false;
      updateComposer();
      window.setTimeout(updateComposer,CONFIG.rateLimitMs+20);
    }
  }

  function closeQuickAccess() {
    const quickPanel = document.getElementById("studyQuickAccessPanel");
    const quickButton = document.getElementById("studyQuickButton");
    if (quickPanel && !quickPanel.hidden) {
      quickPanel.hidden = true;
      quickButton?.setAttribute("aria-expanded", "false");
      quickButton?.classList.remove("is-open");
    }
  }

  function setChatPanelVisible(visible) {
    clearTimeout(chatPanelMotionTimer);
    if (visible) {
      panel.hidden = false;
      panel.classList.add("open");
      requestAnimationFrame(() => {
        if (!isOpen) return;
        panel.classList.add("is-visible");
        input?.focus();
      });
      return;
    }
    panel.classList.remove("is-visible");
    panel.classList.remove("open");
    if (reducedChatMotion()) {
      panel.hidden = true;
      return;
    }
    chatPanelMotionTimer = window.setTimeout(() => {
      if (!isOpen) panel.hidden = true;
    }, 290);
  }

  function setExpanded(expanded){
    isExpanded=Boolean(expanded);
    panel.classList.toggle("is-expanded",isExpanded);
    panel.classList.toggle("expanded",isExpanded);
    expandButton?.setAttribute("aria-pressed",String(isExpanded));
    expandButton?.setAttribute("aria-label",isExpanded?"Restore chat window":"Expand chat window");
    expandButton.title=isExpanded?"Restore chat size":"Expand chat";
    if(isOpen){
      resizeMessageInput();
      scrollToBottom();
    }
  }

  function setOpen(open) {
    isOpen = open;
    setChatPanelVisible(open);
    button.setAttribute("aria-expanded", String(open));
    button.classList.toggle("is-open", open);

    if (!open) {
      setAttachmentMenu(false);
      publishTyping(false);
      setChatPlusBar(false);
    }
    if (open) {
      syncMobileChatHeaderOffset();
      if(!channelSubscribed)scheduleChatReconnect(true);
      if(client)void syncChatSnapshot();
      if(client)void loadInstantChatMode();
      window.dispatchEvent(new Event("studylab-chat-open"));
      closeQuickAccess();
      markChatSeen();
      scrollToBottom(true);
      resizeMessageInput();
      refreshTyping();
    }
  }

  window.toggleChatPanel = (forceState) => {
    const next = typeof forceState === "boolean" ? forceState : !isOpen;
    setOpen(next);
  };
  window.closeChatPanel = () => setOpen(false);
  window.clearChatReply = () => clearComposerContext(true);
  window.clearChatAttachment = () => {
    clearPendingImages();
    clearPendingFiles();
    updateComposer();
  };

  function setupUI() {
    if (panel) {
      const visibilityObserver = new MutationObserver(records => {
        for (const record of records) if (record.attributeName === "hidden")
          record.target.classList.toggle("hidden", record.target.hidden);
      });
      visibilityObserver.observe(root, {subtree:true, attributes:true, attributeFilter:["hidden"]});
    }
    if (button?.dataset.chatExternalToggle !== "true") {
      button?.addEventListener("click", event => {
        event.stopPropagation();
        setOpen(!isOpen);
      });
    }

    closeButton?.addEventListener("click", () => setOpen(false));
    expandButton?.addEventListener("click",()=>setExpanded(!isExpanded));

    panel?.addEventListener("click", event => {
      event.stopPropagation();
      if(attachmentsMenu && !attachmentsMenu.hidden &&
         !attachmentsMenu.contains(event.target) &&
         !attachmentsToggle?.contains(event.target))
        setAttachmentMenu(false);
    });

    form?.addEventListener("submit", event => {
      event.preventDefault();
      sendMessage();
    });

    input?.addEventListener("input",()=>{
      chatFeedback("");
      resizeMessageInput();
      updateComposer();
      publishTyping(Boolean(input.value.trim()));
    });
    attachmentsToggle?.addEventListener("click",event=>{
      event.stopPropagation();
      setAttachmentMenu(attachmentsMenu.hidden || !attachmentsMenu.classList.contains("is-open"));
    });
    attachButton?.addEventListener("click",()=>{
      setAttachmentMenu(false);
      imageInput?.click();
    });
    imageInput?.addEventListener("change",handleImageSelection);
    fileButton?.addEventListener("click",()=>{
      setAttachmentMenu(false);
      fileInput?.click();
    });
    fileInput?.addEventListener("change",handleFileSelection);
    document.addEventListener("click",event=>{
      if(attachmentsMenu && !attachmentsMenu.hidden &&
         !attachmentsMenu.contains(event.target) && !attachmentsToggle?.contains(event.target))
        setAttachmentMenu(false);
    });
    document.addEventListener("visibilitychange",()=>{
      if(document.hidden)publishTyping(false);
      else {
        if(!channelSubscribed)scheduleChatReconnect(true);
        void syncChatSnapshot();
      }
    });
    window.addEventListener("online",()=>{
      if(!channelSubscribed)scheduleChatReconnect(true);
      void syncChatSnapshot();
    });
    // Low-frequency fallback lets an open Chat recover when PostgreSQL
    // changes are unavailable, without continuous background API requests.
    window.setInterval(()=>{
      if(!client || !isOpen || document.hidden || navigator.onLine===false)return;
      const interval=channelSubscribed?60000:15000;
      if(Date.now()-lastChatSyncAt>=interval)void syncChatSnapshot();
    },15000);
    cancelContext?.addEventListener("click",()=>clearComposerContext(true));
    // The menu belongs to its message, and closes on outside click.
    panel?.addEventListener("click",event=>{
      if(event.target.closest(".study-chat-message-more,.study-chat-message-menu"))return;
      for(const menu of panel.querySelectorAll(".study-chat-message-menu:not([hidden])")){
        menu.hidden=true;
        menu.parentElement?.querySelector(".study-chat-message-more")
          ?.setAttribute("aria-expanded","false");
      }
    });

    input?.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
      }
    });

    document.addEventListener("click", event => {
      if(event.target.closest?.(".sl-guardian-notice")||document.querySelector(".sl-guardian-notice[open]"))return;
      if (
        isOpen &&
        panel &&
        !panel.contains(event.target) &&
        event.target !== button &&
        !button.contains(event.target)
      ) {
        setOpen(false);
      }
    });

    document.addEventListener("keydown", event => {
      if(document.querySelector(".sl-guardian-notice[open]"))return;
      if (event.key === "Escape" && isOpen) {
        if(attachmentsMenu && !attachmentsMenu.hidden){
          setAttachmentMenu(false);
          attachmentsToggle?.focus();
          return;
        }
        const visibleMenu=panel?.querySelector(".study-chat-message-menu:not([hidden])");
        if(visibleMenu){
          visibleMenu.hidden=true;
          visibleMenu.parentElement?.querySelector(".study-chat-message-more")
            ?.setAttribute("aria-expanded","false");
        }else if(replyTarget||editTarget)clearComposerContext(true);
        else setOpen(false);
      }
    });

    window.addEventListener("studylab-quick-open", () => {
      if (isOpen) setOpen(false);
    });

    window.addEventListener("studylab-feedback-open", () => {
      if (isOpen) setOpen(false);
    });

    updateComposer();
  }

  async function boot() {
    setupUI();

    if (
      !window.supabase ||
      typeof window.supabase.createClient !== "function"
    ) {
      setStatus(false, "Chat library unavailable");
      showSetupState();
      return;
    }

    try {
      await loadChatIdentity();
      void refreshChatPlusStyles();

      client = window.StudyLabAccount?.client || window.supabase.createClient(
        CONFIG.supabaseUrl,
        CONFIG.supabasePublishableKey
      );

      // Read-only permission lookup. Auth account IDs are checked in a
      // private DB table; browser email strings never grant moderator rights.
      const moderatorResult=await client.rpc("studylab_chat_can_moderate");
      if(moderatorResult.error){
        console.warn("Chat moderator permission lookup unavailable:",moderatorResult.error);
      }
      isChatModerator=moderatorResult.data===true;
      void loadInstantChatMode();
      // The PR includes a migration but the production database is not
      // modified until the admin explicitly approves it. Feature detection
      // keeps all existing text/image chat working before that migration.
      try {
        const capability=await client.from(CONFIG.table)
          .select("file_attachments").limit(1);
        fileSharingAvailable=!capability.error;
      }catch(_){fileSharingAvailable=false;}
      if(fileButton){
        fileButton.title=fileSharingAvailable
          ? "Attach PDF, DOCX, PPTX or TXT (up to 5 MB each)"
          : "Study document upload will be available after the database update";
        fileButton.setAttribute("aria-label",fileButton.title);
      }
      updateComposer();
      await loadMessages();
      subscribe();

    } catch (error) {
      console.warn("StudyLab Chat:", error);
      setStatus(false, "Chat connection unavailable");
      showSetupState();
    }

    updateComposer();
  }

  boot();
})();
