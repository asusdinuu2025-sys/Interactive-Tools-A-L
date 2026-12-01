const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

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
      signInWithGoogle: async intent => googleIntents.push(intent)
    };
    w.eval(fs.readFileSync("assets/js/studylab-auth-gateway.js", "utf8"));
    await w.StudyLabAccount.startup;

    const gateway = w.document.getElementById("studylab-auth-gateway");
    const roamingPet = w.document.getElementById("studylabPetStage");
    const pet = gateway.querySelector(".auth-pet");
    const bubble = pet.querySelector(".auth-pet-bubble");
    const click = action => gateway.querySelector(`[data-action="${action}"]:not([disabled])`).click();
    assert.equal(gateway.hidden, false);
    assert.deepEqual([...gateway.querySelectorAll(".auth-option b")].map(label => label.textContent),
      ["New User (Sign up)", "Existing User (Sign in)"]);
    assert.equal(gateway.querySelectorAll(".auth-option > svg[aria-hidden=true]").length, 2);
    assert.equal(w.getComputedStyle(gateway).getPropertyValue("--auth-scroll-track"), "#111e33");
    gateway.dataset.authTheme = "light";
    assert.equal(w.getComputedStyle(gateway).getPropertyValue("--auth-scroll-track"), "#e8f0fa");
    assert.ok(pet.querySelector("svg"));
    assert.equal(w.getComputedStyle(roamingPet).display, "none");
    assert.notEqual(w.getComputedStyle(pet).display, "none");
    assert.notEqual(w.getComputedStyle(bubble).display, "none");

    for (const screen of ["login", "signup"]) {
      click(screen);
      const page = gateway.querySelector(`[data-screen="${screen}"]`);
      assert.equal(page.hidden, false);
      assert.equal(page.querySelector(".auth-back").textContent, "Back");
      assert.ok(page.querySelector(".auth-back svg"));
      assert.equal(page.querySelector(".auth-google img").getAttribute("src"), "assets/icon/google-g.png");
      assert.ok(page.querySelector(".auth-google > svg"));
      assert.notEqual(w.getComputedStyle(pet).display, "none");
      assert.notEqual(w.getComputedStyle(bubble).display, "none");
      page.querySelector(".auth-back").click();
    }
    for (const screen of ["login", "signup"]) {
      w.StudyLabAuthGateway.open(screen);
      click("google-" + screen);
    }
    assert.deepEqual(googleIntents, ["login", "signup"]);

    w.localStorage.setItem("studylab-pet-bubble", "false");
    w.localStorage.setItem("studylab-pet-eye", "pink");
    w.StudyLabAuthGateway.open("login");
    assert.equal(w.getComputedStyle(bubble).display, "none");
    assert.notEqual(w.getComputedStyle(pet).display, "none");
    assert.equal(pet.dataset.eye, "pink");

    w.localStorage.setItem("studylab-pet-enabled", "false");
    w.localStorage.setItem("studylab-pet-bubble", "true");
    w.StudyLabAuthGateway.open("signup");
    assert.equal(w.getComputedStyle(pet).display, "none");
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
  console.log("PASS: account labels and icons, login and signup routing, scroll themes, dismiss placement and pet visibility.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
