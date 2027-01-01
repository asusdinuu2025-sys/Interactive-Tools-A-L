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
        case 'studylab_xp_tasks': return {data: [{id:'task1',done:true},{id:'task2',done:false},{id:'task3',done:true}]};
        case 'studylab_own_batch_study_ranks': return {data: {exam_year:'2027',daily_rank:1,weekly_rank:2}};
        case 'studylab_own_batch_leaders': return {data: {exam_year:'2027',daily_leader:{user_id:other,display_name:'Asha',seconds:3600},weekly_leader:{user_id:own,display_name:'Zara',seconds:7200}}};
        case 'studylab_profile_study_seconds': return trackedResult ? {data: '8700'}
          : new Promise(resolve => { trackedResult = resolve; });
        default: throw Error('Unexpected RPC: ' + name);
      }
    }
  }
};
window.StudyLabFollow = {
  stats: async id => { assert.ok([own,other].includes(id)); return {followers: 0, following: 4}; },
  getProfile: async id => { assert.equal(id,other);return {display_name:'Asha',username:'asha'}; },
  makeButton(id) { assert.equal(id,other); return null; },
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
let hasPhoto = false;
let restoredDefault = 0;
window.StudyLabAvatar = {
  async get(id) { assert.equal(id, own); return hasPhoto; },
  async remove() { restoredDefault++; hasPhoto = false; },
  decorate(node, id) { assert.ok([own,other].includes(id)); node.dataset.slAvatarUser = id; }
};

const tick = () => new Promise(resolve => window.setTimeout(resolve, 5));
const metric = label => [...document.querySelectorAll('.sl-phone-home-metrics dt')]
  .find(node => node.textContent === label).parentElement;

(async () => {
  for (const file of ['studylab-avatar-icon.js', 'studylab-xp.js', 'studylab-profile-view.js', 'studylab-phone.js', 'home-panels.js']) {
    window.eval(readFileSync('assets/js/' + file,'utf8'));
  }
  await tick();
  const rank = document.querySelector('[data-sl-phone-weekly-rank]');
  const occupancy = document.querySelector('[data-sl-phone-room-occupancy]');
  const start = document.querySelector('[data-sl-phone-start]');
  assert.equal(occupancy.textContent, '1 live');
  assert.equal(start.textContent, 'Start studying now');
  assert.equal(rank.parentElement.hidden, false);
  assert.equal(rank.textContent, '-');
  assert.equal(reads.some(([name]) => /xp_totals|study_seconds|own_batch_leaders/.test(name)), false);
  const batchPanel = document.querySelector('.sl-phone-batch-rank-panel');
  assert.ok(batchPanel);
  assert.ok([...batchPanel.querySelectorAll('small')].every(n=>n.textContent==='Sign in to view batch leaders'));

  currentUser = {id: own, is_anonymous: false};
  for (const listener of authListeners) listener('SIGNED_IN', {user: currentUser});
  await tick();
  await roomRefresh();
  assert.equal(rank.textContent, '#2');
  assert.equal(metric('Daily Rank').querySelector('dd').textContent, '#2');
  assert.equal(metric('Batch Daily Rank').querySelector('dd').textContent, '#1');
  assert.equal(batchPanel.querySelector('h2').textContent,'Batch Rank · 2027 A/L');
  assert.deepEqual([...batchPanel.querySelectorAll('strong')].map(n=>n.textContent),['Asha','Zara']);
  assert.deepEqual([...batchPanel.querySelectorAll('.sl-home-rank-kicker')].map(n=>n.textContent),['TODAY · #1','THIS WEEK · #1']);
  assert.deepEqual([...batchPanel.querySelectorAll('small')].map(n=>n.textContent),['1h focused today','2h focused this week']);
  assert.equal(reads.filter(([name])=>name==='studylab_own_batch_leaders').length,1);
  const batchCards=[...batchPanel.querySelectorAll('.sl-home-rank-card')];
  assert.ok(batchCards.every(card=>card.getAttribute('role')==='button'));
  batchCards[0].querySelector('small').click();
  await tick();
  assert.ok(document.querySelector('.sl-pv-dialog').textContent.includes('Asha'));
  document.querySelector('.sl-pv-close').click();
  batchCards[1].dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
  await tick();
  assert.ok(document.querySelector('.sl-pv-dialog').textContent.includes('Zara'));
  document.querySelector('.sl-pv-close').click();
  const islandCard=document.querySelector('.sl-home-rank-today');
  assert.equal(islandCard.getAttribute('role'),'button');
  islandCard.querySelector('small').click();
  await tick();
  assert.ok(document.querySelector('.sl-pv-dialog').textContent.includes('Asha'));
  document.querySelector('.sl-pv-close').click();
  assert.equal(document.querySelector('[data-phone-metric="batchWeekly"]'),null);
  assert.equal(metric('Tasks Completed').querySelector('dd').textContent, '2');
  window.dispatchEvent(new window.CustomEvent('studylab:phone-home-progress',{detail:{userId:own,targetSeconds:7200,elapsedSeconds:3600}}));
  assert.equal(document.querySelector('.sl-phone-home-goal-track').getAttribute('aria-valuenow'),'50');
  assert.equal(document.querySelector('[data-sl-phone-today]').textContent, '1h');
  assert.equal(document.querySelector('#home-overview .sl-phone-study-card').dataset.plusCover, 'sky-lagoon');
  assert.equal(document.querySelector('.sl-phone-home-avatar').dataset.slAvatarUser, own);
  assert.equal(metric('Level').hidden, false);
  assert.equal(metric('Total XP').querySelector('dd').textContent, '44');
  const decoratedMetrics = [...document.querySelectorAll('.sl-phone-home-metrics > [data-phone-metric]')];
  assert.deepEqual(decoratedMetrics.map(m=>m.dataset.phoneMetric),['level','points','time','daily','rank','batchDaily','followers','following','tasks']);
  assert.equal(new Set(decoratedMetrics.map(m=>m.querySelector('.sl-phone-metric-icon path').getAttribute('d'))).size,9);
  assert.ok(decoratedMetrics.every(m=>m.querySelector('.sl-phone-metric-icon').getAttribute('aria-hidden')==='true'));
  assert.equal(metric('Total XP').querySelector('.sl-phone-home-hit').hidden,false);
  assert.equal(metric('Total Hours').querySelector('.sl-phone-home-hit').hidden,false);
  assert.equal(metric('Followers').querySelector('dd').textContent, '0');
  assert.equal(metric('Following').querySelector('dd').textContent, '4');
  assert.equal(metric('Followers').querySelector('.sl-phone-home-hit').hidden, false);
  assert.equal(metric('Following').querySelector('.sl-phone-home-hit').hidden, false);
  const profileName = document.getElementById('homeGreetingProfile');
  profileName.focus();
  profileName.click();
  await tick();
  assert.ok(document.querySelector('.sl-pv-dialog').textContent.includes('Zara'));
  document.querySelector('.sl-pv-dialog .sl-pv-close').click();
  assert.equal(document.activeElement, profileName);
  const avatarTrigger = document.querySelector('.sl-phone-home-avatar-trigger');
  avatarTrigger.click();
  await tick();
  const photoMenu = document.querySelector('#slHomePhotoMenu');
  const photoLabel = photoMenu.querySelector('label');
  const resetPhoto = photoMenu.querySelector('button');
  assert.equal(avatarTrigger.getAttribute('aria-expanded'), 'true');
  assert.equal(photoLabel.textContent, 'Upload Profile Picture');
  assert.equal(resetPhoto.hidden, true);
  document.dispatchEvent(new window.KeyboardEvent('keydown', {key:'Escape',bubbles:true}));
  assert.equal(photoMenu.hidden, true);
  hasPhoto = true;
  avatarTrigger.click();
  await tick();
  assert.equal(photoLabel.textContent, 'Upload New Profile Picture');
  assert.equal(resetPhoto.hidden, false);
  assert.equal(resetPhoto.textContent, 'Use Default Avatar');
  window.confirm = () => false;
  resetPhoto.click();
  assert.equal(restoredDefault, 0);
  window.confirm = () => true;
  resetPhoto.click();
  await tick();
  assert.equal(restoredDefault, 1);
  assert.equal(photoMenu.hidden, true);
  avatarTrigger.click();
  await tick();
  const fileInput = photoLabel.querySelector('input');
  Object.defineProperty(fileInput, 'files', {value:[new window.File([], 'empty.png', {type:'image/png'})]});
  fileInput.dispatchEvent(new window.Event('change', {bubbles:true}));
  await tick();
  assert.equal(photoMenu.hidden, true);
  assert.match(document.querySelector('.sl-pv-avatar-message').textContent,/1 MB or smaller/);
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
  assert.equal(metric('Total Hours').querySelector('dd').textContent, '2h 25m');
  assert.equal(reads.find(([name]) => name === 'studylab_profile_study_seconds')[1].p_user_id, own);
  occupancyFails = true;
  await roomRefresh();
  assert.equal(occupancy.textContent, '— live');
  assert.equal(document.querySelector('.sl-home-rank-today').hasAttribute('role'),false);
  assert.equal(rank.parentElement.hidden, false);
  assert.equal(rank.textContent,'—');

  currentUser = null;
  for (const listener of authListeners) listener('SIGNED_OUT', null);
  assert.equal(metric('Total Hours').hidden, true);
  assert.equal(batchPanel.querySelector('h2').textContent,'Batch Rank');
  assert.deepEqual([...batchPanel.querySelectorAll('strong')].map(n=>n.textContent),['—','—']);
  assert.ok([...batchPanel.querySelectorAll('small')].every(n=>n.textContent==='Sign in to view batch leaders'));
  assert.equal(document.querySelector('[data-sl-phone-today]').textContent, '—');
  assert.equal(document.querySelector('#home-overview .sl-phone-study-card').dataset.plusCover, undefined);
  assert.equal(document.querySelector('.sl-phone-home-avatar').dataset.slAvatarUser, undefined);
  assert.equal(metric('Total XP').querySelector('button').textContent, 'Sign in / sign up');
  assert.equal(metric('Total XP').querySelector('.sl-phone-home-hit').hidden,true);
  assert.equal(metric('Followers').querySelector('.sl-phone-home-hit').hidden, true);
  metric('Followers').querySelector('.sl-phone-home-sign-in').click();
  assert.equal(authOpened, 1);
  console.log('PASS: phone Home real-data profile metrics, retained guest gating, rank, occupancy, and sign-out cleanup.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => window.close());
