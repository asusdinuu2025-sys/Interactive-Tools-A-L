const service = "/.netlify/functions/payhere";
export async function available() {
  try {
    const response = await fetch(service,{cache:"no-store"});
    return response.ok && (await response.json()).enabled === true;
  } catch { return false; }
}

export async function openCheckout(product,details,creativePreview=null,reviewOnlyReason="") {
  if (["ad","renew"].includes(product) && (!Number.isSafeInteger(details.expected_amount_minor) || details.expected_amount_minor <= 0)) throw Error("Refresh your advertising quote before checkout.");
  const old = document.querySelector("#sl-payment-checkout");
  if (old) return;
  const dialog = document.createElement("dialog");
  dialog.id = "sl-payment-checkout";
  dialog.className = "sl-advertiser-dialog sl-plus-dialog";
  dialog.setAttribute("aria-label","PayHere checkout");
  const isAd=product==="ad"||product==="renew";
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  const form = document.createElement("form");
  const title = document.createElement("h2");
  title.textContent = "Billing details";
  const summary = document.createElement("p");
  const price = product === "plus" ? ({1:199,3:499,12:1799})[details.months] :
    Number.isSafeInteger(details.expected_amount_minor) ? details.expected_amount_minor / 100 : undefined;
  summary.textContent = "One-time payment" + (price ? " · Rs. "+price.toLocaleString("en-LK") : "");
  const fields = [["first_name","First name","given-name"],["last_name","Last name","family-name"],
    ["phone","Phone number","tel"],["address","Street address","street-address"],["city","City","address-level2"]];
  const header=document.createElement("header");header.className="sl-plus-head";
  const heading=document.createElement("div");heading.append(title,summary);
  header.append(heading);
  for (const [name,label,autocomplete] of fields) {
    const wrapper = document.createElement("label");
    wrapper.textContent = label;
    const field = document.createElement("input");
    field.required = true;
    field.name = name;
    field.maxLength = 200;
    field.autocomplete = autocomplete;
    wrapper.append(field);
    form.append(wrapper);
  }
  const message=document.createElement("p");
  message.setAttribute("role","status");
  const pay = document.createElement("button");
  pay.textContent = "Continue to PayHere";
  const close=document.createElement("button");
  close.type="button";
  close.textContent="×";close.className="sl-plus-close";close.setAttribute("aria-label","Close checkout");
  close.onclick=()=>dialog.close();
  header.append(close);
  form.append(message,pay);
  const help=document.createElement("footer");help.className="sl-ad-studio-help";
  const support=document.createElement("a");support.href="tel:+94741799958";support.textContent="0741799958";
  help.append("Contact us if you have trouble ",support);
  if(isAd){
    dialog.classList.add("sl-ad-checkout-review");
    title.textContent="StudyLab Ads";
    const steps=el("div",null,"sl-ad-checkout-steps");
    const labels=["Design","Checkout","Payment","Review"];
    labels.forEach((label,i)=>{const item=el("div");item.append(el("span",i===0?"✓":String(i+1)),el("small",label));item.dataset.complete=String(i===0);if(i===1)item.dataset.current="true";steps.append(item);});
    const review=el("section",null,"sl-ad-checkout-body");
    review.append(el("h3","Review your campaign"));
    if(creativePreview){
      const stage=el("div",null,"sl-ad-review-preview");
      stage.append(el("small","Advertisement preview"));
      const copy=creativePreview.cloneNode(true);copy.removeAttribute("id");copy.querySelectorAll("[id]").forEach(n=>n.removeAttribute("id"));stage.append(copy);review.append(stage);
    }
    const rows=el("dl",null,"sl-ad-checkout-details");
    const position=({banner:"Announcement banner",left:"Left corner pop-up",right:"Right corner pop-up",center:"Centre pop-up"})[details.placement]||"Advertisement";
    for(const [name,value] of [["Advertisement type",position],["Campaign duration","7 days"],["Display duration",details.placement==="banner"?"Carousel":details.seconds?details.seconds+" seconds":"Existing design"],["Audience",details.placement==="banner"?"Home audiences":"Eligible free users"],["Activation",product==="renew"?"After verified payment, subject to availability":"After content approval"],["Renewal","One-time payment"]]){const row=el("div");row.append(el("dt",name),el("dd",value));rows.append(row);}
    review.append(el("h3","Campaign details"),rows);
    const amount=el("div",null,"sl-ad-checkout-total");amount.append(el("small","Total · LKR"),el("strong","Rs. "+Number(price).toLocaleString("en-LK",{minimumFractionDigits:2,maximumFractionDigits:2})));review.append(amount);
    const consent=el("label",null,"sl-ad-checkout-consent"),checkbox=el("input");checkbox.type="checkbox";consent.append(checkbox,el("span","I understand that ads must be age-appropriate, new creatives require review, and payment does not guarantee immediate publication. Contact StudyLab for refund requests."));review.append(consent);
    const next=el("button","Continue to billing","sl-ad-checkout-next");next.type="button";next.disabled=true;checkbox.onchange=()=>{next.disabled=!!reviewOnlyReason||!checkbox.checked;};review.append(next,el("small",reviewOnlyReason||"Payment is completed securely through PayHere."));
    form.hidden=true;form.className="sl-ad-billing-form";
    const back=el("button","Back to campaign details");back.type="button";back.onclick=()=>{review.hidden=false;form.hidden=true;steps.children[1].dataset.current="true";delete steps.children[2].dataset.current;};form.prepend(back);
    next.onclick=()=>{if(reviewOnlyReason||!checkbox.checked)return;review.hidden=true;form.hidden=false;delete steps.children[1].dataset.current;steps.children[2].dataset.current="true";form.querySelector("input")?.focus();};
    dialog.append(header,steps,review,form,help);
  }else dialog.append(header,form);
  document.body.append(dialog);
  dialog.addEventListener("close",()=>{dialog.remove();if(product!=="plus")window.dispatchEvent(new Event("studylab:ad-checkout-changed"));},{once:true});
  dialog.showModal();
  form.onsubmit=async event=>{
    event.preventDefault();
    if(reviewOnlyReason)return;
    pay.disabled=true;
    try {
      const token=(await window.StudyLabAccount.client.auth.getSession()).data?.session?.access_token;
      if (!token) throw Error("Sign in to continue.");
      const response=await fetch(service,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:JSON.stringify({product,details,customer:Object.fromEntries(new FormData(form))})});
      const result=await response.json();
      if (!response.ok) throw Error(result.error || "Checkout unavailable.");
      if (!["https://www.payhere.lk/pay/checkout","https://sandbox.payhere.lk/pay/checkout"].includes(result.endpoint))
        throw Error("Payment destination unavailable.");
      if (["ad","renew"].includes(product) && (result.fields?.currency !== "LKR" || Math.round(Number(result.fields?.amount)*100) !== details.expected_amount_minor)) throw Error("The campaign price changed. Refresh the advertising quote.");
      if (!dialog.open) return;
      const redirect=document.createElement("form");
      redirect.method="post";
      redirect.action=result.endpoint;
      for (const [key,value] of Object.entries(result.fields)) {
        const field=document.createElement("input");
        field.type="hidden"; field.name=key; field.value=value;
        redirect.append(field);
      }
      document.body.append(redirect);
      redirect.submit();
    } catch(error) { message.textContent=error.message; pay.disabled=false;if(product!=="plus")window.dispatchEvent(new Event("studylab:ad-checkout-changed")); }
  };
}

