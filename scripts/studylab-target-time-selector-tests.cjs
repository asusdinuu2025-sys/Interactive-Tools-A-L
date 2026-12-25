"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

test("Target Time selections survive timer paints and mode switches", () => {
  const html = `
    <section id="timerSection">
      <div class="room-goal-head"><span class="room-field-label">Target time</span></div>
      <div class="sl-study-mode">
        <div class="sl-study-mode-top"><span>STUDY MODE</span><button class="sl-study-sound"></button></div>
        <div class="sl-study-mode-pills">
          <button type="button" data-study-mode="target">Target Time</button>
          <button type="button" data-study-mode="pomodoro">Pomodoro</button>
        </div>
        <p class="sl-study-mode-note"></p>
      </div>
      <div class="room-target-controls">
        <select id="targetHours"><option value="">--</option><option value="0">0</option><option value="2">2</option></select>
        <select id="targetMinutes"><option value="">--</option><option value="15">15</option><option value="45">45</option></select>
      </div>
      <p id="targetTimeHint"></p><strong id="sessionTimer"></strong><span id="sessionLabel"></span>
      <button id="joinStudy" type="button"></button><button id="pauseStudy" type="button"></button>
      <button id="leaveStudy" type="button"></button><span id="goalProgressBar"></span>
      <span id="goalProgressText"></span><p id="roomNotice"></p>
    </section>`;
  const dom = new JSDOM(html, { url: "https://studylab.example/study-room.html", runScripts: "outside-only" });
  const { window } = dom;
  const intervals = [];
  window.setInterval = callback => { intervals.push(callback); return intervals.length; };
  window.clearInterval = () => {};
  window.StudyRoomTimer = {
    getState: () => ({ sessionActive: false, isStudying: false }),
    getPomodoroState: () => null
  };
  const source = fs.readFileSync(path.join(__dirname, "../assets/js/study-room-pomodoro.js"), "utf8");
  window.eval(source);

  const hours = window.document.getElementById("targetHours");
  const minutes = window.document.getElementById("targetMinutes");
  hours.value = "2";
  minutes.value = "45";
  hours.dispatchEvent(new window.Event("change", { bubbles: true }));
  minutes.dispatchEvent(new window.Event("change", { bubbles: true }));

  for (const paint of intervals) paint();
  assert.equal(hours.value, "2", "hour selection is not reset by the one-second timer paint");
  assert.equal(minutes.value, "45", "minute selection is not reset by the one-second timer paint");

  window.document.querySelector('[data-study-mode="pomodoro"]').click();
  window.document.querySelector('[data-study-mode="target"]').click();
  for (const paint of intervals) paint();
  assert.equal(hours.value, "2", "hour selection survives switching timer modes");
  assert.equal(minutes.value, "45", "minute selection survives switching timer modes");
  assert.equal(window.StudyRoomPomodoro.getMode(), "target");
  dom.window.close();
});

test("mobile Target Time selectors have usable touch dimensions", () => {
  const css = fs.readFileSync(path.join(__dirname, "../assets/css/study-room-responsive.css"), "utf8");
  assert.match(css, /\.room-target-part select\s*\{[^}]*min-height:\s*58px/s);
  assert.match(css, /\.room-target-controls\s*\{[^}]*pointer-events:\s*auto/s);
});

test("Pomodoro start does not require hidden Target Time selections", () => {
  const source = fs.readFileSync(path.join(__dirname, "../assets/js/study-room-realtime.js"), "utf8");
  const modeCheck = source.indexOf("const isPomodoro = window.StudyRoomPomodoro?.getMode?.() === 'pomodoro';");
  const targetGuard = source.indexOf("if (!isPomodoro && (!target || target < 60", modeCheck);
  const pomodoroStart = source.indexOf("if (isPomodoro) {", targetGuard);
  assert.notEqual(modeCheck, -1, "start handler detects Pomodoro mode before target validation");
  assert.ok(targetGuard > modeCheck, "Target Time validation is conditional on Target Time mode");
  assert.ok(pomodoroStart > targetGuard, "Pomodoro mode reaches its own server start RPC branch");
  assert.match(source.slice(pomodoroStart, pomodoroStart + 500), /study_room_pomodoro_start/);
});
