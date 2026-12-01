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
    w.StudyLabAccount = { startup: Promise.resolve(false), getUser: () => guest };
    w.eval(fs.readFileSync("assets/js/studylab-auth-gateway.js", "utf8"));
    await w.StudyLabAccount.startup;

    const gateway = w.document.getElementById("studylab-auth-gateway");
    const roamingPet = w.document.getElementById("studylabPetStage");
    const pet = gateway.querySelector(".auth-pet");
    const bubble = pet.querySelector(".auth-pet-bubble");
    const click = action => gateway.querySelector(`[data-action="${action}"]:not([disabled])`).click();
    assert.equal(gateway.hidden, false);
    assert.ok(pet.querySelector("svg"));
    assert.equal(w.getComputedStyle(roamingPet).display, "none");
    assert.notEqual(w.getComputedStyle(pet).display, "none");
    assert.notEqual(w.getComputedStyle(bubble).display, "none");

    for (const screen of ["login", "signup"]) {
      click(screen);
      assert.equal(gateway.querySelector(`[data-screen="${screen}"]`).hidden, false);
      assert.notEqual(w.getComputedStyle(pet).display, "none");
      assert.notEqual(w.getComputedStyle(bubble).display, "none");
      gateway.querySelector(`[data-screen="${screen}"] [data-action="back"]`).click();
    }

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
    const entered = new Promise(resolve => w.addEventListener("studylab-home-entered", resolve, { once: true }));
    click("dismiss");
    await entered;
    assert.equal(gateway.hidden, true);
    assert.notEqual(w.getComputedStyle(roamingPet).display, "none");
  } finally {
    w.close();
  }
  console.log("PASS: welcome, login and signup pet visibility, saved preferences, and roaming pet restoration.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
