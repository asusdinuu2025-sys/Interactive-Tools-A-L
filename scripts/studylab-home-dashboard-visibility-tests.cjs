const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

const html = fs.readFileSync("index.html", "utf8");
const controller = fs.readFileSync("assets/js/home-panels.js", "utf8");
const features = ["home_live_now", "home_countdown", "home_student_growth", "home_study_room"];
const wait = () => new Promise(resolve => setImmediate(resolve));
let remote = [];
let unavailable = false;

function openHome() {
  const { window } = new JSDOM(html, {
    url: "https://studylab.example/", runScripts: "outside-only", pretendToBeVisual: true
  });
  const intervals = [];
  window.setInterval = (callback, delay) => intervals.push({ callback, delay });
  const calls = [];
  let fakeNow = Date.now();
  window.Date.now = () => fakeNow;
  window.StudyLabAccount = {
    client: { rpc: async name => {
      calls.push(name);
      return unavailable ? { error: { message: "Unavailable" } } : { data: remote };
    } }
  };
  window.console.warn = () => {}; // Skip the unrelated, unconfigured leaderboard.
  const row = window.document.querySelector(".homepage-utility-row");
  const cards = [...row.querySelectorAll("[data-home-card]")];
  assert.deepEqual(cards.map(card => card.dataset.homeCard), features);
  assert.ok(cards[0].querySelector("[data-live-online]"));
  assert.ok(cards[1].querySelector("[data-cd-year]"));
  assert.ok(cards[2].querySelector("[data-student-total]"));
  assert.equal(cards[3].id, "live-study-room-section");
  const render = async event => {
    fakeNow += 300001;
    window.dispatchEvent(event || new window.Event("focus"));
    await wait();
  };
  window.eval(controller);
  return { window, row, cards, calls, intervals, render, advance: ms => { fakeNow += ms; } };
}

function assertLayout(home, expected) {
  assert.deepEqual(home.cards.map(card => !card.hidden), expected);
  const count = expected.filter(Boolean).length;
  assert.equal(home.row.hidden, count === 0);
  assert.equal(home.row.style.getPropertyValue("--utility-columns"), String(Math.max(1, count)));
  assert.equal(home.window.document.querySelector('[data-nav-id="live-study-room"]').hidden, false);
}

async function main() {
  const home = openHome();
  await wait();
  assert.deepEqual(home.calls, ["studylab_platform_status"]);
  assertLayout(home, [true, true, true, true]);

  for (let mask = 0; mask < 16; mask += 1) {
    const expected = features.map((_, index) => Boolean(mask & (1 << index)));
    remote = features.map((feature, index) => ({ feature, enabled: expected[index] }));
    await home.render();
    assertLayout(home, expected);
  }

  remote = [{ feature: "home_study_room", enabled: false }, { feature: "home_live_now", enabled: "false" }];
  const cardVisibilityInterval = home.intervals.find(interval => interval.delay === 300000);
  assert.ok(cardVisibilityInterval, "five-minute card visibility fallback is registered");
  home.advance(300001);
  cardVisibilityInterval.callback();
  await wait();
  assertLayout(home, [true, true, true, false]);
  unavailable = true;
  await home.render();
  assertLayout(home, [true, true, true, false]);
  const offline = openHome();
  await wait();
  assert.equal(offline.row.hidden, false);
  assert.ok(offline.cards.every(card => !card.hidden));
  offline.window.close();

  unavailable = false;
  const freshGuest = openHome();
  await wait();
  assertLayout(freshGuest, [true, true, true, false]);
  assert.equal(freshGuest.window.localStorage.length, 0);
  remote = features.map(feature => ({ feature, enabled: false }));
  await freshGuest.render(new freshGuest.window.PageTransitionEvent("pageshow", { persisted: true }));
  assertLayout(freshGuest, [false, false, false, false]);
  freshGuest.window.close();
  home.window.close();
  console.log("Home dashboard visibility: 16 combinations, defaults, failures and independent browser sessions passed.");
}

main().catch(error => { console.error(error); process.exitCode = 1; });
