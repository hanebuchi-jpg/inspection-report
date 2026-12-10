const VERSION = "v140";
const CACHE = "inspect-" + VERSION;
const CORE = ["./", "./index.html", "./okcommon.js", "./okmanual.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png",
  "./sagyo.html", "./manifest-sagyo.webmanifest", "./sagyo-icon-192.png", "./sagyo-icon-512.png", "./sagyo-icon-maskable-512.png", "./sagyo-apple-touch-icon.png",
  "./kanryo.html", "./manifest-kanryo.webmanifest", "./kanryo-icon-192.png?v=1", "./kanryo-icon-512.png?v=1", "./kanryo-icon-maskable-512.png?v=1", "./kanryo-apple-touch-icon.png?v=1",
  "./renkei.html", "./manifest-renkei.webmanifest", "./renkei-icon-192.png?v=1", "./renkei-icon-512.png?v=1", "./renkei-icon-maskable-512.png?v=1", "./renkei-apple-touch-icon.png?v=1",
  "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("inspect-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin) {
    // network first (always check for a newer copy) so updates arrive; cache when offline
    e.respondWith(fetch(req, {cache: "no-cache"}).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match("./index.html"))));
    return;
  }
  if (/cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname)) {
    // cache first for libraries and fonts
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res;
    })));
  }
});
