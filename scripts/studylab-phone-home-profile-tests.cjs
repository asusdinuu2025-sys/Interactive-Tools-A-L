const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {JSDOM} = require('jsdom');

const dom = new JSDOM(readFileSync('index.html', 'utf8'), {
  url: 'https://studylab.invalid/index.html#home-overview', runScripts: 'outside-only', pretendToBeVisual: true
});
const {window} = dom;
const {document} = window;
const own = '2d669786-6852-42e8-875a-cd088022d2fe';
const other = 'c046a5e4-2959-433d-a335-96c43a7b2605';
const reads = [];
const authListeners = [];
let currentUser = {id: own, is_anonymous: true};
let roomRefresh;
let trackedResult;
let occupancyFails = false;
let authOpened = 0;
const connectionRequests = [];
const now = new Date();
const today = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(now);
const monday = new Date(today + 'T00:00:00Z');
monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
const week = monday.toISOString().slice(0, 10);
const entry = (user_id, display_name) => ({
  user_id, display_name, today_date: today, week_start: week, today_seconds: 3600, week_seconds: 7200,
  is_studying: user_id !== own, last_heartbeat_at: now.toISOString()
});
const rows = [entry(other, 'Asha'), entry(own, 'Zara')];

document.documentElement.dataset.slPhone = 'true';
window.matchMedia = () => ({matches: false});
window.scrollTo = () => {};
window.console.warn = () => {};
window.StudyLabAuthGateway = {open() { authOpened++; }};
window.StudyLabAccount = {
  ready: Promise.resolve(), getUser: () => currentUser,
  getProfile: async () => ({display_name:'Zara', username:'zara'}),
  client: {
    auth: {onAuthStateChange(fn) { authListeners.push(fn); }},
    from(table) {
      assert.equal(table, 'study_room_live');
      return {select: async () => occupancyFails ? {error: Error('offline')} : {data: rows}};
    },
    channel() {
      return {on(_event, _config, fn) { roomRefresh = fn; return this; }, subscribe() {}};
    },
    async rpc(name, input) {
      reads.push([name, input]);
      switch (name) {
        case 'studylab_platform_status': return {data: []};
        case 'studylab_xp_totals': return {data: {[own]: '44'}};
        case 'studylab_profile_study_seconds': return trackedResult ? {data: '8700'}
          : new Promise(resolve => { trackedResult = resolve; });
        default: throw Error('Unexpected RPC: ' + name);
      }
    }
  }
};
window.StudyLabFollow = {
  stats: async id => { assert.equal(id, own); return {followers: 0, following: 4}; },
  list: async (type, id) => { assert.equal(id, own); connectionRequests.push(type); return []; }
};
window.StudyLabPlus = {
  clearProfile() {},
  async sync() {},
  async refreshProfile() {},
  paintOwnAppearance: async (cover, avatar, valid) => {
    if (valid()) { cover.dataset.plusCover = 'sky-lagoon'; avatar.dataset.plusFrame = 'violet'; }
  }
};
window.StudyLabAvatar = {
  async get() { return null; },
  decorate(node, id) { assert.equal(id, own); node.dataset.slAvatarUser = id; }
};

const tick = () => new Promise(resolve => window.setTimeout(resolve, 5));
const metric = label => [...document.querySelectorAll('.sl-phone-home-metrics dt')]
  .find(node => node.textContent === label).parentElement;

(async () => {
  for (const file of ['studylab-xp.js', 'studylab-profile-view.js', 'studylab-phone.js', 'home-panels.js']) {
    window.eval(readFileSync('assets/js/' + file,'utf8'));
  }
  await tick();
  const rank = document.querySelector('[data-sl-phone-weekly-rank]');
  const occupancy = document.querySelector('[data-sl-phone-room-occupancy]');
  const start = document.querySelector('[data-sl-phone-start]');
  const goal = document.querySelector('#home-overview .sl-phone-study-time');
  const goalSettings = goal.querySelector('.sl-phone-goal-settings');
  const goalForm = goal.querySelector('form');
  const goalInput = goal.querySelector('input');
  const bar = goal.querySelector('progress');
  const setGoal = value => {
    goalSettings.click();
    goalInput.value = String(value);
    goalForm.requestSubmit();
  };
  assert.equal(goalSettings.hidden, true);
  assert.equal(bar.parentElement.hidden, true);
  assert.equal(occupancy.textContent, '1 student studying now');
  assert.equal(start.textContent, 'Start studying now');
  assert.equal(rank.parentElement.hidden, true);
  assert.equal(reads.some(([name]) => /xp_totals|study_seconds/.test(name)), false);

  currentUser = {id: own, is_anonymous: false};
  for (const listener of authListeners) listener('SIGNED_IN', {user: currentUser});
  await tick();
  await roomRefresh();
  assert.equal(rank.textContent, '#2');
  assert.equal(document.querySelector('[data-sl-phone-today]').textContent, '1h');
  assert.equal(goalSettings.hidden, false);
  assert.equal(bar.parentElement.hidden, true);
  setGoal(120);
  assert.equal(goalInput.value, '120');
  assert.ok(goal.textContent.includes('of 2h'));
  assert.equal(bar.value, 50);
  setGoal(30);
  assert.equal(bar.value, 100);
  assert.ok(goal.textContent.includes('200%'));

  // Ignore yesterday's credited time, keep time accrued today by a present session.
  const ownRow = rows[1];
  ownRow.today_date = '2000-01-01';
  ownRow.session_target_seconds = 60;
  ownRow.last_heartbeat_at = new Date(Math.max(
    Date.parse(today + 'T00:00:00+05:30'), Date.now() - 90_000
  )).toISOString();
  ownRow.is_studying = true;
  await roomRefresh();
  assert.equal(start.textContent, 'Continue studying');
  assert.ok(bar.value < 6);
  ownRow.is_studying = false;
  await roomRefresh();
  assert.equal(bar.value, 0);
  setGoal(0);
  assert.equal(bar.parentElement.hidden, true);
  setGoal(30);
  ownRow.today_date = today;
  await roomRefresh();
  assert.equal(document.querySelector('.sl-phone-home-cover').dataset.plusCover, 'sky-lagoon');
  assert.equal(document.querySelector('.sl-phone-home-avatar').dataset.slAvatarUser, own);
  assert.equal(metric('Level').hidden, true);
  assert.equal(metric('Total XP').querySelector('dd').textContent, '44');
  assert.equal(metric('Followers').querySelector('dd').textContent, '0');
  assert.equal(metric('Following').querySelector('dd').textContent, '4');
  assert.equal(metric('Followers').querySelector('.sl-phone-home-hit').hidden, false);
  assert.equal(metric('Following').querySelector('.sl-phone-home-hit').hidden, false);
  document.querySelector('.sl-phone-home-banner button').click();
  await tick();
  assert.ok(document.querySelector('.sl-pv-dialog').textContent.includes('Zara'));
  document.querySelector('.sl-pv-dialog .sl-pv-close').click();
  for (const label of ['Followers', 'Following']) {
    metric(label).querySelector('.sl-phone-home-hit').click();
    await tick();
    assert.equal(document.querySelector('.sl-pv-list-heading strong').textContent, label);
    document.querySelector('.sl-pv-list-close').click();
    document.querySelector('.sl-pv-dialog .sl-pv-close').click();
  }
  assert.deepEqual(connectionRequests, ['followers', 'following']);
  rank.parentElement.querySelector('button').click();
  assert.equal(window.location.hash, '#phone-room:leaderboardSection');
  window.history.replaceState(null, '', '#home-overview');
  trackedResult({data: '8700'});
  await tick();
  assert.equal(metric('Tracked total').querySelector('dd').textContent, '2h 25m');
  assert.equal(reads.find(([name]) => name === 'studylab_profile_study_seconds')[1].p_user_id, own);
  occupancyFails = true;
  await roomRefresh();
  assert.equal(occupancy.textContent, 'Live count unavailable');
  assert.equal(bar.parentElement.hidden, true);
  assert.match(goal.textContent, /Study time unavailable/);
  assert.equal(rank.parentElement.hidden, true);

  currentUser = null;
  for (const listener of authListeners) listener('SIGNED_OUT', null);
  assert.equal(metric('Tracked total').hidden, true);
  assert.equal(document.querySelector('[data-sl-phone-today]').textContent, '—');
  assert.equal(goalSettings.hidden, true);
  assert.equal(bar.parentElement.hidden, true);
  assert.equal(document.querySelector('.sl-phone-home-cover').dataset.plusCover, undefined);
  assert.equal(document.querySelector('.sl-phone-home-avatar').dataset.slAvatarUser, undefined);
  assert.equal(metric('Total XP').querySelector('button').textContent, 'Sign in / sign up');
  assert.equal(metric('Followers').querySelector('.sl-phone-home-hit').hidden, true);
  metric('Followers').querySelector('.sl-phone-home-sign-in').click();
  assert.equal(authOpened, 1);
  occupancyFails = false;
  currentUser = {id: own, is_anonymous: false};
  for (const listener of authListeners) listener('SIGNED_IN', {user: currentUser});
  await tick();
  await roomRefresh();
  assert.equal(bar.value, 100);
  assert.ok(goal.textContent.includes('of 30m'));
  console.log('PASS: phone Home real-data profile metrics, retained guest gating, rank, occupancy, and sign-out cleanup.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => window.close());
