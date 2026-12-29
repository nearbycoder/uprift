// Generated as play/worker.js after the release has been built.
// Registration happens only on a player's explicit offline request.
const { paths, integrity, release } = self.UPRIFT_PACK;
const base = new URL('../', self.registration.scope);
const prefix = 'uprift-offline-' + base.pathname + '-';
const store = prefix + release;
const files = new Map(paths.map((file, i) => [new URL(file, base).href, integrity[i]]));
const page = [...files.keys()].find(url => url.startsWith(self.registration.scope + 'index.html?rev='));
async function notify(data) {
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of pages)
    if (client.url.startsWith(self.registration.scope))
      client.postMessage({ type: 'uprift-offline', ...data });
}
// A release can reach multiple CDN edges at different times. Reject stale
// responses and retry just the missing file, including interrupted bodies.
async function save(target, url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const hit = await fetch(url, {
        cache: attempt === 0 ? 'no-cache' : 'reload',
        credentials: 'omit',
        redirect: 'error',
        integrity: files.get(url),
        signal: AbortSignal.timeout(18000),
      });
      if (hit.status !== 200 || hit.redirected) throw Error('Incomplete download');
      await target.put(url, hit);
      return;
    } catch (error) {
      if (error.name === 'QuotaExceededError' || attempt >= 2) throw error;
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
}
async function install() {
  const target = await caches.open(store);
  const previous = (await caches.keys()).filter(id => id.startsWith(prefix) && id !== store);
  const old = await Promise.all(previous.map(name => caches.open(name)));
  const pending = [...files.keys()];
  let count = 0;
  async function download() {
    for (let url; (url = pending.shift());) {
      let hit = await target.match(url);
      for (const other of url.includes('?rev=') || url.includes('/assets/') ? old : []) {
        if (hit) break;
        hit = await other.match(url);
      }
      if (hit) await target.put(url, hit);
      else await save(target, url);
      count++;
      if (count % 4 === 0 || count === files.size) {
        await notify({ count, total: files.size });
      }
    }
  }
  const downloads = await Promise.allSettled(Array.from({ length: 4 }, () => download()));
  const failed = downloads.find(r => r.status === 'rejected');
  if (failed) {
    await caches.delete(store);
    await notify({ failed: failed.reason?.name === 'QuotaExceededError' ? 'storage' : 'download' });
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
