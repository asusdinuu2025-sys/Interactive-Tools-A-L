self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

// Let the browser use the network for every request, especially payment traffic.
self.addEventListener("fetch", () => {});
