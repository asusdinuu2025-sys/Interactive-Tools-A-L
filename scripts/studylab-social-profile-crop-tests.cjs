/* Browser-free crop and Social profile regression checks. */
const assert=require("node:assert/strict"),{readFileSync}=require("node:fs"),{JSDOM}=require("jsdom");
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dom=new JSDOM('<!doctype html><html><body><div class="sl-feed-panel"><button data-feed-close></button><aside class="sl-feed-left-rail"></aside><aside class="sl-feed-right-rail"></aside></div></body></html>',{url:"https://example.invalid/",runScripts:"outside-only",pretendToBeVisual:true});
 const w=dom.window,d=w.document;try{
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event("close"));};
 w.URL.createObjectURL=()=>"blob:test";w.URL.revokeObjectURL=()=>{};
 w.Image=class{constructor(){this.naturalWidth=800;this.naturalHeight=600;}set src(_){queueMicrotask(()=>this.onload());}};
 const ctx={drawImage(){},translate(){},rotate(){},scale(){},fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
 w.HTMLCanvasElement.prototype.getContext=()=>ctx;
 let encoded;w.HTMLCanvasElement.prototype.toBlob=function(cb){encoded=[this.width,this.height];cb(new w.Blob(["image"],{type:"image/webp"}));};
 w.eval(readFileSync("assets/js/studylab-avatar-icon.js","utf8"));
 w.eval(readFileSync("assets/js/studylab-social-tools.js","utf8"));
 const original=new w.File(["source"],"original.png",{type:"image/png"});
 const result=w.StudyLabSocialTools.crop(original);await wait(25);
 const view=d.querySelector(".sl-social-crop-interactive");assert.ok(view);view.getBoundingClientRect=()=>({left:0,top:0,width:view.width,height:view.height});
 const pointer=(type,x,y,id=1)=>{const ev=new w.Event(type,{bubbles:true,cancelable:true});Object.assign(ev,{clientX:x,clientY:y,pointerId:id,pointerType:"mouse"});view.dispatchEvent(ev);};
 // Move left crop edge in by 1/4 of the original width.
 pointer("pointerdown",0,view.height/2);pointer("pointermove",view.width/4,view.height/2);pointer("pointerup",view.width/4,view.height/2);
 d.querySelector(".sl-social-modal .is-primary").click();const out=await result;assert.equal(out.type,"image/webp");assert.deepEqual(encoded,[600,600]);
 assert.equal(original.name,"original.png");
 const cancel=w.StudyLabSocialTools.crop(original);await wait(25);d.querySelector(".sl-social-modal-actions button").click();assert.equal(await cancel,null);
 let status=null, requests=0, signedIn=null, complete=false, verified=false, afterSave;
 const opened=[], signIns=[];
 w.StudyLabAccount={
  ready:Promise.resolve(),getUser:()=>signedIn,
  getProfile:async()=>({display_name:"Test student",username:"study",bio:"Physics",gender:"female",complete}),
  client:{
   from(table){return{select(){return this},eq(){return this},maybeSingle:async()=>({
    data:table==="studylab_verification_requests"&&status?{status}:
      table==="studylab_verifications"&&verified?{user_id:signedIn.id}:null,error:null
   }),then(resolve){resolve({count:3,error:null});}};},
   rpc:async(name)=>{assert.equal(name,"studylab_request_verification");requests++;status="pending";return{data:status,error:null};}
  }
 };
 w.StudyLabAuthGateway={open:intent=>signIns.push(intent)};
 w.StudyLabStudentProfile={isVerificationComplete:p=>p.complete,openForVerification:(_trigger,onSave)=>{afterSave=onSave;}};
 w.StudyLabFollow={stats:async()=>({followers:2,following:5})};
 w.StudyLabProfileView={open:async(opts)=>{opened.push(opts);return true;}};
 w.eval(readFileSync("assets/js/studylab-social-own-profile.js","utf8"));await wait(25);
 const showSocial=()=>w.dispatchEvent(new w.CustomEvent("studylab:social-visibility",{detail:{open:true}}));
 showSocial();await wait(25);
 const apply=d.querySelector(".sl-feed-left-rail .sl-feed-verification-button");
 assert.ok(apply);assert.match(apply.parentElement.textContent,/registered StudyLab account/);
 apply.click();await wait(5);assert.deepEqual(signIns,["login"]);assert.equal(requests,0);
 signedIn={id:"guest",is_anonymous:true};
 apply.click();await wait(5);assert.deepEqual(signIns,["login","login"]);assert.equal(requests,0);
 signedIn={id:"student"};
 showSocial();await wait(25);
 const profile=d.querySelector(".sl-feed-right-rail .sl-social-own-profile");
 assert.match(profile.textContent,/Test student/);assert.match(profile.textContent,/@study/);assert.match(profile.textContent,/3 posts/);assert.match(profile.textContent,/2 followers/);
 assert.doesNotMatch(profile.textContent,/Edit name|Edit photo|Apply for verification/);
 assert.equal(profile.querySelector(".sl-social-identity-text").textContent,"Test student");
 apply.click();await wait(5);assert.equal(typeof afterSave,"function");assert.equal(requests,0);
 complete=true;afterSave();await wait(25);
 assert.equal(requests,1);assert.equal(apply.textContent,"Request sent");assert.ok(apply.disabled);
 apply.click();assert.equal(requests,1);
 verified=true;status="approved";
 w.dispatchEvent(new w.Event("studylab-social-refresh"));await wait(25);
 assert.equal(apply.textContent,"Verified");assert.ok(apply.disabled);
 d.querySelector(".sl-social-profile-shortcut").click();await wait(25);
 const mobile=d.querySelector(".sl-social-mobile-profile");assert.ok(mobile.open);
 [...mobile.querySelectorAll("button")].find(b=>b.textContent==="5 following").click();
 await wait(5);assert.equal(opened.at(-1).listType,"following");assert.equal(d.querySelector(".sl-social-mobile-profile"),null);
 const phone = new JSDOM('<!doctype html><html data-sl-phone><body><div class="sl-feed-panel"><div class="sl-phone-social-tools"></div><details class="sl-phone-community"><aside class="sl-feed-right-rail"><section class="sl-feed-members-card">Community profiles</section></aside></details></div></body></html>', {runScripts:'outside-only'});
 try {
  const phoneWindow=phone.window,phoneDocument=phoneWindow.document;
  phoneWindow.HTMLDialogElement.prototype.showModal=w.HTMLDialogElement.prototype.showModal;
  phoneWindow.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new phoneWindow.Event('close'));};
  phoneWindow.eval(readFileSync('assets/js/studylab-avatar-icon.js','utf8'));
  phoneWindow.eval(readFileSync('assets/js/studylab-social-own-profile.js','utf8'));
  await wait(5);
  const friends=phoneDocument.querySelector('.sl-phone-community');
  friends.open=true;
  assert.equal(friends.querySelector('.sl-social-own-profile'),null);
  assert.deepEqual([...friends.querySelector('.sl-feed-right-rail').children].map(node=>node.className),['sl-feed-verification','sl-feed-members-card']);
  assert.equal(phoneDocument.querySelector('dialog'),null);
  phoneDocument.querySelector('.sl-social-profile-shortcut').click();
  await wait(5);
  const profileDialog=phoneDocument.querySelector('dialog[open]');
  const close=profileDialog.querySelector('header button');
  assert.equal(profileDialog.querySelectorAll('header button').length,1);
  assert.equal(close.getAttribute('aria-label'),'Close your profile');
  assert.ok(close.querySelector('svg'));
  close.click();
  assert.equal(phoneDocument.querySelector('dialog'),null);
 } finally { phone.window.close(); }
 console.log("PASS: crop, verification sign-in/profile gates, request sent and approval states, and mobile profile navigation.");
 }finally{dom.window.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
