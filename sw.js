/* Hitungku service worker — dibuat otomatis oleh build.mjs */
const CACHE = 'hitungku-3ce625b03bs';
const PRECACHE = ["./","index.html","jadwal-imsakiyah-2027.html","jadwal-sholat.html","jam-sholat-digital-masjid.html","kalender-2027.html","kalender-hijriah-2027.html","kalkulator-biaya-beli-rumah.html","kalkulator-bpjs.html","kalkulator-gaji-bersih.html","kalkulator-gaji-pns.html","kalkulator-hari-kerja.html","kalkulator-kpr.html","kalkulator-lembur.html","kalkulator-pajak-kendaraan.html","kalkulator-pensiun-pns.html","kalkulator-pesangon.html","kalkulator-pph-21.html","kalkulator-spt-tahunan.html","kalkulator-thr-asn.html","kalkulator-thr.html","kalkulator-warisan-islam.html","kalkulator-zakat.html","layar-masjid.html","panduan-lapor-spt-coretax.html","privasi.html","tentang.html","umk-2027-banten.html","umk-2027-jawa-barat.html","umk-2027-jawa-tengah.html","umk-2027-jawa-timur.html","umk-2027.html","ump-2027.html","zakat-fitrah-fidyah-2027.html","assets/app.js?v=4fa9fc7c","assets/bricolage-grotesque-latin-600-normal.woff2","assets/bricolage-grotesque-latin-700-normal.woff2","assets/calc.js?v=4fa9fc7c","assets/config.js?v=4fa9fc7c","assets/favicon.svg","assets/hanken-grotesk-latin-400-normal.woff2","assets/hanken-grotesk-latin-500-normal.woff2","assets/hanken-grotesk-latin-600-normal.woff2","assets/hanken-grotesk-latin-700-normal.woff2","assets/icon-180.png","assets/icon-192.png","assets/icon-512.png","assets/icon-maskable-512.png","assets/kota.js?v=4fa9fc7c","assets/layar.css?v=4fa9fc7c","assets/layar.js?v=4fa9fc7c","assets/spline-sans-mono-latin-500-normal.woff2","assets/spline-sans-mono-latin-600-normal.woff2","assets/style.css?v=4fa9fc7c","assets/ui.js?v=4fa9fc7c","manifest.webmanifest"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('hitungku-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const salin = res.clone(); caches.open(CACHE).then((c) => c.put(req, salin)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match(req.url.replace(/\/?(\?.*)?$/, '.html'), { ignoreSearch: true })).then((r) => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => {
    if (res.ok && res.status === 200 && res.type === 'basic') { const salin = res.clone(); caches.open(CACHE).then((c) => c.put(req, salin)); }
    return res;
  })));
});
