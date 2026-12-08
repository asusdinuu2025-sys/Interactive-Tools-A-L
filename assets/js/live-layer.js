/* =========================================================
   STUDY LAB — LIVE LAYER
   Shared Supabase client + Realtime presence.
   The countdown works without any external service.
   ========================================================= */

(function () {
  "use strict";

  const liveRoot = document.querySelector("[data-live-layer]");
  const onlineNumber = liveRoot?.querySelector("[data-live-online]");
  const liveStatus = liveRoot?.querySelector("[data-live-status]");
  const countdownYear = liveRoot?.querySelector("[data-cd-year]");
  const batches=window.StudyLabBatches;
  let profileYear="", calendarDay="";
  const activeBatches=()=>batches?batches.active():Array.from(countdownYear?.options||[]).filter(o=>/^\d{4}$/.test(o.value)).map(o=>({year:Number(o.value),exam_date:o.value+"-08-01",date_overridden:false}));
  let countdownTarget = liveRoot?.dataset.countdownTarget;
  let yearPickedManually = false;

  const countdown = {
    days: liveRoot?.querySelector("[data-cd-days]"),
    hours: liveRoot?.querySelector("[data-cd-hours]"),
    minutes: liveRoot?.querySelector("[data-cd-minutes]"),
    seconds: liveRoot?.querySelector("[data-cd-seconds]")
  };

  function updateCountdown() {
    if (!countdownTarget) return;

    const target = new Date(countdownTarget).getTime();
    if (!Number.isFinite(target)) return;

    const diff = target - Date.now();
    const remaining = Math.max(0, diff);
    const totalSeconds = Math.floor(remaining / 1000);

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (countdown.days) countdown.days.textContent = String(days);
    if (countdown.hours) countdown.hours.textContent = String(hours).padStart(2, "0");
    if (countdown.minutes) countdown.minutes.textContent = String(minutes).padStart(2, "0");
    if (countdown.seconds) countdown.seconds.textContent = String(seconds).padStart(2, "0");

    const note = liveRoot?.querySelector("[data-countdown-note]");
    if (note) note.textContent = diff <= 0
      ? "A/L " + (countdownYear?.value || "") + " countdown target reached."
      : "";
  }

  function setCountdownYear(year) {
    if(!countdownYear)return;
    const rows=activeBatches(), row=rows.find(b=>String(b.year)===String(year))||rows[0];
    if(batches)batches.selectOptions(countdownYear,"",false,row?String(row.year):"");
    countdownTarget=row?row.exam_date+"T00:00:00+05:30":null;
    if(liveRoot)liveRoot.dataset.countdownTarget=countdownTarget||"";
    if(row){
      countdownYear.value=String(row.year);
      countdownYear.title=(row.date_overridden?"Admin-set exam date: ":"Planning target (not an official exam date): ")+row.exam_date;
      updateCountdown();
    }else{
      countdownYear.title="No active exam batch";
      for(const node of Object.values(countdown))if(node)node.textContent="—";
      const note=liveRoot?.querySelector("[data-countdown-note]");if(note)note.textContent="No active A/L batch.";
    }
  }

  countdownYear?.addEventListener("change", () => {
    yearPickedManually = true;
    setCountdownYear(countdownYear.value);
  });
  // Profile defaults are loaded from the existing account service.
  // Choose the profile batch when active, otherwise the next active batch.
  async function syncYearFromProfile() {
    const account = window.StudyLabAccount;
    if (!account?.ready || !account?.getProfile) return;
    try {
      await account.ready;
      const profile = await account.getProfile();
      profileYear=String(profile?.exam_year||"");
      if(batches&&countdownYear)await batches.refresh(account.client);
      if (!yearPickedManually) setCountdownYear(profileYear);
    } catch (error) {
      console.warn("StudyLab countdown profile year unavailable:", error);
    }
  }
  window.addEventListener("studylab-profile-updated", event => {
    yearPickedManually = false;
    profileYear=String(event.detail?.exam_year||"");
    setCountdownYear(profileYear);
  });
  setCountdownYear("");
  if(batches&&countdownYear){
    calendarDay=batches.localDate();
    window.addEventListener("studylab-batches-updated",()=>setCountdownYear(yearPickedManually?countdownYear.value:profileYear));
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)void batches.refresh(window.StudyLabAccount?.client);});
  }
  void syncYearFromProfile();
  window.setInterval(() => {
    if (document.documentElement.dataset.slPhone && !countdown.seconds?.getClientRects().length) return;
    if(batches&&countdownYear&&batches.localDate()!==calendarDay){
      calendarDay=batches.localDate();setCountdownYear(yearPickedManually?countdownYear.value:profileYear);
      void batches.refresh(window.StudyLabAccount?.client,true);
    }
    updateCountdown();
  }, 1000);
  if(batches&&countdownYear)window.setInterval(()=>{if(!document.hidden)void batches.refresh(window.StudyLabAccount?.client);},300000);

  function showLiveMessage(message) {
    if (liveStatus) liveStatus.textContent = message;
  }

  function setOnlineCount(count) {
    if (!onlineNumber) return;

    if (!Number.isFinite(count)) {
      onlineNumber.textContent = "—";
      liveRoot?.classList.remove("is-low", "is-live");
      return;
    }

    const safeCount = Math.max(0, Math.floor(count));
    onlineNumber.textContent = safeCount.toLocaleString();
    liveRoot?.classList.toggle("is-low", safeCount < 2);
    liveRoot?.classList.toggle("is-live", safeCount >= 2);
  }

  async function startPresence() {
    try {
      const account = window.StudyLabAccount;
      if (!account?.ready) throw new Error("StudyLab account unavailable.");

      await account.ready;

      const client = account.client;
      const user = account.getUser?.();

      if (
        !client ||
        !user?.id ||
        !window.supabase ||
        typeof window.supabase.createClient !== "function"
      ) {
        throw new Error("Supabase client unavailable.");
      }

      const sessionKey =
        sessionStorage.getItem("studylab_live_session") ||
        (window.crypto && crypto.randomUUID
          ? crypto.randomUUID()
          : "guest-" + Date.now() + "-" + Math.random().toString(36).slice(2));

      sessionStorage.setItem("studylab_live_session", sessionKey);

      const channel = client.channel("studylab-live", {
        config: {
          presence: {
            key: sessionKey
          }
        }
      });

      function refreshPresence() {
        const state = channel.presenceState();
        const userIds = new Set();

        Object.values(state).forEach(entries => {
          (entries || []).forEach(entry => {
            if (entry?.user_id) userIds.add(entry.user_id);
          });
        });

        const count = userIds.size || Object.keys(state).length;
        setOnlineCount(count);
        showLiveMessage(
          count === 1
            ? "1 student currently online"
            : count + " students currently online"
        );
      }

      channel
        .on("presence", { event: "sync" }, refreshPresence)
        .subscribe(async status => {
          if (status === "SUBSCRIBED") {
            await channel.track({
              user_id: user.id,
              page: location.pathname,
              device_type: window.StudyLabWorkspace?.deviceType(navigator)||"unknown",
              online_at: new Date().toISOString()
            });
            refreshPresence();
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setOnlineCount(NaN);
            showLiveMessage("Live connection unavailable right now.");
          }
        });

      window.addEventListener("pagehide", () => {
        channel.untrack().catch(() => {});
      });
    } catch (error) {
      console.warn("StudyLab Live:", error);
      setOnlineCount(NaN);
      showLiveMessage("Live connection unavailable right now.");
    }
  }

  startPresence();
})();
