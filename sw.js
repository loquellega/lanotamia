/* LaNotaMia · service worker
   La interfaz se sirve desde el equipo al instante (sin esperar a la red) y se actualiza
   por detrás: una versión nueva de la app se ve a partir de la siguiente vez que la abras.
   Las imágenes de referencia se guardan en el equipo la primera vez que se ven y no se
   vuelven a pedir al servidor (no cambian nunca: cada una tiene su propio id).
   El visor de PDF (vendor/pdfjs) se guarda la primera vez que se usa.
   Las notas (api.php) nunca se guardan aquí: viven en el servidor y en el equipo.
   © 2026 Héctor Cruz Juárez · GPL-3.0-or-later */
const CACHE = 'lanotamia-0.6';
const IMAGENES = 'lanotamia-imagenes';
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'icono-180.png', 'favicon-32.png', 'favicon-64.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== IMAGENES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('api.php')) {
    // miniaturas e imágenes: primero del equipo
    // (solo imágenes completas: video y audio piden rangos y van directo al servidor)
    const dest = e.request.destination;
    if (u.searchParams.get('a') === 'archivo' && u.searchParams.get('ver') === '1' && !e.request.headers.has('range') && (dest === 'image' || dest === '')) {
      e.respondWith(caches.open(IMAGENES).then(async c => {
        const g = await c.match(e.request);
        if (g) return g;
        const r = await fetch(e.request);
        if (r.status === 200 && /^image\//.test(r.headers.get('content-type') || '')) c.put(e.request, r.clone());
        return r;
      }));
    }
    return;
  }
  const pagina = e.request.mode === 'navigate';
  e.respondWith(caches.open(CACHE).then(async c => {
    const guardado = await c.match(pagina ? './' : e.request, { ignoreSearch: pagina });
    const red = fetch(e.request).then(r => {
      if (r.ok && r.type === 'basic') c.put(pagina ? './' : e.request, r.clone());
      return r;
    }).catch(() => null);
    if (guardado) { e.waitUntil(red); return guardado; }
    return (await red) || (await c.match('./')) || Response.error();
  }));
});
