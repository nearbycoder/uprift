import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation, HZ } from '../engine/runtime.ts';
import { Journal } from '../engine/replay/history.ts';
import { Trace } from '../engine/replay/trace.ts';
import { yardLine } from '../game/movement/yard-line.ts';
import { Runner } from '../engine/abi.ts';
const m = await WebAssembly.compile(readFileSync('public/uprift.wasm'));
test('seek to any tick reproduces motion, falling, moving platforms and contacts exactly', async () => {
  const live = await Simulation.create(m),
    replay = await Simulation.create(m);
  const journal = new Journal(10);
  live.yard();
  live.spawn({ x: 0, y: 0, z: 0 });
  live.tick({});
  const go = yardLine(live),
    snapshots = [];
  for (let k = 0; k < 2029; k++) {
    const input = go() ?? {};
    journal.append(live, input);
    live.tick(input);
    snapshots.push({ ...live.runner });
  }
  const player = journal.player(
    replay,
    () => {},
    () => {},
  );
  const start = 2029 - journal.length;
  for (const t of [15, 50, 240, 247, 867, 0, 426, 190, 129, 980, journal.length]) {
    player.seek(t / HZ);
    assert.deepEqual({ ...replay.runner }, snapshots[start + t - 1]);
  }
  assert.deepEqual(replay.snapshot(), live.snapshot());
});
test('ghost files interpolate positions and preserve discrete events', () => {
  const track = new Trace();
  track.capture(0, { ...Runner, x: 4 });
  track.capture(1, { ...Runner, x: 6, action: 15 });
  const data = track.binary();
  const read = Trace.parse(data);
  assert.equal(read.sample(0.5)?.x, 5);
  assert.equal(read.sample(0.5)?.action, 0);
  assert.equal(read.sample(1)?.action, 15);
  assert.throws(() => Trace.parse(data.slice(0, -3)));
  new Float32Array(data).set([NaN], data.byteLength / 4 - 1);
  assert.throws(() => Trace.parse(data));
});
