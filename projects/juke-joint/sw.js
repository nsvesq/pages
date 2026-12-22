// Juke Joint service worker: caches the app shell so it opens offline. Bump CACHE when shell files change.
const CACHE = "jukejoint-v3";
const FONT_FILES = ["fonts/font-01.woff2","fonts/font-02.woff2","fonts/font-03.woff2","fonts/font-04.woff2","fonts/font-05.woff2","fonts/font-06.woff2","fonts/font-07.woff2","fonts/font-08.woff2","fonts/font-09.woff2","fonts/font-10.woff2","fonts/font-11.woff2","fonts/font-12.woff2","fonts/font-13.woff2","fonts/font-14.woff2","fonts/font-15.woff2","fonts/font-16.woff2","fonts/font-17.woff2"];
const SHELL = ["./", "index.html", "manifest.webmanifest", "favicon.svg", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "fonts/fonts.css", ...FONT_FILES];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // YouTube, Google APIs, fonts: network only
  // Network first so updates show up, cache as fallback when offline
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
