// Offline support for the study app.
// Pages/scripts: cache-first, refreshed in the background (stale-while-revalidate).
// Images and audio: cache-first, kept across versions. Audio range requests are served from the cached full file.
const VER = '20261220175158';
const SHELL = 'shell-' + VER;
const MEDIA = 'media-v1';
const isMedia = u => /\.(png|jpe?g|webp|m4a|mp3)$/i.test(u.pathname);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => fetch('files.json', {cache: 'no-store'})
    .then(r => r.json()).then(list => c.addAll(list.shell))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-') && k !== SHELL)
    .map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function rangeFromCache(req, cached) {
  const buf = await cached.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
  let start = m && m[1] ? +m[1] : 0, end = m && m[2] ? +m[2] : buf.byteLength - 1;
  end = Math.min(end, buf.byteLength - 1);
  return new Response(buf.slice(start, end + 1), {status: 206, headers: {
    'Content-Type': cached.headers.get('Content-Type') || 'audio/mp4',
    'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
    'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes'}});
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const key = url.origin + url.pathname;   // ignore #hash and ?query
  if (isMedia(url)) {
    e.respondWith((async () => {
      const c = await caches.open(MEDIA);
      const hit = await c.match(key);
      if (hit) return req.headers.has('range') ? rangeFromCache(req, hit) : hit;
      if (req.headers.has('range')) return fetch(req);          // stream; full file is cached by "download all"
      const r = await fetch(req);
      if (r.ok && r.status === 200) c.put(key, r.clone());
      return r;
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    const hit = await c.match(key);
    const net = fetch(req).then(r => { if (r.ok && r.status === 200) c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('غير متوفر بدون نت', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});
  })());
});
