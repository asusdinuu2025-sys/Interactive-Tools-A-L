const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

const accountSource = fs.readFileSync("assets/js/studylab-account.js", "utf8");
const gatewaySource = fs.readFileSync("assets/js/studylab-auth-gateway.js", "utf8");
const intentKey = "studylab-auth-intent";
const member = {id: "01234567-0000-4000-8000-000000000001", is_anonymous: false};
const guestUser = {...member, is_anonymous: true};
const memberProfile = {id: member.id, display_name: "Test student"};

async function checkEntryPrompts() {
  for (const [welcome, profile] of [[false, true], [true, false], [false, false]]) {
    const dom = new JSDOM('<html data-theme="light"><body></body></html>', {
      url: "https://studylab.example/", runScripts: "outside-only", pretendToBeVisual: true
    });
    const w = dom.window;
    let guest = null;
    let policyReads = 0;
    let entered = 0;
    w.matchMedia = () => ({matches: false, addEventListener() {}});
    w.addEventListener("studylab-home-entered", () => entered++);
    w.StudyLabAccount = {
      startup: Promise.resolve(false),
      getUser: () => guest,
      async continueAsGuest() { guest = guestUser; },
      client: {async rpc(name) {
        if(name==="studylab_public_live_study_count")return {data:12,error:null};
        assert.equal(name, "studylab_platform_status");
        ++policyReads;
        return {data:[
          {feature:"entry_account_prompt", enabled:welcome},
          {feature:"entry_profile_prompt", enabled:profile}
        ]};
      }}
    };
    try {
      w.eval(gatewaySource);
      await new Promise(resolve => setImmediate(resolve));
      const gateway = w.document.getElementById("studylab-auth-gateway");
      assert.equal(gateway.dataset.authTheme, "light");
      assert.equal(gateway.hidden, !welcome);
      assert.equal(entered, welcome ? 0 : 1);
      assert.equal(Boolean(guest), !welcome);
      assert.equal(await w.StudyLabAuthGateway.promptEnabled("entry_profile_prompt"), profile);
      assert.equal(policyReads, 1);
      w.StudyLabAuthGateway.open("login");
      assert.equal(gateway.querySelector('[data-screen="login"]').hidden, false);
      w.StudyLabAuthGateway.open("signup");
      assert.equal(gateway.querySelector('[data-screen="signup"]').hidden, false);
    } finally {
      w.close();
    }
  }
}

async function checkReturn(options, verify) {
  const dom = new JSDOM("<!doctype html><body></body>", {
    url: "https://studylab.example/" + options.path,
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  const w = dom.window;
  const calls = {reads: 0, writes: 0, signOut: [], launch: []};
  let user = options.user;
  const client = {
    auth: {
      async getSession() {
        if (new w.URLSearchParams(w.location.hash.slice(1)).has("access_token")) {
          w.history.replaceState(null, "", w.location.pathname + w.location.search);
        }
        return {data: {session: user ? {user} : null}, error: null};
      },
      onAuthStateChange() {},
      async signOut(settings) { calls.signOut.push(settings.scope); user = null; return {error: null}; },
      async signInWithOAuth(request) { calls.launch.push(["oauth", request]); return {data:{url:"#mock-google"}}; },
      async linkIdentity(request) { calls.launch.push(["link", request]); return {data:{url:"#mock-google"}}; }
    },
    from(table) {
      assert.equal(table, "studylab_profiles");
      return {
        select() { return this; },
        eq(field, id) { assert.equal(field, "id"); assert.equal(id, user.id); return this; },
        async maybeSingle() {
          ++calls.reads;
          return options.readError && calls.reads === 1
            ? {data: null, error: Error("Fixture connection lost")}
            : {data: options.profile || null, error: null};
        },
        upsert(row) { assert.equal(row.id, user.id); ++calls.writes; return this; },
        async single() { return {data: {id: user.id, display_name: "Student1234"}, error: null}; }
      };
    }
  };
  try {
    if (options.intent) w.sessionStorage.setItem(intentKey, options.intent);
    w.supabase = {createClient: () => client};
    w.console.warn = () => {};
    w.eval(accountSource);
    w.eval(gatewaySource);
    const account = w.StudyLabAccount;
    const ok = await account.startup;
    const gateway = w.document.getElementById("studylab-auth-gateway");
    const status = gateway.querySelector(".auth-status");
    await verify({w, account, ok, gateway, status, calls});
  } finally {
    w.close();
  }
}

async function checkAuthReturns() {
  await checkEntryPrompts();
  const lastStep = "#access_token=fixture-only";
  await checkReturn({path: lastStep, intent: "login", user: member, profile: memberProfile},
    async ({w, account, ok, gateway, calls}) => {
      assert.equal(ok, true);
      assert.equal((await account.ready).id, member.id);
      assert.equal(gateway.hidden, true);
      assert.equal(w.sessionStorage.getItem(intentKey), null);
      assert.equal(calls.reads, 1);
      assert.equal(calls.writes, 0);
    });
  await checkReturn({path: lastStep, intent: "signup", user: member}, ({account, ok, gateway, calls}) => {
    assert.equal(ok, true);
    assert.equal(account.getAuthIntent(), "signup", "new profiles retain the onboarding intent");
    assert.equal(gateway.hidden, true);
    assert.equal(calls.writes, 1);
  });
  await checkReturn({path: lastStep, intent: "signup", user: member, profile: memberProfile},
    ({account, ok, calls}) => {
      assert.equal(ok, true);
      assert.equal(account.getUser().id, guestUser.id);
      assert.equal(calls.writes, 0, "upgraded Guests keep their cloud profile");
    });
  await checkReturn({path: lastStep, intent: "login", user: member, readError: true},
    async ({ok, gateway, status, calls}) => {
      assert.equal(ok, false);
      assert.match(status.textContent, /retry/i);
      const retry = gateway.querySelector('[data-action="retry"]');
      assert.equal(retry.hidden, false);
      retry.click();
      await new Promise(resolve => setImmediate(resolve));
      assert.match(status.textContent, /does not have a StudyLab profile/);
      assert.equal(calls.writes, 0, "retry cannot create a profile from Existing User");
      assert.deepEqual(calls.signOut, ["local"]);
    });
  await checkReturn({path: "?error=access_denied#error_code=access_denied", intent: "login"},
    ({w, ok, gateway, status}) => {
      assert.equal(ok, false);
      assert.equal(gateway.querySelector('[data-screen="login"]').hidden, false);
      assert.match(status.textContent, /cancelled/);
      assert.equal(w.location.href, "https://studylab.example/");
      assert.equal(w.sessionStorage.getItem(intentKey), null);
    });
  await checkReturn({path: "#error_code=identity_already_exists", intent: "signup", user: guestUser, profile: memberProfile},
    async ({w, account, ok, gateway, status, calls}) => {
      assert.equal(ok, true);
      assert.equal(gateway.querySelector('[data-screen="signup"]').hidden, false);
      assert.match(status.textContent, /already connected.*Existing User/);
      assert.equal(account.getUser().is_anonymous, true);
      assert.equal(calls.writes, 0);
      await account.signInWithGoogle("signup");
      assert.equal(calls.launch[0][0], "link");
      assert.equal(calls.launch[0][1].options.redirectTo, w.location.origin + "/");
      await account.signInWithGoogle("login");
      assert.equal(calls.launch[1][0], "oauth");
      assert.equal(w.location.hash, "#mock-google");
    });
  await checkReturn({path: lastStep, intent: "login"}, ({ok, gateway, status}) => {
    assert.equal(ok, false);
    assert.equal(gateway.querySelector('[data-screen="login"]').hidden, false);
    assert.match(status.textContent, /same browser/);
  });
  console.log("PASS: shared Google returns, onboarding, Guest linking, cancellation, local sign-out, and safe profile retry.");
}

async function main() {
  const dom = new JSDOM("<!doctype html><body><div id='studylabPetStage'><span>Roaming pet speech</span></div></body>", {
    url: "https://studylab.example/",
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  const { window: w } = dom;
  try {
    const style = w.document.createElement("style");
    style.textContent = fs.readFileSync("assets/css/studylab-auth-gateway.css", "utf8");
    w.document.head.append(style);
    const guest = { id: "guest", is_anonymous: true };
    const googleIntents = [];
    w.StudyLabAccount = {
      startup: Promise.resolve(false),
      getUser: () => guest,
      signInWithGoogle: async intent => googleIntents.push(intent),
      client:{async rpc(name){return name==="studylab_public_live_study_count"?{data:12,error:null}:{data:[]};}}
    };
    w.eval(gatewaySource);
    await w.StudyLabAccount.startup;
    await new Promise(resolve => setImmediate(resolve));

    const gateway = w.document.getElementById("studylab-auth-gateway");
    const roamingPet = w.document.getElementById("studylabPetStage");
    const pill = gateway.querySelector(".auth-live-count");
    const click = action => gateway.querySelector(`[data-action="${action}"]:not([disabled])`).click();
    assert.equal(gateway.hidden, false);
    assert.deepEqual([...gateway.querySelectorAll(".auth-option b")].map(label => label.textContent),
      ["New User (Sign up)", "Existing User (Sign in)"]);
    assert.equal(gateway.querySelectorAll(".auth-option > svg[aria-hidden=true]").length, 2);
    assert.equal(w.getComputedStyle(gateway).getPropertyValue("--auth-scroll-track"), "#111e33");
    gateway.dataset.authTheme = "light";
    assert.equal(w.getComputedStyle(gateway).getPropertyValue("--auth-scroll-track"), "#e8f0fa");
    const heroCopy=[...gateway.querySelectorAll("[data-auth-type]")].map(node=>node.textContent.trim());
    assert.deepEqual(heroCopy,["Study Together.","Compete With Friends.","Level Up Your Profile.","Three Subjects. One Goal.","Your Road to 3As.","Earn XP, achieve your study goals, connect with other A/L students and track your progress."]);
    // No waiting for the animation: selecting an account action cancels it.
    assert.equal(gateway.querySelector(".auth-pet"),null);
    assert.equal(w.getComputedStyle(roamingPet).display, "none");
    assert.equal(pill.dataset.state,"live");
    assert.equal(pill.textContent,"12 Students Studying Now");
    assert.ok(pill.querySelector(".auth-live-dot"));

    for (const screen of ["login", "signup"]) {
      click(screen);
      const page = gateway.querySelector(`[data-screen="${screen}"]`);
      assert.equal(page.hidden, false);
      assert.equal(gateway.classList.contains("auth-typing"), false);
      assert.equal(page.querySelector(".auth-back").textContent, "Back");
      assert.ok(page.querySelector(".auth-back svg"));
      assert.equal(page.querySelector(".auth-google img").getAttribute("src"), "assets/icon/google-g.png");
      assert.ok(page.querySelector(".auth-google > svg"));
      assert.equal(pill.dataset.state,"live");
      assert.notEqual(w.getComputedStyle(pill).display,"none");
      page.querySelector(".auth-back").click();
    }
    for (const screen of ["login", "signup"]) {
      w.StudyLabAuthGateway.open(screen);
      click("google-" + screen);
    }
    assert.deepEqual(googleIntents, ["login", "signup"]);
    w.dispatchEvent(new w.PageTransitionEvent("pageshow", {persisted: true}));
    assert.equal(gateway.querySelector('[data-action="google-signup"]').disabled, false);
    assert.match(gateway.querySelector(".auth-status").textContent, /didn’t finish/);

    const iframe = w.document.createElement("iframe");
    iframe.src = "/study-room.html?phoneEmbed=1";
    w.document.body.append(iframe);
    iframe.contentWindow.StudyLabAccount = w.StudyLabAccount;
    iframe.contentWindow.eval(gatewaySource);
    iframe.contentWindow.StudyLabAuthGateway.open("login");
    assert.equal(iframe.contentDocument.getElementById("studylab-auth-gateway"), null);
    assert.equal(gateway.querySelector('[data-screen="login"]').hidden, false);

    w.localStorage.setItem("studylab-pet-bubble", "false");
    w.localStorage.setItem("studylab-pet-eye", "pink");
    w.StudyLabAuthGateway.open("login");
    assert.notEqual(w.getComputedStyle(pill).display,"none");

    w.localStorage.setItem("studylab-pet-enabled", "false");
    w.localStorage.setItem("studylab-pet-bubble", "true");
    w.StudyLabAuthGateway.open("signup");
    assert.notEqual(w.getComputedStyle(pill).display,"none");
    const dismiss = gateway.querySelector(".auth-panel-brand > .auth-upgrade-dismiss");
    assert.equal(dismiss.hidden, false);
    assert.ok(dismiss.querySelector("svg"));
    const entered = new Promise(resolve => w.addEventListener("studylab-home-entered", resolve, { once: true }));
    click("dismiss");
    await entered;
    assert.equal(gateway.hidden, true);
    assert.notEqual(w.getComputedStyle(roamingPet).display, "none");
  } finally {
    w.close();
  }
  console.log("PASS: account labels and icons, login and signup routing, scroll themes, dismiss placement, live count and roaming pet isolation.");
}

main().then(checkAuthReturns).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
