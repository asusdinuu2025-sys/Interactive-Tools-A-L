/* StudyLab Home panels: read-only live Study Room ranks + Social drawer launcher. */
(() => {
  "use strict";
  const greetingTime = document.getElementById("homeGreetingTime");
  const updateGreetingTime = () => {
    if (!greetingTime) return;
    const hour = Number(new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Colombo",
      hour: "2-digit",
      hourCycle: "h23"
    }).format(new Date()));
    greetingTime.textContent = hour >= 5 && hour < 12
      ? "Good morning"
      : hour >= 12 && hour < 17
        ? "Good afternoon"
        : hour >= 17 && hour < 22
          ? "Good evening"
          : "Good night";
  };
  updateGreetingTime();
  window.setInterval(updateGreetingTime, 60000);

  document.getElementById("homeGreetingProfile")?.addEventListener("click", async () => {
    const opened = await window.StudyLabProfileView?.open();
    if (!opened) window.StudyLabAuthGateway?.open();
  });

  const utilityRow = document.querySelector(".homepage-utility-row");
  const phoneOverview = document.documentElement?.dataset.slPhone && document.getElementById("home-overview");
  const utilityCards = [...((phoneOverview || utilityRow)?.querySelectorAll("[data-home-card]") || [])];
  const settingsClient = window.StudyLabAccount?.client;
  if (utilityCards.length && settingsClient) {
    let pending = false;
    let lastStatusCheck = 0;
    async function refreshCardVisibility(force = false) {
      if (pending || (!force && Date.now() - lastStatusCheck < 300000)) return;
      pending = true;
      try {
        const { data, error } = await settingsClient.rpc("studylab_platform_status");
        // Keep the current layout on a failed read, including the visible HTML defaults.
        if (error || !Array.isArray(data)) return;
        lastStatusCheck = Date.now();
        const hidden = new Set(data.filter(setting => setting?.enabled === false)
          .map(setting => setting.feature));
        for (const card of utilityCards) card.hidden = hidden.has(card.dataset.homeCard);
        const visibleCount = utilityCards.filter(card => utilityRow.contains(card) && !card.hidden).length;
        utilityRow.style.setProperty("--utility-columns", String(Math.max(1, visibleCount)));
        utilityRow.hidden = visibleCount === 0;
      } catch {
        // A later refresh can recover without flashing previously hidden cards.
      } finally {
        pending = false;
      }
    }
    void refreshCardVisibility();
    window.addEventListener("pageshow", event => {
      if (event.persisted) void refreshCardVisibility();
    });
    window.addEventListener("focus", () => { if (!document.hidden) void refreshCardVisibility(); });
    function refreshVisiblePage() {
      if (!document.hidden) void refreshCardVisibility();
    }
    document.addEventListener("visibilitychange", refreshVisiblePage);
    window.setInterval(refreshVisiblePage, 300000);
  }

  const rankRoot = document.querySelector("[data-home-room-ranks]");
  const occupancyNodes = [...document.querySelectorAll("[data-home-room-occupancy]")];
  const phoneOccupancy = document.querySelector("[data-sl-phone-room-occupancy]");
  const socialButton = document.querySelector("[data-open-home-social]");

  socialButton?.addEventListener("click", () => {
    document.querySelector(".sl-feed-toggle")?.click();
  });

  if (!rankRoot) return;
  const todayName = rankRoot.querySelector("[data-home-rank-today-name]");
  const todayTime = rankRoot.querySelector("[data-home-rank-today-time]");
  const weekName = rankRoot.querySelector("[data-home-rank-week-name]");
  const weekTime = rankRoot.querySelector("[data-home-rank-week-time]");
  const fallbackName = "No ranking recorded yet";

  // Keep Home progress aligned with the server-authoritative Study Room phase.
  // The database remains the source of truth even if this browser was offline.
  let latestHomeRow = null;
  let latestPomodoroState = null;
  let latestDesktopSnapshot = null;
  function homeProgressState() {
    const row = latestHomeRow;
    if (!row?.session_active) return null;
    const user = window.StudyLabAccount?.getUser?.();
    if (!user?.id || user.is_anonymous) return null;
    let targetSeconds = Math.max(0, Number(row.session_target_seconds) || 0);
    let elapsedSeconds = Math.max(0, Number(row.session_elapsed_seconds) || 0) + pendingSeconds(row, 0);
    try {
      if (localStorage.getItem("studylab:study-room-timer-mode:v1") === "pomodoro" && latestPomodoroState && latestPomodoroState.status !== "stopped") {
        const phase = latestPomodoroState.phase;
        const duration = phase === "break" ? 300 : 1500;
        let remaining = duration;
        if (phase === "focus" || phase === "break") {
          const deadline = Date.parse(latestPomodoroState.phase_ends_at || "");
          if (Number.isFinite(deadline)) remaining = Math.max(0, (deadline - Date.now()) / 1000);
        } else if (phase === "focus_paused") {
          remaining = Math.max(0, Number(latestPomodoroState.paused_remaining_seconds) || 0);
        } else if (phase === "complete") {
          remaining = 0;
        }
        targetSeconds = duration;
        elapsedSeconds = Math.max(0, Math.min(duration, duration - remaining));
      }
    } catch (_) {
      // If server phase data is temporarily unavailable, retain normal progress.
    }
    return { userId: user.id, targetSeconds, elapsedSeconds };
  }
  function publishHomeProgress() {
    const progress = homeProgressState();
    if (phoneOverview) {
      window.dispatchEvent(new CustomEvent("studylab:phone-home-progress", { detail: progress }));
    } else if (latestDesktopSnapshot) {
      window.dispatchEvent(new CustomEvent("studylab:desktop-home-snapshot", {
        detail: { ...latestDesktopSnapshot,
          targetSeconds: progress ? progress.targetSeconds : (latestDesktopSnapshot.targetSeconds || 0),
          elapsedSeconds: progress ? progress.elapsedSeconds : (latestDesktopSnapshot.elapsedSeconds || 0) }
      }));
    }
  }
  window.setInterval(publishHomeProgress, 1000);

  const dayKey = date => new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(date);
  const weekStart = date => {
    const [year, month, day] = dayKey(date).split("-").map(Number);
    const monday = new Date(Date.UTC(year, month - 1, day));
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    return monday.toISOString().slice(0, 10);
  };
  const startOfDay = key => new Date(key + "T00:00:00+05:30").getTime();
  const duration = seconds => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    if (total > 0 && total < 60) return "<1m";
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return hours ? hours + "h" + (minutes ? " " + minutes + "m" : "") : minutes + "m";
  };
  function pendingSeconds(row, boundary) {
    const present = Boolean(row?.is_studying && row?.last_heartbeat_at);
    const away = Boolean(row?.session_active && row?.session_presence_state === "away" && row?.last_heartbeat_at);
    if (!present && !away) return 0;
    const heartbeatAt = new Date(row.last_heartbeat_at).getTime();
    if (!Number.isFinite(heartbeatAt)) return 0;
    let elapsed = Math.max(0, Math.floor((Date.now() - Math.max(heartbeatAt, boundary)) / 1000));
    if (away) {
      const base = Math.max(0, Number(row.session_elapsed_seconds) || 0);
      const target = Number(row.session_target_seconds) || 43200;
      elapsed = Math.min(elapsed, Math.max(0, target - base));
    }
    return elapsed;
  }
  function setOccupancy(message) {
    occupancyNodes.forEach(node => { node.textContent = message; });
  }
  function renderOccupancy(rows) {
    // Exactly match the count shown by Live Study Room's renderPeople():
    // studying students with heartbeats, plus active sessions marked Away.
    const present = new Set();
    for (const row of rows || []) {
      if (!row?.user_id) continue;
      const shownInRoom = Boolean(row.is_studying && row.last_heartbeat_at) ||
        Boolean(row.session_active && row.session_presence_state === "away");
      if (shownInRoom) present.add(row.user_id);
    }
    const count = present.size;
    if (phoneOccupancy) phoneOccupancy.textContent = count + " live";
    setOccupancy(count === 0
      ? "Be the first to study"
      : count === 1
        ? "1 student studying now"
        : count + " students studying now");
  }
  function showUnavailable(message) {
    setOccupancy("Live count unavailable");
    if (phoneOccupancy) phoneOccupancy.textContent = "— live";
    [todayName, weekName].forEach(el => { if (el) { el.textContent = message; window.StudyLabNameMark?.decorate(el,null); window.StudyLabProfileView?.bindTarget?.(el.closest(".sl-home-rank-card"),null); } });
    [todayTime, weekTime].forEach(el => { if (el) el.textContent = "Live ranking unavailable right now"; });
    rankRoot.dataset.rankState = "unavailable";
    rankRoot.removeAttribute("aria-busy");
    showPhoneWeeklyRank(0);
    showPhoneRank("[data-sl-phone-daily-rank]",0);
    if (phoneOverview) window.dispatchEvent(new CustomEvent("studylab:phone-home-progress",{detail:null}));
    else window.dispatchEvent(new CustomEvent("studylab:desktop-home-snapshot",{detail:{available:false,occupancy:"Live count unavailable"}}));
  }
  function showPhoneWeeklyRank(position) { showPhoneRank("[data-sl-phone-weekly-rank]",position); }
  function showPhoneRank(selector,position) {
    const value = document.querySelector(selector);
    if (!value) return;
    const user = window.StudyLabAccount?.getUser?.();
    const signedIn = Boolean(user?.id && !user.is_anonymous);
    value.textContent = signedIn && position > 0 ? "#" + position : "-";
    // Keep the placeholder visible to guests; show a personal rank only after sign-in.
    value.parentElement.hidden = false;
  }
  function rankRows(rows, period) {
    const isToday = period === "today";
    const expected = isToday ? dayKey(new Date()) : weekStart(new Date());
    const field = isToday ? "today_seconds" : "week_seconds";
    const bucket = isToday ? "today_date" : "week_start";
    const boundary = startOfDay(expected);
    return (rows || []).map(row => ({
      row,
      score: (row[bucket] === expected ? Number(row[field]) || 0 : 0) +
        ((row.is_studying || row.session_presence_state === "away") ? pendingSeconds(row, boundary) : 0)
    })).filter(item => item.score > 0).sort((a, b) => b.score - a.score);
  }
  function render(rows) {
    renderOccupancy(rows);
    const personalTime = document.querySelector("[data-sl-phone-today]");
    const daily = rankRows(rows, "today");
    const [today] = daily;
    const weekly = rankRows(rows, "week");
    const [week] = weekly;
    if (!phoneOverview) {
      const user=window.StudyLabAccount?.getUser?.();
      const userId=user?.id&&!user.is_anonymous?user.id:null;
      const own=userId&&rows.find(r=>r.user_id===userId);
      const day=dayKey(new Date());
      const ranked=list=>own?[...list].sort((a,b)=>b.score-a.score||
        String(a.row.display_name||"").localeCompare(String(b.row.display_name||""),"en",{sensitivity:"base"})||
        String(a.row.user_id||"").localeCompare(String(b.row.user_id||""))).findIndex(item=>item.row.user_id===userId)+1:0;
      const count=new Set(rows.filter(r=>r?.user_id&&((r.is_studying&&r.last_heartbeat_at)||(r.session_active&&r.session_presence_state==="away"))).map(r=>r.user_id)).size;
      latestDesktopSnapshot = {
        available:true,userId,occupancy:count+(count===1?" student studying now":" students studying now"),
        todaySeconds:own?((own.today_date===day?Number(own.today_seconds)||0:0)+pendingSeconds(own,startOfDay(day))):0,
        dailyRank:ranked(daily),weeklyRank:ranked(weekly),active:Boolean(own?.session_active||own?.is_studying),
        targetSeconds:Number(own?.session_target_seconds)||0,
        elapsedSeconds:Math.max(0,Number(own?.session_elapsed_seconds)||0)+pendingSeconds(own,0)
      };
      latestHomeRow = own || null;
      publishHomeProgress();
    }
    if (personalTime) {
      const user = window.StudyLabAccount?.getUser?.();
      const own = user && !user.is_anonymous && rows.find(row => row.user_id === user.id);
      const day = dayKey(new Date());
      const tracked = own ? (own.today_date === day ? Number(own.today_seconds) || 0 : 0) + pendingSeconds(own, startOfDay(day)) : 0;
      personalTime.textContent = user && !user.is_anonymous ? duration(tracked) : "—";
      latestHomeRow = own || null;
      publishHomeProgress();
      const start = document.querySelector("[data-sl-phone-start]");
      if (start) {
        const running = Boolean(own?.session_active || own?.is_studying);
        start.dataset.sessionActive = String(running);
        start.textContent = running ? "Continue studying" : (start.dataset.idleLabel || "Start studying now");
      }
      if (document.querySelector("[data-sl-phone-weekly-rank]")) {
        // Match the live Study Room's tie order while keeping the existing
        // Home leader cards and withholding a personal rank until it is earned.
        const ownRank = own ? weekly.sort((a, b) => b.score - a.score ||
          String(a.row.display_name || "").localeCompare(String(b.row.display_name || ""), "en", {sensitivity: "base"}) ||
          String(a.row.user_id || "").localeCompare(String(b.row.user_id || "")))
          .findIndex(item => item.row.user_id === user.id) + 1 : 0;
        showPhoneWeeklyRank(ownRank);
        const dailyRank = own ? daily.sort((a,b) => b.score-a.score ||
          String(a.row.display_name||"").localeCompare(String(b.row.display_name||""),"en",{sensitivity:"base"}) ||
          String(a.row.user_id||"").localeCompare(String(b.row.user_id||"")))
          .findIndex(item => item.row.user_id===user.id)+1 : 0;
        showPhoneRank("[data-sl-phone-daily-rank]",dailyRank);
      }
    }
    if (todayName) {
      todayName.textContent = today?.row?.display_name || fallbackName;
      window.StudyLabNameMark?.decorate(todayName, today?.row?.user_id);
      window.StudyLabProfileView?.bindTarget?.(todayName.closest(".sl-home-rank-card"),today?.row?.user_id,today?.row?.display_name);
    }
    if (todayTime) todayTime.textContent = today ? duration(today.score) + " focused today" : "The daily leaderboard updates as students study";
    if (weekName) {
      weekName.textContent = week?.row?.display_name || fallbackName;
      window.StudyLabNameMark?.decorate(weekName, week?.row?.user_id);
      window.StudyLabProfileView?.bindTarget?.(weekName.closest(".sl-home-rank-card"),week?.row?.user_id,week?.row?.display_name);
    }
    if (weekTime) weekTime.textContent = week ? duration(week.score) + " focused this week" : "The weekly leaderboard updates as students study";
    rankRoot.dataset.rankState = "live";
    rankRoot.removeAttribute("aria-busy");
    rankRoot.dataset.updatedAt = new Date().toISOString();
  }

  (async () => {
    try {
      const account = window.StudyLabAccount;
      if (!account?.ready) throw new Error("StudyLab account is not ready");
      await account.ready;
      const client = account.client;
      if (!client) throw new Error("Study Room data client is unavailable");
      const columns = "user_id,display_name,gender,subject,is_studying,session_active,session_started_at,session_elapsed_seconds,session_date,last_heartbeat_at,today_seconds,today_date,week_seconds,week_start,updated_at,session_expired_at,session_presence_state,session_target_seconds,session_target_reached_at,session_away_since_at,session_away_pending_seconds";
      let refreshing = false;
      let pomodoroRefreshing = false;
      const refreshPomodoro = async () => {
        let selectedMode = "target";
        try { selectedMode = localStorage.getItem("studylab:study-room-timer-mode:v1") || "target"; } catch (_) {}
        if (pomodoroRefreshing || selectedMode !== "pomodoro") return;
        pomodoroRefreshing = true;
        try {
          const {data,error} = await client.rpc("study_room_pomodoro_state");
          if (!error && data && typeof data === "object") {
            latestPomodoroState = data;
            publishHomeProgress();
          }
        } catch (error) {
          console.warn("Could not refresh Home Pomodoro phase", error);
        } finally {
          pomodoroRefreshing = false;
        }
      };
      const refresh = async () => {
        if (refreshing) return;
        refreshing = true;
        try {
          const { data, error } = await client.from("study_room_live").select(columns);
          if (error) throw error;
          render(data || []);
        } catch (error) {
          console.warn("Could not refresh Home Study Room rankings", error);
          showUnavailable("Live ranking unavailable right now");
        } finally {
          refreshing = false;
        }
      };
      window.StudyLabPullRefresh?.register('home',refresh,target=>document.documentElement.dataset.slPhoneView==='home'||(!document.documentElement.hasAttribute('data-sl-phone')&&!target?.closest?.('.sl-feed-panel[aria-hidden="false"]')));
      await refresh();
      await refreshPomodoro();
      try {
        let signalSupported = false;
        try {
          const capability = await client.from("study_room_change_signals").select("user_id").limit(1);
          signalSupported = !capability.error;
        } catch (_) {}
        const channel = client.channel("home-study-room-leaderboard");
        channel.on("postgres_changes", signalSupported
          ? { event: "*", schema: "public", table: "study_room_change_signals" }
          : { event: "*", schema: "public", table: "study_room_members" }, refresh);
        channel.subscribe();
      } catch (error) {
        console.warn("Home leaderboard realtime subscription unavailable", error);
      }
      window.setInterval(() => {
        if (!document.hidden && rankRoot && rankRoot.getClientRects().length) void refresh();
      }, 240000);
      window.setInterval(() => {
        if (!document.hidden) void refreshPomodoro();
      }, 60000);
      window.addEventListener("focus", refreshPomodoro);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refreshPomodoro();
      });
    } catch (error) {
      console.warn("Home Study Room rankings could not start", error);
      showUnavailable("Live ranking unavailable right now");
    }
  })();
})();
