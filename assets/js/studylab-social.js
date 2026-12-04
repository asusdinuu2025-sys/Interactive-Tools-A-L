/* StudyLab Social feed client.
   Uses the existing anonymous Supabase account; all user content is rendered as text.
   Posts and comments publish immediately; owners and admins control deletion. */
(function () {
  "use strict";
  if (window.__studyLabSocialLoaded) return;
  window.__studyLabSocialLoaded = true;

  const BUCKET = "studylab-social";
  const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
  const MAX_IMAGES = 4;
  const MAX_POST_WORDS = 1000;
  const MAX_POST_CHARS = 15000;
  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
  const panel = document.getElementById("studyLabFeedPanel");
  if (!panel) return;
  const isCompactFeed = () => panel.dataset.phoneFeed === "true";

  const form = panel.querySelector(".sl-feed-compose");
  let textarea = form?.querySelector("textarea");
  let postButton = form?.querySelector(".sl-feed-post-button");
  const stream = panel.querySelector(".sl-feed-stream");
  const note = panel.querySelector(".sl-feed-setup-note");
  if (!form || !textarea || !postButton || !stream) return;

  form.innerHTML = `
    <button class="sl-feed-create-trigger" type="button">
      <span aria-hidden="true"></span><span>Create a post · expand editor</span>
    </button>
    <div class="sl-feed-compose-expanded-head">
      <strong>Create a post</strong>
      <button class="sl-feed-compose-collapse" type="button" aria-label="Close expanded composer">×</button>
    </div>
    <div class="sl-feed-format-toolbar" role="toolbar" aria-label="Text formatting">
      <button type="button" data-format="bold" title="Bold" aria-label="Bold"><strong>B</strong></button>
      <button type="button" data-format="italic" title="Italic" aria-label="Italic"><em>I</em></button>
      <button type="button" data-format="underline" title="Underline" aria-label="Underline"><u>U</u></button>
      <button type="button" data-format="strike" title="Strikethrough" aria-label="Strikethrough"><s>S</s></button>
      <span class="sl-feed-format-divider" aria-hidden="true"></span>
      <button type="button" data-format="link" title="Insert link" aria-label="Insert link">↗</button>
    </div>
    <div class="sl-feed-editor" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Write something with other students…" aria-label="Write a post"></div>
    <div class="sl-feed-file-row">
      <label class="sl-feed-file-button">
        <input class="sl-feed-file-input" type="file" accept="image/jpeg,image/png,image/webp" multiple>
        <span aria-hidden="true">＋</span> Add photos
      </label>
      <span class="sl-feed-file-count">No photos selected</span>
      <button class="sl-feed-video-link sl-feed-file-button" type="button">Video link</button>
    </div>
    <div class="sl-feed-image-preview" aria-label="Selected photo previews"></div>
    <div class="sl-feed-compose-foot">
      <span class="sl-feed-image-note">JPEG, PNG or WebP · up to 4 MB each · max 4 photos</span>
      <span class="sl-feed-word-count" aria-live="polite">0 / 1,000 words</span>
      <button class="sl-feed-post-button" type="submit">Preview &amp; Post</button>
    </div>
    <p class="sl-feed-compose-status" role="status" aria-live="polite"></p>`;
  textarea = form.querySelector(".sl-feed-editor");
  postButton = form.querySelector(".sl-feed-post-button");
  const editor = textarea;
  Object.defineProperty(editor, "value", {
    configurable: true,
    get() { return serializeEditor(editor); },
    set(value) { editor.innerHTML = renderFormattedText(String(value || "")); }
  });
  Object.defineProperty(editor, "disabled", {
    configurable: true,
    get() { return editor.getAttribute("contenteditable") === "false"; },
    set(value) { editor.setAttribute("contenteditable", value ? "false" : "true"); }
  });
  const input = form.querySelector(".sl-feed-file-input");
  const fileCount = form.querySelector(".sl-feed-file-count");
  const status = form.querySelector(".sl-feed-compose-status");
  const wordCount = form.querySelector(".sl-feed-word-count");
  const imagePreview = form.querySelector(".sl-feed-image-preview");
  const collapseComposer = form.querySelector(".sl-feed-compose-collapse");
  const formatToolbar = form.querySelector(".sl-feed-format-toolbar");
  const phoneFeedMedia = window.matchMedia("(max-width: 600px)");
  const createTrigger = form.querySelector(".sl-feed-create-trigger");
  const createTriggerIcon = createTrigger?.firstElementChild;
  const createTriggerLabel = createTrigger?.querySelector("span:last-child");
  function syncPhoneComposerLabel() {
    const compact = isCompactFeed();
    const label = compact || phoneFeedMedia.matches ? "Create a post" : "Create a post · expand editor";
    if (createTriggerIcon) createTriggerIcon.innerHTML = compact
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m11 16-4 1 1-4 9.5-9.5a2.1 2.1 0 1 1 3 3z"/></svg>'
      : "✎";
    if (createTriggerLabel) createTriggerLabel.textContent = label;
    createTrigger?.setAttribute("aria-label", label);
  }
  syncPhoneComposerLabel();
  phoneFeedMedia.addEventListener?.("change", syncPhoneComposerLabel);
  let previewUrls = [], selectedPhotos = [], editingPhoto = false;
  const socialTools = window.StudyLabSocialTools;

  function setComposerExpanded(expanded) {
    form.classList.toggle("is-expanded", expanded);
    form.setAttribute("aria-label", expanded ? "Expanded post composer" : "Create a feed post");
    if (expanded) {
      panel.classList.remove("is-feed-scrolled");
      textarea.focus({ preventScroll: true });
    }
  }
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    })[char]);
  }
  const RICH_TEXT_PREFIX = "sl-rich-html-v1:";
  function sanitizeRichHtml(value) {
    const parsed = new DOMParser().parseFromString("<body>" + value + "</body>", "text/html");
    const allowed = new Set(["STRONG", "B", "EM", "I", "U", "S", "STRIKE", "DEL", "BR", "A"]);
    function clean(node) {
      if (node.nodeType === Node.TEXT_NODE) return escapeHTML(node.nodeValue || "");
      if (node.nodeType !== Node.ELEMENT_NODE) return "";
      const tag = node.tagName;
      const inner = [...node.childNodes].map(clean).join("");
      if (!allowed.has(tag)) return inner;
      if (tag === "BR") return "<br>";
      if (tag === "A") {
        const rawHref = node.getAttribute("href") || "";
        try {
          const url = new URL(rawHref, window.location.href);
          if (!["http:", "https:"].includes(url.protocol)) return inner;
          return '<a href="' + escapeHTML(url.href) + '" target="_blank" rel="noopener noreferrer">' + inner + "</a>";
        } catch (_) { return inner; }
      }
      const outputTag = tag === "B" ? "strong" : tag === "I" ? "em" : ["STRIKE", "DEL"].includes(tag) ? "s" : tag.toLowerCase();
      return "<" + outputTag + ">" + inner + "</" + outputTag + ">";
    }
    return [...parsed.body.childNodes].map(clean).join("");
  }
  function renderFormattedText(value) {
    const raw = String(value || "");
    if (raw.startsWith(RICH_TEXT_PREFIX)) return sanitizeRichHtml(raw.slice(RICH_TEXT_PREFIX.length));
    let safe = escapeHTML(raw);
    safe = safe.replace(/\[([^\]]{1,200})\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    safe = safe.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
    safe = safe.replace(/\[u\]([^\n]+?)\[\/u\]/g, "<u>$1</u>");
    safe = safe.replace(/~~([^~\n]+)~~/g, "<s>$1</s>");
    return safe.replace(/\n/g, "<br>");
  }
  function serializeEditor(root) {
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) return escapeHTML(node.nodeValue || "");
      if (node.nodeType !== Node.ELEMENT_NODE) return "";
      const tag = node.tagName.toLowerCase();
      const inner = [...node.childNodes].map(visit).join("");
      if (tag === "br") return "<br>";
      if (tag === "strong" || tag === "b") return "<strong>" + inner + "</strong>";
      if (tag === "em" || tag === "i") return "<em>" + inner + "</em>";
      if (tag === "u") return "<u>" + inner + "</u>";
      if (tag === "s" || tag === "strike" || tag === "del") return "<s>" + inner + "</s>";
      if (tag === "a") {
        const href = node.getAttribute("href") || "";
        try {
          const url = new URL(href, window.location.href);
          if (["http:", "https:"].includes(url.protocol)) return '<a href="' + escapeHTML(url.href) + '">' + inner + "</a>";
        } catch (_) {}
        return inner;
      }
      if (tag === "div" || tag === "p") return inner + "<br>";
      return inner;
    }
    const html = [...root.childNodes].map(visit).join("").replace(/(?:<br>)+$/g, "").replace(/\u00a0/g, " ");
    return RICH_TEXT_PREFIX + html;
  }
  function selectionCharacterOffset(root) {
    const selection = window.getSelection();
    if (!selection?.rangeCount || !root.contains(selection.anchorNode)) return null;
    const range = selection.getRangeAt(0).cloneRange();
    range.selectNodeContents(root);
    range.setEnd(selection.anchorNode, selection.anchorOffset);
    return range.toString().length;
  }
  function restoreCharacterOffset(root, offset) {
    if (offset == null) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node, remaining = offset, last = null;
    while ((node = walker.nextNode())) {
      last = node;
      const length = node.nodeValue.length;
      if (remaining <= length) {
        const range = document.createRange();
        range.setStart(node, remaining);
        range.collapse(true);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        return;
      }
      remaining -= length;
    }
    if (last) {
      const range = document.createRange();
      range.setStart(last, last.nodeValue.length);
      range.collapse(true);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }
  function normalizeDetectedUrl(value) {
    const clean = String(value || "").trim().replace(/[),.!?;:]+$/, "");
    if (!clean) return null;
    const candidate = /^https?:\/\//i.test(clean) ? clean : "https://" + clean;
    try {
      const url = new URL(candidate);
      if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) return null;
      return url.href;
    } catch (_) {
      return null;
    }
  }
  function linkifyEditor() {
    const caret = selectionCharacterOffset(editor);

    // Browsers can place the character typed immediately after an auto-link
    // in a sibling text node instead of keeping it inside the anchor.
    // Reattach the contiguous token before refreshing the link destination.
    editor.querySelectorAll('a[data-auto-link="true"]').forEach(anchor => {
      const next = anchor.nextSibling;
      if (next && next.nodeType === Node.TEXT_NODE && next.nodeValue && !/^\s/.test(next.nodeValue)) {
        const continuation = next.nodeValue.match(/^\S+/)?.[0] || "";
        if (continuation) {
          anchor.append(document.createTextNode(continuation));
          next.nodeValue = next.nodeValue.slice(continuation.length);
          if (!next.nodeValue) next.remove();
        }
      }
    });

    editor.querySelectorAll('a[data-auto-link="true"]').forEach(anchor => {
      // A space typed after a URL can remain inside the contenteditable link.
      // Split it out immediately so the next word is not accidentally linked.
      const original = anchor.textContent || "";
      const token = original.match(/^\S+/)?.[0] || "";
      const cleanToken = token.replace(/[),.!?;:]+$/, "");
      const suffix = token.slice(cleanToken.length) + original.slice(token.length);
      const destination = normalizeDetectedUrl(cleanToken);
      if (destination) {
        anchor.textContent = cleanToken;
        anchor.setAttribute("href", destination);
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        if (suffix) anchor.after(document.createTextNode(suffix));
      } else {
        anchor.replaceWith(document.createTextNode(original));
      }
    });
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement?.closest("a") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    // Supports explicit URLs, www links, and ordinary domains such as studylablk.netlify.app.
    const urlPattern = /https?:\/\/[^\s<>]+|www\.[^\s<>]+|(?<![@\w.-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>]*)?/gi;
    for (const node of nodes) {
      const value = node.nodeValue || "";
      const matches = [...value.matchAll(urlPattern)];
      if (!matches.length) continue;
      const fragment = document.createDocumentFragment();
      let cursor = 0;
      for (const match of matches) {
        let raw = match[0];
        let trailing = "";
        while (/[),.!?;:]$/.test(raw)) {
          trailing = raw.slice(-1) + trailing;
          raw = raw.slice(0, -1);
        }
        const destination = normalizeDetectedUrl(raw);
        if (!destination) continue;
        fragment.append(document.createTextNode(value.slice(cursor, match.index)));
        const anchor = document.createElement("a");
        anchor.setAttribute("href", destination);
        anchor.textContent = raw;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        anchor.dataset.autoLink = "true";
        fragment.append(anchor);
        if (trailing) fragment.append(document.createTextNode(trailing));
        cursor = match.index + match[0].length;
      }
      if (cursor) {
        fragment.append(document.createTextNode(value.slice(cursor)));
        node.replaceWith(fragment);
      }
    }
    restoreCharacterOffset(editor, caret);
  }
  function countPostWords(value) {
    const words = String(value || "").trim().match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu);
    return words ? words.length : 0;
  }
  function updateWordCount() {
    const count = countPostWords(editor.textContent);
    wordCount.textContent = count.toLocaleString() + " / 1,000 words";
    wordCount.classList.toggle("is-over-limit", count > MAX_POST_WORDS);
  }
  updateWordCount();
  let savedEditorRange = null;
  function saveEditorSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.contains(selection.anchorNode) && editor.contains(selection.focusNode)) {
      savedEditorRange = selection.getRangeAt(0).cloneRange();
    }
  }
  function restoreEditorSelection() {
    editor.focus({ preventScroll: true });
    if (!savedEditorRange) return;
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(savedEditorRange);
  }
  function updateFormatToolbarState() {
    const commands = { bold:"bold", italic:"italic", underline:"underline", strike:"strikeThrough" };
    for (const [format, command] of Object.entries(commands)) {
      const button = formatToolbar.querySelector('[data-format="' + format + '"]');
      if (!button) continue;
      let active = false;
      try { active = document.queryCommandState(command); } catch (_) {}
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
  }
  formatToolbar.addEventListener("pointerdown", saveEditorSelection);
  formatToolbar.addEventListener("mousedown", event => {
    saveEditorSelection();
    event.preventDefault();
  });
  document.addEventListener("selectionchange", () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.contains(selection.anchorNode)) {
      saveEditorSelection();
      updateFormatToolbarState();
    }
  });
  editor.addEventListener("keyup", updateFormatToolbarState);
  editor.addEventListener("mouseup", updateFormatToolbarState);
  formatToolbar.addEventListener("click", event => {
    const button = event.target.closest("[data-format]");
    if (!button || busy) return;
    const format = button.dataset.format;
    restoreEditorSelection();
    if (format === "link") {
      const selected = window.getSelection()?.toString() || "";
      const rawUrl = window.prompt("Paste a link (https://…)");
      if (!rawUrl) { updateFormatToolbarState(); return; }
      let url;
      try { url = new URL(rawUrl.trim()); } catch (_) { setStatus("Enter a valid https:// or http:// link.", true); return; }
      if (!["https:", "http:"].includes(url.protocol)) { setStatus("Only http:// and https:// links are supported.", true); return; }
      if (!selected) document.execCommand("insertText", false, url.href);
      else document.execCommand("createLink", false, url.href);
      linkifyEditor();
      saveEditorSelection();
      updateFormatToolbarState();
      return;
    }
    const commands = { bold:"bold", italic:"italic", underline:"underline", strike:"strikeThrough" };
    if (commands[format]) document.execCommand(commands[format], false, null);
    saveEditorSelection();
    updateFormatToolbarState();
  });
  editor.addEventListener("input", () => {
    linkifyEditor();
    updateWordCount();
    if (editor.textContent.length > MAX_POST_CHARS) {
      setStatus("Posts are limited to 15,000 characters and 1,000 words.", true);
    } else if (countPostWords(editor.textContent) > MAX_POST_WORDS) {
      setStatus("Your post is over the 1,000-word limit.", true);
    } else {
      setStatus("");
    }
    saveEditorSelection();
    updateFormatToolbarState();
  });
  editor.addEventListener("paste", event => {
    event.preventDefault();
    const plain = (event.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, plain);
  });
  editor.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && ["b","i","u"].includes(event.key.toLowerCase())) {
      event.preventDefault();
      document.execCommand(({b:"bold",i:"italic",u:"underline"})[event.key.toLowerCase()], false, null);
    }
  });
  let busy = false;
  let isAdmin = false;
  let adminRefreshAttempted = false;
  let sortMode = "newest";
  let feedHasLoaded = false;
  let socialMaintenance = "";
  status.hidden = true;

  function accountClient() {
    const account = window.StudyLabAccount;
    if (!account?.client || !account?.ready) throw new Error("StudyLab account is unavailable. Refresh and try again.");
    return account;
  }
  function setStatus(message, error = false) {
    status.replaceChildren();
    status.dataset.state = error ? "error" : "info";
    status.hidden = !message;
    if (!message) return;
    if (!error && busy) {
      const spinner = make("span", "sl-feed-upload-spinner");
      spinner.setAttribute("aria-hidden", "true");
      status.append(spinner);
    }
    status.append(document.createTextNode(message));
  }

  window.addEventListener("studylab:follow-error", event => {
    if (panel.inert) return;
    setStatus(event.detail?.message || "Could not update following. Please retry.", true);
  });

  async function requireBasicProfile() {
    const account = accountClient();
    await account.ready;
    const user = account.getUser();
    if (!user?.id) {
      const message = "Create your basic StudyLab profile before posting.";
      showPostGateToast(message);
      throw new Error(message);
    }
    const profile = await account.getProfile(true);
    if (!profile?.display_name || /^Student\\d{4}$/.test(profile.display_name) ||
        !profile?.username || !profile?.exam_year || !profile?.study_stream) {
      const message = "Complete your basic StudyLab profile before posting.";
      showPostGateToast(message);
      throw new Error(message);
    }
    return user;
  }

  function showPostGateToast(message) {
    const toastId = "studyLabSocialGateToast";
    document.getElementById(toastId)?.remove();
    const styleId = "studyLabSocialGateToastStyle";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        #studyLabSocialGateToast {
          position:fixed; z-index:1300; top:auto; right:18px; bottom:max(18px,env(safe-area-inset-bottom));
          width:max-content; max-width:min(92vw,430px); padding:13px 17px;
          border:1px solid rgba(91,205,255,.34); border-radius:14px;
          background:rgba(15,28,46,.97); color:#f3f8ff;
          box-shadow:0 14px 38px rgba(0,0,0,.3),0 0 18px rgba(65,180,255,.12);
          font:650 14px/1.45 system-ui,sans-serif; text-align:left;
          opacity:0; transform:translateY(18px); pointer-events:none;
          transition:transform .42s cubic-bezier(.2,.8,.2,1),opacity .28s ease;
        }
        #studyLabSocialGateToast.is-visible { opacity:1; transform:translateY(0); }
        #studyLabSocialGateToast.is-leaving { opacity:0; transform:translateY(18px); }
        html[data-theme="light"] #studyLabSocialGateToast {
          background:rgba(255,255,255,.98); color:#17243a; border-color:rgba(55,155,205,.3);
          box-shadow:0 14px 38px rgba(35,70,105,.18);
        }
        @media(prefers-reduced-motion:reduce) { #studyLabSocialGateToast { transition:none; } }
      `;
      document.head.appendChild(style);
    }
    const toast = document.createElement("div");
    toast.id = toastId;
    toast.setAttribute("role","alert");
    toast.setAttribute("aria-live","assertive");
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("is-visible"));
    window.setTimeout(() => {
      toast.classList.remove("is-visible");
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(),450);
    },2200);
  }
  function setBusy(value) {
    busy = value;
    postButton.disabled = value;
    postButton.replaceChildren();
    if (value) {
      const spinner = make("span", "sl-feed-upload-spinner");
      spinner.setAttribute("aria-hidden", "true");
      postButton.append(spinner, document.createTextNode("Posting…"));
    } else {
      postButton.textContent = "Preview & Post";
      status.querySelector(".sl-feed-upload-spinner")?.remove();
    }
    textarea.disabled = value;
    input.disabled = value;
    form.querySelector(".sl-feed-video-link").disabled=value;
    imagePreview.querySelectorAll("button").forEach(b=>b.disabled=value||b.dataset.boundary==="true");
  }
  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function setButtonBusy(button, label) {
    const original = button.textContent;
    button.disabled = true;
    button.classList.add("is-action-pending");
    button.replaceChildren(make("span", "sl-feed-action-spinner"));
    button.append(document.createTextNode(label));
    return () => {
      button.disabled = false;
      button.classList.remove("is-action-pending");
      button.textContent = original;
    };
  }
  function adjustCommentCount(card, delta) {
    const counter = card.querySelector("[data-comment-count]");
    if (!counter) return;
    const count = Math.max(0, Number(counter.dataset.commentCount || 0) + delta);
    counter.dataset.commentCount = String(count);
    counter.textContent = "Comments · " + count;
  }
  function animateOut(node, className) {
    if (!node?.isConnected) return Promise.resolve();
    node.classList.add(className);
    return new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        node.removeEventListener("animationend", finish);
        node.remove();
        resolve();
      };
      node.addEventListener("animationend", finish, { once: true });
      window.setTimeout(finish, 360);
    });
  }
  function emptyState(message) {
    stream.replaceChildren();
    const box = make("div", "sl-feed-empty");
    const icon = make("span", "sl-feed-empty-icon");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<svg viewBox="0 0 64 64"><path d="m5 23 27-12 27 12-27 12L5 23Z"/><path d="M16 28v13c9 8 23 8 32 0V28M58 24v17"/><path d="M55 44h6"/></svg>';
    const heading = make("h3", "", message);
    const detail = make("p", "", "Be the first to share a useful question, study tip or learning moment with the StudyLab community.");
    box.append(icon, heading, detail);
    stream.append(box);
  }
  function showSkeletons() {
    stream.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const skeleton = make("div", "sl-feed-skeleton");
      skeleton.innerHTML = '<span></span><span></span><span></span>';
      stream.append(skeleton);
    }
  }
  function hashNumber(value) {
    let hash = 0;
    for (const char of String(value || "")) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return hash;
  }
  function relativeTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const seconds = Math.round((date.getTime() - Date.now()) / 1000);
    const units = [["year",31536000],["month",2592000],["week",604800],["day",86400],["hour",3600],["minute",60],["second",1]];
    const pair = units.find(([,size]) => Math.abs(seconds) >= size) || units[units.length - 1];
    return new Intl.RelativeTimeFormat(undefined,{numeric:"auto"}).format(Math.round(seconds / pair[1]),pair[0]);
  }
  function ensureFeedControls() {
    const previous = panel.querySelector(".sl-feed-sortbar");
    const compact = isCompactFeed();
    if (previous?.dataset.compact === String(compact)) return previous;
    const restoreFocus = previous?.contains(document.activeElement);
    const controls = make("div", "sl-feed-sortbar");
    controls.dataset.compact = String(compact);
    if (compact) {
      controls.innerHTML = '<span class="sl-feed-sort-label">Community feed</span><select aria-label="Sort posts"><option value="newest" data-feed-sort="newest">Newest</option><option value="popular" data-feed-sort="popular">Popular</option></select>';
      const sort = controls.querySelector("select");
      sort.value = sortMode;
      sort.addEventListener("change", () => {
        sortMode = sort.value;
        loadFeed();
      });
      previous?.remove();
      stream.before(controls);
      if (restoreFocus) sort.focus({preventScroll: true});
      return controls;
    }
    controls.innerHTML = '<span class="sl-feed-sort-label">Community feed</span><div role="group" aria-label="Sort posts"><button type="button" data-feed-sort="newest" aria-pressed="true">Newest</button><button type="button" data-feed-sort="popular" aria-pressed="false">Popular</button></div>';
    previous?.remove();
    stream.before(controls);
    const community=make("button","sl-feed-action sl-social-featured-trigger","Community");community.type="button";community.onclick=()=>openCommunityProfiles();controls.querySelector("[role=group]").prepend(community);
    const sortButtons = controls.querySelectorAll("[data-feed-sort]");
    function syncSortButtons() {
      sortButtons.forEach(item => {
        const active = item.dataset.feedSort === sortMode;
        item.classList.toggle("is-active",active);
        item.setAttribute("aria-pressed",String(active));
      });
    }
    sortButtons.forEach(button => button.addEventListener("click", () => {
      sortMode = button.dataset.feedSort;
      syncSortButtons();
      loadFeed();
    }));
    syncSortButtons();
    if (restoreFocus) controls.querySelector('[aria-pressed="true"]')?.focus({preventScroll: true});
    return controls;
  }
  function renderImagePreviews(files) {
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    previewUrls = []; imagePreview.replaceChildren();
    const changeOrder=(from,to)=>{if(busy||editingPhoto||!socialTools)return;selectedPhotos=socialTools.move(selectedPhotos,from,to);renderImagePreviews(selectedPhotos);};
    files.slice(0,MAX_IMAGES).forEach((file,index)=>{
      const item=make("div","sl-feed-image-preview-item"),url=URL.createObjectURL(file);previewUrls.push(url);
      const img=document.createElement("img");img.src=url;img.alt="Selected photo "+(index+1);
      const count=make("span","sl-social-photo-index",String(index+1)),tools=make("div","sl-social-photo-tools");
      const button=(label,title,action,boundary=false)=>{const b=make("button","sl-social-photo-action",label);b.type="button";b.title=title;b.setAttribute("aria-label",title);b.dataset.boundary=String(boundary);b.disabled=boundary||busy||editingPhoto;b.onclick=action;return b;};
      const remove=button("×","Remove photo "+(index+1),()=>{if(busy||editingPhoto)return;selectedPhotos.splice(index,1);renderImagePreviews(selectedPhotos);});remove.classList.add("sl-feed-image-remove");
      tools.append(button("←","Move photo earlier",()=>changeOrder(index,index-1),index===0),button("↻","Replace photo "+(index+1),()=>replacePhoto(index)),button("Crop","Crop photo "+(index+1),async()=>{
        if(busy||editingPhoto||!socialTools)return;editingPhoto=true;postButton.disabled=true;input.disabled=true;
        try{const next=await socialTools.crop(file);if(next&&selectedPhotos[index]===file)selectedPhotos[index]=next;}
        catch(e){setStatus(e.message,true);}
        finally{editingPhoto=false;postButton.disabled=busy;input.disabled=busy;renderImagePreviews(selectedPhotos);}
      }),button("→","Move photo later",()=>changeOrder(index,index+1),index===files.length-1));
      item.draggable=true;
      item.addEventListener("dragstart",event=>{if(busy||editingPhoto){event.preventDefault();return;}event.dataTransfer.setData("application/x-studylab-photo-index",String(index));event.dataTransfer.effectAllowed="move";});
      item.addEventListener("dragover",event=>{if(!busy&&!editingPhoto&&event.dataTransfer.types.includes("application/x-studylab-photo-index"))event.preventDefault();});
      item.addEventListener("drop",event=>{event.preventDefault();const raw=event.dataTransfer.getData("application/x-studylab-photo-index");if(/^[0-3]$/.test(raw))changeOrder(Number(raw),index);});
      item.append(img,count,remove,tools);imagePreview.append(item);
    });
    fileCount.textContent=files.length?files.length+" / 4 photos · arrange before posting":"No photos selected";
    imagePreview.hidden=!files.length;
  }
  function replacePhoto(index){
    if(busy||editingPhoto||!selectedPhotos[index])return;
    const original=selectedPhotos[index],picker=document.createElement("input");picker.type="file";picker.accept=ALLOWED_TYPES.join(",");picker.hidden=true;form.append(picker);
    const clean=()=>picker.remove();
    picker.addEventListener("cancel",clean,{once:true});
    picker.addEventListener("change",()=>{try{const next=picker.files?.[0];if(!next||busy||editingPhoto||selectedPhotos[index]!==original)return;validFiles([next]);selectedPhotos[index]=next;renderImagePreviews(selectedPhotos);setStatus("");}catch(e){setStatus(e.message,true);}finally{clean();}},{once:true});
    picker.click();
  }
  function validFiles(files) {
    if (files.length > MAX_IMAGES) throw new Error("You can attach up to 4 photos to one post.");
    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) throw new Error("Only JPEG, PNG and WebP images are allowed.");
      if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) throw new Error("Each photo must be 4 MB or smaller.");
    }
  }
  function fileExtension(file) {
    return ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" })[file.type];
  }
  async function signedImageUrl(client, path) {
    const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (error) throw error;
    return data.signedUrl;
  }
  async function getSignedImageUrls(client, posts) {
    const paths = [...new Set(posts.flatMap(post =>
      (post.studylab_social_post_images || []).slice(0, MAX_IMAGES)
        .map(image => image.bucket_path).filter(Boolean)
    ))];
    if (!paths.length) return new Map();
    const { data, error } = await client.storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (error) {
      console.warn("Social image URLs could not be prepared:", error);
      return new Map();
    }
    const urls = new Map();
    for (const item of data || []) {
      if (item.path && item.signedUrl && !item.error) urls.set(item.path, item.signedUrl);
    }
    return urls;
  }
  const SOCIAL_POST_SELECT_FIELDS = "id,author_id,author_display_name,author_username,author_gender,body,status,created_at,studylab_social_post_images(id,bucket_path,mime_type,size_bytes)";
  async function getPostRows(client, ownId) {
    // Filter before applying the limit so pending posts cannot displace
    // older approved community posts from the 40-post feed.
    const { data, error } = await client.from("studylab_social_posts")
      .select(SOCIAL_POST_SELECT_FIELDS)
      .eq("status", "approved")
      .order("created_at", { ascending: false }).limit(40);
    if (error) throw error;
    return data || [];
  }
  function renderPost(client, post, currentUserId, likesByPost, commentCountsByPost, signedImageUrls) {
    const card = make("article", "sl-feed-post");
    card.dataset.postId = post.id;
    card.dataset.authorId = post.author_id;
    card.dataset.currentUserId = currentUserId;
    card.dataset.authorUsername = post.author_username || "student";
    card.style.setProperty("--sl-post-accent", "hsl(" + (hashNumber(post.id) % 360) + " 82% 64%)");
    const gender = post.author_gender === "female" ? "female" : post.author_gender === "male" ? "male" : "neutral";
    const top = make("div", "sl-feed-post-top");
    const identity = make("button", "sl-feed-post-identity sl-feed-profile-trigger");
    identity.type = "button";
    identity.setAttribute("aria-label", "View profile of " + (post.author_display_name || "Student"));
    const avatar = make("span", "sl-feed-avatar sl-feed-avatar-" + gender);
    avatar.style.setProperty("--sl-avatar-accent", gender === "female" ? "#fa72c7" : "#42b7ff");
    avatar.innerHTML = gender === "female"
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2"/><path d="M7 20l1-4.2a4.1 4.1 0 0 1 8 0l1 4.2z"/></svg>'
      : gender === "male"
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2"/><path d="M4.5 20v-2.5a7.5 7.5 0 0 1 15 0V20z"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.1"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>';
    window.StudyLabAvatar?.decorate(avatar,post.author_id);
    const identityCopy = make("span","sl-feed-profile-copy");
    const name = make("strong", "sl-feed-post-name sl-social-identity");
    name.append(make("span", "sl-social-identity-text", post.author_display_name || "Student"));
    const username = make("span", "sl-feed-post-username", "@" + (post.author_username || "student"));
    identityCopy.append(name, username);
    identity.append(avatar,identityCopy);
    window.StudyLabNameMark?.decorate(name, post.author_id);
    const date = make("time", "sl-feed-post-date", relativeTime(post.created_at));
    date.dateTime = post.created_at;
    date.title = new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(post.created_at));
    const postMenu = post.author_id !== currentUserId ? make("details", "sl-feed-post-menu") : null;
    if (postMenu) {
      const menuToggle = make("summary", "sl-feed-post-menu-toggle", "⋯");
      menuToggle.setAttribute("aria-label", "Post options");
      menuToggle.title = "Post options";
      const menuPanel = make("div", "sl-feed-post-menu-panel");
      menuPanel.append(make("div", "sl-feed-post-menu-label", "Report post"));
      const reportReasons = [
        ["spam", "Spam"],
        ["harassment", "Harassment or bullying"],
        ["inappropriate_content", "Inappropriate content"],
        ["misinformation", "False or misleading information"],
        ["other", "Other"]
      ];
      for (const [reason, label] of reportReasons) {
        const reportButton = make("button", "sl-feed-post-report-reason", label);
        reportButton.type = "button";
        reportButton.addEventListener("click", async () => {
          if (reportButton.disabled) return;
          reportButton.disabled = true;
          postMenu.open = false;
          try {
            const { error } = await client.from("studylab_social_reports").insert({
              post_id: post.id,
              reporter_id: currentUserId,
              reason
            });
            if (error?.code === "23505") {
              postMenu.remove();
              setStatus("You have already reported this post.");
              return;
            }
            if (error) throw error;
            postMenu.remove();
            setStatus("Report submitted. Thank you.");
          } catch (error) {
            setStatus(error.message || "Could not submit your report.", true);
            reportButton.disabled = false;
          }
        });
        menuPanel.append(reportButton);
      }
      postMenu.append(menuToggle, menuPanel);
    }
    top.append(identity);
    const metadata = make("div","sl-feed-post-meta");
    // Keep Follow immediately beside the existing three-dot menu,
    // rather than allowing the post's date to separate the two controls.
    const postControls = make("div","sl-feed-post-controls");
    if (post.author_id !== currentUserId) {
      const followButton = window.StudyLabFollow?.makeButton(post.author_id, {compact:true,followOnly:true});
      if (followButton) postControls.append(followButton);
    }
    if (postMenu) postControls.append(postMenu);
    metadata.append(postControls,date);
    top.append(metadata);
    card.append(top);
    identity.addEventListener("click", () => {
      window.StudyLabProfileView?.open({userId:post.author_id});
    });

    if (post.body) {
      const body = make("p", "sl-feed-post-body");
      body.innerHTML = renderFormattedText(post.body);
      card.append(body);
      const video=[...body.querySelectorAll("a[href]")].map(a=>socialTools?.videoURL(a.href)).find(Boolean);
      if(video){const link=make("a","sl-social-video-card");link.href=video;link.target="_blank";link.rel="noopener noreferrer";link.append(make("span","sl-social-video-play","▶"),make("strong",null,"Watch on YouTube"),make("small",null,"External video · Content not reviewed by Guardian"));card.append(link);}
      if (post.body.length > 260) {
        body.classList.add("is-collapsed");
        const readMore = make("button", "sl-feed-read-more", "Read more");
        readMore.type = "button";
        readMore.setAttribute("aria-expanded", "false");
        readMore.addEventListener("click", () => {
          const expanded = body.classList.toggle("is-expanded");
          body.classList.toggle("is-collapsed", !expanded);
          readMore.textContent = expanded ? "Show less" : "Read more";
          readMore.setAttribute("aria-expanded", String(expanded));
        });
        card.append(readMore);
      }
    }

    const imageRows = socialTools?.orderedImages(post.studylab_social_post_images || []) || post.studylab_social_post_images || [];
    if (imageRows.length) {
      const galleryWrap = make("div", "sl-feed-gallery-wrap");
      const gallery = make("div", "sl-feed-gallery");
      gallery.dataset.count = String(Math.min(imageRows.length, MAX_IMAGES));
      galleryWrap.dataset.count = String(Math.min(imageRows.length, MAX_IMAGES));
      for (const imageRow of imageRows.slice(0, MAX_IMAGES)) {
        const url = signedImageUrls.get(imageRow.bucket_path);
        if (!url) continue;
        const img = document.createElement("img");
        img.alt = "Photo shared in a StudyLab Social post";
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
        img.addEventListener("error", () => img.classList.add("is-error"), { once: true });
        img.src = url;
        if (img.complete && img.naturalWidth) img.classList.add("is-loaded");
        gallery.append(img);
      }
      gallery.dataset.count = String(gallery.childElementCount);
      galleryWrap.dataset.count = String(gallery.childElementCount);
      if (gallery.childElementCount > 1) {
        const previous = make("button", "sl-feed-gallery-arrow sl-feed-gallery-prev", "‹");
        previous.type = "button";
        previous.setAttribute("aria-label", "Previous photo");
        const next = make("button", "sl-feed-gallery-arrow sl-feed-gallery-next", "›");
        next.type = "button";
        next.setAttribute("aria-label", "Next photo");
        const dots = make("div", "sl-feed-gallery-dots");
        dots.setAttribute("role", "group");
        dots.setAttribute("aria-label", "Choose a photo");
        const dotButtons = [];
        for (let index = 0; index < gallery.childElementCount; index++) {
          const dot = make("button", "sl-feed-gallery-dot");
          dot.type = "button";
          dot.setAttribute("aria-label", "Show photo " + (index + 1));
          dot.addEventListener("click", () => {
            const target = gallery.children[index];
            gallery.scrollTo({ left: target.offsetLeft - gallery.offsetLeft, behavior: "smooth" });
          });
          dots.append(dot);
          dotButtons.push(dot);
        }
        const updateGalleryControls = () => {
          const current = [...gallery.children].reduce((best, image, index) => {
            const distance = Math.abs((image.offsetLeft - gallery.offsetLeft) - gallery.scrollLeft);
            return distance < best.distance ? { index, distance } : best;
          }, { index: 0, distance: Infinity }).index;
          dotButtons.forEach((dot, index) => {
            dot.classList.toggle("is-active", index === current);
            dot.setAttribute("aria-current", index === current ? "true" : "false");
          });
          previous.disabled = current === 0;
          next.disabled = current === gallery.childElementCount - 1;
        };
        previous.addEventListener("click", () => {
          const current = dotButtons.findIndex(dot => dot.classList.contains("is-active"));
          const target = gallery.children[Math.max(0, current - 1)];
          if (target) gallery.scrollTo({ left: target.offsetLeft - gallery.offsetLeft, behavior: "smooth" });
        });
        next.addEventListener("click", () => {
          const current = dotButtons.findIndex(dot => dot.classList.contains("is-active"));
          const target = gallery.children[Math.min(gallery.childElementCount - 1, current + 1)];
          if (target) gallery.scrollTo({ left: target.offsetLeft - gallery.offsetLeft, behavior: "smooth" });
        });
        gallery.addEventListener("scroll", updateGalleryControls, { passive: true });
        galleryWrap.append(previous, gallery, next, dots);
        requestAnimationFrame(updateGalleryControls);
      } else {
        galleryWrap.append(gallery);
      }
      if (gallery.childElementCount) card.append(galleryWrap);
    }

    const actions = make("div", "sl-feed-post-actions");
    if (post.status === "approved") {
      const postLikes = likesByPost.get(post.id) || [];
      const mine = postLikes.some(row => row.user_id === currentUserId);
      const likeState = { liked: mine, count: postLikes.length, button: null };
      const like = make("button", "sl-feed-action", (likeState.liked ? "♥ Liked" : "♡ Like") + " · " + likeState.count);
      likeState.button = like;
      card._slSocialLikeState = likeState;
      like.type = "button";
      like.setAttribute("aria-pressed", String(likeState.liked));
      like.classList.toggle("is-liked",likeState.liked);
      like.addEventListener("click", async () => {
        if (like.disabled) return;
        const previous={liked:likeState.liked,count:likeState.count};
        const paint=()=>{like.textContent=(likeState.liked?"♥ Liked":"♡ Like")+" · "+likeState.count;like.setAttribute("aria-pressed",String(likeState.liked));like.classList.toggle("is-liked",likeState.liked);};
        like.disabled=true;likeState.pending=true;likeState.liked=!previous.liked;likeState.count=Math.max(0,previous.count+(likeState.liked?1:-1));paint();
        like.classList.remove("sl-social-like-pop");void like.offsetWidth;like.classList.add("sl-social-like-pop");
        try {
          if (previous.liked) {
            const { error } = await client.from("studylab_social_likes").delete()
              .eq("post_id", post.id).eq("user_id", currentUserId);
            if (error) throw error;
          } else {
            const { error } = await client.from("studylab_social_likes")
              .insert({ post_id: post.id, user_id: currentUserId });
            if (error) throw error;
          }
        } catch (error) {
          Object.assign(likeState,previous);paint();
          setStatus(error.message || "Could not update like.", true);
        }finally{likeState.pending=false;like.disabled=false;}
      });
      const commentsButton = make("button", "sl-feed-action", "Comments · " + (commentCountsByPost.get(post.id) || 0));
      commentsButton.type = "button";
      commentsButton.setAttribute("aria-expanded","false");
      commentsButton.dataset.commentCount = String(commentCountsByPost.get(post.id) || 0);
      commentsButton.addEventListener("click", () => toggleComments(card, post, client, currentUserId));
      actions.append(like, commentsButton);
    }
    if (post.author_id === currentUserId || isAdmin) {
      const deletingAnotherStudentPost = post.author_id !== currentUserId;
      const removePost = make("button", "sl-feed-action sl-feed-delete-post", "Delete post");
      removePost.type = "button";
      removePost.addEventListener("click", async () => {
        const confirmation = deletingAnotherStudentPost
          ? "As an admin, permanently delete this student's post? This cannot be undone."
          : "Delete this post permanently? This cannot be undone.";
        if (!await socialTools?.modal("Delete this post?",confirmation,null,"Delete post",true)) return;
        removePost.disabled = true;
        try {
          // An authenticated Edge Function deletes uploaded files using
          // server-side storage permissions, then removes the post. Its
          // existing foreign keys cascade likes, comments and alerts.
          const {data:result,error:deletionError} = await client.functions.invoke(
            "studylab-delete-post",{body:{post_id:post.id}}
          );
          if(deletionError)throw deletionError;
          if(!result?.deleted)throw new Error(result?.message||"Could not delete this post.");
          setStatus(deletingAnotherStudentPost
            ? "Student post, comments, likes and images deleted."
            : "Your post, comments, likes and images were deleted.");
          await animateOut(card, "is-removing");
          if (!stream.querySelector(".sl-feed-post")) emptyState("No posts yet");
        } catch (error) {
          setStatus(error.message || "Could not delete this post.", true);
          removePost.disabled = false;
        }
      });
      actions.append(removePost);
    }
    card.append(actions);

    return card;
  }
  function syncPostCardState(card, post, likesByPost, commentCountsByPost) {
    const likeState = card._slSocialLikeState;
    if (likeState && !likeState.pending) {
      const rows = likesByPost.get(post.id) || [];
      likeState.liked = rows.some(row => row.user_id === card.dataset.currentUserId);
      likeState.count = rows.length;
      likeState.button.textContent = (likeState.liked ? "♥ Liked" : "♡ Like") + " · " + likeState.count;
      likeState.button.setAttribute("aria-pressed", String(likeState.liked));
      likeState.button.classList.toggle("is-liked", likeState.liked);
    }
    const commentButton = card.querySelector("[data-comment-count]");
    if (commentButton) {
      const count = commentCountsByPost.get(post.id) || 0;
      commentButton.dataset.commentCount = String(count);
      commentButton.textContent = "Comments · " + count;
    }
  }
  async function toggleComments(card, post, client, currentUserId, refresh=false) {
    let area=card.querySelector(".sl-feed-comments");
    const trigger=card.querySelector("[data-comment-count]");
    if(area&&!refresh){if(area.querySelector(".sl-feed-comment-form button:disabled")||area.classList.contains("is-removing"))return;trigger?.setAttribute("aria-expanded","false");await animateOut(area,"is-removing");return;}
    const known=new Set([...(area?.querySelectorAll("[data-comment-id]")||[])].map(x=>x.dataset.commentId));
    if(!area){area=make("section","sl-feed-comments sl-social-comments-enter");area.append(make("p","sl-feed-loading","Loading comments…"));card.append(area);trigger?.setAttribute("aria-expanded","true");}
    try {
      const { data, error } = await client.from("studylab_social_comments")
        .select("id,author_id,author_display_name,author_username,author_gender,body,status,created_at")
        .eq("post_id", post.id).eq("status", "approved").order("created_at", { ascending: true }).limit(50);
      if (error) throw error;
      if(!area.isConnected||area.classList.contains("is-removing"))return;
      await window.StudyLabAvatar?.prefetch((data||[]).map(comment=>comment.author_id))
        .catch(error=>console.warn("Comment pictures unavailable:",error));
      if(!area.isConnected||area.classList.contains("is-removing"))return;
      area.replaceChildren();
      const thread = make("div", "sl-feed-comment-thread");
      if (data?.length > 4) {
        thread.tabIndex = 0;
        thread.setAttribute("role", "region");
        thread.setAttribute("aria-label", "Comments");
      }
      area.append(thread);
      (data || []).forEach(comment => {
        const item=make("div","sl-feed-comment"+(known.has(comment.id)?"":" is-entering"));item.dataset.commentId=comment.id;
        const header = make("div", "sl-feed-comment-head");
        const commentGender = comment.author_gender === "female" ? "female" : comment.author_gender === "male" ? "male" : "neutral";
        const commentAvatar = make("span","sl-feed-avatar sl-feed-comment-avatar sl-feed-avatar-" + commentGender);
        const commentName = String(comment.author_display_name || "Student").trim();
        commentAvatar.innerHTML = commentGender === "female"
          ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2"/><path d="M7 20l1-4.2a4.1 4.1 0 0 1 8 0l1 4.2z"/></svg>'
          : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2"/><path d="M4.5 20v-2.5a7.5 7.5 0 0 1 15 0V20z"/></svg>';
        window.StudyLabAvatar?.decorate(commentAvatar,comment.author_id);
        commentAvatar.setAttribute("aria-label", (comment.author_display_name || "Student") + " profile");
        const commentNameNode = make("strong", "", comment.author_display_name || "Student");
        const commentIdentity=make("button","sl-feed-comment-identity");
        commentIdentity.type="button";
        commentIdentity.title="View "+commentName+" profile";
        commentIdentity.setAttribute("aria-label","View profile of "+commentName);
        commentIdentity.append(commentAvatar,commentNameNode);
        window.StudyLabNameMark?.decorate(commentNameNode, comment.author_id);
        commentIdentity.addEventListener("click",()=>{
          window.StudyLabProfileView?.open({userId:comment.author_id});
        });
        header.append(commentIdentity);
        item.append(header, make("p", "", comment.body));
        if (comment.author_id === currentUserId || isAdmin) {
          const commentMenu = document.createElement("details");
          commentMenu.className = "sl-feed-comment-menu";
          commentMenu.setAttribute("name", "sl-social-comment-menu");
          const menuToggle = document.createElement("summary");
          menuToggle.className = "sl-feed-comment-menu-toggle";
          menuToggle.setAttribute("aria-label", "Comment options");
          menuToggle.setAttribute("title", "Comment options");
          menuToggle.textContent = "⋯";
          const menuPanel = make("div", "sl-feed-comment-menu-panel");
          const removeComment = make("button", "sl-feed-comment-menu-delete sl-feed-delete-comment", "Delete");
          removeComment.type = "button";
          removeComment.addEventListener("click", async () => {
            if (!await socialTools?.modal("Delete comment?","This action cannot be undone.",null,"Delete comment",true)) return;
            commentMenu.open = false;
            const restore = setButtonBusy(removeComment, "Deleting…");
            item.classList.add("is-action-pending");
            try {
              let deletion = client.from("studylab_social_comments").delete().eq("id", comment.id);
              if (!isAdmin) deletion = deletion.eq("author_id", currentUserId);
              const { data: deleted, error: deleteError } = await deletion.select("id").maybeSingle();
              if (deleteError) throw deleteError;
              if (!deleted) throw new Error("This comment could not be deleted. Check your permissions.");
              setStatus("Comment deleted.");
              adjustCommentCount(card, -1);
              await animateOut(item, "is-removing");
              fitComments();
              if (!area.querySelector(".sl-feed-comment")) {
                const empty = make("p", "sl-feed-loading", "No comments yet.");
                area.insertBefore(empty, area.querySelector(".sl-feed-comment-form"));
              }
            } catch (deleteError) {
              restore();
              item.classList.remove("is-action-pending");
              setStatus(deleteError.message || "Could not delete comment.", true);
            }
          });
          menuPanel.append(removeComment);
          commentMenu.append(menuToggle, menuPanel);
          header.append(commentMenu);
        }
        thread.append(item);
      });
      function fitComments() {
        const fourth = thread.children[3];
        const scrollable = thread.childElementCount > 4;
        thread.style.maxHeight = scrollable ? Math.ceil(fourth.offsetTop + fourth.offsetHeight) + "px" : "";
        thread.classList.toggle("has-more-comments", scrollable);
        if (!scrollable) thread.removeAttribute("tabindex");
      }
      fitComments();
      if (!data?.length) area.append(make("p", "sl-feed-loading", "No comments yet."));
      const commentForm = document.createElement("form");
      commentForm.className = "sl-feed-comment-form";
      const field = document.createElement("input");
      field.type = "text";
      field.maxLength = 500;
      field.placeholder = "Write a comment…";
      field.setAttribute("aria-label", "Write a comment");
      const send = make("button", "sl-feed-action", "Send");
      send.type = "submit";
      commentForm.append(field, send);
      commentForm.addEventListener("submit", async event => {
        event.preventDefault();
        const body = field.value.trim();
        if (!body || send.disabled) return;
        const restore = setButtonBusy(send, "Sending…");
        field.disabled = true;
        try {
          const commenter = await requireBasicProfile();
          await window.StudyLabGuardianCheck(client,"comments",body);
          const { error } = await client.from("studylab_social_comments")
            .insert({ post_id: post.id, author_id: commenter.id, body });
          if (error) throw error;
          adjustCommentCount(card, 1);
          field.value = "";
          await toggleComments(card, post, client, currentUserId, true);
          area.querySelector(".sl-feed-comment-form input")?.focus({preventScroll:true});
          setStatus("Comment published.");
        } catch (error) {
          restore();
          field.disabled = false;
          setStatus(error.message || "Could not submit comment.", true);
        }
      });
      area.append(commentForm);
    } catch (error) {
      if(refresh){const b=area.querySelector(".sl-feed-comment-form button"),field=area.querySelector(".sl-feed-comment-form input");if(b){b.disabled=false;b.textContent="Send";}if(field)field.disabled=false;setStatus("Comment saved, but the thread could not refresh. Reopen comments to update.",true);}
      else area.replaceChildren(make("p","sl-feed-error",error.message||"Could not load comments."));
    }
  }
  // Simple Instagram-style Social notifications: likes and comments on your posts.
  let socialNotificationChannel = null;
  let socialNotificationUserId = null;
  let socialNotificationPopover = null;
  let socialNotificationRows = [];
  let socialNotificationUnreadCount = 0;
  function lkNotificationDayStart() {
    const parts=new Intl.DateTimeFormat("en-GB",{
      timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"
    }).formatToParts(new Date());
    const read=type=>parts.find(p=>p.type===type)?.value||"";
    return read("year")+"-"+read("month")+"-"+read("day")+"T00:00:00+05:30";
  }
  let socialNoticeDay=lkNotificationDayStart();

  function ensureSocialNotificationUI() {
    const toggle = panel.querySelector(".sl-feed-notifications-toggle");
    const headActions = panel.querySelector(".sl-feed-head-actions");
    if (!toggle || !headActions) return null;
    if (!socialNotificationPopover) {
      socialNotificationPopover = make("section", "sl-feed-notification-popover");
      socialNotificationPopover.hidden = true;
      socialNotificationPopover.setAttribute("aria-label", "Notifications");
      const heading = make("div", "sl-feed-notification-popover-head");
      heading.append(make("strong", "", "Notifications"));
      const markAll = make("button", "sl-feed-notification-mark-all", "Mark all read");
      markAll.type = "button";
      markAll.addEventListener("click", () => markSocialNotificationsRead());
      heading.append(markAll);
      const list = make("div", "sl-feed-notification-list");
      list.setAttribute("aria-live", "polite");
      socialNotificationPopover.append(heading, list);
      headActions.append(socialNotificationPopover);
      toggle.addEventListener("click", async () => {
        const opening = socialNotificationPopover.hidden;
        socialNotificationPopover.hidden = !opening;
        toggle.setAttribute("aria-expanded", String(opening));
        if (opening) {
          // Opening the panel is not an acknowledgement. Only tapping a
          // notification or the explicit "Mark all read" action marks it read.
          await loadSocialNotifications(accountClient().client, socialNotificationUserId);
        }
      });
      document.addEventListener("click", event => {
        if (socialNotificationPopover && !socialNotificationPopover.hidden &&
            !socialNotificationPopover.contains(event.target) && !toggle.contains(event.target)) {
          socialNotificationPopover.hidden = true;
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    }
    return { toggle, list: socialNotificationPopover.querySelector(".sl-feed-notification-list") };
  }

  function updateSocialNotificationBadge(count) {
    const toggle = panel.querySelector(".sl-feed-notifications-toggle");
    const badge = toggle?.querySelector(".sl-feed-notification-badge");
    if (!toggle || !badge) return;
    const value = Math.max(0, Number(count) || 0);
    socialNotificationUnreadCount = value;
    const markAll = socialNotificationPopover?.querySelector(".sl-feed-notification-mark-all");
    if (markAll) markAll.disabled = value === 0;
    badge.textContent = value > 99 ? "99+" : String(value);
    badge.hidden = value === 0;
    socialTools?.updateUnread("social",value);
    toggle.setAttribute("aria-label", value ? "Notifications, " + value + " unread" : "Notifications");
  }

  function renderSocialNotifications() {
    const ui = ensureSocialNotificationUI();
    if (!ui) return;
    ui.list.replaceChildren();
    if (!socialNotificationRows.length) {
      ui.list.append(make("p", "sl-feed-notification-empty", "You're all caught up."));
      return;
    }
    for (const row of socialNotificationRows) {
      const item = make("button", "sl-feed-notification-item" + (row.is_read ? "" : " is-unread"));
      item.type = "button";
      item.dataset.notificationId = row.id;
      item.dataset.postId = row.post_id;
      item.dataset.notificationType = row.notification_type;
      const avatar = make("span", "sl-feed-notification-avatar",
        Array.from(String(row.actor_display_name || "S").trim())[0]?.toLocaleUpperCase() || "S");
      const copy = make("span", "sl-feed-notification-copy");
      const actor = make("strong", "", row.actor_display_name || "A student");
      const message = row.notification_type === "like" ? " liked your post." : " commented on your post.";
      const text = make("span", "", message);
      copy.append(actor, text, make("small", "", relativeTime(row.created_at)));
      const mark = make("span", "sl-feed-notification-kind", row.notification_type === "like" ? "♥" : "▤");
      item.append(avatar, copy, mark);
      item.addEventListener("click", () => openSocialNotification(row));
      ui.list.append(item);
    }
  }

  async function loadSocialNotifications(client, userId) {
    if (!client || !userId) return;
    try {
      const [rowsResult, countResult] = await Promise.all([
        client.from("studylab_social_notifications")
          .select("id,actor_display_name,post_id,notification_type,is_read,created_at")
          .eq("recipient_id", userId).gte("created_at",lkNotificationDayStart())
           .order("created_at", { ascending: false }).limit(30),
        client.from("studylab_social_notifications")
          .select("id", { count: "exact", head: true })
          .eq("recipient_id", userId).eq("is_read", false)
           .gte("created_at",lkNotificationDayStart())
      ]);
      if (rowsResult.error) throw rowsResult.error;
      if (countResult.error) throw countResult.error;
      if(accountClient().getUser()?.id!==userId)return;
      socialNotificationRows = rowsResult.data || [];
      updateSocialNotificationBadge(countResult.count || 0);
      renderSocialNotifications();
    } catch (error) {
      console.warn("StudyLab Social notifications are unavailable:", error);
    }
  }

  async function markSocialNotificationsRead() {
    // An unread notification can be older than the 30 items shown in the panel.
    if (!socialNotificationUserId || socialNotificationUnreadCount === 0) return;
    try {
      const { error } = await accountClient().client.from("studylab_social_notifications")
        .update({ is_read: true })
        .eq("recipient_id", socialNotificationUserId).eq("is_read", false);
      if (error) throw error;
      socialNotificationRows = socialNotificationRows.map(row => ({ ...row, is_read: true }));
      updateSocialNotificationBadge(0);
      renderSocialNotifications();
    } catch (error) {
      console.warn("Could not mark StudyLab notifications as read:", error);
    }
  }

  async function getPostForNotification(client, postId, userId) {
    // Only fetch an approved post visible to the current user under existing RLS.
    // This works when the referenced post is older than the first 40 feed posts.
    if (!postId || !userId) return null;
    const { data: post, error } = await client.from("studylab_social_posts")
      .select(SOCIAL_POST_SELECT_FIELDS)
      .eq("id", postId)
      .eq("status", "approved")
      .maybeSingle();
    if (error) throw error;
    if (!post) return null;

    const [likesResult, commentsResult, imageUrls] = await Promise.all([
      client.from("studylab_social_likes").select("post_id,user_id").eq("post_id", post.id),
      client.from("studylab_social_comments").select("post_id")
        .eq("post_id", post.id).eq("status", "approved"),
      getSignedImageUrls(client, [post])
    ]);
    if (likesResult.error) throw likesResult.error;
    if (commentsResult.error) console.warn("Social comment count is unavailable:", commentsResult.error);
    const likesByPost = new Map([[post.id, likesResult.data || []]]);
    const commentsByPost = new Map([[post.id, (commentsResult.data || []).length]]);
    return renderPost(client, post, userId, likesByPost, commentsByPost, imageUrls);
  }

  async function openSocialNotification(row) {
    try {
      const client = accountClient().client;
      const currentUserId = socialNotificationUserId;
      if (!currentUserId) return;

      if (!row.is_read) {
        const { error: readError } = await client.from("studylab_social_notifications")
          .update({ is_read: true }).eq("id", row.id).eq("recipient_id", currentUserId);
        if (readError) throw readError;
      }
      await loadSocialNotifications(client, currentUserId);
      if (socialNotificationPopover) socialNotificationPopover.hidden = true;
      panel.querySelector(".sl-feed-notifications-toggle")?.setAttribute("aria-expanded", "false");

      // Avoid fighting an in-progress feed load: that render would otherwise
      // remove a just-inserted older post during its 40-post reconciliation.
      if (feedLoadCount > 0) {
        await new Promise(resolve => {
          panel.addEventListener("studylab:social-feed-idle", resolve, { once: true });
        });
      }
      let card = [...stream.querySelectorAll(".sl-feed-post[data-post-id]")]
        .find(item => item.dataset.postId === row.post_id);
      if (!card) {
        card = await getPostForNotification(client, row.post_id, currentUserId);
        if (card) {
          stream.querySelector(".sl-feed-empty")?.remove();
          stream.prepend(card);
        }
      }
      if (!card) {
        setStatus("This post has been deleted or is no longer available.");
        return;
      }
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
      if (row.notification_type === "comment" && !card.querySelector(".sl-feed-comments")) {
        card.querySelector("[data-comment-count]")?.click();
      }
    } catch (error) {
      console.warn("Could not open StudyLab notification:", error);
      setStatus("Could not open this notification. Please try again.", true);
    }
  }

  function setupSocialNotifications(client, userId) {
    ensureSocialNotificationUI();
    if (isCompactFeed()) panel.dispatchEvent(new Event("studylab:social-notifications-ready"));
    if (socialNotificationUserId === userId && socialNotificationChannel) {
      loadSocialNotifications(client, userId);
      return;
    }
    if (socialNotificationChannel) {
      client.removeChannel(socialNotificationChannel);
      socialNotificationChannel = null;
    }
    socialNotificationUserId = userId;
    socialNotificationRows=[];updateSocialNotificationBadge(0);
    loadSocialNotifications(client, userId);
    socialNotificationChannel = client.channel("studylab-social-notifications-" + userId)
      .on("postgres_changes", {
        event: "INSERT",
        schema: "public",
        table: "studylab_social_notifications",
        filter: "recipient_id=eq." + userId
      }, () => loadSocialNotifications(client, userId))
      .on("postgres_changes",{event:"UPDATE",schema:"public",table:"studylab_social_notifications",filter:"recipient_id=eq."+userId},()=>loadSocialNotifications(client,userId))
      .subscribe();
  }

  // At 00:00 Sri Lanka time, clear cached notification UI as well as the
  // scheduled database deletion. Do not touch posts, likes or comments.
  function refreshNoticeDayIfChanged() {
    const day=lkNotificationDayStart();
    if(day===socialNoticeDay)return;
    socialNoticeDay=day;
    socialNotificationRows=[];
    updateSocialNotificationBadge(0);
    if(socialNotificationPopover)renderSocialNotifications();
    const account=window.StudyLabAccount;
    if(socialNotificationUserId&&account?.client){
      loadSocialNotifications(account.client,socialNotificationUserId);
    }
  }
  window.setInterval(refreshNoticeDayIfChanged,30000);
  window.StudyLabAccount?.client?.auth?.onAuthStateChange?.((_event,session)=>{
    const id=session?.user?.id||null;
    if(id===socialNotificationUserId)return;
    window.setTimeout(()=>{const account=window.StudyLabAccount,current=account?.getUser?.()?.id||null;if(current!==id)return;if(id)setupSocialNotifications(account.client,id);else{if(socialNotificationChannel)account.client.removeChannel(socialNotificationChannel);socialNotificationChannel=null;socialNotificationUserId=null;socialNotificationRows=[];updateSocialNotificationBadge(0);socialTools?.updateUnread("follow",0);}},0);
  });
  // Initialize existing notification subscription before the first Social visit.
  Promise.resolve(window.StudyLabAccount?.ready).then(()=>{const account=window.StudyLabAccount;const user=account?.getUser?.();if(user?.id&&account.client)setupSocialNotifications(account.client,user.id);}).catch(()=>{});
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden){refreshNoticeDayIfChanged();const account=window.StudyLabAccount,user=account?.getUser?.();if(user?.id&&account.client)setupSocialNotifications(account.client,user.id);else updateSocialNotificationBadge(0);}
  });

  let feedLoadCount = 0;
  let lastFeedLoadedAt = 0;
  function renderCommunityProfiles(posts, list = panel.querySelector(".sl-feed-member-list")) {
    if (!list) return;
    const unique = new Map();
    for (const post of [...posts].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))) {
      if (post.status !== "approved" || !post.author_id || unique.has(post.author_id)) continue;
      unique.set(post.author_id, post);
    }
    const members = [...unique.values()];
    list.replaceChildren();
    if (!members.length) {
      list.append(make("p", "sl-feed-members-empty", "Student profiles will appear here as they post."));
      return;
    }
    for (const member of members) {
      const row = make("button", "sl-feed-member");row.type="button";
      const memberGender = member.author_gender === "female" ? "female" : "male";
      const avatar = make("span","sl-feed-member-avatar sl-feed-avatar-" + memberGender);
      avatar.style.setProperty("--sl-member-hue", memberGender === "female" ? "326" : "195");
      avatar.innerHTML = memberGender === "female"
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2"/><path d="M7 20l1-4.2a4.1 4.1 0 0 1 8 0l1 4.2z"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2"/><path d="M4.5 20v-2.5a7.5 7.5 0 0 1 15 0V20z"/></svg>';
      window.StudyLabAvatar?.decorate(avatar,member.author_id);
      const copy = make("span", "sl-feed-member-copy");
      const memberName = make("strong", "sl-social-identity");
      memberName.append(make("span", "sl-social-identity-text", member.author_display_name || "Student"));
      copy.append(memberName);
      copy.append(make("small", "", "@" + (member.author_username || "student")));
      row.append(avatar, copy);
      window.StudyLabNameMark?.decorate(memberName, member.author_id);
      row.classList.add("sl-follow-profile-trigger");
      row.setAttribute("aria-label","View profile of "+(member.author_display_name||"Student"));
      row.addEventListener("click",()=>{list.closest("dialog")?.close();window.StudyLabProfileView?.open({userId:member.author_id});});
      list.append(row);
    }
  }

  let recentCommunityPosts=[], communityDialog=null, communityTimer=0;
  function openCommunityProfiles(){
    if(communityDialog?.open)return;
    const dialog=make("dialog","sl-social-modal sl-social-community-dialog");
    const list=make("div","sl-feed-member-list"),close=make("button","sl-social-modal-button","Close");close.type="button";close.onclick=()=>dialog.close();
    dialog.setAttribute("aria-label","Community profiles");dialog.append(make("h2",null,"Community profiles"),list,close);
    dialog.addEventListener("close",()=>{dialog.remove();if(communityDialog===dialog)communityDialog=null;});
    dialog.addEventListener("cancel",e=>{e.preventDefault();dialog.close();});
    document.body.append(dialog);communityDialog=dialog;renderCommunityProfiles(recentCommunityPosts,list);
    try{dialog.showModal();}catch(_){dialog.remove();communityDialog=null;}
  }
  function updateCommunityProfiles(posts){recentCommunityPosts=posts;renderCommunityProfiles(posts);if(communityDialog?.open)renderCommunityProfiles(posts,communityDialog.querySelector(".sl-feed-member-list"));}
  async function refreshCommunityProfiles(){
    if(document.hidden||panel.getAttribute("aria-hidden")==="true")return;
    try{const account=accountClient();await account.ready;const uid=account.getUser()?.id;if(!uid)return;
      const result=await account.client.from("studylab_social_posts").select("author_id,author_display_name,author_username,author_gender,status,created_at").eq("status","approved").order("created_at",{ascending:false}).limit(40);
      if(!result.error&&account.getUser()?.id===uid&&panel.getAttribute("aria-hidden")!=="true")updateCommunityProfiles(result.data||[]);
    }catch(_){}
  }
  async function checkSocialMaintenance(client) {
    try {
      const {data} = await client.rpc("studylab_platform_status");
      const setting = Array.isArray(data) && data.find(feature => feature.feature === "social");
      if (setting) {
        const previous = socialMaintenance;
        socialMaintenance = setting.enabled ? "" : setting.message || "StudyLab Social is temporarily unavailable.";
        form.inert = Boolean(socialMaintenance);
        if (socialMaintenance && previous !== socialMaintenance) {
          stream.replaceChildren(make("p", "sl-social-modal-copy", socialMaintenance));
          setStatus(socialMaintenance);
        } else if (previous && !socialMaintenance) setStatus("");
      }
    } catch (_) {
      // Retain the last confirmed state while the connection recovers.
    }
    return Boolean(socialMaintenance);
  }

  async function refreshOpenSocial() {
    if (document.hidden || feedLoadCount > 0) return;
    const client = window.StudyLabAccount?.client;
    if (!client) return;
    const wasInMaintenance = Boolean(socialMaintenance);
    if (await checkSocialMaintenance(client)) return;
    if (wasInMaintenance) await loadFeed();
    else if (feedHasLoaded && !isCompactFeed()) await refreshCommunityProfiles();
  }

  window.addEventListener("studylab:social-visibility", event => {
    clearInterval(communityTimer);
    if (event.detail?.open) {
      communityTimer = setInterval(refreshOpenSocial, 30000);
      if (feedHasLoaded || socialMaintenance) void refreshOpenSocial();
      else void loadFeed();
    } else communityDialog?.close();
  });

  async function loadFeed() {
    if (feedLoadCount > 0) return;
    const compactFeed = isCompactFeed();
    feedLoadCount++;
    const refreshButton = panel.querySelector(".sl-feed-refresh");
    refreshButton?.classList.add("is-refreshing");
    refreshButton?.setAttribute("aria-busy", "true");
    stream.classList.add("is-loading");
    stream.setAttribute("aria-busy", "true");
    if (!feedHasLoaded) showSkeletons();
    try {
      const account = accountClient();
      await account.ready;
      let user = account.getUser();
      // Refresh once per page load so newly granted app_metadata admin privileges
      // appear without signing out and losing the anonymous student identity.
      if (!adminRefreshAttempted) {
        adminRefreshAttempted = true;
        const { data: refreshedSession, error: refreshError } = await account.client.auth.refreshSession();
        if (refreshError) console.warn("StudyLab admin session refresh:", refreshError);
        user = refreshedSession?.user || account.getUser();
      }
      if (!user?.id) throw new Error("Student account not ready.");
      if (await checkSocialMaintenance(account.client)) {
        if (!stream.firstElementChild?.classList.contains("sl-social-modal-copy")) {
          stream.replaceChildren(make("p", "sl-social-modal-copy", socialMaintenance));
        }
        return;
      }

      setupSocialNotifications(account.client, user.id);
      const adminRequest = account.client.rpc("studylab_social_is_admin");
      const postsRequest = compactFeed ? getPostRows(account.client, user.id) : null;
      const [adminResult, phonePosts] = await Promise.all([adminRequest, postsRequest]);
      isAdmin = !adminResult.error && adminResult.data === true;
      const heading = panel.querySelector(".sl-feed-heading");
      let adminBadge = panel.querySelector(".sl-feed-admin-mode");
      if (isAdmin && !adminBadge) {
        adminBadge = make("span", "sl-feed-admin-mode", "ADMIN");
        adminBadge.setAttribute("aria-label", "Administrator mode enabled");
        heading?.append(adminBadge);
      } else if (!isAdmin) {
        adminBadge?.remove();
      }
      const posts = phonePosts ?? await getPostRows(account.client, user.id);
      // One batch query keeps the follow pills consistent without querying
      // Supabase separately for every Social post.
      const authors = [...new Set(posts.map(post => post.author_id))];
      const prefetchAuthors = async () => {
        const follow = () => window.StudyLabFollow?.prefetch(authors)
          .catch(error => console.warn("Following status unavailable:", error));
        const avatars = () => window.StudyLabAvatar?.prefetch(authors)
          .catch(error => console.warn("Social profile pictures unavailable:", error));
        if (compactFeed) await Promise.all([follow(), avatars()]);
        else { await follow(); await avatars(); }
        if (account.getUser()?.id === user.id) updateCommunityProfiles(posts);
      };
      const authorsReady = prefetchAuthors();
      if (!compactFeed) await authorsReady;
      const approvedIds = posts.filter(post => post.status === "approved").map(post => post.id);
      const likesByPost = new Map();
      const commentCountsByPost = new Map();
      // Start image signing alongside engagement queries instead of waiting
      // for one network stage to finish before starting the next.
      const signedImageUrlsPromise = getSignedImageUrls(account.client, posts);
      if (approvedIds.length) {
        const [likesResult, commentsResult] = await Promise.all([
          account.client.from("studylab_social_likes")
            .select("post_id,user_id").in("post_id", approvedIds),
          account.client.from("studylab_social_comments")
            .select("post_id").in("post_id", approvedIds).eq("status", "approved")
        ]);
        if (likesResult.error) throw likesResult.error;
        for (const row of likesResult.data || []) {
          if (!likesByPost.has(row.post_id)) likesByPost.set(row.post_id, []);
          likesByPost.get(row.post_id).push(row);
        }
        if (commentsResult.error) {
          console.info("Social comment counts are unavailable:", commentsResult.error);
        } else {
          for (const row of commentsResult.data || []) {
            commentCountsByPost.set(row.post_id, (commentCountsByPost.get(row.post_id) || 0) + 1);
          }
        }
      }
      const [signedImageUrls] = await Promise.all([signedImageUrlsPromise, authorsReady]);
      if (account.getUser()?.id !== user.id) return;
      if (sortMode === "popular") {
        posts.sort((a,b) => ((likesByPost.get(b.id)||[]).length - (likesByPost.get(a.id)||[]).length) ||
          (new Date(b.created_at)-new Date(a.created_at)));
      } else {
        posts.sort((a,b) => new Date(b.created_at)-new Date(a.created_at));
      }
      ensureFeedControls();
      if (!posts.length) {
        emptyState("No posts yet");
      } else {
        const existingCards = new Map(
          [...stream.querySelectorAll(".sl-feed-post[data-post-id]")]
            .map(card => [card.dataset.postId, card])
        );
        const orderedCards = posts.map(post => {
          let card = existingCards.get(post.id);
          if (card) {
            existingCards.delete(post.id);
            syncPostCardState(card, post, likesByPost, commentCountsByPost);
          } else {
            card = renderPost(account.client, post, user.id, likesByPost, commentCountsByPost, signedImageUrls);
            // Animate only genuinely new cards, never the existing feed on refresh.
            if (feedHasLoaded) card.classList.add("is-entering");
          }
          return card;
        });
        // Reconcile by post ID. Existing nodes, open comment threads, image state,
        // focus and scroll position stay mounted across refreshes.
        let cursor = stream.firstElementChild;
        for (const card of orderedCards) {
          if (card !== cursor) stream.insertBefore(card, cursor);
          cursor = card.nextElementSibling;
        }
        const keep = new Set(orderedCards);
        [...stream.children].forEach(child => {
          if (!keep.has(child)) child.remove();
        });
      }
      panel.querySelector(".sl-feed-admin-queue")?.remove();
      if (note) note.hidden = true;
      feedHasLoaded = true;
    } catch (error) {
      console.error("StudyLab Social:", error);
      if (!compactFeed) emptyState("Social is temporarily unavailable");
      else if (!feedHasLoaded) stream.replaceChildren(make("p", "sl-social-modal-copy", "Social is temporarily unavailable."));
      if (note) {
        note.hidden = false;
        note.textContent = compactFeed ? "Could not load posts. Tap Refresh to try again."
          : error.message || "Could not connect to StudyLab Social. Please try again.";
      }
      if (!compactFeed) feedHasLoaded = true;
      lastFeedLoadedAt = Date.now();
    } finally {
      feedLoadCount = Math.max(0, feedLoadCount - 1);
      if (feedLoadCount === 0) {
        stream.classList.remove("is-loading");
        stream.removeAttribute("aria-busy");
        refreshButton?.classList.remove("is-refreshing");
        refreshButton?.removeAttribute("aria-busy");
        panel.dispatchEvent(new Event("studylab:social-feed-idle"));
      }
    }
  }

  let previousFeedScrollTop = stream.scrollTop;
  const phoneControls = panel.querySelector(".sl-phone-feed-controls");
  const phoneShortcuts = phoneControls?.querySelector(".sl-phone-social-tools");
  const phonePeople = phoneControls?.querySelector(".sl-phone-community");

  function setPhoneControlsCollapsed(collapsed) {
    phoneControls.classList.toggle("is-collapsed", collapsed);
    phoneControls.toggleAttribute("inert", collapsed);
  }

  function updatePhoneControls() {
    const bottom = Math.max(0, stream.scrollHeight - stream.clientHeight);
    const top = Math.max(0, Math.min(stream.scrollTop, bottom));
    const previous = previousFeedScrollTop;
    const focus = document.activeElement;
    const keepFocus = phoneControls.contains(focus) &&
      (!phoneShortcuts?.contains(focus) || focus.matches(":focus-visible"));
    const active = form.classList.contains("is-expanded") || phonePeople?.open || keepFocus;
    if (top <= 4 || active) {
      previousFeedScrollTop = top;
      setPhoneControlsCollapsed(false);
      return;
    }
    if (Math.abs(top - previous) < 4) return;
    previousFeedScrollTop = top;
    // Growing the viewport can clamp scrollTop at the bottom. That adjustment
    // should not reverse a downward swipe and immediately reopen the controls.
    if (top < previous && top < bottom - 1) {
      setPhoneControlsCollapsed(false);
    } else if (top >= 28 && top > previous) {
      setPhoneControlsCollapsed(true);
    }
  }

  stream.addEventListener("scroll", () => {
    if (phoneControls && isCompactFeed()) {
      updatePhoneControls();
      return;
    }
    const currentFeedScrollTop = stream.scrollTop;
    if (phoneFeedMedia.matches || panel.dataset.size !== "full" || form.contains(document.activeElement)) {
      panel.classList.remove("is-feed-scrolled");
      previousFeedScrollTop = currentFeedScrollTop;
      return;
    }
    if (currentFeedScrollTop <= 4 || currentFeedScrollTop < previousFeedScrollTop - 2) {
      panel.classList.remove("is-feed-scrolled");
    } else if (currentFeedScrollTop > previousFeedScrollTop + 2) {
      panel.classList.add("is-feed-scrolled");
    }
    previousFeedScrollTop = currentFeedScrollTop;
  }, { passive: true });
  phoneFeedMedia.addEventListener?.("change", event => {
    if (!event.matches) panel.classList.remove("is-feed-scrolled");
    previousFeedScrollTop = stream.scrollTop;
  });
  window.addEventListener("studylab:layout-change", () => {
    syncPhoneComposerLabel();
    if (panel.querySelector(".sl-feed-sortbar")) ensureFeedControls();
    panel.classList.remove("is-feed-scrolled");
    previousFeedScrollTop = stream.scrollTop;
    if (phoneControls) setPhoneControlsCollapsed(false);
  });

  if (phoneControls) {
    phonePeople?.addEventListener("toggle", () => {
      if (phonePeople.open) setPhoneControlsCollapsed(false);
    });
    window.addEventListener("studylab:social-visibility", event => {
      if (event.detail?.open) {
        previousFeedScrollTop = stream.scrollTop;
        setPhoneControlsCollapsed(false);
      }
    });
  }

  createTrigger?.addEventListener("click", () => setComposerExpanded(true));
  collapseComposer?.addEventListener("click", event => {
    setComposerExpanded(false);
    if (isCompactFeed() && event.detail === 0) createTrigger?.focus({preventScroll: true});
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy || editingPhoto) return;
    setBusy(true);
    try {
      const account = accountClient();
      const user = await requireBasicProfile();
      let files = selectedPhotos.slice();
      validFiles(files);
      const body = textarea.value.trim();
      const words = countPostWords(editor.textContent);
      if (words > MAX_POST_WORDS) throw new Error("Your post is over the 1,000-word limit.");
      if (body.length > MAX_POST_CHARS) throw new Error("Your formatted post is too long. Keep it under 15,000 characters.");
      if (!editor.textContent.trim() && !files.length) throw new Error("Write something or attach a photo.");
      const preview=document.createElement("div");preview.innerHTML=renderFormattedText(body);
      if(!await socialTools?.preview(preview,files))return;
      if(account.getUser()?.id!==user.id)throw Error("Account changed. Reload before publishing.");
      setStatus(files.length?"Preparing your post…":"Checking your post…");
      if(socialTools)files=await Promise.all(files.map(socialTools.compress));
      validFiles(files);
      await window.StudyLabGuardianCheck(account.client,"posts",body);
      const { data: post, error: postError } = await account.client.from("studylab_social_posts")
        .insert({ author_id: user.id, body }).select("id").single();
      if (postError) throw postError;

      const uploaded = [];
      try {
        for (const [fileIndex, file] of files.entries()) {
          setStatus("Uploading photo " + (fileIndex + 1) + " of " + files.length + "…");
          const path = user.id + "/" + post.id + "/" + "order-0"+(fileIndex+1)+"-"+crypto.randomUUID() + "." + fileExtension(file);
          const { error: uploadError } = await account.client.storage.from(BUCKET)
            .upload(path, file, { contentType: file.type, upsert: false, cacheControl: "3600" });
          if (uploadError) throw uploadError;
          uploaded.push(path);
          const { error: metaError } = await account.client.from("studylab_social_post_images").insert({
            post_id: post.id, author_id: user.id, bucket_path: path,
            mime_type: file.type, size_bytes: file.size
          });
          if (metaError) throw metaError;
        }
      } catch (uploadError) {
        if (uploaded.length) await account.client.storage.from(BUCKET).remove(uploaded).catch(() => {});
        try {
          await account.client.from("studylab_social_posts").delete().eq("id", post.id).eq("author_id", user.id);
        } catch (cleanupError) {
          console.warn("Could not remove the failed Social post:",cleanupError);
        }
        throw uploadError;
      }
      setStatus("Publishing your post…");
      const { data: published, error: publishError } = await account.client.rpc(
        "studylab_social_publish_own_post",
        { p_post_id: post.id }
      );
      if (publishError || !published) {
        if (uploaded.length) {
          const { error: cleanupStorageError } = await account.client.storage.from(BUCKET).remove(uploaded);
          if (cleanupStorageError) console.warn("Could not clean up an unpublished Social upload:", cleanupStorageError);
        }
        const { error: cleanupPostError } = await account.client.from("studylab_social_posts")
          .delete().eq("id", post.id).eq("author_id", user.id);
        if (cleanupPostError) console.warn("Could not remove an unpublished Social post:", cleanupPostError);
        throw publishError || new Error("Your post could not be published. Please try again.");
      }
      textarea.value = "";
      updateWordCount();
      setComposerExpanded(false);
      input.value = "";
      selectedPhotos=[];
      fileCount.textContent = "No photos selected";
      renderImagePreviews([]);
      setStatus(files.length ? "Your photo post is live." : "Your post is live.");
      await loadFeed();
    } catch (error) {
      setStatus(error.message || "Could not submit your post.", true);
    } finally {
      setBusy(false);
    }
  });

  input.addEventListener("change", () => {
    if(busy||editingPhoto){input.value="";return;}
    try{
      const next=[...selectedPhotos,...(input.files||[])];validFiles(next);
      selectedPhotos=next;renderImagePreviews(selectedPhotos);setStatus("");
    }catch(error){setStatus(error.message,true);}
    finally{input.value="";}
  });
  form.querySelector(".sl-feed-video-link")?.addEventListener("click",async()=>{
    if(busy||editingPhoto||!socialTools)return;
    let link;
    await socialTools.modal("Add educational video link","Only YouTube watch links are supported. Share appropriate study videos. No video files are uploaded or autoplayed.",(host,ok,finish)=>{
      const field=make("input","sl-social-video-input");field.type="url";field.placeholder="https://www.youtube.com/watch?v=…";field.setAttribute("aria-label","YouTube video link");
      const status=make("p","sl-social-modal-copy");host.append(field,status);
      ok.onclick=()=>{link=socialTools.videoURL(field.value.trim());if(!link){status.textContent="Enter a valid YouTube watch link.";return;}finish(true);};
    },"Add link");
    if(!link)return;
    const a=make("a",null,link);a.href=link;editor.append(document.createElement("br"),a);updateWordCount();saveEditorSelection();
  });


  window.addEventListener("studylab-social-refresh", () => loadFeed());
  window.addEventListener("studylab-home-entered", () => {
    if (!feedHasLoaded && panel.getAttribute("aria-hidden") === "false") void loadFeed();
  });
  panel.querySelector("[data-feed-close]")?.addEventListener("click", () => {});
})();
