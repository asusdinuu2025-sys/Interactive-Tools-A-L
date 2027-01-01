const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
(async()=>{
 const source=readFileSync("assets/js/studylab-guardian-check.js","utf8");
 const chatSource=readFileSync("assets/js/chat.js","utf8");
 const socialSource=readFileSync("assets/js/studylab-social.js","utf8");
 const adminSource=readFileSync("assets/js/studylab-admin-guardian.js","utf8");
 assert.doesNotMatch(chatSource,/publicChatMode/);
 assert.doesNotMatch(chatSource,/StudyLabGuardianCheck\s*\(/);
 assert.match(chatSource,/StudyLabGuardianInsert/);
 assert.doesNotMatch(socialSource,/StudyLabGuardianCheck\s*\(/);
 assert.match(socialSource,/StudyLabGuardianInsert/);
 assert.doesNotMatch(adminSource,/publicModeNote|\["public",/);
 let seen=false,calls=0;
 const {JSDOM}=require("jsdom");const dom=new JSDOM("<!doctype html><body></body>",{url:"https://example.test/"});const window=dom.window;window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 const storage={getItem:()=>seen?"yes":null,setItem:()=>{seen=true}};
 new Function("window","sessionStorage",source)(window,storage);
 const mock=(enabled,status,error)=>({rpc:async()=>({data:{ai:enabled,spam:false,links:false,custom_words:false}}),functions:{invoke:async()=>{calls++;return {data:{status},error}}}});
 const check=window.StudyLabGuardianCheck;
 assert.equal(await check(mock(false,"blocked"),"chat","Synthetic"),false);
 assert.equal(calls,0,"Guardian OFF must not call the moderation Edge Function");
 const cancelled=check(mock(true,"allowed"),"chat","Synthetic");await new Promise(r=>setTimeout(r,0));window.document.querySelector(".sl-guardian-notice-actions button").click();await assert.rejects(cancelled,/not submitted/);assert.equal(calls,0);assert.equal(seen,false);
 const first=check(mock(true,"allowed"),"posts","Synthetic");await new Promise(r=>setTimeout(r,0));assert.equal(calls,0);const dialog=window.document.querySelector(".sl-guardian-notice");assert.ok(dialog);assert.match(dialog.textContent,/OpenAI/);dialog.querySelector(".is-primary").click();assert.equal(await first,true);
 assert.equal(calls,1);assert.equal(seen,true);
 for(const status of ["blocked","rate","unavailable"])await assert.rejects(()=>check(mock(true,status),"comments","Synthetic"));
 assert.equal(await check(mock(true,"off"),"chat","Synthetic"),false);
 await assert.rejects(()=>check({...mock(true,"allowed"),functions:{invoke:async()=>({error:{message:"offline"}})}},"chat","Synthetic"));
 // If Guardian is switched ON while an open page has a cached OFF state, only
 // an explicit moderation-required database response permits one safe retry.
 let modeCalls=0,writes=0,edgeCalls=0;
 const changingClient={
   rpc:async()=>({data:++modeCalls===1?false:true}),
   functions:{invoke:async()=>{edgeCalls++;return {data:{status:"allowed"}};}}
 };
 const result=await window.StudyLabGuardianInsert(changingClient,"posts","Synthetic",async()=>{
   writes++;return writes===1?{error:{code:"23514",message:"Guardian: moderation approval required. Refresh StudyLab and try again."}}:{data:{id:"ok"},error:null};
 });
 assert.equal(writes,2);assert.equal(modeCalls,2);assert.equal(edgeCalls,1);assert.equal(result.data.id,"ok");
 dom.window.close();console.log("PASS: Guardian OFF bypass, independent custom-word preview, synchronous AI moderation, privacy notice and stale-setting retry.");
})().catch(e=>{console.error(e);process.exitCode=1});
