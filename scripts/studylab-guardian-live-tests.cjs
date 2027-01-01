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
 let calls=0;
 const {JSDOM}=require("jsdom");const dom=new JSDOM("<!doctype html><body></body>",{url:"https://example.test/"});const window=dom.window;window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 const storageMap=new Map();const storage={getItem:key=>storageMap.get(key)||null,setItem:(key,value)=>storageMap.set(key,value)};
 new Function("window","sessionStorage",source)(window,storage);
 const mock=(enabled,status,error)=>({rpc:async()=>({data:{ai:enabled,spam:false,links:false,custom_words:false}}),functions:{invoke:async()=>{calls++;return {data:{status},error}}}});
 const check=window.StudyLabGuardianCheck;
 assert.equal(await check(mock(false,"blocked"),"chat","Synthetic"),false);
 assert.equal(calls,0,"Guardian OFF with no filters must not call the moderation Edge Function");
 // Production may be one migration behind and lack the filter-state RPC.
 // A missing-RPC fallback must allow writes on all three surfaces while the
 // database trigger remains the final authority for enabled Guardian checks.
 const missingStateRpc={
   rpc:async()=>({data:null,error:{code:"PGRST202",message:"Could not find the function public.studylab_guardian_filter_state(p_surface) in the schema cache"}}),
   functions:{invoke:async()=>{throw Error("Guardian OFF must not call AI moderation");}}
 };
 for(const surface of ["chat","posts","comments"]){
   assert.equal(await check(missingStateRpc,surface,"Synthetic"),false,`${surface}: missing state RPC should use the safe OFF fallback`);
   const write=await window.StudyLabGuardianInsert(missingStateRpc,surface,"Synthetic",async()=>({data:{id:surface},error:null}));
   assert.equal(write.data.id,surface,`${surface}: write should proceed when the state RPC is missing and DB Guardian is OFF`);
 }
 let previewCalls=0;
 const customOnly={rpc:async()=>({data:{ai:false,spam:false,links:false,custom_words:true}}),functions:{invoke:async()=>{calls++;return {data:{status:"allowed"}};}}};
 const cancelledCustom=check(customOnly,"chat","Synthetic",false,()=>previewCalls++);
 await new Promise(r=>setTimeout(r,0));
 assert.equal(previewCalls,1);
 assert.match(window.document.querySelector(".sl-guardian-notice").textContent,/not sent to OpenAI/);
 window.document.querySelector(".sl-guardian-notice-actions button").click();
 await assert.rejects(cancelledCustom,/not submitted/);
 const customCheck=check(customOnly,"chat","Synthetic",false,()=>previewCalls++);
 await new Promise(r=>setTimeout(r,0));
 assert.equal(previewCalls,2);
 window.document.querySelector(".sl-guardian-notice .is-primary").click();
 assert.equal(await customCheck,false,"custom-word-only screening must not invoke AI");
 assert.equal(calls,0);
 const first=check(mock(true,"allowed"),"posts","Synthetic");await new Promise(r=>setTimeout(r,0));assert.equal(calls,0);const dialog=window.document.querySelector(".sl-guardian-notice");assert.ok(dialog);assert.match(dialog.textContent,/OpenAI/);dialog.querySelector(".is-primary").click();assert.equal(await first,true);
 assert.equal(calls,1);assert.equal(storageMap.get("studylab-guardian-ai-notice-v1"),"yes");
 for(const status of ["blocked","rate","unavailable"])await assert.rejects(()=>check(mock(true,status),"comments","Synthetic"));
 assert.equal(await check(mock(true,"off"),"chat","Synthetic"),false);
 await assert.rejects(()=>check({...mock(true,"allowed"),functions:{invoke:async()=>({error:{message:"offline"}})}},"chat","Synthetic"));
 // If Guardian is switched ON while an open page has a cached OFF state, only
 // an explicit moderation-required database response permits one safe retry.
 let modeCalls=0,writes=0,edgeCalls=0;
 const changingClient={
   rpc:async()=>({data:++modeCalls===1?{ai:false,spam:false,links:false,custom_words:false}:{ai:true,spam:false,links:false,custom_words:false}}),
   functions:{invoke:async()=>{edgeCalls++;return {data:{status:"allowed"}};}}
 };
 const result=await window.StudyLabGuardianInsert(changingClient,"posts","Synthetic",async()=>{
   writes++;return writes===1?{error:{code:"23514",message:"Guardian: moderation approval required. Refresh StudyLab and try again."}}:{data:{id:"ok"},error:null};
 });
 assert.equal(writes,2);assert.equal(modeCalls,2);assert.equal(edgeCalls,1);assert.equal(result.data.id,"ok");
 dom.window.close();console.log("PASS: Guardian OFF bypass, independent custom-word preview, synchronous AI moderation, privacy notice and stale-setting retry.");
})().catch(e=>{console.error(e);process.exitCode=1});
