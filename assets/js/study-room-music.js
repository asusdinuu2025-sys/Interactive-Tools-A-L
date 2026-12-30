/* StudyLab Study Room music panel and personal Spotify playlist library. */
(function () {
  "use strict";

  const trigger = document.getElementById("slRoomMusicTrigger");
  if (!trigger || document.getElementById("slRoomMusicPanel")) return;

  const LIBRARY_TABLE = "studylab_spotify_playlists";
  const GUEST_LIBRARY_KEY = "studylab-music-guest-playlists-v1";
  const YOUTUBE_LIBRARY_TABLE = "studylab_youtube_playlists";
  const YOUTUBE_GUEST_LIBRARY_KEY = "studylab-youtube-guest-playlists-v1";
  const LAST_PLAYED_KEY = "studylab-music-last-playlist-v1";
  const MAX_PLAYLISTS = 10;
  const MAX_YOUTUBE_PLAYLISTS = 5;
  const account = window.StudyLabAccount || null;
  let activeUser = null;
  let savedPlaylists = [];
  let savedYouTubePlaylists = [];
  let libraryMode = "guest";
  let currentPlaylist = null;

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

  const readJson = (key, fallback) => {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      return value == null ? fallback : value;
    } catch (_) { return fallback; }
  };

  const writeJson = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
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

  function parseSpotifyUrl(rawValue, playlistsOnly) {
    const raw = String(rawValue || "").trim().replace(/^<|>$/g, "");
    const uriMatch = raw.match(/^spotify:playlist:([A-Za-z0-9]{10,64})$/i);
    if (uriMatch) {
      return {
        type: "playlist",
        id: uriMatch[1],
        url: "https://open.spotify.com/playlist/" + uriMatch[1],
        embedUrl: "https://open.spotify.com/embed/playlist/" + uriMatch[1] + "?utm_source=generator",
        height: 352
      };
    }
    let url;
    try { url = new URL(raw); }
    catch (_) { return null; }
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (!["open.spotify.com", "www.open.spotify.com", "spotify.com", "www.spotify.com"].includes(host)) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] && /^intl-[a-z]{2}(?:-[a-z]{2})?$/i.test(parts[0])) parts.shift();
    if (parts[0] === "embed") parts.shift();
    const type = parts[0], id = parts[1];
    if (playlistsOnly && type !== "playlist") return null;
    if (!["playlist", "album", "track", "artist", "show", "episode"].includes(type)) return null;
    if (!id || !/^[A-Za-z0-9]{10,64}$/.test(id) || parts.length !== 2) return null;
    return {
      type, id,
      url: "https://open.spotify.com/" + type + "/" + id,
      embedUrl: "https://open.spotify.com/embed/" + type + "/" + id + "?utm_source=generator",
      height: type === "track" || type === "episode" ? 152 : 352
    };
  }

  function parseYouTubeUrl(rawValue) {
    let url;
    try { url = new URL(String(rawValue || "").trim()); }
    catch (_) { return null; }
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (!["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com",
          "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) return null;
    const listId = url.searchParams.get("list") || "";
    const videoPattern = /^[A-Za-z0-9_-]{6,32}$/;
    const listPattern = /^[A-Za-z0-9_-]{10,80}$/;
    let videoId = "";
    let playlistEndpoint = false;
    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] || "";
    } else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] === "watch") videoId = url.searchParams.get("v") || "";
      else if (parts[0] === "live" || parts[0] === "shorts") videoId = parts[1] || "";
      else if (parts[0] === "embed") {
        if (parts[1] === "videoseries") playlistEndpoint = true;
        else videoId = parts[1] || "";
      } else if (parts[0] === "playlist") playlistEndpoint = true;
    }
    if (videoId && !videoPattern.test(videoId)) return null;
    if (playlistEndpoint && !listId) return null;
    if (playlistEndpoint && !listPattern.test(listId)) return null;
    if (!videoId && !playlistEndpoint) return null;
    // A watch/shorts/short URL is always a single video, even if YouTube appends
    // a list parameter for recommendations or playback context.
    const isPlaylist = playlistEndpoint;
    const embedUrl = isPlaylist
      ? "https://www.youtube.com/embed/videoseries?list=" + encodeURIComponent(listId) + "&index=0&rel=0"
      : "https://www.youtube.com/embed/" + videoId + "?rel=0";
    return {
      type: isPlaylist ? "playlist" : "video",
      playlistId: isPlaylist ? listId : "",
      videoId: isPlaylist ? "" : videoId,
      embedUrl,
      openUrl: isPlaylist ? "https://www.youtube.com/playlist?list=" + encodeURIComponent(listId) : url.href,
      title: isPlaylist ? "YouTube playlist" : "YouTube video",
      height: 315
    };
  }

  async function getSpotifyMetadata(playlistUrl) {
    // Metadata is optional. The official Embed player loads and plays a public
    // playlist without this request, so an oEmbed outage must never block playback.
    try {
      const endpoint = "https://open.spotify.com/oembed?url=" + encodeURIComponent(playlistUrl);
      const response = await fetch(endpoint, { method: "GET", mode: "cors", credentials: "omit" });
      if (!response.ok) return null;
      const data = await response.json();
      const title = String(data?.title || "").trim().slice(0, 200);
      const thumbnail = String(data?.thumbnail_url || "");
      const safeThumbnail = /^https:\/\/i\.scdn\.co\//i.test(thumbnail) ? thumbnail : "";
      return title ? { title, thumbnail_url: safeThumbnail } : null;
    } catch (_) {
      return null;
    }
  }

  const spotifySection = addTab("spotify", "Spotify");
  spotifySection.append(make("p", "sl-room-music-description",
    "Save up to 10 public Spotify playlists to your StudyLab account and open any playlist in the official player."));

  const library = make("section", "sl-room-music-library");
  const libraryHead = make("div", "sl-room-music-library-head");
  const libraryTitle = make("strong", "", "My Playlists");
  const libraryCount = make("span", "sl-room-music-library-count", "0 / 10");
  libraryHead.append(libraryTitle, libraryCount);
  const libraryStatus = make("p", "sl-room-music-status", "Loading your playlists…");
  libraryStatus.setAttribute("role", "status");
  libraryStatus.setAttribute("aria-live", "polite");
  const libraryList = make("div", "sl-room-music-library-list");
  library.append(libraryHead, libraryStatus, libraryList);
  const spotifyLibraryToggle = button("Playlists · 0", "sl-room-music-playlists-toggle");
  spotifyLibraryToggle.setAttribute("aria-expanded", "false");
  spotifyLibraryToggle.setAttribute("aria-controls", "slRoomSpotifyPlaylistLibrary");
  library.id = "slRoomSpotifyPlaylistLibrary";
  library.hidden = true;
  spotifyLibraryToggle.addEventListener("click", () => {
    library.hidden = !library.hidden;
    spotifyLibraryToggle.setAttribute("aria-expanded", String(!library.hidden));
  });

  const form = make("form", "sl-room-music-browser");
  form.dataset.musicForm = "spotify";
  const addressLabel = make("label", "sl-room-music-address-label", "ADD A PUBLIC SPOTIFY PLAYLIST");
  const address = make("input", "sl-room-music-address");
  address.id = "slRoomMusicAddress-spotify";
  addressLabel.htmlFor = address.id;
  address.type = "url";
  address.name = "musicUrl";
  address.required = true;
  address.autocomplete = "url";
  address.spellcheck = false;
  address.placeholder = "https://open.spotify.com/playlist/...";
  address.setAttribute("aria-label", "Paste a public Spotify playlist link");
  const addControls = make("div", "sl-room-music-browser-controls");
  const addButton = button("Load playlist", "sl-room-music-load");
  addButton.type = "submit";
  addControls.append(addButton);
  form.append(addressLabel, address, addControls);
  const spotifyStatus = make("p", "sl-room-music-status", "Paste a public playlist link to add it to your library.");
  spotifyStatus.setAttribute("role", "status");
  spotifyStatus.setAttribute("aria-live", "polite");

  const spotifyPlayer = make("div", "sl-room-music-player");
  spotifyPlayer.hidden = true;
  const spotifyPlayerHead = make("div", "sl-room-music-player-head");
  const spotifyPlayerTitle = make("strong", "", "Spotify playlist");
  const spotifyExternal = make("a", "sl-room-music-external", "Open on Spotify");
  spotifyExternal.target = "_blank";
  spotifyExternal.rel = "noopener noreferrer";
  spotifyExternal.hidden = true;
  spotifyPlayerHead.append(spotifyPlayerTitle, spotifyExternal);
  const spotifyPlayerStatus = make("p", "sl-room-music-player-status", "Paste a public playlist link to load its tracks.");
  spotifyPlayerStatus.setAttribute("role", "status");
  spotifyPlayerStatus.setAttribute("aria-live", "polite");
  const spotifyPlayerControls = make("div", "sl-room-music-spotify-controls");
  const spotifyPlayerPlay = button("Play playlist", "sl-room-music-spotify-play");
  const spotifyPlayerPause = button("Pause", "sl-room-music-spotify-pause");
  spotifyPlayerPlay.disabled = true;
  spotifyPlayerPause.disabled = true;
  spotifyPlayerControls.append(spotifyPlayerPlay, spotifyPlayerPause);
  let spotifyEmbedMount = make("div", "sl-room-music-spotify-mount");
  spotifyEmbedMount.setAttribute("aria-label", "Spotify playlist and track player");
  spotifyPlayer.append(spotifyPlayerHead, spotifyPlayerStatus, spotifyPlayerControls, spotifyEmbedMount);

  function setStatus(node, message, state) {
    node.textContent = message;
    if (state) node.dataset.state = state;
    else delete node.dataset.state;
  }

  function revealEmbeddedPlayer(player) {
    const scrollToPlayer = () => {
      if (panel.hidden || !player.isConnected) return;
      const panelRect = panel.getBoundingClientRect();
      const playerRect = player.getBoundingClientRect();
      const outsideTop = playerRect.top < panelRect.top + 8;
      const outsideBottom = playerRect.bottom > panelRect.bottom - 8;
      if (!outsideTop && !outsideBottom) return;
      const targetTop = Math.max(0, panel.scrollTop + playerRect.top - panelRect.top - 8);
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      panel.scrollTo({ top: targetTop, behavior: reduceMotion ? "auto" : "smooth" });
    };
    window.requestAnimationFrame(() => window.requestAnimationFrame(scrollToPlayer));
  }

  let spotifyIframeAPI = null;
  let spotifyIframeAPIPromise = null;
  let spotifyController = null;
  let spotifyControllerReady = false;
  let spotifyLoadSequence = 0;

  function loadSpotifyIframeAPI() {
    if (spotifyIframeAPI) return Promise.resolve(spotifyIframeAPI);
    if (window.__studyLabSpotifyIframeAPI) {
      spotifyIframeAPI = window.__studyLabSpotifyIframeAPI;
      return Promise.resolve(spotifyIframeAPI);
    }
    if (spotifyIframeAPIPromise) return spotifyIframeAPIPromise;

    spotifyIframeAPIPromise = new Promise((resolve, reject) => {
      let settled = false;
      const timeout = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        spotifyIframeAPIPromise = null;
        reject(new Error("Spotify's player API did not respond. Try again or open the playlist on Spotify."));
      }, 20000);
      const previousReadyHandler = window.onSpotifyIframeApiReady;

      window.onSpotifyIframeApiReady = api => {
        if (typeof previousReadyHandler === "function") {
          try { previousReadyHandler(api); } catch (_) {}
        }
        if (!api || typeof api.createController !== "function") {
          if (!settled) {
            settled = true;
            window.clearTimeout(timeout);
            spotifyIframeAPIPromise = null;
            reject(new Error("Spotify's player API returned an invalid response."));
          }
          return;
        }
        spotifyIframeAPI = api;
        window.__studyLabSpotifyIframeAPI = api;
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(api);
        }
      };

      let script = document.querySelector('script[data-study-lab-spotify-iframe-api]');
      if (!script) {
        script = document.createElement("script");
        script.src = "https://open.spotify.com/embed/iframe-api/v1";
        script.async = true;
        script.dataset.studyLabSpotifyIframeApi = "true";
        script.addEventListener("error", () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeout);
          spotifyIframeAPIPromise = null;
          reject(new Error("Spotify's player script could not load. Check whether Spotify embeds are allowed on this network."));
        }, { once: true });
        document.head.append(script);
      }
    });
    return spotifyIframeAPIPromise;
  }

  function applySpotifyIframePermissions() {
    const frame = spotifyPlayer.querySelector("iframe");
    if (!frame) return false;
    frame.classList.add("sl-room-music-embed-frame");
    frame.title = "Spotify playlist and track player";
    frame.setAttribute("allow", "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share");
    frame.setAttribute("allowfullscreen", "");
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.width = "100%";
    frame.height = "352";
    frame.style.width = "100%";
    frame.style.maxWidth = "100%";
    frame.style.height = "352px";
    frame.style.minHeight = "352px";
    frame.style.display = "block";
    frame.style.border = "0";
    return true;
  }

  function showSpotifyFallbackFrame(parsed) {
    const frame = document.createElement("iframe");
    frame.className = "sl-room-music-embed-frame";
    frame.title = "Spotify playlist and track player";
    frame.width = "100%";
    frame.height = "352";
    frame.loading = "eager";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.setAttribute("allow", "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share");
    frame.setAttribute("allowfullscreen", "");
    frame.src = parsed.embedUrl;
    if (!spotifyEmbedMount.isConnected) {
      spotifyEmbedMount = make("div", "sl-room-music-spotify-mount");
      spotifyPlayer.append(spotifyEmbedMount);
    }
    spotifyEmbedMount.replaceChildren(frame);
    spotifyPlayerPlay.disabled = true;
    spotifyPlayerPause.disabled = true;
    frame.addEventListener("load", () => {
      if (frame.isConnected) {
        setStatus(spotifyPlayerStatus,
          "Spotify's playlist is loaded. Select any track in the player and press Play.",
          "success");
        revealEmbeddedPlayer(spotifyPlayer);
      }
    }, { once: true });
  }

  function attachSpotifyController(controller) {
    spotifyController = controller;
    spotifyControllerReady = false;
    spotifyPlayerPlay.disabled = true;
    spotifyPlayerPause.disabled = true;

    controller.addListener("ready", () => {
      if (controller !== spotifyController) return;
      spotifyControllerReady = true;
      spotifyPlayerPlay.disabled = false;
      spotifyPlayerPause.disabled = false;
      applySpotifyIframePermissions();
      setStatus(spotifyPlayerStatus,
        "Playlist loaded. Choose any song in the Spotify track list, or press Play playlist.",
        "success");
      revealEmbeddedPlayer(spotifyPlayer);
    });

    controller.addListener("playback_started", () => {
      if (controller !== spotifyController) return;
      setStatus(spotifyPlayerStatus, "Now playing a track from this playlist.", "success");
    });

    controller.addListener("playback_update", event => {
      if (controller !== spotifyController) return;
      const state = event && event.data ? event.data : {};
      applySpotifyIframePermissions();
      if (state.isBuffering) {
        setStatus(spotifyPlayerStatus, "Loading the selected track…", "loading");
      } else if (state.isPaused) {
        setStatus(spotifyPlayerStatus, "Playback paused.", "info");
      } else if (state.playingURI) {
        setStatus(spotifyPlayerStatus, "Now playing a track from this playlist.", "success");
      }
    });

    window.setTimeout(applySpotifyIframePermissions, 0);
    window.setTimeout(applySpotifyIframePermissions, 250);
  }

  async function loadSpotifyPlaylist(parsed, title) {
    if (!parsed || parsed.type !== "playlist") {
      setStatus(spotifyPlayerStatus, "Paste a valid public Spotify playlist link.", "error");
      return;
    }
    const sequence = ++spotifyLoadSequence;
    const playlistTitle = String(title || "Spotify playlist").trim().slice(0, 200) || "Spotify playlist";
    spotifyPlayer.hidden = false;
    spotifyPlayerTitle.textContent = playlistTitle;
    spotifyExternal.href = parsed.url;
    spotifyExternal.hidden = false;
    currentPlaylist = { id: parsed.id, url: parsed.url, title: playlistTitle };
    writeJson(LAST_PLAYED_KEY, currentPlaylist);
    setStatus(spotifyPlayerStatus, "Loading the playlist and its tracks from Spotify…", "loading");
    revealEmbeddedPlayer(spotifyPlayer);

    if (spotifyController) {
      try {
        spotifyController.loadEntity(parsed.url);
        setStatus(spotifyPlayerStatus, spotifyControllerReady
          ? "Playlist loaded. Choose any song in the Spotify track list, or press Play playlist."
          : "Switching to the selected playlist…", spotifyControllerReady ? "success" : "loading");
        applySpotifyIframePermissions();
        return;
      } catch (_) {
        try { spotifyController.destroy(); } catch (_) {}
        spotifyController = null;
        spotifyControllerReady = false;
      }
    }

    try {
      const api = await loadSpotifyIframeAPI();
      if (sequence !== spotifyLoadSequence) return;
      if (!spotifyEmbedMount.isConnected) {
        spotifyEmbedMount = make("div", "sl-room-music-spotify-mount");
        spotifyPlayer.append(spotifyEmbedMount);
      }
      const width = Math.max(280, Math.floor(
        spotifyEmbedMount.getBoundingClientRect().width || spotifyPlayer.getBoundingClientRect().width || 360
      ));
      api.createController(spotifyEmbedMount, {
        url: parsed.url,
        width,
        height: 352
      }, controller => {
        if (sequence !== spotifyLoadSequence) {
          try { controller.destroy(); } catch (_) {}
          return;
        }
        try {
          attachSpotifyController(controller);
        } catch (_) {
          try { controller.destroy(); } catch (_) {}
          spotifyController = null;
          spotifyControllerReady = false;
          showSpotifyFallbackFrame(parsed);
          setStatus(spotifyPlayerStatus,
            "The enhanced player could not start. The standard Spotify playlist player has been loaded instead.",
            "info");
        }
      });
    } catch (_) {
      if (sequence !== spotifyLoadSequence) return;
      showSpotifyFallbackFrame(parsed);
      setStatus(spotifyPlayerStatus,
        "The enhanced player could not connect. The standard Spotify playlist player has been loaded instead.",
        "info");
    }
  }

  spotifyPlayerPlay.addEventListener("click", () => {
    if (!spotifyController || !spotifyControllerReady) return;
    try {
      spotifyController.play();
      setStatus(spotifyPlayerStatus, "Starting playlist playback…", "loading");
    } catch (_) {
      setStatus(spotifyPlayerStatus, "Use the Play button inside Spotify's player to begin playback.", "info");
    }
  });

  spotifyPlayerPause.addEventListener("click", () => {
    if (!spotifyController || !spotifyControllerReady) return;
    try {
      spotifyController.pause();
      setStatus(spotifyPlayerStatus, "Playback paused.", "info");
    } catch (_) {
      setStatus(spotifyPlayerStatus, "Pause playback using Spotify's player controls.", "info");
    }
  });

  function createPlayer(provider, parsed, title, openUrl) {
    const player = provider === "spotify" ? spotifyPlayer : providerPlayers.youtube;
    const providerName = provider === "spotify" ? "Spotify" : "YouTube";
    const frame = document.createElement("iframe");
    frame.className = "sl-room-music-embed-frame";
    frame.title = title;
    frame.width = "100%";
    frame.height = String(parsed.height);
    frame.style.width = "100%";
    frame.style.height = parsed.height + "px";
    frame.style.minHeight = parsed.height + "px";
    frame.style.display = "block";
    frame.loading = "eager";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    frame.setAttribute("allowfullscreen", "");

    const playerHead = make("div", "sl-room-music-player-head");
    playerHead.append(make("strong", "", title));
    const external = make("a", "sl-room-music-external", "Open on " + providerName);
    external.href = openUrl;
    external.target = "_blank";
    external.rel = "noopener noreferrer";
    playerHead.append(external);

    const playerStatus = make("p", "sl-room-music-player-status",
      "Connecting to " + providerName + "…");
    playerStatus.setAttribute("role", "status");
    playerStatus.setAttribute("aria-live", "polite");
    playerStatus.dataset.state = "loading";

    let frameSettled = false;
    let loadTimeout = 0;
    const reportFrameLoad = () => {
      if (frameSettled || !player.contains(frame)) return;
      frameSettled = true;
      window.clearTimeout(loadTimeout);
      setStatus(playerStatus,
        providerName + " returned an embedded page. Press Play in the player. If the player area is blank, use Open on " + providerName + ".",
        "success");
      revealEmbeddedPlayer(player);
    };
    const reportFrameFailure = () => {
      if (frameSettled || !player.contains(frame)) return;
      frameSettled = true;
      window.clearTimeout(loadTimeout);
      setStatus(playerStatus,
        providerName + " could not load the embedded player. Use Open on " + providerName + " instead.",
        "error");
    };
    frame.addEventListener("load", reportFrameLoad, { once: true });
    frame.addEventListener("error", reportFrameFailure, { once: true });

    player.replaceChildren(playerHead, playerStatus, frame);
    player.hidden = false;
    frame.src = parsed.embedUrl;
    loadTimeout = window.setTimeout(() => {
      if (!frameSettled && player.contains(frame)) {
        setStatus(playerStatus,
          providerName + " has not responded yet. Check the embedded area or use Open on " + providerName + ".",
          "error");
      }
    }, 15000);
    revealEmbeddedPlayer(player);

    if (provider === "spotify") {
      currentPlaylist = parsed.type === "playlist" ? { id: parsed.id, url: parsed.url, title } : null;
      if (currentPlaylist) writeJson(LAST_PLAYED_KEY, { id: parsed.id, url: parsed.url, title });
    }
  }

  async function determineLibraryMode() {
    if (!account?.client || !account?.getUser) return "guest";
    try {
      if (account.startup && typeof account.startup.then === "function") await account.startup;
      activeUser = account.getUser();
      if (activeUser?.id && !activeUser.is_anonymous) return "cloud";
    } catch (_) {}
    activeUser = account.getUser?.() || null;
    return "guest";
  }

  function renderLibrary() {
    libraryList.replaceChildren();
    libraryCount.textContent = savedPlaylists.length + " / " + MAX_PLAYLISTS;
    spotifyLibraryToggle.textContent = "Playlists · " + savedPlaylists.length;
    if (!savedPlaylists.length) {
      libraryList.append(make("p", "sl-room-music-empty", "Your saved playlists will appear here."));
      return;
    }
    const last = readJson(LAST_PLAYED_KEY, null);
    savedPlaylists.forEach(item => {
      const row = make("div", "sl-room-music-saved-row");
      const play = button("", "sl-room-music-saved-play");
      play.setAttribute("aria-label", "Play " + item.playlist_name);
      if (item.thumbnail_url) {
        const image = document.createElement("img");
        image.src = item.thumbnail_url;
        image.alt = "";
        image.loading = "lazy";
        image.referrerPolicy = "no-referrer";
        play.append(image);
      } else play.append(make("span", "sl-room-music-saved-art", "♫"));
      const copy = make("span", "sl-room-music-saved-copy");
      copy.append(make("strong", "", item.playlist_name));
      const meta = make("small", last?.id === item.spotify_playlist_id ? "sl-room-music-last-listened" : "sl-room-music-card-subtitle", last?.id === item.spotify_playlist_id ? "Last listened" : "Public Spotify playlist");
      copy.append(meta);
      play.append(copy);
      play.addEventListener("click", () => {
        const parsed = parseSpotifyUrl(item.spotify_url, true);
        if (!parsed) {
          setStatus(libraryStatus, "This saved Spotify link is no longer valid.", "error");
          return;
        }
        writeJson(LAST_PLAYED_KEY, { id: item.spotify_playlist_id, url: item.spotify_url, title: item.playlist_name });
        library.hidden = true;
        spotifyLibraryToggle.setAttribute("aria-expanded", "false");
        void loadSpotifyPlaylist(parsed, item.playlist_name);
        setStatus(spotifyStatus, "Selected from My Playlists.", "info");
        renderLibrary();
      });
      const actions = make("div", "sl-room-music-card-actions");
      const spotifyLink = make("a", "sl-room-music-open-spotify", "Open Spotify");
      spotifyLink.href = item.spotify_url;
      spotifyLink.target = "_blank";
      spotifyLink.rel = "noopener noreferrer";
      const remove = iconButton("remove", "Remove " + item.playlist_name, "sl-room-music-icon-button sl-room-music-remove");
      remove.addEventListener("click", () => void removePlaylist(item));
      actions.append(spotifyLink, remove);
      row.append(play, actions);
      libraryList.append(row);
    });
  }

  async function loadLibrary() {
    libraryMode = await determineLibraryMode();
    if (libraryMode === "cloud") {
      const result = await account.client.from(LIBRARY_TABLE)
        .select("id,spotify_playlist_id,spotify_url,playlist_name,thumbnail_url,created_at")
        .order("created_at", { ascending: true });
      if (result.error) throw result.error;
      savedPlaylists = Array.isArray(result.data) ? result.data : [];
      setStatus(libraryStatus, "Synced to your StudyLab account.", "success");
    } else {
      savedPlaylists = readJson(GUEST_LIBRARY_KEY, []);
      if (!Array.isArray(savedPlaylists)) savedPlaylists = [];
      setStatus(libraryStatus, "Guest library is saved only on this device. Sign in to sync across devices.", "info");
    }
    renderLibrary();
  }

  async function addPlaylist(rawUrl) {
    const parsed = parseSpotifyUrl(rawUrl, true);
    if (!parsed) throw new Error("Enter a valid public Spotify playlist link.");
    if (savedPlaylists.some(item => item.spotify_playlist_id === parsed.id)) {
      setStatus(spotifyStatus, "That playlist is already in your library.", "success");
      return;
    }
    if (savedPlaylists.length >= MAX_PLAYLISTS) throw new Error("Your library is full. Remove a playlist before adding another.");
    const metadata = await getSpotifyMetadata(parsed.url) || {
      title: "Spotify playlist " + parsed.id.slice(0, 6),
      thumbnail_url: ""
    };
    const record = {
      spotify_playlist_id: parsed.id,
      spotify_url: parsed.url,
      playlist_name: metadata.title,
      thumbnail_url: metadata.thumbnail_url
    };
    if (libraryMode === "cloud") {
      const result = await account.client.from(LIBRARY_TABLE)
        .insert({ ...record, user_id: activeUser.id })
        .select("id,spotify_playlist_id,spotify_url,playlist_name,thumbnail_url,created_at")
        .single();
      if (result.error) {
        if (result.error.code === "23505") {
          await loadLibrary();
          setStatus(spotifyStatus, "That playlist is already in your library.", "success");
          return;
        }
        if (result.error.code === "23514" || /maximum|10 playlists/i.test(result.error.message || "")) {
          await loadLibrary();
          throw new Error("Your library is full. Remove a playlist before adding another.");
        }
        throw result.error;
      }
      savedPlaylists.push(result.data);
    } else {
      const localRecord = { ...record, id: parsed.id, created_at: new Date().toISOString() };
      savedPlaylists.push(localRecord);
      if (!writeJson(GUEST_LIBRARY_KEY, savedPlaylists)) throw new Error("This browser could not save your playlist list.");
    }
    renderLibrary();
    setStatus(spotifyStatus, "Saved “" + metadata.title + "” to My Playlists. The player is shown above.", "success");
    address.value = "";
  }

  async function removePlaylist(item) {
    try {
      if (libraryMode === "cloud") {
        const result = await account.client.from(LIBRARY_TABLE).delete().eq("id", item.id);
        if (result.error) throw result.error;
      } else {
        savedPlaylists = savedPlaylists.filter(entry => entry.spotify_playlist_id !== item.spotify_playlist_id);
        if (!writeJson(GUEST_LIBRARY_KEY, savedPlaylists)) throw new Error("Could not update this device's playlist list.");
      }
      savedPlaylists = savedPlaylists.filter(entry => entry.spotify_playlist_id !== item.spotify_playlist_id);
      renderLibrary();
      setStatus(libraryStatus, "Playlist removed.", "success");
    } catch (error) {
      setStatus(libraryStatus, error.message || "Could not remove this playlist.", "error");
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    addButton.disabled = true;
    const parsed = parseSpotifyUrl(address.value, true);
    if (!parsed) {
      setStatus(spotifyStatus, "Enter a valid public Spotify playlist link.", "error");
      addButton.disabled = false;
      return;
    }
    void loadSpotifyPlaylist(parsed, "Spotify playlist");
    setStatus(spotifyStatus, "Loading the playlist. Saving it to My Playlists when possible…", "loading");
    try {
      await addPlaylist(parsed.url);
    } catch (error) {
      setStatus(spotifyStatus,
        "The playlist is loaded in the player, but it could not be saved: " + (error.message || "Unknown error."),
        "error");
    } finally { addButton.disabled = false; }
  });

  spotifySection.append(make("p", "sl-room-music-description",
    "Paste a public playlist link to load its full track list. Choose a song in Spotify's player and press Play."),
    spotifyPlayer, spotifyLibraryToggle, library, form, spotifyStatus,
    make("p", "sl-room-music-provider-note",
      "Playlist names and artwork come from Spotify's public embed metadata. StudyLab stores only playlist links and display metadata, never audio."));

  const youtubeSection = addTab("youtube", "YouTube");
  youtubeSection.append(make("p", "sl-room-music-description",
    "Save up to 5 YouTube playlists to your StudyLab account. Individual video links play directly and are never saved."));
  const youtubeLibrary = make("section", "sl-room-music-library");
  const youtubeLibraryHead = make("div", "sl-room-music-library-head");
  youtubeLibraryHead.append(
    make("strong", "", "My YouTube Playlists"),
    make("span", "sl-room-music-library-count", "0 / " + MAX_YOUTUBE_PLAYLISTS)
  );
  const youtubeLibraryCount = youtubeLibraryHead.querySelector(".sl-room-music-library-count");
  const youtubeLibraryStatus = make("p", "sl-room-music-status", "Loading your YouTube playlists…");
  youtubeLibraryStatus.setAttribute("role", "status");
  youtubeLibraryStatus.setAttribute("aria-live", "polite");
  const youtubeLibraryList = make("div", "sl-room-music-library-list");
  youtubeLibrary.append(youtubeLibraryHead, youtubeLibraryStatus, youtubeLibraryList);
  const youtubeLibraryToggle = button("Playlists · 0", "sl-room-music-playlists-toggle");
  youtubeLibraryToggle.setAttribute("aria-expanded", "false");
  youtubeLibraryToggle.setAttribute("aria-controls", "slRoomYouTubePlaylistLibrary");
  youtubeLibrary.id = "slRoomYouTubePlaylistLibrary";
  youtubeLibrary.hidden = true;
  youtubeLibraryToggle.addEventListener("click", () => {
    youtubeLibrary.hidden = !youtubeLibrary.hidden;
    youtubeLibraryToggle.setAttribute("aria-expanded", String(!youtubeLibrary.hidden));
  });

  const youtubeForm = make("form", "sl-room-music-browser");
  youtubeForm.dataset.musicForm = "youtube";
  const youtubeLabel = make("label", "sl-room-music-address-label", "PASTE A VIDEO OR PLAYLIST LINK");
  const youtubeAddress = make("input", "sl-room-music-address");
  youtubeAddress.id = "slRoomMusicAddress-youtube";
  youtubeLabel.htmlFor = youtubeAddress.id;
  youtubeAddress.type = "url";
  youtubeAddress.name = "musicUrl";
  youtubeAddress.required = true;
  youtubeAddress.placeholder = "https://www.youtube.com/playlist?list=...";
  const youtubeControls = make("div", "sl-room-music-browser-controls");
  const youtubeLoad = button("Load player", "sl-room-music-load");
  youtubeLoad.type = "submit";
  const youtubeSave = button("Save playlist", "sl-room-music-load sl-room-music-save-youtube");
  youtubeSave.type = "button";
  youtubeSave.disabled = true;
  youtubeControls.append(youtubeLoad, youtubeSave);
  youtubeForm.append(youtubeLabel, youtubeAddress, youtubeControls);
  const youtubeStatus = make("p", "sl-room-music-status", "Paste a video or playlist link. Only playlist links can be saved.");
  youtubeStatus.setAttribute("role", "status");
  youtubeStatus.setAttribute("aria-live", "polite");
  const youtubePlayer = make("div", "sl-room-music-player");
  youtubePlayer.hidden = true;
  const providerPlayers = { youtube: youtubePlayer };

  function renderYouTubeLibrary() {
    youtubeLibraryList.replaceChildren();
    youtubeLibraryCount.textContent = savedYouTubePlaylists.length + " / " + MAX_YOUTUBE_PLAYLISTS;
    youtubeLibraryToggle.textContent = "Playlists · " + savedYouTubePlaylists.length;
    if (!savedYouTubePlaylists.length) {
      youtubeLibraryList.append(make("p", "sl-room-music-empty", "Your saved YouTube playlists will appear here."));
      return;
    }
    savedYouTubePlaylists.forEach(item => {
      const row = make("div", "sl-room-music-saved-row");
      const play = button("", "sl-room-music-saved-play");
      play.setAttribute("aria-label", "Play " + item.playlist_name);
      play.append(make("span", "sl-room-music-saved-art sl-room-music-youtube-art", "▶"));
      const copy = make("span", "sl-room-music-saved-copy");
      copy.append(make("strong", "", item.playlist_name));
      copy.append(make("small", "", "Saved playlist · plays from the first item"));
      play.append(copy);
      play.addEventListener("click", () => {
        const parsed = parseYouTubeUrl(item.youtube_url);
        if (!parsed || parsed.type !== "playlist") {
          setStatus(youtubeLibraryStatus, "This saved YouTube playlist link is no longer valid.", "error");
          return;
        }
        youtubeLibrary.hidden = true;
        youtubeLibraryToggle.setAttribute("aria-expanded", "false");
        createPlayer("youtube", parsed, item.playlist_name, item.youtube_url);
        setStatus(youtubeStatus, "Selected from My YouTube Playlists.", "info");
      });
      const actions = make("div", "sl-room-music-card-actions");
      const external = make("a", "sl-room-music-open-spotify", "Open YouTube");
      external.href = item.youtube_url;
      external.target = "_blank";
      external.rel = "noopener noreferrer";
      const remove = iconButton("remove", "Remove " + item.playlist_name, "sl-room-music-icon-button sl-room-music-remove");
      remove.addEventListener("click", () => void removeYouTubePlaylist(item));
      actions.append(external, remove);
      row.append(play, actions);
      youtubeLibraryList.append(row);
    });
  }

  async function loadYouTubeLibrary() {
    const mode = await determineLibraryMode();
    libraryMode = mode;
    if (mode === "cloud") {
      const result = await account.client.from(YOUTUBE_LIBRARY_TABLE)
        .select("id,youtube_playlist_id,youtube_url,playlist_name,created_at")
        .order("created_at", { ascending: true });
      if (result.error) throw result.error;
      savedYouTubePlaylists = Array.isArray(result.data) ? result.data : [];
      setStatus(youtubeLibraryStatus, "Synced to your StudyLab account.", "success");
    } else {
      savedYouTubePlaylists = readJson(YOUTUBE_GUEST_LIBRARY_KEY, []);
      if (!Array.isArray(savedYouTubePlaylists)) savedYouTubePlaylists = [];
      setStatus(youtubeLibraryStatus, "Guest library is saved only on this device. Sign in to sync across devices.", "info");
    }
    renderYouTubeLibrary();
  }

  async function saveYouTubePlaylist(parsed) {
    if (!parsed || parsed.type !== "playlist" || !parsed.playlistId) {
      throw new Error("Only YouTube playlist links can be saved. Individual videos are not stored.");
    }
    if (savedYouTubePlaylists.some(item => item.youtube_playlist_id === parsed.playlistId)) {
      setStatus(youtubeStatus, "That YouTube playlist is already in your library.", "success");
      return;
    }
    if (savedYouTubePlaylists.length >= MAX_YOUTUBE_PLAYLISTS) {
      throw new Error("Your YouTube playlist library is full. Remove a playlist before adding another.");
    }
    const record = {
      youtube_playlist_id: parsed.playlistId,
      youtube_url: parsed.openUrl,
      playlist_name: "YouTube playlist · " + parsed.playlistId.slice(-7)
    };
    if (libraryMode === "cloud") {
      const result = await account.client.from(YOUTUBE_LIBRARY_TABLE)
        .insert({ ...record, user_id: activeUser.id })
        .select("id,youtube_playlist_id,youtube_url,playlist_name,created_at")
        .single();
      if (result.error) {
        if (result.error.code === "23505") {
          await loadYouTubeLibrary();
          setStatus(youtubeStatus, "That YouTube playlist is already in your library.", "success");
          return;
        }
        if (result.error.code === "23514" || /maximum|5 playlists/i.test(result.error.message || "")) {
          await loadYouTubeLibrary();
          throw new Error("Your YouTube playlist library is full. Remove a playlist before adding another.");
        }
        throw result.error;
      }
      savedYouTubePlaylists.push(result.data);
    } else {
      savedYouTubePlaylists.push({ ...record, id: parsed.playlistId, created_at: new Date().toISOString() });
      if (!writeJson(YOUTUBE_GUEST_LIBRARY_KEY, savedYouTubePlaylists)) {
        savedYouTubePlaylists.pop();
        throw new Error("This browser could not save your YouTube playlist list.");
      }
    }
    renderYouTubeLibrary();
    setStatus(youtubeStatus, "YouTube playlist saved to My YouTube Playlists.", "success");
  }

  async function removeYouTubePlaylist(item) {
    try {
      if (libraryMode === "cloud") {
        const result = await account.client.from(YOUTUBE_LIBRARY_TABLE).delete().eq("id", item.id);
        if (result.error) throw result.error;
      } else {
        savedYouTubePlaylists = savedYouTubePlaylists.filter(entry => entry.youtube_playlist_id !== item.youtube_playlist_id);
        if (!writeJson(YOUTUBE_GUEST_LIBRARY_KEY, savedYouTubePlaylists)) throw new Error("Could not update this device's YouTube playlist list.");
      }
      savedYouTubePlaylists = savedYouTubePlaylists.filter(entry => entry.youtube_playlist_id !== item.youtube_playlist_id);
      renderYouTubeLibrary();
      setStatus(youtubeLibraryStatus, "YouTube playlist removed.", "success");
    } catch (error) {
      setStatus(youtubeLibraryStatus, error.message || "Could not remove this YouTube playlist.", "error");
    }
  }

  function refreshYouTubeSaveButton() {
    const parsed = parseYouTubeUrl(youtubeAddress.value);
    youtubeSave.disabled = !parsed || parsed.type !== "playlist";
  }
  youtubeAddress.addEventListener("input", refreshYouTubeSaveButton);
  youtubeForm.addEventListener("submit", event => {
    event.preventDefault();
    const parsed = parseYouTubeUrl(youtubeAddress.value);
    if (!parsed) {
      setStatus(youtubeStatus, "Use a valid YouTube video or playlist link.", "error");
      youtubePlayer.replaceChildren();
      youtubePlayer.hidden = true;
      return;
    }
    createPlayer("youtube", parsed, parsed.title, parsed.openUrl);
    setStatus(youtubeStatus, parsed.type === "playlist"
      ? "Selected playlist. The player is shown above."
      : "Selected video. This link is not saved to your playlist library.", "info");
  });
  youtubeSave.addEventListener("click", async () => {
    const parsed = parseYouTubeUrl(youtubeAddress.value);
    youtubeSave.disabled = true;
    try { await saveYouTubePlaylist(parsed); }
    catch (error) { setStatus(youtubeStatus, error.message || "Could not save this YouTube playlist.", "error"); }
    finally { refreshYouTubeSaveButton(); }
  });
  youtubeSection.append(make("p", "sl-room-music-description",
    "Your selected playlist opens here. Use Playlists to switch between saved playlists."),
    youtubePlayer, youtubeLibraryToggle, youtubeLibrary, youtubeForm, youtubeStatus,
    make("p", "sl-room-music-provider-note", "Individual video links are temporary and are never saved. Playlist links can be saved separately. Some private, age-restricted or unavailable content may not play."));

  const localSection = addTab("local", "Local Audio");
  localSection.append(make("p", "sl-room-music-description",
    "Build your own music library. Audio files stay in this browser on this device and are never uploaded."));
  const LOCAL_DB_NAME = "studylab-local-music";
  const LOCAL_DB_VERSION = 1;
  const LOCAL_STORE = "tracks";
  const MAX_LOCAL_TRACK_BYTES = 100 * 1024 * 1024;
  let localDbPromise = null;
  let localTracks = [];
  let localObjectUrl = "";
  let activeLocalTrackId = "";
  let shuffleEnabled = false;
  let repeatMode = 0; // 0 = off, 1 = all, 2 = one
  let shuffleBag = [];
  let playbackHistory = [];

  function openLocalMusicDb() {
    if (localDbPromise) return localDbPromise;
    localDbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("This browser does not support IndexedDB. Try a current version of Chrome, Edge or Firefox."));
        return;
      }
      const request = window.indexedDB.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(LOCAL_STORE)) db.createObjectStore(LOCAL_STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open local music storage."));
      request.onblocked = () => reject(new Error("Local music storage is busy in another StudyLab tab. Close the other tab and retry."));
    });
    return localDbPromise;
  }

  async function localStoreRequest(method, value) {
    const db = await openLocalMusicDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(LOCAL_STORE, method === "getAll" ? "readonly" : "readwrite");
      const store = transaction.objectStore(LOCAL_STORE);
      const request = method === "getAll" ? store.getAll() : store[method](value);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Local music storage request failed."));
      transaction.onabort = () => reject(transaction.error || new Error("The browser could not save this audio file."));
      transaction.onerror = () => reject(transaction.error || new Error("The browser could not save this audio file."));
    });
  }

  const formatBytes = bytes => {
    if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return (bytes / Math.pow(1024, index)).toFixed(index ? 1 : 0) + " " + units[index];
  };
  const formatTime = seconds => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const value = Math.floor(seconds);
    return Math.floor(value / 60) + ":" + String(value % 60).padStart(2, "0");
  };

  const localCard = make("div", "sl-room-music-local");
  const localToolbar = make("div", "sl-room-music-local-toolbar");
  const fileInput = make("input", "sl-room-music-file");
  fileInput.id = "slRoomMusicFile";
  fileInput.type = "file";
  fileInput.multiple = true;
  fileInput.accept = "audio/*";
  fileInput.setAttribute("aria-label", "Choose one or more audio files from this device");
  fileInput.tabIndex = -1;
  fileInput.setAttribute("aria-hidden", "true");
  fileInput.style.display = "none";
  const addMusic = button("", "sl-room-music-add");
  addMusic.setAttribute("aria-label", "Add music files");
  addMusic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add music files</span>';
  addMusic.addEventListener("click", () => fileInput.click());
  const libraryToggle = button("Library (0)", "sl-room-music-library-toggle");
  libraryToggle.setAttribute("aria-expanded", "false");
  const localStorageInfo = make("p", "sl-room-music-storage-info", "Checking browser storage…");
  const localClear = button("Clear whole list", "sl-room-music-clear-local");
  localClear.disabled = true;
  localToolbar.append(addMusic, libraryToggle, localClear);
  const localDrawer = make("section", "sl-room-music-local-drawer");
  localDrawer.hidden = true;
  const localDrawerHead = make("div", "sl-room-music-local-drawer-head");
  localDrawerHead.append(make("strong", "", "Your music"));
  const localTrackList = make("div", "sl-room-music-local-list");
  localTrackList.setAttribute("role", "list");
  localTrackList.setAttribute("aria-label", "Your local music library");
  const localFooter = make("div", "sl-room-music-local-footer");
  localFooter.append(localStorageInfo);
  localDrawer.append(localDrawerHead, localTrackList, localFooter);
  libraryToggle.addEventListener("click", () => {
    localDrawer.hidden = !localDrawer.hidden;
    libraryToggle.setAttribute("aria-expanded", String(!localDrawer.hidden));
    localDrawer.classList.toggle("is-open", !localDrawer.hidden);
  });
  localCard.append(fileInput, localToolbar, localDrawer);

  const player = make("div", "sl-room-music-custom-player");
  player.setAttribute("aria-label", "Local music player");
  const nowPlaying = make("div", "sl-room-music-now-playing");
  const nowArt = make("div", "sl-room-music-now-art", "♫");
  nowArt.setAttribute("aria-hidden", "true");
  const nowCopy = make("div", "sl-room-music-now-copy");
  const nowEyebrow = make("span", "sl-room-music-now-eyebrow", "NOW PLAYING");
  const nowTitle = make("strong", "sl-room-music-now-title", "Choose a track");
  nowTitle.title = "No track selected";
  const nowSubtitle = make("small", "sl-room-music-now-subtitle", "Your personal library");
  nowCopy.append(nowEyebrow, nowTitle, nowSubtitle);
  nowPlaying.append(nowArt, nowCopy);

  const audio = make("audio", "sl-room-music-audio");
  audio.controls = false;
  audio.preload = "metadata";
  audio.setAttribute("aria-hidden", "true");
  audio.tabIndex = -1;

  const progressWrap = make("div", "sl-room-music-progress-wrap");
  const progress = make("input", "sl-room-music-progress");
  progress.type = "range";
  progress.min = "0";
  progress.max = "1000";
  progress.step = "1";
  progress.value = "0";
  progress.setAttribute("aria-label", "Seek through current track");
  const timeRow = make("div", "sl-room-music-time-row");
  const currentTime = make("span", "sl-room-music-current-time", "0:00");
  const totalTime = make("span", "sl-room-music-total-time", "0:00");
  timeRow.append(currentTime, totalTime);
  progressWrap.append(progress, timeRow);

  const controls = make("div", "sl-room-music-controls");
  const leftControl = make("div", "sl-room-music-control-side");
  const centerControl = make("div", "sl-room-music-control-center");
  const rightControl = make("div", "sl-room-music-control-side sl-room-music-volume");
  const iconPaths = {
    shuffle: "M16 3h5v5M4 20l5.5-5.5M20 4l-7.5 7.5M15 16l2 2 4-4M4 4l5 5",
    previous: "M19 20 9 12l10-8v16ZM5 19V5",
    play: "m7 4 13 8-13 8z",
    pause: "M8 5v14M16 5v14",
    next: "m5 4 10 8-10 8V4ZM19 5v14",
    repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
    volume: "M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
    muted: "M11 5 6 9H3v6h3l5 4V5ZM16 9l5 6M21 9l-5 6",
    remove: "M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"
  };
  function setIcon(node, name) {
    node.replaceChildren();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", iconPaths[name] || iconPaths.play);
    svg.append(path);
    node.append(svg);
  }
  function iconButton(name, label, className) {
    const node = button("", className || "sl-room-music-icon-button");
    node.setAttribute("aria-label", label);
    node.title = label;
    setIcon(node, name);
    return node;
  }

  const shuffleButton = iconButton("shuffle", "Shuffle off", "sl-room-music-icon-button sl-room-music-shuffle");
  const previousButton = iconButton("previous", "Previous track", "sl-room-music-icon-button");
  const playButton = iconButton("play", "Play", "sl-room-music-play-button");
  const nextButton = iconButton("next", "Next track", "sl-room-music-icon-button");
  const repeatButton = iconButton("repeat", "Repeat off", "sl-room-music-icon-button sl-room-music-repeat");
  const repeatBadge = make("span", "sl-room-music-repeat-badge", "1");
  repeatButton.append(repeatBadge);
  repeatBadge.hidden = true;
  leftControl.append(shuffleButton, repeatButton);
  centerControl.append(previousButton, playButton, nextButton);
  const volumeButton = iconButton("volume", "Mute", "sl-room-music-icon-button sl-room-music-volume-button");
  const volume = make("input", "sl-room-music-volume-range");
  volume.type = "range";
  volume.min = "0";
  volume.max = "1";
  volume.step = "0.01";
  volume.value = "0.8";
  volume.setAttribute("aria-label", "Volume");
  rightControl.append(volumeButton, volume);
  controls.append(leftControl, centerControl, rightControl);
  player.append(nowPlaying, progressWrap, controls, audio);

  const localStatus = make("p", "sl-room-music-status", "Your local music library is ready to set up.");
  localStatus.setAttribute("role", "status");
  localStatus.setAttribute("aria-live", "polite");
  const duplicateToast = make("div", "sl-room-music-duplicate-toast");
  duplicateToast.setAttribute("role", "status");
  duplicateToast.setAttribute("aria-live", "polite");
  duplicateToast.hidden = true;
  const duplicateToastText = make("span", "", "");
  const duplicateToastClose = button("×", "sl-room-music-toast-close");
  duplicateToastClose.setAttribute("aria-label", "Dismiss duplicate file message");
  duplicateToast.append(duplicateToastText, duplicateToastClose);
  let duplicateToastTimer = 0;
  function showDuplicateToast(filename) {
    duplicateToastText.textContent = "“" + filename + "” is already in your library.";
    duplicateToast.hidden = false;
    duplicateToast.classList.add("is-visible");
    clearTimeout(duplicateToastTimer);
    duplicateToastTimer = window.setTimeout(() => {
      duplicateToast.classList.remove("is-visible");
      duplicateToast.hidden = true;
    }, 3000);
  }
  duplicateToastClose.addEventListener("click", () => {
    clearTimeout(duplicateToastTimer);
    duplicateToast.classList.remove("is-visible");
    duplicateToast.hidden = true;
  });
  localCard.append(duplicateToast);

  async function refreshLocalStorageInfo() {
    try {
      const estimate = await navigator.storage?.estimate?.();
      const persisted = await navigator.storage?.persisted?.();
      if (estimate && Number.isFinite(estimate.usage) && Number.isFinite(estimate.quota)) {
        localStorageInfo.textContent = formatBytes(estimate.usage) + " used of " + formatBytes(estimate.quota) + " available" +
          (persisted ? " · protected" : "");
      } else {
        localStorageInfo.textContent = "Stored on this device · browser storage limits apply";
      }
    } catch (_) {
      localStorageInfo.textContent = "Stored on this device · browser storage limits apply";
    }
  }

  function activeTrack() {
    return localTracks.find(track => track.id === activeLocalTrackId) || null;
  }
  function updatePlayerState() {
    const track = activeTrack();
    nowTitle.textContent = track ? track.name : "Choose a track";
    nowTitle.title = track ? track.name : "No track selected";
    nowSubtitle.textContent = track ? formatBytes(track.size) : "Your personal library";
    const playing = !audio.paused && !audio.ended;
    setIcon(playButton, playing ? "pause" : "play");
    playButton.setAttribute("aria-label", playing ? "Pause" : "Play");
    playButton.title = playing ? "Pause" : "Play";
    shuffleButton.classList.toggle("is-active", shuffleEnabled);
    shuffleButton.setAttribute("aria-pressed", String(shuffleEnabled));
    shuffleButton.setAttribute("aria-label", shuffleEnabled ? "Shuffle on" : "Shuffle off");
    shuffleButton.title = shuffleEnabled ? "Shuffle on" : "Shuffle off";
    repeatButton.classList.toggle("is-active", repeatMode !== 0);
    repeatButton.classList.toggle("is-repeat-one", repeatMode === 2);
    repeatButton.setAttribute("aria-pressed", String(repeatMode !== 0));
    repeatBadge.hidden = repeatMode !== 2;
    repeatButton.setAttribute("aria-label", ["Repeat off", "Repeat all", "Repeat one"][repeatMode]);
    repeatButton.title = ["Repeat off", "Repeat all", "Repeat one"][repeatMode];
    localTrackList.querySelectorAll(".sl-room-music-local-row").forEach(row => {
      const active = row.dataset.trackId === activeLocalTrackId;
      row.classList.toggle("is-active", active);
      row.classList.toggle("is-playing", active && playing);
      const action = row.querySelector(".sl-room-music-local-play");
      if (action) action.setAttribute("aria-current", active ? "true" : "false");
    });
  }
  function updateProgress() {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const ratio = duration > 0 ? Math.min(1, current / duration) : 0;
    progress.value = String(Math.round(ratio * 1000));
    progress.style.setProperty("--range-fill", (ratio * 100) + "%");
    currentTime.textContent = formatTime(current);
    totalTime.textContent = formatTime(duration);
  }
  function renderLocalTracks() {
    localTrackList.replaceChildren();
    localClear.disabled = !localTracks.length;
    libraryToggle.textContent = "View list (" + localTracks.length + ")";
    libraryToggle.disabled = !localTracks.length;
    if (!localTracks.length) {
      localDrawer.hidden = true;
      libraryToggle.setAttribute("aria-expanded", "false");
      localDrawer.classList.remove("is-open");
    }
    if (!localTracks.length) {
      localTrackList.append(make("p", "sl-room-music-empty", "Your library is empty. Add audio files to get started."));
      updatePlayerState();
      return;
    }
    localTracks.forEach(track => {
      const row = make("div", "sl-room-music-local-row");
      row.dataset.trackId = track.id;
      row.setAttribute("role", "listitem");
      const play = button("", "sl-room-music-local-play");
      const art = make("span", "sl-room-music-local-note", "♫");
      art.setAttribute("aria-hidden", "true");
      const copy = make("span", "sl-room-music-local-copy");
      copy.append(make("strong", "", track.name), make("small", "", formatBytes(track.size)));
      const playingMark = make("span", "sl-room-music-row-state", "♫");
      playingMark.setAttribute("aria-hidden", "true");
      play.append(art, copy, playingMark);
      play.setAttribute("aria-label", "Play " + track.name);
      play.addEventListener("click", () => void playLocalTrack(track.id, true));
      const remove = iconButton("remove", "Remove " + track.name, "sl-room-music-icon-button sl-room-music-remove-track");
      remove.addEventListener("click", () => void removeLocalTrack(track.id));
      row.append(play, remove);
      localTrackList.append(row);
    });
    updatePlayerState();
  }

  async function loadLocalTracks() {
    try {
      localTracks = (await localStoreRequest("getAll") || []).sort((a, b) =>
        String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base" }));
      renderLocalTracks();
      setStatus(localStatus, localTracks.length
        ? localTracks.length + " track" + (localTracks.length === 1 ? "" : "s") + " in your library."
        : "Your local music library is empty. Add audio files to get started.", "success");
      await refreshLocalStorageInfo();
    } catch (error) {
      setStatus(localStatus, error.message || "Local music storage is unavailable.", "error");
      localStorageInfo.textContent = "IndexedDB is unavailable or blocked in this browser.";
    }
  }

  async function playLocalTrack(id, autoplay) {
    try {
      const track = localTracks.find(item => item.id === id);
      if (!track) throw new Error("This track is no longer in your local library.");
      shuffleBag = shuffleBag.filter(trackId => trackId !== id);
      if (activeLocalTrackId && activeLocalTrackId !== id && autoplay) {
        playbackHistory.push(activeLocalTrackId);
        if (playbackHistory.length > 100) playbackHistory.shift();
      }
      if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
      localObjectUrl = URL.createObjectURL(track.audioBlob);
      activeLocalTrackId = id;
      audio.src = localObjectUrl;
      audio.load();
      updatePlayerState();
      updateProgress();
      setStatus(localStatus, "Loaded: " + track.name, "success");
      if (autoplay) {
        try { await audio.play(); }
        catch (_) { setStatus(localStatus, "Track loaded. Press Play to start playback.", "info"); }
      }
    } catch (error) {
      setStatus(localStatus, error.message || "Could not load this track.", "error");
    }
  }

  function refillShuffleBag() {
    shuffleBag = localTracks.map(track => track.id).filter(id => id !== activeLocalTrackId);
    for (let i = shuffleBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffleBag[i], shuffleBag[j]] = [shuffleBag[j], shuffleBag[i]];
    }
  }
  async function playNextTrack(fromEnded) {
    if (!localTracks.length) return;
    if (repeatMode === 2 && fromEnded) {
      audio.currentTime = 0;
      try { await audio.play(); } catch (_) {}
      return;
    }
    let nextId = "";
    if (shuffleEnabled && localTracks.length > 1) {
      if (!shuffleBag.length) refillShuffleBag();
      nextId = shuffleBag.shift() || "";
    } else {
      const index = localTracks.findIndex(track => track.id === activeLocalTrackId);
      if (index >= 0 && index < localTracks.length - 1) nextId = localTracks[index + 1].id;
      else if (repeatMode === 1) nextId = localTracks[0].id;
    }
    if (!nextId) {
      if (fromEnded) updatePlayerState();
      return;
    }
    await playLocalTrack(nextId, true);
  }

  async function playPreviousTrack() {
    if (!activeLocalTrackId) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      updateProgress();
      return;
    }
    let previousId = playbackHistory.pop() || "";
    if (!previousId) {
      const index = localTracks.findIndex(track => track.id === activeLocalTrackId);
      if (index > 0) previousId = localTracks[index - 1].id;
      else if (repeatMode === 1 && localTracks.length > 1) previousId = localTracks[localTracks.length - 1].id;
    }
    if (previousId && localTracks.some(track => track.id === previousId)) await playLocalTrack(previousId, true);
    else {
      audio.currentTime = 0;
      updateProgress();
    }
  }

  async function removeLocalTrack(id) {
    try {
      await localStoreRequest("delete", id);
      localTracks = localTracks.filter(track => track.id !== id);
      shuffleBag = shuffleBag.filter(trackId => trackId !== id);
      playbackHistory = playbackHistory.filter(trackId => trackId !== id);
      if (activeLocalTrackId === id) {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
        if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
        localObjectUrl = "";
        activeLocalTrackId = "";
        updateProgress();
        const next = localTracks[0];
        if (next) await playLocalTrack(next.id, false);
      }
      renderLocalTracks();
      await refreshLocalStorageInfo();
      setStatus(localStatus, "Track removed from this device.", "success");
    } catch (error) {
      setStatus(localStatus, error.message || "Could not remove this track.", "error");
    }
  }

  fileInput.addEventListener("change", async () => {
    const files = Array.from(fileInput.files || []);
    if (!files.length) return;
    fileInput.disabled = true;
    addMusic.disabled = true;
    let added = 0;
    let skipped = 0;
    try {
      try { await navigator.storage?.persist?.(); } catch (_) {}
      const supported = ["mp3", "m4a", "aac", "ogg", "opus", "wav", "flac"];
      for (const file of files) {
        const extension = String(file.name || "").toLowerCase().split(".").pop();
        if (!(String(file.type || "").startsWith("audio/") || supported.includes(extension))) {
          skipped++;
          continue;
        }
        if (file.size > MAX_LOCAL_TRACK_BYTES) {
          skipped++;
          setStatus(localStatus, "Skipped " + file.name + ": each file must be 100 MB or smaller.", "error");
          continue;
        }
        const normalizeFilename = value => String(value || "").normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
        const normalizedName = normalizeFilename(file.name);
        const duplicate = localTracks.some(track =>
          normalizeFilename(track.name) === normalizedName ||
          (track.name === file.name && track.size === file.size));
        if (duplicate) {
          skipped++;
          showDuplicateToast(file.name);
          continue;
        }
        const record = {
          id: (window.crypto?.randomUUID?.() || ("track-" + Date.now() + "-" + Math.random().toString(36).slice(2))),
          name: String(file.name || "Audio track").slice(0, 240),
          type: file.type || "application/octet-stream",
          size: file.size,
          lastModified: Number(file.lastModified) || 0,
          addedAt: new Date().toISOString(),
          audioBlob: file
        };
        await localStoreRequest("put", record);
        localTracks.push(record);
        added++;
      }
      localTracks.sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: "base" }));
      renderLocalTracks();
      if (added) setStatus(localStatus, added + " track" + (added === 1 ? "" : "s") + " saved on this device." +
        (skipped ? " " + skipped + " skipped (unsupported, duplicate or over 100 MB)." : ""), "success");
      else if (skipped) setStatus(localStatus, "No new tracks were added. " + skipped + " file(s) were skipped.", "info");
      await refreshLocalStorageInfo();
    } catch (error) {
      setStatus(localStatus, error.message || "The browser could not store these files. Check available device storage.", "error");
      await loadLocalTracks();
    } finally {
      fileInput.disabled = false;
      addMusic.disabled = false;
      fileInput.value = "";
    }
  });

  localClear.addEventListener("click", async () => {
    if (!localTracks.length || !window.confirm("Remove every track from this device's StudyLab music library?")) return;
    try {
      const db = await openLocalMusicDb();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(LOCAL_STORE, "readwrite");
        const request = transaction.objectStore(LOCAL_STORE).clear();
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error("Could not clear the local library."));
        request.onerror = () => reject(request.error || new Error("Could not clear the local library."));
      });
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
      localObjectUrl = "";
      activeLocalTrackId = "";
      shuffleBag = [];
      playbackHistory = [];
      updateProgress();
      renderLocalTracks();
      await refreshLocalStorageInfo();
      setStatus(localStatus, "Your local music library was cleared from this device.", "success");
    } catch (error) {
      setStatus(localStatus, error.message || "Could not clear the local library.", "error");
    }
  });

  shuffleButton.addEventListener("click", () => {
    shuffleEnabled = !shuffleEnabled;
    shuffleBag = [];
    updatePlayerState();
  });
  repeatButton.addEventListener("click", () => {
    repeatMode = (repeatMode + 1) % 3;
    updatePlayerState();
  });
  previousButton.addEventListener("click", () => void playPreviousTrack());
  nextButton.addEventListener("click", () => void playNextTrack(false));
  playButton.addEventListener("click", async () => {
    if (!activeLocalTrackId) {
      if (localTracks[0]) await playLocalTrack(localTracks[0].id, true);
      return;
    }
    if (audio.paused) {
      try { await audio.play(); } catch (_) { setStatus(localStatus, "Playback could not start. Try selecting the track again.", "error"); }
    } else audio.pause();
    updatePlayerState();
  });
  progress.addEventListener("input", () => {
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const ratio = Number(progress.value) / 1000;
    progress.style.setProperty("--range-fill", (ratio * 100) + "%");
    if (duration > 0) {
      audio.currentTime = ratio * duration;
      currentTime.textContent = formatTime(audio.currentTime);
    }
  });
  volume.addEventListener("input", () => {
    audio.volume = Number(volume.value);
    audio.muted = audio.volume === 0;
    volume.style.setProperty("--range-fill", (audio.muted ? 0 : audio.volume * 100) + "%");
    setIcon(volumeButton, audio.muted ? "muted" : "volume");
    volumeButton.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
    volumeButton.title = audio.muted ? "Unmute" : "Mute";
  });
  volumeButton.addEventListener("click", () => {
    audio.muted = !audio.muted;
    if (!audio.muted && audio.volume === 0) {
      audio.volume = 0.8;
      volume.value = "0.8";
    }
    volume.style.setProperty("--range-fill", (audio.muted ? 0 : audio.volume * 100) + "%");
    setIcon(volumeButton, audio.muted ? "muted" : "volume");
    volumeButton.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
    volumeButton.title = audio.muted ? "Unmute" : "Mute";
  });
  audio.volume = 0.8;
  volume.style.setProperty("--range-fill", "80%");
  audio.addEventListener("loadedmetadata", updateProgress);
  audio.addEventListener("durationchange", updateProgress);
  audio.addEventListener("timeupdate", updateProgress);
  audio.addEventListener("play", updatePlayerState);
  audio.addEventListener("pause", updatePlayerState);
  audio.addEventListener("ended", () => {
    if (repeatMode === 2) {
      audio.currentTime = 0;
      void audio.play().catch(() => {});
    } else void playNextTrack(true);
  });

  localSection.append(localCard, player, localStatus,
    make("p", "sl-room-music-provider-note",
      "Files stay in IndexedDB on this device. They are never uploaded or synced. Clearing browser site data can delete them."));
  void loadLocalTracks();

  const footnote = make("p", "sl-room-music-footnote",
    "Spotify and YouTube provide their own embedded players. Their availability, ads and account restrictions still apply.");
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
    trigger.focus({ preventScroll: true });
  }

  for (const key of Object.keys(sections)) tabButtons[key].addEventListener("click", () => selectTab(key));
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

  void loadLibrary().catch(error => {
    setStatus(libraryStatus, "Playlist library could not load. " + (error.message || "Check your connection."), "error");
    renderLibrary();
  });
  void loadYouTubeLibrary().catch(error => {
    setStatus(youtubeLibraryStatus, "YouTube playlist library could not load. " + (error.message || "Check your connection."), "error");
    renderYouTubeLibrary();
  });
})();