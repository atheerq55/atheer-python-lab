/* ATHEER LABS — وضع دون إنترنت
   © 2026 أثير محمد عبدالله قاسم — ATHEER LABS
   يخزّن صفحات التدريب العام بعد أول تحميل لتعمل دون اتصال.
   لا يخزّن أبدًا بيانات فصلي السحابية أو رموز الفصل أو أي طلب خارجي. */
'use strict';

var CACHE = 'atheer-labs-v35';
var PAGES = ['./', './index.html', './home.html', './qudrat.html', './tachseeli.html', './classroom.html'];
var ASSETS = PAGES.concat(['./manifest.json', './icon-192.png', './icon-512.png']);
var ENGINE_CACHE = 'atheer-engine-v1';
var ENGINE_CORE = [
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide.js',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide.asm.js',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide.asm.wasm',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/python_stdlib.zip',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide-lock.json'
];
function isEngine(url) {
  return (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'cdn.jsdelivr.net') &&
         (url.pathname.indexOf('/pyodide/') >= 0 || url.pathname.indexOf('pyodide@') >= 0);
}
function cacheEngine(event) {
  event.respondWith(
    caches.open(ENGINE_CACHE).then(function (cache) {
      return cache.match(event.request).then(function (hit) {
        if (hit) return hit;
        return fetch(event.request).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) cache.put(event.request, res.clone());
          return res;
        });
      });
    })
  );
}
var PAGE_NAMES = { '': 1, 'index.html': 1, 'home.html': 1, 'qudrat.html': 1, 'tachseeli.html': 1, 'classroom.html': 1 };
var ASSET_NAMES = { 'manifest.json': 1, 'icon-192.png': 1, 'icon-512.png': 1, 'atheer-sync.js': 1 };

function fileName(url) {
  var parts = url.pathname.split('/');
  return parts[parts.length - 1] || '';
}

/* مفتاح التخزين بلا أي معاملات استعلام، حتى لا يُحفظ رمز فصل أو غيره */
function cleanKey(url) {
  return url.origin + url.pathname;
}

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* كل ملف على حدة حتى لا يفشل التثبيت كله لغياب ملف واحد */
      return Promise.all(ASSETS.map(function (asset) {
        return fetch(asset, {cache:'reload'}).then(function(res){return res&&res.ok?cache.put(asset,res):null;}).catch(function () { /* يُخزّن لاحقًا عند أول فتح */ });
      }));
    }).then(function () {
      return caches.open(ENGINE_CACHE).then(function (cache) {
        return Promise.all(ENGINE_CORE.map(function (u) {
          return fetch(u).then(function (res) { return res && res.ok ? cache.put(u, res) : null; }).catch(function () {});
        }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  if (self.registration.navigationPreload) { event.waitUntil(self.registration.navigationPreload.enable().catch(function () {})); }
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        return (name === CACHE || name === ENGINE_CACHE) ? null : caches.delete(name);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;               /* الدخول والمزامنة: شبكة فقط */
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (isEngine(url)) { cacheEngine(event); return; }  /* محرك Python: يُخزّن عند أول تحميل ليعمل دون إنترنت */
  if (url.origin !== self.location.origin) return; /* Supabase وZoom وغيرها: شبكة فقط، لا تخزين */

  var name = fileName(url);

  if (req.mode === 'navigate' || PAGE_NAMES[name]) {
    if (!PAGE_NAMES[name] && !/\.(html)$/.test(name)) return; /* صفحات المعمل: شبكة أولًا ثم مخزّن */
    /* المخزّنة فورًا لفتح سريع، مع تحديث في الخلفية للزيارة التالية؛
       وإن لم توجد نسخة مخزّنة فالشبكة أولًا. */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(cleanKey(url), copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(cleanKey(url), { ignoreSearch: true }).then(function (hit) {
          return hit || caches.match('./home.html').then(function(h){return h||caches.match('./index.html');}).then(function(h){return h||caches.match('./');});
        });
      })
    );
    return;
  }

  if (ASSET_NAMES[name]) {
    /* المخزّن أولًا مع تحديث في الخلفية عند عودة الإنترنت */
    event.respondWith(
      caches.match(cleanKey(url), { ignoreSearch: true }).then(function (hit) {
        var fresh = fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put(cleanKey(url), copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || fresh;
      })
    );
  }
  /* أي طلب آخر: شبكة فقط دون تخزين */
});
