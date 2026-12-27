(function () {
  "use strict";

  const TABLE = "studylab_music_tracks";
  const BUCKET = "studylab-study-music";
  const SAVED_KEY = "studylab-study-music-links-v1";
  const $ = (id) => document.getElementById(id);
  const panels = [...document.querySelectorAll("[data-music-panel]")];
  const tabs = [...document.querySelectorAll("[data-music-tab]")];
  let localObjectUrl = "";

  function parseSpotify(value) {
    if (typeof value !== "string" || value.length > 2048) return null;
    try {
      const url = new URL(value.trim());
      if (url.protocol !== "https:" || url.hostname.toLowerCase() !== "open.spotify.com" ||
          url.username || url.password) return null;
      const parts = url.pathname.split("/").filter(Boolean);
      let match = null;
      for (let i = 0; i < parts.length - 1; i += 1) {
        if (/^(track|album|playlist|artist|show|episode)$/.test(parts[i])) {
          match = {type: parts[i], id: parts[i + 1]};
          break;
        }
      }
      if (!match || !/^[A-Za-z0-9]{5,64}$/.test(match.id)) return null;
      return {
        type: match.type,
        id: match.id,
        url: "https://open.spotify.com/" + match.type + "/" + match.id,
        embedUrl: "https://open.spotify.com/embed/" + match.type + "/" + match.id
      };
    } catch (_) {
      return null;
    }
  }

  function parseYouTube(value) {
    if (typeof value !== "string" || value.length > 2048) return null;
    try {
      const url = new URL(value.trim());
      if (url.protocol !== "https:" || url.username || url.password) return null;
      const host = url.hostname.toLowerCase().replace(/^www\./, "");
      if (!["youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) return null;
      let videoId = "";
      if (host === "youtu.be") {
        videoId = url.pathname.split("/").filter(Boolean)[0] || "";
      } else {
        videoId = url.searchParams.get("v") || "";
        if (!videoId) {
          const parts = url.pathname.split("/").filter(Boolean);
          const embedIndex = parts.findIndex(part => ["embed", "shorts", "live"].includes(part));
          if (embedIndex >= 0) videoId = parts[embedIndex + 1] || "";
        }
      }
      if (/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
        return {
          type: "video",
          id: videoId,
          url: "https://www.youtube.com/watch?v=" + videoId,
          embedUrl: "https://www.youtube-nocookie.com/embed/" + videoId
        };
      }
      const list = url.searchParams.get("list") || "";
      if (list.length >= 10 && /^[A-Za-z0-9_-]{10,100}$/.test(list)) {
        return {
          type: "playlist",
          id: list,
          url: "https://www.youtube.com/playlist?list=" + encodeURIComponent(list),
          embedUrl: "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(list)
        };
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  window.StudyLabMusic = Object.freeze({parseSpotify, parseYouTube});

  function setStatus(id, message, state) {
    const node = $(id);
    if (!node) return;
    node.textContent = message;
    if (state) node.dataset.state = state;
    else delete node.dataset.state;
  }

  function selectTab(name) {
    tabs.forEach(tab => {
      const active = tab.dataset.musicTab === name;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach(panel => {
      panel.hidden = panel.dataset.musicPanel !== name;
    });
  }

  tabs.forEach(tab => {
    tab.addEventListener("click", () => selectTab(tab.dataset.musicTab));
    tab.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const index = tabs.indexOf(tab);
      const next = (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus();
      selectTab(tabs[next].dataset.musicTab);
    });
  });

  function showEmbed(provider, parsed, saved) {
    const host = $(provider === "spotify" ? "slMusicSpotifyPlayer" : "slMusicYouTubePlayer");
    if (!host) return;
    const frame = document.createElement("iframe");
    frame.src = parsed.embedUrl;
    frame.title = provider === "spotify" ? "Spotify player" : "YouTube player";
    frame.loading = "lazy";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "encrypted-media; picture-in-picture; fullscreen; clipboard-write";
    frame.allowFullscreen = true;
    frame.className = provider === "spotify" ? "sl-music-spotify-frame" : "sl-music-video-frame";
    host.replaceChildren(frame);
    if (provider === "spotify") {
      setStatus("slMusicSpotifyStatus", "Spotify player loaded. Playback options depend on your Spotify account.", "success");
    } else {
      setStatus("slMusicYouTubeStatus", "YouTube player loaded. Some videos may have embedding disabled.", "success");
    }
    if (!saved) saveLink(provider, parsed.url, parsed.type);
  }

  function readSaved() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVED_KEY) || "{}");
      return {
        spotify: Array.isArray(data.spotify) ? data.spotify.slice(0, 12) : [],
        youtube: Array.isArray(data.youtube) ? data.youtube.slice(0, 12) : []
      };
    } catch (_) {
      return {spotify: [], youtube: []};
    }
  }

  function writeSaved(data) {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  function saveLink(provider, url, type) {
    const data = readSaved();
    data[provider] = [{url, type, savedAt: Date.now()}, ...data[provider].filter(item => item?.url !== url)].slice(0, 12);
    writeSaved(data);
    renderSaved(provider);
  }

  function renderSaved(provider) {
    const host = $(provider === "spotify" ? "slMusicSpotifySaved" : "slMusicYouTubeSaved");
    if (!host) return;
    host.replaceChildren();
    const data = readSaved()[provider];
    host.hidden = data.length === 0;
    data.forEach(item => {
      const wrap = document.createElement("span");
      wrap.className = "sl-music-saved-item";
      const open = document.createElement("button");
      open.type = "button";
      open.textContent = "Open saved " + (item.type === "playlist" ? "playlist" : "link");
      open.addEventListener("click", () => {
        const parsed = provider === "spotify" ? parseSpotify(item.url) : parseYouTube(item.url);
        if (!parsed) return;
        const input = $(provider === "spotify" ? "slMusicSpotifyUrl" : "slMusicYouTubeUrl");
        input.value = parsed.url;
        showEmbed(provider, parsed, true);
        selectTab(provider);
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", "Remove saved " + provider + " link");
      remove.addEventListener("click", () => {
        const next = readSaved();
        next[provider] = next[provider].filter(saved => saved?.url !== item.url);
        writeSaved(next);
        renderSaved(provider);
      });
      wrap.append(open, remove);
      host.append(wrap);
    });
  }

  $("slMusicSpotifyForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const parsed = parseSpotify($("slMusicSpotifyUrl").value);
    if (!parsed) {
      setStatus("slMusicSpotifyStatus", "That link is not a supported Spotify track, album, playlist, artist or podcast link.", "error");
      return;
    }
    showEmbed("spotify", parsed, false);
  });

  $("slMusicYouTubeForm")?.addEventListener("submit", event => {
    event.preventDefault();
    const parsed = parseYouTube($("slMusicYouTubeUrl").value);
    if (!parsed) {
      setStatus("slMusicYouTubeStatus", "Use a valid YouTube video, Shorts or playlist link.", "error");
      return;
    }
    showEmbed("youtube", parsed, false);
  });

  function safeTrackPath(path) {
    return typeof path === "string" &&
      /^tracks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(path);
  }

  async function loadLibrary() {
    const host = $("slMusicTrackList");
    if (!host) return;
    host.replaceChildren();
    try {
      const account = window.StudyLabAccount;
      await Promise.resolve(account?.startup).catch(() => false);
      const client = account?.client;
      if (!client) throw new Error("StudyLab music is temporarily unavailable because the account service did not start.");
      const result = await client.from(TABLE)
        .select("id,title,artist,storage_path,sort_order,created_at")
        .eq("is_published", true)
        .order("sort_order", {ascending: true})
        .order("created_at", {ascending: false});
      if (result.error) throw result.error;
      const tracks = Array.isArray(result.data) ? result.data.filter(track => safeTrackPath(track.storage_path)) : [];
      if (!tracks.length) {
        setStatus("slMusicLibraryStatus", "No StudyLab tracks have been published yet. You can still play a file from this device.", "");
        return;
      }
      setStatus("slMusicLibraryStatus", tracks.length + (tracks.length === 1 ? " published track is ready." : " published tracks are ready."), "success");
      tracks.forEach(track => {
        const card = document.createElement("article");
        card.className = "sl-music-track";
        const copy = document.createElement("div");
        copy.className = "sl-music-track-copy";
        const title = document.createElement("strong");
        title.textContent = track.title || "Untitled track";
        const artist = document.createElement("small");
        artist.textContent = track.artist || "StudyLab audio";
        copy.append(title, artist);
        const play = document.createElement("button");
        play.type = "button";
        play.textContent = "Play";
        play.addEventListener("click", async () => {
          const client = window.StudyLabAccount?.client;
          if (!client?.storage?.from) {
            setStatus("slMusicLibraryStatus", "This track could not be opened.", "error");
            return;
          }
          const signed = await client.storage.from(BUCKET).createSignedUrl(track.storage_path, 3600);
          if (signed.error || !signed.data?.signedUrl) {
            setStatus("slMusicLibraryStatus", "This track could not be opened.", "error");
            return;
          }
          const url = signed.data.signedUrl;
          if (localObjectUrl) {
            URL.revokeObjectURL(localObjectUrl);
            localObjectUrl = "";
          }
          const audio = $("slMusicAudio");
          audio.src = url;
          $("slMusicNowPlaying").textContent = "Now playing: " + (track.title || "Untitled track");
          try { await audio.play(); }
          catch (_) { setStatus("slMusicLibraryStatus", "Press Play in the audio controls to start this track.", ""); }
        });
        card.append(copy, play);
        host.append(card);
      });
    } catch (error) {
      setStatus("slMusicLibraryStatus", "StudyLab's uploaded library is not available on this deployment yet. Spotify, YouTube and local-device playback remain available.", "error");
      console.warn("StudyLab music library:", error);
    }
  }

  $("slMusicDeviceFile")?.addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^audio\//i.test(file.type || "")) {
      setStatus("slMusicLibraryStatus", "Choose an audio file supported by your browser.", "error");
      event.target.value = "";
      return;
    }
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    localObjectUrl = URL.createObjectURL(file);
    const audio = $("slMusicAudio");
    audio.src = localObjectUrl;
    $("slMusicNowPlaying").textContent = "Playing a local file: " + file.name + " · This file stays on this device.";
    audio.play().catch(() => {
      setStatus("slMusicLibraryStatus", "File selected. Press Play in the audio controls to start it.", "");
    });
  });

  window.addEventListener("pagehide", () => {
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    localObjectUrl = "";
  });

  function applyTheme(mode) {
    if (!["dark", "light", "system"].includes(mode)) mode = "dark";
    const effective = mode === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : mode;
    document.documentElement.dataset.themeMode = mode;
    document.documentElement.dataset.theme = effective;
    const label = $("slMusicThemeLabel");
    if (label) label.textContent = mode === "system" ? "System" : mode === "light" ? "Light Mode" : "Dark Mode";
  }

  const themeButton = document.querySelector("[data-theme-toggle]");
  if (themeButton) {
    const mode = () => document.documentElement.dataset.themeMode || "dark";
    applyTheme(mode());
    themeButton.addEventListener("click", () => {
      const current = mode();
      const next = current === "dark" ? "light" : current === "light" ? "system" : "dark";
      try {
        localStorage.setItem("studylab-room-mode-v1", next);
        localStorage.setItem("etools-theme", next);
      } catch (_) {}
      applyTheme(next);
    });
  }

  renderSaved("spotify");
  renderSaved("youtube");
  selectTab("spotify");
  void loadLibrary();
})();
