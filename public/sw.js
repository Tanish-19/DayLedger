const cacheName = "dayledger-offline-v1";
const offline = "/offline.html";
const assets = [offline, "/icon-192.png", "/icon-512.png", "/icon-maskable.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("dayledger-offline-") && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  const path = new URL(event.request.url).pathname;
  if (assets.includes(path)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(path)) ?? fetch(event.request)));
    return;
  }
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.open(cacheName).then(cache => cache.match(offline))));
});
