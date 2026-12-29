const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const adapter = fs.readFileSync(path.join(__dirname, "../assets/js/study-room-redesign.js"), "utf8");
const roomHtml = fs.readFileSync(path.join(__dirname, "../study-room.html"), "utf8");

const dom = new JSDOM(`<!doctype html>
  <html><body>
    <header class="room-site-header"><a class="room-back" href="index.html">Leave</a></header>
    <main class="room-page">
      <div class="room-top"><div><div class="room-kicker">FOCUS</div><h1>Live Study Room</h1></div><div class="room-dashboard-controls"><span class="room-live">Live</span></div></div>
      <section class="room-hero"></section>
      <div class="room-stats"><div class="room-stat"><strong id="activeCount">4</strong><span>Online</span></div><div class="room-stat"><strong id="weeklyHours">42m</strong><span>Week</span></div><div class="room-stat"><strong id="yourStatus">Idle</strong><span>Status</span></div><div class="room-stat"><strong id="yourRank">#16</strong><span>Rank</span></div></div>
      <div class="room-layout">
        <nav class="sl-room-nav"><a class="sl-preparation-nav" href="#slPreparationPanel">Prep</a></nav>
        <div class="sl-room-content">
          <section id="timerSection" class="room-panel"><div class="room-panel-head"><h2>Session</h2></div><div class="sl-session-column"><label for="studySubject">Subject</label><label for="targetHours">Target</label><div class="room-session">Timer</div><div class="room-session-actions"><button id="joinStudy">Start</button><button id="pauseStudy">Pause</button><button id="leaveStudy">End</button></div></div><div class="sl-attendance-column"><div id="peopleGrid"><article class="room-person-card">Student</article></div></div></section>
          <section id="leaderboardSection" class="room-panel"><div id="leaderboardList"><article class="room-rank">Rank</article></div></section>
        </div>
      </div>
      <footer class="room-footer-note">Footer</footer>
    </main>
  </body></html>`, { runScripts: "outside-only", pretendToBeVisual: true });

const { document } = dom.window;
const profile = document.querySelector(".room-person-card");
const rank = document.querySelector(".room-rank");
dom.window.eval(adapter);

async function run() {
  assert.match(roomHtml, /id="soundToggleBtn"/, "compact session sound toggle is present");
  assert.match(roomHtml, /sl-session-bento-grid/, "session and attendance use the 12-column bento grid");
  assert.match(roomHtml, /lg:col-span-5/, "session panel occupies the left five columns");
  assert.match(roomHtml, /id="timerArc"/, "circular SVG timer arc is present");
  assert.match(roomHtml, /id="sessionPanel"/, "live session state container is preserved");
  assert.match(roomHtml, /id="todayTotal"/, "today total hook is preserved in the bottom row");
  assert.match(roomHtml, /id="joinStudy"[^>]*>Start</, "Start action hook is preserved");
  assert.match(roomHtml, /id="pauseStudy"[^>]*>Pause</, "Pause action hook is preserved");
  assert.match(roomHtml, /id="leaveStudy"[^>]*>End</, "End action hook is preserved");
  assert.equal((roomHtml.match(/id="slRoomMusicTrigger"/g) || []).length, 1, "only one music trigger is retained for header relocation");
  assert.doesNotMatch(roomHtml, /class="room-session"/, "old rectangular timer block is removed");

  assert.match(roomHtml, /id="soundLabel"/, "sound state label is preserved");
  assert.match(roomHtml, /id="roomSubjectPills"/, "dynamic subject pills mount point is preserved");
  assert.match(roomHtml, /id="modeTargetBtn"[^>]*data-study-mode="target"/, "target mode retains its existing handler hook");
  assert.match(roomHtml, /id="modePomoBtn"[^>]*data-study-mode="pomodoro"/, "Pomodoro retains its existing handler hook");
  assert.match(roomHtml, /id="targetHours"/, "target hours selector is preserved");
  assert.match(roomHtml, /id="targetMinutes"/, "target minutes selector is preserved");
  assert.match(roomHtml, /sl-session-notification-slot/, "device notification actions remain outside the compact setup");
  assert.doesNotMatch(roomHtml, /STUDY MODE|Get device notifications|Choose a target from 1 minute/, "legacy helper copy is removed");

  const page = document.querySelector(".room-page");
  const shell = document.getElementById("slRoomReferenceShell");
  assert.ok(shell, "reference navigation shell is created");
  const header = page.querySelector(":scope > .sl-panel");
  assert.ok(header, "compact sticky reference header is created");
  assert.equal(header.className, "sl-panel sticky top-3 z-30 px-3.5 py-2 mb-4 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5");
  assert.ok(page.querySelector("#roomMobileMetricStrip"), "mobile and tablet metric strip is created");
  assert.equal(header.querySelector("#themeSelect").options.length, 8, "all eight theme choices remain available");
  assert.equal(header.querySelectorAll("#modeSwitchGroup [data-room-mode-choice]").length, 3, "all appearance modes remain available");
  assert.equal(header.querySelector("#slRoomMusicTrigger").id, "slRoomMusicTrigger", "existing music trigger ID is preserved");
  assert.equal(header.querySelector("#roomDoodlesToggle").id, "roomDoodlesToggle", "existing doodles handler ID is preserved");
  assert.equal(header.querySelector("#activeCount").textContent, "4", "live active count node is moved into the ticker");
  assert.equal(page.querySelector("#roomMobileMetricStrip [data-metric-copy=\"weeklyHours\"]").textContent, "42m", "mobile metrics mirror the live weekly value");
  assert.equal(page.querySelector("#timerSection").closest("#view-timer")?.id, "view-timer");
  assert.equal(document.querySelector("#leaderboardSection").closest("#view-ranks")?.id, "view-ranks");
  assert.equal(profile.className, "room-person-card", "live profile classes remain unchanged");
  assert.equal(rank.className, "room-rank", "leaderboard row classes remain unchanged");
  assert.equal(profile.closest(".room-page"), page, "protected profile remains within its scoped page");
  assert.equal(document.getElementById("joinStudy").textContent, "Start session", "start action receives clearer wording");
  assert.equal(document.getElementById("pauseStudy").textContent, "Take a break", "pause action receives clearer wording");
  assert.equal(document.getElementById("leaveStudy").textContent, "Finish session", "end action receives clearer wording");
  assert.equal(document.querySelector('label[for="studySubject"]').textContent, "What are you studying?");
  assert.equal(document.querySelector('label[for="targetHours"]').textContent, "Session target");

  shell.querySelector('[data-view-target="ranks"]').click();
  assert.equal(document.getElementById("view-ranks").hidden, false);
  assert.equal(document.getElementById("view-timer").hidden, true);
  assert.equal(shell.querySelector('[data-view-target="ranks"]').getAttribute("aria-pressed"), "true");

  shell.querySelector('[data-view-target="timer"]').click();
  assert.equal(document.getElementById("view-ranks").hidden, false, "the Ranks navigation opens its destination view");

  const analytics = document.createElement("section");
  analytics.id = "slLocalStudyAnalytics";
  document.querySelector(".sl-room-content").append(analytics);
  const streaks = document.createElement("section");
  streaks.id = "slStreakPanel";
  document.querySelector(".sl-room-content").append(streaks);
  const preparation = document.createElement("section");
  preparation.id = "slPreparationPanel";
  document.querySelector(".sl-room-content").append(preparation);
  const tasksCard = document.createElement("article");
  tasksCard.className = "sl-card";
  tasksCard.innerHTML = '<div id="slTasks"></div>';
  document.querySelector(".sl-room-content").append(tasksCard);
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));

  assert.equal(analytics.closest("#view-tracker")?.id, "view-tracker", "late analytics mount in Tracker");
  assert.equal(streaks.closest("#view-progress")?.id, "view-progress", "late progress mounts in Progress");
  assert.equal(preparation.closest("#view-prep")?.id, "view-prep", "late preparation mounts in Prep");
  assert.equal(tasksCard.closest(".sl-ref-workspace")?.className, "sl-ref-workspace", "tasks mount in the timer workspace");
  assert.equal(shell.querySelector('[data-view-target="prep"]').hidden, false, "Prep appears when its live panel is available");

  dom.window.close();
  console.log("PASS: Study Room navigation, preserved live nodes, and asynchronous panels.");
}

run().catch(error => {
  dom.window.close();
  console.error(error);
  process.exitCode = 1;
});
