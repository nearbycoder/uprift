// Generated as play/worker.js after the release has been built.
// Registration happens only on a player's explicit offline request.
const { paths, release } = self.UPRIFT_PACK;
const base = new URL('../', self.registration.scope);
const prefix = 'uprift-offline-' + base.pathname + '-';
const store = prefix + release;
const files = new Set(paths.map(file => new URL(file, base).href));
const page = [...files].find(url => url.startsWith(self.registration.scope + 'index.html?rev='));
async function install() {
  const target = await caches.open(store);
  const previous = (await caches.keys()).filter(id => id.startsWith(prefix) && id !== store);
  const old = await Promise.all(previous.map(name => caches.open(name)));
  const pending = [...files];
  let count = 0;
  async function download() {
    for (let url; (url = pending.shift());) {
      let hit = await target.match(url);
      for (const other of url.includes('?rev=') || url.includes('/assets/') ? old : []) {
        if (hit) break;
        hit = await other.match(url);
      }
      if (!hit) hit = await fetch(url, { cache: 'no-cache', credentials: 'omit' });
      if (!hit.ok || hit.status !== 200 || hit.redirected) throw Error('Unable to store ' + url);
      await target.put(url, hit);
      count++;
      if (count % 4 === 0 || count === files.size) {
        const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const entry of pages)
          if (entry.url.startsWith(self.registration.scope)) {
            entry.postMessage({ type: 'uprift-offline', count, total: files.size });
          }
      }
    }
  }
  const downloads = await Promise.allSettled(Array.from({ length: 4 }, () => download()));
  const failed = downloads.find(r => r.status === 'rejected');
  if (failed) {
    await caches.delete(store);
    throw failed.reason;
  }
}
self.addEventListener('install', event => event.waitUntil(install()));
self.addEventListener('activate', event =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== store) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
function partial(blob, header) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]))
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } });
  const start = match[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(blob.size - 1, Number(match[2])) : blob.size - 1;
  if (start > end)
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } });
  return new Response(blob.slice(start, end + 1, blob.type), {
    status: 206,
    headers: {
      'Content-Type': blob.type,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size,
    },
  });
}
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = '';
  url.hash = '';
  if (
    req.mode === 'navigate' &&
    (url.href === self.registration.scope || url.href === self.registration.scope + 'index.html')
  ) {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(req);
          if (response.ok) return response;
        } catch {}
        return (await caches.match(page, { cacheName: store })) || Response.error();
      })(),
    );
  } else if (files.has(req.url)) {
    event.respondWith(
      (async () => {
        const result = await caches.match(req.url, { cacheName: store });
        if (!result) return fetch(req);
        const wants = req.headers.get('Range');
        return wants ? partial(await result.blob(), wants) : result;
      })(),
    );
  }
});
