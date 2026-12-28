import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation } from '../engine/runtime.ts';
import { KIND } from '../engine/abi.ts';
import { Stream } from '../worlds/stream.ts';
import { anchor, HEIGHT, PER_REGION, regions, jetstream, band } from '../worlds/atlas.ts';
import { pilot } from '../editor/pilot.ts';
import { yardLine } from '../game/movement/yard-line.ts';
const m = await WebAssembly.compile(readFileSync('public/uprift.wasm'));

test('the active window survives long falls and cache eviction', async () => {
  const sim = await Simulation.create(m),
    stream = new Stream(sim);
  for (let y = HEIGHT; y >= -10; y -= 1) {
    stream.load(y);
    assert.ok(sim.bodies.length < 200);
    const active = Math.min(119, Math.max(0, Math.floor((y - 14) / 26)));
    assert.ok(sim.byId.has((active + 1) * 100 + 20));
  }
  const fresh = new Stream(sim);
  assert.deepEqual(stream.generate(77), fresh.generate(77));
  assert.equal(stream.zone(77), 6);
  assert.ok(sim.byId.has(1));
});

test('each campaign sector is climbable using the same controls as the player', async t => {
  const sim = await Simulation.create(m),
    stream = new Stream(sim);
  let steps = 0;
  for (let j = 0; j < PER_REGION * regions.length; j++) {
    const from = anchor(j);
    stream.load(from.y, true);
    sim.spawn(from);
    sim.tick({});
    const r = sim.runner;
    let wait = 0;
    for (let next = 1; next <= 20; next++) {
      const target = sim.byId.get((j + 1) * 100 + next)!;
      for (let age = 0; age <= 420 && r.ground !== target.id; age++) sim.tick(pilot(sim, target, wait--));
      assert.equal(r.ground, target.id, 'Check landing on sector ' + j + ' pad ' + next);
      wait = 2;
      steps++;
    }
  }
  t.diagnostic(steps + ' landings across ' + regions.length + ' distinct biomes');
  assert.equal(sim.runner.y, HEIGHT);
  assert.equal(sim.byId.get(sim.runner.ground)?.kind, KIND.GOAL);
});

test('one continuous climb from spawn to summit, with wind and streaming', async t => {
  const sim = await Simulation.create(m);
  const stream = new Stream(sim);
  const r = sim.runner;
  stream.load(0);
  sim.spawn({ x: 0, y: 0, z: 0 });
  sim.tick({});
  const go = yardLine(sim);
  for (let k = 0; k < 3000 && r.ground !== 19; k++) {
    sim.tick(go());
    stream.load(r.y);
  }
  assert.equal(r.ground, 19);
  for (let j = 0; j < 120; j++) {
    for (let i = 0; i < 32; i++) {
      sim.tick({});
      stream.load(r.y);
    }
    let wait = 0;
    for (let next = 1; next <= 20; next++) {
      const id = (j + 1) * 100 + next;
      for (let age = 0; age < 470 && r.ground !== id; age++) {
        // Body views can be recycled by a stream operation, always use the id.
        const target = sim.byId.get(id)!;
        sim.tick({ ...pilot(sim, target, wait--), ...jetstream(band(r.y), r.time) });
        stream.load(r.y);
      }
      assert.equal(r.ground, id, 'Missed the landing on ' + j + ' / ' + next);
      wait = 2;
    }
  }
  assert.equal(r.y, HEIGHT);
  assert.equal(r.falls, 0);
  t.diagnostic(Math.round(r.path) + ' m travelled in ' + Math.round(r.time) + ' s of simulation');
});

test('a full-height fall streams every district and lands in the original yard without respawning', async () => {
  const sim = await Simulation.create(m),
    stream = new Stream(sim);
  stream.load(HEIGHT);
  sim.spawn({ x: 23.5, y: HEIGHT, z: -8 });
  const visited = new Set<number>();
  for (let i = 0; i < 8100 && !sim.runner.ground; i++) {
    sim.tick({});
    stream.load(sim.runner.y);
    visited.add(stream.zone(Math.floor((sim.runner.y - 14) / 26)));
  }
  const floor = sim.byId.get(sim.runner.ground)!;
  assert.equal(visited.size, 10);
  assert.equal(floor.route, 4);
  assert.equal(sim.runner.y, -7.8);
  assert.ok(sim.runner.lost > HEIGHT);
  assert.equal(sim.runner.falls, 1);
  assert.ok(sim.runner.time > 60);
});

test('a falling runner can now hit a new side street before reaching the courtyard', async () => {
  const sim = await Simulation.create(m),
    stream = new Stream(sim);
  stream.load(HEIGHT);
  sim.spawn({ x: -14, y: HEIGHT, z: -36 });
  for (let i = 0; i < 8100 && !sim.runner.ground; i++) {
    sim.tick({});
    stream.load(sim.runner.y);
  }
  assert.equal(sim.byId.get(sim.runner.ground)?.route, 5);
  assert.ok(sim.runner.y > 2400);
  assert.equal(sim.runner.falls, 1);
});

test('all 60 neighbourhoods have a connected return to the main climb', async t => {
  const sim = await Simulation.create(m),
    stream = new Stream(sim);
  let stops = 0,
    contacts = 0;
  for (let j = 1; j < 120; j += 2) {
    const zone = j + 1;
    stream.load(anchor(j).y + 6.5, true);
    const start = sim.byId.get(zone * 100 + 5)!;
    sim.spawn({ x: start.x, y: start.y, z: start.z });
    sim.tick({});
    let wait = 0;
    const sites = sim.bodies.filter(b => b.zone === zone && b.route === 5 && b.tag > 0);
    assert.equal(sites.length, 8);
    for (const target of [...sites, sim.byId.get(zone * 100 + 10)!]) {
      for (let i = 0; i < 405 && sim.runner.ground !== target.id; i++) {
        sim.tick({ ...pilot(sim, target, wait--), ...jetstream(stream.zone(j), sim.runner.time) });
      }
      assert.equal(sim.runner.ground, target.id, 'detour ' + zone + ' / ' + target.tag);
      if (target.kind === KIND.COUNTER) stops++;
      wait = 2;
      contacts++;
    }
  }
  assert.equal(stops, 60);
  t.diagnostic(contacts + ' extra landings on ' + stops + ' side streets');
});
