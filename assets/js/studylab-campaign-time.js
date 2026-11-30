(function () {
  "use strict";
  function remaining(value, now = Date.now()) {
    const milliseconds = Date.parse(value) - now;
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) return "Expired";
    const hours = Math.floor(milliseconds / 3600000);
    const days = Math.floor(hours / 24);
    if (!hours) return "Less than 1 hour left";
    return days + (days === 1 ? " day, " : " days, ") + hours % 24 +
      (hours % 24 === 1 ? " hour left" : " hours left");
  }

  function update() {
    const now = Date.now();
    for (const element of document.querySelectorAll("[data-campaign-expiry]")) {
      element.textContent = remaining(element.dataset.campaignExpiry, now);
    }
  }

  function stamp(expiresAt) {
    const element = document.createElement("time");
    element.dateTime = expiresAt;
    element.dataset.campaignExpiry = expiresAt;
    element.textContent = remaining(expiresAt);
    element.title = new Date(expiresAt).toLocaleString("en-LK", {timeZone: "Asia/Colombo"});
    return element;
  }

  window.StudyLabCampaignTime = Object.freeze({ stamp });
  setInterval(update, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) update(); });
})();
