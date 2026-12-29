import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation } from '../engine/runtime.ts';
import { KIND, STATE, type Controls } from '../engine/abi.ts';
import { Stream, ascent } from '../worlds/stream.ts';
import { anchor, jetstream, layer } from '../worlds/atlas.ts';
import { shaft, shaftTarget } from '../worlds/shaft.ts';
import { pilot } from '../editor/pilot.ts';
import { insideLine } from '../game/movement/inside-line.ts';

const wasm = await WebAssembly.compile(readFileSync('public/uprift.wasm'));

// Every attempt starts at the preceding relay. All contact, switch and
// wind state from then on comes from normal fixed-tick movement.
function depart(stream: Stream, zone: number, assist = true) {
  const { sim } = stream;
  const start = anchor(zone - 1);
  stream.load(start.y, true);
  sim.spawn(start);
  sim.tick({});
  sim.contract(zone, stream.spec.seed);
  let unlocked = 0;
  return (m: Partial<Controls>) => {
    const r = sim.runner;
    sim.tick({ ...m, ...jetstream(stream.zone(layer(r.y)), r.time), unlocked, assist: +assist });
    stream.load(r.y);
    sim.measure();
    const support = sim.byId.get(r.ground);
    if (support?.kind === KIND.KEY) unlocked = support.tag;
    assert.ok(r.y >= start.y - 5, 'Fell below relay ' + (zone - 1));
  };
}

for (const branch of ['archive', 'lift'] as const) {
  test('the ' + branch + ' branch is traversable in every sector with manual and assisted grip', async t => {
    const sim = await Simulation.create(wasm),
      stream = new Stream(sim);
    let lines = 0;
    for (const assist of [false, true])
      for (let zone = 1; zone <= ascent.count; zone++) {
        const step = depart(stream, zone, assist),
          drive = insideLine(sim, zone, branch);
        const pieces = shaft(sim, zone);
        const face = (target: typeof pieces.archive) =>
          Math.atan2(target.x - pieces.rotor.x, pieces.rotor.z - target.z);
        assert.equal(shaftTarget(sim, pieces.rotor, face(pieces.archive)), pieces.archive);
        assert.equal(shaftTarget(sim, pieces.rotor, face(pieces.lift)), pieces.lift);
        const exit = (branch === 'archive' ? pieces.relay : pieces.street).id;
        const r = sim.runner;
        let swing = false;
        for (let i = 0; i < 3200; i++) {
          const keys = drive.drive();
          if (!keys) break;
          step(keys);
          if (r.mode === STATE.SWING) swing = true;
        }
        const where = 'Sector ' + zone + ' aim ' + drive.target + ' assist ' + assist;
        assert.equal(r.ground, exit, where);
        assert.equal(r.falls, 0, where);
        if (branch === 'archive') {
          assert.equal(sim.trial.secrets, 1, where);
          assert.ok(swing, where);
          assert.equal(sim.trial.finished, 1);
        }
        lines++;
      }
    t.diagnostic(lines + ' shortcut runs with wind, moving platforms and world streaming');
  });
}

test('the full campaign offers 120 winnable sector challenges, including midair flips and archive finds', async t => {
  const sim = await Simulation.create(wasm),
    stream = new Stream(sim);
  const kinds = new Set<number>();
  for (let zone = 1; zone <= ascent.count; zone++) {
    const step = depart(stream, zone);
    const r = sim.runner,
      trial = sim.trial;
    const archive = insideLine(sim, zone, 'archive');
    kinds.add(trial.objective);
    let wait = 0,
      next = 1;
    for (let i = 0; i < 4600 && !trial.finished; i++) {
      if (r.ground === zone * 100 + next) {
        next++;
        wait = 2;
      }
      const key =
        trial.objective === 5 ? archive.drive() : pilot(sim, sim.byId.get(zone * 100 + next)!, wait--);
      assert.ok(key);
      if (
        (trial.objective === 7 || trial.objective === 3) &&
        r.mode === STATE.AIR &&
        r.age < 0.04 &&
        !r.trick
      )
        key.trick = 1;
      step(key);
    }
    assert.equal(
      trial.won,
      1,
      'Sector ' + zone + ' objective ' + trial.objective + ' gave ' + trial.meter + ' for ' + trial.threshold,
    );
  }
  assert.equal(kinds.size, 8);
  t.diagnostic(ascent.count + ' cleared contracts in ' + kinds.size + ' different categories');
});

test('a higher landing tightens rotation, but a late flip can still stumble', async () => {
  const sim = await Simulation.create(wasm);
  const flight = (rise: number, delay = 0) => {
    sim.replace([
      { x: 0, y: 0, z: 0, w: 3, d: 3, h: 1 },
      { x: 0, y: rise, z: -4.7, w: 4, d: 4.1, h: 2 },
    ]);
    sim.spawn({ x: 0, y: 0, z: 0 }, { vz: -7 });
    sim.tick({ z: -1 });
    sim.tick({ z: -1, jump: 1, held: 1 });
    for (let i = 0; i < delay; i++) sim.tick({ z: -1, held: 1 });
    sim.tick({ z: -1, held: 1, trick: 1 });
    const rate = sim.runner.trick_rate;
    for (let k = 0; k < 140 && !sim.runner.ground; k++) sim.tick({ z: -1, held: 1 });
    return { rate, mode: sim.runner.mode, ground: sim.runner.ground };
  };
  const level = flight(0),
    up = flight(1.28);
  assert.ok(up.rate > level.rate);
  assert.equal(up.ground, 2);
  assert.equal(up.mode, STATE.GROUND);
  assert.equal(flight(1.28, 42).mode, STATE.STUMBLE);
});
