/* Roadbook: app-bestanden bewaren zodat de app snel opent; altijd eerst de nieuwste versie proberen.
   Gegevens (de Google Sheet) gaan hier nooit door: enkel GET-verzoeken naar deze site zelf. */
const C = "roadbook-2", PDFJS = "roadbook-pdfjs-4.10.38", KEEP = [C, PDFJS, "roadbook-files"];  // roadbook-files: offline bewaarde projectbestanden
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(["./", "manifest.webmanifest", "icon-192.png", "apple-touch-icon.png"])).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("roadbook-") && !KEEP.includes(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  // de pdf-lezer (vaste versie): één keer ophalen en bewaren, zodat pdf's ook offline openen
  if (e.request.method === "GET" && u.host === "cdn.jsdelivr.net" && u.pathname.includes("/pdfjs-dist@4.10.38/")) {
    e.respondWith(caches.open(PDFJS).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
    return;
  }
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./"))));
});
