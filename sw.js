/* ATHEER LABS — وضع دون إنترنت
   © 2026 أثير محمد عبدالله قاسم — ATHEER LABS
   يخزّن صفحات التدريب العام بعد أول تحميل لتعمل دون اتصال.
   لا يخزّن أبدًا بيانات فصلي السحابية أو رموز الفصل أو أي طلب خارجي. */
'use strict';

var CACHE = 'atheer-labs-v58';
var PAGES = ['./', './index.html', './home.html', './qudrat.html', './tachseeli.html', './classroom.html', './curriculum.html', './exercises.html', './python.html', './sql.html', './profile.html', './verify.html', './certificate.html', './citation.html'];
var ASSETS = PAGES.concat(['./manifest.json', './icon-192.png', './icon-512.png', './CURRICULUM.md', './EXERCISES.md', './autocomplete.js', './levels.html', './feedback.html', './img-lab3d-1.webp', './img-lab3d-2.webp', './img-lab3d-3.webp', './img-lab3d-4.webp', './img-book-cover.webp', './img-book-page1.jpg', './img-book-page2.jpg']);
var ENGINE_CACHE = 'atheer-engine-v1';
var ENGINE_CORE = [
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide.js',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide.asm.js',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide.asm.wasm',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/python_stdlib.zip',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyodide-lock.json',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/kiwisolver-1.4.8-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/matplotlib-3.8.4-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pandas-2.3.3-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pillow-11.3.0-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/micropip-0.11.1-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pyparsing-3.2.1-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/numpy-2.2.5-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/sympy-1.13.3-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/contourpy-1.3.1-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/packaging-26.2-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/python_dateutil-2.9.0.post0-py2.py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/mpmath-1.3.0-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/joblib-1.4.2-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/scipy-1.14.1-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/six-1.17.0-py2.py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/cycler-0.12.1-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/scikit_learn-1.7.0-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/statsmodels-0.14.4-cp313-cp313-pyemscripten_2025_0_wasm32.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/pytz-2025.2-py2.py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/threadpoolctl-3.5.0-py3-none-any.whl',
  'https://cdn.jsdelivr.net/pyodide/v0.29.4/full/fonttools-4.56.0-py3-none-any.whl',
  'https://files.pythonhosted.org/packages/c0/da/977ded879c29cbd04de313843e76868e6e13408a94ed6b987245dc7c8506/openpyxl-3.1.5-py2.py3-none-any.whl',
  'https://files.pythonhosted.org/packages/83/11/00d3c3dfc25ad54e731d91449895a79e4bf2384dc3ac01809010ba88f6d5/seaborn-0.13.2-py3-none-any.whl',
  'https://files.pythonhosted.org/packages/c1/8b/5fe2cc11fee489817272089c4203e679c63b570a5aaeb18d852ae3cbba6a/et_xmlfile-2.0.0-py3-none-any.whl'
];
function isEngine(url) {
  return (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'files.pythonhosted.org' || url.hostname === 'pypi.org') &&
         (url.pathname.indexOf('/pyodide/') >= 0 || url.pathname.indexOf('pyodide@') >= 0 || url.pathname.indexOf('.whl') >= 0);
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
var PAGE_NAMES = { '': 1, 'index.html': 1, 'home.html': 1, 'qudrat.html': 1, 'tachseeli.html': 1, 'classroom.html': 1, 'python.html': 1, 'sql.html': 1, 'profile.html': 1, 'verify.html': 1, 'certificate.html': 1, 'citation.html': 1 };
var ASSET_NAMES = { 'manifest.json': 1, 'icon-192.png': 1, 'icon-512.png': 1, 'atheer-sync.js': 1, 'CURRICULUM.md': 1, 'EXERCISES.md': 1, 'autocomplete.js': 1 };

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
      /* لا نخزّن حزم المحرك الثقيلة عند التثبيت: كانت تزاحم تحميل Pyodide نفسه
         على الشبكات البطيئة حتى تنتهي مهلته. تُخزَّن عند أول استخدام فعلي (cacheEngine). */
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  if (self.registration.navigationPreload) { event.waitUntil(self.registration.navigationPreload.enable().catch(function () {})); }
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.map(function (name) {
        return (name === CACHE || name === ENGINE_CACHE || (name.indexOf('atheer-labs-')!==0 && name.indexOf('atheer-engine-')!==0)) ? null : caches.delete(name);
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

  if (name === 'atheer-sync.js' || name === 'autocomplete.js') {
    /* سكربتا الواجهة: شبكة أولًا حتى تصل إصلاحاتهما فورًا ولا يعلق كاش قديم،
       والمخزّن احتياط عند انقطاع الاتصال. */
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(cleanKey(url), copy); });
        }
        return res;
      }).catch(function () { return caches.match(cleanKey(url), { ignoreSearch: true }); })
    );
    return;
  }

  if (ASSET_NAMES[name] || /\.(png|jpe?g|webp|svg|gif|ico|css|js|json|md|woff2?|ttf)$/.test(name)) {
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
