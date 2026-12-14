const CACHE = 'smartclinic-v6';
/* Charts are NOT precached: each one is fetched the first time its card opens,
   then kept in this cache. Precaching all of them cost ~2.3 MB on every cache
   bump, on a phone, before the doctor had looked at a single chart. */
const FILES = ['./index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon-180.png', 'favicon-32.png'];
const CHARTS = ['./g/c_f0.webp', './g/c_fhc.webp', './g/c_f2.webp', './g/c_b0.webp', './g/c_mhc.webp', './g/c_m2.webp'];
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type !== 'warm-charts') return;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const u of CHARTS) {
      try {
        if (await c.match(u)) continue;
        const r = await fetch(u, { cache: 'no-store' });
        if (r && r.ok) await c.put(u, r);
      } catch (err) {}
    }
  })());
});
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let same = false;
  try { same = new URL(req.url).origin === self.location.origin; } catch (err) { same = false; }
  // Supabase API and storage calls always go to the network; never cached.
  if (!same) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        const c = await caches.open(CACHE);
        c.put('./index.html', res.clone());
        return res;
      } catch (err) {
        return (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }))
  );
});
