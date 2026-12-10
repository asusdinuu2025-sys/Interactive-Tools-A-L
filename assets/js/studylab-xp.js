/* StudyLab XP. The UI reads exact award totals from Supabase. */
(function (root) {
  "use strict";

  const thresholds = Object.freeze([
    100, 200, 350, 550, 800, 1100, 1450, 1850, 2300, 2800,
    3300, 3800, 4300, 4800, 5300, 5800, 6300, 6800, 7300, 7800
  ]);
  const units = ["", "k", "m", "b", "t", "q", "qi"];
  const numberFormat = new Intl.NumberFormat("en-US");
  const account = () => root.StudyLabAccount;
  const xpValue = value => {
    if (typeof value === "number" && !Number.isSafeInteger(value)) return null;
    return /^\d{1,19}$/.test(String(value ?? "")) ? BigInt(value) : null;
  };

  function compact(value) {
    const points = xpValue(value);
    if (points === null) return "—";
    let unit = 0;
    let divisor = 1n;
    while (unit < units.length - 1 && points >= divisor * 1000n) {
      divisor *= 1000n;
      unit++;
    }
    const whole = points / divisor;
    const decimal = points % divisor * 10n / divisor;
    return String(whole) + (decimal ? "." + decimal : "") + units[unit];
  }

  function progression(value) {
    const points = xpValue(value);
    if (points === null || points < 100n) return null;
    const next = thresholds.findIndex(boundary => BigInt(boundary) > points);
    const level = next < 0 ? thresholds.length : next;
    const from = thresholds[level - 1];
    const target = thresholds[level] ?? null;
    return {
      level, tier: Math.floor(level / 5), target,
      remaining: target === null ? 0 : target - Number(points),
      progress: target === null ? 100 : (Number(points) - from) * 100 / (target - from)
    };
  }

  if (typeof module === "object" && module.exports) {
    module.exports = { thresholds, compact, progression };
    return;
  }

  const d = root.document;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const el = (tag, className, text) => {
    const node = d.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function button(className, label) {
    const node = el("button", className, label);
    node.type = "button";
    return node;
  }

  function amount(node, value) {
    const string = numberFormat.format(xpValue(value) ?? 0n);
    const groups = string.split(",");
    const fragment = d.createDocumentFragment();
    groups.forEach((part, index) => {
      const last = index === groups.length - 1;
      fragment.append(el("span", "sl-xp-digits", last ? part + "\u00a0XP" : part + ","));
      if (!last) fragment.append(el("wbr"));
    });
    node.replaceChildren(fragment);
  }

  function levelBadge(state) {
    const badge = el("span", "sl-xp-level", "Lv." + state.level);
    badge.dataset.tier = String(state.tier);
    return badge;
  }

  // Emblems are presentation only. Never derive an academic level from period XP.
  // The room's established layout flags control visibility at every viewport.
  const inRoom = () => d.body?.classList.contains("study-room-page");
  const levelNames = ["Initiate","Explorer","Pathfinder","Scholar","Rising Scholar","Seeker","Vanguard","Navigator","Strategist","Adept","Ascendant","Visionary","Luminary","Master","Grandmaster","Champion","Sovereign","Paragon","Celestial","Apex"];
  function roomEmblem(state, large = false, collection = false) {
    const level = state?.level;
    if (!inRoom() || !Number.isInteger(level) || level < 1 || level > 20) return null;
    const tier = Math.floor((level - 1) / 5);
    const names = ["Silver", "Azure", "Amethyst", "Gold"];
    const badge = el("span", "sl-room-level-emblem" + (large ? " is-large" : ""));
    badge.dataset.level = String(level);
    badge.dataset.visualTier = names[tier].toLowerCase();
    if (large) badge.setAttribute("aria-hidden", "true");
    else {
      badge.setAttribute("role", "img");
      badge.setAttribute("aria-label", "Level " + level);
      badge.title = "Level " + level + " · " + names[tier];
    }
    const ns = "http://www.w3.org/2000/svg";
    const svg = d.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 120 120");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    function shape(tag, attrs, value) {
      const node = d.createElementNS(ns, tag);
      for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
      if (value !== undefined) node.textContent = value;
      svg.append(node);
    }
    shape("circle", {cx:60,cy:60,r:57,class:"sl-emblem-halo"});
    const poly=(points,cls="sl-emblem-shell")=>shape("polygon",{points,class:cls});
    const path=(d,cls="sl-emblem-shell")=>shape("path",{d,class:cls});
    const circle=(r,cls="sl-emblem-core")=>shape("circle",{cx:60,cy:60,r,class:cls});
    const rays=(count,points)=>{for(let i=0;i<count;i++)shape("polygon",{points,transform:"rotate("+(i*360/count)+" 60 60)",class:"sl-emblem-crown"});};
    switch(level){
      case 1: circle(39,"sl-emblem-shell");circle(31);break;
      case 2: poly("60,12 102,36 102,84 60,108 18,84 18,36");poly("60,22 93,41 93,79 60,98 27,79 27,41","sl-emblem-core");break;
      case 3: poly("60,9 111,60 60,111 9,60");poly("60,20 100,60 60,100 20,60","sl-emblem-core");break;
      case 4: path("M60 8L103 25V63Q99 91 60 114Q21 91 17 63V25Z");path("M60 20L91 34V63Q87 84 60 100Q33 84 29 63V34Z","sl-emblem-core");break;
      case 5: poly("60,3 74,29 101,19 94,47 117,60 94,74 101,101 74,93 60,117 46,93 19,101 26,74 3,60 26,47 19,19 46,29");circle(31);break;
      case 6: poly("60,4 103,31 89,87 60,116 31,87 17,31");poly("60,18 89,37 79,79 60,100 41,79 31,37","sl-emblem-core");break;
      case 7: path("M36 38L4 14 13 64 35 95 60 115 85 95 107 64 116 14 84 38 60 16Z");poly("60,30 90,50 81,84 60,101 39,84 30,50","sl-emblem-core");break;
      case 8: circle(44,"sl-emblem-outline");rays(4,"60,0 72,30 60,23 48,30");circle(31,"sl-emblem-shell");break;
      case 9: poly("41,8 79,8 112,41 112,79 79,112 41,112 8,79 8,41");poly("46,22 74,22 98,46 98,74 74,98 46,98 22,74 22,46","sl-emblem-core");break;
      case 10: path("M60 3L111 33 103 83 60 116 17 83 9 33Z");poly("60,23 92,60 60,97 28,60","sl-emblem-core");break;
      case 11: path("M60 110L7 62 10 16 36 40 60 4 84 40 110 16 113 62Z");poly("60,22 94,59 60,99 26,59","sl-emblem-core");break;
      case 12: for(const a of [-40,40])shape("ellipse",{cx:60,cy:60,rx:56,ry:24,transform:"rotate("+a+" 60 60)",class:"sl-emblem-orbit"});poly("60,20 97,60 60,100 23,60");break;
      case 13: rays(8,"60,2 70,35 60,28 50,35");circle(36,"sl-emblem-shell");circle(29);break;
      case 14: path("M60 6L106 25 97 88 60 115 23 88 14 25Z");path("M6 35L20 68 6 80M114 35L100 68 114 80","sl-emblem-orbit");path("M60 22L91 36 84 80 60 99 36 80 29 36Z","sl-emblem-core");break;
      case 15: path("M60 4L83 26 116 19 99 57 116 89 78 90 60 116 42 90 4 89 21 57 4 19 37 26Z");poly("60,20 94,40 94,80 60,100 26,80 26,40","sl-emblem-core");break;
      case 16: for(const side of [-1,1])for(let j=0;j<5;j++){const x=60+side*(43-1.2*j*j),y=38+14*j;shape("ellipse",{cx:x,cy:y,rx:5,ry:11,transform:"rotate("+side*(25+j*10)+" "+x+" "+y+")",class:"sl-emblem-crown"});}circle(34,"sl-emblem-shell");break;
      case 17: path("M23 37L12 7 40 22 60 0 80 22 108 7 97 37Z","sl-emblem-crown");path("M20 37H100V76L60 115 20 76Z");path("M30 47H90V72L60 100 30 72Z","sl-emblem-core");break;
      case 18: path("M60 116L7 81 3 12 36 31 60 10 84 31 117 12 113 81Z");for(const y of [22,32,42])path("M9 "+y+"L35 "+(y+31)+"M111 "+y+"L85 "+(y+31),"sl-emblem-orbit");poly("60,27 91,60 60,93 29,60","sl-emblem-core");break;
      case 19: rays(12,"60,0 67,27 60,34 53,27");circle(40,"sl-emblem-shell");circle(31);break;
      case 20: poly("60,0 78,25 110,10 103,44 120,60 103,76 110,110 78,95 60,120 42,95 10,110 17,76 0,60 17,44 10,10 42,25");circle(42);poly("60,22 98,60 60,98 22,60","sl-emblem-core");path("M43 39L39 24 51 30 60 15 69 30 81 24 77 39Z","sl-emblem-crown");break;
    }
    if (large && !collection && level!==17 && level!==20) shape("text",{x:60,y:47,class:"sl-emblem-caption","text-anchor":"middle"},"LEVEL");
    shape("text",{x:60,y:level===17||level===20?79:large&&!collection?78:72,class:"sl-emblem-number","text-anchor":"middle"},String(level).padStart(2,"0"));
    badge.append(svg);
    return badge;
  }
  function syncRoomEmblem(parent, state, large = false) {
    const existing = parent.querySelector(":scope > .sl-room-level-emblem");
    if (!state || !inRoom()) { existing?.remove(); return; }
    if (existing?.dataset.level === String(state.level)) return;
    const next = roomEmblem(state, large);
    if (!next) return;
    if (existing) existing.replaceWith(next);
    else parent.prepend(next);
  }

  async function rpc(name, parameters) {
    const a = account();
    if (!a?.client) throw new Error("StudyLab is offline.");
    await a.ready;
    if (!a.getUser?.()) throw new Error("Sign in to use StudyLab XP.");
    const {data, error} = await a.client.rpc(name, parameters);
    if (error) throw error;
    return data;
  }

  async function totals(ids) {
    const unique = [...new Set(ids.filter(id => uuid.test(id)))];
    const chunks = [];
    for (let index = 0; index < unique.length; index += 100) {
      chunks.push(rpc("studylab_xp_totals", {p_users: unique.slice(index, index + 100)}));
    }
    return Object.assign(Object.create(null), ...await Promise.all(chunks));
  }

  async function profileStats(id) {
    const points = xpValue((await totals([id]))[id]);
    if (points === null) return null;
    return {points: numberFormat.format(points), level: progression(points)?.level ?? null};
  }

  async function showProfile(node, id, isCurrent) {
    try {
      const value = (await totals([id]))[id];
      const state = progression(value);
      if (!state || !isCurrent()) return;
      const points = el("strong", "sl-xp-full sl-xp-pill");
      amount(points, value);
      node.replaceChildren(levelBadge(state), points);
      node.hidden = false;
    } catch (_) {
      // A profile stays usable while the XP service is unavailable.
    }
  }

  // Keep the exact amount outside the card grid so it cannot be clipped by
  // the card's glass or expand neighbouring cards.
  let popup, anchor, frame = 0;
  function closePopup() {
    if (!anchor) return;
    anchor.setAttribute("aria-expanded", "false");
    anchor = null;
    if (typeof popup.hidePopover === "function") popup.hidePopover();
    popup.hidden = true;
  }

  function layoutPopup() {
    frame = 0;
    if (!anchor?.isConnected) { closePopup(); return; }
    const rect = anchor.getBoundingClientRect();
    const viewport = root.visualViewport;
    const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
    const right = left + (viewport?.width || d.documentElement.clientWidth);
    const bottom = top + (viewport?.height || d.documentElement.clientHeight);
    if (rect.bottom < top || rect.top > bottom || rect.right < left || rect.left > right) {
      closePopup();
      return;
    }
    popup.style.maxWidth = Math.max(1, Math.min(368, right - left - 16)) + "px";
    const width = popup.offsetWidth, height = popup.offsetHeight;
    const x = Math.max(left + 8, Math.min(right - width - 8, rect.right - width));
    const y = rect.bottom + height + 8 <= bottom
      ? rect.bottom + 6 : Math.max(top + 8, rect.top - height - 6);
    popup.style.left = x + "px";
    popup.style.top = y + "px";
  }

  function reposition() {
    if (anchor && !frame) frame = root.requestAnimationFrame(layoutPopup);
  }

  function showPopup(trigger) {
    if (anchor === trigger) { closePopup(); return; }
    const state = progression(trigger.dataset.xp);
    if (!state) return;
    closePopup();
    if (!popup) {
      popup = el("div", "sl-xp-popup");
      popup.id = "slXpExact";
      popup.setAttribute("role", "region");
      popup.setAttribute("aria-label", "Exact XP and level");
      if (typeof popup.showPopover === "function") popup.setAttribute("popover", "manual");
      popup.hidden = true;
      d.body.append(popup);
    }
    anchor = trigger;
    const points = el("strong", "sl-xp-full");
    amount(points, trigger.dataset.xp);
    popup.replaceChildren(levelBadge(state), points);
    popup.hidden = false;
    if (typeof popup.showPopover === "function") popup.showPopover();
    anchor.setAttribute("aria-expanded", "true");
    layoutPopup();
  }

  function mountLiveGrid(grid) {
    const cache = new Map();
    let pending = false, refreshAfter = false, retryAfter = 0;
    function ensureChips() {
      if (anchor && !anchor.isConnected) closePopup();
      for (const card of grid.querySelectorAll(".room-person-card[data-user-id]")) {
        const id = card.dataset.userId;
        let chip = card.querySelector(".sl-xp-live-chip");
        if (!chip) {
          chip = button("sl-xp-live-chip sl-xp-pill", "");
          chip.hidden = true;
          chip.setAttribute("aria-expanded", "false");
          chip.setAttribute("aria-controls", "slXpExact");
          chip.addEventListener("click", event => {
            event.stopPropagation();
            showPopup(chip);
          });
          const row = el("div", "sl-xp-live-row");
          row.hidden = true;
          row.append(chip);
          const subject = card.querySelector(".room-person-card-subject");
          if (!subject) continue;
          const meta = el("div", "sl-xp-card-meta");
          subject.before(meta);
          meta.append(subject, row);
        }
        const value = cache.get(id)?.value;
        const state = progression(value);
        const available = state !== null;
        // Keep crowded live cards compact; no diamond emblems here.
        let cardLevel = chip.parentElement.querySelector(".sl-room-card-level");
        if (inRoom() && available) {
          if (!cardLevel) {
            cardLevel = levelBadge(state);
            cardLevel.classList.add("sl-room-card-level");
            chip.before(cardLevel);
          }
          const levelText = "Lv." + state.level;
          if (cardLevel.textContent !== levelText) cardLevel.textContent = levelText;
          cardLevel.dataset.tier = String(state.tier);
        } else cardLevel?.remove();
        chip.hidden = !available;
        chip.parentElement.hidden = !available;
        if (!available && anchor === chip) closePopup();
        if (available) {
          const changed = chip.dataset.xp !== String(value);
          chip.dataset.xp = String(value);
          const label = compact(value) + " XP";
          if (chip.textContent !== label) chip.textContent = label;
          const description = label + ". Show exact XP and level";
        if (chip.getAttribute("aria-label") !== description) chip.setAttribute("aria-label", description);
          if (changed && anchor === chip) {
            const text = popup.querySelector(".sl-xp-full");
            amount(text, value);
            popup.firstElementChild.replaceWith(levelBadge(progression(value)));
            reposition();
          }
        }
      }
    }
    async function refresh(force = false) {
      ensureChips();
      if (d.hidden || (!force && Date.now() < retryAfter)) return;
      if (pending) { refreshAfter = true; return; }
      const ids = [...new Set([...grid.querySelectorAll(".room-person-card[data-user-id]")]
        .map(card => card.dataset.userId))];
      const current = new Set(ids);
      for (const id of cache.keys()) if (!current.has(id)) cache.delete(id);
      const requested = ids.filter(id => force || !cache.has(id) || Date.now() - cache.get(id).at > 55000);
      if (!requested.length) return;
      pending = true;
      try {
        const data = await totals(requested);
        for (const id of requested) cache.set(id, {value: data[id] ?? null, at: Date.now()});
        retryAfter = 0;
        ensureChips();
      } catch (_) {
        retryAfter = Date.now() + 15000;
      } finally {
        pending = false;
        if (refreshAfter) { refreshAfter = false; void refresh(); }
      }
    }
    new MutationObserver(() => void refresh()).observe(grid, {childList: true});
    root.setInterval(refresh, 60000);
    d.addEventListener("visibilitychange", () => { if (!d.hidden) void refresh(true); });
    root.addEventListener("online", () => void refresh(true));
    d.addEventListener("studylab:xp-changed", event => {
      const {id, xp} = event.detail;
      if (!cache.has(id)) return;
      cache.set(id, {value: xp, at: Date.now()});
      ensureChips();
    });
    d.addEventListener("pointerdown", event => {
      if (anchor && !anchor.contains(event.target) && !popup.contains(event.target)) closePopup();
    });
    d.addEventListener("keydown", event => {
      if (anchor && event.key === "Escape") {
        event.preventDefault();
        closePopup();
      }
    }, true);
    root.addEventListener("resize", reposition);
    root.addEventListener("scroll", reposition, true);
    root.visualViewport?.addEventListener("resize", reposition);
    root.visualViewport?.addEventListener("scroll", reposition);
    void refresh();
  }

  function mountRankings(section) {
    const timeBoard = section.querySelector("#leaderboardList");
    const timeTabs = section.querySelector(".sl-room-rank-period") || section.querySelector(".room-tabs");
    if (!timeBoard || !timeTabs) return;
    const controls = el("div", "sl-xp-ranking-toggle");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", "Rank by");
    const modes = new Map([
      ["time", button("sl-xp-toggle", "Study Time")],
      ["total", button("sl-xp-toggle", "Total XP")],
      ["study", button("sl-xp-toggle", "Study XP")]
    ]);
    controls.append(...modes.values());
    const panel = el("div", "sl-xp-rankings");
    const sub = el("p", "sl-xp-caption");
    const studyTabs = el("div", "sl-xp-ranking-toggle");
    studyTabs.setAttribute("role", "group");
    studyTabs.setAttribute("aria-label", "Study XP period");
    const periods = new Map([
      ["today", button("sl-xp-toggle", "Today")],
      ["week", button("sl-xp-toggle", "This Week")]
    ]);
    studyTabs.append(...periods.values());
    const list = el("ol", "sl-xp-ranking-list");
    const status = el("p", "sl-xp-caption");
    status.setAttribute("role", "status");
    status.hidden = true;
    const own = el("p", "sl-xp-own-rank");
    own.hidden = true;
    panel.append(sub, studyTabs, status, list, own);
    timeBoard.before(controls);
    timeBoard.after(panel);
    let mode = "time", period = "today", scope = "island", serial = 0, signature = "", lastRequest = 0;

    function statusText(message) {
      status.hidden = !message;
      if (status.textContent !== message) status.textContent = message;
    }

    function visibleMode() {
      const studyTime = mode === "time";
      timeTabs.hidden = !studyTime;
      timeBoard.hidden = !studyTime;
      panel.hidden = studyTime;
      studyTabs.hidden = mode !== "study";
      for (const [value, control] of modes) control.setAttribute("aria-pressed", String(mode === value));
      for (const [value, control] of periods) control.setAttribute("aria-pressed", String(period === value));
      sub.textContent = mode === "total" ? "All time · Includes Plus bonuses" : "From study time, goals and tasks";
    }

    async function fetchBoard(clear = false) {
      if (mode === "time" || d.hidden) return;
      const request = ++serial;
      lastRequest = Date.now();
      if (clear) {
        signature = "";
        list.replaceChildren();
        own.hidden = true;
        statusText("Loading rankings…");
      }
      try {
        const board = await rpc(scope==="batch"?"studylab_own_batch_xp_leaderboard":"studylab_xp_leaderboard", {p_metric: mode, p_period: period, p_limit: 50});
        if (request !== serial || mode === "time") return;
        const entries = Array.isArray(board?.entries) ? board.entries : [];
        statusText(scope==="batch"&&board?.batch_eligible===false?"Batch rankings require an active A/L exam year.":entries.length ? "" : "No XP recorded for this view yet.");
        const nextSignature = JSON.stringify(board);
        if (nextSignature === signature) return;
        signature = nextSignature;
        const rows = entries.map(entry => {
          const item = el("li", "sl-xp-rank");
          const position = el("span", "sl-xp-position", "#" + String(entry.rank));
          const name = button("sl-xp-rank-name", entry.name || "Student");
          name.addEventListener("click", () => root.StudyLabProfileView?.open({userId: entry.user_id}));
          root.StudyLabNameMark?.decorate(name, entry.user_id);
          root.StudyLabPlus?.decorateName?.(name, entry.user_id);
          const points = el("strong", "sl-xp-full");
          amount(points, entry.xp);
          item.append(position, name);
          const emblem = mode === "total" ? roomEmblem(progression(entry.xp)) : null;
          if (emblem) item.append(emblem);
          item.append(points);
          return item;
        });
        list.replaceChildren(...rows);
        own.hidden = !board?.own;
        if (board?.own) {
          const full = el("strong", "sl-xp-full");
          amount(full, board.own.xp);
          own.replaceChildren("Your rank #" + board.own.rank + " · ", full);
        }
      } catch (_) {
        if (request !== serial || mode === "time") return;
        statusText(list.childElementCount ? "Couldn’t refresh XP rankings." : "XP rankings are temporarily unavailable.");
      }
    }

    for (const [value, control] of modes) control.addEventListener("click", () => {
      if (mode === value) return;
      serial++;
      mode = value;
      visibleMode();
      void fetchBoard(true);
    });
    for (const [value, control] of periods) control.addEventListener("click", () => {
      if (period === value) return;
      period = value;
      visibleMode();
      void fetchBoard(true);
    });
    root.addEventListener("studylab:rank-scope",event=>{
      scope=event.detail?.scope==="batch"?"batch":"island";serial++;void fetchBoard(true);
    });
    root.addEventListener("studylab-profile-updated",()=>{if(scope==="batch"){serial++;void fetchBoard(true);}});
    visibleMode();
    root.setInterval(fetchBoard, 60000);
    d.addEventListener("visibilitychange", () => { if (!d.hidden) void fetchBoard(); });
    root.addEventListener("online", () => void fetchBoard());
    d.addEventListener("studylab:xp-changed", () => {
      if (Date.now() - lastRequest > 15000) void fetchBoard();
    });
  }

  let ownRefresh;
  const achievementDefs=[
    ["First Session","Complete a recorded study session","book","#72bdeb","session"],
    ["Focused Hour","Record one hour of study","clock","#7cdbb7","hour"],
    ["Goal Getter","Complete study goals","target","#eac277","goal"],
    ["Task Master","Complete 10 study tasks","tasks","#b99aef","tasks"],
    ["Subject Explorer","Study three subjects","layers","#88b5f0","subjects"],
    ["Study Routine","Study on seven recorded days","calendar","#72bdeb","routine"],
    ["Revision Ready","Revision milestones","brain","#b99aef","revision"],
    ["Study Partner","Shared study goals","users","#7cdbb7","partner"],
    ["Subject Balance","Record one hour in three subjects","scale","#eac277","balance"],
    ["Academic Milestone","Record ten hours of study","award","#eac277","milestone"]
  ];
  const achievementPaths={
    book:"M12 5C8 2 4 3 2 4v14c4-1 7-1 10 2 3-3 6-3 10-2V4c-2-1-6-2-10 1v15",
    clock:"M12 7v5l-3 2M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20",
    target:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
    tasks:"M3 5l2 2 4-4M12 5h9M3 12l2 2 4-4M12 12h9M3 19l2 2 4-4M12 19h9",
    layers:"M6 3h12l4 6H2zM2 13h20M3 18h18",
    calendar:"M3 5h18v16H3zM7 2v6M17 2v6M3 10h18M8 15l3 3 5-5",
    brain:"M12 4C8 0 4 3 5 7 1 8 1 13 4 15 2 20 8 23 12 19 16 23 22 20 20 15 23 13 23 8 19 7 20 3 16 0 12 4v15M5 7l3 3M19 7l-3 3",
    users:"M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 22v-3a7 7 0 0 1 14 0v3M17 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 5v3",
    scale:"M12 2v19M6 22h12M3 5h18M5 5l-4 10h8L5 5M19 5l-4 10h8L19 5",
    award:"M12 2a7 7 0 1 0 0 14 7 7 0 0 0 0-14M8 15l-2 7 6-3 6 3-2-7"
  };
  const achievementMask=827;
  function achievementDesktopEligible(){
    const html=d.documentElement;
    return inRoom() && ["desktop","laptop"].includes(html.dataset.slLayout) &&
      !html.hasAttribute("data-sl-phone")&&!html.hasAttribute("data-sl-tablet");
  }
  function achievementMedal(def){
    const medal=el("span","sl-room-achievement-icon");medal.style.setProperty("--sl-achievement-color",def[3]);
    const ns="http://www.w3.org/2000/svg",svg=d.createElementNS(ns,"svg"),path=d.createElementNS(ns,"path");
    svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");
    path.setAttribute("d",achievementPaths[def[2]]);svg.append(path);medal.append(svg);return medal;
  }
  function roomCelebrationEligible(){
    const html=d.documentElement;
    return inRoom() && (html.hasAttribute("data-sl-phone") || html.hasAttribute("data-sl-tablet") ||
      ["desktop","laptop"].includes(html.dataset.slLayout));
  }

  // No XP mutation: the server returns the pending milestone and acknowledges
  // only the displayed level. A subsequent increase remains pending.
  function mountLevelCelebration(panel,bar){
    let modal=null, active=null, busy=false, opening=false, requestedAt=0, priorFocus=null;
    let timer=root.StudyRoomTimer?.getState?.();
    let revision=0, generation=0, dismissed=false;
    let hostRoot=null, hostFrame=null;
    try{
      if(root.parent!==root&&new URLSearchParams(root.location.search).get("phoneEmbed")==="1"){
        hostRoot=root.parent.document.documentElement;hostFrame=root.frameElement;
      }
    }catch(_){}
    const roomVisible=()=>!d.hidden&&(!hostRoot||(!hostRoot.ownerDocument.hidden&&
      hostRoot.dataset.slPhoneView==="room"&&hostFrame?.isConnected&&!hostFrame.hidden));
    const overlays='dialog[open],#studylab-auth-gateway:not([hidden]),.profile-dialog:not([hidden]),.sl-pv-dialog:not([hidden]),.sl-plus-dialog:not([hidden])';
    const currentUser=()=>{const u=account()?.getUser?.();return u&&!u.is_anonymous?u.id:null;};
    const stopped=()=>timer?.ready===true&&!timer.isStudying&&timer.sessionPresenceState!=="away";
    const available=()=>roomCelebrationEligible()&&roomVisible()&&stopped()&&
      !d.querySelector(overlays)&&!hostRoot?.ownerDocument.querySelector(overlays);
    const reduced=()=>root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||
      d.documentElement.dataset.slLite==="on"||d.documentElement.dataset.slPerformance==="lite";
    function close(){
      generation++;
      if(modal){
        const node=modal;modal=null;active=null;
        if(node.open)node.close();
        node.remove();
      }
      if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});
      priorFocus=null;
    }
    function render(from,to,uid,demo=false,mask=0){
      if(modal||(!demo&&!available())||!roomCelebrationEligible()||(mask&&!achievementDesktopEligible()))return;
      const hasLevel=Number.isInteger(from)&&Number.isInteger(to)&&from>=1&&to<=20&&to>from;
      const awards=achievementDefs.filter((_,i)=>mask&(1<<i));
      if(!hasLevel&&!awards.length)return;
      const tier=hasLevel?["silver","azure","amethyst","gold"][Math.floor((to-1)/5)]:"silver";
      const node=el("dialog","sl-levelup-dialog");
      if(typeof node.showModal!=="function")return;
      node.dataset.visualTier=tier;
      if(awards.length){
        node.dataset.achievementCelebration=hasLevel?"combined":awards.length===1?"single":"multiple";
        node.style.setProperty("--achievement-ink",awards.length===1?awards[0][3]:"#88b5f0");
      }
      node.setAttribute("aria-labelledby","sl-levelup-title");
      node.setAttribute("aria-describedby","sl-levelup-copy");
      if(reduced())node.dataset.reducedMotion="true";
      const content=el("div","sl-levelup-content");
      const headline=hasLevel?(awards.length?"LEVEL UP + ACHIEVEMENTS":"LEVEL UP"):(awards.length===1?"ACHIEVEMENT UNLOCKED":"ACHIEVEMENTS UNLOCKED");
      content.append(el("p","sl-levelup-eyebrow",headline+(demo?" · PREVIEW":"")));
      const art=el("div","sl-levelup-art");
      if(hasLevel||awards.length===1)art.append(el("span","sl-levelup-ring"),el("span","sl-levelup-ring"),hasLevel?roomEmblem({level:to},true):achievementMedal(awards[0]));
      const phone=d.documentElement.hasAttribute("data-sl-phone");
      const sparks=reduced()||(!hasLevel&&awards.length>1)?0:phone?8:awards.length?12:16;
      for(let i=0;i<sparks;i++){
        const spark=el("span","sl-levelup-spark");const angle=i*2*Math.PI/sparks,dist=(phone?70:90)+(i%4)*10;
        spark.style.setProperty("--spark-x",Math.cos(angle)*dist+"px");
        spark.style.setProperty("--spark-y",Math.sin(angle)*dist+"px");
        art.append(spark);
      }
      art.setAttribute("aria-hidden","true");if(hasLevel||awards.length===1)content.append(art);
      const title=el("h2","sl-levelup-title",hasLevel?levelNames[to-1]:awards.length===1?awards[0][0]:awards.length+" new achievements");title.id="sl-levelup-title";
      const change=el("p","sl-levelup-change");
      if(hasLevel)change.append(el("span","","Lv. "+from),el("span","","→"),el("strong","","Lv. "+to));
      else if(awards.length===1)change.textContent=awards[0][1];
      else change.hidden=true;
      content.append(title,change);
      if(awards.length&&(hasLevel||awards.length>1)){
        const list=el("div","sl-achievement-celebration-grid");
        for(const def of awards){const tile=el("div","sl-achievement-celebration-item");tile.append(achievementMedal(def),el("strong","",def[0]),el("small","",def[1]));list.append(tile);}
        content.append(list);
      }
      const copy=el("p","sl-levelup-copy",demo?"Animation preview only. Your XP and account are unchanged.":awards.length?"New "+(awards.length===1?"badge":"badges")+" added to your collection.":"New level emblem unlocked. Every study session contributes to your progress.");copy.id="sl-levelup-copy";
      const error=el("p","sl-levelup-error");error.setAttribute("role","status");error.hidden=true;
      const confirm=button("sl-levelup-continue","Continue");
      const later=button("sl-levelup-later","Not now");
      const actions=el("div","sl-levelup-actions");actions.append(confirm,later);
      content.append(copy,error,actions);node.append(content);d.body.append(node);
      modal=node;active={uid,to,demo,mask};priorFocus=d.activeElement;
      async function acknowledge(){
        if(busy||modal!==node)return;
        if(demo){close();return;}
        if(currentUser()!==uid){close();return;}
        busy=true;confirm.disabled=true;later.disabled=true;error.hidden=true;
        try{
          if(mask){
            const result=await rpc("studylab_milestone_celebrations_ack",{p_level:hasLevel?to:null,p_mask:mask});
            if(!Number.isInteger(result?.achievement_mask)||(result.achievement_mask&mask)!==mask||(hasLevel&&result.level<to))throw Error("Acknowledgment unavailable");
          }else{
            const result=await rpc("studylab_level_celebration_ack",{p_level:to});
            if(!Number.isInteger(result)||result<to)throw Error("Acknowledgment unavailable");
          }
          if(modal===node)close();
        }catch(_){
          if(modal===node){error.textContent="Could not save yet. Retry or choose Not now.";error.hidden=false;}
        }finally{busy=false;if(modal===node){confirm.disabled=false;later.disabled=false;}}
      }
      function defer(){if(busy)return;if(!demo)dismissed=true;close();}
      confirm.addEventListener("click",acknowledge);
      later.addEventListener("click",defer);
      node.addEventListener("cancel",event=>{event.preventDefault();defer();});
      try{node.showModal();confirm.focus({preventScroll:true});}catch(_){close();}
    }
    async function check(force=false){
      const uid=currentUser();
      if(active&&!active.demo&&(active.uid!==uid||!roomCelebrationEligible()||!roomVisible()||!stopped()))close();
      if(!uid||modal||opening||busy||!available()||dismissed||(!force&&Date.now()-requestedAt<15000))return;
      const run=revision;
      opening=true;requestedAt=Date.now();
      try{
        let result;
        if(achievementDesktopEligible()){
          try{result=await rpc("studylab_milestone_celebrations_pending");}
          catch(_){result=await rpc("studylab_level_celebration_pending");}
        }else result=await rpc("studylab_level_celebration_pending");
        const from=result?.from_level,to=result?.to_level;
        const hasLevel=Number.isInteger(from)&&Number.isInteger(to)&&from>=1&&to<=20&&from<to;
        const mask=achievementDesktopEligible()&&Number.isInteger(result?.achievement_mask)?result.achievement_mask&achievementMask:0;
        if(run!==revision||currentUser()!==uid||!available()||(!hasLevel&&!mask))return;
        const token=generation;
        // Only animate the visible bar; do not alter its authoritative value.
        const rect=bar.getBoundingClientRect();
        if(hasLevel&&!reduced()&&!bar.hidden&&rect.height>0&&rect.top>=0&&rect.bottom<=root.innerHeight){
          bar.classList.add("sl-levelup-filling");
          await new Promise(resolve=>root.setTimeout(resolve,420));
          bar.classList.remove("sl-levelup-filling");
        }
        if(run===revision&&token===generation&&currentUser()===uid&&available())render(from,to,uid,false,mask);
      }catch(_){/* Missing migration/offline: leave XP and the pending milestone untouched. */}
      finally{opening=false;}
    }
    root.addEventListener("studylab:study-room-timer",event=>{
      const wasStopped=stopped();timer=event.detail;
      if(!stopped()&&active&&!active.demo)close();
      if(stopped()&&!wasStopped)void check(true);
    });
    root.addEventListener("studylab:layout-change",()=>{if(!roomCelebrationEligible()||(active?.mask&&!achievementDesktopEligible()))close();void check(true);});
    let wasVisible=roomVisible();
    function visibilityChanged(){
      const visible=roomVisible();
      if(!visible){revision++;close();}
      if(visible&&!wasVisible){dismissed=false;requestedAt=0;void check(true);}
      wasVisible=visible;
    }
    d.addEventListener("visibilitychange",visibilityChanged);
    if(hostRoot){
      const observer=new MutationObserver(visibilityChanged);
      observer.observe(hostRoot,{attributes:true,attributeFilter:["data-sl-phone-view"]});
      if(hostFrame)observer.observe(hostFrame,{attributes:true,attributeFilter:["hidden"]});
      hostRoot.ownerDocument.addEventListener("visibilitychange",visibilityChanged);
      root.addEventListener("pagehide",()=>{observer.disconnect();hostRoot.ownerDocument.removeEventListener("visibilitychange",visibilityChanged);},{once:true});
    }
    root.addEventListener("online",()=>void check(true));
    function reset(){revision++;requestedAt=0;dismissed=false;close();}
    // Explicit demo on Netlify deploy previews only. No RPC or XP writes.
    if(/^deploy-preview-\d+--studylablk\.netlify\.app$/i.test(root.location.hostname)&&new URLSearchParams(root.location.search).get("levelupDemo")==="1"){
      const demo=button("sl-levelup-demo","Preview level-up animation");
      demo.addEventListener("click",()=>{if(!modal&&roomCelebrationEligible())render(3,4,null,true);});
      panel.append(demo);
    }
    if(/^deploy-preview-\d+--studylablk\.netlify\.app$/i.test(root.location.hostname)&&new URLSearchParams(root.location.search).get("achievementDemo")==="1"){
      const demo=el("div","sl-achievement-demo");
      const select=el("select","");select.setAttribute("aria-label","Achievement preview");
      achievementDefs.forEach((def,i)=>{if(achievementMask&(1<<i)){const opt=el("option","",def[0]);opt.value=String(1<<i);select.append(opt);}});
      for(const [label,mask] of [["Three achievements",11],["Level + achievements",11]]){const opt=el("option","",label);opt.value=label.startsWith("Level")?"combined":String(mask);select.append(opt);}
      const btn=button("sl-levelup-demo","Preview achievement unlock");
      btn.addEventListener("click",()=>{if(achievementDesktopEligible()){const combined=select.value==="combined";render(combined?3:null,combined?4:null,null,true,combined?11:Number(select.value));}});
      demo.append(select,btn);panel.append(demo);
    }
    return {check,reset};
  }

  function mountProgress(panel) {
    const slot = el("section", "sl-xp-progress");
    const header = el("div", "sl-xp-progress-header");
    const desktopLevel = el("span", "sl-room-desktop-level");
    const points = el("strong", "sl-xp-full");
    const label = el("p", "sl-xp-caption", "Loading XP…");
    const bar = el("progress", "sl-xp-progress-bar");
    bar.setAttribute("aria-label", "Progress to the next level");
    bar.max = 100;
    bar.hidden = true;
    const celebration = el("p", "sl-xp-celebration");
    celebration.setAttribute("role", "status");
    celebration.hidden = true;
    const levelName=el("p","sl-room-level-name");
    slot.append(header,levelName,label,bar,celebration);
    panel.querySelector(".sl-head")?.after(slot);
    function collectionSection(title,subtitle,key){
      const details=el("details","sl-room-collection");
      details.dataset.collectionKey=key;
      const phone=()=>Boolean(d.documentElement.dataset.slPhone);
      try{details.open=phone()||root.localStorage.getItem("sl-room-collection:"+key)!=="closed";}catch(_){details.open=true;}
      const summary=el("summary","sl-room-collection-head");
      const copy=el("div","sl-room-collection-copy");
      copy.append(el("h2","",title),el("p","sl-sub",subtitle));
      const count=el("span","sl-room-collection-count");
      summary.append(copy,count,el("span","sl-room-collection-chevron"));
      const grid=el("div","sl-room-collection-grid");
      details.append(summary,grid);
      details.addEventListener("toggle",()=>{if(phone()){if(!details.open)details.open=true;return;}try{root.localStorage.setItem("sl-room-collection:"+key,details.open?"open":"closed");}catch(_){}});
      panel.append(details);
      return {details,grid,count};
    }
    let gallery,achievements;
    if(inRoom()){
      gallery=collectionSection("Level Collection","Your unlocked level emblems","levels");
      achievements=collectionSection("Achievements","Milestones in your academic journey","achievements");
    }
    function updateCollection(state,value){
      if(!gallery)return;
      gallery.details.hidden=!state;
      if(!state){gallery.grid.replaceChildren();levelName.textContent="";return;}
      levelName.textContent=levelNames[state.level-1];
      gallery.count.textContent=state.level+" / "+thresholds.length+" unlocked";
      const points=xpValue(value);
      const previewStart=Math.max(1,Math.min(state.level-1,thresholds.length-2));
      gallery.grid.replaceChildren(...thresholds.map((required,i)=>{
        const level=i+1,unlocked=level<=state.level,current=level===state.level;
        const card=el("article","sl-room-collection-card");
        card.dataset.level=String(level);
        if(d.documentElement.dataset.slPhone&&level>=previewStart&&level<previewStart+3)card.dataset.phonePreview="true";
        card.dataset.state=current?"current":unlocked?"unlocked":"locked";
        if(current)card.setAttribute("aria-current","true");
        const artwork=el("div","sl-room-collection-art");
        artwork.append(roomEmblem({level},true,true));
        card.append(artwork,el("strong","sl-room-collection-label","Level "+level),
          el("p","sl-room-collection-meta",levelNames[i]),
          el("p","sl-room-collection-meta",numberFormat.format(required)+" XP required"));
        const status=el("p","sl-room-collection-status",current?"Current level":unlocked?"✓ Unlocked":numberFormat.format(points)+" / "+numberFormat.format(required)+" XP");
        card.append(status);
        if(!unlocked){
          const progress=el("progress","sl-room-collection-progress");progress.max=required;progress.value=Number(points);
          progress.setAttribute("aria-label","XP towards Level "+level);card.append(progress);
        }
        return card;
      }));
    }
    let achievementSignature="";
    function updateAchievements(){
      if(!achievements)return;
      const facts=root.StudyRoomHistory?.getAchievementFacts?.()||{};
      const user=account()?.getUser?.();
      const eligible=!!user&&!user.is_anonymous;
      const states=achievementDefs.map(def=>{
        const v=eligible?facts[def[4]]:undefined;
        return ["goal","revision","partner"].includes(def[4])?"planned":v===true?"unlocked":v===false?"locked":"unknown";
      });
      const signature=JSON.stringify(states);
      if(signature===achievementSignature)return;
      achievementSignature=signature;
      const phonePreview=new Set();
      if(d.documentElement.dataset.slPhone){
        states.forEach((state,i)=>{if(state==="unlocked"&&phonePreview.size<2)phonePreview.add(i);});
        const next=states.findIndex(state=>state==="locked");
        const pending=next<0?states.findIndex(state=>state!=="unlocked"):next;
        if(pending>=0)phonePreview.add(pending);
        for(let i=0;i<states.length&&phonePreview.size<3;i++)phonePreview.add(i);
      }
      achievements.grid.replaceChildren(...achievementDefs.map((def,i)=>{
        const [name,description,icon,color]=def, state=states[i];
        const card=el("article","sl-room-collection-card");card.dataset.state=state;
        if(phonePreview.has(i))card.dataset.phonePreview="true";
        const art=el("div","sl-room-collection-art sl-room-achievement-art");
        art.append(achievementMedal(def));
        card.append(art,el("strong","sl-room-collection-label",name),el("p","sl-room-collection-meta",description),
          el("p","sl-room-collection-status",state==="unlocked"?"✓ Unlocked":state==="planned"?"Coming soon":state==="unknown"?"Awaiting records":"Locked"));
        return card;
      }));
      achievements.count.textContent=states.filter(x=>x==="unlocked").length+" / "+achievementDefs.length+" unlocked";
    }
    if(gallery)gallery.details.hidden=true;
    if(achievements){
      updateAchievements();
      root.addEventListener("studylab:study-history-updated",updateAchievements);
      root.addEventListener("studylab:achievement-records",updateAchievements);
      root.addEventListener("studylab-profile-updated",updateAchievements);
    }
    const levelCelebration=mountLevelCelebration(panel,bar);
    root.addEventListener("studylab:achievement-records",()=>{if(achievementDesktopEligible())void levelCelebration.check();});
    root.addEventListener("studylab:study-history-updated",()=>{if(achievementDesktopEligible())void levelCelebration.check();});
    let savedAt = "", viewerId, lastValue, lastLevel, pending = false, queued = false, requestedAt = 0;

    async function refresh(force = false) {
      if (d.hidden || (!force && Date.now() - requestedAt < 15000)) return;
      if (pending) { if (force) queued = true; return; }
      const user = account()?.getUser?.();
      if (!user || user.is_anonymous) {
        if (viewerId || !d.hidden) label.textContent = "Sign in to earn XP.";
        header.replaceChildren();
        syncRoomEmblem(slot, null, true);
        updateCollection(null);
        bar.hidden = true;
        celebration.hidden = true;
        if(viewerId)levelCelebration.reset();
        viewerId = lastValue = lastLevel = undefined;
        return;
      }
      if (viewerId !== user.id) {
        levelCelebration.reset();
        viewerId = user.id;
        lastValue = lastLevel = undefined;
        header.replaceChildren();
        syncRoomEmblem(slot, null, true);
        updateCollection(null);
        bar.hidden = true;
        celebration.hidden = true;
      }
      pending = true;
      requestedAt = Date.now();
      try {
        const value = (await totals([user.id]))[user.id];
        if (account()?.getUser?.()?.id !== user.id) return;
        const state = progression(value);
        if (!state) {
          header.replaceChildren();
          syncRoomEmblem(slot, null, true);
        updateCollection(null);
          label.textContent = "Complete your StudyLab profile to see XP.";
          bar.hidden = true;
          return;
        }
        if (value === lastValue && !bar.hidden) {
          void levelCelebration.check();
          label.textContent = state.target === null ? "Max level reached"
            : numberFormat.format(state.remaining) + " XP to Level " + (state.level + 1);
          return;
        }
        amount(points, value);
        header.replaceChildren(levelBadge(state), points);
        if (inRoom()) {
          desktopLevel.textContent = "Level " + state.level;
          header.insertBefore(desktopLevel, points);
          syncRoomEmblem(slot, state, true);
          updateCollection(state,value);
          updateAchievements();
        }
        bar.hidden = false;
        bar.value = state.progress;
        bar.setAttribute("aria-valuetext", Math.floor(state.progress) + "%");
        label.textContent = state.target === null ? "Max level reached"
          : numberFormat.format(state.remaining) + " XP to Level " + (state.level + 1);
        if (!roomCelebrationEligible() && lastLevel && state.level > lastLevel) {
          celebration.hidden = false;
          celebration.textContent = "You reached Level " + state.level + "!";
          celebration.classList.remove("is-celebrating");
          root.requestAnimationFrame(() => celebration.classList.add("is-celebrating"));
        } else if (lastLevel && state.level < lastLevel) {
          celebration.hidden = true;
        }
        lastLevel = state.level;
        lastValue = value;
        void levelCelebration.check();
        d.dispatchEvent(new CustomEvent("studylab:xp-changed", {detail: {id: user.id, xp: value}}));
      } catch (_) {
        label.textContent = header.childElementCount
          ? "Couldn’t refresh your XP." : "XP is temporarily unavailable.";
      } finally {
        pending = false;
        if (queued) { queued = false; void refresh(true); }
      }
    }

    ownRefresh = () => void refresh(true);
    root.addEventListener("studylab:study-room-timer", event => {
      const nextSavedAt = event.detail?.updatedAt;
      if (nextSavedAt && nextSavedAt !== savedAt) {
        savedAt = nextSavedAt;
        void refresh();
      }
    });
    root.setInterval(refresh, 60000);
    root.addEventListener("online", ownRefresh);
    root.addEventListener("studylab-profile-updated", ownRefresh);
    d.addEventListener("visibilitychange", () => { if (!d.hidden) ownRefresh(); });
    void refresh(true);
  }

  root.StudyLabXP = Object.freeze({
    showProfile, profileStats, mountProgress, rpc, refreshOwn: () => ownRefresh?.()
  });

  function init() {
    const grid = d.getElementById("peopleGrid");
    const rankings = d.getElementById("leaderboardSection");
    if (grid) mountLiveGrid(grid);
    if (rankings) mountRankings(rankings);
  }
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", init, {once: true});
  else init();
})(typeof window === "undefined" ? globalThis : window);
