"use strict";

const {createCheckout} = require("./payhere.js");

exports.handler = createCheckout(() => {
  const env = process.env;
  const publicOrigin = "https://studylablk.com";
  // Netlify may report either exact production site URL during the domain migration.
  // Always issue checkout callbacks for the registered canonical domain.
  const productionOrigins = [publicOrigin, "https://studylablk.netlify.app"];
  const active = env.CONTEXT === "production" && productionOrigins.includes(env.URL) &&
    env.STUDYLAB_PAYHERE_TEST_ENABLED === "true" &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(env.STUDYLAB_PAYHERE_TEST_BUYER || "");
  return {
    PAYHERE_ENVIRONMENT: active ? "sandbox" : null,
    PAYHERE_MERCHANT_ID: env.STUDYLAB_PAYHERE_TEST_MERCHANT_ID,
    PAYHERE_MERCHANT_SECRET: env.STUDYLAB_PAYHERE_TEST_MERCHANT_SECRET,
    PAYHERE_APP_ID: env.STUDYLAB_PAYHERE_TEST_APP_ID,
    PAYHERE_APP_SECRET: env.STUDYLAB_PAYHERE_TEST_APP_SECRET,
    SUPABASE_URL: env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
    TEST_BUYER_ID: env.STUDYLAB_PAYHERE_TEST_BUYER,
    URL: publicOrigin,
  };
}, true);
