// Réseau d’abord (3 s maximum), copie locale sinon : l’application s’ouvre sans connexion.
const CACHE = "cap-abidjan-2";
const FICHIERS = ["./", "app.css", "app.js", "logique.js", "icones.js", "manifest.webmanifest", "icones/icone-180.png", "icones/icone-192.png", "icones/icone-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("cap-abidjan-") && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const reseau = fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok && !r.redirected) c.put(e.request, r.clone()); return r; });
    reseau.catch(() => {});
    const delai = new Promise((_, non) => setTimeout(() => non(new Error("délai")), 3000));
    try { return await Promise.race([reseau, delai]); }
    catch {
      const copie = (await c.match(e.request, { ignoreSearch: true })) ?? (e.request.mode === "navigate" ? await c.match("./") : null);
      return copie ?? reseau;
    }
  })());
});
