import { decode, encode, type Route } from './route.ts';

const legacy = 'uprift.studio.1';
const prefix = 'uprift.studio.2.';
const recentKey = 'uprift.studio.current';
const valid = (id: string) => /^[a-z0-9-]{1,56}$/.test(id);
const name = (id: string) => (id === 'original' ? legacy : prefix + id);

export type Project = {
  id: string;
  updated: number;
  source: string;
  title: string;
  count: number;
  temporary: boolean;
};
export type StorageArea = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'length' | 'key'>;

function project(id: string, source: string, updated: number, temporary = false): Project {
  const route = decode(source);
  return { id, source: encode(route), updated, title: route.title, count: route.items.length, temporary };
}

function local(): StorageArea | undefined {
  try {
    return window.localStorage;
  } catch {
    return;
  }
}

// Keep an independent record per route. Loading a link is a preview.
// Changes after another tab has saved the same route go to a new copy.
// An unavailable or full store keeps the unsaved copy for this session.
export class Drafts {
  private storage?: StorageArea;
  private ephemeral = new Map<string, Project>();
  private baseline = '';
  private loaded?: Project;
  constructor(storage?: StorageArea) {
    this.storage = storage ?? local();
  }
  get active() {
    return this.loaded?.id;
  }
  get status() {
    return !this.loaded ? 'preview' : this.loaded.temporary ? 'temporary' : 'saved';
  }
  private read(id: string) {
    if (!valid(id)) return;
    const temporary = this.ephemeral.get(id);
    if (temporary) return temporary;
    try {
      const raw = this.storage?.getItem(name(id));
      if (!raw) return;
      if (id === 'original') return project(id, raw, 0);
      const obj = JSON.parse(raw);
      if (typeof obj.source === 'string' && Number.isFinite(obj.updated))
        return project(id, obj.source, obj.updated);
    } catch {
      /* One damaged entry must not hide the others. */
    }
  }
  list() {
    const all = new Map(this.ephemeral);
    const s = this.storage;
    if (s)
      try {
        for (let i = 0; i < s.length; i++) {
          const k = s.key(i);
          const id = k === legacy ? 'original' : k?.startsWith(prefix) ? k.slice(prefix.length) : '';
          if (!id || all.has(id)) continue;
          const d = this.read(id);
          if (d) all.set(id, d);
        }
      } catch {}
    return Array.from(all.values()).sort((a, b) => b.updated - a.updated || a.id.localeCompare(b.id));
  }
  resume() {
    let current: string | undefined;
    try {
      current = this.storage?.getItem(recentKey) ?? undefined;
    } catch {}
    const d = (current && this.read(current)) || this.list()[0];
    if (d) return this.use(d);
  }
  preview(route: Route) {
    this.loaded = undefined;
    this.baseline = encode(route);
  }
  open(id: string) {
    const entry = this.read(id);
    if (!entry) throw Error('This route is no longer available. Open the draft list again.');
    return this.use(entry);
  }
  private use(d: Project) {
    this.loaded = d;
    this.baseline = d.source;
    if (!d.temporary)
      try {
        this.storage?.setItem(recentKey, d.id);
      } catch {}
    return decode(d.source);
  }
  private fresh() {
    let id: string;
    do {
      id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 11);
    } while (this.read(id));
    return id;
  }
  save(route: Route, copy = false) {
    const source = encode(route);
    if (!copy && this.baseline === source) return;
    const conflict = !copy && this.loaded && this.read(this.loaded.id)?.source !== this.baseline;
    let id = copy || conflict || !this.loaded ? this.fresh() : this.loaded.id;
    let entry = project(id, source, Date.now());
    try {
      if (!this.storage) throw Error();
      this.storage.setItem(
        name(id),
        id === 'original' ? entry.source : JSON.stringify({ source: entry.source, updated: entry.updated }),
      );
      this.ephemeral.delete(id);
    } catch {
      if (!this.loaded?.temporary && id === this.loaded?.id) id = this.fresh();
      entry = { ...entry, id, temporary: true };
      this.ephemeral.set(id, entry);
    }
    this.use(entry);
    return entry.temporary ? 'temporary' : conflict ? 'conflict' : 'saved';
  }
  remove(d: Project) {
    const now = this.read(d.id);
    if (!now || d.source !== now.source || now.updated !== d.updated)
      throw Error('This route changed in another tab. Refresh your drafts first.');
    if (d.temporary) this.ephemeral.delete(d.id);
    else {
      try {
        if (!this.storage) throw Error();
        this.storage.removeItem(name(d.id));
      } catch {
        throw Error('The browser could not delete this draft.');
      }
    }
    if (d.id === this.active) this.loaded = undefined;
  }
}
