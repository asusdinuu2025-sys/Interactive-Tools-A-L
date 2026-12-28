/* StudyLab shared Study Room. Requires Supabase URL/key and anonymous sign-in enabled. */
(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.STUDYLAB_SUPABASE_URL && window.STUDYLAB_SUPABASE_ANON_KEY;
  const notice = $('roomNotice');
  const liveLabel = $('roomLiveLabel');
  const activeCount = $('activeCount');
  const weeklyHours = $('weeklyHours');
  const yourRank = $('yourRank');
  const status = $('yourStatus');
  const subject = $('studySubject');
  const targetHours = $('legacyTargetHours');
  const targetMinutes = $('legacyTargetMinutes');
  const targetHint = $('targetTimeHint');
  const timer = $('sessionTimer');
  const label = $('sessionLabel');
  const panel = $('sessionPanel');
  const join = $('joinStudy');
  const pause = $('pauseStudy');
  const leave = $('leaveStudy');
  const todayTotal = $('todayTotal');
  const goalBar = $('goalProgressBar');
  const goalText = $('goalProgressText');
  const people = $('peopleGrid');
  const peerXpStats = new Map();
  window.addEventListener('studylab:xp-changed', event => {
    const changedId = String(event.detail?.id || '');
    if (changedId) peerXpStats.delete(changedId);
  });
  const board = $('leaderboardList');
  const dailyTab = $('dailyBoardTab');
  const weeklyTab = $('weeklyBoardTab');
  let client, userId = null, member = null, rows = [], heartbeatInterval = null, uiInterval = null, rankRefreshInterval = null;
  let pomodoroState = null, pomodoroRefreshInterval = null, pomodoroRefreshPromise = null;
  let heartbeatRetryTimer = null, heartbeatPromise = null, presenceController = null, hadActiveSession = false, sessionAction = null;
  let lastFullSyncAt = 0, fullSyncTimer = null;

  let accessToken = null;

  function sendUnloadPresenceAway(transitionAt) {
    let url = String(window.STUDYLAB_SUPABASE_URL || "");
    while (url.endsWith("/")) url = url.slice(0, -1);
    const apiKey = window.STUDYLAB_SUPABASE_ANON_KEY;
    if (!url || !apiKey || !accessToken) return;
    try {
      window.fetch(url + "/rest/v1/rpc/study_room_presence_at", {
        method: "POST",
        headers: {
          apikey: apiKey,
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ p_is_present: false, p_transition_at: new Date(transitionAt || Date.now()).toISOString() }),
        keepalive: true,
        credentials: "omit"
      }).catch(error => console.warn("Study Room unload presence request failed", error));
    } catch (error) {
      console.warn("Could not send Study Room unload presence request", error);
    }
  }

  function startRoomPresenceLifecycle() {
    if (presenceController || !window.StudyRoomPresence) return;
    presenceController = window.StudyRoomPresence.start({
      userId,
      onPresenceChange: async (present, changedAt) => {
        if (!client || !userId) return;
        await callRpc("study_room_presence_at", { p_is_present: present, p_transition_at: new Date(changedAt || Date.now()).toISOString() });
        await refreshOwnRow();
      },
      onPulse: heartbeat,
      onUnloadAway: sendUnloadPresenceAway
    });
    window.StudyRoomPresenceController = presenceController;
  }

  let selectedBoard = 'daily';
  let rankScope='island', batchMembers=null, batchYear="", batchMessage="", batchSerial=0, batchLoading=false, batchOwner=null;
  const islandTab=$('islandBoardTab'),batchTab=$('batchBoardTab'),batchStatus=$('slRoomBatchStatus');
  function setRankScope(scope){
    if(scope===rankScope)return;
    rankScope=scope;batchSerial++;batchLoading=false;batchMembers=null;batchYear="";batchMessage="";
    for(const [button,on] of [[islandTab,scope==='island'],[batchTab,scope==='batch']]){
      button?.classList.toggle('active',on);button?.setAttribute('aria-pressed',String(on));
    }
    if(scope==='batch'){batchMessage='Loading your batch rankings…';void refreshBatchMembers();}
    renderBoard();
    window.dispatchEvent(new CustomEvent('studylab:rank-scope',{detail:{scope}}));
  }
  async function refreshBatchMembers(){
    if(rankScope!=='batch'||!client||batchLoading)return;
    const serial=++batchSerial,owner=userId;
    batchLoading=true;
    try{
      const {data,error}=await client.rpc('studylab_own_batch_room_members');
      if(error)throw error;
      if(serial!==batchSerial||rankScope!=='batch'||owner!==userId)return;
      batchOwner=owner;batchYear=String(data?.year||"");
      batchMembers=new Set(Array.isArray(data?.members)?data.members.map(String):[]);
      batchMessage=batchYear?batchYear+' A/L batch · Your batch only':'Batch rankings require an active A/L exam year.';
    }catch(_){
      if(serial!==batchSerial||rankScope!=='batch')return;
      batchMembers=null;batchYear="";batchMessage='Batch rankings are temporarily unavailable.';
    }finally{
      if(serial===batchSerial){batchLoading=false;renderBoard();}
    }
  }
  islandTab?.addEventListener('click',()=>setRankScope('island'));
  batchTab?.addEventListener('click',()=>setRankScope('batch'));
  window.addEventListener('studylab-profile-updated',()=>{
    if(rankScope!=='batch')return;
    batchSerial++;batchLoading=false;batchMembers=null;batchMessage='Refreshing your batch…';renderBoard();void refreshBatchMembers();
  });
  let dailyRank = null;
  const dayKey = date => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
  const weekStart = date => {
    const [year, month, day] = dayKey(date).split('-').map(Number);
    const d = new Date(Date.UTC(year, month - 1, day));
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  const fmt = seconds => {
    seconds = Math.max(0, Math.floor(seconds || 0));
    return [Math.floor(seconds/3600), Math.floor(seconds%3600/60), seconds%60]
      .map(n => String(n).padStart(2,'0')).join(':');
  };
  const compact = seconds => fmt(seconds);
  const profileDuration = seconds => { const total=Math.max(0,Math.floor(Number(seconds)||0)); const hours=Math.floor(total/3600), minutes=Math.floor(total%3600/60); return hours ? hours+"h"+(minutes ? " "+minutes+"m" : "") : minutes+"m"; };
  const startOfDay = key => new Date(key + 'T00:00:00+05:30').getTime();
  // Present sessions may exceed their target; away sessions are capped server-side at the selected target.
  function heartbeatIsFresh(row) {
    return Boolean(row?.is_studying && row.last_heartbeat_at);
  }
  function pendingSeconds(row, boundary) {
    const present = heartbeatIsFresh(row);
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
  function isProfileComplete(p) {
    const phoneDigits = String(p?.phone || "").replace(/\D/g, "");
    return Boolean(p?.profile_completed_at && p?.display_name &&
      !/^Student\d{4}$/.test(String(p.display_name)) &&
      String(p?.school || "").trim().length >= 2 &&
      phoneDigits.length >= 9 && phoneDigits.length <= 12 &&
      p?.exam_year && p?.study_stream &&
      ["male", "female"].includes(p?.gender));
  }
  function setGenderIcon(element, gender) {
    if (!element) return;
    const kind = gender === "female" ? "female" : "male";
    element.classList.add("room-avatar-gender", "room-avatar-" + kind);
    element.setAttribute("aria-label", kind + " profile icon");
    element.style.setProperty('--slr-gender-neon', kind === "female" ? '#ff4fa3' : '#39a8ff');
    element.style.setProperty('color', kind === "female" ? '#ff4fa3' : '#39a8ff', 'important');
    element.innerHTML = window.StudyLabAvatarIcon.markup(gender);
  }
  function say(text, isError = false) {
    notice.textContent = text;
    notice.removeAttribute('data-sl-phone-room-connected');
    notice.style.borderColor = isError ? 'rgba(255,105,105,.35)' : '';
    notice.style.color = isError ? '#ef4444' : '';
  }
  function selectedTargetSeconds() {
    const hoursValue = targetHours?.value;
    const minutesValue = targetMinutes?.value;
    if (hoursValue === "" || minutesValue === "" || hoursValue == null || minutesValue == null) return null;
    const hours = Number(hoursValue);
    const minutes = Number(minutesValue);
    if (!Number.isInteger(hours) || !Number.isInteger(minutes) ||
        hours < 0 || hours > 10 || minutes < 0 || minutes > 59) return null;
    const total = (hours * 60 + minutes) * 60;
    return total >= 60 && total <= 39540 ? total : null;
  }

  function refreshPersonalHistory() {
    try {
      const task = window.StudyRoomHistory?.refresh?.();
      if (task?.catch) task.catch(error => console.warn('Study Room history refresh failed', error));
    } catch (error) {
      console.warn('Could not request saved Study Room history', error);
    }
  }

  function clearTargetError() {
    [targetHours, targetMinutes].forEach(input => {
      if (!input) return;
      input.removeAttribute("aria-invalid");
      input.classList.remove("room-subject-required");
      input.style.removeProperty("border-color");
      input.style.removeProperty("box-shadow");
      input.style.removeProperty("color");
    });
    if (targetHint) targetHint.textContent = "Choose a target from 1 minute up to 10 hours 59 minutes.";
  }

  function showTargetError() {
    [targetHours, targetMinutes].forEach(input => {
      if (!input) return;
      input.setAttribute("aria-invalid", "true");
      input.style.setProperty("border-color", "#ef4444", "important");
      input.style.setProperty("box-shadow", "0 0 0 3px rgba(239,68,68,.18)", "important");
      input.style.setProperty("color", "#ef4444", "important");
    });
    if (targetHint) targetHint.textContent = "Please select a target time.";
    say("Please select a target time.", true);
    const invalidTarget=targetHours?.value === "" ? targetHours : targetMinutes;
    invalidTarget?.focus();
    window.StudyLabDeviceFeedback?.errorFeedback(invalidTarget);
  }

  function updatePersonal() {
    const today = dayKey(new Date());
    const todaySeconds = member && member.today_date === today ? Number(member.today_seconds) || 0 : 0;
    const pendingToday = pendingSeconds(member, startOfDay(today));
    todayTotal.textContent = "Today: " + fmt(todaySeconds + pendingToday);

    const savedSessionSeconds = member && (member.session_active || member.is_studying)
      ? Math.max(0, Number(member.session_elapsed_seconds) || 0) : 0;
    const liveSessionSeconds = pendingSeconds(member, 0);
    const elapsed = savedSessionSeconds + liveSessionSeconds;
    const target = member && (member.session_active || member.is_studying)
      ? Number(member.session_target_seconds) || 0
      : (selectedTargetSeconds() || 0);
    const percent = target > 0 ? Math.min(100, Math.round(elapsed / target * 100)) : 0;
    goalBar.style.width = percent + "%";
    goalText.textContent = target > 0
      ? (percent >= 100 ? "Target reached" : percent + "% of target")
      : "Choose a target time";
    timer.textContent = fmt(elapsed);
    emitTimerState();
  }

  function updateSessionUI(row) {
    // Inactive database rows retain the last subject. Do not pre-select it
    // for a new study session just because it was used yesterday.
    // Retain a removed subject only while its existing server session is active.
    const legacySubject = subject.querySelector('option[data-legacy-subject="true"]');
    if (legacySubject && (!row?.session_active || legacySubject.value !== row.subject)) {
      legacySubject.remove();
    }
    if (row?.session_active && row?.subject) {
      if (![...subject.options].some(option => option.value === row.subject)) {
        const option = new Option(row.subject, row.subject);
        option.hidden = true;
        option.dataset.legacySubject = "true";
        subject.append(option);
      }
      subject.value = row.subject;
    }
    const isRunning = Boolean(row?.is_studying);
    const isAway = Boolean(row?.session_active && row?.session_presence_state === "away");
    const hasSession = Boolean(row?.session_active);
    // Start begins a NEW session. Once paused, Pause becomes Continue.
    // Away sessions stay locked until presence is reconciled by the server.
    join.disabled = hasSession || isRunning || isAway || Boolean(sessionAction);
    pause.disabled = !hasSession || isAway || Boolean(sessionAction);
    leave.disabled = !hasSession || Boolean(sessionAction);
    targetHours.disabled = hasSession;
    targetMinutes.disabled = hasSession;
    if (hasSession && Number(row?.session_target_seconds) > 0) {
      const targetMinutesTotal = Math.floor(Number(row.session_target_seconds) / 60);
      const hoursValue = String(Math.floor(targetMinutesTotal / 60));
      const legacyOption = targetHours.querySelector('option[data-legacy-target="true"]');
      if (Number(hoursValue) > 10) {
        const option = legacyOption || document.createElement("option");
        option.value = hoursValue;
        option.textContent = hoursValue + " (existing session)";
        option.disabled = true;
        option.dataset.legacyTarget = "true";
        if (!legacyOption) targetHours.append(option);
      } else if (legacyOption) {
        legacyOption.remove();
      }
      targetHours.value = hoursValue;
      targetMinutes.value = String(targetMinutesTotal % 60);
      clearTargetError();
    } else if (!hasSession && hadActiveSession) {
      subject.value = '';
      targetHours.value = "";
      targetMinutes.value = "";
      targetHours.querySelector('option[data-legacy-target="true"]')?.remove();
    }
    hadActiveSession = hasSession;
    join.textContent = sessionAction === 'start' ? "Starting…" :
      document.documentElement.hasAttribute('data-sl-phone') ? "Start studying" : "Start";
    pause.textContent = sessionAction === 'continue' ? "Continuing…" :
      sessionAction === 'pause' ? "Pausing…" :
      hasSession && !isRunning && !isAway ? "Continue" : "Pause";
    leave.textContent = "End";
    status.textContent = isAway ? "Away" : isRunning ? "Studying" : hasSession ? "Paused" : "Not studying";
    panel.classList.toggle("is-studying", isRunning);
    if (document.documentElement.hasAttribute('data-sl-phone')) {
      label.toggleAttribute('data-sl-phone-idle', !hasSession);
    }
    label.textContent = isAway
      ? "Away · timer continues until the selected target, then pauses"
      : isRunning
        ? "Studying " + (row?.subject || subject.value) + " · session in progress"
        : row?.session_target_reached_at && hasSession
          ? "Target reached · paused · resume before midnight to confirm away time"
          : hasSession ? "Paused · press Continue to resume" : "Not studying · select a subject and target to begin";
    liveLabel.textContent = "Live shared room";
    window.StudyRoomSubjectPicker?.sync?.();
    emitTimerState();
  }

  // Shared daily/weekly score calculation. Stable ties avoid a rank marker that
  // randomly jumps between accounts with the same number of seconds.
  function rankedRoomRows(period) {
    const daily = period === 'daily';
    const expected = daily ? dayKey(new Date()) : weekStart(new Date());
    const dateField = daily ? 'today_date' : 'week_start';
    const secondsField = daily ? 'today_seconds' : 'week_seconds';
    const boundary = startOfDay(expected);
    return rows.map(r => ({
      ...r,
      score: (r[dateField] === expected ? Math.max(0, Number(r[secondsField]) || 0) : 0) +
        pendingSeconds(r, boundary)
    })).sort((a, b) => b.score - a.score ||
      String(a.display_name || '').localeCompare(String(b.display_name || ''), 'en', {sensitivity:'base'}) ||
      String(a.user_id || '').localeCompare(String(b.user_id || '')));
  }
  // One decoration for attendance and the active leaderboard scope. It lives
  // on the avatar itself, not inside the portrait which can be replaced async.
  function updateMetalRank(avatar, position, score, period) {
    const eligible = Number.isInteger(position) && position >= 1 && position <= 3 && Number(score) > 0;
    avatar.classList.toggle('slr-metal-rank-avatar', eligible);
    if (eligible) {
      const metal = ['gold','silver','bronze'][position-1];
      if (avatar.dataset.slrMedal !== metal) avatar.dataset.slrMedal = metal;
      if (avatar.dataset.slrRank !== '#' + position) avatar.dataset.slrRank = '#' + position;
      const title = period + ' rank #' + position + ' · ' + metal;
      avatar.setAttribute('aria-label', title);
      avatar.title = title;
    } else {
      delete avatar.dataset.slrMedal;
      delete avatar.dataset.slrRank;
      avatar.setAttribute('aria-label', 'Student profile icon');
      avatar.removeAttribute('title');
    }
    return eligible;
  }
  function setLiveText(node, value) {
    const label = String(value ?? '');
    if (!node) return;
    const rankName = node.matches('.room-rank-info strong');
    const phoneRankName = rankName && document.documentElement.hasAttribute('data-sl-phone');
    if (phoneRankName || node.matches('.room-person-card-name')) {
      const className = phoneRankName ? 'sl-phone-rank-name' : 'sl-plus-name-text';
      let text = node.querySelector(':scope > .' + className);
      if (!text) {
        for (const child of [...node.childNodes]) if (child.nodeType === 3) child.remove();
        text = document.createElement('span');
        text.className = className;
        node.prepend(text);
      }
      if (text.textContent !== label) text.textContent = label;
      return;
    }
    if (rankName) {
      const text = [...node.childNodes].find(child => child.nodeType === 3);
      if (!text) node.prepend(document.createTextNode(label));
      else if (text.nodeValue !== label) text.nodeValue = label;
      return;
    }
    if (node.textContent !== label) node.textContent = label;
  }
  window.addEventListener("studylab:follow-error", event => {
    say(event.detail?.message || "Could not update following. Please retry.", true);
  });
  // Loading placeholders contain no student data, rank or invented study time.
  function showRoomSkeletons(host, kind) {
    if (!host || host.querySelector('[data-sl-room-skeleton]')) return;
    host.setAttribute('aria-busy','true');
    const markup = kind === 'attendance'
      ? '<article class="room-person-card sl-room-skeleton" data-sl-room-skeleton aria-hidden="true"><div class="sl-sk-head"><i class="sl-sk-avatar"></i><i class="sl-sk-line sl-sk-short"></i></div><i class="sl-sk-line"></i><i class="sl-sk-line sl-sk-short"></i><i class="sl-sk-line sl-sk-time"></i></article>'
      : '<div class="room-rank sl-room-skeleton" data-sl-room-skeleton aria-hidden="true"><i class="sl-sk-avatar"></i><div class="sl-sk-copy"><i class="sl-sk-line"></i><i class="sl-sk-line sl-sk-short"></i></div><i class="sl-sk-line sl-sk-time"></i></div>';
    host.innerHTML = markup.repeat(kind === 'attendance' ? 2 : 4);
    const status = document.createElement('span');
    status.className = 'sl-sk-screen-reader';
    status.setAttribute('data-sl-room-skeleton','');
    status.setAttribute('role','status');
    status.textContent = kind === 'attendance' ? 'Loading live attendance' : 'Loading study rankings';
    host.append(status);
  }
  function clearRoomSkeletons(host) {
    if (!host) return;
    host.querySelectorAll('[data-sl-room-skeleton]').forEach(node=>node.remove());
    host.removeAttribute('aria-busy');
  }
  function illustrateRoomEmpty(node, kind, text) {
    node.classList.add('sl-room-empty-illustrated');
    if(!node.querySelector('svg')){
      node.innerHTML=kind==='ranks'
        ? '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 7h16v10a8 8 0 0 1-16 0zM16 10H9v5a8 8 0 0 0 8 8M32 10h7v5a8 8 0 0 1-8 8M24 25v10m-9 5h18m-15-5h12"/></svg><span></span>'
        : '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 10h12q6 0 6 6v24q0-6-6-6H6zM42 10H30q-6 0-6 6v24q0-6 6-6h12zM12 18h6m-6 6h6m12-6h6m-6 6h6"/></svg><span></span>';
    }
    setLiveText(node.querySelector('span'),text);
  }
  function renderPeople() {
    clearRoomSkeletons(people);
    const active = rows.filter(r => heartbeatIsFresh(r) ||
      (r?.session_active && r?.session_presence_state === 'away'));
    setLiveText(activeCount, active.length);
    const own = rows.find(r => r.user_id === userId) || member;
    const rankedWeek = rankedRoomRows('weekly');
    const ownRank = rankedWeek.findIndex(r => r.user_id === userId);
    setLiveText(yourRank, ownRank < 0 ? '—' : '#' + (ownRank + 1));
    yourRank.title = ownRank >= 0
      ? 'Ranked by total study time this week among Study Room members'
      : 'Your rank appears after your Study Room record is available';
    const currentWeek = weekStart(new Date());
    const thisWeek = own && own.week_start === currentWeek ? Number(own.week_seconds) || 0 : 0;
    setLiveText(weeklyHours, profileDuration(thisWeek + pendingSeconds(own, startOfDay(currentWeek))));

    const today = dayKey(new Date()), boundary = startOfDay(today);
    const rankedToday = rankedRoomRows('daily');
    const dailyPositions = new Map(rankedToday.map((r, i) => [String(r.user_id), i + 1]));
    if (document.documentElement.hasAttribute('data-sl-phone')) {
      const position = dailyPositions.get(String(userId));
      dailyRank = rankedToday[position - 1]?.score > 0 ? position : null;
    }
    if (active.length === 0) {
      let empty = people.querySelector('.room-empty');
      if (!empty || people.children.length !== 1) {
        empty = document.createElement('p');
        empty.className = 'room-empty';
        people.replaceChildren(empty);
      }
      illustrateRoomEmpty(empty,'attendance','No one is studying right now. Be the first to start.');
      const count = document.getElementById('liveAttendanceCount'); if (count) count.textContent = '0 active peers · scroll inside';
      return;
    }
    people.querySelector('.room-empty')?.remove();
    const existing = new Map([...people.querySelectorAll('.room-person-card[data-user-id]')]
      .map(card => [card.dataset.userId, card]));
    const visible = new Set();
    active.sort((a,b) =>
      String(a.display_name || '').localeCompare(String(b.display_name || ''), 'en', {sensitivity:'base'}) ||
      String(a.user_id || '').localeCompare(String(b.user_id || '')));
    active.forEach((r, index) => {
      const id = String(r.user_id);
      visible.add(id);
      let card = existing.get(id);
      if (!card) {
        card = document.createElement('article');
        card.className = 'sl-card p-3.5 flex flex-col justify-between gap-3 room-person-card';
        card.dataset.userId = id;
        card.innerHTML = "<div class='flex items-start justify-between gap-2'><div class='flex items-center gap-2.5 min-w-0'><div class='relative shrink-0'><div class='room-avatar w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white'></div><span class='room-person-status-dot absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2' style='background:var(--success);border-color:var(--bg-base)'></span></div><div class='min-w-0'><div class='room-person-card-name text-[13px] font-bold truncate'></div><div class='room-person-card-subject text-[11px] truncate' style='color:var(--muted)'></div><div class='room-person-follow-slot'></div></div></div><span class='room-person-card-rank px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0' style='background:var(--card-hover);color:var(--muted)'></span></div><div class='flex items-center justify-between pt-2 border-t' style='border-color:var(--border)'><div class='flex items-center gap-1.5 text-[10.5px]'><span class='room-person-level px-1.5 py-0.5 rounded font-semibold' style='background:var(--accent-soft);color:var(--accent)'>Lv. —</span><span class='room-person-xp' style='color:var(--muted)'>XP unavailable</span></div><div class='room-person-card-time text-[14px] font-extrabold tabular-nums'></div></div>";
        const nameTrigger=card.querySelector(".room-person-card-name");
        nameTrigger.classList.add("slr-profile-name-trigger");
        nameTrigger.setAttribute("role","button");
        nameTrigger.tabIndex=0;
        const showRoomProfile=()=>window.StudyLabProfileView?.open({userId:id});
        nameTrigger.addEventListener("click",showRoomProfile);
        nameTrigger.addEventListener("keydown",event=>{
          if(event.key==="Enter"||event.key===" "){
            event.preventDefault();
            showRoomProfile();
          }
        });
        const avatar = card.querySelector('.room-avatar');
        avatar.classList.add('slr-neon-avatar');
      }
      // Small translucent follow button is independent of timer/ranking UI.
      // Never add one to your own card or create duplicates on live refresh.
      if (id !== userId && !card.querySelector('.sl-follow-btn')) {
        const followButton = window.StudyLabFollow?.makeButton(id,{compact:true,followOnly:true});
        if (followButton) card.querySelector('.room-person-follow-slot')?.append(followButton);
      }
      const avatar = card.querySelector('.room-avatar');
      const gender = r.gender === 'female' ? 'female' : 'male';
      const gradients = [['#2563eb','#7c3aed'],['#0ea5e9','#6366f1'],['#db2777','#9333ea'],['#10b981','#0d9488']];
      const gradient = gradients[index % gradients.length];
      avatar.style.background = 'linear-gradient(135deg,' + gradient[0] + ',' + gradient[1] + ')';
      const statusDot = card.querySelector('.room-person-status-dot');
      if (statusDot) statusDot.style.background = (r.session_presence_state === 'away' || r.is_studying === false) ? 'var(--warning)' : 'var(--success)';
      if (avatar.dataset.gender !== gender) {
        avatar.classList.remove('room-avatar-female','room-avatar-male');
        setGenderIcon(avatar, r.gender);
        avatar.dataset.gender = gender;
      }
      window.StudyLabAvatar?.decorate(avatar,id);
      const number = dailyPositions.get(id);
      const hasMetalRank = updateMetalRank(avatar, number, rankedToday[number-1]?.score, 'Daily');
      if (!hasMetalRank) avatar.title = r.session_presence_state === 'away'
        ? 'Away · timer continues to target' : 'Studying now';
      const badge = card.querySelector('.room-person-card-rank');
      setLiveText(badge, number ? '#' + number : '—');
      if (number === 1) {
        badge.style.background = 'rgba(245, 158, 11, 0.16)';
        badge.style.color = '#f59e0b';
      } else {
        badge.style.background = 'var(--card-hover)';
        badge.style.color = 'var(--muted)';
      }
      badge.toggleAttribute('data-slr-rank-replaced', hasMetalRank);
      badge.setAttribute('aria-label', number ? 'Daily rank number ' + number : 'No daily rank');
      card.setAttribute('aria-label', (r.display_name || 'Student') + (r.session_presence_state === 'away' ? ' · paused or idle' : ' · studying now'));
      window.StudyLabProfileView?.bindTarget?.(card,id,r.display_name,{keyboard:false});
      const liveName = card.querySelector('.room-person-card-name');
      setLiveText(liveName, r.display_name || 'Student');
      liveName.setAttribute('aria-label','View profile of '+(r.display_name||'Student'));
      liveName.title=r.display_name||'Student';
      window.StudyLabNameMark?.decorate(liveName, id);
      setLiveText(card.querySelector('.room-person-card-subject'), r.subject || '—');
      const saved = r.today_date === today ? Number(r.today_seconds) || 0 : 0;
      setLiveText(card.querySelector('.room-person-card-time'), profileDuration(saved + pendingSeconds(r, boundary)));
      const count = document.getElementById('liveAttendanceCount');
      if (count) count.textContent = active.length + ' active peer' + (active.length === 1 ? '' : 's') + ' · scroll inside';
      const level = card.querySelector('.room-person-level'), xpValue = card.querySelector('.room-person-xp');
      const cachedXp = peerXpStats.get(id);
      if (cachedXp && level && xpValue) {
        level.textContent = 'Lv. ' + cachedXp.level;
        xpValue.textContent = cachedXp.points + ' XP';
      } else if (!peerXpStats.has(id) && typeof window.StudyLabXP?.profileStats === 'function') {
        peerXpStats.set(id, false);
        Promise.resolve(window.StudyLabXP.profileStats(id)).then(stats => {
          if (!stats) return;
          peerXpStats.set(id, stats);
          const currentCard = [...people.querySelectorAll('.room-person-card[data-user-id]')].find(node => node.dataset.userId === id);
          if (!currentCard) return;
          const currentLevel = currentCard.querySelector('.room-person-level'), currentXp = currentCard.querySelector('.room-person-xp');
          if (currentLevel) currentLevel.textContent = 'Lv. ' + stats.level;
          if (currentXp) currentXp.textContent = stats.points + ' XP';
        }).catch(() => {});
      } else if (level && xpValue) {
        level.textContent = 'Lv. —';
        xpValue.textContent = 'XP unavailable';
      }
      if (people.children[index] !== card) people.insertBefore(card, people.children[index] || null);
      window.StudyLabPlus?.decorateName?.(liveName,id);
    });
    for (const card of [...people.querySelectorAll('.room-person-card')]) {
      if (!visible.has(card.dataset.userId)) card.remove();
    }
  }
  // Rank movement is tab-local and uses only the already-loaded leaderboard.
  // Keep at most four snapshots, with separate daily/weekly and Island/Batch baselines.
  const rankMovementSnapshots = new Map();
  let lastMovementContext = '';
  let movementStorageOwner = null;
  function restoreRankMovement() {
    if (!userId || movementStorageOwner === userId) return;
    movementStorageOwner = userId;
    rankMovementSnapshots.clear();
    lastMovementContext = '';
    try {
      const saved = JSON.parse(sessionStorage.getItem('studylab:rank-movement:v1:' + userId) || 'null');
      if (!Array.isArray(saved)) return;
      for (const item of saved.slice(-4)) {
        if (!item || typeof item.scope !== 'string' || typeof item.context !== 'string' ||
            !Array.isArray(item.positions) || !Array.isArray(item.changes)) continue;
        rankMovementSnapshots.set(item.scope, {
          context: item.context,
          positions: new Map(item.positions),
          changes: new Map(item.changes)
        });
      }
    } catch (_) {
      rankMovementSnapshots.clear();
    }
  }
  function saveRankMovement() {
    if (!userId) return;
    try {
      const saved = [...rankMovementSnapshots].slice(-4).map(([scope, snapshot]) => ({
        scope,
        context: snapshot.context,
        positions: [...snapshot.positions],
        changes: [...(snapshot.changes || new Map())]
      }));
      sessionStorage.setItem('studylab:rank-movement:v1:' + userId, JSON.stringify(saved));
    } catch (_) {}
  }
  let boardVisible = true, lastRenderedScope = '';
  // Preserve the last seen order while the rank panel is out of view. Data
  // and timers keep refreshing normally; only presentation is deferred.
  if (board && typeof window.IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(entries => {
      const entry = entries[entries.length-1];
      if (!entry) return;
      const wasVisible = boardVisible;
      boardVisible = entry.isIntersecting;
      if (boardVisible && !wasVisible && client && lastFullSyncAt) renderBoard();
    },{threshold:0});
    observer.observe(board);
    window.addEventListener('pagehide',event=>{if(!event.persisted)observer.disconnect();});
    document.addEventListener('visibilitychange',()=>{
      if (!document.hidden && boardVisible && client && lastFullSyncAt) renderBoard();
    });
  }
  function rankMovement(ranked, ownBatch) {
    restoreRankMovement();
    const scope = (ownBatch ? 'batch' : 'island') + ':' + selectedBoard;
    const period = selectedBoard === 'daily' ? dayKey(new Date()) : weekStart(new Date());
    const context = scope + ':' + period + ':' + userId + (ownBatch ? ':' + batchYear : '');
    const ready = !ownBatch || (batchOwner === userId && batchMembers !== null && Boolean(batchYear));
    const previous = rankMovementSnapshots.get(scope);
    const comparable = ready && previous?.context === context;
    const positions = new Map();
    if (ready) {
      ranked.forEach((r,i) => {
        if (!(r.score > 0)) return;
        positions.set(String(r.user_id),i+1);
      });
    }

    // renderBoard() also runs for harmless UI repaints (the 10-second clock
    // refresh, tab focus and visibility changes). Do not erase a real movement
    // just because the same positions were rendered again.
    const samePositions = comparable && positions.size === previous.positions.size &&
      [...positions].every(([id,position]) => previous.positions.get(id) === position);
    if (samePositions) {
      lastMovementContext = context;
      return {changes:previous.changes || new Map(),animate:false};
    }

    const changes = new Map();
    if (comparable) {
      for (const [id,position] of positions) {
        if (!previous.positions.has(id)) continue;
        const delta = previous.positions.get(id) - position;
        if (delta) changes.set(id,delta);
      }
    }
    const animate = comparable && lastMovementContext === context && changes.size > 0;
    if (ready) {
      rankMovementSnapshots.delete(scope);
      rankMovementSnapshots.set(scope,{context,positions,changes});
      while (rankMovementSnapshots.size > 4) rankMovementSnapshots.delete(rankMovementSnapshots.keys().next().value);
      saveRankMovement();
    }
    lastMovementContext = ready ? context : '';
    return {changes,animate};
  }
  function setRankMovement(node, delta) {
    const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'steady';
    const title = delta ? (delta > 0 ? 'Moved up ' : 'Moved down ') + Math.abs(delta) +
      (Math.abs(delta) === 1 ? ' place' : ' places') + ' since last observed ranking'
      : 'No observed rank movement';
    setLiveText(node, delta ? (delta > 0 ? '↑' : '↓') + Math.abs(delta) : '–');
    if (node.dataset.direction !== direction) node.dataset.direction = direction;
    node.title = title;
    node.setAttribute('aria-label',title);
  }
  // FLIP only a small number of visible, actually moved rows, never the
  // full leaderboard. No animation on a tab change or reduced-motion setting.
  function captureRankMotion(existing, movement) {
    const previous = new Map();
    if (!movement.animate || document.hidden ||
        document.documentElement.dataset.slPerformance === 'lite' ||
        document.documentElement.dataset.slLite === 'on' ||
        typeof window.matchMedia !== 'function' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        typeof window.Element.prototype.animate !== 'function') return previous;
    const bounds = board.getBoundingClientRect();
    if (bounds.height <= 0 || bounds.bottom <= 0 || bounds.top >= window.innerHeight) return previous;
    for (const id of movement.changes.keys()) {
      const row = existing.get(id);
      if (!row) continue;
      const rect = row.getBoundingClientRect();
      if (rect.bottom > Math.max(0,bounds.top) && rect.top < Math.min(window.innerHeight,bounds.bottom)) {
        previous.set(row,rect.top);
        if (previous.size >= 24) break;
      }
    }
    return previous;
  }
  function playRankMotion(previous) {
    const moves = [];
    for (const [row,top] of previous) {
      if (!row.isConnected) continue;
      const offset = top - row.getBoundingClientRect().top;
      if (Math.abs(offset) >= 1 && Math.abs(offset) <= 240) moves.push([row,offset]);
    }
    for (const [row,offset] of moves) row.animate(
      [{transform:'translateY('+offset+'px)'},{transform:'translateY(0)'}],
      {duration:180,easing:'ease-out'});
  }
  function renderBoard() {
    const ownBatch=rankScope==='batch';
    const scopeKey=rankScope+':'+selectedBoard+':'+userId+(ownBatch?':'+batchYear:'');
    // A newly selected scope always renders. Same-scope offscreen refreshes
    // retain the old DOM so re-entry can animate old positions to current ones.
    if ((!boardVisible || document.hidden) && lastRenderedScope===scopeKey &&
        board.querySelector('.room-rank[data-user-id]')) return;
    if (ownBatch && batchLoading && batchMembers===null) {
      showRoomSkeletons(board,'ranks');
      if(batchStatus){batchStatus.hidden=false;setLiveText(batchStatus,batchMessage);}
      return;
    }
    clearRoomSkeletons(board);
    lastRenderedScope=scopeKey;
    const ranked = rankedRoomRows(selectedBoard).filter(r=>!ownBatch||(batchOwner===userId&&batchMembers?.has(String(r.user_id))));
    const movement = rankMovement(ranked, ownBatch);
    if(batchStatus){batchStatus.hidden=!ownBatch;setLiveText(batchStatus,ownBatch?batchMessage:"");}
    if (!ranked.length) {
      let empty = board.querySelector('.room-empty');
      if (!empty || board.children.length !== 1) {
        empty = document.createElement('p');
        empty.className = 'room-empty';
        board.replaceChildren(empty);
      }
      illustrateRoomEmpty(empty, 'ranks', ownBatch?(batchYear?'No students in your batch have Study Room records yet.':batchMessage||'Loading your batch rankings…'):'The leaderboard will appear as students study.');
    } else {
      board.querySelector('.room-empty')?.remove();
      const existing = new Map([...board.querySelectorAll('.room-rank[data-user-id]')]
        .map(item => [item.dataset.userId, item]));
      const previousMotion = captureRankMotion(existing, movement);
      const visible = new Set();
      ranked.forEach((r,i) => {
        const id = String(r.user_id);
        visible.add(id);
        let item = existing.get(id);
        if (!item) {
          item = document.createElement('div');
          item.className = 'room-rank';
          item.dataset.userId = id;
          item.innerHTML = "<span class='room-rank-number'></span><div class='room-avatar'></div>" +
            "<div class='room-rank-info'><strong></strong><span class='room-rank-subject'></span></div><span class='slr-rank-movement' role='img'></span><span class='room-time'></span>";
        }
        item.dataset.plusRankPeriod=selectedBoard;
        const avatar = item.querySelector('.room-avatar');
        const gender = r.gender === 'female' ? 'female' : 'male';
        if (avatar.dataset.gender !== gender) {
          avatar.classList.remove('room-avatar-female','room-avatar-male');
          setGenderIcon(avatar, r.gender);
          avatar.dataset.gender = gender;
        }
        window.StudyLabAvatar?.decorate(avatar,id);
        const number = item.querySelector('.room-rank-number');
        const hasMetalRank = updateMetalRank(avatar, i+1, r.score,
          (ownBatch ? 'Batch ' : 'Island ') + (selectedBoard === 'daily' ? 'daily' : 'weekly'));
        setLiveText(number, i+1);
        number.toggleAttribute('data-slr-rank-replaced', hasMetalRank);
        window.StudyLabProfileView?.bindTarget?.(item,id,r.display_name);
        const rankName = item.querySelector('.room-rank-info strong');
        setLiveText(rankName, r.display_name || 'Student');
        window.StudyLabNameMark?.decorate(rankName, id);
        setLiveText(item.querySelector('.room-rank-subject'), r.subject || '—');
        setRankMovement(item.querySelector('.slr-rank-movement'), movement.changes.get(id) || 0);
        setLiveText(item.querySelector('.room-time'), compact(r.score));
        if (board.children[i] !== item) board.insertBefore(item, board.children[i] || null);
        window.StudyLabPlus?.decorateName?.(rankName,id);
      });
      for (const item of [...board.querySelectorAll('.room-rank')]) {
        if (!visible.has(item.dataset.userId)) item.remove();
      }
      playRankMotion(previousMotion);
    }
    dailyTab.classList.toggle('active', selectedBoard === 'daily');
    weeklyTab.classList.toggle('active', selectedBoard === 'weekly');
    dailyTab.setAttribute('aria-pressed', String(selectedBoard === 'daily'));
    weeklyTab.setAttribute('aria-pressed', String(selectedBoard === 'weekly'));
  }
  // Heartbeats fetch only the student's record. The shared leaderboard is
  // refreshed on a coalesced realtime signal and a 60-second fallback.
  async function refreshOwnRow() {
    if (!client || !userId) return;
    const {data, error} = await client.from('study_room_live').select(
      'user_id,display_name,gender,subject,is_studying,session_active,session_started_at,session_elapsed_seconds,session_date,last_heartbeat_at,today_seconds,today_date,week_seconds,week_start,updated_at,session_expired_at,session_presence_state,session_target_seconds,session_target_reached_at,session_away_since_at,session_away_pending_seconds'
    ).eq('user_id', userId).maybeSingle();
    if (error) throw error;
    rows = rows.filter(row => row.user_id !== userId);
    if (data) rows.push(data);
    member = data || null;
    window.dispatchEvent(new CustomEvent('studylab:study-room-member-state', {detail: member}));
    updateSessionUI(member);
    renderPeople();
    renderBoard();
    updatePersonal();
  }
  function scheduleGlobalRefresh() {
    if (fullSyncTimer || !client) return;
    const delay = Math.max(1200, 20000 - (Date.now() - lastFullSyncAt));
    fullSyncTimer = setTimeout(() => {
      fullSyncTimer = null;
      loadRows().catch(error => console.error('Study Room shared refresh failed', error));
    }, delay);
  }
  async function loadRows() {
    const {data,error} = await client.from('study_room_live').select(
      'user_id,display_name,gender,subject,is_studying,session_active,session_started_at,session_elapsed_seconds,session_date,last_heartbeat_at,today_seconds,today_date,week_seconds,week_start,updated_at,session_expired_at,session_presence_state,session_target_seconds,session_target_reached_at,session_away_since_at,session_away_pending_seconds'
    );
    if (error) throw error;
    rows = data || [];
    lastFullSyncAt = Date.now();
    if(rankScope==='batch')void refreshBatchMembers();
    member = rows.find(r => r.user_id === userId) || null;
    window.dispatchEvent(new CustomEvent('studylab:study-room-member-state', {detail: member}));
    updateSessionUI(member);
    renderPeople();
    renderBoard();
    updatePersonal();
  }
  async function callRpc(name, args) {
    const {error} = await client.rpc(name, args || {});
    if (error) throw error;
  }
  function heartbeatWasRecentlySuccessful() {
    try {
      const key = "studylab:study-room-heartbeat:" + userId;
      return Date.now() - Number(localStorage.getItem(key) || 0) < 15000;
    } catch (_) { return false; }
  }
  async function heartbeat(isRetry = false) {
    if (!client || !userId || !member?.is_studying) return;
    if (heartbeatWasRecentlySuccessful()) {
      try { await refreshOwnRow(); }
      catch (e) { console.error('Could not refresh shared Study Room timer state', e); }
      return;
    }
    if (heartbeatPromise) return heartbeatPromise;
    heartbeatPromise = (async () => {
      try {
        await callRpc('study_room_heartbeat');
        try { localStorage.setItem("studylab:study-room-heartbeat:" + userId, String(Date.now())); } catch (_) {}
        if (heartbeatRetryTimer) {
          clearTimeout(heartbeatRetryTimer);
          heartbeatRetryTimer = null;
        }
        await refreshOwnRow();
      } catch (e) {
        console.error('Study Room heartbeat failed', e);
        // One short retry for a transient network failure; the next normal
        // heartbeat remains on the regular 20-second schedule.
        if (!isRetry && !heartbeatRetryTimer) {
          heartbeatRetryTimer = setTimeout(() => {
            heartbeatRetryTimer = null;
            heartbeat(true);
          }, 15000);
        }
      } finally {
        heartbeatPromise = null;
      }
    })();
    return heartbeatPromise;
  }
  async function startStudy() {
    if (sessionAction) return;
    if (!subject.value) {
      subject.setAttribute("aria-invalid", "true");
      subject.classList.add("room-subject-required");
      subject.style.setProperty("border-color", "#ef4444", "important");
      subject.style.setProperty("box-shadow", "0 0 0 3px rgba(239,68,68,.18)", "important");
      subject.style.setProperty("color", "#ef4444", "important");
      say("Please select subject first", true);
      window.StudyRoomSubjectPicker?.sync?.();
      if (window.StudyRoomSubjectPicker) window.StudyRoomSubjectPicker.focus();
      else subject.focus();
      window.StudyLabDeviceFeedback?.errorFeedback(document.activeElement===document.body?subject:document.activeElement);
      return;
    }

    const isPomodoro = window.StudyRoomPomodoro?.getMode?.() === 'pomodoro';
    const hasExistingSession = Boolean(member?.session_active);
    // Pomodoro uses its own 25-minute server cycle and must not depend on the
    // hidden Target Time hour/minute selectors.
    const target = isPomodoro ? null : (hasExistingSession
      ? Number(member.session_target_seconds) || selectedTargetSeconds()
      : selectedTargetSeconds());
    if (!isPomodoro && (!target || target < 60 || (!hasExistingSession && target > 39540))) {
      showTargetError();
      return;
    }

    subject.removeAttribute("aria-invalid");
    subject.classList.remove("room-subject-required");
    subject.style.removeProperty("border-color");
    subject.style.removeProperty("box-shadow");
    subject.style.removeProperty("color");
    clearTargetError();

    sessionAction = hasExistingSession ? 'continue' : 'start';
    updateSessionUI(member);
    try {
      await callRpc("study_room_set_subject", { p_subject: subject.value });
      if (isPomodoro) {
        const cycles = Math.max(1, Math.min(10, Number(window.StudyRoomPomodoro.getCycleCount?.()) || 1));
        await callRpc('study_room_pomodoro_start', { p_cycle_count: cycles });
        await loadRows();
        await refreshPomodoroState();
        await heartbeat();
        say("Your Pomodoro schedule is running on the server. Focus and break transitions continue when this device is offline.");
      } else {
        // The Target Time RPC and its existing target/credit behaviour remain unchanged.
        await callRpc("study_room_start", { p_target_seconds: hasExistingSession ? Math.min(target, 39540) : target });
        await loadRows();
        await heartbeat();
        say("Your study session has started. If you leave the Study Room, it continues until your target and then pauses.");
      }
    } catch (e) {
      say("Could not start the study session: " + e.message, true);
    } finally {
      sessionAction = null;
      updateSessionUI(member);
    }
  }
  async function pauseStudy() {
    if (sessionAction || !member?.is_studying) return;
    sessionAction = 'pause';
    updateSessionUI(member);
    pause.textContent = 'Pausing…';
    try {
      // Let an already-running heartbeat finish before the explicit pause RPC.
      // The database pause function then settles the final interval atomically.
      if (heartbeatPromise) await heartbeatPromise;
      if (window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') {
        await callRpc('study_room_pomodoro_pause');
        await refreshPomodoroState();
      } else {
        await callRpc('study_room_pause');
      }
      await loadRows();
      refreshPersonalHistory(); // server credits are committed by the pause RPC
      say('Your study session is paused. Press Continue to resume it.');
    } catch (e) {
      say('Could not pause the study session: ' + e.message, true);
      try { await loadRows(); } catch (_) {}
    } finally {
      sessionAction = null;
      updateSessionUI(member);
    }
  }
  async function endStudy() {
    if (sessionAction) return;
    try {
      if (window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') {
        await callRpc('study_room_pomodoro_end');
        await refreshPomodoroState();
      } else {
        await callRpc('study_room_end');
      }
      await loadRows();
      refreshPersonalHistory(); // immediate personal-history refresh, not the 60s fallback
      targetHours.value = '';
      targetMinutes.value = '';
      updatePersonal();
      say('Your study session has ended. Your recorded study time is saved.');
    } catch (e) { say('Could not end the study session: ' + e.message, true); }
  }
  function timerSnapshot() {
    const today = dayKey(new Date());
    const base = member && (member.session_active || member.is_studying)
      ? Math.max(0, Number(member.session_elapsed_seconds) || 0) : 0;
    const live = pendingSeconds(member, 0);
    return {
      ready: Boolean(member),
      isStudying: Boolean(member?.is_studying),
      sessionActive: Boolean(member?.session_active),
      elapsedSeconds: base + live,
      todaySeconds: member && member.today_date === today ? Math.max(0, Number(member.today_seconds) || 0) : 0,
      pendingTodaySeconds: pendingSeconds(member, startOfDay(today)),
      todayDate: today,
      weekSeconds: member?.week_start === weekStart(new Date()) ? Math.max(0, Number(member?.week_seconds) || 0) : 0,
      pendingWeekSeconds: pendingSeconds(member, startOfDay(weekStart(new Date()))),
      subject: member?.session_active ? (member.subject || subject.value || '') : (subject.value || ''),
      status: member?.session_presence_state === 'away' ? 'Away' : member?.is_studying ? 'Studying' : member?.session_active ? 'Paused' : 'Not studying',
      sessionPresenceState: member?.session_presence_state || 'paused',
      targetSeconds: Number(member?.session_target_seconds) || 0,
      lastHeartbeatAt: member?.last_heartbeat_at || null,
      sessionStartedAt: member?.session_started_at || null,
      targetReachedAt: member?.session_target_reached_at || null,
      updatedAt: member?.updated_at || null,
      sessionExpiredAt: member?.session_expired_at || null,
      pomodoro: pomodoroState,
      dailyRank
    };
  }
  function emitTimerState() {
    window.dispatchEvent(new CustomEvent('studylab:study-room-timer', {detail: timerSnapshot()}));
  }
  async function refreshPomodoroState() {
    if (!client || !userId) return null;
    if (pomodoroRefreshPromise) return pomodoroRefreshPromise;
    pomodoroRefreshPromise = (async () => {
      try {
        const {data,error} = await client.rpc('study_room_pomodoro_state');
        if (error) throw error;
        pomodoroState = data && typeof data === 'object' ? data : null;
        window.dispatchEvent(new CustomEvent('studylab:study-room-pomodoro-state', {detail:pomodoroState}));
        emitTimerState();

        // A server break can start the next focus while this page was asleep.
        // Reconcile the existing member row so the original presence/heartbeat
        // controls and the Pomodoro buttons see the same server state.
        const phase = pomodoroState?.phase;
        const needsMemberRefresh = phase === 'focus'
          ? (!member?.is_studying || member?.session_presence_state === 'away')
          : Boolean(member?.is_studying);
        if (needsMemberRefresh) {
          await refreshOwnRow();
          if (phase === 'focus' && !document.hidden && document.hasFocus() &&
              member?.is_studying && member?.session_presence_state === 'away') {
            await callRpc('study_room_presence_at', {
              p_is_present: true,
              p_transition_at: new Date().toISOString()
            });
            await refreshOwnRow();
          }
        }
        return pomodoroState;
      } catch (error) {
        // The migration may not yet be applied in a deploy preview. Keep the
        // existing Target Time timer working and retry without breaking the room.
        console.warn('Server Pomodoro state is not available yet', error);
        return null;
      } finally {
        pomodoroRefreshPromise = null;
      }
    })();
    return pomodoroRefreshPromise;
  }
  window.StudyRoomTimer = {
    getState:timerSnapshot,start:startStudy,pause:pauseStudy,end:endStudy,
    getPomodoroState:()=>pomodoroState,refreshPomodoroState,
    getClient:()=>client,getUserId:()=>userId,getMember:()=>member
  };
  window.addEventListener('studylab:study-room-pomodoro-mode', event => {
    if (event.detail?.mode === 'pomodoro') refreshPomodoroState();
  });
  async function init() {
    if (!cfg || !window.supabase || !window.StudyLabAccount) {
      say('Real-time sync is not configured yet. Add your Supabase Project URL and anon/public key in assets/js/study-room-config.js, then run the SQL in supabase/study-room.sql.', true);
      join.disabled = true; pause.disabled = true; leave.disabled = true;
      liveLabel.textContent = 'Setup required';
      activeCount.textContent = '—'; weeklyHours.textContent = '—';
      people.innerHTML = '<p class="room-empty">Live attendance appears after the database is connected.</p>';
      board.innerHTML = '<p class="room-empty">Real rankings will appear after setup. No sample scores are shown.</p>';
      return;
    }
    try {
      showRoomSkeletons(people,'attendance');
      showRoomSkeletons(board,'ranks');
      const account = window.StudyLabAccount;
      if (!account?.ready) throw new Error('StudyLab account is unavailable. Reload the page and try again.');
      await account.ready;
      client = account.client;
      const user = account.getUser?.();
      if (!client || !user?.id) throw new Error('StudyLab student identity is unavailable.');
      userId = user.id;
      const {data: sessionData, error: sessionError} = await client.auth.getSession();
      if (sessionError) throw sessionError;
      accessToken = sessionData?.session?.access_token || null;
      client.auth.onAuthStateChange((_event, session) => {
        accessToken = session?.access_token || null;
      });
      const profile = await account.getProfile(true);
      if (!isProfileComplete(profile)) {
        join.disabled = true; pause.disabled = true; leave.disabled = true;
        say('Complete your profile to enter the Study Room.', true);
        clearRoomSkeletons(people);clearRoomSkeletons(board);
        people.innerHTML='<p class="room-empty">Complete your profile to view live attendance.</p>';
        board.innerHTML='<p class="room-empty">Complete your profile to view rankings.</p>';
        const resumeAfterProfileSave = event => {
          if (!isProfileComplete(event.detail)) return;
          window.removeEventListener('studylab-profile-updated', resumeAfterProfileSave);
          init();
        };
        window.addEventListener('studylab-profile-updated', resumeAfterProfileSave);
        return;
      }
      await callRpc('study_room_ensure_profile');
      // Record a genuine Study Room visit. This is separate from broad
      // updated_at timestamps used by housekeeping and ranking refreshes.
      await callRpc('study_room_record_visit');
      // Returning to a visible room counts as visiting again, even when a
      // tab has been parked in the background for a long time. Recreate an
      // expired progress row if the 30-day cleanup already ran.
      document.addEventListener('visibilitychange', async () => {
        if(document.hidden || !client || !userId)return;
        try {
          await callRpc('study_room_ensure_profile');
          await callRpc('study_room_record_visit');
        } catch(error) {
          console.warn('Could not update Study Room last visit', error);
        }
      });
      await loadRows();
      if (window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') await refreshPomodoroState();
      if (pomodoroRefreshInterval) clearInterval(pomodoroRefreshInterval);
      pomodoroRefreshInterval = setInterval(() => {
        if (!document.hidden && window.StudyRoomPomodoro?.getMode?.() === 'pomodoro') refreshPomodoroState();
      }, 10000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) refreshPomodoroState();
      });
      let pullRefreshing=false;
      window.StudyLabPullRefresh?.register('room',async()=>{
        if(pullRefreshing)return;
        pullRefreshing=true;
        try{await loadRows();}finally{pullRefreshing=false;}
      },target=>document.documentElement.hasAttribute('data-sl-phone')?['#leaderboardSection','#phone-attendance'].includes(location.hash):Boolean(target?.closest?.('#leaderboardSection,#peopleGrid')));
      startRoomPresenceLifecycle();
      // PR #108: heartbeat-safe Realtime. After the isolated SQL migration,
      // publish compact state-change events only (start, pause, away, end,
      // subject, rollovers). Heartbeats and crediting RPCs still run unchanged,
      // but their 20-second row updates no longer fan out to every student.
      //
      // Preview / pre-migration compatibility: if the signal table does not
      // exist yet, retain the original listeners. Never break the existing room.
      let signalSupported = false;
      try {
        const capability = await client.from('study_room_change_signals')
          .select('user_id').limit(1);
        signalSupported = !capability.error;
      } catch (_) { /* original publication remains until migration */ }
      const channel = client.channel(signalSupported ? 'study-room-state-signals' : 'study-room-live');
      if (signalSupported) {
        channel.on('postgres_changes',
          {event:'*',schema:'public',table:'study_room_change_signals'}, payload => {
            // Cross-device changes to this student's session appear promptly.
            if (payload.new?.user_id === userId) {
              refreshOwnRow().catch(e => console.error('Could not refresh own Study Room state', e));
            }
            // Preserve coalesced global rankings and all original UI behavior.
            scheduleGlobalRefresh();
          });
      } else {
        channel
          .on('postgres_changes', {event:'*',schema:'public',table:'study_room_members'}, () => {
            scheduleGlobalRefresh();
          })
          .on('postgres_changes', {event:'UPDATE',schema:'public',table:'study_room_members',filter:'user_id=eq.' + userId}, () => {
            refreshOwnRow().catch(e => console.error('Could not refresh own Study Room state', e));
          });
      }
      channel.subscribe();
      join.addEventListener('click', startStudy);
      pause.addEventListener('click', () => {
        if (sessionAction || !member?.session_active) return;
        if (member.is_studying) pauseStudy();
        else if (member.session_presence_state !== 'away') startStudy();
      });
      leave.addEventListener('click', endStudy);
      function reactToPetAction(kind) {
        window.dispatchEvent(new CustomEvent('studylab:pet-action', {detail:{kind}}));
      }
      subject.addEventListener('change', async () => {
        subject.removeAttribute('aria-invalid');
        subject.classList.remove('room-subject-required');
        subject.style.removeProperty('border-color');
        subject.style.removeProperty('box-shadow');
        subject.style.removeProperty('color');
        if (!subject.value) return;
        if (!member?.session_active) {
          reactToPetAction('study-subject');
          return;
        }
        try {
          await callRpc('study_room_set_subject', {p_subject: subject.value});
          await refreshOwnRow();
          refreshPersonalHistory(); // the previous subject's credited interval was settled
          reactToPetAction('study-subject');
        } catch(e) { say('Could not update subject: ' + e.message, true); }
      });
      dailyTab.addEventListener('click', () => { selectedBoard = 'daily'; renderBoard(); reactToPetAction('study-ranks'); });
      weeklyTab.addEventListener('click', () => { selectedBoard = 'weekly'; renderBoard(); reactToPetAction('study-ranks'); });
      [targetHours, targetMinutes].forEach(input => input.addEventListener('input', () => {
        clearTargetError();
        updatePersonal();
        if (selectedTargetSeconds() > 0) reactToPetAction('study-target');
      }));
      if (!window.StudyRoomPresence) heartbeatInterval = setInterval(heartbeat, 20000);
      // Re-fetch the shared rows once per minute even if Realtime drops an event.
      // This keeps both daily and weekly rankings fresh for paused and active members.
      rankRefreshInterval = setInterval(() => {
        // The normal heartbeat refreshes active members; this fallback covers
        // paused members and cases where a Realtime event was missed.
        if (!heartbeatPromise) {
          loadRows().catch(error => console.error('Could not refresh Study Room rankings', error));
        }
      }, 60000);
      // Refresh visible ranks from already-cached session scores; no new DB calls.
      let lastRankUiRefresh = 0;
      uiInterval = setInterval(() => {
        updatePersonal();
        if (!document.hidden && Date.now() - lastRankUiRefresh >= 10000) {
          lastRankUiRefresh = Date.now();
          renderPeople();
          renderBoard();
        }
      }, 1000);
      window.addEventListener('online', () => {
        presenceController?.refresh();
        heartbeat();
        loadRows().catch(error => console.error("Could not refresh Study Room after reconnecting", error));
      });
      await heartbeat();
      say('Connected to the shared Study Room. Attendance and leaderboard updates are live.');
      if (document.documentElement.hasAttribute('data-sl-phone')) notice.setAttribute('data-sl-phone-room-connected', '');
    } catch (e) {
      console.error(e);
      clearRoomSkeletons(people);clearRoomSkeletons(board);
      say('Supabase connection failed: ' + e.message + '. Check the project URL/key, anonymous sign-in, and SQL setup.', true);
      liveLabel.textContent = 'Connection error';
      join.disabled = true; pause.disabled = true; leave.disabled = true;
      activeCount.textContent = '—'; weeklyHours.textContent = '—';
      people.innerHTML = '<p class="room-empty">Live data is unavailable until the connection is fixed.</p>';
      board.innerHTML = '<p class="room-empty">Leaderboard unavailable.</p>';
    }
  }
  updateSessionUI(null);
  join.disabled = true;
  pause.disabled = true;
  leave.disabled = true;
  init();
})();
