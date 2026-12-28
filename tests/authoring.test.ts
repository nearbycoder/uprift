import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compact, decode, encode, example, survey, tryJump, unpack } from '../editor/route.ts';
import { Simulation } from '../engine/runtime.ts';
import { KIND } from '../engine/abi.ts';
import { Poll } from '../game/modes/vote.ts';
import { Run } from '../game/session.ts';
import { rules } from '../game/modes/catalog.ts';
import { blank } from '../game/progression/profile.ts';
const m = await WebAssembly.compile(readFileSync('public/uprift.wasm'));

test('generated challenges make round trips as validated files and compressed links', async () => {
  const s = await Simulation.create(m);
  for (const type of ['yard', 'blank', 'generate']) {
    const r = example(s, type);
    assert.deepEqual(decode(encode(r)), await unpack(await compact(r)));
    assert.ok(r.items.some(b => b.kind === KIND.GOAL));
  }
  for (let i = 0; i < 120; i++) assert.ok(example(s, 'generate', i).items.length >= 30);
});
test('the reachability overlay identifies dead ends and the Blood pilot actually tests a jump', async () => {
  const s = await Simulation.create(m);
  const r = example(s, 'blank');
  assert.ok(survey(r).clear);
  const result = tryJump(s, r, 1, 2);
  assert.ok(result.ok);
  assert.ok(result.line.length > 8);
  r.items[2].x = 60;
  const a = survey(r);
  assert.equal(a.clear, false);
  assert.deepEqual(
    a.traps.map(b => b.id),
    [1, 2],
  );
  assert.equal(tryJump(s, r, 2, 3).ok, false);
  r.start.y += 5;
  assert.equal(survey(r).info, 'Spawn needs a platform.');
});
test('import validates the size, ranges, enumerations and structure of a level', async () => {
  const s = await Simulation.create(m);
  const r = example(s, 'blank');
  for (const invalid of [
    { w: -1 },
    { kind: -0.4 },
    { period: 0 },
    { material: null as unknown as number, w: 3000 },
    { x: Infinity },
    { x: 305 },
    { motion: 900 },
  ]) {
    assert.throws(() => decode(encode({ ...r, items: [{ ...r.items[0], ...invalid }] })));
  }
  assert.throws(() => decode(encode({ ...r, items: Array(181).fill(r.items[0]) })));
  await assert.rejects(unpack('a'.repeat(38000)));
  await assert.rejects(unpack('malformed'));
});
test('chat commands are opt in, one per viewer, timed, restricted and revocable', () => {
  const poll = new Poll();
  poll.submit('a', '!sun');
  assert.equal(poll.tally().sun, 0);
  poll.start(3);
  poll.submit('a', '!sun');
  poll.submit('b', '!rain');
  poll.submit('a', '!dusk');
  poll.submit('b', '!dusk');
  poll.submit('c', '!sun now');
  assert.deepEqual(poll.tally(), { sun: 0, dusk: 2, ribbon: 0 });
  assert.equal(poll.tick(32.9), undefined);
  assert.equal(poll.tick(33), 'dusk');
  assert.equal(poll.active, false);
  assert.equal(poll.tick(67), undefined);
  assert.equal(poll.tick(68), 'expired');
  poll.start(88);
  poll.submit('c', '!sun');
  poll.cancel();
  assert.equal(poll.tick(130), undefined);
  assert.equal(poll.readout(130), '');
});
test('the first visible poll option wins a tie even if it was re-enabled', () => {
  const poll = new Poll();
  poll.enabled.delete('sun');
  poll.enabled.add('sun');
  poll.start(2);
  poll.submit('viewer-2', '!dusk');
  poll.submit('viewer-1', '!sun');
  assert.match(poll.readout(2), /!sun 1.*!dusk 1/);
  assert.equal(poll.tick(32), 'sun');
});
test('returning to the starting roof ends a trial still in progress', async () => {
  const s = await Simulation.create(m),
    r = new Run(s, blank(), rules({}));
  r.sector = 45;
  s.contract(45, 0);
  r.returnToMark();
  assert.equal(r.sector, 0);
  assert.equal(s.trial.zone, 0);
});

import { Playtest } from '../editor/playtest.ts';
import { challenge, featured } from '../game/modes/featured.ts';
import { pieces, place } from '../editor/kit.ts';
import { body } from '../engine/runtime.ts';
test('the editor pilot completes the yard, unmarked routes and studio picks but flags a missing link', async () => {
  const sim = await Simulation.create(m),
    plain = example(sim, 'blank');
  for (const b of plain.items) b.tag = 0;
  for (const route of [plain, example(sim, 'yard'), ...featured.map(f => challenge(f.id)!)]) {
    const trial = new Playtest(sim, route);
    for (let i = 0; i < 4500 && !trial.done; i++) trial.step();
    assert.ok(trial.passed, route.title + ' ' + trial.status);
    assert.ok(trial.path.length > 15);
  }
  plain.items[2].x = 80;
  const broken = new Playtest(sim, plain);
  for (let i = 0; i < 2600 && !broken.done; i++) broken.step();
  assert.ok(broken.done && !broken.passed);
  assert.equal(broken.aim, 3);
});
test('every placeable module has a thumbnail and passes editor file validation in four directions', async () => {
  const sim = await Simulation.create(m),
    base = example(sim, 'blank');
  for (const [index, piece] of pieces.entries()) {
    assert.ok(readFileSync('public/parts/' + piece.asset + '.webp').length > 150);
    for (let axis = 0; axis < 4; axis++) {
      const item = place(body(base.items[0], 0), index, axis, 1.5);
      assert.ok(decode(encode({ ...base, items: [...base.items, item] })).items[3]);
      const dx = axis === 1 ? item.x : axis === 3 ? -item.x : axis === 2 ? item.z : -item.z;
      assert.ok(dx >= 4.55);
    }
  }
});
