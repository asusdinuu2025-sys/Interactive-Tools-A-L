const { JSDOM } = require("jsdom");
const fs = require("fs");
const assert = require("assert/strict");
const root = process.cwd(),
  read = (p) => fs.readFileSync(p, "utf8"),
  wait = () => new Promise((r) => setTimeout(r, 40));
async function setup(admin = true, options = {}) {
  const dom = new JSDOM(read("admin.html"), {
    url: "https://preview.example/admin.html",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  if (options.previewData !== undefined) {
    w.localStorage.setItem("studylab-admin-preview-v1", options.previewData);
  }
  if (options.themeMode) w.localStorage.setItem("studylab-room-mode-v1", options.themeMode);
  w.matchMedia = () => ({ matches: options.prefersDark !== false, addEventListener() {} });
  w.confirm = () => true;
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  let calls = [];
  w.supabase = {
    createClient: () => ({
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: "24e78cd0-4565-407a-96f7-9cfde083f6d2",
              created_at: "2026-01-01",
            },
          },
        }),
      },
      rpc: async (name, args) => {
        calls.push(name);
        if (name === "studylab_platform_status") return { data: options.platformSettings || [] };
        if (name === "studylab_admin_set_feature" && options.writeFeature) return options.writeFeature(args);
        if (name === "studylab_admin_readonly_stats_v1")
          return options.liveStats
            ? { data: options.liveStats }
            : { data: null, error: { message: "Live preview RPC not installed in mock" } };
        if (name === "studylab_admin_readonly_users_v1" ||
            name === "studylab_admin_users")
          return { data: options.liveUsers || { rows: [], total: 0 } };
        if (name === "studylab_admin_content_list" ||
            name === "studylab_admin_activity")
          return { data: [] };
        return { data: admin };
      },
      functions: {
        invoke: async (name, opts) => {
          calls.push(name);
          return { data: { ok: true, banned: Number(opts?.body?.hours) !== 0 } };
        },
      },
      from: () => {
        throw Error("Unexpected remote write/read in preview");
      },
    }),
  };
  w.fetch = async () => ({
    ok: true,
    json: async () => JSON.parse(read("assets/data/admin-content-seed.json")),
  });
  for (const f of [
    "studylab-admin-config",
    "studylab-admin-api",
    "studylab-phone-publishing",
    "studylab-popup-format",
    "studylab-admin",
  ]) {
    w.eval(read("assets/js/" + f + ".js"));
    if (f === "studylab-admin-config" && options.connected)
      w.StudyLabAdminConfig = Object.freeze({ mode: "connected" });
    if (f === "studylab-admin-config" && options.live)
      w.StudyLabAdminConfig = Object.freeze({ mode: "live" });
    if (f === "studylab-admin-api" && options.failOverview) {
      w.StudyLabAdminAPI = Object.freeze({
        ...w.StudyLabAdminAPI,
        content: async () => { throw new Error("Test overview request failed"); },
      });
    }
  }
  await wait();
  return { dom, w, calls };
}
(async () => {
  let { dom, w, calls } = await setup();
  assert.equal(w.document.querySelector("#sladmin-workspace").hidden, false);
  assert.equal(w.document.querySelectorAll(".sladmin-stats .sladmin-card").length, 4);
  assert.equal(w.document.querySelectorAll(".sladmin-quick-icon").length,6);
  assert.equal(w.document.querySelector("#sladmin-mode").hidden,false,
    "Preview-only mode must stay visible so admins don't mistake local messages for live publishing");
  assert.match(w.document.querySelector("#sladmin-mode").textContent,/Preview workspace/);
  const adminTab = name => [...w.document.querySelectorAll('#sladmin-tabs button')].find(node => node.textContent === name);
  const deviceTab = name => [...w.document.querySelectorAll('.sladmin-device-scope button')].find(node => node.textContent === name);
  const originalContent = await w.StudyLabAdminAPI.content();
  w.StudyLabAdminGrowth = {campaigns(host) { host.append(w.document.createTextNode('Shared ads controls')); }};
  for (const category of ['Content','Sections']) {
    adminTab(category).click();
    await wait();
    assert.equal(deviceTab('PC & tablet').getAttribute('aria-pressed'), 'true');
    deviceTab('Mobile phones').click();
    await wait();
    const form = w.document.querySelector('.sladmin-phone-settings');
    assert.ok(form, 'Missing phone editor for ' + category);
    const firstInput = form.querySelector('input');
    if (firstInput.type === 'checkbox') firstInput.checked = !firstInput.checked;
    else firstInput.value = 'Begin a focused session';
    const setValue = (host, label, value) => {
      const field = [...host.querySelectorAll('label')].find(item => item.childNodes[0].textContent === label);
      field.querySelector('input,select').value = value;
    };
    if (category === 'Content') {
      [...form.querySelectorAll('button')].find(button=>button.textContent==='Add resource card').click();
      const card = form.querySelector('fieldset');
      setValue(card,'Card title','Phone Physics guide');
      setValue(card,'Destination','/physics.html');
      setValue(card,'Show in','physics');
    }
    if (category === 'Sections') setValue(form,'Quick tools · Display order','1');
    form.dispatchEvent(new w.Event('submit', {cancelable:true,bubbles:true}));
    await wait();
    assert.match(form.querySelector('[role="status"]').textContent, /Saved in your mobile preview/);
    deviceTab('PC & tablet').click();
    await wait();
    assert.equal(w.document.querySelector('.sladmin-phone-settings'), null);
  }
  adminTab('StudyLab Ads').click();
  await wait();
  assert.match(w.document.querySelector('#sladmin-workspace').textContent, /Shared ads controls/);
  assert.equal(w.document.querySelector('.sladmin-device-scope'), null);
  assert.equal(w.document.querySelector('.sladmin-phone-settings'), null);
  const mobileRows = await w.StudyLabAdminAPI.content('phone');
  assert.equal(mobileRows.length, 2);
  const settings = key => mobileRows.find(row=>row.id.endsWith('-'+key)).draft.phone_settings;
  assert.equal(settings('content').resources[0].subject,'physics');
  assert.equal(settings('sections').quickToolsOrder,1);
  assert.equal(settings('sections').announcementsOrder,10);
  assert.deepEqual(await w.StudyLabAdminAPI.content(), originalContent);
  assert.ok(!calls.includes('studylab_admin_action_v2'), 'Local preview must not publish phone settings to Supabase');
  assert.equal(w.document.querySelectorAll('#sladmin-tabs button').length, 16);
  dom.window.close();
  ({ dom, w, calls } = await setup());
  // Pop-up markdown is rendered as DOM nodes, never unsanitized HTML.
  const rich = w.document.createElement("p");
  w.StudyLabPopupFormat.render(rich,
    "**Bold** and __underlined__, *italic*, ~~deleted~~, `code`. <script>bad()</script>");
  assert.equal(rich.querySelector("strong")?.textContent,"Bold");
  assert.equal(rich.querySelector("u")?.textContent,"underlined");
  assert.equal(rich.querySelector("em")?.textContent,"italic");
  assert.equal(rich.querySelector("s")?.textContent,"deleted");
  assert.equal(rich.querySelector("code")?.textContent,"code");
  assert.equal(rich.querySelectorAll("script,img").length,0);
  assert.match(rich.textContent,/<script>bad\(\)<\/script>/);
  // Hover pauses the actual dismiss timer, rather than only its progress bar.
  const timed = w.document.createElement("aside");
  w.document.body.append(timed);
  let dismissed = false;
  const stop = w.StudyLabPopupFormat.armTimer(timed,70,()=>{dismissed=true;});
  timed.dispatchEvent(new w.Event("pointerenter"));
  await new Promise(resolve => setTimeout(resolve,95));
  assert.equal(dismissed,false,"Hover must prevent the pop-up from closing");
  assert.ok(timed.classList.contains("slpopup-paused"));
  timed.dispatchEvent(new w.Event("pointerleave"));
  await new Promise(resolve => setTimeout(resolve,100));
  assert.equal(dismissed,true,"Countdown should resume with remaining time");
  stop();
  timed.remove();
  // Simulate a generic cosmetic ad-block rule. The Admin Dashboard should
  // not have ad-looking IDs or classes, and must remain visible.
  const cosmetic = w.document.createElement("style");
  cosmetic.textContent = '[id^="ad-"], [class^="ad-"], [class*=" ad-"] { display: none !important; }';
  w.document.head.appendChild(cosmetic);
  assert.equal(w.document.querySelectorAll('[id^="ad-"], [class^="ad-"], [class*=" ad-"]').length, 0);
  assert.notEqual(w.getComputedStyle(w.document.querySelector("#sladmin-content")).display, "none");
  assert.notEqual(w.getComputedStyle(w.document.querySelector("#sladmin-tabs")).display, "none");
  assert.equal(w.document.querySelectorAll(".sladmin-stats .sladmin-card").length, 4);
  const click = (text) =>
    [...w.document.querySelectorAll("button")]
      .find((b) => b.textContent === text)
      .click();
  const sections = w.document.querySelector("#sladmin-section-toggle");
  sections.click();
  assert.equal(sections.getAttribute("aria-expanded"), "true");
  w.eval(read("assets/js/studylab-admin-growth.js"));
  click("Platform Management");
  await wait();
  assert.equal(sections.getAttribute("aria-expanded"), "false");
  const cardSwitches = () => [...w.document.querySelectorAll('button[role="switch"]')];
  assert.deepEqual(cardSwitches().map(button => button.getAttribute("aria-label")),
    ["A/L Countdown", "Live Study Room", "Live Now", "StudyLab is Growing"]);
  assert.ok(cardSwitches().every(button => button.getAttribute("aria-checked") === "true"));
  w.prompt = () => assert.fail("Visibility switches do not prompt for a maintenance message");
  cardSwitches()[3].click();
  await wait();
  assert.deepEqual(cardSwitches().map(button => button.getAttribute("aria-checked")),
    ["true", "true", "true", "false"]);
  assert.ok([...w.document.querySelectorAll('[role="status"]')]
    .some(status => status.textContent === "Operational · Changes stay in this preview"));
  click("Overview");
  click("Platform Management");
  await wait();
  assert.equal(cardSwitches()[3].getAttribute("aria-checked"), "false");
  assert.equal(JSON.parse(w.localStorage.getItem("studylab-admin-preview-v1"))
    .platformFeatures.find(setting => setting.feature === "home_student_growth").enabled, false);
  cardSwitches()[3].click();
  await wait();
  w.prompt = () => "Back soon";
  click("Disable");
  await wait();
  const featureSettings = await w.StudyLabAdminAPI.platformStatus();
  assert.equal(featureSettings.find(setting => setting.feature === "chat").message, "Back soon");
  assert.equal(featureSettings.find(setting => setting.feature === "social").enabled, true);
  assert.ok(!calls.includes("studylab_admin_set_feature"));
  click("Enable");
  await wait();
  assert.ok((await w.StudyLabAdminAPI.platformStatus()).every(setting => setting.enabled));
  for (const [label, feature, other] of [
    ["Welcome sign-in prompt", "entry_account_prompt", "entry_profile_prompt"],
    ["Home profile completion prompt", "entry_profile_prompt", "entry_account_prompt"]
  ]) {
    w.document.querySelector('[aria-label="Disable ' + label + '"]').click();
    await wait();
    const settings = await w.StudyLabAdminAPI.platformStatus();
    assert.equal(settings.find(s => s.feature === feature).enabled, false);
    assert.equal(settings.find(s => s.feature === other).enabled, true);
    w.document.querySelector('[aria-label="Enable ' + label + '"]').click();
    await wait();
  }
  const manualAction=()=>w.document.querySelector('[aria-label$="Add Missed Study Time"]');assert.ok(manualAction());manualAction().click();await wait();assert.equal((await w.StudyLabAdminAPI.platformStatus()).find(s=>s.feature==="manual_study").enabled,false);assert.equal((await w.StudyLabAdminAPI.platformStatus()).find(s=>s.feature==="chat").enabled,true);manualAction().click();await wait();assert.equal((await w.StudyLabAdminAPI.platformStatus()).find(s=>s.feature==="manual_study").enabled,true);assert.ok(!calls.includes("studylab_admin_set_feature"));
  click("Content");
  await wait();
  assert.ok(w.document.querySelectorAll(".sladmin-row").length > 100);
  click("+ New card");
  await wait();
  const f = w.document.querySelector("#sladmin-form");
  f.elements.title.value = "Safe <script>title</script>";
  f.elements.url.value = "https://example.org/resource";
  f.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.match(
    w.document.querySelector("#sladmin-save-state").textContent,
    /Unsaved/,
  );
  f.dispatchEvent(
    new w.SubmitEvent("submit", {
      bubbles: true,
      cancelable: true,
      submitter: [...f.querySelectorAll("button")].find(
        (b) => b.value === "publish",
      ),
    }),
  );
  await wait();
  let state = JSON.parse(w.localStorage.getItem("studylab-admin-preview-v1"));
  assert.equal(state.published.length, 1);
  assert.equal(state.published[0].title, "Safe <script>title</script>");
  assert.equal(w.document.querySelectorAll(".sladmin-row script").length, 0);
  click("Sections");
  await wait();
  click("+ New section");
  await wait();
  const sectionEditor=w.document.querySelector("#sladmin-form");
  assert.ok(sectionEditor.elements.kicker,"Custom sections need a small-heading field");
  assert.ok(sectionEditor.elements.layout,"Sections must retain the grid/list toggle");
  assert.equal(sectionEditor.elements.page,undefined,
    "New sections always belong to Home; no redundant Page dropdown");
  assert.deepEqual([...sectionEditor.elements.layout.options].map(o=>o.value),["cards","list"]);
  w.document.querySelector("#sladmin-editor").close();
  click("Content");
  await wait();
  assert.equal(w.document.querySelector("#sladmin-mode").hidden,false,
    "Preview status remains visible after editing or publishing local drafts");
  click("Pop-up Messages");
  await wait();
  click("+ New pop-up");
  const popupForm = w.document.querySelector(".sladmin-popup-dialog form");
  assert.ok(popupForm, "New popup editor is present");
  popupForm.querySelector('[name="title"]').value="Hello";
  popupForm.querySelector('[name="message"]').value="**Welcome** __student__";
  popupForm.querySelector('button').disabled = false;
  [...popupForm.querySelectorAll("button")].find(b=>b.textContent==="Preview").click();
  assert.equal(w.document.querySelector(".slpopup-toast .slpopup-message strong")?.textContent,"Welcome");
  assert.equal(w.document.querySelector(".slpopup-toast .slpopup-message u")?.textContent,"student");
  w.document.querySelector(".slpopup-toast .slpopup-close").click();
  assert.equal(popupForm.querySelector('[name="link_label"]').value,"View");
  assert.equal(popupForm.querySelector('[name="link_label"]').maxLength,20);
  const expirySelect=popupForm.querySelector('[name="expiry_period"]');
  assert.ok(expirySelect,"Admin popup must have an expiry selector");
  assert.deepEqual([...expirySelect.options].map(x=>x.value),
    ["24h","7d","1m","3m","6m","9m","1y"]);
  assert.equal(expirySelect.value,"24h","Existing messages preserve 24-hour default");
  const audience=popupForm.querySelector('[name="audience"]');
  assert.deepEqual([...audience.options].map(o=>o.value),["all","registered","guests","free","plus","paid","granted","selected"]);
  assert.equal(audience.value,"all");
  audience.value="selected";audience.dispatchEvent(new w.Event("change"));
  await wait();
  assert.equal(popupForm.querySelector(".sladmin-popup-recipient-picker").hidden,false);
  const recipient=popupForm.querySelector("[data-recipient-id]");
  assert.ok(recipient,"Registered recipient search must return a selectable preview account");
  recipient.click();
  assert.match(popupForm.querySelector(".sladmin-popup-recipient-selected").textContent,/1 selected/);
  audience.value="all";audience.dispatchEvent(new w.Event("change"));
  assert.equal(popupForm.querySelector(".sladmin-popup-recipient-picker").hidden,true);
  expirySelect.value="6m";
  assert.equal(expirySelect.value,"6m");
  popupForm.querySelector('button[aria-label="Close pop-up editor"]').click();
  click("Admins");
  await wait();
  assert.equal([...w.document.querySelectorAll(".sladmin-row-actions button")]
    .filter(b=>/^(?:Ban|Unban) user$/i.test(b.textContent)).length,0,
    "The Admins tab must not offer Ban buttons");
  click("Users");
  await wait();
  assert.equal(w.document.querySelectorAll(".sladmin-row").length, 5);
  assert.ok([...w.document.querySelectorAll(".sladmin-row-actions button")]
    .some(b=>/^Ban user$/i.test(b.textContent)),
    "User moderation remains accessible in the Users tab");
  click("Give blue badge");
  await wait();
  assert.ok(
    JSON.parse(w.localStorage.getItem("studylab-admin-preview-v1")).activity
      .length >= 2,
  );
  assert.equal(calls[0],"studylab_social_is_admin");
  assert(calls.includes("studylab_admin_readonly_stats_v1"));
  assert(calls.includes("studylab_admin_activity"),
    "Authorized previews must fetch live audit history read-only");
  const api = w.StudyLabAdminAPI;
  const normalized = api.validate({
    ...state.published[0], url:"studylablk.netlify.app", button_label:"Try"
  });
  assert.equal(normalized.url,"https://studylablk.netlify.app");
  assert.equal(normalized.button_label,"Try");
  const sampleSection={id:"custom-section-new",kind:"section",title:"Example",page:"index.html",
    order:100,description:"Example section",image:"",hidden:false,kicker:"STUDY TOOLS",layout:"list"};
  assert.equal(api.validate({...sampleSection}).kicker,"STUDY TOOLS");
  assert.throws(()=>api.validate({...sampleSection,kicker:"X".repeat(49)}),/kicker/);
  assert.equal(api.validate({...state.published[0],eyebrow:"STUDY UTILITIES",
    emoji:"📚"}).eyebrow,"STUDY UTILITIES");
  assert.throws(()=>api.validate({...state.published[0],eyebrow:"X".repeat(41)}),/eyebrow/);
  assert.throws(() => api.validate({
    ...state.published[0],button_label:"A".repeat(23)
  }),/Button label/);
  click("Activity");
  await wait();
  assert.ok([...w.document.querySelectorAll("#sladmin-content button")]
    .some(b=>b.textContent==="Clear preview history"));
  assert.ok([...w.document.querySelectorAll("#sladmin-content button")]
    .some(b=>b.textContent==="Undo" && b.disabled));
  const clearResult = await api.history("clear_all");
  assert.ok(clearResult.cleared>=2);
  assert.equal((await api.activity()).length,0);
  click("Content");
  await wait();
  assert.throws(
    () => api.validate({ ...state.published[0], url: "javascript:alert(1)" }),
    /not supported|Only normal HTTP or HTTPS/,
  );
  assert.throws(
    () => api.validate({ ...state.published[0], url: "//evil.example" }),
    /valid HTTPS|ordinary website link|site-relative path/,
  );
  assert.throws(
    () =>
      api.validate({
        ...state.published[0],
        url: "https://user:pass@example.org",
      }),
    /not supported|Only normal HTTP or HTTPS/,
  );
  // New preview actions only mutate local state.
  const temp = { ...state.published[0], id: "custom-deletable-test",
    title: "Discard me", page: "maths.html" };
  await api.save(temp,0,"publish");
  await api.deleteContent({ id:temp.id, draft:temp,revision:1,builtin:false });
  assert.equal(JSON.parse(w.localStorage.getItem("studylab-admin-preview-v1"))
    .published.some(x=>x.id===temp.id),false);
  await api.popupSet("create", {
    title:"Hello StudyLab",message:"One-time notice",variant:"info",
    placement:"top-right",display_seconds:8,link:"",
    starts_at:new Date().toISOString(),
  });
  assert.equal((await api.popups()).length,1);
  await api.popupSet("create", {
    title:"Longer announcement",message:"Extended expiry preview",variant:"important",
    placement:"top-right",display_seconds:8,expiry_period:"1y",link:"",
    starts_at:new Date().toISOString(),
  });
  const longPopup=(await api.popups()).find(x=>x.title==="Longer announcement");
  assert.equal(longPopup.expiry_period,"1y");
  assert(Date.parse(longPopup.expires_at)-Date.parse(longPopup.starts_at)>360*86400000);
  const sample = JSON.parse(w.localStorage.getItem("studylab-admin-preview-v1")).users[2];
  await api.banUser(sample.id,24,"Test moderation");
  assert.equal(JSON.parse(w.localStorage.getItem("studylab-admin-preview-v1"))
    .users.find(x=>x.id===sample.id).banned,true);
  dom.window.close();
  // Live accounts and site metrics must be visible to admins but read-only.
  ({ dom, w, calls } = await setup(true, {
    liveStats: { profiles: 575, registered: 14, guests: 561, admins: 3, social_posts: 32, reports: 2 },
    liveUsers: { rows: [
      { id: "11111111-1111-4111-8111-111111111111", display_name: "Real Student",
        username: "realstudent", admin: false, verified: false, guest: false,
        created_at: "2026-11-01T00:00:00Z" },
    ], total: 575 },
  }));
  assert.equal(w.StudyLabAdminAPI.readonlyLive, true);
  assert.deepEqual([...w.document.querySelectorAll(".sladmin-stats .sladmin-stat")]
    .map(x => x.textContent), ["575","3","14","32"]);
  assert.match(w.document.querySelector("#sladmin-mode").textContent,
    /real StudyLab profiles/i);
  assert.ok(calls.includes("studylab_admin_readonly_users_v1"));
  [...w.document.querySelectorAll("#sladmin-tabs button")].find(button => button.textContent === "Users").click();
  await wait();
  assert.match(w.document.querySelector(".sladmin-row").textContent, /Real Student/);
  assert.equal([...w.document.querySelectorAll(".sladmin-row-actions button")]
    .filter(b => /badge|admin/i.test(b.textContent)).every(b => b.disabled), true);
  await assert.rejects(
    w.StudyLabAdminAPI.setUser("11111111-1111-4111-8111-111111111111", "admin", true),
    /read-only/,
  );
  dom.window.close();
  // PR #102 connected mode must use REAL server-side admin RPCs, not local
  // state, and must let registered users be managed by authenticated admins.
  ({ dom, w, calls } = await setup(true, {
    connected: true,
    liveStats: { profiles: 575, registered: 14, guests: 561,
                 admins: 3, social_posts: 32, reports: 2 },
    liveUsers: { rows: [
      { id: "11111111-1111-4111-8111-111111111111", display_name: "Registered",
        username: "registered", admin: false, verified: false, guest: false,
        created_at: "2026-11-01T00:00:00Z" }
    ], total: 14 },
  }));
  assert.equal(w.StudyLabAdminAPI.connectedPreview, true);
  assert.equal(w.StudyLabAdminAPI.preview, false);
  assert.equal(w.document.querySelector("#sladmin-mode").hidden,false,
    "The connected Admin preview must clearly warn that edits modify live Supabase");
  assert.match(w.document.querySelector("#sladmin-mode").textContent,
    /real StudyLab database/);
  assert.ok(calls.includes("studylab_admin_users"));
  assert.ok(calls.includes("studylab_admin_content_list"));
  [...w.document.querySelectorAll("#sladmin-tabs button")].find(button => button.textContent === "Users").click();
  await wait();
  const registeredButtons = [...w.document.querySelectorAll(".sladmin-row-actions button")];
  assert.equal(registeredButtons.filter(b=>/badge|admin/i.test(b.textContent))
    .every(b=>!b.disabled), true);
  await w.StudyLabAdminAPI.setUser("11111111-1111-4111-8111-111111111111","verified",true);
  assert.ok(calls.includes("studylab_admin_action_v2"));
  await w.StudyLabAdminAPI.banUser(
    "11111111-1111-4111-8111-111111111111",24,"Test review");
  assert.ok(calls.includes("studylab-admin-ban"));
  assert.ok([...w.document.querySelectorAll("#sladmin-tabs button")]
    .some(x=>x.textContent==="Pop-up Messages"));
  assert.equal(w.localStorage.getItem("studylab-admin-preview-v1"), null,
    "Connected mode must not create local sample-user data");
  dom.window.close();
  // An older database keeps its dashboard cards visible and its missing switches disabled.
  const platformSettings = ["chat", "social", "manual_study"].map(feature => ({feature, enabled: true}));
  const openVisibility = async () => {
    w.eval(read("assets/js/studylab-admin-growth.js"));
    click("Platform Management");
    await wait();
  };
  ({ dom, w, calls } = await setup(true, { connected: true, platformSettings }));
  await openVisibility();
  assert.equal(cardSwitches().length, 4);
  assert.ok(cardSwitches().every(button => button.disabled && button.textContent === "Shown"));
  assert.match(cardSwitches()[0].closest("section").textContent, /database migration/);
  await assert.rejects(w.StudyLabAdminAPI.setPlatformFeature("home_countdown", false, ""), /live dashboard/);
  assert.ok(!calls.includes("studylab_admin_set_feature"));
  dom.window.close();

  // Live admin updates wait for the server, and reloading fetches the persisted setting.
  platformSettings.push(...["home_countdown", "home_study_room", "home_live_now", "home_student_growth"]
    .map(feature => ({feature, enabled: true})));
  let failWrite = true;
  const writeFeature = args => {
    assert.deepEqual({ ...args }, {p_feature: "home_countdown", p_enabled: false, p_message: ""});
    if (failWrite) return {error: {message: "Could not save card"}};
    platformSettings.find(setting => setting.feature === args.p_feature).enabled = args.p_enabled;
    return {data: null};
  };
  const liveOptions = { live: true, platformSettings, writeFeature };
  ({ dom, w } = await setup(true, liveOptions));
  await openVisibility();
  cardSwitches()[0].click();
  await wait();
  assert.equal(cardSwitches()[0].getAttribute("aria-checked"), "true");
  assert.match(cardSwitches()[0].closest("section").textContent, /Could not save card/);
  failWrite = false;
  cardSwitches()[0].click();
  await wait();
  assert.equal(cardSwitches()[0].getAttribute("aria-checked"), "false");
  dom.window.close();
  ({ dom, w } = await setup(true, liveOptions));
  await openVisibility();
  assert.deepEqual(cardSwitches().map(button => button.getAttribute("aria-checked")),
    ["false", "true", "true", "true"]);
  dom.window.close();

  // A corrupted or older per-device preview schema must not produce a blank dashboard.
  ({ dom, w } = await setup(true, {
    previewData: JSON.stringify({
      owner: "24e78cd0-4565-407a-96f7-9cfde083f6d2",
      content: null, users: null, activity: null, published: null, media: null,
    }),
    themeMode: "system",
    prefersDark: false,
  }));
  assert.equal(w.document.querySelectorAll(".sladmin-stats .sladmin-card").length, 4);
  assert.equal(w.document.documentElement.dataset.theme, "light");
  assert.equal(w.document.documentElement.dataset.themeMode, "system");
  assert.equal(JSON.parse(w.localStorage.getItem("studylab-admin-preview-v1")).users.length, 5);
  w.document.querySelector("#sladmin-theme").click();
  assert.equal(w.document.documentElement.dataset.theme, "dark");
  assert.equal(w.localStorage.getItem("studylab-room-mode-v1"), "dark");
  dom.window.close();
  // Recent activity is a daily Colombo-time panel, NOT the full audit log.
  const nowStamp = new Date().toISOString();
  const yesterdayStamp = new Date(Date.now()-86400000).toISOString();
  ({dom,w} = await setup(true, {
    previewData: JSON.stringify({
      owner:"24e78cd0-4565-407a-96f7-9cfde083f6d2",
      activity:[
        {id:"old",action:"Yesterday action",target:"not today",created_at:yesterdayStamp},
        {id:"new",action:"Today's action",target:"visible",created_at:nowStamp},
      ],
    }),
  }));
  const todayPanel = w.document.querySelector(".sladmin-overview-grid").textContent;
  assert.match(todayPanel,/Today's action/);
  assert.doesNotMatch(todayPanel,/Yesterday action/);
  dom.window.close();
  // The admin CMS may move/reorder extra sections after page load.
  // More belongs after the final built-in panel, before custom sections.
  const cmsDom = new JSDOM(`<main>
    <section class="sl-home-section" id="free-lesson-packs" data-cms-id="free-lesson-packs" data-cms-order="70">
      <h2>Free Lesson Packs</h2><p>Lessons</p></section>
    <div id="more-learning-resources" class="sl-home-more-anchor"></div>
    </main>`,{
      url:"https://preview.example/index.html",runScripts:"outside-only",
      pretendToBeVisual:true
    });
  const cmsWindow = cmsDom.window;
  if (!cmsWindow.CSS) cmsWindow.CSS = {};
  cmsWindow.CSS.escape = value=>String(value);
  cmsWindow.StudyLabAdminConfig = {mode:"preview"};
  cmsWindow.StudyLabAccount = {
    startup:Promise.resolve(),
    client:{
      auth:{getUser:async()=>({data:{user:{id:"24e78cd0-4565-407a-96f7-9cfde083f6d2"}}})},
      rpc:async()=>({data:true}),
      from(table){
        assert.equal(table,"studylab_site_content");
        return {select(){
          return {eq(){return {limit:async()=>({data:[],error:null})}}};
        }};
      }
    }
  };
  cmsWindow.localStorage.setItem("studylab-admin-preview-v1",JSON.stringify({
    owner:"24e78cd0-4565-407a-96f7-9cfde083f6d2",
    published:[{
      id:"custom-cms-test",kind:"section",page:"index.html",
      title:"Test",description:"Admin section",order:100,
      layout:"cards",hidden:false
    },{id:'studylab-phone-settings-content', kind:'card', page:'index.html', hidden:true, order:0,
      title:'Phone', url:'/#home-overview', phone_settings:{startLabel:'Phone start'}}]
  }));
  cmsWindow.eval(read("assets/js/studylab-content.js"));
  await wait();
  const free = cmsWindow.document.getElementById("free-lesson-packs");
  const more = cmsWindow.document.getElementById("more-learning-resources");
  const custom = cmsWindow.document.getElementById("custom-cms-test");
  assert.ok(custom,"Admin custom section should render");
  assert.equal(cmsWindow.document.querySelector('[data-cms-id="studylab-phone-settings-content"]'), null);
  assert.equal(free.nextElementSibling,more,"More anchor stays immediately after Lessons");
  assert.equal(more.nextElementSibling,custom,"More scroll reveals the added section");
  cmsDom.window.close();
  const phoneDom = new JSDOM(read('index.html'), {
    url:'https://preview.example/#home-overview', runScripts:'outside-only', pretendToBeVisual:true
  });
  const phone = phoneDom.window;
  const phoneDocument = phone.document;
  phoneDocument.documentElement.dataset.slPhone = 'true';
  phone.matchMedia = () => ({matches:true});
  phone.scrollTo = () => {};
  phone.fetch = async url => {
    assert.match(String(url), /id=in\.\(studylab-phone-settings-content,studylab-phone-settings-sections\)/);
    return {ok:true,json:async()=>[
      {payload:{id:'custom-cms-test',kind:'section',page:'index.html',title:'PC only'}},
      {payload:{id:'studylab-phone-settings-content',phone_settings:{startLabel:'Begin phone study',learningTitle:'Phone library',learningLinkLabel:'Mobile revision',learningLink:'/study-tools.html',resources:[{title:'Phone Physics guide',href:'/physics.html',subject:'physics'}]}}},
      {payload:{id:'studylab-phone-settings-sections',phone_settings:{dashboardOpen:false,rankings:false,quickToolsOrder:1,quickToolsTitle:'Phone quick tools'}}},
      {payload:{id:'studylab-phone-settings-ads',phone_settings:{slides:[{title:'Phone promotion',href:'/#learn',sponsored:true},{title:'Future phone news',href:'/#learn',starts:'2099-01-01T00:00:00Z'}]}}}
    ]};
  };
  const readDate = {starts_at:'2026-01-03T00:00:00Z', published:true, target_path:'/#past-papers', art_key:'none'};
  const announcements = [
    {...readDate, id:'official', kind:'announcement', title:'Shared announcement', display_mode:'image',
      design:{layout:'clean-image',media_url:'https://zpvatyxdbshjuqgtexzw.supabase.co/storage/v1/object/public/studylab-admin-media/uploads/banner.webp'}},
    {...readDate, id:'expired', title:'Expired announcement', ends_at:'2026-01-04T00:00:00Z'},
    {...readDate, id:'scheduled', title:'Scheduled announcement', starts_at:'2099-01-01T00:00:00Z'}
  ];
  const sponsor = {...readDate,id:'sponsored-6',kind:'paid-sponsor',title:'Shared sponsor',starts_at:'2026-01-02T00:00:00Z',ends_at:'2099-01-01T00:00:00Z'};
  const sharedClient = {
    from(table) {
      assert.equal(table,'studylab_announcements');
      return {
        select() { return this; }, eq() { return this; }, lte() { return this; }, order() { return this; },
        async limit() { return { data:announcements, error:null }; }
      };
    }
  };
  const desktopBannerDom = new JSDOM(read('index.html'), {
    url:'https://preview.example/#home-overview', runScripts:'outside-only'
  });
  function loadSharedBanners(win) {
    win.matchMedia = () => ({matches:true});
    win.StudyLabAccount = {client:sharedClient};
    win.StudyLabSponsored = {banners:async () => [sponsor], track() {}};
    const loaded = new Promise(resolve => win.document.addEventListener('studylab:announcements-ready',resolve,{once:true}));
    win.eval(read('assets/js/studylab-announcements.js'));
    return loaded;
  }
  for (const file of ['studylab-avatar-icon','studylab-phone-publishing','studylab-phone-learn','studylab-phone','studylab-content'])
    phone.eval(read('assets/js/' + file + '.js'));
  await phone.StudyLabContentReady;
  await Promise.all([loadSharedBanners(phone),loadSharedBanners(desktopBannerDom.window)]);
  assert.equal(phoneDocument.querySelector('[data-sl-phone-start]').textContent,'Begin phone study');
  assert.equal(phoneDocument.querySelector('#live-study-room').hasAttribute('data-sl-phone-unpublished'),true);
  assert.equal(phoneDocument.querySelector('.sl-phone-dashboard').open,false);
  const phoneTools = phoneDocument.querySelector('.sl-phone-quick-tools');
  assert.equal(phoneTools.previousElementSibling.className,'sl-phone-home-hero-group');
  assert.match(phoneTools.querySelector('h2').textContent,/Phone quick tools/);
  const slideLabels = doc => [...doc.querySelectorAll('[data-discovery-dots] button')].map(node=>node.getAttribute('aria-label'));
  assert.deepEqual(slideLabels(phoneDocument),['Show slide 1: Shared announcement','Show slide 2: Shared sponsor']);
  assert.deepEqual(slideLabels(phoneDocument),slideLabels(desktopBannerDom.window.document));
  assert.equal(phoneDocument.querySelector('.sl-discovery-custom-image').hidden,false);
  phoneDocument.querySelector('[data-discovery-main]').click();
  assert.equal(phone.location.hash,'#past-papers');
  phoneDocument.querySelector('[data-discovery-next]').click();
  assert.equal(phoneDocument.querySelector('[data-discovery-badge]').textContent,'SPONSORED');
  desktopBannerDom.window.close();
  assert.equal(phoneDocument.querySelector('#custom-cms-test'),null);
  phone.history.replaceState(null,'','#learn');
  phone.dispatchEvent(new phone.HashChangeEvent('hashchange'));
  assert.equal(phoneDocument.querySelector('#learn h1').textContent,'Phone library');
  assert.match(phoneDocument.querySelector('#learn a[href="/study-tools.html"]:last-child').textContent,/Mobile revision/);
  phone.history.replaceState(null,'','#learn/physics');
  phone.dispatchEvent(new phone.HashChangeEvent('hashchange'));
  assert.match(phoneDocument.querySelector('#learn a[href="/physics.html"]').textContent,/Phone Physics guide/);
  const previousOrder = {rankingsOrder:10,continueActivityOrder:20,announcementsOrder:30,quickToolsOrder:40,dashboardOrder:50};
  phone.StudyLabPhonePublishing.apply([{id:'studylab-phone-settings-sections',phone_settings:previousOrder}]);
  const phoneHome = phoneDocument.querySelector('#home-overview .homepage-overview-panel');
  assert.equal(phoneHome.children[1].id,'slDiscoveryCarousel');
  phone.StudyLabPhonePublishing.apply([{id:'studylab-phone-settings-sections',
    phone_settings:{...previousOrder,homeOrderVersion:2,announcements:false}}]);
  assert.equal(phoneHome.children[1].id,'live-study-room');
  assert.equal(phoneDocument.querySelector('#slDiscoveryCarousel').hasAttribute('data-sl-phone-unpublished'),true);
  phoneDom.window.close();
  // One failed API request must not suppress the overview stats or its actions.
  ({ dom, w } = await setup(true, { failOverview: true }));
  assert.equal(w.document.querySelector("#sladmin-workspace").hidden, false);
  assert.equal(w.document.querySelectorAll(".sladmin-stats .sladmin-card").length, 4);
  assert.match(w.document.querySelector(".sladmin-data-warning").textContent,
    /Test overview request failed/);
  assert.equal(w.document.querySelector("#sladmin-save-state").textContent, "Some data unavailable");
  assert.equal(w.document.querySelectorAll(".sladmin-overview-grid .sladmin-quick").length, 6);
  assert.match(w.document.querySelector(".sladmin-build-label").textContent,
    /Local preview · Isolated/);
  dom.window.close();
  const adminMarkup = read("admin.html");
  assert.match(adminMarkup, /studylab-admin\.js\?v=guardian-v1/);
  assert.match(adminMarkup, /studylab-admin-guardian[.]js[?]v=polish-v1/);
  assert.match(adminMarkup, /studylab-admin-guardian[.]css[?]v=polish-v1/);
  assert.match(adminMarkup, /Loading dashboard/);
  assert.match(adminMarkup, /studylab-admin-config[.]js[?]v=production-domain-v2/);
  assert.match(read("index.html"), /studylab-admin-config[.]js[?]v=production-domain-v2/);
  assert.match(read("index.html"), /studylab-popups[.]js[?]v=pr130-guest-ads-fix-v2-targeting-v1"/);
  assert.match(read("index.html"), /studylab-content[.]js[?]v=pr114-custom-sections-v1/);
  assert.match(adminMarkup,
    /class="sladmin-brand-mark" aria-hidden="true"><img\b[^>]*\bsrc="assets\/icon\/studylab-pwa\.svg(?:\?[^"]*)?"/,
    "Admin header uses the primary StudyLab icon");
  assert.match(adminMarkup,/sladmin-back-icon/);
  assert.match(adminMarkup,/studylab-popups.css/);
  // New sections must use the same translucent panels as StudyLab,
  // with capped thumbnails and an actual glass-style Open control.
  const contentCss = read("assets/css/studylab-content.css");
  assert.match(contentCss, /PR #102 glass parity/);
  assert.match(contentCss, /max-height:146px/);
  assert.ok(contentCss.includes("section.sl-cms-section > .sl-cms-grid"));
  assert.ok(contentCss.includes(".sl-cms-card .sl-cms-open"));
  assert.match(contentCss,/max-width:100%/);
  assert.match(contentCss,/overflow-wrap:anywhere/);
  assert.match(read("assets/css/studylab-popups.css"),/slpopup-link-preview/);
  assert.match(read("index.html"),
    /studylab-content[.]css[?]v=pr114-custom-sections-v1/,
    "Home must use the refreshed custom section stylesheet");
  for (const page of ["maths.html","physics.html",
      "chemistry.html","biology.html","lesson-packs.html"]) {
    assert.match(read(page),
      /studylab-content[.]css[?]v=pr102-public-rest-v3/,
      page + " must retain the existing CMS stylesheet");
  }
  const telegramMarkup=read("Telegram_Channels.html");
  assert.match(telegramMarkup,/studylab-content[.]css[?]v=pr112-channel-avatars-v1/);
  assert.match(telegramMarkup,/studylab-special-resources[.]js[?]v=pr112-browser-v2/);
  assert.match(telegramMarkup,/telegram-channel-browser[.]css[?]v=pr112-glass-nav-v5/);
  assert.match(telegramMarkup,/telegram-channel-browser[.]js[?]v=pr112-glass-nav-v4/);
  assert.ok(!read("assets/js/telegram-channel-browser.js").includes("window.location ="),
    "View All and filter navigation must remain on the Telegram page");
  assert.doesNotMatch(telegramMarkup, /class="telegram-featured-count"/,
    "Original A/L Lessons featured card must not show the automatic Sinhala subscriber line");
  assert.match(telegramMarkup, /A\/L Lessons — @AL_LESSONS/,
    "Keep the original featured channel's title and description");
  assert.match(telegramMarkup, /href="https:\/\/t[.]me\/AL_LESSONS"/,
    "Keep the original featured channel's Join button");
  assert.match(adminMarkup,/studylab-admin-publisher[.]js[?]v=pr114-custom-sections-v1/);
  assert.match(adminMarkup,/studylab-admin[.]css[?]v=pr114-sleek-icons-v1/);
  assert.match(telegramMarkup,/studylab-content[.]js[?]v=pr112-carousel-settings-v3/);
  assert.match(adminMarkup,/studylab-admin[.]js[?]v=guardian-v1/);
  assert.match(read("assets/css/telegram-channel-browser.css"),
    /repeat\(4,minmax\(0,1fr\)\)/,
    "Collapsed All Subjects uses four columns on desktop");
  assert.match(read("assets/js/studylab-admin-publisher.js"),
    /auto_advance_seconds/,
    "Admin carousel timing must use the existing publishing workflow");
  const homeHtml = read("index.html");
  const sidebarJs = read("assets/js/home-sidebar.js");
  const cmsJs = read("assets/js/studylab-content.js");
  assert.match(homeHtml,/id="more-learning-resources"/);
  assert.match(homeHtml,/home-sidebar[.]js[?]v=/);
  assert.match(homeHtml,/home-responsive-navigation[.]css[?]v=\d+"/);
  assert.match(homeHtml,/data-nav-id="more"/);
  assert.match(homeHtml,/href="#more-learning-resources"/);
  assert.match(sidebarJs,/\["more", "more-learning-resources"\]/);
  assert.match(cmsJs,/builtins\[builtins\.length - 1\]\.after\(more\)/);
  assert.match(read("assets/css/home-sidebar.css"),/\.sl-home-more-anchor/);
  const popupCss=read("assets/css/studylab-popups.css");
  assert.match(popupCss,/slpopup-toast/);
  assert.match(popupCss,/scrollbar-width:thin/);
  assert.match(popupCss,/slpopup-paused/);
  assert.match(popupCss,/\.slpopup-message strong/);
  assert.match(read("assets/js/studylab-popups.js"),/studylab_popup_claim/);
  assert.match(read("assets/js/studylab-ban-guard.js"),/studylab_user_ban_status/);
  for(const page of ["index.html","study-room.html","maths.html","physics.html",
      "chemistry.html","biology.html","Telegram_Channels.html","lesson-packs.html"]){
    const source=read(page);
    assert.match(source,/studylab-popups.js/,page+" popups script");
    assert.match(source,/studylab-popup-format.js/,page+" shared formatter");
    assert.match(source,/studylab-ban-guard.js/,page+" ban check");
  }
  assert.ok(!/(?:id|class)="[^"]*\\bad-[^"]*"/.test(adminMarkup),
    "Admin identifiers must not match generic ad-blocker cosmetic selectors");
  assert.ok(!adminMarkup.includes("sladmin-build-proof"),
    "Remove the temporary floating developer diagnostic overlay");
  assert.ok(!adminMarkup.includes('href="assets/css/main.css"'),
    "Admin must use isolated CSS, not global home rules");
  const cardCode = read("assets/js/studylab-content.js");
  assert.ok(cardCode.includes('window.StudyLabSpecialResources?.buttonLabel'));
  assert.ok(!cardCode.includes('"Open resource →"'));
  const popupCode = read("assets/js/studylab-popups.js");
  assert.ok(popupCode.includes('item.link_label || "View"'));
  assert.ok(!popupCode.includes('"Open resource →"'));
  const adminCss = read("assets/css/studylab-admin.css");
  assert.ok(adminCss.includes("button.sladmin-danger:not(:disabled)"));
  assert.match(adminCss, /content: "ADMIN DASHBOARD"/);
  assert.match(adminCss, /backdrop-filter: blur\(27px\)/);
  assert.match(read("netlify.toml"), /for = "\/admin\.html"[\s\S]*?no-store/);
  ({ dom, w } = await setup(false));
  assert.equal(w.document.querySelector("#sladmin-workspace").hidden, true);
  assert.match(
    w.document.querySelector("#sladmin-gate").textContent,
    /does not have admin/,
  );
  dom.window.close();
  const seed = JSON.parse(read("assets/data/admin-content-seed.json"));
  assert.equal(new Set(seed.map((x) => x.id)).size, seed.length);
  for (const page of new Set(seed.map((x) => x.page))) {
    const d = new JSDOM(read(page));
    for (const r of seed.filter((x) => x.page === page))
      assert.ok(
        d.window.document.querySelector('[data-cms-id="' + r.id + '"]'),
        "Missing target " + r.id,
      );
    d.window.close();
  }
  console.log(
    "PASS: admin access, seeded content, versioned assets, ad-filter-safe IDs, real read-only accounts, liquid glass, immediate Overview, partial API failure recovery, system theme, badges and zero remote preview mutations.",
  );
})();
