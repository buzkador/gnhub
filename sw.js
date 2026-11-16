/* GN Hub · Service worker: abre al instante y funciona sin conexión.
 * Al publicar cambios en la app, sube el número de CACHE para forzar la actualización. */
const CACHE = "gnhub-v1.0.0";
const SHELL = [
  "./", "index.html", "app.js", "config.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon-48.png",
  "logos/GN.webp", "logos/GN_H.webp", "logos/ABC.webp", "logos/CCC.webp", "logos/CLC.webp", "logos/PGN.webp",
  "logos/QVC.webp", "logos/PC.webp", "logos/PCL.webp", "logos/ALT.webp", "logos/TDC.webp", "logos/ADC.webp"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // el servicio de datos nunca se guarda
  const fresh = /\/$|index\.html$|app\.js$|config\.js$/.test(url.pathname);
  if (fresh) {
    // red primero: siempre la versión más reciente; si no hay internet, la guardada
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
  } else {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  }
});
