/* StudyLab PWA service worker v7.6.
   Network-only page handling plus user-visible Web Push delivery. */
self.addEventListener("install", event => {
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  self.clients.claim();
});

self.addEventListener("push", event => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; } catch (_) {}
    const title = payload.title || "StudyLab";
    const options = {
      body: payload.body || "You have a Study Room update.",
      icon: "/assets/icon/studylab-192.png",
      badge: "/assets/icon/studylab-192.png",
      tag: payload.tag || "studylab-study-room",
      renotify: false,
      silent: false,
      data: payload.data || { url: "/study-room.html" }
    };
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const visibleClient = windows.find(client => client.visibilityState === "visible" &&
      new URL(client.url).pathname.endsWith("/study-room.html"));
    if (visibleClient) {
      visibleClient.postMessage({ type: "STUDYLAB_PUSH_NOTIFICATION", payload });
      return;
    }
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = event.notification.data?.url || "/study-room.html";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client && new URL(client.url).pathname !== target) {
          await client.navigate(new URL(target, self.location.origin).href);
        }
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target);
  })());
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
