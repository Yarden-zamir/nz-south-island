/* Offline: the page and its files come from the precache. Map tiles come from the 'tiles' cache, which the page
   fills from the map packs; a tile used online is kept there too. A tile missing offline is cut from a saved
   tile of a lower zoom and enlarged. */
var VERSION = 'nz-3200f3d78325';
var PRECACHE = ["./", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "tiles/index.json", "extra.json", "vendor/leaflet.min.js", "vendor/leaflet.min.css", "vendor/images/layers.png", "vendor/images/layers-2x.png", "vendor/fonts/fonts.css", "vendor/fonts/assistant-hebrew.woff2", "vendor/fonts/assistant-latin-ext.woff2", "vendor/fonts/assistant-latin.woff2", "vendor/fonts/rubik-hebrew.woff2", "vendor/fonts/rubik-latin-ext.woff2", "vendor/fonts/rubik-latin.woff2"];
var KEEP = ['tiles', 'tiles-meta'];

self.addEventListener('install', function (e) {
  /* cache: 'reload' skips the HTTP cache, so a new version never stores a stale file */
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(PRECACHE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION && KEEP.indexOf(k) < 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function bare(url) { var u = new URL(url); return u.origin + u.pathname; }

function enlarged(cache, layer, z, x, y) {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return Promise.resolve(null);
  var d = 1;
  function next() {
    if (d > 8 || z - d < 0) return Promise.resolve(null);
    var pz = z - d, px = x >> d, py = y >> d, n = 1 << d;
    var url = 'https://basemaps.linz.govt.nz/v1/tiles/' + layer + '/WebMercatorQuad/' + pz + '/' + px + '/' + py + '.webp';
    return cache.match(url).then(function (hit) {
      if (!hit || !hit.ok) { d++; return next(); }
      return hit.blob().then(createImageBitmap).then(function (bmp) {
        var s = bmp.width / n, cv = new OffscreenCanvas(256, 256), g = cv.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(bmp, (x - (px << d)) * s, (y - (py << d)) * s, s, s, 0, 0, 256, 256);
        return cv.convertToBlob({ type: 'image/png' });
      }).then(function (blob) { return new Response(blob, { headers: { 'content-type': 'image/png' } }); })
        .catch(function () { d++; return next(); });
    });
  }
  return next();
}

function tile(req) {
  var m = /\/v1\/tiles\/([\w-]+)\/WebMercatorQuad\/(\d+)\/(\d+)\/(\d+)\.webp$/.exec(new URL(req.url).pathname);
  var layer = m ? m[1] : 'other';
  var name = 'tiles';
  var key = bare(req.url);
  return caches.open(name).then(function (c) {
    return c.match(key).then(function (hit) {
      if (hit) return hit;
      return fetch(req.url, { mode: 'cors', credentials: 'omit' }).then(function (res) {
        if (res.ok && layer === 'topo-raster') c.put(key, res.clone());
        if (res.ok || !m) return res;
        throw new Error('HTTP ' + res.status);
      }).catch(function () {
        if (!m) return Response.error();
        return enlarged(c, layer, +m[2], +m[3], +m[4]).then(function (r) { return r || Response.error(); });
      });
    });
  });
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.hostname === 'basemaps.linz.govt.nz') { e.respondWith(tile(e.request)); return; }
  if (url.origin !== location.origin) return;
  /* the packs go to the page as they are; the page stores their tiles */
  if (/\.pack$/.test(url.pathname) || url.pathname.indexOf('/_kitshn/') === 0) return;
  e.respondWith(caches.open(VERSION).then(function (c) {
    var navigate = e.request.mode === 'navigate';
    return c.match(navigate ? './' : e.request, { ignoreSearch: navigate }).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).catch(function () { return navigate ? c.match('./') : Response.error(); });
    });
  }));
});
