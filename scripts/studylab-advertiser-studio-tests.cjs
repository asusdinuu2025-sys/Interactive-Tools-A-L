const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");

(async () => {
  const dom = new JSDOM('<button data-advertiser-launch>Publish ads</button>', {
    url:"https://studylab.example/", runScripts:"outside-only"
  });
  try {
    const w = dom.window;
    w.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
    w.HTMLDialogElement.prototype.close = function() {
      this.open = false;
      this.dispatchEvent(new w.Event("close"));
    };
    w.StudyLabAccount = {
      ready:Promise.resolve(),
      getUser:()=>({id:"test-advertiser",is_anonymous:false}),
      client:{rpc:async()=>({data:[],error:null}),auth:{onAuthStateChange(){}}}
    };
    w.eval(fs.readFileSync("assets/js/studylab-advertiser.js","utf8"));
    const d = w.document;
    d.querySelector("[data-advertiser-launch]").click();
    await new Promise(resolve=>setTimeout(resolve,20));
    const dialog = d.querySelector(".sl-advertiser-studio");
    assert.ok(dialog);
    const editor = dialog.querySelector(".sl-advertiser-editor");
    const price = dialog.querySelector(".sl-advertiser-price");
    const placements = dialog.querySelector(".sl-advertiser-placements");
    const frame = dialog.querySelector(".sl-advertiser-preview-frame");
    assert.equal(editor.hidden,true);
    assert.equal(dialog.querySelectorAll(".sl-advertiser-mode-card").length,2);
    dialog.querySelector("button[data-mode=banner]").click();
    assert.equal(editor.hidden,false);
    assert.match(price.textContent,/499/);
    assert.equal(placements.hidden,true);
    dialog.querySelector("button[data-mode=popup]").click();
    assert.equal(placements.hidden,false);
    assert.match(price.textContent,/1,499/);
    dialog.querySelector("button[data-position=left]").click();
    assert.match(price.textContent,/999/);
    assert.equal(frame.dataset.placement,"left");
    dialog.querySelector("button[data-position=right]").click();
    assert.equal(frame.dataset.placement,"right");
    dialog.querySelector("button[data-device=mobile]").click();
    assert.equal(frame.dataset.device,"mobile");
    const title = dialog.querySelector('input[aria-label="Title"]');
    title.value = "New revision class";
    title.dispatchEvent(new w.Event("input",{bubbles:true}));
    assert.match(dialog.querySelector(".sl-advertiser-preview").textContent,/New revision class/);
    assert.equal(dialog.querySelector("button[type=submit]").disabled,true);
    dialog.close();
    assert.equal(d.querySelector(".sl-advertiser-studio"),null);
    console.log("PASS: ad type selection, placement pricing, responsive preview, unavailable-payment guard.");
  } finally { dom.window.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
