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
    const slots={left:{state:"available"},center:{state:"available"},right:{state:"available"}};
    let publicationEnabled=true;let leftEnabled=true;let popupEnabled=true;let bannerEnabled=true;
    let settingsMissing=false, slotsMissing=false;
    let user={id:"test-advertiser",is_anonymous:false};
    w.StudyLabAccount = {
      ready:Promise.resolve(),
      getUser:()=>user,
      client:{rpc:async name=>{
        if(name==="studylab_ad_settings"&&settingsMissing)throw new Error("Settings request failed");
        return {data:name==="studylab_popup_availability"?(slotsMissing?null:slots):name==="studylab_advertiser_eligible"?true:name==="studylab_ad_settings"?{publication_enabled:publicationEnabled,banner_enabled:true,popup_enabled:true,banner_publication_enabled:bannerEnabled,popup_publication_enabled:popupEnabled,left_publication_enabled:leftEnabled,center_publication_enabled:true,right_publication_enabled:true,banner_minor:49900,corner_minor:99900,center_minor:149900}:[],error:null};
      },auth:{onAuthStateChange(){}}}
    };
    w.eval(fs.readFileSync("assets/js/studylab-advertiser.js","utf8"));
    const d = w.document;
    d.querySelector("[data-advertiser-launch]").click();
    await new Promise(resolve=>setTimeout(resolve,20));
    const dialog = d.querySelector(".sl-advertiser-studio");
    assert.ok(dialog);
    assert.ok(dialog.classList.contains("sl-plus-dialog"));
    assert.ok(dialog.querySelector(".sl-ad-studio-header button[aria-label=\"Close StudyLab Ads\"]"));
    assert.match(dialog.querySelector(".sl-ad-studio-help").textContent,/0741799958/);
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
    dialog.querySelector(".sl-ad-editor-top button").click();
    dialog.querySelector("button[data-mode=popup]").click();
    assert.equal(placements.hidden,false);
    assert.match(price.textContent,/1,499/);
    slots.center={state:"booked",available_at:new Date(Date.now()+3.5*86400000).toISOString()};
    Array.from(dialog.querySelectorAll("button")).find(b=>b.textContent==="Refresh availability").click();
    await new Promise(resolve=>setTimeout(resolve,20));
    const booked=dialog.querySelector("button[data-position=center]");
    assert.equal(booked.disabled,true);
    assert.match(booked.textContent,/Currently in use.*4 days left/);
    assert.equal(dialog.querySelector("button[data-position=left]").disabled,false);
    dialog.querySelector("button[data-position=left]").click();
    assert.match(price.textContent,/999/);
    assert.equal(frame.dataset.placement,"left");
    dialog.querySelector("button[data-position=right]").click();
    assert.equal(frame.dataset.placement,"right");
    dialog.querySelector("button[data-device=mobile]").click();
    assert.equal(frame.dataset.device,"mobile");
    const dismiss=dialog.querySelector(".sl-ad-preview-dismiss");
    assert.ok(dismiss.querySelector("svg path"));
    assert.equal(dismiss.hidden,false);
    assert.equal(dismiss.getAttribute("aria-hidden"),"true");
    assert.ok(dialog.querySelector(".sl-ad-studio-header .sl-plus-close svg"));
    const previewColumn=dialog.querySelector(".sl-advertiser-preview-column");
    assert.notEqual(previewColumn.parentElement,dialog.querySelector(".sl-advertiser-fields"));
    dialog.querySelector("button[data-category=images]").click();
    assert.equal(dialog.querySelector("button[data-category=images]").getAttribute("aria-pressed"),"true");
    assert.equal(previewColumn.hidden,false);
    assert.equal(dialog.querySelector("#sl-ad-category-images").hidden,false);
    assert.equal(dialog.querySelector("#sl-ad-category-content").hidden,true);
    dialog.querySelector("button[data-category=style]").click();
    assert.equal(previewColumn.hidden,false);
    dialog.querySelector("button[data-category=content]").click();
    const title = dialog.querySelector('input[aria-label="Title"]');
    title.value = "New revision class";
    title.dispatchEvent(new w.Event("input",{bubbles:true}));
    assert.match(dialog.querySelector(".sl-advertiser-preview").textContent,/New revision class/);
    assert.equal(dialog.querySelector("button[type=submit]").disabled,false);
    dialog.querySelector("button[type=submit]").click();
    const review=d.querySelector(".sl-ad-review");assert.ok(review);assert.match(review.textContent,/Review your campaign/);assert.equal(review.querySelector(".sl-ad-review-pay").disabled,true);review.close();
    dialog.close();
    assert.equal(d.querySelector(".sl-advertiser-studio"),null);
    leftEnabled=false;bannerEnabled=false;
    d.querySelector("[data-advertiser-launch]").click();await new Promise(resolve=>setTimeout(resolve,30));
    const restricted=d.querySelector(".sl-advertiser-studio");
    assert.equal(restricted.querySelector("[data-mode=banner]").disabled,true);
    restricted.querySelector("[data-mode=popup]").click();
    assert.equal(restricted.querySelector("[data-position=left]").disabled,true);
    assert.match(restricted.querySelector("[data-position=left]").textContent,/Publication disabled by admin/);
    assert.equal(restricted.querySelector("[data-position=right]").disabled,false);
    restricted.close();leftEnabled=true;bannerEnabled=true;
    publicationEnabled=false;
    d.querySelector("[data-advertiser-launch]").click();await new Promise(resolve=>setTimeout(resolve,30));
    const disabled=d.querySelector(".sl-advertiser-studio");assert.ok(disabled);assert.equal(disabled.querySelector(".sl-advertiser-mode-grid").hidden,true);assert.match(disabled.textContent,/ad publication is temporarily disabled/);disabled.close();
    // Missing migrations must not hide design previews or imply that a slot is available for sale.
    settingsMissing=true;slotsMissing=true;
    d.querySelector("[data-advertiser-launch]").click();await new Promise(resolve=>setTimeout(resolve,30));
    const fallback=d.querySelector(".sl-advertiser-studio");assert.ok(fallback);
    assert.equal(fallback.querySelector(".sl-advertiser-mode-grid").hidden,false);
    fallback.querySelector("[data-mode=popup]").click();
    const unknown=fallback.querySelector("button[data-position=left]");assert.equal(unknown.disabled,false);assert.match(unknown.textContent,/Availability not verified/);
    unknown.click();assert.equal(fallback.querySelector(".sl-advertiser-preview-frame").dataset.placement,"left");
    assert.match(fallback.querySelector(".sl-advertiser-price").textContent,/example/);
    fallback.querySelector('input[aria-label="Title"]').value="Preview only";
    fallback.querySelector("button[type=submit]").click();
    const offlineReview=d.querySelector(".sl-ad-review");assert.ok(offlineReview);assert.equal(offlineReview.querySelector(".sl-ad-review-pay").disabled,true);
    assert.match(offlineReview.textContent,/not a live quote/);
    fallback.close();assert.equal(d.querySelector(".sl-ad-review"),null);
    for(const guest of [null,{id:"guest",is_anonymous:true}]){
      user=guest;
      d.querySelector("[data-advertiser-launch]").click();
      await new Promise(resolve=>setTimeout(resolve,20));
      const prompt=d.querySelector(".sl-advertiser-studio");
      assert.match(prompt.textContent,/Sign in to create and manage campaigns/);
      assert.equal(prompt.querySelector(".sl-advertiser-editor"),null);
      prompt.close();
    }
    console.log("PASS: guest access, ad type selection, booking, preview-only fallback, explicit publication disable, and checkout guard.");
  } finally { dom.window.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
