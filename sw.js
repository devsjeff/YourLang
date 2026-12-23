// Keeps the game playing with no internet, after it has been opened once.
// The build (learn/build.js) fills in VERSION and FILES. Served straight from the source folder the
// list is empty, so while you are editing, every request goes to the network as usual.
// Only the files in that list are ever answered from here; nothing is sent anywhere.
const VERSION = "dev";
const FILES = [];

const PREFIX = `yourlang ${self.registration.scope} `;
const CACHE = PREFIX + VERSION;
const wanted = new Set(FILES.map((file) => new URL(file, self.location.href).href));

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "no-cache" }))))
    .then(() => self.skipWaiting()));
});

// A new version has arrived whole: forget the old one.
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  if (url.pathname.endsWith("/")) url.pathname += "index.html";
  if (event.request.method !== "GET" || !wanted.has(url.href)) return;
  event.respondWith(caches.match(url.href, { cacheName: CACHE }).then((hit) => hit || fetch(event.request)));
});
