import { openCheckout } from "./shared/checkout.mjs";

const signIn = document.querySelector("#sign-in");
const signOut = document.querySelector("#sign-out");
const checkout = document.querySelector("#checkout");
const receipt = document.querySelector("#receipt");
const accountStatus = document.querySelector("#account-status");
const gatewayStatus = document.querySelector("#gateway-status");
const receiptStatus = document.querySelector("#receipt-status");

const client = window.supabase?.createClient("https://njciogrfpysvivilrgko.supabase.co", "sb_publishable_z0zqLtdHLxHOgjZixjHN7Q_sw1D_Rs_");
let signedIn = false;
let sandboxReady = false;

function showAccount(session) {
  signedIn = Boolean(session?.user && !session.user.is_anonymous);
  signIn.hidden = signedIn;
  signOut.hidden = !signedIn;
  checkout.disabled = !signedIn || !sandboxReady;
  receipt.disabled = !signedIn;
  accountStatus.textContent = signedIn ? "Signed in to the sandbox." : "";
  receiptStatus.textContent = "";
}

if (!client) {
  accountStatus.textContent = "Could not load account sign-in. Reload and try again.";
  signIn.querySelector("button").disabled = true;
} else {
  window.StudyLabAccount = { client };
  client.auth.onAuthStateChange((event, session) => {
    if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(event)) showAccount(session);
  });

  signIn.addEventListener("submit", async event => {
    event.preventDefault();
    const button = signIn.querySelector("button");
    button.disabled = true;
    accountStatus.textContent = "Signing in…";
    try {
      const { email, password } = Object.fromEntries(new FormData(signIn));
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      signIn.reset();
    } catch {
      accountStatus.textContent = "Sign-in failed. Check your sandbox email and password.";
    } finally {
      button.disabled = false;
    }
  });

  signOut.addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) accountStatus.textContent = "Could not sign out. Try again.";
  });

  checkout.addEventListener("click", async () => {
    if (!sandboxReady || !signedIn) return;
    await openCheckout("plus", { months: 1 });
  });

  receipt.addEventListener("click", async () => {
    receipt.disabled = true;
    receiptStatus.textContent = "Checking for a verified payment…";
    try {
      const { data, error } = await client.rpc("studylab_sandbox_latest_checkout");
      if (error) throw error;
      receiptStatus.textContent = data?.paid_at
        ? "Test payment verified by StudyLab."
        : data?.created_at
          ? "Latest checkout is awaiting a verified PayHere payment."
          : "No test checkout yet.";
    } catch {
      receiptStatus.textContent = "Could not check the payment. Try again.";
    } finally {
      receipt.disabled = !signedIn;
    }
  });
}

try {
  const response = await fetch("/.netlify/functions/payhere", { cache: "no-store" });
  const config = await response.json();
  sandboxReady = response.ok && config.enabled === true && config.environment === "sandbox";
  gatewayStatus.textContent = sandboxReady ? "Sandbox checkout ready." : "Sandbox checkout is waiting for server configuration.";
} catch {
  gatewayStatus.textContent = "Sandbox checkout is unavailable.";
}
checkout.disabled = !sandboxReady || !signedIn;

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/service-worker.js").catch(() => {});
}
