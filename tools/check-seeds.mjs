// Replay an entire year's UTC dailies and a long ascent with extra seeds.
// Each attempt starts at its preceding relay and uses ordinary inputs.
// Failing one particular takeoff timing does not prove a route is impossible.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Simulation } from '../engine/runtime.ts';
import { pilot } from '../editor/pilot.ts';
import { Stream } from '../worlds/stream.ts';
import { anchor, jetstream, layer } from '../worlds/atlas.ts';
import { layout, rules } from '../game/modes/catalog.ts';

const wasm = await WebAssembly.compile(readFileSync('public/uprift.wasm'));
const sim = await Simulation.create(wasm);
const year = Number(process.env.YEAR ?? 2027),
  depth = Number(process.env.DEPTH ?? 360);
const seeds = (process.env.SEEDS ?? '0,404,26527,4294967295').split(',').filter(Boolean).map(Number);
assert.ok(seeds.every(seed => Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff));
assert.ok(year >= 2020 && year < 9999 && Number.isInteger(year));
assert.ok(depth >= 0 && depth < 1000000 && Number.isInteger(depth));
const failed = [];
let peakBodies = 0,
  phases = 0,
  total = 0,
  days = 0;

function attempt(stream, j, delay, margin) {
  const p = anchor(j),
    r = sim.runner;
  const seed = stream.spec.seed;
  stream.load(p.y, true);
  peakBodies = Math.max(peakBodies, sim.bodies.length);
  sim.spawn(p, { time: delay });
  sim.tick({});
  let wait = 0;
  for (let k = 1; k <= 20; k++) {
    const id = (j + 1) * 100 + k;
    for (let age = 0; age < 470 && r.ground !== id; age++) {
      const target = sim.byId.get(id);
      if (!target || r.y < p.y - 3) return k;
      const controls = pilot(sim, target, wait--, margin);
      sim.tick({ ...controls, assist: 0, ...jetstream(stream.zone(layer(r.y)), r.time) });
      if (stream.load(r.y)) peakBodies = Math.max(peakBodies, sim.bodies.length);
      if (!Number.isFinite(r.x + r.y + r.z))
        throw Error('Non-finite movement in sector ' + j + ' for ' + seed);
    }
    if (r.ground !== id) return k;
    wait = 2;
  }
  const end = anchor(j + 1);
  assert.ok(Math.abs(r.y - end.y) < 0.01);
  return 0;
}
function check(stream, j) {
  total++;
  let miss = attempt(stream, j, 0, 0.73);
  if (!miss) return;
  phases++;
  const misses = [miss];
  for (const [time, margin] of [
    [2.21, 0.56],
    [4.27, 0.4],
    [7.53, 0.81],
    [8.89, 0.29],
    [13.18, 0.19],
  ]) {
    miss = attempt(stream, j, time, margin);
    if (!miss) return;
    misses.push(miss);
  }
  failed.push({ seed: stream.spec.seed, mode: stream.spec.daily ? 'daily' : 'endless', j, misses });
}
for (
  let date = new Date(Date.UTC(year, 0, 1));
  date.getUTCFullYear() === year;
  date.setUTCDate(date.getUTCDate() + 1)
) {
  const spec = layout(rules({ mode: 'daily' }, date));
  assert.equal(spec.seed, Number(date.toISOString().slice(0, 10).replaceAll('-', '')));
  assert.equal(spec.count, 3);
  const stream = new Stream(sim, spec);
  for (let j = 0; j < spec.count; j++) check(stream, j);
  days++;
}
console.log(
  days +
    ' UTC daily courses, ' +
    total +
    ' sectors, ' +
    phases +
    ' needed alternate timing and ' +
    failed.length +
    ' unresolved',
);
for (const seed of seeds) {
  const spec = layout(rules({ mode: 'endless', seed }));
  const stream = new Stream(sim, spec);
  for (let j = 0; j < depth; j++) check(stream, j);
  console.log(seed + ' to ' + anchor(depth).y + ' m, ' + failed.length + ' unresolved so far');
}
console.log(
  total +
    ' sectors, ' +
    (total - failed.length) * 20 +
    ' main-route landings, ' +
    peakBodies +
    ' peak resident objects, ' +
    phases +
    ' needed alternate timing',
);
if (failed.length) {
  console.error(JSON.stringify(failed));
  process.exitCode = 1;
}
