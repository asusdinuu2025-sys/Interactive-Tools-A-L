/* Desktop-only profile-backed subject pills. Tablet and mobile retain the existing searchable selector. */
(() => {
  "use strict";
  if (!window.matchMedia("(min-width: 1024px)").matches) return;
  const select=document.getElementById("studySubject");
  const root=document.getElementById("roomSubjectPills");
  if(!select||!root)return;
  const labelFor=value=>value==="Information & Communication Technology (ICT)"?"ICT":value;
  function addOption(value){
    let option=[...select.options].find(item=>item.value===value);
    if(!option){option=document.createElement("option");option.value=value;option.textContent=labelFor(value);select.append(option);}
  }
  function sync(){
    root.querySelectorAll("button[data-subject]").forEach(button=>{
      const active=button.dataset.subject===select.value;
      button.classList.toggle("is-selected",active);
      button.setAttribute("aria-pressed",String(active));
    });
  }
  function choose(value){select.value=value;select.dispatchEvent(new Event("change",{bubbles:true}));sync();}
  function render(subjects){
    root.replaceChildren();
    if(subjects.length!==3){
      const note=document.createElement("p");note.className="room-subject-empty-state";
      note.textContent="Choose your three A/L subjects in Edit Profile to personalise this selector.";
      const edit=document.createElement("button");edit.type="button";edit.className="room-subject-edit";edit.textContent="Edit subjects";
      edit.addEventListener("click",()=>document.getElementById("profileButton")?.click());
      root.append(note,edit);select.required=false;return;
    }
    select.required=true;
    subjects.forEach(value=>{
      addOption(value);
      const button=document.createElement("button");button.type="button";button.className="room-subject-pill";
      button.dataset.subject=value;button.id="room-subject-pill-"+subjects.indexOf(value);button.textContent=labelFor(value);button.setAttribute("aria-pressed","false");
      button.addEventListener("click",()=>choose(value));root.append(button);
    });
    const label=document.querySelector("label[for='studySubject']");
    if(label&&subjects.length)label.setAttribute("for","room-subject-pill-0");
    if(subjects.includes(select.value))sync();
  }
  document.body.classList.add("room-subject-picker-ready");
  window.StudyRoomSubjectPicker={sync,getSelected(){return select.value;}};
  (async()=>{
    try{
      const account=window.StudyLabAccount;if(!account?.ready)throw new Error("Account unavailable");
      await account.ready;const profile=await account.getProfile();
      let subjects=Array.isArray(profile?.study_subjects)?profile.study_subjects.slice(0,3):[];
      if(subjects.length!==3){
        const defaults={"Physical Science":["Combined Mathematics","Physics","Chemistry"],"Biological Science":["Biology","Chemistry","Physics"]};
        subjects=defaults[profile?.study_stream]||[];
      }
      render(subjects);
    }catch(error){console.warn("Study Room subjects:",error);root.textContent="Your subjects could not be loaded. Refresh the page or edit your profile.";}
  })();
  select.addEventListener("change",sync);
})();
