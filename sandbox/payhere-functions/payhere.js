"use strict";

const checkout = require("../../netlify/functions/payhere.js");

exports.handler = async (event) => {
  const { PAYHERE_ENVIRONMENT, SUPABASE_URL, URL } = process.env;
  let safeSite = false;
  try {
    const origin = new globalThis.URL(URL);
    safeSite = origin.protocol === "https:" &&
      origin.hostname.endsWith(".netlify.app") &&
      origin.hostname !== "studylablk.netlify.app" &&
      !origin.username && !origin.password;
  } catch {
    // Treat a missing or invalid deployment URL as disabled checkout.
  }

  if (PAYHERE_ENVIRONMENT !== "sandbox" ||
      SUPABASE_URL !== "https://njciogrfpysvivilrgko.supabase.co" || !safeSite) {
    return {
      statusCode: event.httpMethod === "GET" ? 200 : 503,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      body: JSON.stringify({ enabled: false, environment: null, error: "Sandbox configuration required." }),
    };
  }
  return checkout.handler(event);
};
