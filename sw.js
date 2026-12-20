const VERSION = "v196";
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
// Webプッシュ通知（OKcore）：届いた通知を出し、押されたら OKcore の該当の画面を開く
self.addEventListener("push", e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: "OKcore", body: e.data ? e.data.text() : "" }; }
  const base = self.registration.scope;
  e.waitUntil(self.registration.showNotification(d.title || "OKcore", { body: d.body || "", tag: d.tag || undefined, icon: base + "sogo/icons/icon-192.png?v=2", data: { url: d.url || "" }, lang: "ja" }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.url) || "";
  const target = self.registration.scope + "sogo/" + (u ? "?n=" + encodeURIComponent(u) : "");
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.includes("/sogo/"));
    if (c) { c.postMessage({ type: "okpush", url: u }); return c.focus(); }
    return self.clients.openWindow(target);
  }));
});
