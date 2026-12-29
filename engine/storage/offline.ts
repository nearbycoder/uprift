// The offline copy is optional and limited to the /play/ scope. Do not
// uninstall a registration that belongs to the host or a different game.
const failedCheck =
  'A game file could not be verified. Check the connection and available storage, then try again.';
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
  private problem = '';
  private report = (e: MessageEvent) => {
    if (e.data?.type !== 'uprift-offline' || e.origin !== location.origin || this.state !== 'working') return;
    const { count, total, failed } = e.data;
    if (failed) {
      this.problem =
        failed === 'storage'
          ? 'There isn’t enough browser storage. Free some space and try again.'
          : failedCheck;
      return;
    }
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
          // Chromium may dispatch statechange ahead of the final error
          // message. Always report failed installation, even in that order.
          this.problem ||= failedCheck;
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
    this.problem = '';
    this.message = previous === 'saved' ? 'Removing offline files…' : 'Saving game files…';
    this.onUpdate();
    navigator.serviceWorker.addEventListener('message', this.report);
    try {
      if (previous === 'saved') await this.remove();
      else await this.install();
    } catch {
      this.state = previous;
      this.message =
        this.problem || 'Offline storage is unavailable. Check your connection and browser storage space.';
    } finally {
      navigator.serviceWorker.removeEventListener('message', this.report);
      this.onUpdate();
    }
  }
}
