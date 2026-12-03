
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

const deviceScript = readFileSync('assets/js/studylab-phone-device.js', 'utf8');
const learnScript = readFileSync('assets/js/studylab-phone-learn.js', 'utf8');
const shellScript = readFileSync('assets/js/studylab-phone.js', 'utf8');
const socialScript = readFileSync('assets/js/studylab-social.js', 'utf8');
const feedScript = readFileSync('assets/js/feed-drawer.js', 'utf8');
const home = readFileSync('index.html', 'utf8');
const roomHtml = readFileSync('study-room.html', 'utf8');

function fixture({ua, width, height, touch, hash = '', host = 'studylab.invalid', search = ''}) {
  const dom = new JSDOM(home, {
    url: 'https://' + host + '/index.html' + search + hash,
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const {window} = dom;
  Object.defineProperties(window.navigator, {
    userAgent: {value: ua},
    maxTouchPoints: {value: touch ? 5 : 0}
  });
  Object.defineProperties(window.screen, {width: {value: width}, height: {value: height}});
  window.matchMedia = () => ({matches: false});
  window.scrollTo = () => {};
  window.eval(deviceScript);
  return dom;
}

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile/15E148';
const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0.0.0 Mobile Safari/537.36';
const ipad = 'Mozilla/5.0 (iPad; CPU OS 18_4 like Mac OS X) Mobile/15E148';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18 Safari/605.1.15';
const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0';
for (const [ua, width, height, touch, expected] of [
  [iphone, 320, 640, true, true],
  [iphone, 844, 390, true, true],
  [android, 430, 932, true, true],
  [android, 430, 932, false, false],
  [android, 800, 1280, true, false],
  [ipad, 768, 1024, true, false],
  [mac, 1180, 820, true, false],
  [desktop, 390, 844, false, false],
  [desktop, 390, 844, true, false],
  [desktop, 1440, 900, false, false]
]) {
  const dom = fixture({ua, width, height, touch});
  const {document} = dom.window;
  assert.equal(document.documentElement.hasAttribute('data-sl-phone'), expected);
  assert.equal(Boolean(document.querySelector('link[href*="studylab-phone.css"]')), expected);
  if (!expected) {
    const sidebar = document.getElementById('studyLabHomeNavigation');
    dom.window.eval(shellScript);
    assert.equal(document.getElementById('studyLabHomeNavigation'), sidebar);
    assert.equal(document.querySelector('.sl-phone-nav'), null);
  }
  dom.window.close();
}

const desktopPreview = {ua: desktop, width: 1440, height: 900, touch: false, search: '?view=phone'};
const preview = fixture({...desktopPreview, host: 'deploy-preview-134--studylablk.netlify.app'});
const previewWindow = preview.window;
assert.equal(previewWindow.document.documentElement.dataset.slPhonePreview, 'true');
previewWindow.history.replaceState(null, '', '/exam-hub.html');
previewWindow.eval(deviceScript);
assert.equal(previewWindow.sessionStorage.getItem('studylab-preview-phone-view'), 'phone');
previewWindow.history.replaceState(null, '', '/index.html?view=default');
previewWindow.eval(deviceScript);
assert.equal(previewWindow.sessionStorage.getItem('studylab-preview-phone-view'), null);
previewWindow.close();
const production = fixture({...desktopPreview, host: 'studylablk.netlify.app'});
assert.equal(production.window.document.documentElement.hasAttribute('data-sl-phone'), false);
production.window.close();

const dom = fixture({ua: iphone, width: 390, height: 844, touch: true, hash: '#learn'});
const {window} = dom;
const {document} = window;
const launcher = document.getElementById('live-study-room-section');
const advertise = document.querySelector('[data-advertiser-launch]');
window.eval(learnScript);
window.eval(shellScript);
window.eval(feedScript);

function navigate(hash) {
  window.history.replaceState(null, '', '#' + hash);
  window.dispatchEvent(new window.HashChangeEvent('hashchange'));
}

assert.equal(document.getElementById('studyLabHomeNavigation'), null);
assert.equal(document.querySelectorAll('.sl-phone-nav').length, 1);
assert.ok(document.querySelector('#home-overview .sl-phone-greeting #homeGreetingName'));
assert.equal(document.querySelector('#homeGreetingName').textContent,'Student');
assert.equal(document.querySelector('#homeGreetingTime').textContent,'Good morning');
const homePanel = document.querySelector('#home-overview .homepage-overview-panel');
assert.deepEqual([...homePanel.children].map(node => node.classList[0]), ['sl-phone-study-card','sl-home-intro-row','sl-discovery-card','sl-phone-quick-tools','sl-phone-dashboard']);
assert.deepEqual([...homePanel.querySelectorAll('.sl-phone-tile')].map(node => node.firstElementChild.nextSibling.textContent.trim().split('Checking')[0].trim()), ['Past Papers','AI Tutor','Lesson Packs','My Tasks','Live Study Room','Rankings']);
assert.equal(document.querySelector('#home-top [data-theme-toggle]').classList.contains('sl-phone-header-control'), true);
assert.equal(document.querySelector('#home-top #installStudyLabButton').classList.contains('sl-phone-header-control'), true);
const notifications = document.querySelector('#home-top button[aria-label="Notifications"]');
assert.deepEqual([...notifications.childNodes].map(node => node.nodeName), ['svg']);
const subjectIcons = [...document.querySelectorAll('.sl-phone-learn-subjects .sl-phone-learn-subject svg path')].map(p=>p.getAttribute('d'));
assert.equal(subjectIcons.length,7);
assert.equal(new Set(subjectIcons).size,7);
navigate('learn/physics');
assert.equal(document.querySelector('#learn h1').textContent, 'Physics');
assert.equal(document.querySelector('.sl-phone-header-back').getAttribute('href'), '#learn');
assert.ok(document.querySelector('#learn a[href="#learn/physics/papers"]'));
assert.ok(document.querySelector('#learn a[href="#learn/physics/channels"]'));
navigate('learn');
assert.equal(document.querySelector('[data-sl-phone-tab="study"]').hash,'#phone-room:timerSection');
assert.ok(document.querySelector('#phone-room[data-sl-phone-pane="room"]'));
assert.equal(document.querySelectorAll('iframe.sl-phone-room-frame').length,0);
navigate('phone-room:timerSection');
assert.equal(document.documentElement.dataset.slPhoneView,'room');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent,'Study');
navigate('phone-study');
assert.equal(document.documentElement.dataset.slPhoneView,'study');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent,'Study');
assert.ok(document.querySelector('#phone-study a[href$="#leaderboardSection"]'));
navigate('learn');
assert.deepEqual([...document.querySelector('.sl-phone-nav').children].map(link => link.textContent),
  ['Home', 'Learn', 'Study', 'Social', 'More']);
assert.equal(document.getElementById('live-study-room-section'), launcher);
assert.equal(document.querySelector('#phone-more [data-advertiser-launch]'), advertise);
assert.equal(document.querySelectorAll('.sl-feed-panel').length, 1);
assert.equal(document.querySelector('.sl-feed-floating-shortcut'), null);
assert.equal(document.documentElement.dataset.slPhoneView, 'learn');
window.history.replaceState(null, '', '?view=phone#home-overview');
const continueActivity = document.createElement('a');
continueActivity.className = 'slws-activity-link';
continueActivity.href = '/#study-social';
homePanel.append(continueActivity);
const continueClick = new window.MouseEvent('click', { bubbles: true, cancelable: true });
assert.equal(continueActivity.dispatchEvent(continueClick), false);
assert.equal(window.location.search, '?view=phone');
assert.equal(window.location.hash, '#study-social');
continueActivity.remove();
navigate('study-social');
assert.equal(document.querySelector('.sl-feed-panel').getAttribute('aria-hidden'), 'false');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent, 'Social');
navigate('phone-more');
assert.equal(document.querySelector('.sl-feed-panel').getAttribute('aria-hidden'), 'true');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent, 'More');
const user = {id: 'synthetic-student'};
const post = {id: 'synthetic-post', author_id: user.id, author_display_name: 'Test student',
  body: 'Synthetic study post', status: 'approved', created_at: '2026-12-01T00:00:00Z',
  studylab_social_post_images: []};
let postReads = 0;
const empty = {data: [], error: null};
window.console.error = () => {};
const client = {
  auth: {refreshSession: async () => ({data: {user}})},
  rpc: async () => empty,
  channel: () => ({on() { return this; }, subscribe() { return this; }}),
  from(table) {
    return {
      select() { return this; }, eq() { return this; }, order() { return this; },
      limit() { return this; }, gte() { return this; }, in() { return this; },
      then(resolve) {
        if (table !== 'studylab_social_posts') return resolve(empty);
        assert.equal(document.querySelector('.sl-feed-panel').getAttribute('aria-hidden'), 'false');
        postReads++;
        return resolve(postReads === 1 ? {error: new Error('Synthetic connection error')} : {data: [post]});
      }
    };
  }
};
window.StudyLabAccount = {ready: Promise.resolve(), client, getUser: () => user, getProfile: async () => null};
window.eval(socialScript);

function feedIdle() {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Social never finished loading")), 2000);
    document.querySelector('.sl-feed-panel').addEventListener('studylab:social-feed-idle', () => {
      clearTimeout(timeout);
      resolve();
    }, {once: true});
  });
}

(async () => {
  try {
    const paperFile = '/tools/physics/Physics_Past_Papers.html';
    const paperHtml = readFileSync('.' + paperFile, 'utf8');
    let paperReads = 0;
    window.fetch = async input => {
      assert.equal(new URL(input).pathname, paperFile);
      paperReads++;
      return {ok: true, text: async () => paperHtml};
    };
    navigate('learn/physics/papers');
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(document.querySelectorAll('#learn .sl-phone-learn-list a').length > 3);
    assert.equal(document.querySelector('#learn h1').textContent, 'Past Papers');
    const year = document.querySelector('#learn select[aria-label="Year"]');
    year.selectedIndex = 1;
    year.dispatchEvent(new window.Event('change'));
    assert.ok([...document.querySelectorAll('#learn .sl-phone-learn-list a')].every(link => link.textContent.includes(year.value)));
    navigate('learn/physics');
    navigate('learn/physics/papers');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(paperReads, 1);
    assert.equal(document.querySelector('#learn select[aria-label="Year"]').value, year.value);
    let finished = feedIdle();
    navigate('study-social');
    await finished;
    assert.match(document.querySelector('.sl-feed-setup-note').textContent, /Tap Refresh/);
    finished = feedIdle();
    navigate('learn');
    navigate('study-social');
    await finished;
    const card = document.querySelector('[data-post-id="synthetic-post"]');
    assert.ok(card);
    navigate('learn');
    navigate('study-social');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(document.querySelector('[data-post-id="synthetic-post"]'), card);
    assert.equal(postReads, 2);
    const stream = document.querySelector('.sl-feed-stream');
    const controls = document.querySelector('.sl-phone-feed-controls');
    const people = controls.querySelector('.sl-phone-community');
    const feed = document.querySelector('#studyLabFeedPanel');
    const composer = controls.querySelector('form');
    const editor = composer.querySelector('.sl-feed-editor');
    assert.equal(controls.contains(people), true);
    assert.equal(controls.contains(composer), true);
    assert.equal(controls.contains(feed.querySelector('.sl-phone-social-tools')), false);
    let viewportHeight = 400;
    Object.defineProperties(stream, {
      scrollHeight: { value: 1200 },
      clientHeight: { get: () => viewportHeight }
    });
    const scroll = top => {
      stream.scrollTop = top;
      stream.dispatchEvent(new window.Event('scroll'));
    };
    const collapsed = () => controls.classList.contains('is-collapsed');
    scroll(10);
    assert.equal(collapsed(), false);
    scroll(120);
    assert.equal(collapsed(), true);
    assert.equal(controls.hasAttribute('inert'), true);
    scroll(119);
    assert.equal(collapsed(), true);
    scroll(100);
    assert.equal(collapsed(), false);
    assert.equal(controls.hasAttribute('inert'), false);
    people.open = true;
    scroll(200);
    assert.equal(collapsed(), false);
    people.open = false;
    composer.querySelector('.sl-feed-create-trigger').click();
    editor.textContent = 'Synthetic unsent draft';
    stream.tabIndex = 0;
    stream.focus();
    scroll(300);
    assert.equal(collapsed(), false);
    assert.equal(editor.textContent, 'Synthetic unsent draft');
    composer.querySelector('.sl-feed-compose-collapse').click();
    stream.focus();
    scroll(800);
    assert.equal(collapsed(), true);
    viewportHeight = 500;
    scroll(700);
    assert.equal(collapsed(), true);
    scroll(0);
    assert.equal(collapsed(), false);
    assert.equal(editor.textContent, 'Synthetic unsent draft');
    console.log('PASS: phone isolation, preview scope, Social route loads, retries after an error, reuses the loaded feed, and collapses phone feed controls safely.');

    console.log('PASS: phone isolation, preview scope, Social route loads, retries after an error, and reuses the loaded feed.');
    const timerDom = fixture({ua: iphone, width: 390, height: 844, touch: true});
    const timerWindow = timerDom.window;
    let timerUser = {id:'timer-fixture',is_anonymous:false};
    let authChange, timerReads=0;
    timerWindow.StudyLabAccount = {
      ready: Promise.resolve(), getUser: () => timerUser,
      client: {
        auth: {onAuthStateChange(fn) {authChange=fn;}},
        from(table) {
          assert.equal(table,'study_room_live');
          return {select(fields){assert.ok(fields.includes('session_active'));return this;},
            eq(key,value){assert.equal(key,'user_id');assert.equal(value,'timer-fixture');return this;},
            async maybeSingle(){timerReads++;return {data:{session_active:true,is_studying:false,session_presence_state:'away',
              session_elapsed_seconds:90,session_target_seconds:120,last_heartbeat_at:new Date(Date.now()-60000).toISOString()}};}};
        }
      }
    };
    try {
      timerWindow.eval(shellScript);
      await new Promise(resolve=>setTimeout(resolve,25));
      const mini=timerWindow.document.querySelector('.sl-phone-away-mini');
      assert.ok(mini);
      assert.equal(mini.hidden,false);
      assert.match(mini.textContent,/Target reached · 00:02:00/);
      assert.ok(timerReads>=1);
      assert.equal(timerWindow.document.querySelector('[data-sl-phone-start]').textContent,'Return to study session');
      timerUser=null;
      authChange('SIGNED_OUT',null);
      assert.equal(mini.hidden,true);
      assert.equal(timerWindow.document.documentElement.hasAttribute('data-sl-phone-away-mini'),false);
    } finally {timerWindow.close();}
    const resource = new JSDOM('<!doctype html><html><head></head><body><main></main></body></html>', {
      url:'https://studylab.invalid/exam-hub.html', runScripts:'outside-only', pretendToBeVisual:true
    });
    const rw = resource.window;
    rw.document.documentElement.dataset.slPhone='true';
    rw.matchMedia=()=>({matches:false});
    let resourceReads=0, resourceAuth;
    rw.StudyLabPhoneGetClient=async()=>({
      auth:{getSession:async()=>({data:{session:{user:{id:'resource-user'}}}}),onAuthStateChange(fn){resourceAuth=fn;}},
      from(name){
        assert.equal(name,'study_room_live');
        return {select(){return this;},eq(k,v){assert.equal(v,'resource-user');return this;},
          async maybeSingle(){resourceReads++;return {data:{session_active:true,session_presence_state:'paused',session_elapsed_seconds:99}};}};
      }
    });
    try{
      rw.eval(shellScript);
      await new Promise(resolve=>setTimeout(resolve,25));
      const mini=rw.document.querySelector('.sl-phone-away-mini');
      assert.equal(mini.hidden,false);
      assert.match(mini.textContent,/Paused · 00:01:39/);
      assert.ok(resourceReads>=1);
      resourceAuth('SIGNED_OUT',null);
      assert.equal(mini.hidden,true);
    }finally{resource.window.close();}
    const roomDom = new JSDOM(roomHtml,{url:'https://studylab.invalid/study-room.html',runScripts:'outside-only',pretendToBeVisual:true});
    const roomWin=roomDom.window, roomDoc=roomWin.document;
    roomDoc.documentElement.dataset.slPhone='true';
    roomWin.matchMedia=()=>({matches:false}); roomWin.scrollTo=()=>{};
    const originalTimer=roomDoc.getElementById('sessionPanel');
    const originalStart=roomDoc.getElementById('joinStudy');
    const manual=roomDoc.createElement('button'); manual.id='slManualOpen'; manual.append(roomDoc.createElement('span'),roomDoc.createElement('small'));
    roomDoc.querySelector('.room-session-actions').after(manual);
    try {
      roomWin.eval(shellScript);
      assert.equal(roomDoc.querySelector('.sl-session-column').firstElementChild,originalTimer);
      assert.equal(roomDoc.getElementById('joinStudy'),originalStart);
      assert.equal(roomDoc.getElementById('timerSection').nextElementSibling.className,'sl-phone-segments');
      assert.equal(roomDoc.querySelector('.sl-phone-room-shortcuts #slManualOpen'),manual);
      assert.equal(roomDoc.querySelectorAll('#sessionTimer').length,1);
      console.log('PASS: original Study Room timer, start button and manual controls preserved in refined phone layout.');
    } finally {roomWin.close();}

  } finally { dom.window.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
