/* Part 6 view adapters: the original modules remain the source of truth. */
(() => {
"use strict";
const d=document,$=id=>d.getElementById(id);
const el=(tag,cls,txt)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
const set=(n,v)=>{if(n&&n.textContent!==String(v??""))n.textContent=String(v??"");};
let mounted=false,xpCache=false,xpOwner="";
function mount(){
 if(mounted||!$("view-tracker")||!$("view-ranks")||!$("view-prep")||!$("view-progress"))return false;
 const analytics=$("slLocalStudyAnalytics"),board=$("leaderboardList"),prep=$("slPreparationPanel"),progress=$("slStreakPanel");
 if(!analytics||!board)return false;
 mounted=true;

 // Tracker: mirror values produced by the existing cloud/local analytics renderer.
 const recentHost=$("view-tracker").querySelector(".divide-y");
 function syncAnalytics(){
  set($("statTime"),$("slTotal")?.textContent||"—");
  set($("statSubjects"),$("slSubjects")?.textContent||"—");
  set($("statTop"),$("slTop")?.textContent||"—");
  const source=$("slSessionHistory");if(!source||!recentHost)return;
  const rows=[...source.querySelectorAll(".sl-row")];recentHost.replaceChildren();
  if(!rows.length){const empty=el("div","py-2.5",source.textContent.trim()||"No confirmed study sessions yet.");empty.style.color="var(--muted)";recentHost.append(empty);return;}
  rows.slice(0,4).forEach(row=>{
   const p=[...row.children],line=el("div","flex items-center justify-between py-2.5");
   const name=el("span","font-medium",p[0]?.textContent||"Study session"),date=el("span","",p[1]?.textContent||""),duration=el("strong","tabular-nums",p[2]?.textContent||"");
   date.style.color="var(--muted)";line.append(name,date,duration);recentHost.append(line);
  });
 }
 const ranges={today:"today","7d":"7","30d":"30",all:"all"};
 d.querySelectorAll("#analyticsFilters button").forEach(btn=>btn.addEventListener("click",()=>{
  d.querySelectorAll("#analyticsFilters button").forEach(b=>{b.classList.remove("tab-pill","active");b.style.color="var(--muted)";});
  btn.classList.add("tab-pill","active");btn.style.color="";
  analytics.querySelector('[data-period="'+ranges[btn.dataset.range]+'"]')?.click();
  setTimeout(syncAnalytics,0);
 }));
 new MutationObserver(syncAnalytics).observe(analytics,{childList:true,subtree:true,characterData:true});
 syncAnalytics();

 // Ranks: render from the existing realtime Supabase leaderboard rows.
 const target=$("leaderboardRows");
 function syncBoard(){
  target.replaceChildren();
  const rows=[...board.querySelectorAll(".room-rank[data-user-id]")];
  if(!rows.length){const empty=el("div","text-center py-5 text-[12px]",board.textContent.trim()||"Loading live rankings…");empty.style.color="var(--muted)";target.append(empty);return;}
  const minutes=row=>{const t=row.querySelector(".room-time")?.textContent||"";return Number((t.match(/(\d+(?:\.\d+)?)\s*h/i)||[])[1]||0)*60+Number((t.match(/(\d+(?:\.\d+)?)\s*m/i)||[])[1]||0);};
  const max=Math.max(1,...rows.map(minutes));
  rows.forEach((row,i)=>{
   const item=el("div","sl-card px-3.5 py-2.5 flex items-center gap-3");
   const rank=el("div","w-7 text-center font-extrabold text-[12px]","#"+(row.querySelector(".room-rank-number")?.textContent||i+1));rank.style.color=i===0?"#f59e0b":"var(--muted)";
   const body=el("div","flex-1 min-w-0"),head=el("div","flex items-center justify-between gap-2 mb-1"),identity=el("span","text-[12.5px] font-bold truncate");
   identity.append(el("span","",row.querySelector(".room-rank-info strong")?.textContent||"Student"));
   const sub=el("span","font-normal text-[10.5px]"," · "+(row.querySelector(".room-rank-subject")?.textContent||"—"));sub.style.color="var(--muted)";identity.append(sub);
   head.append(identity,el("span","text-[12.5px] font-extrabold tabular-nums",row.querySelector(".room-time")?.textContent||"—"));
   const track=el("div","h-1.5 w-full rounded-full overflow-hidden");track.style.background="rgba(148,163,184,0.16)";
   const fill=el("div","h-full rounded-full");fill.style.width=Math.max(0,Math.min(100,minutes(row)/max*100))+"%";fill.style.background="linear-gradient(90deg, var(--accent), var(--accent-2))";track.append(fill);
   body.append(head,track);item.append(rank,body);target.append(item);
  });
 }
 new MutationObserver(syncBoard).observe(board,{childList:true,subtree:true,characterData:true,attributes:true});syncBoard();
 const groups=$("view-ranks").querySelectorAll(":scope > .sl-panel > div:first-child > div:last-child > div");
 const scope=groups[0]?.querySelectorAll("button")||[],period=groups[1]?.querySelectorAll("button")||[];
 scope[0]?.addEventListener("click",()=>$("islandBoardTab")?.click());scope[1]?.addEventListener("click",()=>$("batchBoardTab")?.click());
 period[0]?.addEventListener("click",()=>$("dailyBoardTab")?.click());period[1]?.addEventListener("click",()=>$("weeklyBoardTab")?.click());
 [["islandBoardTab",scope[0]],["batchBoardTab",scope[1]],["dailyBoardTab",period[0]],["weeklyBoardTab",period[1]]].forEach(([id,button])=>{
  if(!button||!$(id))return;new MutationObserver(()=>{const on=$(id).classList.contains("active");button.classList.toggle("tab-pill",on);button.classList.toggle("active",on);button.style.color=on?"":"var(--muted)";}).observe($(id),{attributes:true,attributeFilter:["class"]});
 });

 // 3A Prep: mirror the active Combined Maths lesson catalogue and forward
 // completion changes to the original control, preserving the existing RPC.
 const syllabus=$("syllabusList");
 function syncPrep(){
  if(!prep||!syllabus)return;
  prep.hidden=true;prep.setAttribute("aria-hidden","true");
  if(prep.querySelector(".sl-prep-lock-banner")){syllabus.replaceChildren(el("div","text-center py-5 text-[12px]","Personal syllabus progress is available when 3A Preparation is unlocked."));syllabus.firstElementChild.style.color="var(--muted)";return;}
  const subjectButtons=[...prep.querySelectorAll(".sl-prep-emblem")];
  const maths=subjectButtons.find(b=>/Combined Maths|Combined Mathematics/i.test(b.textContent));
  if(maths&&maths.getAttribute("aria-pressed")!=="true")maths.click();
  const rows=[...prep.querySelectorAll(".sl-prep-comparison-row")];
  const cards=[...$("view-prep").querySelectorAll(".grid.grid-cols-1.sm\\:grid-cols-3 > .sl-card")];
  rows.forEach(row=>{const name=row.querySelector("span")?.textContent||"",score=row.querySelector("strong")?.textContent||"—";const i=["Combined Maths","Physics","Chemistry"].findIndex(n=>name.includes(n==="Combined Maths"?"Mathematics":n));if(i>=0&&cards[i])set(cards[i].querySelector(".text-\\[18px\\]"),score);});
  const toolbar=prep.querySelector(".sl-prep-toolbar"),overall=$("view-prep").querySelector(".sl-panel > div:first-child > span");
  const match=toolbar?.textContent.match(/Overall preparation:\s*([\d.]+%|locked)/i);if(match&&overall)set(overall,"Overall: "+match[1]);
  const list=prep.querySelector(".sl-prep-lesson-list");if(!list)return;
  const source=[...list.querySelectorAll(".sl-prep-compact-card")];syllabus.replaceChildren();
  if(!source.length){const empty=el("div","text-center py-5 text-[12px]",prep.hidden?"Preparation records are loading…":"No syllabus lessons are available yet.");empty.style.color="var(--muted)";syllabus.append(empty);return;}
  source.forEach((card,i)=>{
   const original=card.querySelector("input.sl-prep-circle"),title=card.querySelector(".sl-prep-topic-name")?.textContent||card.querySelector(".sl-prep-lesson-title")?.textContent||"Lesson "+(i+1);
   const m=title.match(/^([\d.]+)\s*[·.-]\s*(.*)$/),code=m?.[1]||String(i+1).padStart(2,"0"),name=m?.[2]||title;
   const paper=card.querySelectorAll(".sl-prep-compact-section")[1],count=paper?.querySelector("small")?.textContent?.trim()||"0 / 0";
   const item=el("div","sl-card px-3.5 py-2.5 flex items-center justify-between gap-2"),label=el("label","flex items-center gap-2.5 min-w-0 cursor-pointer");
   const check=el("input","accent-blue-500 w-3.5 h-3.5 shrink-0");check.type="checkbox";check.checked=!!original?.checked;check.disabled=!original||original.disabled;
   if(original)check.addEventListener("change",()=>{if(original.checked!==check.checked)original.click();});
   const copy=el("div","min-w-0");copy.append(el("div","text-[12.5px] font-semibold truncate",code+" · "+name));
   const detail=el("div","text-[10.5px]","Past-paper questions: "+count);detail.style.color="var(--muted)";copy.append(detail);
   label.append(check,copy);const chevron=el("span","text-[11px] shrink-0","▾");chevron.style.color="var(--muted)";item.append(label,chevron);syllabus.append(item);
  });
 }
 if(prep)new MutationObserver(syncPrep).observe(prep,{childList:true,subtree:true,characterData:true,attributes:true});syncPrep();

 // Progress: use existing XP profile, streak, level collection and achievement DOM.
 const levels=$("levelsGrid"),achievements=$("achGrid"),levelsBtn=$("subLevelsBtn"),achBtn=$("subAchBtn");
 levelsBtn?.addEventListener("click",()=>{levelsBtn.classList.add("tab-pill","active");achBtn?.classList.remove("tab-pill","active");levels?.classList.remove("hidden");achievements?.classList.add("hidden");achievements?.classList.remove("grid");});
 achBtn?.addEventListener("click",()=>{achBtn.classList.add("tab-pill","active");levelsBtn?.classList.remove("tab-pill","active");levels?.classList.add("hidden");achievements?.classList.remove("hidden");achievements?.classList.add("grid");});
 async function syncProgress(){
  if(!progress)return;
  const user=window.StudyLabAccount?.getUser?.();
  if(user?.id!==xpOwner){xpOwner=user?.id||"";xpCache=false;}
  if(user&&!user.is_anonymous&&window.StudyLabXP?.profileStats&&xpCache===false){try{xpCache=await window.StudyLabXP.profileStats(user.id);}catch(_){xpCache=null;}}
  const slot=progress.querySelector(".sl-xp-progress"),bar=slot?.querySelector(".sl-xp-progress-bar"),stateLabel=slot?.querySelector(".sl-xp-caption")?.textContent||"";
  const state=progress.querySelector(".sl-room-collection[data-collection-key='levels'] .sl-room-collection-grid");
  const ach=progress.querySelector(".sl-room-collection[data-collection-key='achievements'] .sl-room-collection-grid");
  const top=$("view-progress").querySelector(".sl-panel:first-child");
  const badge=top?.querySelector(".w-12"),heading=top?.querySelector(".text-\\[15px\\].font-bold"),sub=top?.querySelector(".text-\\[11px\\]");
  const pct=bar&&!bar.hidden?Math.max(0,Math.min(100,Number(bar.value)||0)):0;
  set(badge,xpCache?.level?"L"+xpCache.level:"L—");
  set(heading,xpCache?"Level "+xpCache.level+" · "+(progress.querySelector(".sl-room-level-name")?.textContent||""):"Level unavailable");
  set(sub,xpCache?(xpCache.points+" XP · "+stateLabel):"Sign in to view your XP progress");
  const pctText=top?.querySelector(".text-\\[12px\\].font-bold");set(pctText,Math.floor(pct)+"% to next level");
  const fill=top?.querySelector(".w-full.h-2 > div");if(fill)fill.style.width=pct+"%";
  const streak=["slCurrentStreak","slBestStreak","slActiveDays","slWeeklyFocus"].map(id=>$(id)?.textContent||"—");
  top?.querySelectorAll(".grid > .sl-card").forEach((card,i)=>set(card.querySelector(".text-\\[15px\\].font-bold"),streak[i]||"—"));
  if(state&&levels){
   const src=[...state.querySelectorAll(".sl-room-collection-card")];levels.replaceChildren(...src.map((source,i)=>{
    const locked=source.dataset.state==="locked",card=el("div","sl-card p-3 text-center"+(locked?" opacity-50":"")),n=source.dataset.level||i+1;
    const icon=el("div","w-10 h-10 rounded-xl mx-auto mb-2 flex items-center justify-center font-extrabold text-[12px]"+(!locked?" text-white":""));icon.textContent="L"+n;icon.style.background=locked?"var(--card-hover)":"linear-gradient(135deg, var(--accent), var(--accent-2))";
    card.append(icon,el("div","text-[12px] font-bold","Level "+n),el("div","text-[10px]",source.querySelector(".sl-room-collection-meta")?.textContent||""));return card;
   }));
   const unlocked=src.filter(x=>["unlocked","current"].includes(x.dataset.state)).length;set(levelsBtn,"Level Collection ("+unlocked+"/"+src.length+")");
  }
  if(ach&&achievements){
   const src=[...ach.querySelectorAll(".sl-room-collection-card")];achievements.replaceChildren(...src.map(source=>{
    const ok=source.dataset.state==="unlocked",card=el("div","sl-card p-3 flex items-center justify-between gap-2"+(!ok?" opacity-55":"")),copy=el("div");
    copy.append(el("div","text-[12.5px] font-bold",source.querySelector(".sl-room-collection-label")?.textContent||"Achievement"));
    const desc=el("div","text-[10.5px]",source.querySelector(".sl-room-collection-meta")?.textContent||"");desc.style.color="var(--muted)";copy.append(desc);
    const status=el("span","text-[10px] font-bold",ok?"✓":"Locked");status.style.color=ok?"var(--success)":"var(--muted)";card.append(copy,status);return card;
   }));
   const unlocked=src.filter(x=>x.dataset.state==="unlocked").length;set(achBtn,"Achievements ("+unlocked+"/"+src.length+")");
  }
 }
 if(progress)new MutationObserver(()=>{void syncProgress();}).observe(progress,{childList:true,subtree:true,characterData:true,attributes:true});
 ["studylab:study-history-updated","studylab:xp-changed","studylab-profile-updated","studylab:achievement-records"].forEach(name=>window.addEventListener(name,()=>{if(name==="studylab:xp-changed"||name==="studylab-profile-updated")xpCache=false;void syncProgress();}));
 void syncProgress();
 return true;
}
if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",()=>{if(!mount()){const o=new MutationObserver(()=>{if(mount())o.disconnect();});o.observe(d.body,{childList:true,subtree:true});}},{once:true});
else if(!mount()){const o=new MutationObserver(()=>{if(mount())o.disconnect();});o.observe(d.body,{childList:true,subtree:true});}
})();