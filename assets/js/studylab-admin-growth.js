(function () {
  "use strict";

  const ranges = [
    ["today", "Today"], ["yesterday", "Yesterday"], ["7", "Last 7 days"],
    ["30", "Last 30 days"], ["90", "Last 90 days"], ["week", "This week"],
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

  function chart(host, periods) {
    const chart = element("div", null, "slgrowth-chart");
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
    for (const [index, period] of periods.entries()) {
      const label = period.start + " to " + period.end + " · " + number.format(period.total) +
        " registered · " + number.format(period.added) + " new";
      const point = element("button", null, "slgrowth-point");
      point.type = "button";
      point.title = label;
      point.setAttribute("aria-label", label);
      point.style.left = coordinates[index][0] / 10 + "%";
      point.style.top = coordinates[index][1] / 1.9 + "%";
      for (const action of ["focus", "mouseenter", "click"]) {
        point.addEventListener(action, () => { detail.textContent = label; });
      }
      chart.append(point);
    }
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
    toolbar.append(range, dates, apply);
    const results = element("div");
    panel.append(element("h3", "Platform growth"), element("p", "Registered accounts · Sri Lanka time"), toolbar, results);
    host.append(panel);
    let revision = 0;

    async function load() {
      const current = ++revision;
      results.setAttribute("aria-busy", "true");
      results.replaceChildren(element("p", "Loading registrations…", "sladmin-loading"));
      try {
        const data = await api.registrationGrowth(range.value, ...inputs.map((input) => input.value || null));
        if (!panel.isConnected || current !== revision) return;
        results.replaceChildren(
          element("strong", number.format(data.total) + " users", "slgrowth-total"),
          element("p", number.format(data.added) + " new" + (data.previous == null ? "" : " · " + number.format(data.previous) + " previous period"), "slgrowth-comparison"),
          element("p", "Coverage starts " + (data.coverage_start || "when the first registration is recorded") +
            ". Counts reflect registered accounts still in the system.", "slgrowth-detail"),
        );
        if (Number(data.total) === 0) {
          results.append(element("p", "No registered accounts for this period.", "sladmin-empty"));
        } else {
          chart(results, data.periods);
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

  window.StudyLabAdminGrowth = Object.freeze({ render });
})();
