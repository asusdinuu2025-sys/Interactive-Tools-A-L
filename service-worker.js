/* StudyLab PWA service worker v7.7.
   Safe static-asset caching plus user-visible Web Push delivery.
   Documents, authentication, APIs and realtime traffic remain network-only. */
const STATIC_CACHE_PREFIX = "studylab-static-";
const STATIC_CACHE_NAME = "studylab-static-v2-20270101-studylab-20270102-v2";
const STATIC_CACHE_LIMIT = 180;
const STATIC_ASSET_PATH = /^\/assets\//;
const STATIC_ASSET_EXTENSION = /\.(?:css|js|mjs|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf)$/i;

self.addEventListener("install", event => self.skipWaiting());
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(STATIC_CACHE_PREFIX) && name !== STATIC_CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

function isStaticAssetRequest(request, url) {
  if (request.method !== "GET" || request.mode === "navigate" || request.headers.has("range")) return false;
  if (url.origin !== self.location.origin || !STATIC_ASSET_PATH.test(url.pathname)) return false;
  if (!STATIC_ASSET_EXTENSION.test(url.pathname)) return false;
  if (request.destination && !["script", "style", "image", "font"].includes(request.destination)) return false;
  return true;
}
function isCacheableResponse(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  const policy = response.headers.get("cache-control") || "";
  return !/\b(?:no-store|private)\b/i.test(policy);
}
async function trimStaticCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - STATIC_CACHE_LIMIT;
  if (excess > 0) await Promise.all(keys.slice(0, excess).map(key => cache.delete(key)));
}
async function fetchAndStore(request, cache) {
  try {
    const response = await fetch(request);
    if (isCacheableResponse(response)) {
      await cache.put(request, response.clone());
      await trimStaticCache(cache);
    }
    return response;
  } catch (_) { return null; }
}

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
  const requestUrl = new URL(request.url);
  if (!isStaticAssetRequest(request, requestUrl)) return;
  const immutable = requestUrl.searchParams.has("rev") ||
    /\/sl-bundle-[a-f0-9]+\.css$/i.test(requestUrl.pathname);
  const cachePromise = caches.open(STATIC_CACHE_NAME);

  if (!immutable) {
    // Start refresh and extend the event synchronously before async work.
    const updatePromise = cachePromise.then(cache => fetchAndStore(request, cache));
    event.waitUntil(updatePromise.then(() => cachePromise).then(trimStaticCache).catch(() => {}));
    event.respondWith((async () => {
      const cache = await cachePromise;
      const cached = await cache.match(request);
      if (cached) return cached;
      const fresh = await updatePromise;
      return fresh || Response.error();
    })());
    return;
  }

  // Fingerprinted assets never change at the same URL.
  event.respondWith((async () => {
    const cache = await cachePromise;
    const cached = await cache.match(request);
    if (cached) return cached;
    const fresh = await fetchAndStore(request, cache);
    return fresh || Response.error();
  })());
});


