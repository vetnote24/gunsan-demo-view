/* 바이탈탭 서비스워커 — 한 번 열면 오프라인에서도 실행 */
var CACHE = 'vitaltap-v2';
var ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];
var SCOPE_PATH = new URL('./', self.location.href).pathname;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf(SCOPE_PATH) !== 0) return;

  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (cached) {
        if (!cached && req.mode === 'navigate') cached = cache.match('./index.html');
        return Promise.resolve(cached).then(function (hit) {
          if (hit) {
            // 캐시 먼저 보여 주고, 뒤에서 최신본으로 조용히 갱신
            e.waitUntil(
              fetch(req).then(function (res) {
                if (res && res.ok) cache.put(req, res.clone());
              }).catch(function () {})
            );
            return hit;
          }
          return fetch(req).then(function (res) {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          }).catch(function () {
            return cache.match('./index.html').then(function (fb) {
              return fb || Response.error();
            });
          });
        });
      });
    })
  );
});
