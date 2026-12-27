(function () {
  "use strict";
  if (document.getElementById("slRoomMusicPanel")) return;

  const TABLE = "studylab_music_tracks";
  const BUCKET = "studylab-study-music";
  const TOKEN_PREFIX = "studylab-room-music-token-v1:";
  const $ = id => document.getElementById(id);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  };
  const iconButton = (label, className, action) => {
    const node = make("button", className, label);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  };
  const statusLine = (label, text) => {
    const node = make("p", "sl-room-music-status", text);
    node.setAttribute("role", "status");
    node.setAttribute("aria-live", "polite");
    node.dataset.provider = label;
    return node;
  };
  const playlistList = () => make("div", "sl-room-music-playlists");
  const tokenKey = provider => TOKEN_PREFIX + provider;
  const readToken = provider => {
    try {
      const item = JSON.parse(sessionStorage.getItem(tokenKey(provider)) || "null");
      if (!item || typeof item.token !== "string" || !item.token ||
          !Number.isFinite(item.expiresAt) || item.expiresAt <= Date.now()) {
        sessionStorage.removeItem(tokenKey(provider));
        return "";
      }
      return item.token;
    } catch (_) { return ""; }
  };
  const storeToken = (provider, token) => {
    if (typeof token !== "string" || !token) return false;
    try {
      // Provider access tokens are kept only for this browser tab and are
      // deliberately not copied into localStorage or the StudyLab profile.
      sessionStorage.setItem(tokenKey(provider), JSON.stringify({
        token,
        expiresAt: Date.now() + 55 * 60 * 1000
      }));
      return true;
    } catch (_) { return false; }
  };
  const removeToken = provider => {
    try { sessionStorage.removeItem(tokenKey(provider)); } catch (_) {}
  };

  const trigger = $("slRoomMusicTrigger");
  if (!trigger) return;

  const panel = make("aside", "sl-room-music-panel");
  panel.id = "slRoomMusicPanel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-label", "Study Room music");
  panel.innerHTML = "";
  const header = make("div", "sl-room-music-head");
  const headingGroup = make("div", "sl-room-music-heading");
  headingGroup.append(make("span", "sl-room-music-kicker", "STUDY ROOM"));
  headingGroup.append(make("h2", "", "Listen Music"));
  const close = iconButton("×", "sl-room-music-close", closePanel);
  close.setAttribute("aria-label", "Close music panel");
  header.append(headingGroup, close);

  const tabs = make("div", "sl-room-music-tabs");
  tabs.setAttribute("role", "tablist");
  tabs.setAttribute("aria-label", "Music sources");
  const tabButtons = {};
  const sections = {};
  let activeTab = "spotify";
  function addTab(name, label) {
    const tab = iconButton(label, "sl-room-music-tab", () => selectTab(name));
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", "slRoomMusicSection-" + name);
    tab.dataset.musicTab = name;
    tabs.append(tab);
    tabButtons[name] = tab;
    const section = make("section", "sl-room-music-section");
    section.id = "slRoomMusicSection-" + name;
    section.dataset.musicSection = name;
    section.setAttribute("role", "tabpanel");
    sections[name] = section;
    return section;
  }

  const spotifySection = addTab("spotify", "Spotify");
  const youtubeSection = addTab("youtube", "YouTube");
  const librarySection = addTab("library", "Local & StudyLab");

  function selectTab(name) {
    if (!sections[name]) return;
    activeTab = name;
    for (const key of Object.keys(sections)) {
      const active = key === name;
      sections[key].hidden = !active;
      tabButtons[key].setAttribute("aria-selected", String(active));
      tabButtons[key].tabIndex = active ? 0 : -1;
      tabButtons[key].classList.toggle("active", active);
    }
    if (name === "library") void loadLibrary();
  }

  function accountCard(provider, title, description, connectLabel) {
    const card = make("div", "sl-room-music-account");
    const copy = make("div", "sl-room-music-account-copy");
    copy.append(make("strong", "", title), make("small", "", description));
    const status = statusLine(provider, "Checking connection…");
    const list = playlistList();
    const controls = make("div", "sl-room-music-account-controls");
    const connect = iconButton(connectLabel, "sl-room-music-connect", () => connectAccount(provider));
    const refresh = iconButton("Refresh playlists", "sl-room-music-refresh", () => loadPlaylists(provider));
    controls.append(connect, refresh);
    card.append(copy, status, controls, list);
    return {card,status,list,connect,refresh};
  }

  const spotify = accountCard("spotify", "Spotify account", "Your saved and followed playlists", "Link Spotify account");
  const youtube = accountCard("youtube", "YouTube account", "Your YouTube playlists", "Link YouTube account");
  spotifySection.append(spotify.card);
  youtubeSection.append(youtube.card);

  const libraryStatus = statusLine("library", "Loading your StudyLab music…");
  const libraryList = playlistList();
  const localDevice = make("div", "sl-room-music-local");
  localDevice.append(
    make("strong", "", "Play a file from this device"),
    make("small", "", "The selected file stays on this device and is not uploaded.")
  );
  const fileLabel = make("label", "sl-room-music-file-label", "Choose audio file");
  fileLabel.htmlFor = "slRoomMusicFile";
  const fileInput = make("input", "");
  fileInput.id = "slRoomMusicFile";
  fileInput.type = "file";
  fileInput.accept = "audio/*";
  fileInput.setAttribute("aria-label", "Choose a local audio file");
  localDevice.append(fileInput,fileLabel);
  const audio = make("audio", "sl-room-music-audio");
  audio.controls = true;
  audio.preload = "none";
  audio.setAttribute("aria-label", "Study Room music controls");
  const nowPlaying = make("p", "sl-room-music-now", "Choose a track to start listening.");
  librarySection.append(libraryStatus,libraryList,localDevice,audio,nowPlaying);

  const player = make("div", "sl-room-music-player");
  player.hidden = true;
  const playerHead = make("div", "sl-room-music-player-head");
  const playerTitle = make("strong", "", "Now playing");
  const playerExternal = make("a", "sl-room-music-external", "Open source");
  playerExternal.target = "_blank";
  playerExternal.rel = "noopener noreferrer";
  playerHead.append(playerTitle,playerExternal);
  const playerFrame = make("div", "sl-room-music-frame");
  player.append(playerHead,playerFrame);

  const footer = make("p", "sl-room-music-footnote",
    "Playback stays here in the Study Room. Provider availability and account limits are controlled by Spotify and YouTube.");
  panel.append(header,tabs,spotifySection,youtubeSection,librarySection,player,footer);
  document.body.append(panel);

  let account = window.StudyLabAccount;
  let client = account?.client || null;
  let identities = [];
  let libraryLoaded = false;
  let localObjectUrl = "";
  let playlistCache = {spotify:null,youtube:null};
  let callbackProvider = "";
  let callbackWarning = "";

  function setStatus(provider, message, state) {
    const target = provider === "spotify" ? spotify.status :
      provider === "youtube" ? youtube.status : libraryStatus;
    target.textContent = message;
    if (state) target.dataset.state = state;
    else delete target.dataset.state;
  }

  function closePanel() {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded","false");
    trigger.classList.remove("active");
    trigger.focus({preventScroll:true});
  }
  function openPanel() {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded","true");
    trigger.classList.add("active");
    selectTab(activeTab);
    void refreshConnections();
  }
  trigger.setAttribute("aria-controls",panel.id);
  trigger.setAttribute("aria-expanded","false");
  trigger.addEventListener("click",() => panel.hidden ? openPanel() : closePanel());
  document.addEventListener("keydown",event => {
    if (event.key === "Escape" && !panel.hidden) closePanel();
  });

  function safeReturnUrl(provider) {
    const url = new URL(location.href);
    // The phone Home shell hosts Study Room in an iframe. OAuth pages
    // reject framed sign-in, so return to the standalone room route.
    if (window.top !== window) {
      url.searchParams.delete("phoneEmbed");
      if (url.hash.startsWith("#phone-room:")) url.hash = "#timerSection";
    }
    url.searchParams.set("roomMusicConnect",provider);
    return url.href;
  }

  function navigateToProvider(url) {
    try {
      if (window.top && window.top !== window) {
        window.top.location.assign(url);
        return;
      }
    } catch (_) {}
    window.location.assign(url);
  }

  async function connectAccount(provider) {
    if (!client || !account?.getUser?.()) {
      setStatus(provider,"Sign in to StudyLab before connecting a music account.","error");
      return;
    }
    const button = provider === "spotify" ? spotify.connect : youtube.connect;
    button.disabled = true;
    setStatus(provider,"Opening the official account authorization page…");
    try {
      const authProvider = provider === "spotify" ? "spotify" : "google";
      const linked = await getIdentities();
      const alreadyLinked = linked.some(identity => identity.provider === authProvider);
      const current = await client.auth.getSession();
      const session = current.data?.session;
      if (!session?.user?.id) throw new Error("Your StudyLab session has expired. Sign in again and retry.");
      const options = {
        redirectTo: safeReturnUrl(provider),
        scopes: provider === "spotify"
          ? "playlist-read-private playlist-read-collaborative"
          : "https://www.googleapis.com/auth/youtube.readonly",
        queryParams: provider === "youtube"
          ? {access_type:"offline",prompt:"consent"}
          : {show_dialog:"true"},
        skipBrowserRedirect: true
      };
      let result;
      if (alreadyLinked) {
        // Supabase can only link a provider identity once. Reauthorize the
        // existing identity to request the additional playlist permission.
        sessionStorage.setItem("studylab-room-music-restore-session",JSON.stringify({
          userId:session.user.id,
          access_token:session.access_token,
          refresh_token:session.refresh_token
        }));
        result = await client.auth.signInWithOAuth({provider:authProvider,options});
      } else {
        result = await client.auth.linkIdentity({provider:authProvider,options});
      }
      if (result.error) throw result.error;
      if (!result.data?.url) throw new Error("The provider did not return an authorization URL.");
      sessionStorage.setItem("studylab-room-music-pending-user",session.user.id);
      sessionStorage.setItem("studylab-room-music-pending-provider",provider);
      navigateToProvider(result.data.url);
    } catch (error) {
      try { sessionStorage.removeItem("studylab-room-music-restore-session"); } catch (_) {}
      const message = String(error?.message || "");
      if (/provider.*not enabled|unsupported provider/i.test(message)) {
        setStatus(provider,"This provider is not configured in StudyLab Auth yet. The admin needs to enable it before account linking can work.","error");
      } else {
        setStatus(provider,error?.message || "Could not connect this account.","error");
      }
      button.disabled = false;
    }
  }
  async function getIdentities() {
    if (!client?.auth?.getUserIdentities) return [];
    const result = await client.auth.getUserIdentities();
    if (result.error) throw result.error;
    return Array.isArray(result.data?.identities) ? result.data.identities : [];
  }

  async function refreshConnections() {
    try {
      await Promise.resolve(account?.startup).catch(() => false);
      account = window.StudyLabAccount;
      client = account?.client || client;
      if (!client || !account?.getUser?.()) {
        setStatus("spotify","Sign in to StudyLab to connect Spotify.");
        setStatus("youtube","Sign in to StudyLab to connect YouTube.");
        spotify.connect.hidden = youtube.connect.hidden = false;
        spotify.refresh.hidden = youtube.refresh.hidden = true;
        return;
      }
      identities = await getIdentities();
      const linkedSpotify = identities.some(item => item.provider === "spotify");
      const linkedGoogle = identities.some(item => item.provider === "google");
      const spotifyToken = readToken("spotify");
      const youtubeToken = readToken("youtube");
      spotify.connect.textContent = linkedSpotify ? "Reconnect Spotify" : "Link Spotify account";
      youtube.connect.textContent = linkedGoogle ? "Enable YouTube playlists" : "Link YouTube account";
      spotify.connect.hidden = Boolean(spotifyToken);
      spotify.refresh.hidden = !linkedSpotify && !spotifyToken;
      youtube.connect.hidden = Boolean(youtubeToken);
      youtube.refresh.hidden = !linkedGoogle && !youtubeToken;
      if (spotifyToken) {
        setStatus("spotify","Spotify is connected for this browser session. Loading your playlists…","success");
        await loadPlaylists("spotify");
      } else {
        setStatus("spotify",linkedSpotify
          ? "Spotify is linked to your StudyLab account. Reconnect to load playlists in this tab."
          : "Link your Spotify account to show your playlists.");
      }
      if (youtubeToken) {
        setStatus("youtube","YouTube is connected for this browser session. Loading your playlists…","success");
        await loadPlaylists("youtube");
      } else {
        setStatus("youtube",linkedGoogle
          ? "Your Google sign-in is linked. Enable YouTube playlist access to load your channel playlists."
          : "Link the Google account that owns your YouTube channel.");
      }
    } catch (error) {
      setStatus("spotify",error?.message || "Could not check Spotify connection.","error");
      setStatus("youtube",error?.message || "Could not check YouTube connection.","error");
    }
  }

  async function providerFetch(url, token) {
    const response = await fetch(url,{headers:{Authorization:"Bearer "+token},cache:"no-store"});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401) throw new Error("The account session has expired. Reconnect the account to load playlists.");
      if (response.status === 403) throw new Error("The provider denied playlist access. Check the requested permissions and API setup.");
      if (response.status === 429) throw new Error("The provider is rate-limiting requests. Try again shortly.");
      throw new Error(data?.error?.message || data?.error?.description || "The playlist service is unavailable.");
    }
    return data;
  }

  function addPlaylist(host, provider, item) {
    const row = make("article","sl-room-music-playlist");
    if (provider === "spotify" && Array.isArray(item.images) && item.images[0]?.url) {
      const image = make("img","sl-room-music-playlist-image");
      image.src = item.images[0].url;
      image.alt = "";
      image.loading = "lazy";
      row.append(image);
    } else if (provider === "youtube" && item.snippet?.thumbnails?.default?.url) {
      const image = make("img","sl-room-music-playlist-image");
      image.src = item.snippet.thumbnails.default.url;
      image.alt = "";
      image.loading = "lazy";
      row.append(image);
    }
    const copy = make("div","sl-room-music-playlist-copy");
    copy.append(make("strong","",provider === "spotify" ? item.name : item.snippet?.title || "Untitled playlist"));
    const count = provider === "spotify"
      ? Number(item.tracks?.total || 0) + " tracks"
      : Number(item.contentDetails?.itemCount || 0) + " videos";
    copy.append(make("small","",count));
    const play = iconButton("Play","sl-room-music-play",() => {
      const id = provider === "spotify" ? item.id : item.id;
      const title = provider === "spotify" ? item.name : item.snippet?.title || "YouTube playlist";
      openPlaylist(provider,id,title);
    });
    row.append(copy,play);
    host.append(row);
  }

  async function loadPlaylists(provider, pageToken) {
    const state = provider === "spotify" ? spotify : youtube;
    const token = readToken(provider);
    if (!token) {
      setStatus(provider,"Reconnect your account to load its playlists.","error");
      return;
    }
    state.refresh.disabled = true;
    if (!pageToken) {
      state.list.replaceChildren();
      playlistCache[provider] = null;
      setStatus(provider,"Loading playlists…");
    }
    try {
      let data;
      if (provider === "spotify") {
        const offset = pageToken || 0;
        data = await providerFetch("https://api.spotify.com/v1/me/playlists?limit=50&offset="+offset,token);
      } else {
        const query = new URLSearchParams({
          part:"snippet,contentDetails",
          mine:"true",
          maxResults:"50"
        });
        if (pageToken) query.set("pageToken",pageToken);
        data = await providerFetch("https://youtube.googleapis.com/youtube/v3/playlists?"+query.toString(),token);
      }
      const items = Array.isArray(data.items) ? data.items : [];
      if (!items.length && !pageToken) {
        setStatus(provider,"No playlists were returned by this account.");
        return;
      }
      items.forEach(item => addPlaylist(state.list,provider,item));
      playlistCache[provider] = provider === "spotify"
        ? {nextOffset: data.next ? Number(data.offset || 0)+Number(data.limit || 50) : null}
        : {nextPageToken:data.nextPageToken || null};
      setStatus(provider,items.length+" playlist"+(items.length===1?"":"s")+" loaded.","success");
      const next = provider === "spotify" ? playlistCache.spotify?.nextOffset : playlistCache.youtube?.nextPageToken;
      let more = state.list.querySelector("[data-music-more]");
      if (more) more.remove();
      if (next !== null && next !== undefined) {
        more = iconButton("Load more playlists","sl-room-music-more",() => loadPlaylists(provider,next));
        more.dataset.musicMore = "";
        state.list.append(more);
      }
      state.connect.hidden = true;
    } catch (error) {
      setStatus(provider,error?.message || "Could not load playlists.","error");
      if (/session has expired|permission|API setup/i.test(String(error?.message || ""))) {
        state.connect.hidden = false;
        state.connect.textContent = provider === "spotify" ? "Reconnect Spotify" : "Enable YouTube playlists";
      }
    } finally {
      state.refresh.disabled = false;
    }
  }

  function openPlaylist(provider,id,title) {
    if (!/^[A-Za-z0-9_-]{10,100}$/.test(String(id || ""))) return;
    const embedUrl = provider === "spotify"
      ? "https://open.spotify.com/embed/playlist/"+encodeURIComponent(id)
      : "https://www.youtube-nocookie.com/embed/videoseries?list="+encodeURIComponent(id)+"&enablejsapi=1&origin="+encodeURIComponent(location.origin);
    const externalUrl = provider === "spotify"
      ? "https://open.spotify.com/playlist/"+encodeURIComponent(id)
      : "https://www.youtube.com/playlist?list="+encodeURIComponent(id);
    const frame = make("iframe","sl-room-music-embed-frame");
    frame.src = embedUrl;
    frame.title = title+" player";
    frame.loading = "lazy";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    playerFrame.replaceChildren(frame);
    playerTitle.textContent = title;
    playerExternal.href = externalUrl;
    player.hidden = false;
    panel.scrollTo({top:panel.scrollHeight,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  }

  function safeTrackPath(path) {
    return typeof path === "string" &&
      /^tracks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp3|m4a|aac|ogg|wav|flac)$/i.test(path);
  }

  async function loadLibrary() {
    if (libraryLoaded) return;
    if (!client || !account?.getUser?.()) {
      setStatus("library","Sign in to StudyLab to load shared tracks.");
      libraryLoaded = true;
      return;
    }
    setStatus("library","Loading StudyLab tracks…");
    try {
      const result = await client.from(TABLE).select("id,title,artist,storage_path,sort_order,created_at")
        .eq("is_published",true).order("sort_order",{ascending:true}).order("created_at",{ascending:false});
      if (result.error) throw result.error;
      const tracks = Array.isArray(result.data) ? result.data.filter(item => safeTrackPath(item.storage_path)) : [];
      if (!tracks.length) {
        setStatus("library","No StudyLab tracks have been published yet.");
        libraryLoaded = true;
        return;
      }
      libraryList.replaceChildren();
      tracks.forEach(track => {
        const row = make("article","sl-room-music-playlist");
        const copy = make("div","sl-room-music-playlist-copy");
        copy.append(make("strong","",track.title || "Untitled track"),make("small","",track.artist || "StudyLab audio"));
        const play = iconButton("Play","sl-room-music-play",() => playLibraryTrack(track));
        row.append(copy,play);
        libraryList.append(row);
      });
      setStatus("library",tracks.length+" StudyLab track"+(tracks.length===1?"":"s")+" available.","success");
      libraryLoaded = true;
    } catch (error) {
      setStatus("library","StudyLab Library is not available yet. The database migration must be applied first.","error");
    }
  }

  async function playLibraryTrack(track) {
    try {
      const result = await client.storage.from(BUCKET).createSignedUrl(track.storage_path,900);
      if (result.error || !result.data?.signedUrl) throw result.error || new Error("Could not create playback link.");
      if (localObjectUrl) { URL.revokeObjectURL(localObjectUrl); localObjectUrl = ""; }
      audio.src = result.data.signedUrl;
      nowPlaying.textContent = "Now playing: "+(track.title || "StudyLab track");
      await audio.play();
    } catch (_) {
      setStatus("library","Could not play this track. Check your connection and try again.","error");
    }
  }

  fileInput.addEventListener("change",event => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!/^audio\//i.test(file.type || "")) {
      setStatus("library","Choose a supported audio file.","error");
      fileInput.value = "";
      return;
    }
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    localObjectUrl = URL.createObjectURL(file);
    audio.src = localObjectUrl;
    nowPlaying.textContent = "Playing a local file: "+file.name+" · This file stays on your device.";
    audio.play().catch(() => setStatus("library","File selected. Press Play in the audio controls to start it."));
  });

  async function initialize() {
    const url = new URL(location.href);
    callbackProvider = url.searchParams.get("roomMusicConnect") || "";
    if (callbackProvider === "spotify" || callbackProvider === "youtube") {
      try {
        await Promise.resolve(window.StudyLabAccount?.startup).catch(() => false);
        const auth = window.StudyLabAccount?.client?.auth;
        const sessionResult = await auth?.getSession?.();
        let session = sessionResult?.data?.session;
        const expected = sessionStorage.getItem("studylab-room-music-pending-user");
        if (expected && session?.user?.id && expected !== session.user.id) {
          try {
            const previous = JSON.parse(sessionStorage.getItem("studylab-room-music-restore-session") || "null");
            if (previous?.userId === expected && previous.access_token && previous.refresh_token) {
              const restored = await auth.setSession({
                access_token:previous.access_token,
                refresh_token:previous.refresh_token
              });
              if (!restored.error) session = restored.data?.session || session;
            }
          } catch (_) {}
          removeToken(callbackProvider);
          callbackWarning = "That was a different provider account. Your original StudyLab session has been restored; reconnect using the same account that is already linked.";
        } else if (session?.provider_token) {
          storeToken(callbackProvider,session.provider_token);
        } else {
          callbackWarning = "The provider returned without an access token. Check its OAuth configuration and try again.";
        }
        sessionStorage.removeItem("studylab-room-music-pending-user");
        sessionStorage.removeItem("studylab-room-music-pending-provider");
        sessionStorage.removeItem("studylab-room-music-restore-session");
      } catch (_) {}
      url.searchParams.delete("roomMusicConnect");
      history.replaceState(history.state,"",url.pathname+url.search+url.hash);
      openPanel();
      selectTab(callbackProvider);
      await refreshConnections();
      if (callbackWarning) setStatus(callbackProvider,callbackWarning,"error");
    }
    account = window.StudyLabAccount;
    client = account?.client || client;
  }
  spotify.refresh.addEventListener("click",() => loadPlaylists("spotify"));
  youtube.refresh.addEventListener("click",() => loadPlaylists("youtube"));
  window.addEventListener("studylab:account-ready",() => { if (!panel.hidden) void refreshConnections(); });
  window.addEventListener("pagehide",() => {
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    localObjectUrl = "";
  });
  addEventListener("hashchange",() => {});
  selectTab("spotify");
  void initialize();
})();
