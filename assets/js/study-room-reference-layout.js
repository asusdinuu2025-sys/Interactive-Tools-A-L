/*
 * StudyLab reference-layout activation.
 * The existing prototype adapter continues to own all production data and interactions.
 * This file only applies the uploaded reference visual system on laptop/desktop/tablet.
 */
(() => {
  "use strict";
  const d = document;
  const html = d.documentElement;
  const body = d.body;
  if (!body?.classList.contains("study-room-page")) return;

  const layout = String(html.dataset.slLayout || "").toLowerCase();
  const isPhone = html.hasAttribute("data-sl-phone") || layout === "phone" ||
    window.matchMedia("(max-width: 760px)").matches;
  if (isPhone) return;

  let activated = false;

  function activate() {
    if (activated || body.dataset.slPrototypeLayout !== "on") return false;
    const shell = d.querySelector(".sl-prototype-shell");
    const topbar = shell?.querySelector(".sl-prototype-topbar");
    const nav = d.querySelector(".sl-rail");
    const content = shell?.querySelector(".sl-room-content");
    if (!shell || !topbar || !nav || !content) return false;

    body.dataset.slReferenceLayout = "on";
    body.dataset.slReferenceDevice = layout === "tablet" || window.innerWidth <= 1200 ? "tablet" : "laptop";
    shell.classList.add("main-shell", "sl-reference-shell");
    topbar.classList.add("sl-panel", "sl-reference-header");
    nav.classList.add("sl-panel", "sl-reference-nav");
    content.classList.add("sl-reference-content");

    for (const link of nav.querySelectorAll("[data-room-nav]")) {
      link.classList.add("rail-item");
      link.setAttribute("role", "tab");
      link.setAttribute("aria-selected", String(link.classList.contains("active")));
    }

    if (!nav.querySelector("[data-sl-reference-home]")) {
      const timerLink = nav.querySelector('[data-room-nav="timer"]');
      if (timerLink) {
        const homeLink = d.createElement("a");
        homeLink.href = "#timerSection";
        homeLink.className = "sl-nav-link sl-rail-link rail-item sl-reference-home";
        homeLink.dataset.slReferenceHome = "";
        homeLink.setAttribute("aria-label", "Home");
        homeLink.innerHTML = '<span aria-hidden="true">⌂</span><small>Home</small>';
        homeLink.addEventListener("click", event => {
          event.preventDefault();
          d.dispatchEvent(new CustomEvent("studylab:room-view-request", { detail: { view: "timer" } }));
        });
        nav.insertBefore(homeLink, timerLink);
      }
    }

    for (const view of content.querySelectorAll(".view-section")) {
      view.classList.add("sl-reference-view");
    }

    const timer = d.getElementById("timerSection");
    const analytics = d.getElementById("slLocalStudyAnalytics");
    const ranks = d.getElementById("leaderboardSection");
    const prep = d.getElementById("slPreparationPanel");
    const progress = d.getElementById("slStreakPanel");
    timer?.classList.add("sl-reference-timer");
    analytics?.classList.add("sl-reference-tracker");
    ranks?.classList.add("sl-reference-ranks");
    prep?.classList.add("sl-reference-prep");
    progress?.classList.add("sl-reference-progress");

    const people = d.getElementById("peopleGrid");
    const rankingRows = d.getElementById("leaderboardList");
    if (people) people.setAttribute("data-sl-reference-live-cards", "");
    if (rankingRows) rankingRows.setAttribute("data-sl-reference-rank-bars", "");

    activated = true;
    window.dispatchEvent(new CustomEvent("studylab:reference-layout-ready", {
      detail: { device: body.dataset.slReferenceDevice, width: window.innerWidth, height: window.innerHeight }
    }));
    return true;
  }

  function waitForPrototype() {
    if (activate()) return;
    const observer = new MutationObserver(() => {
      if (activate()) observer.disconnect();
    });
    observer.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-sl-prototype-layout"] });
    window.setTimeout(() => observer.disconnect(), 30000);
  }

  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", waitForPrototype, { once: true });
  else waitForPrototype();
})();