import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { HZ, Simulation } from '../engine/runtime.ts';
import { Journal } from '../engine/replay/history.ts';
import { KIND, STATE } from '../engine/abi.ts';
import { demonstration } from '../game/movement/lessons.ts';
import { Rehearsal } from '../game/movement/rehearsal.ts';
import { Stream } from '../worlds/stream.ts';

const wasm = await WebAssembly.compile(readFileSync('public/uprift.wasm'));

test('all three lessons finish, allow exact replay and leave the active runner alone', async () => {
  const source = await Simulation.create(wasm),
    scratch = await Simulation.create(wasm);
  const marks = { yard: 19, archive: 120, lift: 110 } as const;
  for (const name of ['yard', 'archive', 'lift'] as const) {
    const { reel, chapters, spec } = demonstration(source, name);
    assert.ok(chapters.length >= 8);
    assert.equal(chapters[0].at, 0);
    assert.equal(chapters.at(-1)?.title, 'Line complete');
    assert.equal(source.runner.ground, marks[name]);
    const original = source.snapshot();
    const scene = new Stream(scratch, spec);
    const p = reel.player(
      scratch,
      () => scene.sync(),
      () => scene.load(scratch.runner.y),
    );
    for (const tick of [0, reel.duration, chapters[2].at, reel.duration]) {
      p.seek(tick);
      if (tick === reel.duration) assert.deepEqual(scratch.snapshot(), original);
    }
    const at = chapters[4].at;
    p.seek(at);
    const start = scratch.snapshot();
    const practice = new Rehearsal(scratch, scene, reel.controlsAt(at));
    for (let i = 0; i < 90; i++) practice.step({});
    assert.equal(practice.waiting, true);
    assert.deepEqual(scratch.snapshot(), start);
    function play() {
      for (let i = 0; i < 136; i++) practice.step({ x: 1, jump: +(i === 0), held: 1, grip: 1 });
      return scratch.snapshot();
    }
    const attempt = play();
    assert.notDeepEqual(attempt.runner, start.runner);
    for (let j = 0; j < 3; j++) {
      practice.restore();
      assert.deepEqual(scratch.snapshot(), start);
      assert.deepEqual(play(), attempt);
    }
    practice.restore();
    p.seek(reel.duration);
    assert.deepEqual(scratch.snapshot(), original);
    assert.deepEqual(source.snapshot(), original);
  }
});

test('a runner can take over during a bar swing with the bridge still raised and retry with the same momentum', async () => {
  const s = await Simulation.create(wasm);
  const { reel, chapters, spec } = demonstration(s, 'archive');
  const scene = new Stream(s, spec);
  const player = reel.player(
    s,
    () => scene.sync(),
    () => scene.load(s.runner.y),
  );
  const swing = chapters.find(c => c.title === 'Swing')!;
  let tick = Math.round(swing.at * HZ);
  while (tick < reel.length) {
    player.seek(tick / HZ);
    if (s.runner.mode === STATE.SWING) break;
    tick++;
  }
  assert.equal(s.runner.mode, STATE.SWING);
  const start = s.snapshot();
  const controls = reel.controlsAt(tick / HZ);
  assert.equal(controls.unlocked, -1);
  const tryJump = new Rehearsal(s, scene, controls);
  for (let i = 0; i < 180; i++) tryJump.step(reel.controlsAt((tick + i) / HZ));
  const end = s.snapshot();
  assert.equal(end.bodies.find(b => b.zone === 1 && b.kind === KIND.BRIDGE)?.age, 1);
  tryJump.restore();
  assert.deepEqual(s.snapshot(), start);
  player.seek((tick + 180) / HZ);
  assert.deepEqual(s.snapshot(), end);
});

test('the input display and practice read the correct frame after old strips expire', async () => {
  const sim = await Simulation.create(wasm),
    journal = new Journal(2);
  assert.deepEqual(journal.controlsAt(0), {});
  for (let k = 0; k < 2 * HZ + 10; k++) journal.append(sim, { x: k });
  assert.equal(journal.length, HZ + 10);
  assert.equal(journal.controlsAt(-1).x, HZ);
  assert.equal(journal.controlsAt(0).x, HZ);
  assert.equal(journal.controlsAt(1).x, 2 * HZ);
  assert.equal(journal.controlsAt(journal.duration).x, 2 * HZ + 9);
});
