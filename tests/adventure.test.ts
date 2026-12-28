import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { pilot } from '../editor/pilot.ts';
import { Simulation } from '../engine/runtime.ts';
import { Run } from '../game/session.ts';
import { blank } from '../game/progression/profile.ts';
import { defaults } from '../game/modes/catalog.ts';
import { yardLine } from '../game/movement/yard-line.ts';
import { HEIGHT, regions } from '../worlds/atlas.ts';
import { Trace } from '../engine/replay/trace.ts';

const m = await WebAssembly.compile(readFileSync('public/uprift.wasm'));

test('a single Adventure session streams the entire world and records a complete finish', async t => {
  const sim = await Simulation.create(m),
    p = blank();
  let finished = 0;
  const run = new Run(sim, p, defaults, {
    saved() {},
    notify() {},
    finish() {
      finished++;
    },
  });
  const r = sim.runner;
  const drive = yardLine(sim);
  for (let i = 0; i < 3000 && r.ground !== 19; i++) run.step(drive()!);
  assert.equal(r.ground, 19);
  assert.equal(run.done, false);
  assert.equal(p.resume?.point.y, 14);
  for (let j = 0; j < 120; j++) {
    for (let i = 0; i < 32; i++) run.step({});
    assert.equal(run.sector, j + 1);
    let wait = 0;
    for (let next = 1; next <= 20; next++) {
      const id = 100 * (j + 1) + next;
      for (let age = 0; age < 470 && r.ground !== id; age++) {
        const target = sim.byId.get(id);
        assert.ok(target, 'Missing the landing on ' + j + ' / ' + next);
        run.step(pilot(sim, target, wait--));
      }
      assert.equal(r.ground, id, 'Failed to land on ' + j + ' / ' + next + ' at ' + r.y + ' m');
      wait = 2;
    }
    assert.equal(run.done, j === 119);
    assert.equal(run.resets, 1);
  }
  assert.equal(run.zone, regions.length - 1);
  assert.equal(finished, 1);
  assert.deepEqual(
    p.story,
    Array.from({ length: 10 }, (_, k) => k),
  );
  assert.equal(p.metrics.finishes, 1);
  assert.equal(p.resume, null);
  assert.ok(run.clean);
  assert.ok(run.best);
  assert.equal(p.records.length, 1);
  const ghost = Trace.parse(run.trace.binary());
  assert.equal(ghost.sample(0)?.y, 0);
  assert.equal(ghost.sample(run.elapsed + 0.1)?.y, HEIGHT);
  t.diagnostic(
    'Finished in ' +
      run.elapsed.toFixed(2) +
      ' s without resets, ' +
      p.trials.length +
      ' trials and ' +
      p.moves.length +
      ' unique actions',
  );
});

test('each counter is a persistent one-off discovery and routes back to the climb', async () => {
  const { decodeProfile } = await import('../game/progression/profile.ts');
  const { postmark } = await import('../worlds/shops.ts');
  const { KIND } = await import('../engine/abi.ts');
  const sim = await Simulation.create(m),
    p = blank();
  const notices: string[] = [];
  let saved = '';
  const run = new Run(sim, p, defaults, {
    saved(profile) {
      saved = JSON.stringify(profile);
    },
    notify(n) {
      notices.push(n.message);
    },
    finish() {},
  });
  for (let zone = 2; zone <= 120; zone += 2) {
    run.stream.load(14 + (zone - 1) * 26 + 10, true);
    const counter = sim.bodies.find(b => b.kind === KIND.COUNTER && b.zone === zone)!;
    assert.ok(counter);
    let last = counter;
    for (let tag = 6; tag <= 8; tag++) {
      last = run.stream.next(last)!;
      assert.equal(last.tag, tag);
      assert.equal(last.route, 5);
    }
    assert.equal(run.stream.next(last)?.id, zone * 100 + 10);
    for (let i = 0; i < 2; i++) {
      sim.spawn({ x: counter.x, y: counter.y + 0.09, z: counter.z });
      for (let j = 0; j < 48; j++) run.step({ grip: 1 });
      assert.equal(sim.runner.ground, counter.id);
    }
    assert.equal(notices.filter(text => text === postmark(zone).note).length, 1);
  }
  run.save();
  const profile = decodeProfile(saved);
  assert.deepEqual(
    profile.stamps,
    Array.from({ length: 60 }, (_, i) => i * 2 + 2),
  );
  assert.equal(new Set(profile.stamps.map(n => postmark(n).note)).size, 60);
  for (const name of ['First class', 'Post round', 'Philatelist'])
    assert.ok(profile.achievements.includes(name));
});
