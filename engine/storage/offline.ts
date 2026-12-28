// The offline copy is optional and limited to the /play/ scope. Do not
// uninstall a registration that belongs to the host or a different game.
const scope = () => new URL(import.meta.env.BASE_URL + 'play/', location.origin).href;
const script = () => scope() + 'worker.js';
export function canStore() {
  try {
    return Boolean(
      import.meta.env.PROD && window.isSecureContext && navigator.serviceWorker && window.caches,
    );
  } catch {
    return false;
  }
}
async function own() {
  const item = await navigator.serviceWorker.getRegistration(scope());
  const code = item?.installing ?? item?.waiting ?? item?.active;
  return item?.scope === scope() && code?.scriptURL === script() ? item : undefined;
}
export class Offline {
  state: 'unavailable' | 'ready' | 'working' | 'saved' = 'unavailable';
  message = '';
  onUpdate = () => {};
  async init() {
    if (!canStore()) return;
    try {
      const registration = await own();
      const name = 'uprift-offline-' + new URL(import.meta.env.BASE_URL, location.origin).pathname + '-';
      const stored = (await caches.keys()).some(key => key.startsWith(name));
      this.state = registration?.active && stored ? 'saved' : 'ready';
      this.onUpdate();
    } catch {}
  }
  private report = (e: MessageEvent) => {
    if (e.data?.type !== 'uprift-offline' || e.origin !== location.origin || this.state !== 'working') return;
    const { count, total } = e.data;
    if (total > 0 && count <= total) {
      this.message = 'Saving game files · ' + Math.round((100 * count) / total) + '%';
      this.onUpdate();
    }
  };
  private async install() {
    const current = await navigator.serviceWorker.getRegistration(scope());
    if (current?.scope === scope() && !(await own())) throw Error('This path is already in use.');
    const reg = await navigator.serviceWorker.register(script(), { scope: scope(), updateViaCache: 'none' });
    const worker = reg.installing ?? reg.waiting ?? reg.active;
    if (!worker) throw Error('No offline worker.');
    await new Promise<void>((resolve, reject) => {
      const check = () => {
        if (worker.state === 'activated' || (worker.state === 'installed' && reg.active)) {
          worker.removeEventListener('statechange', check);
          resolve();
        } else if (worker.state === 'redundant') {
          worker.removeEventListener('statechange', check);
          reject(Error('Offline installation failed.'));
        }
      };
      worker.addEventListener('statechange', check);
      check();
    });
    this.state = 'saved';
    this.message = 'Offline copy saved. Bookmark this play page to return.';
  }
  private async remove() {
    const reg = await own();
    await reg?.unregister();
    const prefix = 'uprift-offline-' + new URL(import.meta.env.BASE_URL, location.origin).pathname + '-';
    for (const key of await caches.keys()) if (key.startsWith(prefix)) await caches.delete(key);
    this.state = 'ready';
    this.message = 'Offline files removed. Your runs and settings are still saved.';
  }
  async toggle() {
    if (this.state !== 'ready' && this.state !== 'saved') return;
    const previous = this.state;
    this.state = 'working';
    this.message = previous === 'saved' ? 'Removing offline files…' : 'Saving game files…';
    this.onUpdate();
    navigator.serviceWorker.addEventListener('message', this.report);
    try {
      if (previous === 'saved') await this.remove();
      else await this.install();
    } catch {
      this.state = previous;
      this.message = 'Offline storage is unavailable. Check your connection and browser storage space.';
    } finally {
      navigator.serviceWorker.removeEventListener('message', this.report);
      this.onUpdate();
    }
  }
}
