/* StudyLab PWA service worker v7.5.
   Network-only: every same-origin page request goes to the live site.
   Cross-origin Supabase REST/Auth/Realtime traffic is left entirely to the browser. */
self.addEventListener("install", event => {
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;

  // Do not proxy third-party API, auth, CDN or realtime traffic through this worker.
  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  // Revalidate documents and legacy unversioned scripts/styles; versioned
  // assets keep normal HTTP caching. Never clear storage or reload clients.
  const validate=request.mode==="navigate"||
    (["script","style"].includes(request.destination)&&!requestUrl.searchParams.has("rev")&&!/\/sl-bundle-[a-f0-9]+\.css$/.test(requestUrl.pathname));
  event.respondWith(validate?fetch(request,{cache:"no-cache"}):fetch(request));
});
