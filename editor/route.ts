import { Body, KIND, MOTION } from '../engine/abi.ts';
import { Simulation, body, type Obstacle } from '../engine/runtime.ts';
import type { Place } from '../game/progression/profile.ts';
import { anchor } from '../worlds/atlas.ts';
import { pilot } from './pilot.ts';

export type Route = { title: string; items: Obstacle[]; start: Place };
const keys = [
  'x',
  'y',
  'z',
  'w',
  'h',
  'd',
  'kind',
  'material',
  'yaw',
  'motion',
  'amp',
  'period',
  'tag',
  'route',
  'slope_x',
  'slope_z',
  'phase',
] as const;
export function encode(route: Route) {
  const fields = [...keys];
  return JSON.stringify({
    v: 1,
    name: route.title.slice(0, 44),
    start: [route.start.x, route.start.y, route.start.z, route.start.yaw],
    boxes: route.items.map(b => fields.map(key => b[key] ?? Body[key])),
  });
}
function validate(n: unknown, min: number, max: number) {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max)
    throw Error('Some obstacle values fall outside the editable area.');
  return n;
}
export function decode(source: string): Route {
  if (source.length > 200000) throw Error('Challenge is too large.');
  const a = JSON.parse(source);
  if (
    a?.v !== 1 ||
    !Array.isArray(a.boxes) ||
    a.boxes.length < 1 ||
    a.boxes.length > 180 ||
    !Array.isArray(a.start) ||
    a.start.length !== 4 ||
    typeof a.name !== 'string'
  )
    throw Error('Invalid route. Choose a UPRIFT route file.');
  const [x, y, z, yaw] = a.start.map((n: number) => validate(n, -300, 300));
  const items: Obstacle[] = a.boxes.map((row: number[], j: number) => {
    if (!Array.isArray(row) || row.length !== keys.length) throw Error('Invalid obstacle layout.');
    const item = { id: j + 1 } as Body;
    keys.forEach((k, i) => {
      const bounds: Record<string, [number, number]> = {
        w: [0.05, 72],
        h: [0.05, 72],
        d: [0.05, 72],
        kind: [0, KIND.TOWER],
        motion: [0, MOTION.GATE],
        period: [0.18, 129],
        amp: [-35, 35],
        material: [0, 9],
        slope_x: [-0.6, 0.6],
        slope_z: [-0.6, 0.6],
      };
      const [min, max] = bounds[k] ?? [-300, 300];
      item[k] = validate(row[i], min, max);
      if (['kind', 'motion', 'material'].includes(k) && !Number.isInteger(item[k]))
        throw Error('Invalid obstacle type.');
    });
    return item;
  });
  return { title: a.name.slice(0, 44), items, start: { x, y, z, yaw } };
}
export async function compact(route: Route) {
  const pipe = new Blob([encode(route)]).stream().pipeThrough(new CompressionStream('gzip'));
  const data = await new Response(pipe).arrayBuffer();
  return btoa(Array.from(new Uint8Array(data), v => String.fromCharCode(v)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}
export async function unpack(value: string) {
  if (!value || value.length > 35000) throw Error('Challenge link is too long.');
  const zipped = Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), s => s.charCodeAt(0));
  const reader = new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let n = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    if ((n += part.value.length) > 200000) {
      await reader.cancel();
      throw Error('Challenge is too large.');
    }
    parts.push(new Uint8Array(part.value));
  }
  return decode(await new Blob(parts).text());
}
export function example(sim: Simulation, type = 'yard', seed = 404): Route {
  if (type === 'yard')
    return decode(
      encode({ title: 'Signal Yard remix', start: { x: 0, y: 0, z: 0, yaw: 0 }, items: sim.courtyard() }),
    );
  if (type === 'blank')
    return {
      title: 'New route',
      start: { x: 0, y: 0, z: 0, yaw: 0 },
      items: [
        { kind: KIND.SAVE, x: 0, y: 0, z: 0, w: 6, d: 6, h: 2, tag: 1 },
        { kind: KIND.DECK, x: 0, y: 1.33, z: -6.8, w: 4, d: 4, h: 2, tag: 2 },
        { kind: KIND.GOAL, x: 0, y: 2.64, z: -13.3, w: 5, d: 5, h: 2, tag: 3 },
      ],
    };
  const tiles = sim.chart(seed % 108, seed % 10, seed);
  const p = anchor(seed % 108),
    items: Obstacle[] = [{ kind: KIND.SAVE, x: 0, y: 0, z: 0, w: 6.5, d: 6.5, h: 1, tag: 1 }];
  for (const b of tiles)
    items.push({
      ...b,
      x: b.x - p.x,
      y: b.y - p.y,
      z: b.z - p.z,
      kind: b.kind === KIND.SAVE ? KIND.GOAL : b.kind,
      tag: b.route === 0 && b.tag > 0 ? b.tag + 1 : b.tag,
    });
  return decode(
    encode({
      title: 'Crosswind ' + seed,
      items,
      start: { x: 0, y: 0, z: 0, yaw: Math.atan2(items[1].x, -items[1].z) },
    }),
  );
}
export type Edge = { from: number; to: number; span: number; rise: number; difficulty: string };
export function survey(route: Route) {
  const src = route.items.map(body);
  const nodes = src.filter(b => b.kind !== KIND.FAN);
  const near = (b: Body) => Math.hypot(b.x - route.start.x, b.z - route.start.z, 2 * (b.y - route.start.y));
  const dist = (b: Body, x: number, z: number) => {
    const a = (x - b.x) * b.cos_y - (z - b.z) * b.sin_y,
      c = (x - b.x) * b.sin_y + (z - b.z) * b.cos_y;
    return Math.hypot(Math.max(0, Math.abs(a) - b.w / 2), Math.max(0, Math.abs(c) - b.d / 2));
  };
  const start = nodes
    .filter(b => dist(b, route.start.x, route.start.z) < 0.2 && Math.abs(route.start.y - b.y) < 0.42)
    .sort((a, b) => near(a) - near(b))[0];
  const edge = (a: Body, b: Body) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z),
      rise = b.y - a.y;
    const span = Math.max(0, dist(b, a.x, a.z) + dist(a, b.x, b.z) - d);
    const cable = b.kind >= KIND.BAR && b.kind <= KIND.PIPE;
    const lift = a.motion === MOTION.LIFT || a.motion === MOTION.PISTON ? a.amp : 0;
    const vert = rise - (cable ? b.h : 0) - lift;
    const reach = 3.1 + 0.24 * Math.max(0, 5 - span);
    const arc = Math.sqrt(Math.max(0, 8.9 * 8.9 - 44 * (vert - 1.9)));
    const limit = ((8.9 + arc) * 9.6) / 22 + 0.52;
    if (vert > reach || span > limit) return;
    const difficulty =
      rise > 2.5 || span > 5.5 || Math.min(b.w, b.d) < 1.3
        ? 'Expert'
        : span > 3.2 || rise > 1.6 || b.motion
          ? 'Technical'
          : 'Open';
    return { from: a.id, to: b.id, span, rise, difficulty };
  };
  const edges: Edge[] = [];
  for (const a of nodes)
    for (const b of nodes) {
      if (a === b) continue;
      const path = edge(a, b);
      if (path) edges.push(path);
    }
  const reached = new Set(start ? [start.id] : []);
  const end = new Set(nodes.filter(b => b.kind === KIND.GOAL).map(b => b.id));
  const safe = new Set(end);
  for (let j = 0; j < nodes.length; j++) {
    let changed = false;
    for (const { from, to } of edges) {
      if (reached.has(from) && !reached.has(to)) {
        changed = true;
        reached.add(to);
      }
      if (safe.has(to) && !safe.has(from)) {
        changed = true;
        safe.add(from);
      }
    }
    if (!changed) break;
  }
  const traps = nodes.filter(b => reached.has(b.id) && !safe.has(b.id));
  const clear = start && safe.has(start.id);
  const info = !start
    ? 'Spawn needs a platform.'
    : !end.size
      ? 'Place a summit pad.'
      : !clear
        ? 'No route found. Check large gaps.'
        : traps.length
          ? traps.length + ' possible dead ends.'
          : 'A candidate route reaches the goal.';
  return { nodes, edges, reached, traps, clear: !!clear, info, start };
}
export function tryJump(sim: Simulation, route: Route, a: number, b: number) {
  const bodies = route.items.map(body);
  sim.replace(bodies);
  const start = sim.byId.get(a),
    dest = sim.byId.get(b);
  if (!start || !dest) throw Error('Select a landing and a destination.');
  const line: number[][] = [];
  for (const margin of [0.73, 0.25, 1.27]) {
    sim.replace(bodies);
    sim.spawn(start);
    sim.tick({});
    line.length = 0;
    for (let tick = 0; tick < 350; tick++) {
      const r = sim.tick(pilot(sim, dest, 0, margin));
      if (tick % 3 === 0) line.push([r.x, r.y + 0.09, r.z]);
      if (r.ground === b) return { ok: true, line, seconds: tick / 120 };
      if (r.y < start.y - 5) break;
    }
  }
  return { ok: false, line, seconds: 0 };
}
