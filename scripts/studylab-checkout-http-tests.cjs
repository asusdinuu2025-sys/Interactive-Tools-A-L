const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {handler}=require("../netlify/functions/payhere.js");
const md5=x=>createHash("md5").update(x).digest("hex").toUpperCase();
(async()=>{
  Object.assign(process.env,{PAYHERE_ENVIRONMENT:"sandbox",PAYHERE_MERCHANT_ID:"merchant",PAYHERE_MERCHANT_SECRET:"test",
    PAYHERE_APP_ID:"app",PAYHERE_APP_SECRET:"test-app",SUPABASE_URL:"https://db.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture",URL:"https://site.invalid"});
  const id="00000000-0000-0000-0000-000000000010";
  const captures=[];
  let status="RECEIVED";
  let anonymous=false;
  let checkoutError;
  global.fetch=async(url,options)=>{
    if(url.endsWith("/auth/v1/user")) return Response.json({id:"buyer",email:"test@example.com",is_anonymous:anonymous});
    if(url.endsWith("/studylab_create_checkout"))return checkoutError
      ?Response.json({message:checkoutError},{status:400})
      :Response.json({id,product:"ad",amount_minor:99900});
    if(url.endsWith("/oauth/token"))return Response.json({access_token:"fixture",expires_in:599});
    if(url.includes("/payment/search"))return Response.json({status:1,data:[{order_id:id,payment_id:1234,amount:999,currency:"LKR",status}]});
    if(url.endsWith("/studylab_capture_checkout")){captures.push(JSON.parse(options.body));return new Response(null,{status:204});}
    throw Error("Unexpected URL");
  };
  const customer=Object.fromEntries(["first_name","last_name","address","city","phone"].map(k=>[k,"example"]));
  const start=()=>handler({httpMethod:"POST",headers:{authorization:"Bearer fixture"},body:JSON.stringify({product:"ad",details:{},customer})});
  const result=await start();
  assert.equal(result.statusCode,200);
  const checkout=JSON.parse(result.body);
  assert.equal(checkout.endpoint,"https://sandbox.payhere.lk/pay/checkout");
  assert.equal(checkout.fields.amount,"999.00");
  assert.equal(checkout.fields.hash,md5("merchant"+id+"999.00LKR"+md5("test")));
  anonymous=true;
  assert.equal((await start()).statusCode,403);
  anonymous=false;
  for(const [message,notice] of [
    ["This pop-up placement is currently in use", /currently in use/],
    ["Ad publication temporarily disabled", /temporarily disabled.*0741799958/],
    ["Current advertising terms must be accepted", /review the current prices and terms/],
    ["Advertising price changed; refresh your quote", /review the current prices and terms/]
  ]){
    checkoutError=message;
    const failure=await start();
    assert.equal(failure.statusCode,409);
    assert.match(JSON.parse(failure.body).error,notice);
  }
  const data={merchant_id:"merchant",order_id:id,payment_id:"1234",payhere_amount:"999.00",payhere_currency:"LKR",status_code:"2",
    md5sig:md5("merchant"+id+"999.00LKR2"+md5("test"))};
  const notify=(fields)=>handler({httpMethod:"POST",headers:{},queryStringParameters:{notify:"1"},body:new URLSearchParams(fields).toString()});
  assert.equal((await notify({...data,md5sig:"0".repeat(32)})).statusCode,400);
  status="REFUNDED";
  assert.equal((await notify(data)).statusCode,503);
  assert.equal(captures.length,0);
  status="RECEIVED";
  assert.equal((await notify(data)).statusCode,200);
  assert.deepEqual(captures,[{p_order:id,p_environment:"sandbox",p_payment:"1234",p_amount:99900}]);
  process.env.PAYHERE_ENVIRONMENT="live";process.env.CONTEXT="production";
  delete process.env.PAYHERE_LIVE_ENABLED;
  assert.equal(JSON.parse((await handler({httpMethod:"GET"})).body).enabled,false);
  assert.equal((await start()).statusCode,503);
  assert.equal((await notify(data)).statusCode,503);
  process.env.PAYHERE_LIVE_ENABLED="true";process.env.CONTEXT="deploy-preview";
  assert.equal(JSON.parse((await handler({httpMethod:"GET"})).body).enabled,false);
  assert.equal((await start()).statusCode,503);
  console.log("PASS: signed sandbox checkout, guest denial, publication and quote errors, receipt verification, live opt-in and preview isolation.");
})().catch(error=>{console.error(error);process.exitCode=1;});

