/* Desktop and tablet Home share one personal dashboard and its account services.
   Phone shell, advertisement component and timer persistence remain independent. */
(() => {
  "use strict";
  const d=document, root=d.documentElement;
  const overview=d.querySelector('#home-overview .homepage-overview-panel');
  const row=overview?.querySelector('.sl-home-intro-row');
  const copy=row?.querySelector('.sl-home-intro-copy');
  const greeting=d.getElementById('homeGreeting');
  const ranks=d.querySelector('[data-home-room-ranks]');
  const carousel=d.getElementById('slDiscoveryCarousel');
  if(!overview||!row||!copy||!greeting||!ranks||root.dataset.slPhone) return;
  const metrics=[["level","Level","M12 3l3 5 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z"],["points","Total XP","M13 2 4 14h7l-1 8 10-12h-7z"],["time","Total Hours","M12 7v5l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0"],["daily","Daily Rank","M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M19 5l-3 3m-8 8-3 3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8"],["rank","Weekly Rank","M8 3h8v6a4 4 0 0 1-8 0zM8 5H3v3a5 5 0 0 0 5 5m8-8h5v3a5 5 0 0 1-5 5m-4 0v5m-5 3h10"],["batchDaily","Batch Daily Rank","M4 7l8-4 8 4-8 4-8-4zm3 2v5c3 3 7 3 10 0V9m3-2v8"],["followers","Followers","M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-5-9a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm3-4a4 4 0 0 1 0 8"],["following","Following","M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0zm4 4h6m-3-3v6"],["tasks","Tasks Completed","M3 6l2 2 4-4m-6 9 2 2 4-4m-6 9 2 2 4-4M12 6h9m-9 7h9m-9 7h9"]];
  const ns="http://www.w3.org/2000/svg";
  const el=(tag,cls,text)=>{const n=d.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  function svg(path){const s=d.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.8');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');const p=d.createElementNS(ns,'path');p.setAttribute('d',path);s.append(p);return s;}
  const account=()=>window.StudyLabAccount;
  const own=()=>{const u=account()?.getUser?.();return u?.id&&!u.is_anonymous?u.id:null;};
  const roomLink=target=>'study-room.html?completeProfile=1&returnTo='+encodeURIComponent('/study-room.html#'+target)+'#'+target;
  async function openProfile(listType){if(!own()){window.StudyLabAuthGateway?.open();return;}const opened=await window.StudyLabProfileView?.open(listType?{listType}:{});if(!opened)window.StudyLabAuthGateway?.open();}
  const hero=el('section','sl-desktop-home-dashboard');hero.setAttribute('aria-label','Personal study dashboard');
  const left=el('div','sl-dhd-left'), identity=el('div','sl-dhd-identity'), identCopy=el('div','sl-dhd-identity-copy');
  const profileButton=el('button','sl-dhd-profile-button');
  profileButton.type='button';
  profileButton.setAttribute('aria-label','Profile picture options');
  profileButton.setAttribute('aria-expanded','false');
  profileButton.addEventListener('click',()=>{
    if(!window.StudyLabProfileView?.toggleHomePhotoMenu?.(profileButton))void openProfile();
  });
  const avatar=el('span','sl-pv-avatar sl-dhd-avatar');
  avatar.innerHTML=window.StudyLabAvatarIcon.markup();
  profileButton.append(avatar);
  const year=el('span','sl-dhd-year');year.hidden=true;identCopy.append(year);identity.append(profileButton,identCopy);
  identCopy.addEventListener('click',event=>{
    if(!event.target.closest('button,a'))void openProfile();
  });
  identCopy.style.cursor='pointer';
  const tracked=el('div','sl-dhd-tracked'), trackedText=el('strong','sl-dhd-tracked-value','—');tracked.append(el('span',null,'Tracked today'),trackedText);
  const goal=el('div','sl-dhd-goal'), goalLabel=el('div','sl-dhd-goal-label'), goalText=el('strong',null,'Set a study target');goalLabel.append(el('span',null,'Study session target'),goalText);
  const bar=el('div','sl-dhd-bar'), fill=el('span');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Study session target progress');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow','0');bar.append(fill);goal.append(goalLabel,bar);
  const start=el('a','sl-dhd-start','Start studying now');start.href=roomLink('timerSection');
  const footer=el('div','sl-dhd-footer'),occupancy=el('span','sl-dhd-occupancy','Checking live room…');
  const plusLink=el('button','sl-dhd-plus-link','Try StudyLab Plus');plusLink.type='button';
  plusLink.addEventListener('click',()=>{if(typeof window.StudyLabPlus?.openStudio==='function')void window.StudyLabPlus.openStudio('cover');});
  footer.append(occupancy,plusLink);left.append(identity,tracked,goal,start,footer);
  const right=el('div','sl-dhd-right'), grid=el('div','sl-dhd-grid'), title=el('h2',null,'Profile progress');right.append(title,grid);
  const defaultMetrics = { level: '1', time: '0h', daily: '-', rank: '-', batchDaily: '-', tasks: '0' };
  const values=new Map(), tiles=new Map();
  for(const [key,label,path] of metrics){
    const tile=el(key==='batchDaily'?'div':'button','sl-dhd-tile');tile.dataset.metric=key;
    if(tile.tagName==='BUTTON'){tile.type='button';tile.addEventListener('click',()=>{
      if(!own()){window.StudyLabAuthGateway?.open();return;}
      if(key==='daily'||key==='rank')location.href=roomLink('leaderboardSection');
      else if(key==='time'||key==='tasks')location.href=roomLink(key==='time'?'slLocalStudyAnalytics':'slStudyWorkspace');
      else void openProfile(key==='followers'||key==='following'?key:undefined);
    });}
    const caption=el('span','sl-dhd-label');caption.append(svg(path),d.createTextNode(label));
    const value=el('strong','sl-dhd-value',defaultMetrics[key]??'—');tile.append(caption,value);grid.append(tile);values.set(key,value);tiles.set(key,tile);
  }
  hero.append(left,right);
  const rankPanel=el('section','sl-dhd-rank-panel');rankPanel.setAttribute('aria-label','Study Room rankings');
  const island=el('div','sl-dhd-island-ranks'),islandHeading=el('h2',null,'Island Rank');
  islandHeading.title='Island-wide StudyLab leaderboard leaders';
  island.append(islandHeading);
  const batch=el('div','sl-dhd-batch-ranks'),batchHeading=el('h2',null,'Batch Rank');
  const batchYear=el('span','sl-dhd-batch-year'),batchHead=el('div','sl-dhd-batch-head');
  batchHead.append(batchHeading,batchYear);
  const batchGrid=el('div','sl-dhd-batch-grid');
  const batchLeaders=new Map();
  for(const [period,label] of [['daily','TODAY'],['weekly','THIS WEEK']]){
    const cell=el('article','sl-home-rank-card sl-dhd-batch-leader');
    const kicker=el('span','sl-home-rank-kicker'),dot=el('i'),kickerText=d.createTextNode(label);
    kicker.append(dot,kickerText);
    const name=el('strong',null,'—'),time=el('small',null,'Sign in to view batch leaders');
    cell.append(kicker,name,time);batchGrid.append(cell);
    batchLeaders.set(period,{cell,label,kickerText,name,time});
  }
  batch.append(batchHead,batchGrid);rankPanel.append(island,batch);
  const greetingAnchor=d.createComment('desktop greeting origin'), ranksAnchor=d.createComment('desktop ranking origin');
  greeting.before(greetingAnchor);ranks.before(ranksAnchor);
  let active=false,mode=null,id=null,revision=0,appearanceRevision=0,pending=false,lastRead=0,snapshot=null;
  const format=seconds=>{const n=Math.max(0,Math.floor(Number(seconds)||0));if(n>0&&n<60)return '<1m';const h=Math.floor(n/3600),m=Math.floor(n/60)%60;return h?h.toLocaleString('en-US')+'h'+(m?' '+m+'m':''):m+'m';};
  const set=(key,val)=>{
    const node=values.get(key),next=val??(defaultMetrics[key]??'—');
    if(['level','points','followers','following','tasks'].includes(key)&&window.StudyLabFluidUI)window.StudyLabFluidUI.setMetric(node,next);
    else node.textContent=next;
  };
  const rankText=n=>Number.isSafeInteger(Number(n))&&Number(n)>0?'#'+Number(n):'-';
  function setBatchYear(y){const value=String(y??'');batchYear.textContent=/^\d{4}$/.test(value)?value+' A/L':'';}
  function paintBatchLeader(period,leader,message){
    const cell=batchLeaders.get(period);
    const valid=typeof leader?.display_name==='string'&&leader.display_name.trim()&&Number(leader.seconds)>0;
    cell.kickerText.textContent=cell.label+(valid?' · #1':'');
    cell.name.textContent=valid?leader.display_name:'—';
    window.StudyLabProfileView?.bindTarget?.(cell.cell,valid?leader.user_id:null,leader?.display_name);
    cell.time.textContent=valid?format(leader.seconds)+(period==='daily'?' focused today':' focused this week'):message;
    cell.cell.toggleAttribute('data-sl-rank-loading',!valid&&message==='Loading batch ranking…');
    if(cell.cell.hasAttribute('data-sl-rank-loading'))cell.cell.setAttribute('aria-busy','true');else cell.cell.removeAttribute('aria-busy');
  }
  function resetBatch(){
    for(const period of batchLeaders.keys())paintBatchLeader(period,null,id?'Loading batch ranking…':'Sign in to view batch leaders');
    setBatchYear(null);
  }
  function paintBatch(data){
    if(data?.exam_year)setBatchYear(data.exam_year);
    for(const period of batchLeaders.keys())paintBatchLeader(period,data?.[period+'_leader'],data?.exam_year?'No study time recorded yet':'Complete your profile to view batch leaders');
  }
  const current=(expected,rev)=>active&&id===expected&&revision===rev&&own()===expected;
  function paintLive(state){
    if(!active)return;
    const matching=id&&state?.userId===id;
    trackedText.textContent=matching&&state.available?format(state.todaySeconds):'0m';
    set('daily',matching&&state.available?rankText(state.dailyRank):'-');set('rank',matching&&state.available?rankText(state.weeklyRank):'-');
    occupancy.textContent=state?.occupancy??'Checking live room…';
    const target=matching&&state.available&&state.active?Math.max(0,Number(state.targetSeconds)||0):0;
    const elapsed=target?Math.max(0,Number(state.elapsedSeconds)||0):0;
    const percent=target?Math.min(100,Math.floor(elapsed/target*100)):0;
    fill.style.width=percent+'%';bar.setAttribute('aria-valuenow',String(percent));
    goalText.textContent=target?format(elapsed)+' / '+format(target)+' · '+percent+'%':'Set a study target';
    start.textContent=matching&&state.available&&state.active?'Return to study session':'Start studying now';
  }
  // Only the personal dashboard is sampled. Wallpaper assets are local, predefined
  // Plus covers; no user profile images, remote images, or extra database reads.
  const coverContrastCache=new Map();
  const linear=v=>{v=v/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);};
  const luminance=rgb=>.2126*linear(rgb[0])+.7152*linear(rgb[1])+.0722*linear(rgb[2]);
  const mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t);
  const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  function coverPalette(pixels){
    const sorted=pixels.map(luminance).sort((a,b)=>a-b);
    const avg=pixels.reduce((sum,p)=>sum.map((v,i)=>v+p[i]/pixels.length),[0,0,0]);
    const light=sorted[Math.floor(sorted.length*.5)]>=.32;
    const ink=light?[16,24,36]:[247,249,255];
    const tint=mix(avg,light?[240,247,255]:[12,22,42],light?.48:.60);
    // Use the actual cover colors as the tint, increasing opacity only as needed
    // for legibility. Sampling a tiny rescaled image also averages fine details.
    let opacity=.22;
    const inkL=luminance(ink);
    for(;opacity<.90;opacity+=.04){
      if(pixels.every(p=>contrast(luminance(mix(p,tint,opacity)),inkL)>=4.5))break;
    }
    return {tone:light?'light':'dark',tint:'rgba('+tint.map(Math.round).join(',')+','+Math.min(.94,opacity).toFixed(2)+')'};
  }
  function resetCoverContrast(){delete hero.dataset.dhdCoverTone;hero.style.removeProperty('--dhd-acrylic-tint');}
  function applyCoverContrast(isCurrent){
    if(!isCurrent())return;
    const key=hero.dataset.plusCover;
    resetCoverContrast();
    if(!key||key==='default')return;
    const computed=getComputedStyle(hero);
    // Reuse the established profile contrast for gradients or browsers without canvas.
    hero.dataset.dhdCoverTone=computed.getPropertyValue('--cover-ink').trim().toLowerCase()==='#101824'?'light':'dark';
    const wallpaper=computed.getPropertyValue('--sl-plus-wallpaper').trim();
    const match=/^url\(["']?(\/assets\/img\/profile-wallpapers\/[a-z0-9-]+\.(?:jpg|webp))["']?\)$/.exec(wallpaper);
    if(!match||!window.Image)return;
    const path=match[1];
    if(!coverContrastCache.has(path)){
      const request=new Promise(resolve=>{
        const img=new Image();
        img.onload=()=>{
          try{
            const canvas=d.createElement('canvas');canvas.width=24;canvas.height=12;
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            if(!ctx){resolve(null);return;}
            ctx.drawImage(img,0,0,24,12);
            const raw=ctx.getImageData(0,0,24,12).data,pixels=[];
            for(let i=0;i<raw.length;i+=4)pixels.push([raw[i],raw[i+1],raw[i+2]]);
            resolve(coverPalette(pixels));
          }catch(_){resolve(null);}
        };
        img.onerror=()=>resolve(null);img.src=path;
      });
      coverContrastCache.set(path,request);
    }
    void coverContrastCache.get(path).then(palette=>{
      if(!isCurrent()||hero.dataset.plusCover!==key||!palette)return;
      hero.dataset.dhdCoverTone=palette.tone;hero.style.setProperty('--dhd-acrylic-tint',palette.tint);
    });
  }
  function appearance(){
    const expected=id,rev=revision,serial=++appearanceRevision;
    if(!expected||!current(expected,rev))return;
    const valid=()=>serial===appearanceRevision&&current(expected,rev);
    void Promise.resolve(window.StudyLabPlus?.paintOwnAppearance?.(hero,avatar,valid)).then(()=>applyCoverContrast(valid)).catch(()=>{});
  }
  async function refresh(force=false){
    const expected=id,rev=revision;
    if(!expected||!current(expected,rev)||pending||(!force&&Date.now()-lastRead<60000))return;
    pending=true;lastRead=Date.now();
    const apply=(fn)=>value=>{if(current(expected,rev))fn(value);};
    const job=(fn,paint)=>Promise.resolve().then(fn).then(apply(paint)).catch(()=>{});
    try{await Promise.all([
      job(()=>account()?.getProfile?.(),p=>{
        window.StudyLabAvatar?.setFallback?.(avatar,p?.gender);
        const y=String(p?.exam_year??'');
        year.hidden=!/^\d{4}$/.test(y);
        year.textContent=year.hidden?'':y+' A/L';
        tiles.get('batchDaily').title=year.hidden?'Your exam batch daily rank':y+' A/L · daily batch rank';
        setBatchYear(y);
      }),
      job(()=>window.StudyLabXP?.profileStats?.(expected),s=>{if(s){set('level',s.level);set('points',s.points);}}),
      job(()=>window.StudyLabProfileView?.studySeconds?.(account().client,expected),n=>{if(Number.isSafeInteger(n)&&n>=0)set('time',format(n));}),
      job(()=>window.StudyLabFollow?.stats?.(expected),s=>{for(const key of ['followers','following'])if(Number.isSafeInteger(s?.[key])&&s[key]>=0)set(key,s[key].toLocaleString('en-US'));}),
      job(()=>window.StudyLabXP?.rpc?.('studylab_xp_tasks'),list=>{if(Array.isArray(list))set('tasks',list.filter(t=>t?.done===true).length.toLocaleString('en-US'));}),
      job(async()=>{const {data,error}=await account().client.rpc('studylab_own_batch_study_ranks');if(error)throw error;return data;},data=>{
        set('batchDaily',rankText(data?.daily_rank));if(data?.exam_year)setBatchYear(data.exam_year);
      }),
      job(async()=>{
        const {data,error}=await account().client.rpc('studylab_own_batch_leaders');
        if(error)return {unavailable:true};
        return data;
      },data=>{
        if(data?.unavailable){
          for(const period of batchLeaders.keys())paintBatchLeader(period,null,'Batch leaders unavailable');
        }else paintBatch(data);
      })
    ]);}finally{if(revision===rev)pending=false;}
  }
  function sync(){
    if(!active)return;
    const next=own();
    if(id!==next){
      id=next;revision++;appearanceRevision++;pending=false;lastRead=0;
      delete hero.dataset.plusCover;delete hero.dataset.plusMotifs;resetCoverContrast();
      delete avatar.dataset.plusActive;delete avatar.dataset.plusFrame;delete avatar.dataset.slAvatarUser;delete avatar.dataset.slAvatarUrl;
      delete avatar.dataset.gender;
      avatar.classList.remove('sl-avatar-has-image');
      avatar.innerHTML=window.StudyLabAvatarIcon.markup();
      year.hidden=true;year.textContent='';resetBatch();for(const [key] of metrics)set(key,null);
      if(id){window.StudyLabAvatar?.decorate(avatar,id);appearance();}
    }
    paintLive(snapshot);void refresh();
  }
  // Read the original carousel width with the desktop enhancement disabled.
  // Only the outer grid is rearranged; the actual carousel CSS and node stay intact.
  // Do this synchronously, before painting, and repeat for viewport/sidebar resizing.
  let measureFrame=0;
  function measureBanner(){
    if(!active||!carousel||carousel.hidden)return;
    const attr=mode==='tablet'?'data-sl-tablet-home-dashboard':'data-sl-desktop-home-dashboard';
    const enabled=root.hasAttribute(attr);
    if(enabled)root.removeAttribute(attr);
    let width, rowWidth;
    try{width=carousel.getBoundingClientRect().width;rowWidth=row.getBoundingClientRect().width;}
    finally{if(enabled)root.setAttribute(attr,'');}
    if(Number.isFinite(width)&&width>0){
      row.style.setProperty('--dhd-banner-width',width+'px');
      overview.style.setProperty('--dhd-banner-width',width+'px');
    }
    if(mode==='tablet'){
      const landscape=window.matchMedia('(orientation: landscape) and (min-width: 900px)').matches;
      // Reserve a readable ranking column and let the banner use the remaining
      // space, up to its original width. Never measure the stacked banner as a
      // mandatory minimum: that would make a split impossible on most tablets.
      root.dataset.slTabletHomeArrangement=landscape&&width>0&&rowWidth>=680?'split':'stack';
    }
  }
  function scheduleMeasure(){
    if(!active||measureFrame)return;
    measureFrame=requestAnimationFrame(()=>{measureFrame=0;measureBanner();});
  }
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(scheduleMeasure):null;
  const carouselObserver=typeof MutationObserver==='function'&&carousel?new MutationObserver(scheduleMeasure):null;
  function mount(){
    const nextMode=root.dataset.slPhone?null:root.dataset.slTablet?'tablet':
      ['desktop','laptop'].includes(root.dataset.slLayout)?'desktop':null;
    if(nextMode===mode)return;
    const wasActive=active;
    mode=nextMode;active=Boolean(mode);
    root.removeAttribute('data-sl-desktop-home-dashboard');
    root.removeAttribute('data-sl-tablet-home-dashboard');
    delete root.dataset.slTabletHomeArrangement;
    row.style.removeProperty('--dhd-banner-width');
    overview.style.removeProperty('--dhd-banner-width');
    if(active){
      measureBanner();
      if(!wasActive){
        identCopy.prepend(greeting);island.append(ranks);copy.append(rankPanel);overview.prepend(hero);
        observer?.observe(overview);if(carousel)carouselObserver?.observe(carousel,{attributes:true,attributeFilter:['hidden']});
      }
      root.setAttribute(mode==='tablet'?'data-sl-tablet-home-dashboard':'data-sl-desktop-home-dashboard','');
      // Recalculate the final grid after the nodes are mounted, while the
      // initial document is still under its first-paint gate.
      measureBanner();sync();scheduleMeasure();
    }else{
      revision++;appearanceRevision++;id=null;pending=false;lastRead=0;
      observer?.disconnect();carouselObserver?.disconnect();
      if(measureFrame){cancelAnimationFrame(measureFrame);measureFrame=0;}
      greetingAnchor.after(greeting);ranksAnchor.after(ranks);hero.remove();rankPanel.remove();
    }
  }
  window.addEventListener('studylab:desktop-home-snapshot',e=>{snapshot=e.detail;sync();});
  window.addEventListener('studylab:layout-change',mount);
  window.addEventListener('resize',scheduleMeasure,{passive:true});
  window.addEventListener('studylab-profile-updated',()=>{if(active){appearance();void refresh(true);}});
  window.addEventListener('studylab:follow-changed',()=>{if(active)void refresh(true);});
  d.addEventListener('studylab:plus-changed',appearance);
  d.addEventListener('visibilitychange',()=>{if(!d.hidden&&active)sync();});
  mount();
  Promise.resolve(account()?.ready).then(sync).catch(()=>{});
  account()?.client?.auth?.onAuthStateChange?.(()=>window.setTimeout(sync,0));
})();
