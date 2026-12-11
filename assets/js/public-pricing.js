/* Public read-only advertising prices. No auth session, account SDK or checkout. */
(async()=>{
"use strict";
const note=document.getElementById("ad-price-note");
if(!note)return;
const controller=new AbortController();
const timeout=setTimeout(()=>controller.abort(),5000);
try{
 const response=await fetch("https://zpvatyxdbshjuqgtexzw.supabase.co/rest/v1/rpc/studylab_ad_settings",{method:"POST",headers:{apikey:"sb_publishable_zd8S3PcyicJX6Cgyh0ez8A_sUSTCuiB","Content-Type":"application/json"},body:"{}",cache:"no-store",credentials:"omit",signal:controller.signal});
 if(!response.ok)throw Error("Unavailable");
 const settings=await response.json();
 const placements=["banner","corner","center"];
 if(!settings||!placements.every(p=>Number.isSafeInteger(settings[p+"_minor"])&&settings[p+"_minor"]>0))throw Error("Invalid rates");
 for(const p of placements){
   const value=settings[p+"_minor"]/100;
   const price=document.querySelector('[data-ad-price="'+p+'"]');
   if(price)price.textContent=value.toLocaleString("en-LK",{maximumFractionDigits:2});
   const status=document.querySelector('[data-ad-status="'+p+'"]');
   const enabled=settings.publication_enabled!==false&&(p==="banner"?settings.banner_enabled!==false&&settings.banner_publication_enabled!==false:settings.popup_enabled!==false&&settings.popup_publication_enabled!==false&&(p==="center"?settings.center_publication_enabled!==false:settings.left_publication_enabled!==false||settings.right_publication_enabled!==false));
   if(status)status.textContent=enabled?"Subject to placement availability":"Publication currently unavailable";
 }
 note.textContent="Advertising prices refreshed from StudyLab's current public settings. Confirm availability before purchase.";
}catch(_){/* Static verified snapshot remains visible, explicitly dated. */}finally{clearTimeout(timeout);}
})();
