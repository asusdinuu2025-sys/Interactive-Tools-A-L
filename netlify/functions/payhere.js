"use strict";
const {createHash, timingSafeEqual} = require("node:crypto");
const {parse,amountMinor} = require("../../scripts/studylab-payhere-lite-verify.cjs");
const md5 = value => createHash("md5").update(value,"utf8").digest("hex").toUpperCase();
const reply = (statusCode,data) => ({statusCode,headers:{"Content-Type":"application/json","Cache-Control":"no-store"},body:JSON.stringify(data)});

async function json(url,options) {
  const response = await fetch(url,{...options,signal:AbortSignal.timeout(8000)});
  if (!response.ok) {
    // Return only recognized checkout errors, without forwarding provider or database details.
    let data;try{data=await response.json();}catch(_){}
    const failure=Error("Service unavailable");
    if(data?.message==="This pop-up placement is currently in use")failure.code="AD_SLOT_BOOKED";
    if(data?.message==="Ad publication temporarily disabled")failure.code="AD_PUBLICATION_DISABLED";
    if(data?.message==="Current advertising terms must be accepted" ||
       data?.message==="Advertising price changed; refresh your quote" ||
       data?.message==="Advertising format unavailable")failure.code="AD_QUOTE_CHANGED";
    throw failure;
  }
  return response.status === 204 ? null : JSON.parse(await response.text() || "null");
}

function createCheckout(getEnvironment, test = false) {
  const tokenCache = {};
  return event => runCheckout(event, getEnvironment(), tokenCache, test);
}

async function runCheckout(event, env, tokenCache, test) {
  const mode = env.PAYHERE_ENVIRONMENT;
  const enabled = (mode === "sandbox" || (mode === "live" && env.CONTEXT === "production" && env.PAYHERE_LIVE_ENABLED === "true")) &&
    ["PAYHERE_MERCHANT_ID","PAYHERE_MERCHANT_SECRET","PAYHERE_APP_ID","PAYHERE_APP_SECRET","SUPABASE_URL",
     "SUPABASE_SERVICE_ROLE_KEY","URL"].every(key => Boolean(env[key]));
  if (event.httpMethod === "GET" && !test) return reply(200,{enabled,environment:enabled ? mode : null});
  if (event.httpMethod !== "POST" && !(test && event.httpMethod === "GET")) return reply(405,{});
  if (test && event.httpMethod === "GET" && !enabled) return reply(200,{enabled:false});
  if (!enabled) return reply(503,{error:"Payments unavailable"});
  if (Buffer.byteLength(event.body || "") > 10000) return reply(413,{});
  const base = mode === "live" ? "https://www.payhere.lk" : "https://sandbox.payhere.lk";
  const merchant = env.PAYHERE_MERCHANT_ID;
  const secretHash = md5(env.PAYHERE_MERCHANT_SECRET);
  const headers = {apikey:env.SUPABASE_SERVICE_ROLE_KEY, Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY,"Content-Type":"application/json"};
  const rpc = (method,args) => json(env.SUPABASE_URL+"/rest/v1/rpc/"+method,{method:"POST",headers,body:JSON.stringify(args)});
  if (event.httpMethod === "POST" && event.queryStringParameters?.notify === "1") {
    let receipt;
    try {
      receipt = parse(event.body);
      const digest = md5(merchant+receipt.order_id+receipt.payhere_amount+receipt.payhere_currency+receipt.status_code+secretHash);
      if (receipt.merchant_id !== merchant || receipt.payhere_currency !== "LKR" ||
        !/^[a-f0-9]{32}$/i.test(receipt.md5sig) ||
        !timingSafeEqual(Buffer.from(digest),Buffer.from(receipt.md5sig.toUpperCase()))) return reply(400,{});
      if (receipt.status_code !== "2") return reply(200,{});
    } catch { return reply(400,{}); }
    try {
      const cached = tokenCache.value;
      if (!cached || cached.base !== base || cached.until <= Date.now()) {
        const auth = Buffer.from(env.PAYHERE_APP_ID+":"+env.PAYHERE_APP_SECRET).toString("base64");
        const token = await json(base+"/merchant/v1/oauth/token",{method:"POST",headers:{Authorization:"Basic "+auth,
          "Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"});
        if (!token.access_token) throw Error("Provider unavailable");
        tokenCache.value = {base,token:token.access_token,until:Date.now()+Math.max(0,Number(token.expires_in)-30)*1000};
      }
      const records = await json(base+"/merchant/v1/payment/search?order_id="+encodeURIComponent(receipt.order_id),
        {headers:{Authorization:"Bearer "+tokenCache.value.token}});
      const matches = records.data?.filter?.(r => r.order_id===receipt.order_id && String(r.payment_id)===receipt.payment_id);
      const minor = amountMinor(receipt.payhere_amount);
      if (records.status !== 1 || matches?.length !== 1 || matches[0].status !== "RECEIVED" ||
          matches[0].currency !== "LKR" || !Number.isFinite(matches[0].amount) ||
          Math.abs(matches[0].amount*100-minor)>0.00001) return reply(503,{});
      await rpc("studylab_capture_checkout",{p_order:receipt.order_id,p_environment:mode,p_payment:receipt.payment_id,p_amount:minor});
      return reply(200,{});
    } catch { tokenCache.value=null; return reply(503,{}); }
  }

  const bearer = event.headers?.authorization;
  if (!bearer?.startsWith("Bearer ")) return reply(401,{});
  let user;
  try {
    user = await json(env.SUPABASE_URL+"/auth/v1/user",{headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:bearer}});
    if (!user.id || user.is_anonymous || !user.email) return reply(403,{});
    if (test) {
      if (user.id !== env.TEST_BUYER_ID) return reply(403,{});
      const admin = await json(env.SUPABASE_URL+"/rest/v1/rpc/studylab_social_is_admin",{
        method:"POST",headers:{...headers,Authorization:bearer},body:"{}"});
      if (admin !== true) return reply(403,{});
    }
  } catch { return reply(401,{}); }
  if (test && event.httpMethod === "GET") return reply(200,{enabled:true,environment:mode});
  try {
    const {product,details,customer} = JSON.parse(event.body);
    if (test ? product !== "plus" : !["plus","ad","renew"].includes(product)) return reply(400,{});
    const fields = {email:test ? "checkout-test@example.com" : user.email,country:"Sri Lanka"};
    const testBilling = {first_name:"StudyLab",last_name:"Test",phone:"0771234567",city:"Colombo",address:"1 Test Street"};
    for (const key of ["first_name","last_name","phone","city","address"]) {
      const value=test ? testBilling[key] : customer?.[key];
      if (typeof value !== "string" || !value.trim() || value.length>200 || /[<>\x00-\x1f]/.test(value)) return reply(400,{error:"Check billing details"});
      fields[key]=value.trim();
    }
    const order = await rpc("studylab_create_checkout",{p_buyer:user.id,p_environment:mode,p_product:product,p_details:details});
    const amount=(order.amount_minor/100).toFixed(2);
    const origin=new URL(env.URL).origin;
    return reply(200,{endpoint:base+"/pay/checkout",fields:{...fields,merchant_id:merchant,order_id:order.id,amount,currency:"LKR",
      items:product==="plus"?"StudyLab Plus":"StudyLab Ads · 7 days",
      return_url:origin+"/",cancel_url:origin+"/",notify_url:origin+"/.netlify/functions/"+(test?"payhere-test":"payhere")+"?notify=1",
      hash:md5(merchant+order.id+amount+"LKR"+secretHash)}});
  } catch(error) {
    if(error?.code==="AD_SLOT_BOOKED")return reply(409,{error:"This pop-up placement is currently in use. Close checkout and choose another placement or try again after it becomes available."});
    if(error?.code==="AD_PUBLICATION_DISABLED")return reply(409,{error:"Sorry, ad publication is temporarily disabled. Try again later or contact admins at 0741799958."});
    if(error?.code==="AD_QUOTE_CHANGED")return reply(409,{error:"Advertising settings changed. Reopen StudyLab Ads to review the current prices and terms."});
    return reply(400,{error:"Unable to start this checkout. Check account eligibility and billing details."});
  }
}

exports.handler = createCheckout(() => process.env);
exports.createCheckout = createCheckout;

