// Real Chromium geometry checks using a local, synthetic account fixture.
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const http=require("node:http");
const {spawn,spawnSync}=require("node:child_process");
const assert=require("node:assert/strict");

const root=process.cwd();
const userId="00000000-0000-4000-8000-000000000001";
const viewportChecks=[
 {width:360,height:640,phone:true},
 {width:390,height:844,phone:true},
 {width:844,height:390,phone:true},
 {width:800,height:1000,phone:false}
];
const parentPage=`<!doctype html><meta charset="utf-8"><body><pre id="result">PENDING</pre><script>
(async()=>{
 const result=document.getElementById("result");
 const ensure=(value,message)=>{if(!value)throw Error(message);};
 const pause=()=>new Promise(resolve=>setTimeout(resolve,45));
 const cases=${JSON.stringify(viewportChecks)};
 try{
  for(const size of cases){
   const frame=document.createElement("iframe");
   frame.style.cssText="display:block;border:0;width:"+size.width+"px;height:"+size.height+"px";
   frame.src="/fixture?phone="+String(size.phone);
   const loaded=new Promise(resolve=>frame.addEventListener("load",resolve,{once:true}));
   document.body.append(frame);await loaded;
   const w=frame.contentWindow,d=w.document;
   ensure(w.innerWidth===size.width&&w.innerHeight===size.height,"Fixture viewport mismatch");
   await w.StudyLabPlus.openStudio();await pause();
   const studio=d.querySelector(".sl-plus-studio"),layout=studio.querySelector(".sl-plus-studio-layout");
   const preview=studio.querySelector(".sl-plus-studio-preview"),controls=studio.querySelector(".sl-plus-studio-controls");
   const footer=studio.querySelector(".sl-plus-studio-actions");
   const rect=node=>node.getBoundingClientRect();
   const label=size.width+"x"+size.height;
   if(size.phone){
    ensure(studio.classList.contains("sl-plus-phone-page"),label+" missing phone page");
    ensure(Math.abs(rect(studio).width-size.width)<2&&Math.abs(rect(studio).height-size.height)<2,label+" not full-screen "+rect(studio).width+"x"+rect(studio).height);
    ensure(Math.abs(rect(studio).top)<2&&Math.abs(rect(studio).left)<2,label+" unexpected dialog margin");
    ensure(w.getComputedStyle(layout).overflowY==="hidden",label+" whole layout scrolls");
    ensure(w.getComputedStyle(controls).overflowY==="auto",label+" options are not independently scrollable");
    ensure(controls.scrollHeight>controls.clientHeight,label+" cover options should overflow");
    for(const key of ["cover","frame","effect","rank","bubble","pet"]){
     studio.querySelector('[data-category="'+key+'"]').click();await pause();
     const visible=[...preview.children].filter(node=>node.tagName!=="SMALL"&&!node.hidden);
     ensure(visible.length===1&&rect(visible[0]).height>40,label+" "+key+" hidden preview");
     ensure(rect(preview).bottom<=rect(controls).top+1,label+" "+key+" preview below options");
     ensure(rect(controls).height>15,label+" "+key+" insufficient control space");
     ensure(rect(footer).bottom<=size.height+1,label+" "+key+" Apply bar outside viewport");
     const before=rect(preview).top,footerTop=rect(footer).top;
     controls.scrollTop=controls.scrollHeight;await pause();
     ensure(Math.abs(rect(preview).top-before)<1&&Math.abs(rect(footer).top-footerTop)<1,label+" "+key+" preview/action bar moved while scrolling");
    }
    studio.querySelector(".sl-plus-studio-theme").click();await pause();
    ensure(d.documentElement.dataset.theme==="light",label+" theme toggle failed");
    ensure(w.getComputedStyle(studio).backgroundColor==="rgb(243, 246, 252)",label+" light theme style not applied");
   }else{
    ensure(!studio.classList.contains("sl-plus-phone-page"),label+" tablet changed to phone layout");
    ensure(rect(controls).left<rect(preview).left,label+" tablet preview not on right");
    ensure(rect(studio).width<size.width,label+" tablet dialog unexpectedly fullscreen");
   }
   studio.querySelector(".sl-plus-close").click();
   frame.remove();
  }
  result.textContent="PASS_STUDIO_BROWSER";
 }catch(error){result.textContent="FAIL_STUDIO_BROWSER: "+error.stack;}
})();
</script>`;
const fixture=phone=>`<!doctype html><html data-theme="dark" data-sl-layout="${phone?"phone":"tablet"}" ${phone?'data-sl-phone="true"':""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${["main.css","study-room.css","chat.css","studylab-pet.css","studylab-plus.css","studylab-plus-ranks.css","studylab-phone.css"].map(file=>'<link rel="stylesheet" href="/assets/css/'+file+'">').join("")}<style>*{animation:none!important;transition:none!important}</style></head><body><button data-theme-toggle>Theme</button><nav class="sl-phone-nav"></nav><script>
const user={id:"${userId}",is_anonymous:false};
window.StudyLabAccount={ready:Promise.resolve(),getUser:()=>user,getProfile:async()=>({display_name:"Student",username:"student"}),client:{rpc:async()=>({data:null,error:null})}};
document.querySelector("[data-theme-toggle]").onclick=()=>document.documentElement.dataset.theme="light";
</script><script src="/assets/js/studylab-plus.js"></script></body></html>`;
const types={".js":"text/javascript",".css":"text/css",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://localhost");
 if(url.pathname==="/"){res.setHeader("content-type","text/html;charset=utf-8");return res.end(parentPage);}
 if(url.pathname==="/fixture"){res.setHeader("content-type","text/html;charset=utf-8");return res.end(fixture(url.searchParams.get("phone")==="true"));}
 const file=path.resolve(root,"."+url.pathname);
 if(!file.startsWith(path.join(root,"assets")+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end();}
 res.setHeader("content-type",types[path.extname(file)]||"application/octet-stream");fs.createReadStream(file).pipe(res);
});
async function run(){
 const chrome=process.env.CHROME_BIN||["google-chrome","chromium","chromium-browser"].find(name=>spawnSync(name,["--version"],{encoding:"utf8"}).status===0);
 assert.ok(chrome,"Chromium executable required");
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),"sl-studio-browser-"));
 try{
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const url="http://127.0.0.1:"+server.address().port;
  const result=await new Promise((resolve,reject)=>{
   const browser=spawn(chrome,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--no-first-run","--no-default-browser-check","--window-size=1300,1150","--user-data-dir="+profile,"--virtual-time-budget=15000","--dump-dom",url],{stdio:["ignore","pipe","pipe"]});
   let stdout="",stderr="";
   browser.stdout.on("data",chunk=>stdout+=chunk);
   browser.stderr.on("data",chunk=>stderr+=chunk);
   const timeout=setTimeout(()=>{browser.kill("SIGKILL");reject(Error("Chromium fixture timed out"));},45000);
   browser.on("error",err=>{clearTimeout(timeout);reject(err);});
   browser.on("close",code=>{clearTimeout(timeout);resolve({code,stdout,stderr});});
  });
  assert.equal(result.code,0,result.stderr.slice(-1500));
  const output=result.stdout.match(/<pre id="result">([\s\S]*?)<\/pre>/)?.[1]||"No result";
  assert.equal(output,"PASS_STUDIO_BROWSER",output);
  console.log("PASS: actual Chromium geometry at 360x640, 390x844, 844x390 and 800x1000 tablet.");
 }finally{
  server.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
 }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
