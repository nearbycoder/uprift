import { KIND, MOTION, type Body } from '../engine/abi.ts';
import type { Simulation } from '../engine/runtime.ts';
import { nextInLandmark } from './landmarks.ts';
import { nextInStreet } from './shops.ts';
import { layer, PER_REGION, CAMPAIGN_SEED, ROOT, RISE } from './atlas.ts';

export type ChartSpec = { seed: number; count: number; daily?: boolean; endless?: boolean };
export const ascent: ChartSpec = { seed: CAMPAIGN_SEED, count: PER_REGION * 10 };
export const yard: ChartSpec = { seed: 0, count: 0 };

export class Stream {
  private cache = new Map<number, Body[]>();
  private center = -999;
  revision = 0;
  readonly sim: Simulation;
  readonly spec: ChartSpec;
  constructor(sim: Simulation, spec: ChartSpec = ascent) {
    this.sim = sim;
    this.spec = spec;
  }
  zone(index: number) {
    index = Math.min(index, this.spec.count - 1);
    if (this.spec.daily) return (this.spec.seed * 17 + Math.max(0, index) * 3) % 10;
    return Math.floor(Math.max(0, index) / PER_REGION) % 10;
  }
  // Rendering can look ahead without extending the collision window or
  // influencing the replay state. Distant charts live in a separate cache.
  sample(j: number) {
    const { count, seed } = this.spec;
    const items = j < 0 ? this.sim.courtyard() : this.sim.chart(j, this.zone(j), seed);
    if (j < 0 && count > 0) items.find(b => b.kind === KIND.GOAL)!.kind = KIND.SAVE;
    if (j >= 0 && j + 1 === count) items[19].kind = KIND.GOAL;
    return items;
  }
  generate(j: number) {
    let items = this.cache.get(j);
    if (!items) {
      items = this.sample(j);
      this.cache.set(j, items);
    }
    return items;
  }
  private windowAt(altitude: number) {
    // The yard and opening sector share a window. Build the first shop,
    // its signage and render pipelines on entry, before the player reaches
    // the exposed moving platform. A standalone yard still loads only -1.
    return Math.min(this.spec.count - 1, Math.max(0, layer(altitude + 4)));
  }
  sync() {
    this.center = this.windowAt(this.sim.runner.y);
  }
  load(altitude: number, force = false) {
    const j = this.windowAt(altitude);
    if (!force && (this.center === j || (j === this.center - 1 && altitude > this.center * RISE + ROOT - 8)))
      return false;
    this.center = j;
    const lo = Math.max(-1, j - 2),
      hi = Math.min(j + 1, this.spec.count - 1);
    const items: Body[] = [];
    for (let i = lo; i <= hi; i++) {
      for (const b of this.generate(i)) {
        const old = this.sim.byId.get(b.id);
        items.push(!force && old && b.motion !== MOTION.FIXED ? old : b);
      }
    }
    for (const i of this.cache.keys()) if (i < lo - 1 || i > hi + 1) this.cache.delete(i);
    this.sim.replace(items);
    this.revision++;
    return true;
  }
  next(b: Body) {
    if (b.kind === KIND.GOAL) return undefined;
    if (b.route === 6) return nextInLandmark(this.sim.bodies, b);
    if (b.route === 5) return nextInStreet(this.sim.bodies, b);
    if (b.tag === (b.zone > 0 ? 20 : 14)) return this.sim.byId.get((b.zone + 1) * 100 + 1);
    if (b.zone > 0) return this.sim.byId.get(b.zone * 100 + b.tag + 1);
    return this.sim.bodies.find(o => o.zone === 0 && o.route === 0 && o.tag === b.tag + 1);
  }
}
