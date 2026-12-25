/* FeedTrip service worker: offline shell + versioned cache.
   Navigations are network-first (fresh app when online, cached shell when not);
   static assets are stale-while-revalidate. Bump VERSION on each release. */
const VERSION = "feedtrip-v1.45";
const SHELL = ["./", "./index.html", "./welcome.html", "./manifest.json?v=144",
  "./icon.svg?v=144", "./icon-maskable.svg?v=144",
  "./icon-192.png?v=144", "./icon-512.png?v=144",
  "./icon-maskable-512.png?v=144", "./apple-touch-icon.png?v=144"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const OFFLINE = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>FeedTrip</title>
<style>body{font-family:system-ui,sans-serif;background:#FFFFFF;color:#142A46;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center}</style></head>
<body><div><h1>אין חיבור לאינטרנט</h1><p>FeedTrip צריך חיבור כדי להיטען בפעם הראשונה. נסו שוב כשיש רשת.</p></div></body></html>`;

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // APIs, maps, fonts, images: straight to network

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put("./index.html", copy)); return r; })
        .catch(async () => (await caches.match("./index.html")) || new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } }))
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(r => {
        if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return r;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
