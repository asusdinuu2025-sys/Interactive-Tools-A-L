/* Real navigation script, synthetic DOM; no production writes. */
const assert=require("node:assert/strict");
const {JSDOM}=require("jsdom");
const {readFileSync}=require("node:fs");
const code=readFileSync("assets/js/home-sidebar.js","utf8");
const css=readFileSync("assets/css/home-responsive-navigation.css","utf8");
const html=readFileSync("index.html","utf8");
const dom=new JSDOM(html,{url:"https://example.invalid/",runScripts:"outside-only",pretendToBeVisual:true});
const w=dom.window,d=w.document,media=new Map();
let width=1536,height=768,coarse=false,visited="";
const calc=q=>q.includes("prefers-reduced-motion")?false:q.includes("pointer: coarse")?coarse&&height<=520:q.includes("600px")?width<=600:q.includes("max-width")?width>=800&&width<1180&&height>=421:q.includes("1180px")?width>=1180:false;
w.matchMedia=q=>{if(!media.has(q)){const callbacks=[];media.set(q,{get matches(){return calc(q)},addEventListener(_type,cb){callbacks.push(cb)},callbacks});}return media.get(q)};
w.HTMLElement.prototype.scrollTo=function(){};
w.HTMLElement.prototype.scrollIntoView=function(){visited=this.id};
d.querySelector("header").getBoundingClientRect=()=>({bottom:height<421?65:88,top:10});
const initialSidebar=d.getElementById("studyLabHomeNavigation");
const initialMenu=d.querySelector(".sl-home-mobile-nav-toggle");
assert.equal(initialSidebar.querySelectorAll(".sl-home-nav-item").length,9);
assert.equal(initialMenu.getAttribute("aria-controls"),initialSidebar.id);
const pet=d.createElement("button");pet.id="studylabPetLauncher";d.body.append(pet);
const chat=d.createElement("div");chat.setAttribute("data-study-chat","");
chat.innerHTML='<button type="button" data-chat-button></button>';d.body.append(chat);
w.eval(code);
assert.equal(d.getElementById("studyLabHomeNavigation"),initialSidebar,"startup must retain the initial sidebar");
assert.equal(d.querySelector(".sl-home-mobile-nav-toggle"),initialMenu);
const layout=d.getElementById("studyLabHomeLayout"),rail=d.querySelector(".sl-home-sidebar"),toggle=d.querySelector(".sl-home-mobile-nav-toggle"),collapse=rail.querySelector(".sl-home-sidebar-collapse"),shade=d.querySelector(".sl-home-nav-shade");
const mode=()=>layout.dataset.navPresentation;
const resize=(x,y,t=false)=>{width=x;height=y;coarse=t;for(const m of media.values())for(const cb of m.callbacks)cb(m);w.dispatchEvent(new w.Event("resize"));};
const assertDrawer=()=>{assert.equal(mode(),"drawer");assert.equal(rail.querySelector(".sl-home-sidebar-scroll"),null);assert.equal(rail.querySelector(".sl-home-sidebar-nav").parentNode,rail);assert.equal(toggle.hidden,false);assert.ok(rail.hasAttribute("inert"));assert.equal(shade.hidden,true);toggle.click();assert.ok(rail.classList.contains("is-mobile-open"));assert.equal(rail.hasAttribute("inert"),false);assert.equal(toggle.getAttribute("aria-expanded"),"true");};
assert.equal(mode(),"desktop");assert.equal(toggle.hidden,true);assert.equal(rail.classList.contains("is-collapsed"),false);
const scroll=rail.querySelector(".sl-home-sidebar-scroll"),scrollBody=scroll.querySelector(".sl-home-sidebar-scroll-body");
assert.equal(rail.querySelector(".sl-home-sidebar-scroll-more"),null,"native scrollbar needs no separate control");
assert.equal(scrollBody.querySelector(".sl-home-quick-actions"),rail.querySelector(".sl-home-quick-actions"));
assert.equal(rail.querySelector(".sl-home-sidebar-head").parentNode,rail,"header must remain outside the scrolling body");
assert.equal(scroll.parentNode,rail);
assert.match(css,/overflow-y:auto;overflow-x:hidden/);
assert.equal(rail.querySelector(".sl-home-quick-actions").children.length,5);
assert.match(html,/data-sidebar-plus aria-label="Plus Studio"/);
collapse.click();assert.ok(rail.classList.contains("is-collapsed"));
resize(1100,700);assert.equal(mode(),"rail");assert.ok(rail.classList.contains("is-collapsed"));assert.equal(rail.querySelector(".sl-home-quick-actions").children.length,0);
collapse.click();assert.ok(rail.classList.contains("is-compact-expanded"));
rail.querySelector('[data-nav-id="past-papers"]').click();assert.equal(visited,"past-papers");assert.ok(rail.classList.contains("is-collapsed"));
resize(820,1100,true);assert.equal(mode(),"rail");
resize(390,844,true);assertDrawer();assert.equal(d.activeElement,collapse);
w.document.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape",bubbles:true}));assert.equal(toggle.getAttribute("aria-expanded"),"false");assert.equal(d.activeElement,toggle);
toggle.click();rail.querySelector('[data-nav-id="live-study-room"]').click();assert.equal(visited,"live-study-room");assert.ok(rail.hasAttribute("inert"));
resize(844,390,true);assertDrawer();shade.click();assert.ok(rail.hasAttribute("inert"));
resize(480,720);assertDrawer();collapse.click();assert.ok(rail.hasAttribute("inert"));
resize(1180,720);assert.equal(mode(),"desktop");assert.ok(rail.classList.contains("is-collapsed"));assert.equal(rail.hasAttribute("inert"),false);
assert.equal(rail.querySelector(".sl-home-quick-actions").children.length,5);assert.equal(d.querySelectorAll("#studylabPetLauncher").length,1);assert.equal(d.querySelectorAll(".sl-home-sidebar").length,1);assert.equal(rail.querySelectorAll(".sl-home-nav-item").length,9);
assert.match(css,/@media \(min-width:800px\) and \(min-height:421px\)/);
assert.match(css,/direction:rtl;scrollbar-width:thin/);assert.match(css,/direction:ltr;display:flex/);assert.match(css,/overscroll-behavior-y:contain/);
assert.match(css,/\.sl-home-sidebar\.is-mobile-open/);
assert.match(css,/100dvh/);assert.match(css,/sl-responsive-header-clearance/);assert.match(html,/home-responsive-navigation\.css\?v=\d+"/);
async function checkTabletTransition(){
  const modules=["feed-drawer","studylab-workspace","studylab-social"];
  const result={data:[],error:null},user={id:"fixture-user"};
  let reads=0;
  w.StudyLabAccount={
    ready:Promise.resolve(),
    getUser:()=>user,
    client:{
      auth:{refreshSession:async()=>({data:{user}})},
      rpc:async()=>result,
      channel:()=>({on(){return this;},subscribe(){return this;}}),
      from(table){
        return {
          select(){return this;},eq(){return this;},order(){return this;},
          limit(){return this;},gte(){return this;},in(){return this;},
          then(resolve){
            if(table==="studylab_social_posts")reads++;
            return resolve(result);
          }
        };
      }
    }
  };
  modules.forEach(name=>w.eval(readFileSync("assets/js/"+name+".js","utf8")));
  w.StudyLabWorkspace.mountHome();
  const social=d.getElementById("studyLabFeedPanel");
  const feedToggle=d.querySelector(".sl-feed-toggle");
  const socialShortcut=d.querySelector(".sl-feed-floating-shortcut");
  const content=layout.querySelector(".sl-home-content");
  const backdrop=layout.querySelector(".sl-feed-backdrop");
  const continueCard=d.querySelector(".slws-home-continue");
  const stream=social.querySelector(".sl-feed-stream");
  const composer=social.querySelector(".sl-feed-compose");
  const editor=composer.querySelector(".sl-feed-editor");
  const controls=social.querySelector(".sl-phone-feed-controls");
  const transition=(name,x,y)=>{
    d.documentElement.dataset.slLayout=name;
    d.documentElement.toggleAttribute("data-sl-tablet",name==="tablet");
    resize(x,y,true);
    w.dispatchEvent(new w.CustomEvent("studylab:layout-change"));
  };
  const feedIdle=()=>new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error("Social feed did not finish loading")),2000);
    social.addEventListener("studylab:social-feed-idle",()=>{
      clearTimeout(timeout);
      resolve();
    },{once:true});
  });
  const idle=feedIdle();
  feedToggle.click();
  await idle;
  const refresh=feedIdle();
  social.querySelector('button[data-feed-sort="popular"]').click();
  await refresh;
  composer.querySelector(".sl-feed-create-trigger").click();
  editor.value="Keep this unfinished post";
  const text=editor.firstChild;
  d.getSelection().setBaseAndExtent(text,5,text,9);
  stream.scrollTop=165;
  assert.equal(controls.hidden,true);
  assert.equal(reads,2);

  transition("tablet",820,1180);
  assert.equal(rail.querySelector("#studylabPetLauncher"),pet);
  assert.ok(rail.contains(socialShortcut));
  assert.equal(continueCard.parentElement.className,"sl-home-intro-row");
  assert.equal(social.dataset.phoneFeed,"true");
  assert.equal(social.getAttribute("aria-hidden"),"false");
  assert.equal(content.inert,true);
  assert.equal(backdrop.hidden,true);
  assert.equal(controls.hidden,false);
  assert.ok(controls.contains(composer));
  assert.equal(social.querySelector(".sl-feed-sortbar select").value,"popular");
  assert.equal(editor.textContent,"Keep this unfinished post");
  assert.equal(d.activeElement,editor);
  assert.equal(d.getSelection().toString(),"this");
  assert.equal(stream.scrollTop,165);
  controls.querySelector(".sl-phone-friends").click();

  transition("desktop",1920,1080);
  assert.equal(rail.querySelector("#studylabPetLauncher"),pet);
  assert.equal(socialShortcut.parentElement,d.body);
  assert.equal(continueCard.parentElement.className,"sl-home-intro-copy");
  assert.equal(social.hasAttribute("data-phone-feed"),false);
  assert.equal(social.getAttribute("aria-hidden"),"false");
  assert.equal(content.inert,false);
  assert.equal(backdrop.hidden,false);
  assert.equal(controls.hidden,true);
  assert.equal(controls.querySelector("details").open,true);
  assert.equal(social.querySelector('button[data-feed-sort="popular"]').getAttribute("aria-pressed"),"true");
  assert.equal(editor.textContent,"Keep this unfinished post");
  assert.equal(stream.scrollTop,165);
  assert.equal(reads,2);
  assert.equal(d.querySelectorAll(".slws-home-continue").length,1);
  assert.equal(d.querySelectorAll(".sl-feed-compose").length,1);
}

checkTabletTransition().then(()=>{
  console.log("PASS: responsive navigation and tablet/wide transitions preserve the open Social panel, draft selection, feed sort and scroll, and workspace activity.");
}).catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>dom.window.close());
