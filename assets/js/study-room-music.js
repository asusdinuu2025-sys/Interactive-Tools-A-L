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
    let url;
    try { url = new URL(String(rawValue || "").trim()); }
    catch (_) { return null; }
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!["open.spotify.com", "spotify.com", "www.spotify.com"].includes(url.hostname.toLowerCase())) return null;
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
      ? "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(listId) + "&index=0&rel=0"
      : "https://www.youtube-nocookie.com/embed/" + videoId + "?rel=0";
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
    const endpoint = "https://open.spotify.com/oembed?url=" + encodeURIComponent(playlistUrl);
    const response = await fetch(endpoint, { method: "GET", mode: "cors", credentials: "omit" });
    if (!response.ok) throw new Error("Spotify playlist details are unavailable.");
    const data = await response.json();
    const title = String(data?.title || "").trim().slice(0, 200);
    const thumbnail = String(data?.thumbnail_url || "");
    const safeThumbnail = /^https:\/\/i\.scdn\.co\//i.test(thumbnail) ? thumbnail : "";
    if (!title) throw new Error("Spotify did not return a playlist name.");
    return { title, thumbnail_url: safeThumbnail };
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
  const addButton = button("Add playlist", "sl-room-music-load");
  addButton.type = "submit";
  addControls.append(addButton);
  form.append(addressLabel, address, addControls);
  const spotifyStatus = make("p", "sl-room-music-status", "Paste a public playlist link to add it to your library.");
  spotifyStatus.setAttribute("role", "status");
  spotifyStatus.setAttribute("aria-live", "polite");

  const spotifyPlayer = make("div", "sl-room-music-player");
  spotifyPlayer.hidden = true;

  function setStatus(node, message, state) {
    node.textContent = message;
    if (state) node.dataset.state = state;
    else delete node.dataset.state;
  }

  function createPlayer(provider, parsed, title, openUrl) {
    const player = provider === "spotify" ? spotifyPlayer : providerPlayers.youtube;
    const frame = document.createElement("iframe");
    frame.className = "sl-room-music-embed-frame";
    frame.src = parsed.embedUrl;
    frame.title = title;
    frame.style.height = parsed.height + "px";
    frame.loading = "eager";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; web-share";
    frame.setAttribute("allowfullscreen", "");
    const playerHead = make("div", "sl-room-music-player-head");
    playerHead.append(make("strong", "", title));
    const external = make("a", "sl-room-music-external", "Open on " + (provider === "spotify" ? "Spotify" : "YouTube") + " ↗");
    external.href = openUrl;
    external.target = "_blank";
    external.rel = "noopener noreferrer";
    playerHead.append(external);
    player.replaceChildren(playerHead, frame);
    player.hidden = false;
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
    if (!savedPlaylists.length) {
      const empty = make("p", "sl-room-music-empty", "Your saved playlists will appear here.");
      libraryList.append(empty);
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
      const meta = make("small", "", last?.id === item.spotify_playlist_id ? "Last listened" : "Spotify playlist");
      copy.append(meta);
      const spotifyLink = make("a", "sl-room-music-open-spotify", "Spotify ↗");
      spotifyLink.href = item.spotify_url;
      spotifyLink.target = "_blank";
      spotifyLink.rel = "noopener noreferrer";
      copy.append(spotifyLink);
      play.append(copy);
      play.addEventListener("click", () => {
        const parsed = parseSpotifyUrl(item.spotify_url, true);
        if (!parsed) {
          setStatus(libraryStatus, "This saved Spotify link is no longer valid.", "error");
          return;
        }
        writeJson(LAST_PLAYED_KEY, { id: item.spotify_playlist_id, url: item.spotify_url, title: item.playlist_name });
        createPlayer("spotify", parsed, item.playlist_name, item.spotify_url);
        setStatus(spotifyStatus, "Playlist loaded. Press Play inside Spotify's player.", "success");
        renderLibrary();
      });
      const remove = button("Remove", "sl-room-music-remove");
      remove.setAttribute("aria-label", "Remove " + item.playlist_name);
      remove.addEventListener("click", () => void removePlaylist(item));
      row.append(play, remove);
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
    const metadata = await getSpotifyMetadata(parsed.url);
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
    setStatus(spotifyStatus, "Added “" + metadata.title + "” to My Playlists.", "success");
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
    setStatus(spotifyStatus, "Getting the original playlist name from Spotify…");
    try {
      await addPlaylist(address.value);
    } catch (error) {
      setStatus(spotifyStatus, error.message || "Could not add this playlist.", "error");
    } finally { addButton.disabled = false; }
  });

  spotifySection.append(library, form, spotifyStatus, spotifyPlayer,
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
  const youtubePlayer = make("div", "sl-room-music-player");
  youtubePlayer.hidden = true;
  const providerPlayers = { youtube: youtubePlayer };

  function renderYouTubeLibrary() {
    youtubeLibraryList.replaceChildren();
    youtubeLibraryCount.textContent = savedYouTubePlaylists.length + " / " + MAX_YOUTUBE_PLAYLISTS;
    if (!savedYouTubePlaylists.length) {
      youtubeLibraryList.append(make("p", "sl-room-music-empty", "Your saved YouTube playlists will appear here."));
      return;
    }
    savedYouTubePlaylists.forEach(item => {
      const row = make("div", "sl-room-music-saved-row");
      const play = button("", "sl-room-music-saved-play");
      play.setAttribute("aria-label", "Play " + item.playlist_name);
      play.append(make("span", "sl-room-music-saved-art", "▶"));
      const copy = make("span", "sl-room-music-saved-copy");
      copy.append(make("strong", "", item.playlist_name));
      copy.append(make("small", "", "YouTube playlist"));
      const external = make("a", "sl-room-music-open-spotify", "YouTube ↗");
      external.href = item.youtube_url;
      external.target = "_blank";
      external.rel = "noopener noreferrer";
      copy.append(external);
      play.append(copy);
      play.addEventListener("click", () => {
        const parsed = parseYouTubeUrl(item.youtube_url);
        if (!parsed || parsed.type !== "playlist") {
          setStatus(youtubeLibraryStatus, "This saved YouTube playlist link is no longer valid.", "error");
          return;
        }
        createPlayer("youtube", parsed, item.playlist_name, item.youtube_url);
        setStatus(youtubeStatus, "Playlist loaded from its first item. YouTube controls the playback order.", "success");
      });
      const remove = button("Remove", "sl-room-music-remove");
      remove.setAttribute("aria-label", "Remove " + item.playlist_name);
      remove.addEventListener("click", () => void removeYouTubePlaylist(item));
      row.append(play, remove);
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
      ? "Playlist loaded from its first item. Playback follows YouTube's playlist order."
      : "Video loaded. This video link is not saved to your playlist library.", "success");
  });
  youtubeSave.addEventListener("click", async () => {
    const parsed = parseYouTubeUrl(youtubeAddress.value);
    youtubeSave.disabled = true;
    try { await saveYouTubePlaylist(parsed); }
    catch (error) { setStatus(youtubeStatus, error.message || "Could not save this YouTube playlist.", "error"); }
    finally { refreshYouTubeSaveButton(); }
  });
  youtubeSection.append(youtubeLibrary, youtubeForm, youtubeStatus, youtubePlayer,
    make("p", "sl-room-music-provider-note", "Individual video links are temporary and are never saved. Playlist links can be saved separately. Some private, age-restricted or unavailable content may not play."));

  const localSection = addTab("local", "Local Audio");
  localSection.append(make("p", "sl-room-music-description",
    "Play an audio file already on this device. The file is never uploaded."));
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
  let localObjectUrl = "";
  fileInput.addEventListener("change", () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    const extension = String(file.name || "").toLowerCase().split(".").pop();
    const supported = ["mp3", "m4a", "aac", "ogg", "wav", "flac"];
    if (!(String(file.type || "").startsWith("audio/") || supported.includes(extension))) {
      setStatus(localStatus, "Choose a supported audio file.", "error");
      fileInput.value = "";
      return;
    }
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    localObjectUrl = URL.createObjectURL(file);
    audio.src = localObjectUrl;
    audio.load();
    setStatus(localStatus, "Ready: " + file.name + ". Press Play to start.", "success");
  });
  localSection.append(localCard, audio, localStatus,
    make("p", "sl-room-music-provider-note", "Local playback uses your browser only. Nothing is sent to StudyLab."));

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