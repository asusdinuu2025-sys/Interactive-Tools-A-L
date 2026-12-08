/* Central exam batch calendar. Server owns validation and overrides.
   Local default rules also work in a preview before the migration. */
(function(root){
 "use strict";
 const localDate=(at=new Date())=>{
   const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Colombo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(at);
   const get=type=>parts.find(p=>p.type===type).value;
   return get("year")+"-"+get("month")+"-"+get("day");
 };
 function defaults(today=localDate()){
   const year=Number(today.slice(0,4)), batches=[];
   for(let y=year-1;y<=year+4;y++){
     const introduced_on=(y-3)+"-12-01",exam_date=y+"-08-01";
     batches.push({year:y,introduced_on,exam_date,date_overridden:false,status_override:"auto",status:today<introduced_on?"upcoming":today>=exam_date?"archived":"active"});
   }
   return {as_of:today,batches};
 }
 let remote=null, fetched=0, pending=null;
 function snapshot(){
   const today=localDate();
   if(remote?.as_of===today)return remote;
   const result=defaults(today),map=new Map(result.batches.map(b=>[b.year,b]));
   for(const b of remote?.batches||[]){
     if(!b.date_overridden&&b.status_override==="auto")continue;
     map.set(b.year,{...b,status:b.status_override!=="auto"?b.status_override:today<b.introduced_on?"upcoming":today>=b.exam_date?"archived":"active"});
   }
   return {as_of:today,batches:[...map.values()].sort((a,b)=>a.year-b.year)};
 }
 function active(){return snapshot().batches.filter(b=>b.status==="active");}
 function allowed(year,previous){return year==="Other"||Boolean(year&&year===previous)||active().some(b=>String(b.year)===year);}
 function selectOptions(select,previous="",includeOther=true,selected=previous){
   if(!select)return;
   const rows=active(),options=[];
   if(includeOther)options.push(["","Select examination year"]);
   rows.forEach(b=>options.push([String(b.year),String(b.year)]));
   if(includeOther&&previous&&previous!=="Other"&&!rows.some(b=>String(b.year)===previous))options.push([previous,previous+" (previous batch)"]);
   if(includeOther)options.push(["Other","Other"]);
   select.replaceChildren(...options.map(([value,label])=>{const o=select.ownerDocument.createElement("option");o.value=value;o.textContent=label;return o;}));
   if(options.some(([v])=>v===selected))select.value=selected;
   else select.value=includeOther?"":options[0]?.[0]||"";
 }
 async function refresh(client,force=false){
   if(!client?.rpc)return snapshot();
   if(pending)return pending;
   if(!force&&fetched&&Date.now()-fetched<300000&&(!remote||remote.as_of===localDate()))return snapshot();
   pending=Promise.resolve().then(async()=>{
     try{
       const {data,error}=await client.rpc("studylab_exam_batches");
       if(error)throw error;
       if(!data||!Array.isArray(data.batches)||!/^\d{4}-\d{2}-\d{2}$/.test(data.as_of))throw Error("Invalid batch calendar");
       remote=data;
       root.dispatchEvent(new root.CustomEvent("studylab-batches-updated"));
     }catch(_){/* Preview or network fallback; server validation stays authoritative. */}
     finally{fetched=Date.now();pending=null;}
     return snapshot();
   });
   return pending;
 }
 root.StudyLabBatches=Object.freeze({defaults,localDate,snapshot,active,allowed,selectOptions,refresh});
})(typeof window!=="undefined"?window:globalThis);
