import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation } from '../engine/runtime.ts';
import { KIND } from '../engine/abi.ts';
import { blank, decodeProfile, board, record } from '../game/progression/profile.ts';
import { Run } from '../game/session.ts';
import { yardLine } from '../game/movement/yard-line.ts';
import { rules, defaults, bracket } from '../game/modes/catalog.ts';
import { cast, itemCount, outfit } from '../game/characters/wardrobe.ts';
import { pilot } from '../editor/pilot.ts';
const module = await WebAssembly.compile(readFileSync('public/uprift.wasm'));
const world = () => Simulation.create(module);

test('an idle run is unclocked, a yard win updates only its difficulty bracket', async () => {
  const s = await world(),
    p = blank();
  const run = new Run(s, p, rules({ mode: 'yard' }));
  const go = yardLine(s);
  for (let k = 0; k < 50; k++) run.step({});
  assert.equal(run.elapsed, 0);
  for (let k = 0; !run.done && k < 3000; k++) run.step(go() ?? {});
  assert.ok(run.done);
  assert.equal(run.failure, '');
  assert.ok(run.best);
  assert.equal(p.metrics.practice, 1);
  assert.ok(p.achievements.includes('First delivery'));
  assert.equal(board(p, run.options).length, 1);
  assert.equal(board(p, { ...run.options, assist: false }).length, 0);
  assert.equal(board(p, { ...run.options, difficulty: 'Training' }).length, 0);
  assert.ok(run.journal.duration > 15 && run.trace.length > 100);
  assert.equal(s.runner.y, 14);
});
test('Adventure credits a relay and survives reload with no double-counting', async () => {
  const s = await world(),
    p = blank();
  const run = new Run(s, p, rules({ mode: 'ascent' }));
  const go = yardLine(s);
  for (let k = 0; k < 3000 && s.runner.ground !== 19; k++) run.step(go() ?? {});
  run.save();
  assert.equal(run.sector, 1);
  assert.equal(p.resume?.point.y, 14);
  const parsed = decodeProfile(JSON.stringify(p));
  const resume = new Run(await world(), parsed, rules(defaults), undefined, { resume: parsed.resume! });
  assert.equal(resume.sim.runner.y, 14);
  assert.equal(resume.elapsed, run.elapsed);
  const start = resume.profile.metrics.metres;
  resume.step({ x: 0.8 });
  assert.ok(resume.profile.metrics.metres - start < 0.1);
});
test('speedrun and iron rules cannot be weakened by imported preferences', async () => {
  const s = await world(),
    p = blank(),
    speed = rules({ mode: 'speed', assist: true, difficulty: 'Training' });
  const run = new Run(s, p, speed);
  assert.equal(run.options.difficulty, 'Merciless');
  assert.equal(run.options.assist, false);
  run.step({ jump: 1 }, 1e4);
  run.updateClock(4.5e4);
  assert.equal(run.elapsed, 35);
  run.returnToMark();
  assert.ok(run.failure);
  assert.equal(p.records.length, 0);
  const iron = new Run(s, p, rules({ mode: 'iron', threshold: 4 }));
  iron.peak = 6;
  iron.step({ x: 1 });
  assert.ok(iron.done);
  assert.ok(iron.failure);
});
test('a daily seed is stable for a UTC date and changes the course', async () => {
  const date = new Date('2026-06-10T23:59:59Z');
  const o = rules({ mode: 'daily' }, date);
  assert.equal(o.seed, 20260610);
  assert.notEqual(bracket(rules({ mode: 'daily' }, new Date(+date + 2000))), bracket(o));
  const sim = await world();
  assert.notDeepEqual(sim.chart(1, 1, o.seed), sim.chart(1, 1, o.seed + 1));
});
test('manually placed training anchors require a stable landing', async () => {
  const sim = await world(),
    p = blank(),
    run = new Run(sim, p, rules({ difficulty: 'Training' }));
  run.mark(0.9);
  assert.equal(run.point.yaw, 0.9);
  run.step({ jump: 1 });
  run.mark(0.1);
  assert.equal(run.point.yaw, 0.9);
  run.returnToMark();
  assert.equal(sim.runner.y, 0);
});
test('ten couriers, distinct jerseys and upgrade slots preserve the physics profile', () => {
  assert.equal(cast.length, 10);
  assert.ok(itemCount > 150);
  assert.equal(new Set(cast.map((_, i) => outfit({ courier: i, items: {} }).colors.shell)).size, 10);
  assert.deepEqual(decodeProfile('n/a'), blank());
  assert.equal(decodeProfile('{"settings":{"sensitivity":-900},"dress":{"courier":107}}').dress.courier, 0);
});
test('timed and scored modes finish, unlock a trace and never save a custom score', async () => {
  const sim = await world(),
    p = blank(),
    run = new Run(sim, p, rules({ mode: 'style' }));
  run.step({ x: 1 });
  run.elapsed = 119.997;
  run.step({});
  assert.ok(run.done);
  assert.ok(run.best);
  assert.equal(p.metrics.draws, 1);
  const creator = new Run(sim, p, rules({ mode: 'creator' }), undefined, {
    custom: [{ kind: KIND.GOAL, x: 0, y: 0, z: 0, w: 7, d: 7 }],
  });
  creator.step({ x: 1 });
  assert.ok(creator.done);
  assert.equal(p.records.length, 1);
});
test('sector contracts track the actual route and restart at the next relay', async () => {
  const sim = await world(),
    p = blank(),
    run = new Run(sim, p, defaults);
  const go = yardLine(sim);
  for (let i = 0; i < 3000 && sim.runner.ground !== 19; i++) run.step(go()!);
  let wait = 32;
  for (let j = 1; j <= 20; j++) {
    for (let k = 0; k < 500 && sim.runner.ground !== 100 + j; k++)
      run.step(pilot(sim, sim.byId.get(100 + j)!, wait--));
    assert.equal(sim.runner.ground, 100 + j);
    wait = 2;
  }
  assert.deepEqual(p.trials, [1]);
  assert.equal(run.sector, 2);
  assert.equal(run.point.y, 14);
  assert.equal(sim.trial.zone, 2);
});
