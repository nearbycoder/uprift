import { Group } from 'three/webgpu';
import { KIND, type Runner, type Body } from '../engine/abi.ts';
import type { Simulation } from '../engine/runtime.ts';
import { Batch, type Surfaces } from '../engine/rendering/batch.ts';
import { course, type Finish } from './architecture.ts';
import { distantHouse } from './signals.ts';
import { climates } from './climate.ts';
import { Vista } from './scenery.ts';
import { layer, PER_REGION, ROOT, RISE } from './atlas.ts';
import type { Stream } from './stream.ts';

// Proxy decks preserve the far silhouette for a look up, a long fall or
// photo mode. A proxy has no collider. It is replaced by the complete
// authored kit well before it comes within reach.
function silhouettes(surface: Surfaces, items: Body[], kit: Finish, theme: number) {
  const b = new Batch(surface, false);
  for (const part of items) {
    if (part.kind === KIND.FAN || part.kind === KIND.BAR || part.off) continue;
    const { w, d, h, kind: k } = part;
    if (Math.max(w, d) < 0.4) continue;
    b.current = part;
    if (k === KIND.TOWER) {
      distantHouse(b, part, theme);
      continue;
    }
    const hue =
      k === KIND.BEAM || k === KIND.CRANE
        ? kit.rail
        : k === KIND.WALL
          ? kit.wall
          : k === KIND.BOULDER
            ? kit.fascia
            : k === KIND.TRAM
              ? kit.primary
              : kit.shade;
    b.box(hue, 0, -h * 0.5, 0, w, h, d);
    if (w > 1.75 && d > 1.75) {
      b.box(k === KIND.BOULDER ? kit.wall : kit.concrete, 0, -0.06, 0, w + 0.027, 0.18, d + 0.027);
      if (h > 2.5) b.box(kit.primary, 0, -h * 0.86, 0, w + 0.047, 0.227, d + 0.047);
    }
  }
  b.current = undefined;
  return b;
}

type Tile = { items: Body[]; full?: Batch; proxy?: Batch };
const span = PER_REGION * RISE;
export class Landscape {
  readonly root = new Group();
  private surface: Surfaces;
  private near: Batch;
  private distant: Batch;
  private viewports = new Map<number, Vista>();
  private sectors = new Map<number, Tile>();
  private quality: number;
  private stream?: Stream;
  private cacheKey = '';
  constructor(surface: Surfaces, quality: number) {
    this.surface = surface;
    this.quality = quality;
    this.near = new Batch(surface);
    this.distant = new Batch(surface, false);
    this.root.add(this.near.root, this.distant.root);
  }
  load(sim: Simulation, region: number, stream?: Stream) {
    const s = stream?.spec;
    const key = s ? [s.seed, s.count, s.endless, s.daily].join('/') : '';
    if (!stream || key !== this.cacheKey) {
      this.cacheKey = key;
      this.sectors.clear();
    }
    this.stream = stream;
    if (!stream) {
      this.near.receive(course(this.surface, sim.bodies, climates[region].kit, undefined, region));
    } else {
      // Never retain references to compacted wasm slots in a template.
      const live = new Set(sim.bodies.map(b => b.zone - 1));
      const lo = Math.max(-1, Math.min(...live) - (this.quality ? 5 : 2));
      const hi = Math.min(stream.spec.count - 1, Math.max(...live) + (this.quality ? 6 : 3));
      for (const j of this.sectors.keys()) if (j < lo || j > hi) this.sectors.delete(j);
      for (let j = lo; j <= hi; j++) {
        if (!this.sectors.has(j))
          this.sectors.set(j, { items: live.has(j) ? stream.generate(j) : stream.sample(j) });
      }
      for (let j = lo; j <= hi; j++) {
        const tile = this.sectors.get(j)!;
        const kit = climates[j < 0 ? 0 : stream.zone(j)].kit;
        if (live.has(j)) {
          tile.full ??= course(
            this.surface,
            tile.items,
            kit,
            this.sectors.get(j + 1)?.items[0],
            j < 0 ? 0 : stream.zone(j),
          );
          this.near.receive(tile.full);
        } else {
          tile.proxy ??= silhouettes(this.surface, tile.items, kit, stream.zone(j));
          this.distant.receive(tile.proxy);
        }
      }
    }
    this.near.seal(sim.byId);
    this.distant.seal(sim.byId);
    this.skylines(sim.runner.y, region);
  }
  private skylines(y: number, region: number) {
    const count = this.stream?.spec.count ?? 0;
    const single = count <= PER_REGION;
    const current = single
      ? 0
      : Math.max(0, Math.min(Math.ceil(count / PER_REGION) - 1, Math.floor(layer(y) / PER_REGION)));
    const seen = new Set<number>();
    for (let j = single ? 0 : Math.max(0, current - 1); j <= (single ? 0 : current + 1); j++) {
      if (!single && j * PER_REGION >= count) break;
      const start = ROOT + j * span;
      if (j !== current && (y < start - 157 || y > start + span + 157)) continue;
      const theme = single ? region : this.stream!.zone(j * PER_REGION);
      const id = j * 10 + theme;
      seen.add(id);
      if (this.viewports.has(id)) continue;
      const skyline = new Vista(this.surface, theme, single ? 0 : start, this.quality);
      this.viewports.set(id, skyline);
      this.root.add(skyline.root);
    }
    for (const [key, old] of this.viewports)
      if (!seen.has(key)) {
        old.dispose();
        this.viewports.delete(key);
      }
  }
  update(r: Runner, alpha: number) {
    this.near.update(r, alpha);
    // The proxy groups only establish silhouettes. Distant moving parts
    // are drawn at rest, and carry no role in the simulation.
    for (const city of this.viewports.values()) city.update(r.time, r.y);
  }
  dispose() {
    this.near.dispose();
    this.distant.dispose();
    for (const city of this.viewports.values()) city.dispose();
    this.sectors.clear();
    this.viewports.clear();
    this.root.removeFromParent();
  }
}
