(function () {
  "use strict";

  const trigger = document.getElementById("slRoomMusicTrigger");
  if (!trigger || document.getElementById("slRoomMusicPanel")) return;

  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };

  const button = (text, className) => {
    const node = make("button", className, text);
    node.type = "button";
    return node;
  };

  const panel = make("aside", "sl-room-music-panel");
  panel.id = "slRoomMusicPanel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-label", "Study Room music player");

  const header = make("div", "sl-room-music-head");
  const titleGroup = make("div", "sl-room-music-heading");
  titleGroup.append(
    make("span", "sl-room-music-kicker", "LIVE STUDY ROOM"),
    make("h2", "", "Listen Music")
  );
  const close = button("×", "sl-room-music-close");
  close.setAttribute("aria-label", "Close music panel");
  header.append(titleGroup, close);

  const tabs = make("div", "sl-room-music-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Music sources");
  const sections = Object.create(null);
  const tabButtons = Object.create(null);

  function addTab(key, label) {
    const tab = button(label, "sl-room-music-tab");
    tab.dataset.musicTab = key;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", "slRoomMusicSection-" + key);
    tabs.append(tab);
    tabButtons[key] = tab;

    const section = make("section", "sl-room-music-section");
    section.id = "slRoomMusicSection-" + key;
    section.dataset.musicSection = key;
    section.setAttribute("role", "tabpanel");
    sections[key] = section;
    return section;
  }

  function selectTab(key) {
    if (!sections[key]) return;
    for (const name of Object.keys(sections)) {
      const active = name === key;
      sections[name].hidden = !active;
      tabButtons[name].classList.toggle("active", active);
      tabButtons[name].setAttribute("aria-selected", String(active));
      tabButtons[name].tabIndex = active ? 0 : -1;
    }
  }

  function buildLinkSection(provider, heading, description, placeholder) {
    const section = addTab(provider, heading);
    section.append(make("p", "sl-room-music-description", description));

    const form = make("form", "sl-room-music-browser");
    form.dataset.musicForm = provider;
    const addressLabel = make("label", "sl-room-music-address-label", "PASTE A PUBLIC LINK");
    const address = make("input", "sl-room-music-address");
    address.id = "slRoomMusicAddress-" + provider;
    addressLabel.htmlFor = address.id;
    address.type = "url";
    address.name = "musicUrl";
    address.required = true;
    address.autocomplete = "url";
    address.spellcheck = false;
    address.placeholder = placeholder;
    address.setAttribute("aria-label", "Paste a " + heading + " link");
    const controls = make("div", "sl-room-music-browser-controls");
    const load = button("Load player", "sl-room-music-load");
    load.type = "submit";
    controls.append(load);
    form.append(addressLabel, address, controls);

    const status = make("p", "sl-room-music-status", "Paste a link and select Load player.");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const player = make("div", "sl-room-music-player");
    player.hidden = true;
    form.addEventListener("submit", event => {
      event.preventDefault();
      const result = createEmbed(provider, address.value);
      if (!result) {
        status.textContent = provider === "spotify"
          ? "Use a public open.spotify.com playlist, album, track, artist, show or episode link."
          : "Use a YouTube video or playlist link. Shortened links and channel pages are not supported.";
        status.dataset.state = "error";
        player.replaceChildren();
        player.hidden = true;
        return;
      }

      const frame = document.createElement("iframe");
      frame.className = "sl-room-music-embed-frame";
      frame.src = result.embedUrl;
      frame.title = result.title;
      frame.style.height = result.height + "px";
      frame.loading = "eager";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share";
      frame.setAttribute("allowfullscreen", "");

      const playerHead = make("div", "sl-room-music-player-head");
      playerHead.append(make("strong", "", result.title));
      const external = make("a", "sl-room-music-external", "Open on " + heading + " ↗");
      external.href = result.openUrl;
      external.target = "_blank";
      external.rel = "noopener noreferrer";
      playerHead.append(external);
      player.replaceChildren(playerHead, frame);
      player.hidden = false;
      status.textContent = "Player loaded. Playback is provided by " + heading + ".";
      status.dataset.state = "success";
    });

    section.append(form, status, player,
      make("p", "sl-room-music-provider-note",
        "No account connection or StudyLab API key is needed. Some private or restricted content may not play."));
    return section;
  }

  function createEmbed(provider, rawValue) {
    let url;
    try {
      url = new URL(String(rawValue || "").trim());
    } catch (_) {
      return null;
    }
    if (url.protocol !== "https:" || url.username || url.password) return null;

    if (provider === "spotify") {
      if (!["open.spotify.com", "spotify.com", "www.spotify.com"].includes(url.hostname.toLowerCase())) return null;
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] && /^intl-[a-z]{2}(?:-[a-z]{2})?$/i.test(parts[0])) parts.shift();
      if (parts[0] === "embed") parts.shift();
      const type = parts[0];
      const id = parts[1];
      if (!["playlist", "album", "track", "artist", "show", "episode"].includes(type)) return null;
      if (!id || !/^[A-Za-z0-9]{10,64}$/.test(id) || parts.length !== 2) return null;
      const height = type === "track" || type === "episode" ? 152 : 352;
      return {
        title: "Spotify " + type,
        embedUrl: "https://open.spotify.com/embed/" + type + "/" + id + "?utm_source=generator",
        openUrl: "https://open.spotify.com/" + type + "/" + id,
        height
      };
    }

    if (provider === "youtube") {
      const host = url.hostname.toLowerCase();
      if (!["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
            "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) return null;

      const listId = url.searchParams.get("list") || "";
      const videoPattern = /^[A-Za-z0-9_-]{6,32}$/;
      const listPattern = /^[A-Za-z0-9_-]{10,80}$/;
      let videoId = "";

      if (host === "youtu.be") {
        videoId = url.pathname.split("/").filter(Boolean)[0] || "";
      } else {
        const parts = url.pathname.split("/").filter(Boolean);
        if (["watch", "live", "shorts", "embed"].includes(parts[0])) {
          videoId = parts[0] === "watch" ? url.searchParams.get("v") || "" : parts[1] || "";
        }
        if ((parts[0] === "playlist" || (parts[0] === "embed" && parts[1] === "videoseries")) && !listId) {
          return null;
        }
      }

      if (videoId && !videoPattern.test(videoId)) return null;
      if (listId && !listPattern.test(listId)) return null;
      if (!videoId && !listId) return null;

      let embedUrl;
      if (videoId) {
        embedUrl = "https://www.youtube-nocookie.com/embed/" + videoId;
        if (listId) embedUrl += "?list=" + encodeURIComponent(listId);
      } else {
        embedUrl = "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(listId);
      }
      return {
        title: videoId ? "YouTube video" : "YouTube playlist",
        embedUrl,
        openUrl: url.href,
        height: 315
      };
    }
    return null;
  }

  const spotifySection = buildLinkSection(
    "spotify",
    "Spotify",
    "Play a public playlist, album, track or show using Spotify's official embedded player.",
    "https://open.spotify.com/playlist/..."
  );
  const youtubeSection = buildLinkSection(
    "youtube",
    "YouTube",
    "Play a YouTube video or playlist using the privacy-enhanced embedded player.",
    "https://www.youtube.com/playlist?list=..."
  );

  const localSection = addTab("local", "Local Audio");
  localSection.append(
    make("p", "sl-room-music-description", "Play an audio file already on this device. The file is never uploaded."),
  );
  const localCard = make("div", "sl-room-music-local");
  const fileLabel = make("label", "sl-room-music-file-label", "Choose audio file");
  const fileInput = make("input", "sl-room-music-file");
  fileInput.id = "slRoomMusicFile";
  fileInput.type = "file";
  fileInput.accept = "audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac";
  fileInput.setAttribute("aria-label", "Choose an audio file from this device");
  fileLabel.htmlFor = fileInput.id;
  localCard.append(fileLabel, fileInput);
  const audio = make("audio", "sl-room-music-audio");
  audio.controls = true;
  audio.preload = "none";
  audio.setAttribute("aria-label", "Local audio playback controls");
  const localStatus = make("p", "sl-room-music-status", "Choose a file to play it locally.");
  localStatus.setAttribute("role", "status");
  localStatus.setAttribute("aria-live", "polite");
  const localNote = make("p", "sl-room-music-provider-note",
    "Local playback uses your browser only. Nothing is sent to StudyLab.");
  let localObjectUrl = "";

  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const extension = String(file.name || "").toLowerCase().split(".").pop();
    const supported = ["mp3", "m4a", "aac", "ogg", "wav", "flac"];
    if (!(String(file.type || "").startsWith("audio/") || supported.includes(extension))) {
      localStatus.textContent = "Choose a supported audio file.";
      localStatus.dataset.state = "error";
      fileInput.value = "";
      return;
    }
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    localObjectUrl = URL.createObjectURL(file);
    audio.src = localObjectUrl;
    audio.load();
    localStatus.textContent = "Ready: " + file.name + ". Press Play to start.";
    localStatus.dataset.state = "success";
  });

  localSection.append(localCard, audio, localStatus, localNote);

  const footnote = make("p", "sl-room-music-footnote",
    "Music is played directly by Spotify or YouTube. Their availability, ads and account restrictions still apply.");
  panel.append(header, tabs, spotifySection, youtubeSection, localSection, footnote);
  document.body.append(panel);

  function openPanel() {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    trigger.classList.add("active");
    selectTab("spotify");
  }

  function closePanel() {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    trigger.classList.remove("active");
    trigger.focus({preventScroll: true});
  }

  for (const key of Object.keys(sections)) {
    tabButtons[key].addEventListener("click", () => selectTab(key));
  }
  close.addEventListener("click", closePanel);
  trigger.setAttribute("aria-controls", panel.id);
  trigger.setAttribute("aria-expanded", "false");
  trigger.addEventListener("click", () => panel.hidden ? openPanel() : closePanel());
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) closePanel();
  });
  window.addEventListener("beforeunload", () => {
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
  });
})();