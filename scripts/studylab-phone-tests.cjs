
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

const deviceScript = readFileSync('assets/js/studylab-layout.js', 'utf8');
const learnScript = readFileSync('assets/js/studylab-phone-learn.js', 'utf8');
const shellScript = readFileSync('assets/js/studylab-phone.js', 'utf8');
const petScript = readFileSync('assets/js/studylab-pet.js', 'utf8');
const sponsoredScript = readFileSync('assets/js/studylab-sponsored.js', 'utf8');
const socialScript = readFileSync('assets/js/studylab-social.js', 'utf8');
const feedScript = readFileSync('assets/js/feed-drawer.js', 'utf8');
const home = readFileSync('index.html', 'utf8');
const desktopHomeScript=readFileSync('assets/js/studylab-desktop-home.js','utf8');
const roomHtml = readFileSync('study-room.html', 'utf8');
const roomRuntime = readFileSync('assets/js/study-room-realtime.js', 'utf8');
const manualScript = readFileSync('assets/js/study-room-manual.js', 'utf8');

function fixture({ua, width, height, touch, viewportWidth, viewportHeight, hash = '', host = 'studylab.invalid', search = ''}) {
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
  Object.defineProperties(window, {
    innerWidth: {value: viewportWidth ?? width},
    innerHeight: {value: viewportHeight ?? height}
  });
  window.matchMedia = () => ({matches: false});
  window.scrollTo = () => {};
  window.eval(deviceScript);
  window.eval(readFileSync('assets/js/studylab-avatar-icon.js','utf8'));
  return dom;
}

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) Mobile/15E148';
const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0.0.0 Mobile Safari/537.36';
const ipad = 'Mozilla/5.0 (iPad; CPU OS 18_4 like Mac OS X) Mobile/15E148';
const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/18 Safari/605.1.15';
const desktop = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0.0.0';

{
  const dom = fixture({ua: iphone, width: 390, height: 844, touch: true, hash: '#learn'});
  const {window} = dom;
  const {document} = window;
  try {
    window.eval(shellScript);
    const surface = document.querySelector('.sl-phone-header h1') || document.getElementById('home-top');
    const feed = document.createElement('div');
    feed.className = 'sl-feed-stream';
    const report = document.createElement('section');
    report.className = 'room-panel';
    const scroller = document.createElement('div');
    scroller.style.overflowX = 'auto';
    Object.defineProperties(scroller, {scrollWidth: {value: 610}, clientWidth: {value: 280}});
    document.body.append(feed, report, scroller);

    function swipe(target, points) {
      points.forEach(([clientX, clientY], index) => {
        const last = index === points.length - 1;
        const event = new window.Event(last ? 'touchend' : index === 0 ? 'touchstart' : 'touchmove', {bubbles: true});
        const touch = {identifier: 1, clientX, clientY};
        Object.defineProperty(event, last ? 'changedTouches' : 'touches', {value: [touch]});
        target.dispatchEvent(event);
      });
    }

    const left = [[240, 120], [203, 122], [140, 123]];
    for (const target of [feed, report, scroller]) swipe(target, left);
    swipe(surface, [[240, 120], [234, 150], [140, 124]]);
    assert.equal(window.location.hash, '#learn', 'feed, report and diagonal scrolls stay on the current page');
    swipe(surface, left);
    assert.equal(window.location.hash, '#phone-more', 'a deliberate left swipe opens More');
    swipe(surface, [[120, 120], [160, 121], [230, 123]]);
    assert.equal(window.location.hash, '#learn', 'a deliberate right swipe returns to Learn');
  } finally {
    window.close();
  }
}

for (const [ua, width, height, touch, expected] of [
  [iphone, 320, 640, true, true],
  [iphone, 844, 390, true, true],
  [android, 430, 932, true, true],
  [android, 430, 932, false, true],
  [android, 800, 1280, true, false],
  [ipad, 768, 1024, true, false],
  [mac, 1180, 820, true, false],
  [desktop, 390, 844, false, true],
  [desktop, 390, 844, true, true],
  [desktop, 1440, 900, false, false]
]) {
  const dom = fixture({ua, width, height, touch});
  const {document} = dom.window;
  assert.equal(document.documentElement.hasAttribute('data-sl-phone'), expected);
  assert.equal(document.documentElement.hasAttribute('data-sl-phone-mounting'), expected);
  assert.equal(Boolean(document.querySelector('link[href*="studylab-phone.css"]')), expected);
  if (!expected) {
    const sidebar = document.getElementById('studyLabHomeNavigation');
    dom.window.eval(shellScript);
    assert.equal(document.getElementById('studyLabHomeNavigation'), sidebar);
    assert.equal(document.querySelector('.sl-phone-nav'), null);
  }
  dom.window.close();
}

// Emulators and narrow browser windows can retain a desktop UA and screen.
for (const [viewportWidth, viewportHeight, expected] of [
  [320, 640, true], [390, 844, true], [844, 390, true],
  [599, 900, true], [600, 900, false], [820, 1180, false],
  [1024, 500, false], [1366, 768, false], [1920, 1080, false]
]) {
  const simulated = fixture({ua: desktop, width: 1920, height: 1080, touch: false,
    viewportWidth, viewportHeight});
  const root = simulated.window.document.documentElement;
  assert.equal(root.hasAttribute('data-sl-phone'), expected, 'viewport ' + viewportWidth + 'x' + viewportHeight);
  assert.equal(Boolean(simulated.window.document.querySelector('link[href*="studylab-phone.css"]')), expected);
  simulated.window.close();
}
// Desktop and tablet share one dashboard; phone stays independent.
for(const [width,height,touch,expected] of [[1440,900,false,true],[1920,1080,false,true],[800,1280,true,true],[1180,820,true,true],[390,844,true,false]]){
  const f=fixture({ua:desktop,width,height,touch});
  const w=f.window,doc=w.document;
  const banner=doc.getElementById('slDiscoveryCarousel'),parent=banner.parentElement;
  const greeting=doc.getElementById('homeGreeting'),ranks=doc.querySelector('[data-home-room-ranks]'),origin=ranks.parentElement;
  w.eval(desktopHomeScript);
  assert.equal(Boolean(doc.querySelector('.sl-desktop-home-dashboard')),expected);
  assert.equal(doc.getElementById('slDiscoveryCarousel'),banner);
  assert.equal(banner.parentElement,parent);
  assert.equal(doc.getElementById('homeGreeting'),greeting);
  assert.equal(doc.querySelector('[data-home-room-ranks]'),ranks);
  if(expected){
    assert.deepEqual([...doc.querySelectorAll('.sl-dhd-tile')].map(n=>n.dataset.metric),['level','points','time','daily','rank','batchDaily','followers','following','tasks']);
    assert.equal(doc.querySelector('.sl-dhd-island-ranks [data-home-room-ranks]'),ranks);
    assert.equal(doc.querySelector('.sl-dhd-island-ranks h2').textContent,'Island Rank');
    assert.equal(doc.querySelector('.sl-dhd-batch-ranks h2').textContent,'Batch Rank');
    assert.equal(doc.querySelectorAll('.sl-dhd-batch-leader').length,2);
    assert.deepEqual([...doc.querySelectorAll('.sl-dhd-batch-leader .sl-home-rank-kicker')].map(n=>n.textContent),['TODAY','THIS WEEK']);
    assert.ok([...doc.querySelectorAll('.sl-dhd-batch-leader small')].every(n=>n.textContent==='Sign in to view batch leaders'));
    assert.equal(doc.querySelector('.sl-dhd-rank-panel').parentElement,parent.firstElementChild);
    assert.equal(doc.querySelector('.sl-dhd-footer .sl-dhd-occupancy').textContent,'Checking live room…');
    const plusButton=doc.querySelector('.sl-dhd-footer .sl-dhd-plus-link');
    assert.equal(plusButton.textContent,'Try StudyLab Plus');
    let studioTab=null;w.StudyLabPlus={openStudio:tab=>{studioTab=tab;}};
    plusButton.click();assert.equal(studioTab,'cover');
    const hero=doc.querySelector('.sl-desktop-home-dashboard');
    const avatarButton=hero.querySelector('.sl-dhd-profile-button');
    let photoMenuTrigger;
    w.StudyLabProfileView={toggleHomePhotoMenu:button=>{photoMenuTrigger=button;return true;}};
    avatarButton.click();
    assert.equal(photoMenuTrigger,avatarButton);
    doc.documentElement.dataset.slLayout='tablet';doc.documentElement.dataset.slTablet='true';
    w.dispatchEvent(new w.Event('studylab:layout-change'));
    assert.equal(doc.querySelector('.sl-desktop-home-dashboard'),hero);
    assert.equal(doc.documentElement.hasAttribute('data-sl-tablet-home-dashboard'),true);
    assert.equal(doc.documentElement.hasAttribute('data-sl-desktop-home-dashboard'),false);
    photoMenuTrigger=null;
    avatarButton.click();
    assert.equal(photoMenuTrigger,avatarButton);
    assert.equal(banner.parentElement,parent);
    doc.documentElement.dataset.slLayout='laptop';delete doc.documentElement.dataset.slTablet;
    w.dispatchEvent(new w.Event('studylab:layout-change'));
    assert.equal(doc.querySelector('.sl-desktop-home-dashboard'),hero);
    assert.equal(doc.documentElement.hasAttribute('data-sl-desktop-home-dashboard'),true);
    assert.equal(doc.documentElement.hasAttribute('data-sl-tablet-home-dashboard'),false);
    doc.documentElement.dataset.slLayout='phone';doc.documentElement.dataset.slPhone='true';
    w.dispatchEvent(new w.Event('studylab:layout-change'));
    assert.equal(doc.querySelector('.sl-desktop-home-dashboard'),null);
    assert.equal(ranks.parentElement,origin);
    assert.equal(greeting.parentElement,doc.querySelector('.sl-home-intro-copy'));
    assert.equal(banner.parentElement,parent);
  }
  w.close();
}
const forcedTablet = fixture({ua: desktop, width: 1920, height: 1080, touch: false,
  viewportWidth: 390, viewportHeight: 844, host: 'deploy-preview-134--studylablk.netlify.app', search: '?view=tablet'});
assert.equal(forcedTablet.window.document.documentElement.hasAttribute('data-sl-phone'), false);
forcedTablet.window.close();

const desktopPreview = {ua: desktop, width: 1440, height: 900, touch: false, search: '?view=phone'};
const preview = fixture({...desktopPreview, host: 'deploy-preview-134--studylablk.netlify.app'});
const previewWindow = preview.window;
assert.equal(previewWindow.document.documentElement.dataset.slPhonePreview, 'true');
previewWindow.history.replaceState(null, '', '/exam-hub.html');
previewWindow.eval(deviceScript);
assert.equal(previewWindow.sessionStorage.getItem('studylab-preview-layout'), 'phone');
previewWindow.history.replaceState(null, '', '/index.html?view=default');
previewWindow.eval(deviceScript);
assert.equal(previewWindow.sessionStorage.getItem('studylab-preview-layout'), null);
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
document.dispatchEvent(new window.Event('DOMContentLoaded'));
assert.equal(document.documentElement.hasAttribute('data-sl-phone-mounting'), false);
window.eval(feedScript);

function navigate(hash) {
  window.history.replaceState(null, '', '#' + hash);
  window.dispatchEvent(new window.HashChangeEvent('hashchange'));
}

assert.equal(document.getElementById('studyLabHomeNavigation'), null);
assert.equal(document.querySelectorAll('.sl-phone-nav').length, 1);
assert.ok(document.querySelector('#home-overview .sl-phone-greeting #homeGreetingName'));
const settings = document.querySelector('#phone-more .sl-phone-settings');
assert.ok(settings.querySelector('button svg'));
const moreGroups = [...document.querySelectorAll('#phone-more .sl-phone-menu-group')];
assert.deepEqual(moreGroups.map(group => group.querySelector('h2').textContent),
  ['Customization','Study & community','Membership','Settings & support']);
const [customization,,membership] = moreGroups;
assert.equal(customization.querySelector('button').textContent,'Plus Studio');
const plans = membership.querySelector('button');
assert.equal(plans.textContent,'Buy Plus Membership');
assert.ok(plans.querySelector('svg'));
assert.equal(document.querySelector('[data-sl-phone-tab="more"] path').getAttribute('d'), 'M4 6h16M4 12h16M4 18h16');
const desktopTip = document.querySelector('#live-study-room .sl-phone-desktop-tip');
const batchRanks = desktopTip.previousElementSibling;
assert.ok(batchRanks.matches('.sl-phone-batch-rank-panel'));
assert.ok(batchRanks.previousElementSibling.matches('[data-home-room-ranks]'));
assert.equal(batchRanks.previousElementSibling.previousElementSibling.textContent,'Island Rank');
assert.equal(batchRanks.querySelector('h2').textContent,'Batch Rank');
assert.deepEqual([...batchRanks.querySelectorAll('.sl-home-rank-kicker')].map(n=>n.textContent),['TODAY','THIS WEEK']);
assert.ok([...batchRanks.querySelectorAll('small')].every(n=>n.textContent==='Sign in to view batch leaders'));
assert.equal(document.querySelector('#homeGreetingName').textContent,'Student');
assert.equal(document.querySelector('#homeGreetingTime').textContent,'Good morning');
const homePanel = document.querySelector('#home-overview .homepage-overview-panel');
assert.deepEqual([...homePanel.children].map(node => node.id || node.classList[0]), ['sl-phone-home-hero-group','slDiscoveryCarousel','live-study-room','sl-home-intro-row','sl-phone-quick-tools','sl-phone-dashboard']);
const heroGroup = homePanel.firstElementChild;
assert.deepEqual([...heroGroup.children].map(node => node.classList[0]), ['sl-phone-study-card','sl-phone-home-progress']);
const profileCard = heroGroup.querySelector('.sl-phone-study-card');
assert.deepEqual([...profileCard.children].map(node => node.classList[0]), [
  'sr-only','sl-phone-home-banner','sl-phone-today-strip','sl-phone-hero-cta-row'
]);
assert.equal(profileCard.querySelector('[data-sl-phone-start]').textContent, 'Start studying now');
assert.equal(profileCard.querySelector('.sl-phone-home-identity [data-sl-phone-room-occupancy]').textContent,'… live');
const phonePlusButton=profileCard.querySelector('.sl-phone-home-plus-link');
assert.equal(phonePlusButton.textContent,'✦ Plus');
assert.equal(phonePlusButton.getAttribute('aria-label'),'Try StudyLab Plus');
let phoneStudioTab=null;
window.StudyLabPlus={openStudio:tab=>{phoneStudioTab=tab;}};
phonePlusButton.click();assert.equal(phoneStudioTab,'cover');
assert.equal(heroGroup.querySelector('.sl-phone-home-progress h2').textContent, 'Profile progress');
assert.equal(profileCard.querySelector('details, summary'), null);
assert.equal(homePanel.querySelector('.sl-phone-dashboard').open, true);
let profileAuthRequests = 0;
window.StudyLabAuthGateway = {open: () => profileAuthRequests++};
const guestMetrics = [...heroGroup.querySelectorAll('.sl-phone-home-metrics > div:not([hidden])')]
  .filter(metric => metric.querySelector('.sl-phone-home-sign-in'));
assert.deepEqual(guestMetrics.map(metric => metric.querySelector('dt').textContent), ['Total XP','Followers','Following']);
for (const metric of guestMetrics) {
  const button = metric.querySelector('.sl-phone-home-sign-in');
  assert.equal(button.textContent, 'Sign in / sign up');
  button.click();
}
assert.equal(profileAuthRequests, 3);
assert.deepEqual([...homePanel.querySelectorAll('.sl-phone-tile')].map(node => node.querySelector('.sl-phone-tile-copy strong').textContent.trim()), ['Past Papers','AI Tutor','Lesson Packs','My Tasks','Live Study Room','Rankings']);
assert.equal(document.querySelector('#home-top [data-theme-toggle]').classList.contains('sl-phone-header-control'), true);
assert.equal(document.querySelector('#home-top #installStudyLabButton').classList.contains('sl-phone-header-control'), true);
const notifications = document.querySelector('#home-top button[aria-label="Notifications"]');
assert.deepEqual([...notifications.childNodes].map(node => node.nodeName), ['svg']);
const subjectIcons = [...document.querySelectorAll('.sl-phone-learn-subjects .sl-phone-learn-subject .sl-ln-icon-well svg')];
assert.equal(subjectIcons.length,7);
assert.equal(new Set(subjectIcons.map(icon => icon.outerHTML)).size,7);
navigate('learn/physics');
assert.equal(document.querySelector('#learn h1').textContent, 'Physics');
assert.equal(document.querySelector('.sl-phone-header-back').getAttribute('href'), '#learn');
assert.ok(document.querySelector('#learn a[href="#learn/physics/papers"]'));
assert.ok(document.querySelector('#learn a[href="#learn/physics/channels"]'));
navigate('learn');
assert.equal(document.querySelector('[data-sl-phone-tab="study"]').hash,'#timerSection');
assert.ok(document.querySelector('#phone-room[data-sl-phone-pane="room"]'));
assert.equal(document.querySelectorAll('iframe.sl-phone-room-frame').length,0);
navigate('phone-room:timerSection');
assert.equal(document.documentElement.dataset.slPhoneView,'room');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent,'Study');
navigate('phone-study');
assert.equal(document.documentElement.dataset.slPhoneView,'room');
assert.equal(window.location.hash,'#phone-room:timerSection');
assert.equal(document.querySelector('.sl-phone-nav [aria-current]').textContent,'Study');
assert.equal(document.querySelector('#phone-study'),null);
const equationScene=document.querySelector('.sl-phone-room-wait .sl-phone-equation-scene');
assert.equal(equationScene.getAttribute('viewBox'),'0 0 240 240');
assert.equal(equationScene.querySelectorAll('.sl-eq-fragment').length,6);
assert.equal(equationScene.querySelectorAll('.sl-eq-core').length,1);
assert.ok(equationScene.querySelector('.sl-eq-core image[href^="/assets/icon/studylab-pwa.svg?v=studylab-20270102-v2"]'),
  'The equation loader must use the current StudyLab v2 logo asset.');
assert.equal(document.querySelector('.sl-phone-room-wait .sl-phone-equation-copy strong').textContent,'Assembling your study space…');
assert.equal(document.querySelector('.sl-phone-room-spinner'),null);
navigate('learn');
assert.deepEqual([...document.querySelector('.sl-phone-nav').children].map(link => link.textContent),
  ['Home', 'Study', 'Social', 'Learn', 'More']);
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

async function checkPetPosition() {
  const petDom = fixture({ua:iphone,width:390,height:844,touch:true,hash:'#phone-more'});
  const w = petDom.window;
  const doc = w.document;
  try {
    Object.defineProperties(w,{innerWidth:{value:390},innerHeight:{value:844}});
    const viewport = new w.EventTarget();
    Object.assign(viewport,{height:844,offsetTop:0});
    w.visualViewport = viewport;
    doc.getElementById('studylabLoader')?.remove();
    w.eval(shellScript);
    w.eval(petScript);
    const pet = doc.querySelector('#studylabPetStage .sl-pet-character');
    const launcher = doc.querySelector('#studylabPetLauncher');
    const panel = doc.querySelector('#studylabPetPanel');
    const afterPaint = () => new Promise(resolve => w.requestAnimationFrame(() => w.requestAnimationFrame(resolve)));
    await afterPaint();
    assert.equal(launcher.closest('section').querySelector('h2').textContent,'Customization');

    function pointer(type, x, y) {
      const event = new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:y,button:0});
      Object.defineProperty(event,'pointerId',{value:1});
      pet.dispatchEvent(event);
    }
    pointer('pointerdown',328,160);
    pointer('pointermove',204,620);
    // This placement test exercises a stationary release. A moving release
    // now has its own momentum and final-anchor regression coverage.
    await new Promise(resolve=>w.setTimeout(resolve,130));
    pointer('pointerup',204,620);
    const location = () => [pet.style.left,pet.style.top].join(',');
    assert.equal(pet.style.transform,'translate(-50%, -50%) scale(var(--pet-size, 1))');
    assert.ok(Number.parseFloat(pet.style.left)>0 && Number.parseFloat(pet.style.top)>0);
    assert.equal(doc.querySelectorAll('#studylabPetStage > .sl-pet-character').length,1);
    const restingTransform = location();
    const positionKey = 'studylab-phone-pet-position';
    const savedPosition = w.localStorage.getItem(positionKey);
    assert.ok(savedPosition);
    const rect = (top,height) => ({top,bottom:top+height,left:10,right:380,width:370,height});
    launcher.closest('.sl-phone-rows').getBoundingClientRect = () => rect(520,160);
    const themeButton = doc.querySelector('[data-theme-toggle]');
    themeButton.focus();
    themeButton.click();
    await afterPaint();
    assert.equal(location(),restingTransform);
    for (const hash of ['#learn','#home-overview','#phone-more']) {
      doc.querySelector(`.sl-phone-nav a[href="${hash}"]`).click();
      await afterPaint();
      assert.equal(location(),restingTransform);
    }

    panel.getBoundingClientRect = () => rect(500,290);
    launcher.click();
    await afterPaint();
    assert.equal(panel.hidden,false);
    assert.notEqual(location(),restingTransform);
    launcher.click();
    await afterPaint();
    assert.equal(location(),restingTransform);

    viewport.height = 465;
    viewport.dispatchEvent(new w.Event('resize'));
    await afterPaint();
    assert.notEqual(location(),restingTransform);
    assert.equal(w.localStorage.getItem(positionKey),savedPosition);
    viewport.height = 844;
    viewport.dispatchEvent(new w.Event('resize'));
    await afterPaint();
    assert.equal(location(),restingTransform);
    const petCss=readFileSync('assets/css/studylab-pet.css','utf8');
    const stylesheet = doc.createElement('style');
    stylesheet.textContent = petCss;
    doc.head.append(stylesheet);
    assert.notEqual(w.getComputedStyle(pet.parentElement).display,'none');
    assert.equal(location(),restingTransform);
    assert.match(petCss,/html\[data-sl-phone\] #studylabPetStage > \.sl-pet-character\s*\{\s*view-transition-name: none !important/);
    assert.match(petCss,/html\[data-sl-phone\] #studylabPetStage:not\(\.is-disabled\) > \.sl-pet-character\[data-plus-appearance-pending="true"\]/);
    console.log('PASS: phone pet uses explicit screen coordinates, avoids a separate transition snapshot, preserves drag placement and restores after keyboard/panels.');
  } finally { petDom.window.close(); }
}

async function checkSharedPopup() {
  for (const [phone, role, settingsEnabled, capReached, expected] of [
    [true,'free',true,false,true], [false,'free',true,false,true],
    [true,'guest',true,false,false], [true,'plus',true,false,false],
    [true,'free',false,false,false], [true,'free',true,true,false]
  ]) {
    const popupDom = new JSDOM('<!DOCTYPE html><body></body>', {
      url:'https://studylab.invalid/',runScripts:'outside-only',pretendToBeVisual:true
    });
    const w = popupDom.window;
    try {
      await new Promise(resolve => w.addEventListener('load',resolve,{once:true}));
      if (phone) Object.assign(w.document.documentElement.dataset,{slPhone:'true',slPhoneView:'home'});
      const calls = [];
      const popup = {id:42,title:'Shared popup',body:'Fixture message',label:'Open',
        link:'https://example.com/',placement:'center',expires_at:'2099-01-01T00:00:00Z'};
      w.StudyLabAccount = {
        getUser: () => ({id:'fixture',is_anonymous:role === 'guest'}),
        ready: Promise.resolve(),
        client: {async rpc(name, args) {
          calls.push(name);
          if (name === 'studylab_ad_settings') return {data:{popup_enabled:settingsEnabled,daily_limit:1}};
          if (name === 'studylab_sponsored_campaigns') {
            assert.equal(args.p_popup,true);
            return {data:role === 'plus' ? [] : [popup]};
          }
          assert.equal(name,'studylab_record_ad_event');
          return {data:true};
        }}
      };
      const key = 'studylab-sponsored-popup-v2:fixture';
      if (capReached) {
        const day = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo'}).format(new Date());
        w.localStorage.setItem(key,JSON.stringify({day,count:1,last:Date.now(),ads:{}}));
      }
      const realTimeout = w.setTimeout.bind(w);
      w.setTimeout = (callback,delay) => realTimeout(callback,delay === 1500 ? 0 : delay);
      w.eval(sponsoredScript);
      w.dispatchEvent(new w.Event('studylab-home-entered'));
      await new Promise(resolve => setTimeout(resolve,20));
      const box = w.document.querySelector('[data-sponsored]');
      assert.equal(Boolean(box), expected);
      if (expected) {
        assert.equal(box.querySelector('strong').textContent,'Shared popup');
        assert.equal(box.hasAttribute('data-phone-sponsored'),phone);
        assert.equal(JSON.parse(w.localStorage.getItem(key)).count,1);
        assert.deepEqual(calls,['studylab_ad_settings','studylab_sponsored_campaigns','studylab_record_ad_event']);
        box.querySelector('.slpopup-close').click();
        assert.equal(w.document.querySelector('[data-sponsored]'),null);
      }
      if (role === 'guest') assert.deepEqual(calls,[]);
      if (capReached || !settingsEnabled) assert.deepEqual(calls,['studylab_ad_settings']);
    } finally { popupDom.window.close(); }
  }
  console.log('PASS: phone and PC share campaign settings and pop-ups, including Guest and Plus exemptions and frequency caps.');
}

(async () => {
  try {
    const plusActions = [];
    window.StudyLabPlus = {open:()=>plusActions.push('plans'),openStudio:()=>plusActions.push('studio')};
    customization.querySelector('button').click();
    membership.querySelector('[data-sidebar-plus]').click();
    plans.click();
    assert.deepEqual(plusActions,['studio','studio','plans']);
    await checkPetPosition();
    await checkSharedPopup();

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
    const toolbar = feed.querySelector('.sl-phone-social-tools');
    assert.equal(controls.contains(toolbar), true);
    const friends = toolbar.querySelector('.sl-phone-friends');
    assert.deepEqual([...toolbar.children].map(item => item.textContent.trim()), ['Chat', 'Friends']);
    assert.equal(friends.getAttribute('aria-controls'), people.id);
    assert.equal(friends.getAttribute('aria-expanded'), 'false');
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
    assert.equal(toolbar.closest('[inert]'), controls);
    scroll(100);
    friends.click();
    await new Promise(resolve => people.addEventListener('toggle', resolve, {once: true}));
    assert.equal(people.open, true);
    assert.equal(friends.getAttribute('aria-expanded'), 'true');
    assert.equal(collapsed(), false);
    assert.equal(controls.hasAttribute('inert'), false);
    friends.click();
    assert.equal(people.open, false);
    assert.equal(friends.getAttribute('aria-expanded'), 'false');
    scroll(130);
    assert.equal(collapsed(), true);
    scroll(129);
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


    const keyboardDom = fixture({ua: iphone, width: 320, height: 770, touch: true});
    const keyboardWindow = keyboardDom.window;
    try {
      const keyboardDocument = keyboardWindow.document;
      const keyboardRoot = keyboardDocument.documentElement;
      const viewport = new keyboardWindow.EventTarget();
      const layoutHeight = keyboardWindow.innerHeight;
      Object.assign(viewport, {height: layoutHeight, offsetTop: 0, scale: 1});
      Object.defineProperty(keyboardWindow, 'visualViewport', {value: viewport});
      keyboardWindow.eval(learnScript);
      keyboardWindow.eval(shellScript);
      const chatPanel = keyboardDocument.createElement('section');
      chatPanel.dataset.chatPanel = '';
      chatPanel.innerHTML = '<div data-chat-list></div><textarea></textarea>';
      keyboardDocument.body.append(chatPanel);
      const input = chatPanel.querySelector('textarea');
      const messages = chatPanel.querySelector('[data-chat-list]');
      Object.defineProperties(messages, {scrollHeight: {value: 700}, clientHeight: {value: 300}});
      messages.scrollTop = 398;
      input.focus();
      viewport.height = layoutHeight - 250;
      viewport.offsetTop = 35;
      viewport.dispatchEvent(new keyboardWindow.Event('resize'));
      assert.equal(keyboardRoot.hasAttribute('data-sl-phone-keyboard'), true);
      assert.equal(keyboardRoot.style.getPropertyValue('--sl-phone-viewport-top'), '35px');
      assert.equal(keyboardRoot.style.getPropertyValue('--sl-phone-keyboard'), '215px');
      await new Promise(resolve => keyboardWindow.requestAnimationFrame(resolve));
      assert.equal(messages.scrollTop, 700);
      messages.scrollTop = 101;
      viewport.height -= 20;
      viewport.dispatchEvent(new keyboardWindow.Event('resize'));
      await new Promise(resolve => keyboardWindow.requestAnimationFrame(resolve));
      assert.equal(messages.scrollTop, 101);
      input.blur();
      await new Promise(resolve => keyboardWindow.requestAnimationFrame(resolve));
      assert.equal(keyboardRoot.hasAttribute('data-sl-phone-keyboard'), false);
      assert.equal(keyboardRoot.style.getPropertyValue('--sl-phone-viewport-top'), '0px');
    } finally { keyboardWindow.close(); }
    console.log('PASS: phone Chat fits the visible viewport and preserves the scroll position of older messages.');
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
    const chatControl=roomDoc.createElement('button');
    chatControl.setAttribute('data-chat-button','');
    chatControl.innerHTML='<span class="study-chat-button-icon"><svg viewBox="0 0 24 24"></svg></span>';
    const miniControl=roomDoc.createElement('button');
    miniControl.id='slMiniTimerLauncher';
    miniControl.innerHTML='<img alt=""><span>Mini timer</span>';
    roomDoc.body.append(chatControl,miniControl);
    try {
      const today = new Intl.DateTimeFormat('en-CA', {
        timeZone:'Asia/Colombo', year:'numeric', month:'2-digit', day:'2-digit'
      }).format(new Date());
      const monday = new Date(today + 'T00:00:00Z');
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      const weekStart = monday.toISOString().slice(0,10);
      const person = (id, name, todaySeconds, weekSeconds = todaySeconds, date = today) =>
        ({user_id:id,display_name:name,today_seconds:todaySeconds,today_date:date,
          week_seconds:weekSeconds,week_start:date === today ? weekStart : date});
      let roomRows = [person('own','Zoe',7200,12000),person('leader','Maya',14400),
        person('tie','Ishan',7200),person('second','Anu',9000),person('older','Older record',40000,40000,'2020-01-01')];
      let manualEnabled = false;
      const readRoom = table => ({select:() => table === 'study_room_live'
        ? Promise.resolve({data:roomRows})
        : {limit:async () => ({data:[]})}});
      Object.assign(roomWin,{
        STUDYLAB_SUPABASE_URL:'https://studylab.invalid', STUDYLAB_SUPABASE_ANON_KEY:'fixture', supabase:{},
        StudyLabAccount:{
          ready:Promise.resolve(),
          getUser:() => ({id:'own'}),
          getProfile:async () => ({display_name:'Zoe',profile_completed_at:today,school:'Test School',
            phone:'0000000000',exam_year:2027,study_stream:'Physical Science',gender:'female'}),
          client:{
            auth:{getSession:async () => ({data:{session:null}}),onAuthStateChange() {}},
            rpc:async name => {
              if (name === 'studylab_platform_status') return {data:[{feature:'manual_study',enabled:manualEnabled}]};
              if (name === 'studylab_manual_study_history') return {data:{days:[],sessions:[]}};
              assert.ok(['study_room_ensure_profile','study_room_record_visit'].includes(name));
              return {data:true};
            },
            from:readRoom,
            channel:() => ({on(){return this;},subscribe(){}})
          }
        }
      });
      roomWin.eval(readFileSync('assets/js/studylab-avatar-icon.js','utf8'));
      roomWin.eval(roomRuntime);
      roomWin.eval(manualScript);
      const manual = roomDoc.getElementById('slManualOpen');
      const notice = roomDoc.getElementById('slManualMaintenanceNote');
      let noticeScroll;
      notice.scrollIntoView = options => { noticeScroll = options; };
      roomWin.eval(shellScript);
      await new Promise(resolve => setImmediate(resolve));
      const timerPanel=roomDoc.getElementById('timerSection');
      const segments=roomDoc.querySelector('.sl-phone-segments');
      const timerCard=timerPanel.querySelector('.sl-session-column');
      const timeCard=timerCard.nextElementSibling;
      assert.equal(timerCard.firstElementChild,originalTimer);
      assert.equal(roomDoc.getElementById('joinStudy'),originalStart);
      assert.equal(segments.nextElementSibling,roomDoc.querySelector('.room-layout'));
      // Simulate the account-dependent task/report workspace arriving AFTER
      // the phone navigation has already been initialized.
      segments.querySelector('[href="#slStudyWorkspace"]').click();
      assert.equal(segments.querySelector('[aria-current]').textContent,'Tasks');
      assert.equal(roomDoc.querySelector('.sl-phone-section-pending').hidden,false);
      const lateReports=roomDoc.createElement('section');
      lateReports.id='slLocalStudyAnalytics';
      lateReports.innerHTML='<h2>My Study Analytics</h2><section id="slStudyWorkspace"><form id="slTaskForm"><input id="slTaskInput"><button>Add task</button></form></section>';
      const lateTasks=lateReports.querySelector('#slStudyWorkspace');
      const lateInput=lateTasks.querySelector('input');
      lateInput.value='Preserve this task draft';
      const lateProgress=roomDoc.createElement('section');
      lateProgress.id='slStreakPanel';
      lateProgress.innerHTML='<details class="sl-room-collection" data-collection-key="levels"><summary>Level Collection</summary><div class="sl-room-collection-grid"></div></details><details class="sl-room-collection" data-collection-key="achievements"><summary>Achievements</summary><div class="sl-room-collection-grid"></div></details>';
      const roomContent=roomDoc.querySelector('.sl-room-content');
      roomContent.append(lateReports,lateProgress);
      roomWin.dispatchEvent(new roomWin.Event('studylab:study-room-analytics-ready'));
      assert.equal(lateTasks.parentElement,roomContent);
      assert.equal(lateTasks.hasAttribute('data-sl-phone-inactive'),false);
      assert.equal(lateReports.hasAttribute('data-sl-phone-inactive'),true);
      assert.equal(lateProgress.hasAttribute('data-sl-phone-inactive'),true);
      assert.equal(roomDoc.querySelector('.sl-phone-section-pending').hidden,true);
      assert.equal(lateInput.value,'Preserve this task draft');
      segments.querySelector('[href="#slLocalStudyAnalytics"]').click();
      assert.equal(lateReports.hasAttribute('data-sl-phone-inactive'),false);
      assert.equal(lateTasks.hasAttribute('data-sl-phone-inactive'),true);
      segments.querySelector('[href="#slStreakPanel"]').click();
      assert.equal(lateProgress.hasAttribute('data-sl-phone-inactive'),false);
      const levels=lateProgress.querySelector('[data-collection-key="levels"]');
      const awards=lateProgress.querySelector('[data-collection-key="achievements"]');
      assert.equal(lateProgress.querySelectorAll('.sl-phone-collection-all').length,2);
      assert.equal(levels.open,true);
      levels.querySelector('.sl-phone-collection-all').click();
      assert.equal(roomWin.location.hash,'#phone-level-collection');
      assert.equal(lateProgress.dataset.slPhoneCollectionView,'levels');
      assert.equal(segments.querySelector('[aria-current]').textContent,'Progress');
      assert.equal(lateProgress.hasAttribute('data-sl-phone-inactive'),false);
      lateProgress.querySelector('.sl-phone-progress-back').click();
      for(let i=0;i<20&&roomWin.location.hash!=='#slStreakPanel';i++)await new Promise(resolve=>setTimeout(resolve,10));
      assert.equal(roomWin.location.hash,'#slStreakPanel');
      assert.equal(lateProgress.hasAttribute('data-sl-phone-collection-view'),false);
      awards.querySelector('.sl-phone-collection-all').click();
      assert.equal(lateProgress.dataset.slPhoneCollectionView,'achievements');
      roomWin.dispatchEvent(new roomWin.Event('studylab:study-room-analytics-ready'));
      assert.equal(lateProgress.querySelectorAll('.sl-phone-collection-all').length,2);
      segments.querySelector('[href="#timerSection"]').click();
      assert.equal(roomDoc.querySelectorAll('#slTaskForm').length,1);
      assert.deepEqual([...segments.children].map(tab=>tab.textContent),['Timer','Tasks','People','Ranks','Progress','Reports','3A Prep']);
      const preparationTab = segments.querySelector('[href="#slPreparationPanel"]');
      let preparationOpens = 0;
      roomWin.addEventListener('studylab:preparation-open', () => preparationOpens++);
      preparationTab.click();
      assert.equal(segments.querySelector('[aria-current]'),preparationTab);
      assert.equal(roomWin.location.hash,'#slPreparationPanel');
      assert.equal(roomDoc.querySelector('.sl-phone-section-pending').hidden,false);
      const latePreparation = roomDoc.createElement('section');
      latePreparation.id = 'slPreparationPanel';
      const preparationInput = roomDoc.createElement('input');
      preparationInput.value = 'Preserve this preparation draft';
      latePreparation.append(preparationInput);
      roomContent.append(latePreparation);
      roomWin.dispatchEvent(new roomWin.Event('studylab:study-room-analytics-ready'));
      assert.equal(roomDoc.querySelector('.sl-phone-section-pending').hidden,true);
      assert.equal(latePreparation.hasAttribute('data-sl-phone-inactive'),false);
      assert.equal(preparationOpens,1);
      segments.querySelector('[href="#slStudyWorkspace"]').click();
      assert.equal(latePreparation.hasAttribute('data-sl-phone-inactive'),true);
      assert.equal(lateInput.value,'Preserve this task draft');
      preparationTab.click();
      assert.equal(latePreparation.querySelector('input'),preparationInput);
      assert.equal(preparationInput.value,'Preserve this preparation draft');
      assert.equal(preparationOpens,2);
      segments.querySelector('[href="#timerSection"]').click();
      assert.equal(roomDoc.getElementById('sessionPanel'),originalTimer);
      assert.equal(timerPanel.hasAttribute('data-sl-phone-inactive'),false);
      assert.equal(timeCard.querySelector('#slManualOpen'),manual);
      assert.equal(timeCard.nextElementSibling.className,'sl-phone-room-tools');
      assert.deepEqual([...timeCard.nextElementSibling.children],[chatControl,miniControl]);
      assert.match(readFileSync('assets/js/chat.js','utf8'), /M9 10h7m-7 4h4/);
      assert.ok(miniControl.querySelector('svg path'));
      assert.equal(roomDoc.querySelectorAll('#sessionTimer').length,1);
      const people=roomDoc.getElementById('peopleGrid');
      assert.equal(people.parentElement.className,'sl-phone-timer-people');
      assert.equal(roomDoc.querySelectorAll('#phone-attendance .room-stat').length,0);
      assert.equal(roomDoc.querySelector('.sl-phone-timer-people #roomAttendanceTitle').textContent,'Studying now');
      assert.equal(roomDoc.querySelector('.sl-phone-timer-people .room-live').textContent,'Live attendance');
      assert.match(roomDoc.getElementById('todayTotal').textContent,/^Today:/);
      segments.querySelector('[href="#phone-attendance"]').click();
      assert.equal(people.parentElement.id,'phone-attendance');
      segments.querySelector('[href="#timerSection"]').click();
      assert.equal(people.parentElement.className,'sl-phone-timer-people');
      assert.equal(roomDoc.querySelectorAll('#targetHours,#targetMinutes').length,2);
      const legacyRoomTop = roomDoc.querySelector('.room-top');
      assert.ok(!legacyRoomTop || legacyRoomTop.hidden);
      assert.ok(timerCard.previousElementSibling.classList.contains('room-panel-head'));
      assert.ok(timerCard.previousElementSibling.classList.contains('sl-session-head'));
      const ownRank = timerCard.querySelector('.sl-phone-timer-heading .sl-phone-own-daily-rank');
      assert.equal(ownRank.textContent,'Your rank today #4');
      assert.equal(manual.nextElementSibling,notice);
      assert.equal(notice.getAttribute('role'),'status');
      assert.equal(manual.getAttribute('aria-describedby'),notice.id);
      assert.equal(notice.hidden,true);
      manual.click();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(notice.hidden,false);
      assert.equal(notice.textContent,'This service is temporarily disabled.');
      assert.equal(noticeScroll.block,'nearest');
      assert.equal(roomDoc.querySelector('.sl-manual-dialog'),null);

      segments.querySelector('[href="#leaderboardSection"]').click();
      assert.ok(timerPanel.hasAttribute('data-sl-phone-inactive'));
      assert.equal(segments.querySelector('[aria-current]').textContent,'Ranks');
      assert.equal(roomDoc.querySelector('#leaderboardSection .room-rank-link'),null);
      assert.equal(roomDoc.querySelector('#leaderboardSection .sl-phone-rank-summary'),null);
      assert.ok(roomDoc.querySelector('#leaderboardSection .sl-room-rank-controls'));

      const weeklyTab = roomDoc.getElementById('weeklyBoardTab');
      const dailyTab = roomDoc.getElementById('dailyBoardTab');
      weeklyTab.click();
      assert.equal(weeklyTab.getAttribute('aria-pressed'),'true');
      dailyTab.click();
      assert.equal(dailyTab.getAttribute('aria-pressed'),'true');
      assert.equal(roomDoc.querySelector('#leaderboardList [data-user-id="own"] .room-rank-number').textContent,'4');
      segments.querySelector('[href="#timerSection"]').click();
      assert.equal(timerPanel.hasAttribute('data-sl-phone-inactive'),false);
      roomRows = [person('own','Zoe',0,12000),person('older','Older record',40000,40000,'2020-01-01')];
      manualEnabled = true;
      roomWin.dispatchEvent(new roomWin.Event('online'));
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(notice.hidden,true);
      assert.equal(ownRank.textContent,'Your rank today —');
      weeklyTab.click();
      assert.equal(weeklyTab.getAttribute('aria-pressed'),'true');
      assert.equal(roomDoc.querySelector('#leaderboardList [data-user-id="own"] .room-rank-number').textContent,'1');
      console.log('PASS: phone Timer shows the inline missed-time notice and personal daily rank. Ranks switches between daily and weekly leaderboard views.');
      console.log('PASS: original Study Room timer, mini timer, Chat and manual controls follow the phone card order and route state.');
    } finally {roomWin.close();}

    const guestDom=fixture({ua:iphone,width:390,height:844,touch:true,hash:'#phone-room:timerSection'});
    const guestWindow=guestDom.window;
    let guest=null, profile=null, gatewayOpens=0;
    guestWindow.StudyLabAccount={
      startup:Promise.resolve(false),
      ready:new Promise(()=>{}),
      getUser:()=>guest,
      getProfile:async()=>profile
    };
    guestWindow.StudyLabAuthGateway={open(){gatewayOpens++;}};
    const settle=()=>new Promise(resolve=>setTimeout(resolve,10));
    try{
      guestWindow.eval(shellScript);
      const fallback=guestWindow.document.querySelector('.sl-phone-room-fallback');
      const [signIn,complete]=fallback.querySelectorAll('button');
      await settle();
      assert.equal(fallback.hidden,false);
      assert.equal(signIn.hidden,false);
      assert.equal(complete.hidden,true);
      signIn.click();
      assert.equal(gatewayOpens,1);
      guest={id:'guest-fixture',is_anonymous:true};
      guestWindow.dispatchEvent(new guestWindow.Event('studylab-home-entered'));
      await settle();
      assert.equal(fallback.hidden,false);
      assert.equal(signIn.hidden,true);
      assert.equal(complete.hidden,false);
      assert.equal(guestWindow.document.querySelector('iframe.sl-phone-room-frame'),null);
      complete.click();
      await settle();
      assert.match(guestWindow.document.querySelector('iframe.sl-phone-room-frame').src,/completeProfile=1.*phoneEmbed=1#timerSection$/);
    }finally{guestWindow.close();}

    const returningDom=fixture({ua:iphone,width:390,height:844,touch:true,hash:'#phone-room:leaderboardSection'});
    const returningWindow=returningDom.window;
    returningWindow.StudyLabAccount={
      startup:Promise.resolve(true),
      getUser:()=>({id:'completed-guest-fixture',is_anonymous:true}),
      getProfile:async()=>({profile_completed_at:'2026-12-03T04:30:00Z'})
    };
    try{
      returningWindow.eval(shellScript);
      await settle();
      assert.match(returningWindow.document.querySelector('iframe.sl-phone-room-frame').src,/phoneEmbed=1#leaderboardSection$/);
      assert.equal(returningWindow.document.querySelector('.sl-phone-room-fallback').hidden,true);
      console.log('PASS: signed-out and Guest Room entry use the offline account and profile fixtures.');
    }finally{returningWindow.close();}

  } finally { dom.window.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
