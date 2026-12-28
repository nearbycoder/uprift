import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Simulation } from '../engine/runtime.ts';
import { pilot } from '../editor/pilot.ts';
import { compact, unpack, encode, decode, survey } from '../editor/route.ts';
import { blank, type RecordRow } from '../game/progression/profile.ts';
import { cast } from '../game/characters/wardrobe.ts';
import { rules, bracket } from '../game/modes/catalog.ts';
import { challenge, featured } from '../game/modes/featured.ts';
import { Run } from '../game/session.ts';
import {
  routeDraft,
  scoreDraft,
  parseIssues,
  parseResult,
  rankings,
  github,
} from '../game/progression/exchange.ts';
const module = await WebAssembly.compile(readFileSync('public/uprift.wasm'));
for (const feature of featured) {
  test('Studio challenge · ' + feature.title, async t => {
    const sim = await Simulation.create(module);
    const route = decode(encode(challenge(feature.id)!));
    const run = new Run(sim, blank(), rules({ mode: 'creator' }), undefined, {
      custom: route.items,
      start: route.start,
    });
    const r = sim.runner;
    assert.ok(survey(route).reached.has(route.items.findLastIndex(b => b.tag! > 0) + 1));
    for (const b of sim.bodies.slice(1).filter(b => b.tag > 0)) {
      for (let i = 0; i < 420 && r.ground !== b.id; i++) run.step(pilot(sim, b, 2 - i));
      assert.equal(
        r.ground,
        b.id,
        'missed landing ' + b.id + ' at ' + [r.x, r.y, r.z].map(v => v.toFixed(2)).join(', '),
      );
    }
    assert.ok(run.done && !run.failure);
    assert.equal(run.result, undefined);
    t.diagnostic(run.elapsed.toFixed(2) + ' s without resets');
  });
}

function post(draft: { url: string; copy: string }, number = 1, owner = 'abc-123') {
  const url = new URL(draft.url);
  assert.equal(url.origin + url.pathname, github + '/issues/new');
  const title = url.searchParams.get('title')!;
  const body = url.searchParams.get('body') || draft.copy;
  return { state: 'open', user: { login: owner }, title, number, body };
}
const score: RecordRow = {
  options: rules({ mode: 'yard' }),
  runner: cast[0].name,
  seconds: 16,
  falls: 0,
  altitude: 15,
  score: 312,
  at: 1,
};
test('group self-reported runs by seed and rules and keep one best per player', () => {
  const rows = parseIssues([
    post(scoreDraft(score)),
    post(scoreDraft({ ...score, seconds: 14 }), 2),
    post(scoreDraft(score), 3, 'second'),
    post(scoreDraft({ ...score, options: rules({ mode: 'yard', assist: false }) }), 4),
  ]);
  assert.equal(rows.records.length, 4);
  assert.deepEqual(
    rankings(rows.records, bracket(score.options)).map(r => r.number),
    [2, 3],
  );
  const row = {
    ...score,
    options: rules({ mode: 'daily' }, new Date('2026-12-20T23:12:00Z')),
    seconds: 77,
    altitude: 93,
  };
  assert.deepEqual(parseIssues([post(scoreDraft(row))]).records[0].record, { ...row, at: 0 });
  const iron = { ...score, options: rules({ mode: 'iron', threshold: 27 }), seconds: 2300, altitude: 3134 };
  assert.deepEqual(parseIssues([post(scoreDraft(iron))]).records[0].record, { ...iron, at: 0 });
  assert.notEqual(bracket(iron.options), bracket(rules({ mode: 'iron', threshold: 26 })));
});
test('the exchange accepts only bounded data and canonical links', async () => {
  const route = challenge('shards')!;
  const code = await compact(route),
    issue = post(routeDraft('<img src=x>' + route.title, code));
  assert.ok(!issue.title.includes('<'));
  assert.equal(parseIssues([issue]).routes[0].code, code);
  assert.deepEqual(encode(await unpack(code)), encode(route));
  assert.throws(() => routeDraft('bad', 'javascript:alert(1)'));
  const large = routeDraft('long', 'x'.repeat(32000));
  assert.ok(large.url.length < 100 && large.copy.endsWith('x'.repeat(32000)));
  assert.equal(
    parseIssues([
      { ...issue, user: { login: '<img>' } },
      { ...issue, pull_request: { url: '' } },
      { ...issue, state: 'closed' },
      { ...issue, body: issue.body + '?a' },
    ]).routes.length,
    0,
  );
  for (const bad of [
    { seconds: 0 },
    { seconds: NaN },
    { runner: '<svg/onload=alert()>' },
    { options: rules({ mode: 'creator' }) },
    { falls: -1 },
    { altitude: 400 },
  ]) {
    const a = post(scoreDraft({ ...score, ...bad }));
    assert.equal(parseIssues([a]).records.length, 0);
  }
  for (const input of [
    'not a result',
    'UPRIFT-SCORE-1 {',
    'UPRIFT-SCORE-1 []',
    'UPRIFT-SCORE-1 ' + Array(550).join('x'),
  ])
    assert.equal(parseResult(input), undefined);
});
test('waiting too long on a breakaway plate drops the courier and the plate returns', async () => {
  const sim = await Simulation.create(module);
  const plate = challenge('shards')!.items[1];
  sim.replace([plate]);
  sim.spawn(plate);
  for (let i = 0; i < 20; i++) sim.tick({});
  assert.equal(sim.runner.ground, 1);
  for (let i = 0; i < 134; i++) sim.tick({});
  assert.ok(sim.bodies[0].off);
  assert.ok(!sim.runner.ground && sim.runner.y < plate.y - 0.7);
  for (let i = 0; i < 400; i++) sim.tick({});
  assert.equal(sim.bodies[0].off, 0);
  assert.equal(sim.bodies[0].y, plate.y);
});
