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
              ["Device-tracked accounts",null,"Unique registered accounts ever recorded"],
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
            if(api.deviceOverview)void Promise.resolve(api.deviceOverview("7","registered")).then(report=>{if(report?.tracked_accounts!=null&&Number.isFinite(Number(report.tracked_accounts)))setKpi(1,Number(report.tracked_accounts));}).catch(()=>{});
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
    const title = element("h3", "Platform Management");
    const feedback = element("p", "Loading feature settings…");
    feedback.setAttribute("role", "status");
    const rows = element("div");
    const visibility = element("section", null, "slgrowth-ad-controls");
    const visibilityFeedback = element("p", "Loading dashboard card settings…");
    visibilityFeedback.setAttribute("role", "status");
    const visibilityRows = element("div");
    visibility.append(element("h3", "Home Dashboard Visibility"),
      element("p", "Choose which cards appear on Home for guests, Free and Plus members."),
      visibilityRows, visibilityFeedback);
    let savingVisibility = 0;
    const retry = element("button", "Refresh settings");
    retry.type = "button";
    retry.addEventListener("click", load);
    const adRows=element("section",null,"slgrowth-ad-controls");
    const promotionRows=element("section",null,"slgrowth-ad-controls");
    async function refreshPromotion() {
      promotionRows.replaceChildren(element("h3","PWA Installation Promotion"),
        element("p","Offer the StudyLab install button to eligible Home visitors. Existing installed apps and study sessions are unaffected."));
      if(!api.pwaPromotionSettings){promotionRows.append(element("p","Settings unavailable."));return;}
      try{
        const settings=await api.pwaPromotionSettings();
        const readonly=Boolean(api.preview||api.connectedPreview||settings.preview);
        if(readonly)promotionRows.append(element("p","Read-only preview. Use the live admin dashboard to save settings."));
        const status=element("p","");status.setAttribute("role","status");
        const enabled=element("input");enabled.type="checkbox";enabled.checked=settings.enabled;
        const enableLabel=element("label","Enable installation pop-up");enableLabel.append(enabled);
        const selects=[];
        function selectField(label,options,value){
          const wrapper=element("label",label);const control=element("select");
          control.setAttribute("aria-label",label);
          for(const [key,name] of options){const option=element("option",name);option.value=String(key);control.append(option);}
          control.value=String(value);wrapper.append(control);selects.push(control);
          const row=element("div",null,"slgrowth-control");row.append(wrapper);promotionRows.append(row);
          return control;
        }
        const row=element("div",null,"slgrowth-control");row.append(enableLabel);promotionRows.append(row);
        const delay=selectField("Display delay",[[5,"5 seconds"],[15,"15 seconds"],[30,"30 seconds"],[60,"60 seconds"]],settings.delay_seconds);
        const cooldown=selectField("Show again after dismissal",[[1,"1 day"],[3,"3 days"],[7,"7 days"],[0,"Never"]],settings.cooldown_days);
        const audience=selectField("Target audience",[["all","All eligible visitors"],["registered","Registered users only"],["guest","Guests only"]],settings.audience);
        const save=element("button","Save installation settings");save.type="button";
        const controls=[enabled,...selects,save];controls.forEach(control=>control.disabled=readonly);
        save.onclick=async()=>{
          controls.forEach(control=>control.disabled=true);
          status.textContent="Saving…";
          try{
            await api.savePwaPromotionSettings({enabled:enabled.checked,delay_seconds:Number(delay.value),cooldown_days:Number(cooldown.value),audience:audience.value});
            status.textContent="Installation promotion settings saved. Changes apply on the next Home entry.";
          }catch(error){status.textContent=error.message||"Could not save installation settings.";}
          finally{controls.forEach(control=>control.disabled=readonly);}
        };
        promotionRows.append(save,status);
        const metrics=element("section",null,"slgrowth-ad-controls");
        metrics.append(element("h4","Installation analytics · Last 30 days"),
          element("p","Deduplicated account/day browser signals, not unique devices. Manual installations may not be observable; conversions are estimates."));
        promotionRows.append(metrics);
        try{
          const data=await api.pwaPromotionAnalytics();
          if(!data||!["impressions","clicks","installed"].every(k=>Number.isSafeInteger(Number(data[k]))&&Number(data[k])>=0))throw Error("Analytics unavailable.");
          const grid=element("div",null,"slgrowth-kpis");
          const impression=Number(data.impressions),click=Number(data.clicks),installed=Number(data.installed);
          for(const [label,value] of [["Pop-up impressions",impression],["Download clicks",click],["Confirmed install signals",installed],["Click-through ratio",impression?(100*click/impression).toFixed(1)+"%":"—"],["Install-to-click ratio",click?(100*installed/click).toFixed(1)+"%":"—"]]){
            const card=element("div",null,"slgrowth-kpi");
            card.append(element("span",label),element("strong",String(value),"slgrowth-total"));grid.append(card);
          }
          metrics.append(grid);
        }catch(error){metrics.append(element("p","Analytics unavailable: "+(error.message||"Could not load metrics.")));}
      }catch(error){promotionRows.append(element("p",error.message||"Install promotion settings unavailable. Apply the database migration first."));}
    }
    const musicRows=element("section",null,"slgrowth-ad-controls slgrowth-music-admin");
    let musicNotice="";
    async function refreshMusicLibrary(){
      musicRows.replaceChildren(
        element("h3","Study Music Library"),
        element("p","Upload audio that StudyLab is authorized to distribute. MP3, M4A, AAC, OGG, WAV and FLAC · Maximum 25 MB per track.")
      );
      const readonly=Boolean(api.preview||api.connectedPreview);
      if(readonly)musicRows.append(element("p","Read-only preview. Upload, publish and remove controls are disabled here; use the approved live Admin dashboard."));
      const form=element("div",null,"slgrowth-music-upload");
      const titleInput=element("input");titleInput.type="text";titleInput.maxLength=100;titleInput.placeholder="Track title";titleInput.setAttribute("aria-label","Music track title");
      const artistInput=element("input");artistInput.type="text";artistInput.maxLength=100;artistInput.placeholder="Artist or source (optional)";artistInput.setAttribute("aria-label","Music artist or source");
      const fileInput=element("input");fileInput.type="file";fileInput.accept=".mp3,.m4a,.aac,.ogg,.wav,.flac,audio/mpeg,audio/mp4,audio/aac,audio/ogg,audio/wav,audio/flac";fileInput.setAttribute("aria-label","Choose music audio file");
      const upload=element("button","Upload and publish");upload.type="button";upload.disabled=readonly;
      const status=element("p",musicNotice);status.setAttribute("role","status");musicNotice="";
      fileInput.addEventListener("change",()=>{if(fileInput.files?.[0]&&!titleInput.value.trim())titleInput.value=fileInput.files[0].name.replace(/\\.[^.]+$/,"").slice(0,100);});
      upload.addEventListener("click",async()=>{
        const file=fileInput.files?.[0];
        if(!file){status.textContent="Choose an audio file first.";return;}
        upload.disabled=true;status.textContent="Uploading audio and publishing the track…";
        try{
          await api.uploadStudyMusic(file,titleInput.value,artistInput.value);
          titleInput.value="";artistInput.value="";fileInput.value="";
          musicNotice="Track uploaded and published.";
          await refreshMusicLibrary();
        }catch(error){status.textContent=error.message||"The audio track could not be uploaded.";upload.disabled=readonly;}
      });
      form.append(titleInput,artistInput,fileInput,upload);
      musicRows.append(form,status);
      const list=element("div",null,"slgrowth-music-list");
      musicRows.append(list);
      try{
        const tracks=await api.studyMusicTracks();
        if(!tracks.length){list.append(element("p","No uploaded StudyLab music yet."));return;}
        for(const track of tracks){
          const row=element("div",null,"slgrowth-control slgrowth-music-row");
          const info=element("div");
          info.append(element("h4",track.title||"Untitled track"),element("p",(track.artist||"StudyLab audio")+" · "+(track.is_published?"Published":"Hidden")));
          const actions=element("div",null,"slgrowth-music-actions");
          const toggle=element("button",track.is_published?"Hide":"Publish");toggle.type="button";toggle.disabled=readonly;
          toggle.addEventListener("click",async()=>{
            toggle.disabled=true;status.textContent="Saving publication status…";
            try{await api.setStudyMusicPublished(track.id,!track.is_published);musicNotice="Track visibility updated.";await refreshMusicLibrary();}
            catch(error){status.textContent=error.message||"Could not update track visibility.";toggle.disabled=readonly;}
          });
          const remove=element("button","Remove","sladmin-danger");remove.type="button";remove.disabled=readonly;
          remove.addEventListener("click",async()=>{
            if(!window.confirm("Remove “"+(track.title||"this track")+"” from the StudyLab music library?"))return;
            remove.disabled=true;status.textContent="Removing track…";
            try{await api.removeStudyMusic(track.id,track.storage_path);musicNotice="Track removed.";await refreshMusicLibrary();}
            catch(error){status.textContent=error.message||"Could not remove track.";remove.disabled=readonly;}
          });
          actions.append(toggle,remove);row.append(info,actions);list.append(row);
        }
      }catch(error){
        list.append(element("p",error.message||"Study Music library unavailable. Apply the Study Music database migration before using uploads."));
      }
    }
    const batchRows=element("section",null,"slgrowth-ad-controls");
    batchRows.dataset.examBatchManagement="";
    panel.append(title, visibility, feedback, rows, adRows, promotionRows, musicRows, batchRows, retry);
    async function refreshBatches(){
      batchRows.replaceChildren(element("h3","A/L Batch Management"),
        element("p","Automatic: new batch on December 1 (year + 3); archive on August 1 of the examination year. Sri Lanka time. An exam-date override replaces the default archive date; existing profiles and study history are retained."));
      if(!api.examBatches){batchRows.append(element("p","Batch calendar unavailable."));return;}
      try{
        const data=await api.examBatches();
        if(!Array.isArray(data?.batches))throw Error("Batch calendar unavailable.");
        const readonly=Boolean(api.preview||api.connectedPreview||data.preview);
        if(readonly)batchRows.append(element("p","Read-only preview. Default calendar shown until the migration is installed."));
        const next=data.batches.filter(b=>b.status_override==="auto").flatMap(b=>[
          ...(b.status==="upcoming"?[{date:b.introduced_on,label:"Introduce "+b.year}]:[]),
          ...(b.status==="active"?[{date:b.exam_date,label:"Archive "+b.year}]:[])
        ]).filter(x=>x.date>data.as_of).sort((a,b)=>a.date.localeCompare(b.date));
        batchRows.append(element("p",next.length?"Next automatic change: "+next[0].date+" · "+next[0].label:"No upcoming automatic changes in the displayed calendar."));
        const message=element("p","");message.setAttribute("role","status");
        const addRow=element("section",null,"slgrowth-control");
        const addInfo=element("div");addInfo.append(element("h4","Add new batch"),element("p","Activate a batch early or add a year outside the automatic calendar. Automatic scheduling still applies to other batches."));
        const addForm=element("div"),year=element("input");year.type="number";year.min="2000";year.max="2199";year.step="1";year.placeholder="Exam year";year.setAttribute("aria-label","New examination batch year");
        year.value=String(data.batches.find(b=>b.status==="upcoming")?.year||Number(data.as_of.slice(0,4))+3);
        const add=element("button","Add Batch");add.type="button";add.disabled=year.disabled=readonly;
        add.onclick=async()=>{
          const y=Number(year.value);
          if(!Number.isInteger(y)||y<2000||y>2199){message.textContent="Enter a valid four-digit examination year.";return;}
          const existing=data.batches.find(b=>b.year===y);
          if(existing?.status==="active"){message.textContent=y+" is already active.";return;}
          if(!window.confirm("Activate "+y+" A/L batch now? No student records will be changed."))return;
          add.disabled=true;
          try{await api.setExamBatch(y,existing?.date_overridden?existing.exam_date:null,"active");await refreshBatches();}
          catch(error){message.textContent=error.message||"Could not add batch.";add.disabled=false;}
        };
        addForm.append(year,add);addRow.append(addInfo,addForm);batchRows.append(addRow);
        for(const b of data.batches){
          const row=element("section",null,"slgrowth-control");
          const info=element("div");
          info.append(element("h4",b.year+" A/L · "+b.status),element("p","Introduced "+b.introduced_on+" · Exam/archiving date "+b.exam_date+(b.date_overridden?" (override)":" (default)")));
          const form=element("div");
          const date=element("input");date.type="date";date.value=b.date_overridden?b.exam_date:"";date.setAttribute("aria-label",b.year+" exam date override");date.min=(b.year-1)+"-01-01";date.max=(b.year+1)+"-12-31";
          const state=element("select");state.setAttribute("aria-label",b.year+" batch status override");
          for(const [value,label] of [["auto","Automatic"],["active","Force active"],["archived","Force archived"]]){const o=element("option",label);o.value=value;state.append(o);}
          state.value=b.status_override;
          const save=element("button","Save batch");save.type="button";
          date.disabled=state.disabled=save.disabled=readonly;
          save.onclick=async()=>{
            if(!window.confirm("Save "+b.year+" batch settings? This affects new exam-year selections and active batch rankings, not existing student records."))return;
            save.disabled=true;try{await api.setExamBatch(b.year,date.value,state.value);await refreshBatches();}
            catch(error){message.textContent=error.message||"Could not save batch settings.";save.disabled=false;}
          };
          form.append(element("p","Exam date override (blank = default)"),date,state,save);
          if(b.status==="active"){
            const archive=element("button","Archive Batch","sladmin-danger");archive.type="button";archive.disabled=readonly;
            archive.onclick=async()=>{
              if(!window.confirm("Archive "+b.year+" A/L batch? New selections and batch rankings will be disabled. Existing students, accounts, XP and study history are preserved."))return;
              archive.disabled=save.disabled=true;
              try{await api.setExamBatch(b.year,b.date_overridden?b.exam_date:null,"archived");await refreshBatches();}
              catch(error){message.textContent=error.message||"Could not archive batch.";archive.disabled=save.disabled=false;}
            };
            form.append(archive);
          }
          row.append(info,form);batchRows.append(row);
        }
        batchRows.append(message);
      }catch(error){batchRows.append(element("p",error.message||"Batch calendar unavailable. Install the database migration before activating this feature."));}
    }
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
    function renderVisibility(settings) {
      visibilityRows.replaceChildren();
      visibilityFeedback.textContent = settings.some(setting => setting.unavailable)
        ? "Unavailable controls require the Home Dashboard Visibility database migration." : "";
      for (const setting of settings) {
        const name = api.homeDashboardCards[setting.feature];
        const row = element("div", null, "slgrowth-control");
        const label = element("h4", name);
        const toggle = element("button", null, "slgrowth-ad-toggle");
        toggle.type = "button";
        toggle.disabled = !!api.connectedPreview || !!setting.unavailable;
        toggle.setAttribute("role", "switch");
        toggle.setAttribute("aria-label", name);
        let shown = setting.enabled;
        function renderToggle() {
          toggle.textContent = shown ? "Shown" : "Hidden";
          toggle.setAttribute("aria-checked", String(shown));
        }
        renderToggle();
        toggle.addEventListener("click", async () => {
          toggle.disabled = retry.disabled = true;
          savingVisibility += 1;
          try {
            await api.setPlatformFeature(setting.feature, !shown, "");
            shown = !shown;
            renderToggle();
            visibilityFeedback.textContent = name + (shown ? " is now shown." : " is now hidden.");
          } catch (error) {
            visibilityFeedback.textContent = error.message || "Could not update " + name + ".";
          } finally {
            savingVisibility -= 1;
            retry.disabled = savingVisibility > 0;
            toggle.disabled = false;
          }
        });
        row.append(label, toggle);
        visibilityRows.append(row);
      }
    }
    async function refresh(includeVisibility = false) {
      const settings = await api.platformStatus();
      if (!panel.isConnected) return;
      const services = settings.filter(setting => !Object.hasOwn(api.homeDashboardCards, setting.feature));
      if (includeVisibility) renderVisibility(settings.filter(setting =>
        Object.hasOwn(api.homeDashboardCards, setting.feature)));
      feedback.textContent = services.every((setting) => setting.enabled)
        ? "Operational" : "Maintenance active";
      if (api.preview) feedback.textContent += " · Changes stay in this preview";
      if (api.connectedPreview) feedback.textContent += " · Use the live dashboard to make changes";
      rows.replaceChildren();
      for (const setting of services) {
        const labels={entry_account_prompt:["Welcome sign-in prompt","Show sign-in and sign-up on first entry. When disabled, visitors enter with Guest access and can still sign in from the account menu."],entry_profile_prompt:["Home profile completion prompt","Show the automatic profile prompt on Home. Students can still complete or edit their profile, and Study Room keeps its existing entry requirements."],chat:["Live Chat","Control platform messaging"],social:["StudyLab Social","Control community posts and interactions"],manual_study:["Add Missed Study Time","Pause new manual study entries and edits for all users. Existing reports and the live timer are unaffected."]};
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
          if (setting.enabled && !setting.feature.startsWith("entry_")) {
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
      visibilityRows.replaceChildren();
      visibilityFeedback.textContent = "Loading dashboard card settings…";
      try {
        await Promise.all([refresh(true),refreshAdvertising(),refreshBatches(),refreshPromotion(),refreshMusicLibrary()]);
      } catch (error) {
        rows.replaceChildren();
        visibilityFeedback.textContent = "Dashboard card settings unavailable.";
        if (panel.isConnected) feedback.textContent = error.message || "Platform settings unavailable.";
      } finally {
        retry.disabled = savingVisibility > 0;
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
    const readOnly = api.preview || api.connectedPreview;
    const panel = element("article", null, "sladmin-card slgrowth slgrowth-ads");
    const bannerSource = element("section", null, "slgrowth-ads-section");
    const launchers = element("div", null, "slgrowth-ad-launchers");
    const feedback = element("p", "", "slgrowth-ad-feedback");
    feedback.setAttribute("role", "status");

    const list = element("section", null, "slgrowth-ads-section");
    const state = element("p", "Loading campaigns...");
    state.setAttribute("role", "status");
    const rows = element("div", null, "slgrowth-ad-list");
    const more = element("button", "Load older campaigns");
    more.type = "button";
    more.hidden = true;
    list.append(element("h3", "Manage Published Ads"), state, rows, more);

    const analytics = element("section", null, "slgrowth-ads-section");
    const volumes = element("div", null, "slgrowth-ad-volumes");
    volumes.append(element("p", "Loading publication counts..."));
    const stats = element("details", null, "slgrowth-ad-report");
    analytics.append(element("h3", "Advertising analytics"), volumes, stats);

    const settings = element("details", null, "slgrowth-ads-section slgrowth-ad-settings");
    settings.append(element("summary", "Advertising settings"));
    panel.append(bannerSource, launchers, feedback, list, analytics, settings);
    host.append(panel);

    async function loadBannerSource() {
      bannerSource.replaceChildren(
        element("h3", "Home banner source"),
        element("p", "The StudyLab announcement carousel and the Monetag placement share one Home banner area. Select which source is active; they cannot run in that space simultaneously.")
      );
      const enabledRow = element("div", null, "slgrowth-control");
      const enabledCopy = element("div");
      enabledCopy.append(
        element("h4", "Enable Monetag banner ads"),
        element("p", "Turn the Monetag Home banner placement on or off. This does not disable official StudyLab announcements.")
      );
      const enabledToggle = element("button", "Unavailable", "slgrowth-ad-toggle");
      enabledToggle.type = "button";
      enabledToggle.setAttribute("role", "switch");
      enabledToggle.setAttribute("aria-checked", "false");
      enabledToggle.setAttribute("aria-label", "Enable Monetag banner ads");
      enabledToggle.disabled = true;
      enabledRow.append(enabledCopy, enabledToggle);
      bannerSource.append(enabledRow);

      const sourceRow = element("div", null, "slgrowth-control slgrowth-banner-source");
      const sourceCopy = element("div");
      sourceCopy.append(element("h4", "Home banner content"));
      const sourceOptions = element("div", null, "slgrowth-banner-source-options");
      sourceOptions.setAttribute("role", "group");
      sourceOptions.setAttribute("aria-label", "Choose Home banner source");
      const sourceButtons = new Map();
      for (const [value, label] of [
        ["announcements", "StudyLab announcements"],
        ["monetag", "Monetag ad slot"],
      ]) {
        const button = element("button", label, "slgrowth-ad-toggle slgrowth-banner-source-option");
        button.type = "button";
        button.setAttribute("aria-pressed", "false");
        button.disabled = true;
        sourceButtons.set(value, button);
        sourceOptions.append(button);
      }
      sourceCopy.append(sourceOptions);
      sourceRow.append(sourceCopy);
      bannerSource.append(sourceRow);

      if (!api.homeBannerMode || !api.setHomeBannerMode ||
          !api.homeBannerEnabled || !api.setHomeBannerEnabled) {
        bannerSource.append(element("p", "Home banner controls are unavailable. Reload the dashboard."));
        return;
      }
      let currentMode, enabled;
      try {
        [currentMode, enabled] = await Promise.all([
          api.homeBannerMode(), api.homeBannerEnabled()
        ]);
      } catch (_) {
        bannerSource.append(element("p", "Install the exclusive Home banner database migration before using these controls."));
        return;
      }
      if (!["announcements", "monetag"].includes(currentMode) || typeof enabled !== "boolean") {
        bannerSource.append(element("p", "The saved Home banner settings are not recognized. No changes were made."));
        return;
      }
      const renderSource = () => {
        for (const [value, button] of sourceButtons) {
          button.setAttribute("aria-pressed", String(currentMode === value));
          button.disabled = readOnly || currentMode === value;
        }
      };
      const renderEnabled = () => {
        enabledToggle.textContent = enabled ? "On" : "Off";
        enabledToggle.setAttribute("aria-checked", String(enabled));
        enabledToggle.disabled = readOnly;
      };
      renderSource();
      renderEnabled();
      for (const [value, button] of sourceButtons) {
        button.onclick = async () => {
          if (value === currentMode) return;
          for (const item of sourceButtons.values()) item.disabled = true;
          try {
            await api.setHomeBannerMode(value);
            currentMode = value;
            renderSource();
            feedback.textContent = "Home banner source changed to " +
              (value === "announcements" ? "StudyLab announcements." : "Monetag ad slot.") +
              " Reload the Home page to see the selected mode.";
          } catch (error) {
            feedback.textContent = error.message || "Could not update the Home banner source.";
            renderSource();
          }
        };
      }
      enabledToggle.onclick = async () => {
        enabledToggle.disabled = true;
        try {
          enabled = await api.setHomeBannerEnabled(!enabled);
          renderEnabled();
          feedback.textContent = "Monetag banner ads " + (enabled ? "enabled." : "disabled.") +
            " Monetag delivery will work after its ad integration is installed.";
        } catch (error) {
          feedback.textContent = error.message || "Could not update the banner ad setting.";
          renderEnabled();
        }
      };
      if (readOnly) bannerSource.append(element("p", "Read-only preview. Change these settings in the live Admin Dashboard."));
      else bannerSource.append(element("p", "The Monetag switch saves the intended ad state. Monetag delivery is not integrated yet."));
    }
    void loadBannerSource();

    function action(label, target, callback, className) {
      const button = element("button", label, className);
      button.type = "button";
      button.onclick = async () => {
        button.disabled = true;
        target.textContent = "";
        try { await callback(button); }
        catch (error) { target.textContent = error.message || "This action could not be completed."; }
        finally { button.disabled = false; }
      };
      return button;
    }
    function showProfile(profile, trigger) {
      const dialog = element("dialog", null, "sladmin-dialog slgrowth-ad-profile");
      const title = element("h2", profile.display_name || "Advertiser profile");
      title.id = "slgrowth-ad-profile-title";
      dialog.setAttribute("aria-labelledby", title.id);
      const header = element("header");
      header.append(title, action("Close", feedback, () => dialog.close()));
      dialog.append(header);
      if (profile.username) dialog.append(element("p", "@" + profile.username));
      if (profile.bio) dialog.append(element("p", profile.bio));
      document.body.append(dialog);
      dialog.addEventListener("close", () => {
        dialog.remove();
        trigger.focus({ preventScroll: true });
      }, { once: true });
      dialog.showModal();
    }
    function openStudio(trigger, options) {
      if (!window.StudyLabAdminAdStudio) throw Error("The ad editor is unavailable. Reload the dashboard.");
      return window.StudyLabAdminAdStudio.open({
        ...options, trigger,
        onSaved: () => {
          feedback.textContent = options.ad ? "Advertisement updated." : "Advertisement published.";
          void reload();
          list.querySelector("h3").focus({ preventScroll: true });
        },
      });
    }
    list.querySelector("h3").tabIndex = -1;
    const launches = [
      ["Manage Announcements", "Create and schedule official StudyLab updates.", async () => {
        if (!window.StudyLabAnnouncements) throw Error("The announcement manager is unavailable. Reload the dashboard.");
        await window.StudyLabAnnouncements.openManager();
      }],
      ["Manage Pop-up Ads", "Design a left, centre or right pop-up and publish free as an admin.", trigger => openStudio(trigger, { mode: "popup" })],
      ["Manage Announcement Ads", "Design a Home carousel ad and publish free as an admin.", trigger => openStudio(trigger, { mode: "banner" })],
    ];
    for (const [label, description, run] of launches) {
      const button = action(label, feedback, run, "slgrowth-ad-launch");
      const title = element("strong", label);
      button.replaceChildren(title, element("span", description + (readOnly ? " Available in the live dashboard." : "")));
      button.setAttribute("aria-haspopup", "dialog");
      button.disabled = readOnly;
      launchers.append(button);
    }
    if (readOnly) feedback.textContent = "Live ad publishing is disabled in this preview.";

    const settingsForm = element("form", null, "slgrowth-ad-setting-grid");
    settingsForm.hidden = true;
    const settingsStatus = element("p");
    settingsStatus.setAttribute("role", "status");
    const config = {};
    for (const [key, caption, type] of [
      ["publication_enabled", "Allow new advertiser purchases and renewals", "checkbox"],
      ["review_required", "Require admin approval for paid ads", "checkbox"],
      ["terms_url", "Advertising and refund terms path", "text"],
      ["banner_enabled", "Show announcement ads", "checkbox"],
      ["popup_enabled", "Show pop-up ads", "checkbox"],
      ["banner_minor", "Banner price (LKR)", "number"],
      ["corner_minor", "Corner pop-up price (LKR)", "number"],
      ["center_minor", "Centre pop-up price (LKR)", "number"],
      ["min_interval", "Minimum minutes between pop-ups", "number"],
      ["daily_limit", "Maximum sponsored pop-ups per day", "number"],
    ]) {
      const field = element("input");
      field.type = type;
      if (type === "text") { field.placeholder = "/advertising-terms.html"; field.maxLength = 200; }
      if (type === "number") {
        field.required = true;
        field.min = key === "min_interval" ? "15" : "1";
        field.max = key.endsWith("_minor") ? "1000000" : key === "min_interval" ? "1440" : "5";
        field.step = key.endsWith("_minor") ? "0.01" : "1";
      }
      const wrapper = element("label", caption);
      wrapper.append(field);
      config[key] = field;
      settingsForm.append(wrapper);
    }
    const saveSettings = element("button", "Save advertising settings");
    settingsForm.append(saveSettings);
    function openAdvertiserSearch(trigger) {
      const dialog = element("dialog", null, "sladmin-dialog slgrowth-advertiser-search");
      dialog.setAttribute("aria-labelledby", "sl-advertiser-search-title");
      const header = element("header");
      const title = element("h2", "Verify adult advertiser");
      title.id = "sl-advertiser-search-title";
      const close = element("button", "Close");
      close.type = "button";
      close.onclick = () => dialog.close();
      header.append(title, close);
      const form = element("form", null, "slgrowth-toolbar");
      const label = element("label", "Name, username, or registered email");
      const input = element("input");
      input.type = "search";
      input.required = true;
      input.minLength = 2;
      input.maxLength = 254;
      input.autocomplete = "off";
      label.append(input);
      const search = element("button", "Search");
      form.append(label, search);
      const result = element("div", null, "slgrowth-ad-list");
      const message = element("p");
      message.setAttribute("role", "status");
      dialog.append(header, form, message, result);
      form.onsubmit = async event => {
        event.preventDefault();
        const value = input.value.trim();
        if (value.length < 2) { message.textContent = "Enter at least two characters."; return; }
        search.disabled = true;
        result.replaceChildren();
        message.textContent = "Searching registered accounts...";
        try {
          const matches = await api.advertiserLookup(value);
          if (!dialog.open) return;
          message.textContent = matches.length ? "" : "No accounts matched. Try the exact username or email.";
          for (const match of matches) {
            const row = element("div", null, "slgrowth-ad-row");
            row.append(element("strong", match.display_name || "Registered account"));
            if (match.username) row.append(element("small", "@" + match.username));
            if (match.matched_email) row.append(element("small", match.matched_email));
            if (match.verified) row.append(element("span", "Verified advertiser"));
            else row.append(action("Verify this advertiser", message, async button => {
              if (!window.confirm("Confirm that you have independently checked this advertiser is an adult and authorized to advertise.")) return;
              await api.campaignAction("allow", { p_user: match.id });
              button.replaceWith(element("span", "Verified advertiser"));
              message.textContent = "Advertiser verified.";
            }));
            result.append(row);
          }
        } catch (error) { message.textContent = error.message; }
        finally { search.disabled = false; }
      };
      dialog.addEventListener("close", () => { dialog.remove(); trigger.focus({ preventScroll: true }); }, { once: true });
      document.body.append(dialog);
      dialog.showModal();
      input.focus();
    }
    const allow = action("Verify adult advertiser", settingsStatus, openAdvertiserSearch);
    allow.hidden = readOnly;
    settings.append(element("p", "With approval off, new ads go live after payment confirmation and placement checks. Existing pending ads stay in the review queue."), settingsForm, allow, settingsStatus);
    async function loadSettings() {
      if (readOnly) { settingsStatus.textContent = "Settings are available in the live dashboard."; return; }
      const values = await api.adSettings();
      if (typeof values?.banner_enabled !== "boolean" || typeof values?.publication_enabled !== "boolean") {
        throw Error("Advertising settings are unavailable.");
      }
      for (const [key, field] of Object.entries(config)) {
        if (field.type === "checkbox") {
          field.checked = values[key] ?? true;
          field.disabled = key === "review_required" && typeof values[key] !== "boolean";
        }
        else field.value = key.endsWith("_minor") ? values[key] / 100 : values[key] ?? "";
      }
      settingsForm.hidden = false;
    }
    settingsForm.onsubmit = async event => {
      event.preventDefault();
      const values = {};
      for (const [key, field] of Object.entries(config)) {
        if (field.disabled) continue;
        if (field.type === "checkbox") values[key] = field.checked;
        else if (field.type === "text") values[key] = field.value.trim();
        else values[key] = Number(field.value) * (key.endsWith("_minor") ? 100 : 1);
        if (key.endsWith("_minor")) values[key] = Math.round(values[key]);
      }
      if (!(values.banner_minor < values.corner_minor && values.corner_minor < values.center_minor)) {
        settingsStatus.textContent = "Prices must increase from banner to corner to centre.";
        return;
      }
      saveSettings.disabled = true;
      try {
        await api.adSettings(values);
        await loadSettings();
        settingsStatus.textContent = "Advertising settings saved.";
      } catch (error) { settingsStatus.textContent = error.message; }
      finally { saveSettings.disabled = false; }
    };
    void loadSettings().catch(error => { settingsStatus.textContent = error.message; });

    const placementNames = { banner: "Announcement ad", left: "Left pop-up", right: "Right pop-up", center: "Centre pop-up" };
    const timestamp = new Intl.DateTimeFormat("en-LK", {
      timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short",
    });
    function campaignRow(item) {
      const row = element("article", null, "slgrowth-ad-row");
      const heading = element("div", null, "slgrowth-ad-row-head");
      const expired = Date.parse(item.expires_at) <= Date.now();
      const status = item.review_state === "removed" ? "Removed" :
        item.review_state === "slot_conflict" ? "Awaiting placement resolution" :
        item.review_state === "pending" ? "Awaiting review" :
        expired ? "Expired" : item.paused ? "Paused" : "Active";
      const badge = element("span", status, "slgrowth-ad-status");
      badge.dataset.active = String(status === "Active");
      heading.append(element("h4", item.title || (item.image_path || item.design?.background_path ? "Image advertisement" : "Untitled advertisement")), badge);
      row.append(heading);

      const meta = element("dl", null, "slgrowth-ad-meta");
      const publisher = item.publisher?.display_name || (item.publisher_known ? "Profile unavailable" : "Unknown publisher");
      const published = item.first_published_at || (item.review_state === "published" ? item.published_at : null);
      const details = [
        ["Publisher", publisher],
        ["Ad type", placementNames[item.placement] || item.placement],
        ["First published (Sri Lanka)", published ? timestamp.format(new Date(published)) : "Not yet published"],
        ["Time remaining", item.review_state === "published" && item.expires_at ? window.StudyLabCampaignTime.stamp(item.expires_at) : "—"],
      ];
      for (const [label, value] of details) {
        const entry = element("div");
        const description = element("dd");
        description.append(value);
        entry.append(element("dt", label), description);
        meta.append(entry);
      }
      row.append(meta);
      const artwork = element("div", null, "slgrowth-ad-art");
      for (const [name, path] of [["Artwork", item.image_path], ["Background", item.design?.background_path]]) {
        const url = window.StudyLabAdMedia?.url(path);
        if (!url) continue;
        const image = element("img");
        image.alt = name;
        image.loading = "lazy";
        image.src = url;
        artwork.append(image);
      }
      if (item.body) row.append(element("p", item.body));
      if (item.link) row.append(element("small", item.link));
      if (artwork.children.length) row.append(artwork);
      if (item.renewal_requested_at) row.append(element("p", "Renewal requested"));

      const actions = element("div", null, "slgrowth-toolbar slgrowth-ad-row-actions");
      const rowStatus = element("p", "", "slgrowth-ad-feedback");
      rowStatus.setAttribute("role", "status");
      const update = async (operation, data, message) => {
        await api.campaignAction(operation, { p_id: item.id, ...data });
        feedback.textContent = message;
        await reload();
        list.querySelector("h3").focus({ preventScroll: true });
      };
      if (item.publisher) actions.append(action("View publisher", rowStatus, trigger => showProfile(item.publisher, trigger)));
      if (!readOnly) {
        if (item.review_state !== "removed") actions.append(action("Edit", rowStatus, trigger => openStudio(trigger, { ad: item })));
        if (item.review_state === "pending" || item.review_state === "slot_conflict") {
          actions.append(action("Approve & publish", rowStatus, async () => {
            if (window.confirm("Confirm that the creative and linked content are age-appropriate and suitable for StudyLab.")) {
              await update("review", { p_action: "approve" }, "Advertisement approved.");
            }
          }));
        }
        if (item.review_state === "published" && !expired) {
          actions.append(action(item.paused ? "Resume" : "Pause", rowStatus, () =>
            update("pause", { p_paused: !item.paused }, item.paused ? "Advertisement resumed." : "Advertisement paused.")));
        }
        if (item.renewal_requested_at) {
          actions.append(action("Record confirmed renewal", rowStatus, async () => {
            const receipt = window.prompt("After verifying the payment externally, enter its transaction reference.");
            if (receipt?.trim()) await update("renew", { p_payment_reference: receipt.trim() }, "Renewal recorded.");
          }));
        }
        if (item.review_state !== "removed") {
          actions.append(action("Remove from delivery", rowStatus, async () => {
            if (window.confirm("Remove this ad from delivery and retain its campaign record?")) {
              await update("review", { p_action: "remove" }, "Advertisement removed from delivery.");
            }
          }));
        }
        actions.append(action("Delete permanently", rowStatus, async () => {
          if (window.confirm("Permanently delete this advertisement? Its creative cannot be restored. Payment and aggregate reporting records will be retained.")) {
            await update("delete", {}, "Advertisement permanently deleted.");
          }
        }, "sladmin-danger"));
      }
      if (actions.children.length) row.append(actions, rowStatus);
      return row;
    }
    let cursor = null;
    let listVersion = 0;
    async function load(before = null) {
      const version = ++listVersion;
      more.disabled = true;
      state.textContent = "Loading campaigns...";
      try {
        const entries = await api.campaigns(before);
        if (version !== listVersion || !panel.isConnected) return;
        if (before === null) rows.replaceChildren();
        for (const item of entries) rows.append(campaignRow(item));
        state.textContent = rows.children.length ? "" : "No campaigns yet.";
        cursor = entries.at(-1)?.id ?? null;
        more.hidden = entries.length < 25;
      } catch (error) {
        if (version === listVersion) state.textContent = error.message || "Campaigns are unavailable.";
      } finally {
        if (version === listVersion) more.disabled = false;
      }
    }
    async function loadAnalytics(version) {
      const [publication, engagement] = await Promise.allSettled([api.adPublicationStats(), api.adStats()]);
      if (version !== analyticsVersion || !panel.isConnected) return;
      if (publication.status === "fulfilled") {
        const { periods, top_advertisers: leaders } = publication.value;
        volumes.replaceChildren(metricGrid(periods.map(period => [
          { 7: "Last 7 days", 30: "Last 30 days", 365: "Last 365 days" }[period.days],
          number.format(period.total),
          number.format(period.banners) + " announcement ads / " + number.format(period.popups) + " pop-ups",
        ])));
        volumes.append(element("h4", "Top advertisers"), element("p", "Ranked by ads first published in the last 365 days."));
        const leaderList = element("ol", null, "slgrowth-ad-leaders");
        for (const { profile, total } of leaders) {
          const leader = element("li");
          leader.append(element("strong", profile.display_name || "Advertiser"),
            element("span", number.format(total) + (Number(total) === 1 ? " ad" : " ads")),
            action("View profile", feedback, trigger => showProfile(profile, trigger)));
          leaderList.append(leader);
        }
        volumes.append(leaders.length ? leaderList : element("p", "No advertiser activity in this period."));
      } else volumes.replaceChildren(element("p", "Publication counts are unavailable on this deployment."));
      stats.replaceChildren(element("summary", "Engagement and revenue"));
      if (engagement.status === "rejected") {
        stats.append(element("p", "Engagement metrics are unavailable on this deployment."));
        return;
      }
      const report = engagement.value;
      const f = v => v == null ? null : number.format(v);
      stats.append(metricGrid([
        ["Active ads", f(report.active)], ["Pending approval", f(report.pending)],
        ["Daily-unique impressions", f(report.impressions)], ["Daily-unique clicks", f(report.clicks)],
        ["Active advertisers", f(report.active_advertisers)],
        ["Click rate", Number(report.impressions) > 0 ? (100 * Number(report.clicks) / Number(report.impressions)).toFixed(2) + "%" : "—"],
      ]));
      if (report.revenue_by_package) {
        stats.append(element("h4", "Lifetime ad revenue by package"));
        barReport(stats, [["Banner", report.revenue_by_package.banner || 0], ["Corner", report.revenue_by_package.corner || 0], ["Centre", report.revenue_by_package.center || 0]], money);
      }
      const daily = element("details");
      daily.append(element("summary", "Last 30 days of engagement"));
      for (const day of report.daily_stats || []) daily.append(element("p", day.day + " · " + day.impressions + " impressions · " + day.clicks + " clicks"));
      stats.append(daily);
    }
    let analyticsVersion = 0;
    async function refreshAnalytics() {
      const version = ++analyticsVersion;
      try { await loadAnalytics(version); }
      catch (_) {
        if (version === analyticsVersion) volumes.replaceChildren(element("p", "Analytics are unavailable."));
      }
    }
    function reload() { return Promise.all([load(), refreshAnalytics()]); }
    more.onclick = () => { if (cursor !== null) void load(cursor); };
    await reload();
  }

  window.StudyLabAdminGrowth = Object.freeze({ render, revenue, controls, health, campaigns });
})();
