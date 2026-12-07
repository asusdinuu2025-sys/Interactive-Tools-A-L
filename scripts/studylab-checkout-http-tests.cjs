const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {handler}=require("../netlify/functions/payhere.js");
const {handler:testHandler}=require("../netlify/functions/payhere-test.js");
const md5=x=>createHash("md5").update(x).digest("hex").toUpperCase();
(async()=>{
  Object.assign(process.env,{PAYHERE_ENVIRONMENT:"sandbox",PAYHERE_MERCHANT_ID:"merchant",PAYHERE_MERCHANT_SECRET:"test",
    PAYHERE_APP_ID:"app",PAYHERE_APP_SECRET:"test-app",SUPABASE_URL:"https://db.invalid",SUPABASE_SERVICE_ROLE_KEY:"fixture",URL:"https://site.invalid"});
  const id="00000000-0000-0000-0000-000000000010";
  const captures=[];
  let status="RECEIVED";
  let anonymous=false;
  let buyer="buyer";
  let admin=false;
  let lastOrder;
  let checkoutError;
  global.fetch=async(url,options)=>{
    if(url.endsWith("/auth/v1/user")) return Response.json({id:buyer,email:"test@example.com",is_anonymous:anonymous});
    if(url.endsWith("/studylab_social_is_admin")){
      assert.equal(options.headers.Authorization,"Bearer fixture");
      return Response.json(admin);
    }
    if(url.endsWith("/studylab_create_checkout")){
      lastOrder=JSON.parse(options.body);
      if(checkoutError) return Response.json({message:checkoutError},{status:400});
      return Response.json({id,product:lastOrder.p_product,amount_minor:lastOrder.p_product === "plus" ? 19900 : 99900});
    }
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

  const testBuyer="00000000-0000-0000-0000-000000000011";
  Object.assign(process.env,{URL:"https://studylablk.com",STUDYLAB_PAYHERE_TEST_ENABLED:"true",
    STUDYLAB_PAYHERE_TEST_BUYER:testBuyer,STUDYLAB_PAYHERE_TEST_MERCHANT_ID:"test-merchant",
    STUDYLAB_PAYHERE_TEST_MERCHANT_SECRET:"test-secret",STUDYLAB_PAYHERE_TEST_APP_ID:"test-app",
    STUDYLAB_PAYHERE_TEST_APP_SECRET:"test-app-secret"});
  const auth={authorization:"Bearer fixture"};
  const check=()=>testHandler({httpMethod:"GET",headers:auth});
  assert.equal(JSON.parse((await check()).body).enabled,false);
  process.env.CONTEXT="production";
  assert.equal((await testHandler({httpMethod:"GET",headers:{}})).statusCode,401);
  assert.equal((await check()).statusCode,403);
  buyer=testBuyer;
  assert.equal((await check()).statusCode,403);
  admin=true;
  assert.deepEqual(JSON.parse((await check()).body),{enabled:true,environment:"sandbox"});
  checkoutError=undefined;
  const startTest=product=>testHandler({httpMethod:"POST",headers:auth,
    body:JSON.stringify({product,details:{months:1},customer})});
  assert.equal((await startTest("ad")).statusCode,400);
  const testCheckout=await startTest("plus");
  assert.equal(testCheckout.statusCode,200);
  const testPayment=JSON.parse(testCheckout.body);
  assert.equal(testPayment.endpoint,"https://sandbox.payhere.lk/pay/checkout");
  assert.equal(testPayment.fields.email,"checkout-test@example.com");
  assert.equal(testPayment.fields.amount,"199.00");
  assert.equal(testPayment.fields.return_url,"https://studylablk.com/");
  assert.equal(testPayment.fields.cancel_url,"https://studylablk.com/");
  assert.equal(testPayment.fields.notify_url,"https://studylablk.com/.netlify/functions/payhere-test?notify=1");
  process.env.URL="https://studylablk.netlify.app";
  const legacyCheckout=await startTest("plus");
  assert.equal(legacyCheckout.statusCode,200);
  assert.equal(JSON.parse(legacyCheckout.body).fields.notify_url,testPayment.fields.notify_url);
  for(const url of ["https://deploy-preview-148--studylablk.netlify.app","https://studylablk.com.example.org","https://unrelated.invalid"]){
    process.env.URL=url;
    assert.equal(JSON.parse((await check()).body).enabled,false);
    assert.equal((await startTest("plus")).statusCode,503);
  }
  process.env.URL="https://studylablk.com";
  process.env.CONTEXT="deploy-preview";
  assert.equal(JSON.parse((await check()).body).enabled,false);
  assert.equal((await startTest("plus")).statusCode,503);
  process.env.CONTEXT="production";
  process.env.STUDYLAB_PAYHERE_TEST_ENABLED="false";
  assert.equal(JSON.parse((await check()).body).enabled,false);
  assert.equal((await startTest("plus")).statusCode,503);
  assert.deepEqual(lastOrder,{p_buyer:testBuyer,p_environment:"sandbox",p_product:"plus",p_details:{months:1}});
  console.log("PASS: in-app checkout only accepts the configured administrator and always uses sandbox payment settings.");
  console.log("PASS: signed sandbox checkout, guest denial, publication and quote errors, receipt verification, live opt-in and preview isolation.");
})().catch(error=>{console.error(error);process.exitCode=1;});

