const service = "/.netlify/functions/payhere";
const testService = "/.netlify/functions/payhere-test";

async function sessionToken() {
  return (await window.StudyLabAccount.client.auth.getSession()).data?.session?.access_token;
}
export async function available() {
  try {
    const response = await fetch(service,{cache:"no-store"});
    return response.ok && (await response.json()).enabled === true;
  } catch { return false; }
}

export async function testAvailable() {
  try {
    const token = await sessionToken();
    if (!token) return false;
    const response = await fetch(testService,{cache:"no-store",headers:{Authorization:"Bearer "+token}});
    return response.ok && (await response.json()).enabled === true;
  } catch { return false; }
}

export async function openCheckout(product,details,{test = false} = {}) {
  if (["ad","renew"].includes(product) && (!Number.isSafeInteger(details.expected_amount_minor) || details.expected_amount_minor <= 0)) throw Error("Refresh your advertising quote before checkout.");
  const old = document.querySelector("#sl-payment-checkout");
  if (old) return;
  const dialog = document.createElement("dialog");
  dialog.id = "sl-payment-checkout";
  dialog.className = "sl-advertiser-dialog sl-plus-dialog";
  dialog.setAttribute("aria-label","PayHere checkout");
  const form = document.createElement("form");
  const title = document.createElement("h2");
  title.textContent = test ? "Test billing details" : "Billing details";
  const summary = document.createElement("p");
  const price = product === "plus" ? ({1:199,3:499,12:1799})[details.months] :
    Number.isSafeInteger(details.expected_amount_minor) ? details.expected_amount_minor / 100 : undefined;
  summary.textContent = (test ? "Simulated payment · No charge" : "One-time payment") + (price ? " · Rs. "+price.toLocaleString("en-LK") : "");
  const fields = [["first_name","First name","given-name"],["last_name","Last name","family-name"],
    ["phone","Phone number","tel"],["address","Street address","street-address"],["city","City","address-level2"]];
  const sampleDetails = {first_name:"StudyLab",last_name:"Test",phone:"0771234567",address:"1 Test Street",city:"Colombo"};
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
    field.autocomplete = test ? "off" : autocomplete;
    if (test) {
      field.value = sampleDetails[name];
      field.readOnly = true;
    }
    wrapper.append(field);
    form.append(wrapper);
  }
  const message=document.createElement("p");
  message.setAttribute("role","status");
  const pay = document.createElement("button");
  pay.textContent = test ? "Continue to PayHere Sandbox" : "Continue to PayHere";
  const close=document.createElement("button");
  close.type="button";
  close.textContent="×";close.className="sl-plus-close";close.setAttribute("aria-label","Close checkout");
  close.onclick=()=>dialog.close();
  header.append(close);
  form.append(message,pay);
  const help=document.createElement("footer");help.className="sl-ad-studio-help";
  const support=document.createElement("a");support.href="tel:+94741799958";support.textContent="0741799958";
  help.append("Contact us if you have trouble ",support);
  dialog.append(header,form);
  if(product!=="plus")dialog.append(help);
  document.body.append(dialog);
  dialog.addEventListener("close",()=>{dialog.remove();if(product!=="plus")window.dispatchEvent(new Event("studylab:ad-checkout-changed"));},{once:true});
  dialog.showModal();
  form.onsubmit=async event=>{
    event.preventDefault();
    pay.disabled=true;
    try {
      const token=await sessionToken();
      if (!token) throw Error("Sign in to continue.");
      const response=await fetch(test ? testService : service,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
        body:JSON.stringify({product,details,customer:Object.fromEntries(new FormData(form))})});
      const result=await response.json();
      if (!response.ok) throw Error(result.error || "Checkout unavailable.");
      const endpoints = test ? ["https://sandbox.payhere.lk/pay/checkout"] : ["https://www.payhere.lk/pay/checkout","https://sandbox.payhere.lk/pay/checkout"];
      if (!endpoints.includes(result.endpoint))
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

