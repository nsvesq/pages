// Maqam Explorer — Service Worker
// Network-first for the app shell (so updates arrive straight away), falling back to the
// cache when offline. Only same-origin GETs are handled; YouTube and the drone MP3s
// (range requests) go straight to the network. Requests bypass the browser's HTTP cache
// (cache: 'no-cache' revalidates), so a new version never mixes with stale scripts.
const CACHE = 'maqam-explorer-v6';
const FONT_FILES = ["fonts/font-01.woff2","fonts/font-02.woff2","fonts/font-03.woff2","fonts/font-04.woff2","fonts/font-05.woff2","fonts/font-06.woff2","fonts/font-07.woff2","fonts/font-08.woff2","fonts/font-09.woff2","fonts/font-10.woff2","fonts/font-11.woff2","fonts/font-12.woff2","fonts/font-13.woff2","fonts/font-14.woff2","fonts/font-15.woff2","fonts/font-16.woff2","fonts/font-17.woff2","fonts/font-18.woff2","fonts/font-19.woff2","fonts/font-20.woff2","fonts/font-21.woff2","fonts/font-22.woff2","fonts/font-23.woff2","fonts/font-24.woff2"];
const SHELL = [
  './', 'index.html', 'listen.js', 'examples.js', 'notefinder.js', 'manifest.json',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-180.png',
  'fonts/fonts.css', ...FONT_FILES,
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.headers.has('range') || /\.mp3$/i.test(url.pathname)) return;
  e.respondWith(
    (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req, { cache: 'no-cache' })).then(res => {
      if (res && res.status === 200) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
