/* Additive Study Room UI enhancements. Does not change existing database or session RPCs. */
(() => {
'use strict';
function init(){

  // Desktop mode controller is deliberately independent of the Room Theme menu.
  // A missing/late theme-menu node must never disable the Light/Dark/System buttons.
  const initDesktopRoomMode=()=>{
   const root=document.body;
   if(!root||!root.classList.contains('study-room-page')||document.documentElement.hasAttribute('data-sl-phone'))return;
   if(root.dataset.roomModeController==='ready')return;
   root.dataset.roomModeController='ready';
   const key='studylab-study-room-mode-choice-v2';
   const buttons=[...document.querySelectorAll('[data-room-mode-choice]')];
   if(!buttons.length)return;
   let media=null;
   try{media=window.matchMedia('(prefers-color-scheme: dark)');}catch(_){}
   const valid=value=>['light','dark','system'].includes(value);
   const apply=(choice,save=false)=>{
    const selected=valid(choice)?choice:'system';
    const effective=selected==='system'?(media&&media.matches?'dark':'light'):selected;
    root.dataset.roomMode=effective;
    root.dataset.roomModeChoice=selected;
    buttons.forEach(button=>{
     const active=button.dataset.roomModeChoice===selected;
     button.setAttribute('aria-pressed',String(active));
     button.classList.toggle('is-selected',active);
    });
    if(save){try{localStorage.setItem(key,selected);}catch(_){}}
    document.dispatchEvent(new CustomEvent('studylab:room-mode-change',{detail:{mode:selected,effective}}));
   };
   let initial='system';
   try{const stored=localStorage.getItem(key);if(valid(stored))initial=stored;}catch(_){}
   apply(initial,false);
   // Bind only the actual mode buttons. A document-level capture handler
   // would suppress unrelated delegated/touch click handlers in the Study Room.
   buttons.forEach(button=>button.addEventListener('click',()=>apply(button.dataset.roomModeChoice,true)));
   if(media){
    const onChange=()=>{if(root.dataset.roomModeChoice==='system')apply('system',false);};
    if(typeof media.addEventListener==='function')media.addEventListener('change',onChange);
    else if(typeof media.addListener==='function')media.addListener(onChange);
   }
   window.addEventListener('storage',event=>{if(event.key===key&&valid(event.newValue))apply(event.newValue,false);});
  };
  initDesktopRoomMode();

  // Room appearance is local to this page and does not change the site's global theme.
  const initRoomAppearance=()=>{
   const root=document.body,wrap=document.getElementById('roomAppearance'),trigger=document.getElementById('roomAppearanceTrigger'),menu=document.getElementById('roomAppearanceMenu'),current=document.getElementById('roomAppearanceCurrent');
   if(!root||!wrap||!trigger||!menu||wrap.dataset.initialized==='true')return;
   wrap.dataset.initialized='true';
   const aliases={'midnight-blue':'midnight','forest-green':'forest','warm-sand':'sand'};
   const normalizeTheme=value=>aliases[value]||value;
   const allowed=new Set(['charcoal','mint','midnight','pinky','forest','lavender','sand','ocean']);
   const legacy={dark:'charcoal',light:'mint'};
   const labels={charcoal:'Charcoal',mint:'Mint',midnight:'Midnight Blue',pinky:'Pinky',forest:'Forest Green',lavender:'Lavender',sand:'Warm Sand',ocean:'Ocean'};
   const themeKey='studylab-room-appearance-v1',modeKey='studylab-study-room-mode-choice-v2',legacySharedModeKey='studylab-room-mode-v1';
   let savedTheme='midnight',savedMode='system';
   try{const value=localStorage.getItem(themeKey);if(allowed.has(normalizeTheme(value)))savedTheme=normalizeTheme(value);else if(legacy[value])savedTheme=legacy[value];const explicitMode=localStorage.getItem(modeKey);const olderRoomMode=value?localStorage.getItem(legacySharedModeKey):null;const mode=explicitMode||olderRoomMode;if(['light','dark','system'].includes(mode))savedMode=mode;}catch(_){}
   const mobileRoom=document.documentElement.hasAttribute('data-sl-phone');
   if(mobileRoom){const mode=document.documentElement.dataset.themeMode;if(['light','dark','system'].includes(mode))savedMode=mode;}
   const modeButtons=[...document.querySelectorAll('[data-room-mode-choice]')];
    const glowStyle=document.createElement("style");
    glowStyle.textContent='.room-avatar.slr-neon-avatar{position:relative!important;isolation:isolate;overflow:visible!important;border-radius:50%!important;aspect-ratio:1/1} .room-avatar.slr-neon-avatar>svg{display:block;width:72%;height:72%;overflow:visible;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}';
    document.head.appendChild(glowStyle);
   let systemQuery=null;
   try{systemQuery=window.matchMedia('(prefers-color-scheme: dark)');}catch(_){}
   const close=()=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');};
   const animateAppearance=(apply,changed)=>{
    if(window.StudyLabThemeMotion)window.StudyLabThemeMotion.run(apply,changed);
    else apply();
   };
   const selectMode=(mode,save=true)=>{
    const effective=mode==='system'?(systemQuery&&systemQuery.matches?'dark':'light'):mode;
    animateAppearance(()=>applyMode(mode,save),root.dataset.roomMode!==effective);
   };
   const selectTheme=theme=>animateAppearance(()=>{applyTheme(theme,true);close();trigger.focus();},root.dataset.roomTheme!==theme);

   const applyMode=(mode,save=true)=>{
    const choice=['light','dark','system'].includes(mode)?mode:'system';
    const effective=choice==='system'?(systemQuery&&systemQuery.matches?'dark':'light'):choice;
    root.dataset.roomMode=effective;
    root.dataset.roomModeChoice=choice;
    root.dataset.roomModeChoice=choice;
    modeButtons.forEach(button=>{const selected=button.dataset.roomModeChoice===choice;button.setAttribute('aria-pressed',String(selected));button.classList.toggle('is-selected',selected);});
    if(save){try{localStorage.setItem(modeKey,choice);}catch(_){}}
    document.dispatchEvent(new CustomEvent('studylab:room-mode-change',{detail:{mode:choice,effective}}));
   };
   const applyTheme=(value,announce=false)=>{
    const normalized=normalizeTheme(value);
    const theme=allowed.has(normalized)?normalized:'midnight';
    const previous=root.dataset.roomTheme||'midnight';
    root.dataset.roomTheme=theme;
    if(current)current.textContent=labels[theme];
    menu.querySelectorAll('[data-room-theme-choice]').forEach(option=>{
     const selected=option.dataset.roomThemeChoice===theme;
     option.setAttribute('aria-checked',String(selected));
     option.classList.toggle('is-selected',selected);
    });
    try{localStorage.setItem(themeKey,theme);}catch(_){}
    if(announce&&previous!==theme)document.dispatchEvent(new CustomEvent('studylab:room-theme-change',{detail:{theme,previous}}));
   };

   // Decorative backdrop preference is local to Study Room and is ON unless
   // the user has explicitly disabled it. It never changes room sessions.
   const doodlesKey='studylab-room-doodles-v1';
   const doodlesButton=document.getElementById('roomDoodlesToggle');
   const applyDoodles=(enabled,save=false)=>{
    const on=Boolean(enabled);
    root.dataset.roomDoodles=on?'on':'off';
    if(doodlesButton){
     doodlesButton.setAttribute('aria-pressed',String(on));
     doodlesButton.setAttribute('aria-label',on?'Doodles on. Hide background doodles':'Doodles off. Show background doodles');
     doodlesButton.classList.toggle('is-selected',on);
     const state=doodlesButton.querySelector('.room-doodles-state');
     if(state && state.textContent!==(on?'On':'Off'))state.textContent=on?'On':'Off';
    }
    if(save){try{localStorage.setItem(doodlesKey,on?'on':'off')}catch(_){}}
   };
   applyDoodles(root.dataset.roomDoodles!=='off');
   doodlesButton?.addEventListener('click',()=>applyDoodles(root.dataset.roomDoodles!=='on',true));
   window.addEventListener('storage',event=>{
    if(event.key===doodlesKey)applyDoodles(event.newValue!=='off',false);
   });
   const desktopModeManaged=root.dataset.roomModeController==='ready';
   if(!desktopModeManaged){
    modeButtons.forEach(button=>button.addEventListener('click',()=>selectMode(button.dataset.roomModeChoice)));
    window.addEventListener('storage',event=>{if(!mobileRoom&&event.key===modeKey&&['light','dark','system'].includes(event.newValue))selectMode(event.newValue,false);});
    if(systemQuery&&typeof systemQuery.addEventListener==='function')systemQuery.addEventListener('change',()=>{if(root.dataset.roomModeChoice==='system')selectMode('system',false);});
   }
   trigger.addEventListener('click',()=>{const opening=menu.hidden;menu.hidden=!opening;trigger.setAttribute('aria-expanded',String(opening));});
   menu.querySelectorAll('[data-room-theme-choice]').forEach(option=>option.addEventListener('click',()=>selectTheme(option.dataset.roomThemeChoice)));
   document.addEventListener('click',event=>{if(!wrap.contains(event.target))close();});
   document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){close();trigger.focus();}});
   wrap.addEventListener('keydown',event=>{if(event.key==='ArrowDown'&&event.target===trigger){event.preventDefault();menu.querySelector('[data-room-theme-choice]')?.focus();}});
   applyMode(savedMode,false);
   applyTheme(savedTheme);
  };
  initRoomAppearance();

 const hero=document.querySelector('.room-hero'),layout=document.querySelector('.room-layout'),actions=document.querySelector('.room-session-actions'),board=document.getElementById('leaderboardList');
 if(!hero||!layout||!actions||document.getElementById('slrEnhancementsReady'))return;
 const marker=document.createElement('span');marker.id='slrEnhancementsReady';marker.hidden=true;document.querySelector('.room-page')?.append(marker);
 const decorate=()=>{
  if(!board)return;
  // Podium row styling only. The realtime renderer owns the rank number.
  // Never add the old crown pseudo-element or a second leader title.
  [...board.querySelectorAll('.room-rank')].forEach((row,i)=>{
   for(let rank=1;rank<=3;rank++)row.classList.toggle('slr-podium-'+rank,i===rank-1);
   const avatar=row.querySelector('.room-avatar');
   avatar?.classList.remove('slr-crown-avatar');
   avatar?.removeAttribute('data-slr-crown');
   row.querySelector('.slr-leader-title')?.remove();
  });
 }; if(board)new MutationObserver(decorate).observe(board,{childList:true,subtree:true});document.getElementById('weeklyBoardTab')?.addEventListener('click',()=>setTimeout(decorate,0));document.getElementById('dailyBoardTab')?.addEventListener('click',()=>setTimeout(decorate,0));decorate();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
