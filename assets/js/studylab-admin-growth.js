(function () {
  "use strict";

  const ranges = [
    ["today", "Today"], ["yesterday", "Yesterday"], ["7", "Last 7 days"],
    ["30", "Last 30 days"], ["90", "Last 90 days"], ["365","Last 365 days"], ["week", "This week"],
    ["month", "This month"], ["year", "This year"], ["lifetime", "Lifetime"],
    ["custom", "Custom range"],
  ];
  const number = new Intl.NumberFormat("en-LK");
  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function metricGrid(items) {
    const grid=element("div",null,"slgrowth-kpi-grid");
    for(const [label,value,note] of items){const card=element("div",null,"slgrowth-kpi");card.append(element("span",label),element("strong",value==null?"Unavailable":String(value)));if(note)card.append(element("small",note));grid.append(card);}
    return grid;
  }
  function barReport(host,items,formatter) {
    const max=Math.max(1,...items.map(i=>Number(i[1])||0));
    const graph=element("div",null,"slgrowth-bars");
    for(const [label,value] of items){const col=element("div",null,"slgrowth-bar-col");const track=element("div",null,"slgrowth-bar-track");const bar=element("button",null,"slgrowth-bar-fill");bar.type="button";bar.style.height=Math.max(0,Math.min(100,100*Number(value)/max))+"%";const description=label+" · "+formatter(value);bar.title=description;bar.setAttribute("aria-label",description);const val=element("small",formatter(value));track.append(bar);col.append(val,track,element("span",label));graph.append(col);}
    host.append(graph);
  }
  function chart(host, periods, financial = false) {
    if(!Array.isArray(periods)||!periods.length){host.append(element("p","No recorded data for this period.","sladmin-empty"));return;}
    const chart = element("div", null, financial ? "slgrowth-chart slgrowth-chart-revenue" : "slgrowth-chart");
    const detail = element("p", "Focus or select a point for details.", "slgrowth-detail");
    detail.setAttribute("aria-live", "polite");
    const max = Math.max(1, ...periods.map(({ total }) => Number(total)));
    const coordinates = periods.map(({ total }, index) => [
      periods.length === 1 ? 500 : 18 + 964 * index / (periods.length - 1),
      12 + 168 * (1 - Number(total) / max),
    ]);
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 1000 190");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const points = coordinates.map((pair) => pair.join(",")).join(" ");
    const area = document.createElementNS(ns, "polygon");
    area.setAttribute("points", coordinates[0][0] + ",190 " + points + " " +
      coordinates[coordinates.length - 1][0] + ",190");
    const line = document.createElementNS(ns, "polyline");
    line.setAttribute("points", points);
    svg.append(area, line);
    chart.append(svg);
    const marker=element("div",null,"slgrowth-chart-marker");marker.hidden=true;marker.setAttribute("aria-hidden","true");chart.append(marker);
    for (const [index, period] of periods.entries()) {
      const label = period.start + " to " + period.end + " · " + (financial
        ? money(period.total) + " confirmed"
        : number.format(period.total) + " registered · " + number.format(period.added) + " new");

      const point = element("button", null, "slgrowth-point");
      point.type = "button";
      point.title = label;
      point.setAttribute("aria-label", label);
      point.style.left = coordinates[index][0] / 10 + "%";
      point.style.width = (periods.length===1?100:Math.min(100,964/(periods.length-1)/10))+"%";
      for (const action of ["focus", "mouseenter", "click"]) {
        point.addEventListener(action, () => { detail.textContent = label; marker.style.left=point.style.left;marker.hidden=false; });
      }
      chart.append(point);
    }
    chart.addEventListener("pointerleave",()=>{if(!chart.contains(document.activeElement))marker.hidden=true;});
    chart.addEventListener("focusout",event=>{if(!chart.contains(event.relatedTarget))marker.hidden=true;});
    const axis = element("div", null, "slgrowth-axis");
    axis.append(element("span", periods[0].start), element("span", periods[periods.length - 1].end));
    host.append(chart, axis, detail);
  }

  function render(host, api) {
    const panel = element("article", null, "sladmin-card slgrowth");
    const toolbar = element("form", null, "slgrowth-toolbar");
    const range = element("select");
    range.setAttribute("aria-label", "Reporting period");
    for (const [key, label] of ranges) {
      const option = element("option", label);
      option.value = key;
      range.append(option);
    }
    range.value = "30";
    const dates = element("div", null, "slgrowth-dates");
    dates.hidden = true;
    const inputs = ["Start date", "End date"].map((label) => {
      const input = element("input");
      input.type = "date";
      input.setAttribute("aria-label", label);
      dates.append(input);
      return input;
    });
    const apply = element("button", "Apply");
    apply.type = "submit";
    const presets=element("div",null,"slgrowth-presets");
    for(const [key,label] of [["7","7D"],["30","30D"],["90","90D"],["365","1Y"]]){const button=element("button",label);button.type="button";button.dataset.range=key;button.onclick=()=>{range.value=key;range.dispatchEvent(new Event("change"));};presets.append(button);}
    toolbar.append(range, dates, apply);
    const results = element("div");
    panel.append(element("h3", "Platform growth"), element("p", "Registered accounts · Sri Lanka time"), presets, toolbar, results);
    host.append(panel);
    let revision = 0;

    async function load() {
      const current = ++revision;
      for(const b of presets.children)b.setAttribute("aria-pressed",String(b.dataset.range===range.value));
      results.setAttribute("aria-busy", "true");
      results.replaceChildren(element("p", "Loading registrations…", "sladmin-loading"));
      try {
        const data = await api.registrationGrowth(range.value, ...inputs.map((input) => input.value || null));
        if (!panel.isConnected || current !== revision) return;
        results.replaceChildren(
          element("strong", number.format(data.total) + " users", "slgrowth-total"),
          element("p", number.format(data.added) + " new" + (data.previous == null ? "" : " · " + number.format(data.previous) + " previous period" + (Number(data.previous)>0?" · "+((Number(data.added)-Number(data.previous))*100/Number(data.previous)).toFixed(1)+"% change in new registrations":"")), "slgrowth-comparison"),
          element("p", "Coverage starts " + (data.coverage_start || "when the first registration is recorded") +
            ". Counts reflect registered accounts still in the system.", "slgrowth-detail"),
        );
        if (Number(data.total) === 0) {
          results.append(element("p", "No registered accounts for this period.", "sladmin-empty"));
        } else {
          chart(results, data.periods);
        }
        if (data.social) social(results, data.social);
        if (api.studyMetrics) {
          const metrics = element("section");
          metrics.append(element("h3","Participation, accounts and Plus revenue"),element("p","Confirmed study time and payments · Sri Lanka time"));
          results.append(metrics);
          try {
            const stats = await api.studyMetrics();
            if (current !== revision || !panel.isConnected) return;
            const cards=metricGrid([
              ["Studied today",stats.today_students==null?null:number.format(stats.today_students),"Confirmed study sessions"],
              ["Online now",null,"Live presence snapshot"],
              ["New registrations today",null],
              ["Active Plus members",stats.active_plus==null?null:number.format(stats.active_plus),"Unique active members"],
              ["Admin-granted Plus",stats.active_plus_granted==null?null:number.format(stats.active_plus_granted),"Complimentary members without an active paid membership"],
              ["Paid Plus members",stats.active_plus_paid==null?null:number.format(stats.active_plus_paid),"Verified live payments only"]
            ]);
            results.insertBefore(cards,metrics);
            const setKpi=(i,value)=>{if(current===revision&&panel.isConnected&&value!=null)cards.children[i].querySelector("strong").textContent=number.format(value);};
            // Older deployments can report exact counts only when both legacy sources
            // establish that there are no live paid memberships. Never infer zero on error.
            if (stats.active_plus_paid==null && api.plusStatus && api.plusBillingSummary) {
              void Promise.all([api.plusStatus(),api.plusBillingSummary("live")]).then(([status,billing])=>{
                const grants=status?.complimentary_count;
                const plans=billing?.plans;
                const noPaid=billing?.environment==="live" && Array.isArray(plans) && plans.length===3 &&
                  plans.every(p=>p.paid_members!=null && Number(p.paid_members)===0) &&
                  billing.confirmed_receipts_minor!=null && Number(billing.confirmed_receipts_minor)===0;
                if(!noPaid || typeof status?.enabled!=="boolean" || grants==null || !Number.isSafeInteger(Number(grants)) || Number(grants)<0)return;
                const activeGrants=status.enabled?Number(grants):0;
                setKpi(3,activeGrants);setKpi(4,activeGrants);setKpi(5,0);
              }).catch(()=>{});
            }
            void Promise.resolve(api.registrationGrowth("today",null,null)).then(today=>setKpi(2,today.added)).catch(()=>{});
            if(api.deviceOverview)void Promise.resolve(api.deviceOverview()).then(presence=>{const counts=["desktop","mobile","tablet","unknown"].map(key=>Number(presence[key]));if(counts.every(Number.isFinite))setKpi(1,counts.reduce((a,b)=>a+b,0));}).catch(()=>{});
            const change = stats.month_students - stats.prior_students;
            const growth = stats.prior_students ? " (" + (100 * change / stats.prior_students).toFixed(1) + "%)" : "";
            const money = value => "Rs. " + number.format(value / 100);
            for (const [label,value] of [
              ["Student profile records",number.format(stats.profiles)],["Registered accounts",number.format(stats.registered)],
              ["Admins",number.format(stats.admins)],["Blue badges",number.format(stats.blue_badges)],
              ["Studied today",number.format(stats.today_students)],["Studied in the last 7 days",number.format(stats.week_students)],
              ["Studied in the last 30 days",number.format(stats.month_students)],["Studied in the preceding 30 days",number.format(stats.prior_students)],
              ["30-day participation change",(change>0?"+":"")+number.format(change)+growth],
              ["Study hours in the last 30 days",number.format(Math.round(stats.month_seconds/360)/10)],
              ["Plus revenue this week",money(stats.week_paid)],["Plus revenue this month",money(stats.month_paid)],["Plus revenue this year",money(stats.year_paid)]
            ]) {
              const row = element("div",null,"slgrowth-control");
              row.append(element("strong",label),element("span",value));
              metrics.append(row);
            }
          } catch (_) {
            if (current === revision) metrics.append(element("p","Participation and revenue metrics are unavailable.","sladmin-empty"));
          }
        }
      } catch (error) {
        if (panel.isConnected && current === revision) {
          results.replaceChildren(element("p", "Registration analytics unavailable. " + error.message, "sladmin-empty"));
        }
      } finally {
        if (current === revision) results.removeAttribute("aria-busy");
      }
    }

    range.addEventListener("change", () => {
      dates.hidden = range.value !== "custom";
      for (const input of inputs) input.required = !dates.hidden;
      if (dates.hidden) void load();
    });
    toolbar.addEventListener("submit", (event) => { event.preventDefault(); void load(); });
    return load();
  }

  function social(host, data) {
    const section = element("section", null, "slgrowth-social");
    section.append(element("h3", "StudyLab Social activity"),
      element("p", "Currently retained activity · Sri Lanka time"));
    const metrics = [["Posts", "posts"], ["Comments", "comments"],
      ["Likes", "likes"], ["Reactions", "reactions"]];
    const maximum = Math.max(1, ...metrics.map(([, key]) => Number(data[key])));
    for (const [label, key] of metrics) {
      const row = element("div", null, "slgrowth-metric");
      const value = Number(data[key]);
      const progress = element("meter");
      progress.max = maximum;
      progress.value = value;
      progress.setAttribute("aria-label", label);
      row.append(element("strong", label + " · " + number.format(value)), progress);
      section.append(row);
    }
    section.append(element("p", number.format(data.contributors) + " distinct contributors"));
    host.append(section);
    if (!data.heatmap.length) {
      section.append(element("p", "No retained Social activity in this period.", "sladmin-empty"));
      return;
    }
    const scroll = element("div", null, "slgrowth-heat-scroll");
    const grid = element("div", null, "slgrowth-heat");
    const detail = element("p", "Select a time slot to see its activity.", "slgrowth-detail");
    detail.setAttribute("aria-live", "polite");
    const cells = new Map(data.heatmap.map(({ day, hour, count }) => [day + ":" + hour, Number(count)]));
    const peak = Math.max(...cells.values());
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    grid.append(element("span"));
    for (let hour = 0; hour < 24; hour++) {
      grid.append(element("small", hour % 4 === 0 ? String(hour).padStart(2, "0") : ""));
    }
    for (const [index, day] of days.entries()) {
      grid.append(element("span", day.slice(0, 3)));
      for (let hour = 0; hour < 24; hour++) {
        const count = cells.get((index + 1) + ":" + hour) || 0;
        const label = day + " " + String(hour).padStart(2, "0") + ":00 · " + number.format(count) + " events";
        const cell = element("button", null, "slgrowth-cell");
        cell.type = "button";
        cell.title = label;
        cell.setAttribute("aria-label", label);
        cell.style.setProperty("--heat", String(count ? .25 + .75 * count / peak : .1));
        for (const action of ["focus", "mouseenter", "click"]) {
          cell.addEventListener(action, () => { detail.textContent = label; });
        }
        grid.append(cell);
      }
    }
    scroll.append(grid);
    section.append(scroll, element("p", "Low → High · intensity scaled to the busiest time slot"), detail);
  }

  function money(value) {
    const total = BigInt(value);
    return "Rs. " + number.format(total / 100n) + "." + String(total % 100n).padStart(2, "0");
  }

  async function expenses(host, api) {
    const panel = element("article", null, "sladmin-card slgrowth");
    const form = element("form", null, "slgrowth-toolbar");
    const category = element("select");
    for (const value of ["Netlify", "Supabase", "Domain", "AI provider", "Other"]) {
      category.append(element("option", value));
    }
    category.setAttribute("aria-label", "Expense category");
    const amount = element("input");
    amount.inputMode = "decimal";
    amount.placeholder = "Amount in LKR";
    amount.setAttribute("aria-label", "Amount in LKR");
    amount.required = true;
    const date = element("input");
    date.type = "date";
    date.setAttribute("aria-label", "Expense date");
    date.required = true;
    const note = element("input");
    note.placeholder = "Note";
    note.setAttribute("aria-label", "Expense note");
    note.maxLength = 300;
    const save = element("button", "Record expense");
    const cancel = element("button", "Cancel correction");
    cancel.type = "button";
    cancel.hidden = true;
    const next = element("button", "Load older expenses");
    next.type = "button";
    next.hidden = true;
    const list = element("div");
    const feedback = element("p", "Loading operating expenses…");
    feedback.setAttribute("role", "status");
    const readOnly = api.preview || api.connectedPreview;
    form.hidden = readOnly;
    form.append(category, amount, date, note, save, cancel);
    panel.append(element("h3", "Operating expenses"), element("p", "Manually recorded LKR entries"), form, feedback, list, next);
    host.append(panel);
    let correcting = null;
    let cursor = null;
    function reset() {
      correcting = null;
      form.reset();
      note.required = false;
      cancel.hidden = true;
      save.textContent = "Record expense";
    }
    cancel.addEventListener("click", reset);
    async function load(before = null) {
      next.disabled = true;
      try {
        const rows = await api.expenses(before);
        if (!panel.isConnected) return;
        if (before === null) list.replaceChildren();
        feedback.textContent = list.children.length || rows.length ? "" : "No operating expenses recorded.";
        for (const entry of rows) {
          const row = element("div", null, "slgrowth-control");
          const copy = element("div");
          copy.append(element("strong", entry.category + " · " + money(entry.amount_minor)),
            element("p", entry.incurred_on + (entry.corrected ? " · Superseded" : "") +
              (entry.supersedes ? " · Corrects entry " + entry.supersedes : "")),
            element("small", entry.note));
          row.append(copy);
          if (!readOnly && !entry.corrected) {
            const edit = element("button", "Correct");
            edit.type = "button";
            edit.addEventListener("click", () => {
              correcting = entry.id;
              category.value = entry.category;
              amount.value = money(entry.amount_minor).slice(4).replace(/,/g, "");
              date.value = entry.incurred_on;
              note.value = "";
              note.required = true;
              cancel.hidden = false;
              save.textContent = "Save correction";
              amount.focus();
            });
            row.append(edit);
          }
          list.append(row);
        }
        cursor = rows.at(-1)?.id || null;
        next.hidden = rows.length < 25;
      } catch (error) {
        feedback.textContent = error.message || "Expense ledger unavailable.";
      } finally {
        next.disabled = false;
      }
    }
    next.addEventListener("click", () => { void load(cursor); });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const match = /^(\d{1,15})(?:\.(\d{1,2}))?$/.exec(amount.value.trim());
      const minor = match && BigInt(match[1]) * 100n + BigInt((match[2] || "").padEnd(2, "0"));
      if (!minor) {
        feedback.textContent = "Enter a positive LKR amount with up to two decimal places.";
        return;
      }
      save.disabled = true;
      try {
        await api.recordExpense({
          p_category: category.value, p_amount_minor: String(minor), p_incurred_on: date.value,
          p_note: note.value, p_supersedes: correcting,
        });
        reset();
        await load();
      } catch (error) {
        feedback.textContent = error.message;
      } finally {
        save.disabled = false;
      }
    });
    await load();
  }

  async function revenue(host, api) {
    const panel = element("article", null, "sladmin-card slgrowth");
    const state = element("p", "Loading verified live payment records…");
    panel.append(element("h3", "Revenue overview"), state);
    host.append(panel);
    void expenses(host, api);
    try {
      const summary = await api.revenuePeriods();
      if (!panel.isConnected) return;
      if (!summary) {
        state.textContent = "Live payment ledger unavailable.";
        return;
      }
      state.textContent = summary.confirmed_count
        ? "Confirmed receipts · Sri Lanka time"
        : "No confirmed live receipts in the ledger.";
      const stats = element("div", null, "slgrowth-revenue-grid slgrowth-kpi-grid");
      const periods = [["Weekly earnings", "week"], ["Monthly earnings", "month"],
        ["Yearly earnings", "year"], ["Lifetime earnings", "lifetime"],["Today","today"]];
      for (const [label, key] of periods) {
        const amount = money(summary[key]);
        const card = element("div",null,"slgrowth-kpi");
        card.append(element("span", label), element("strong", amount, "slgrowth-total"));
        const prior=key==="week"?summary.prior_week:key==="month"?summary.prior_month:null;
        if(prior!=null&&Number(prior)>0){const delta=(Number(summary[key])-Number(prior))*100/Number(prior);card.append(element("small",(delta>=0?"+":"")+delta.toFixed(1)+"% vs previous complete "+(key==="week"?"week":"month")+" (current period to date)"));}
        stats.append(card);
      }
      panel.append(stats);
      if(summary.plus_minor!=null&&summary.ads_minor!=null){
        const split=element("section",null,"slgrowth-breakdown");const title=element("h4","Revenue breakdown");
        const filters=element("div",null,"slgrowth-presets");const body=element("div");
        function renderSplit(monthly){
          const plus=monthly?summary.month_plus_minor:summary.plus_minor,ads=monthly?summary.month_ads_minor:summary.ads_minor;
          body.replaceChildren();
          for(const b of filters.children)b.setAttribute("aria-pressed",String((b.dataset.period==="month")===monthly));
          if(plus==null||ads==null){body.append(element("p","Revenue split unavailable for this period."));return;}
          const total=Number(plus)+Number(ads);body.append(element("strong",money(BigInt(plus)+BigInt(ads)),"slgrowth-total"),element("p","Confirmed gross receipts"));
          const track=element("div",null,"slgrowth-split-track");for(const [key,value] of [["plus",plus],["ads",ads]]){const part=element("span",null,"slgrowth-split-"+key);part.style.width=(total>0?100*Number(value)/total:0)+"%";track.append(part);}body.append(track);
          for(const [name,value] of [["StudyLab Plus",plus],["StudyLab Ads",ads]]){const row=element("div",null,"slgrowth-control");row.append(element("span",name),element("strong",money(value)));body.append(row);}
        }
        for(const [period,label] of [["month","This month"],["lifetime","Lifetime"]]){const b=element("button",label);b.type="button";b.dataset.period=period;b.onclick=()=>renderSplit(period==="month");filters.append(b);}
        split.append(title,filters,body);renderSplit(summary.month_plus_minor!=null&&summary.month_ads_minor!=null);panel.append(split);
      }
      if (summary.confirmed_count && summary.monthly.some((period) => BigInt(period.total) > 0n)) {
        panel.append(element("h4", "Monthly confirmed revenue"));
        chart(panel, summary.monthly, true);
      }
      panel.append(element("p", "Processing fee and profit totals are unavailable.", "sladmin-empty"));

    } catch (_) {
      if (panel.isConnected) state.textContent = "Live payment ledger unavailable.";
    }
  }

  async function controls(host, api) {
    const panel = element("article", null, "sladmin-card slgrowth");
    const title = element("h3", "Platform Controls");
    const feedback = element("p", "Loading feature settings…");
    feedback.setAttribute("role", "status");
    const rows = element("div");
    const retry = element("button", "Refresh settings");
    retry.type = "button";
    retry.addEventListener("click", load);
    const adRows=element("section",null,"slgrowth-ad-controls");
    panel.append(title, feedback, rows, adRows, retry);
    host.append(panel);
    async function refreshAdvertising(){
      adRows.replaceChildren(element("h3","Advertising publication"),element("p","Control new purchases and renewals. Existing paid campaigns and official admin messages are not cancelled."));
      if(!api.adSettings||api.preview){adRows.append(element("p","Advertising settings unavailable in this preview."));return;}
      try{
        const settings=await api.adSettings();
        const controls=[
          ["publication_enabled","All paid advertising","Master sales switch"],
          ["popup_publication_enabled","Publish pop-up ads","Master switch for all three placements"],
          ["left_publication_enabled","Left pop-up ads","Left placement"],
          ["center_publication_enabled","Centre pop-up ads","Centre placement"],
          ["right_publication_enabled","Right pop-up ads","Right placement"],
          ["banner_publication_enabled","Publish announcement ads","Announcement carousel"]
        ];
        if(!settings||controls.some(([key])=>typeof settings[key]!=="boolean"))throw Error("Advertising publication controls need the latest database migration.");
        for(const [key,name,description] of controls){
          const child=["left_publication_enabled","center_publication_enabled","right_publication_enabled"].includes(key);
          const parentOff=key!=="publication_enabled"&&(!settings.publication_enabled||(child&&!settings.popup_publication_enabled));
          const deliveryOff=key==="banner_publication_enabled"?settings.banner_enabled===false:(child||key==="popup_publication_enabled")&&settings.popup_enabled===false;
          const row=element("section",null,"slgrowth-control"+(child?" slgrowth-ad-child":""));
          const label=element("div");
          label.append(element("h4",name),element("p",description),element("strong",!settings[key]?"Disabled":parentOff?"Paused by master switch":deliveryOff?"Delivery disabled in campaign settings":"Enabled",settings[key]&&!parentOff&&!deliveryOff?"slgrowth-enabled":""));
          const toggle=element("button",settings[key]?"On":"Off","slgrowth-ad-toggle");
          toggle.type="button";toggle.setAttribute("role","switch");toggle.setAttribute("aria-checked",String(settings[key]));toggle.setAttribute("aria-label",name);
          toggle.disabled=!!api.connectedPreview;
          toggle.onclick=async()=>{
            for(const b of adRows.querySelectorAll("button"))b.disabled=true;
            try{await api.adSettings({[key]:!settings[key]});await refreshAdvertising();feedback.textContent=name+" updated.";}
            catch(error){feedback.textContent=error.message||"Could not update advertising settings.";await refreshAdvertising();}
          };
          row.append(label,toggle);adRows.append(row);
        }
      }catch(error){adRows.append(element("p",error.message||"Advertising settings unavailable."));}
    }
    async function refresh() {
      const settings = await api.platformStatus();
      if (!panel.isConnected) return;
      feedback.textContent = settings.every((setting) => setting.enabled)
        ? "Operational" : "Maintenance active";
      if (api.preview) feedback.textContent += " · Changes stay in this preview";
      if (api.connectedPreview) feedback.textContent += " · Use the live dashboard to make changes";
      rows.replaceChildren();
      for (const setting of settings) {
        const labels={chat:["Live Chat","Control platform messaging"],social:["StudyLab Social","Control community posts and interactions"],manual_study:["Add Missed Study Time","Pause new manual study entries and edits for all users. Existing reports and the live timer are unaffected."]};
        const [name,description]=labels[setting.feature]||[setting.feature,"Platform service"];
        const row = element("section", null, "slgrowth-control");
        const label = element("div");
        const state = element("strong", setting.unavailable ? "Unavailable" : setting.enabled ? "Enabled" : "Disabled",
          setting.enabled ? "slgrowth-enabled" : "");
        label.append(element("h4", name), element("p", description), state);
        if (setting.message) label.append(element("p", setting.message));
        if (setting.modified_at) {
          const date = new Date(setting.modified_at).toLocaleString("en-LK", {timeZone: "Asia/Colombo"});
          label.append(element("small", date + (setting.modified_by ? " · " + setting.modified_by : "")));
        }
        const action = element("button", setting.enabled ? "Disable" : "Enable",
          setting.enabled ? "sladmin-danger" : "");
        action.type = "button";
        action.disabled = !!api.connectedPreview || !!setting.unavailable;
        action.setAttribute("aria-label",(setting.enabled?"Disable ":"Enable ")+name);
        action.addEventListener("click", async () => {
          let message = "";
          if (setting.enabled) {
            message = window.prompt("Disable " + name + "? Enter an optional maintenance message, then select OK.",setting.feature==="manual_study"?"This service is temporarily disabled.":"");
            if (message === null) return;
            if (message.length > 300) {
              feedback.textContent = "Use a maintenance message of 300 characters or fewer.";
              return;
            }
          }
          action.disabled = true;
          try {
            await api.setPlatformFeature(setting.feature, !setting.enabled, message);
            await refresh();
          } catch (error) {
            feedback.textContent = error.message;
            action.disabled = false;
          }
        });
        row.append(label, action);
        rows.append(row);
      }
    }
    async function load() {
      retry.disabled = true;
      try {
        await Promise.all([refresh(),refreshAdvertising()]);
      } catch (error) {
        rows.replaceChildren();
        if (panel.isConnected) feedback.textContent = error.message || "Platform settings unavailable.";
      } finally {
        retry.disabled = false;
      }
    }
    await load();
  }

  async function health(host, api) {
    const panel = element("article", null, "sladmin-card slgrowth");
    const results = element("div");
    const button = element("button", "Check again");
    button.type = "button";
    panel.append(element("h3", "System Health"), results, button);
    host.append(panel);
    async function run() {
      button.disabled = true;
      results.setAttribute("aria-busy", "true");
      results.replaceChildren(element("p", "Checking dashboard connections…"));
      const started = performance.now();
      const [database, billing] = await Promise.allSettled([
        api.platformStatus().then(() => Math.round(performance.now() - started)),
        fetch("/.netlify/functions/payhere",{cache:"no-store"}).then(async response => {
          if (!response.ok) throw Error("Checkout endpoint unavailable");
          return response.json();
        }),
      ]);
      if (!panel.isConnected) return;
      results.replaceChildren();
      const checks = [
        ["Supabase admin API", database.status === "fulfilled"
          ? "Responded in " + database.value + " ms" : "Unavailable"],
        ["PayHere checkout", billing.status === "fulfilled"
          ? billing.value.enabled ? (billing.value.environment === "sandbox" ? "Sandbox configured" : "Live checkout configured") : "Checkout disabled or missing configuration"
          : "Checkout endpoint unavailable"],
        ["Netlify credits and bandwidth", "Usage data integration not configured"],
        ["Supabase usage and limits", "Usage data integration not configured"],
        ["AI provider usage and limits", "Usage data integration not configured"],
      ];
      for (const [label, value] of checks) {
        const row = element("div", null, "slgrowth-control");
        row.append(element("strong", label), element("span", value));
        results.append(row);
      }
      results.append(element("p", "Checked " + new Date().toLocaleString("en-LK", {timeZone: "Asia/Colombo"}), "slgrowth-detail"));
      results.removeAttribute("aria-busy");
      button.disabled = false;
    }
    button.addEventListener("click", run);
    await run();
  }

  async function campaigns(host, api) {
    const panel = element("article", null, "sladmin-card slgrowth");
    const form = element("form", null, "slgrowth-toolbar");
    const placement = element("select");
    for (const [key, label] of [["banner", "Announcement banner"], ["left", "Left pop-up"],
      ["right", "Right pop-up"], ["center", "Centre pop-up"]]) {
      const option = element("option", label);
      option.value = key;
      placement.append(option);
    }
    placement.setAttribute("aria-label", "Sponsored placement");
    const fields = [
      ["Title", "text", 100], ["Description", "text", 250],
      ["HTTPS link", "url", 1500], ["Button label", "text", 24],
      ["Popup duration (seconds)", "number", 0],
    ].map(([label, type, limit]) => {
      const field = element("input");
      field.type = type;
      field.placeholder = label;
      field.setAttribute("aria-label", label);
      field.required = true;
      if (limit) field.maxLength = limit;
      return field;
    });
    const [title, body, link, label, duration] = fields;
    duration.min = 5;
    duration.max = 30;
    duration.value = 15;
    const publish = element("button", "Publish for 7 days");
    const more = element("button", "Load older campaigns");
    more.type = "button";
    more.hidden = true;
    const state = element("p", "Loading sponsored campaigns…");
    const stats=element("section",null,"slgrowth-ad-report");stats.append(element("p","Loading advertising analytics…"));
    const trends=element("details");
    const allow=element("button","Verify adult advertiser");
    allow.type="button";
    allow.hidden=true;
    state.setAttribute("role", "status");
    const rows = element("div");
    const readOnly = api.preview || api.connectedPreview;
    form.hidden = true;
    form.append(placement, ...fields, publish);
    panel.append(element("h3", "Sponsored campaigns"),
      element("p", "Announcement banners reach all Home audiences. Sponsored pop-ups reach eligible free accounts."),
      form, allow, stats, trends, state, rows, more);
    host.append(panel);
    const settingsForm=element("form",null,"slgrowth-toolbar");
    settingsForm.hidden=true;
    const config={};
    for(const [key,caption,type] of [
      ["publication_enabled","Allow new advertiser publications and renewals","checkbox"],
      ["terms_url","Advertising and refund terms (published relative HTML path)","text"],
      ["banner_enabled","Enable paid announcement banners","checkbox"],
      ["popup_enabled","Enable paid pop-ups","checkbox"],
      ["banner_minor","Banner price (LKR)","number"],
      ["corner_minor","Corner pop-up price (LKR)","number"],
      ["center_minor","Centre pop-up price (LKR)","number"],
      ["min_interval","Minimum minutes between pop-ups","number"],
      ["daily_limit","Maximum paid pop-ups per day","number"]
    ]){
      const field=element("input");field.type=type;
      if(key==="terms_url"){field.placeholder="/advertising-terms.html";field.maxLength=200;}
      if(type==="number"){field.required=true;field.min=key.endsWith("_minor")?"1":key==="min_interval"?"15":"1";field.max=key.endsWith("_minor")?"1000000":key==="min_interval"?"1440":"5";field.step=key.endsWith("_minor")?"0.01":"1";}
      const wrapper=element("label",caption);wrapper.append(field);config[key]=field;settingsForm.append(wrapper);
    }
    const saveSettings=element("button","Save advertising controls");settingsForm.append(saveSettings);
    panel.insertBefore(settingsForm,allow);
    async function loadSettings(){
      if(readOnly)return;
      try{const values=await api.adSettings();if(!values||typeof values.banner_enabled!=="boolean"||typeof values.publication_enabled!=="boolean")throw Error("Advertising settings unavailable.");
        for(const [key,field] of Object.entries(config)){if(field.type==="checkbox")field.checked=values[key];else field.value=key.endsWith("_minor")?values[key]/100:values[key]??"";}
        settingsForm.hidden=false;
      }catch(_){settingsForm.hidden=true;}
    }
    settingsForm.onsubmit=async event=>{
      event.preventDefault();const values={};
      for(const [key,field] of Object.entries(config))values[key]=field.type==="checkbox"?field.checked:field.type==="text"?field.value.trim():key.endsWith("_minor")?Math.round(Number(field.value)*100):Number(field.value);
      if(!(values.banner_minor<values.corner_minor&&values.corner_minor<values.center_minor)){state.textContent="Prices must increase from banner to corner to centre.";return;}
      saveSettings.disabled=true;
      try{await api.adSettings(values);await loadSettings();state.textContent="Advertising controls saved.";}catch(e){state.textContent=e.message;}finally{saveSettings.disabled=false;}
    };
    void loadSettings();
    allow.hidden=readOnly;
    allow.onclick=async()=>{
      const id=window.prompt("Registered advertiser account UUID");
      if(!id||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return;
      if(!window.confirm("Confirm you have independently verified this advertiser is an eligible adult and authorized to advertise."))return;
      allow.disabled=true;
      try{await api.campaignAction("allow",{p_user:id});state.textContent="Advertiser verified.";}catch(e){state.textContent=e.message;}finally{allow.disabled=false;}
    };
    let cursor = null;
    async function load(before = null) {
      more.disabled = true;
      try {
        const entries = await api.campaigns(before);
        try{
          const report=await api.adStats();
          const f=v=>v==null?null:number.format(v);
          stats.replaceChildren(element("h4","Advertising performance"),metricGrid([
            ["Active advertisements",f(report.active)],["Pending approval",f(report.pending)],["Daily-unique impressions",f(report.impressions),"Sum of daily unique counts"],["Daily-unique link clicks",f(report.clicks)],["Active advertisers",f(report.active_advertisers)],["Click rate",Number(report.impressions)>0?(100*Number(report.clicks)/Number(report.impressions)).toFixed(2)+"%":"—"]
          ]));
          if(report.revenue_by_package){stats.append(element("h4","Advertising revenue by package · lifetime"));barReport(stats,[["Banner",report.revenue_by_package.banner||0],["Corner",report.revenue_by_package.corner||0],["Centre",report.revenue_by_package.center||0]],money);}
          trends.replaceChildren(element("summary","Last 30 days of advertising engagement"));
          for(const day of report.daily_stats||[])trends.append(element("p",day.day+" · "+day.impressions+" daily-unique impressions · "+day.clicks+" clicks"));
        }catch(_){stats.replaceChildren(element("p","Advertising engagement metrics unavailable on this deployment."));trends.replaceChildren();}
        if (!panel.isConnected) return;
        form.hidden = readOnly;
        if (before === null) rows.replaceChildren();
        state.textContent = entries.length || rows.children.length ? "" : "No sponsored campaigns.";
        for (const item of entries) {
          const row = element("div", null, "slgrowth-control");
          const copy = element("div");
          const expiry = new Date(item.expires_at);
          const expired = expiry.getTime() <= Date.now();
          copy.append(element("strong", item.title), element("p", item.placement + " · " +
            (item.review_state === "removed" ? "Removed" : item.review_state==="slot_conflict"?"Paid · placement unavailable — resolve or refund":item.review_state==="pending"?"Awaiting review":expired ? "Expired" : item.paused ? "Paused" : "Active")),
            element("p", item.body),
            element("small", item.label + " · " + item.link));
          for(const [name,path] of [["Artwork",item.image_path],["Background",item.design?.background_path]]){
            if(typeof path!=="string"||!(/^[a-f0-9-]+\/[a-z0-9-]+[.](png|jpg|webp)$/).test(path))continue;
            const image=element("img");image.alt=name;image.loading="lazy";
            image.style.cssText="max-width:160px;max-height:120px;object-fit:contain;display:block";
            image.src="https://zpvatyxdbshjuqgtexzw.supabase.co/storage/v1/object/public/studylab-ad-images/"+path;
            copy.append(element("small",name),image);
          }
          if (item.review_state === "published") {
            copy.append(window.StudyLabCampaignTime.stamp(item.expires_at));
            if (item.renewal_requested_at) copy.append(element("p", "Renewal requested"));
          }
          row.append(copy);
          if (!readOnly && item.review_state !== "removed") {
            const actions = element("div", null, "slgrowth-toolbar");
            const review = (label, operation, payload) => {
              const action = element("button", label);
              action.type = "button";
              action.addEventListener("click", async () => {
                const extras = payload();
                if (!extras) return;
                action.disabled = true;
                try {
                  await api.campaignAction("review", { p_id: item.id, p_action: operation, ...extras });
                  await load();
                } catch (error) {
                  state.textContent = error.message;
                  action.disabled = false;
                }
              });
              actions.append(action);
            };
            if(item.review_state==="pending"||item.review_state==="slot_conflict")review("Approve & publish","approve",()=>window.confirm("Confirm that all images, text and linked content are age-appropriate and suitable for StudyLab. Approve this campaign?")?{}:null);
            review("Edit", "edit", () => {
              const edited = {};
              for (const [key, label] of [["title", "Title"], ["body", "Description"],
                ["link", "HTTPS destination"], ["label", "Button label"]]) {
                const value = window.prompt(label, item[key]);
                if (value === null) return null;
                edited["p_" + key] = value;
              }
              let link; try { link = new URL(edited.p_link); } catch (_) {}
              if (!link || link.protocol !== "https:" || link.username || link.password) {
                state.textContent = "Use an HTTPS destination without credentials.";
                return null;
              }
              return edited;
            });
            review("Remove", "remove", () => window.confirm("Remove this ad from delivery?") ? {} : null);
            if (item.renewal_requested_at) {
              const renew = element("button", "Record confirmed renewal");
              renew.type = "button";
              renew.addEventListener("click", async () => {
                const receipt = window.prompt("After verifying the one-week payment externally, enter its unique transaction reference.");
                if (!receipt?.trim()) return;
                renew.disabled = true;
                try {
                  await api.campaignAction("renew", {p_id: item.id, p_payment_reference: receipt.trim()});
                  await load();
                } catch (error) {
                  state.textContent = error.message;
                  renew.disabled = false;
                }
              });
              actions.append(renew);
            }
            row.append(actions);
          }
          if (!readOnly && !expired && item.review_state === "published") {
            const action = element("button", item.paused ? "Resume" : "Pause");
            action.type = "button";
            action.addEventListener("click", async () => {
              action.disabled = true;
              try {
                await api.campaignAction("pause", { p_id: item.id, p_paused: !item.paused });
                await load();
              } catch (error) {
                state.textContent = error.message;
                action.disabled = false;
              }
            });
            row.append(action);
          }
          rows.append(row);
        }
        cursor = entries.at(-1)?.id || null;
        more.hidden = entries.length < 25;
      } catch (error) {
        state.textContent = error.message || "Campaign service unavailable.";
      } finally {
        more.disabled = false;
      }
    }
    more.addEventListener("click", () => { void load(cursor); });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const destination = new URL(link.value);
        if (destination.protocol !== "https:" || destination.username || destination.password) {
          throw Error("Use an HTTPS destination without credentials.");
        }
        if (!window.confirm("Publish this age-appropriate, contextual sponsored campaign on StudyLab?")) return;
        publish.disabled = true;
        await api.campaignAction("publish", {
          p_placement: placement.value, p_title: title.value, p_body: body.value,
          p_link: destination.href, p_label: label.value, p_seconds: Number(duration.value),
        });
        form.reset();
        await load();
      } catch (error) {
        state.textContent = error.message;
      } finally {
        publish.disabled = false;
      }
    });
    await load();
  }

  window.StudyLabAdminGrowth = Object.freeze({ render, revenue, controls, health, campaigns });
})();
