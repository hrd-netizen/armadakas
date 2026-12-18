/* Service worker PT. Mega Corindo Asia - Logistic and Transportation — aset statis cache-dulu + segarkan di latar,
 * navigasi jaringan-dulu dengan cadangan offline. API GAS TIDAK PERNAH di-cache.
 * Naikkan VERSI setiap rilis. */
var VERSI = 'megacorindo-1.0.2';
var ASET = ['./', './index.html', './lacak.html', './manifest.json', './css/app.css?v=1.0.2', './js/config.js?v=1.0.2', './js/ikon.js?v=1.0.2', './js/inti.js?v=1.0.2', './js/grafik.js?v=1.0.2',
  './js/shell.js?v=1.0.2', './js/halaman-publik.js?v=1.0.2', './js/halaman-kantor.js?v=1.0.2', './js/halaman-keuangan.js?v=1.0.2', './js/halaman-admin.js?v=1.0.2', './js/halaman-sopir.js?v=1.0.2',
  './demo/demo.js?v=1.0.2', './img/icon-192.png', './img/icon-512.png', './img/favicon.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(ASET); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== VERSI; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/script\.google(usercontent)?\.com|api\.airtable|nominatim|fonnte|drive\.google|googleusercontent\.com\/aida/.test(url.host + url.pathname)) return; // jangan cache API & berkas pribadi
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) { var c = r.clone(); caches.open(VERSI).then(function (x) { x.put('./index.html', c); }); return r; }).catch(function () { return caches.match('./index.html'); }));
    return;
  }
  var bolehCache = url.origin === location.origin || /cdnjs\.cloudflare|fonts\.(googleapis|gstatic)/.test(url.host);
  if (!bolehCache) return;
  e.respondWith(caches.match(req).then(function (hit) {
    var segar = fetch(req).then(function (r) { if (r && (r.ok || r.type === 'opaque')) { var c = r.clone(); caches.open(VERSI).then(function (x) { x.put(req, c); }); } return r; }).catch(function () { return hit; });
    return hit || segar;
  }));
});
