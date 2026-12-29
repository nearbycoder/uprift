import assert from 'node:assert/strict';
import test from 'node:test';
import { KIND, MOVE, STATE } from '../engine/abi.ts';
import { HZ } from '../engine/runtime.ts';
import { example, encode, decode, compact, unpack } from '../editor/route.ts';
import { defaults } from '../game/modes/catalog.ts';
import { demonstration, parseLesson, titleFor } from '../game/movement/lessons.ts';
import { signalLine } from '../game/movement/signal-line.ts';
import { nextRoof } from '../game/movement/route-camera.ts';
import { Rehearsal } from '../game/movement/rehearsal.ts';
import { blank, decodeProfile } from '../game/progression/profile.ts';
import { Run } from '../game/session.ts';
import { jetstream, PER_REGION } from '../worlds/atlas.ts';
import { landmarks, atFork } from '../worlds/landmarks.ts';
import { Stream } from '../worlds/stream.ts';
import { lab } from './harness.ts';

test('all ten landmark detours with both exits, changing phases, wind and manual grip', async t => {
  const sim = await lab(),
    stream = new Stream(sim),
    r = sim.runner;
  let complete = 0;
  for (const [theme, signal] of landmarks.entries()) {
    const zone = PER_REGION * theme + 7;
    for (const visit of [false, true])
      for (const assist of [0, 1])
        for (const time of [0, 4.28, 12.57, 28.4]) {
          stream.load(signal.fork, true);
          const fork = sim.byId.get(zone * 100 + 10)!;
          assert.equal(fork.y, signal.fork);
          const first = sim.bodies.find(n => n.route === 6 && n.zone === zone && n.tag === 1)!;
          const angle = Math.atan2(first.x - fork.x, fork.z - first.z);
          assert.equal(atFork(sim.bodies, fork, angle), first);
          assert.equal(atFork(sim.bodies, fork, angle + Math.PI), undefined);
          assert.equal(stream.next(fork)?.id, fork.id + 1);
          const line = signalLine(sim, zone, visit);
          sim.spawn(fork, { time });
          sim.tick({});
          const contacts = new Set<number>(),
            actions = new Set<number>();
          for (let i = 0; i < HZ * 24 && r.ground !== line.finish; i++) {
            const m = line.drive();
            assert.ok(m, signal.name + ' missing landing at ' + line.step);
            sim.tick({ ...m, assist, ...jetstream(theme, r.time) });
            stream.load(r.y);
            if (r.ground) contacts.add(r.ground);
            actions.add(r.event);
            const support = sim.byId.get(r.ground || r.grabbed);
            if (support?.route === 6) {
              const next = stream.next(support);
              assert.ok(next);
              if (support.kind === KIND.TOWER) assert.equal(next.tag, 6);
              if (support.kind === KIND.LADDER) assert.equal(next.kind, KIND.TOWER);
            }
          }
          assert.equal(r.ground, line.finish, signal.name + ' failed at ' + line.step + ' / ' + time);
          for (const b of sim.bodies.filter(n => n.zone === zone && n.route === 6 && n.tag > 0))
            assert.ok(contacts.has(b.id));
          assert.equal(actions.has(MOVE.LADDER), visit);
          if (visit) assert.ok(actions.has(MOVE.RECOVERY_ROLL));
          complete++;
        }
  }
  t.diagnostic(complete + ' uninterrupted runs from roof 10 to roof 15');
});
test('the signal lesson survives a seek across streaming boundaries and a mid-ladder takeover', async () => {
  const source = await lab(),
    sim = await lab();
  for (const [theme, house] of landmarks.entries()) {
    const name = parseLesson('signal-' + (theme + 1));
    assert.equal(titleFor(name), house.name);
    const { reel, chapters, spec } = demonstration(source, name);
    assert.equal(chapters.at(-1)?.title, 'Line complete');
    assert.equal(source.runner.recoveries, 1);
    const original = source.snapshot();
    const scene = new Stream(sim, spec);
    const play = reel.player(
      sim,
      () => scene.sync(),
      () => scene.load(sim.runner.y),
    );
    play.seek(reel.duration);
    assert.deepEqual(sim.snapshot(), original);
    const mid = chapters.find(c => c.title === 'Drop')!.at - 1.08;
    play.seek(mid);
    const restore = sim.snapshot();
    assert.equal(sim.runner.mode, STATE.CLIMB);
    const attempt = new Rehearsal(sim, scene, reel.controlsAt(mid));
    let onRoof = false;
    for (let i = 0; i < 3 * HZ && !onRoof; i++) {
      attempt.step({ grip: 1, forward: 1, x: sim.runner.fx, z: sim.runner.fz });
      onRoof = sim.byId.get(sim.runner.ground)?.kind === KIND.TOWER;
    }
    assert.equal(onRoof, true, house.name);
    attempt.restore();
    assert.deepEqual(sim.snapshot(), restore);
    play.seek(reel.duration);
    assert.deepEqual(sim.snapshot(), original);
  }
  for (const bad of ['signal-11', 'signal-0', 'signal--1', 'signal-x', 'signal-2s'])
    assert.equal(parseLesson(bad), 'yard');
});
test('signal roofs save one message per district and never duplicate an award', async () => {
  const sim = await lab(),
    p = blank(),
    seen: string[] = [];
  let text = '';
  const run = new Run(sim, p, defaults, {
    saved(profile) {
      text = JSON.stringify(profile);
    },
    notify(ev) {
      seen.push(ev.message);
    },
    finish() {},
  });
  for (const [theme, signal] of landmarks.entries()) {
    run.stream.load(signal.fork, true);
    const tower = sim.bodies.find(b => b.zone === theme * PER_REGION + 7 && b.kind === KIND.TOWER)!;
    const landing = { x: tower.x, y: tower.y + 0.19, z: tower.z };
    for (let j = 0; j < 2; j++) {
      sim.spawn(landing);
      for (let i = 0; i < 60; i++) run.step({ grip: 1 });
    }
    assert.equal(seen.filter(note => note === signal.note).length, 1);
  }
  const restored = decodeProfile(text);
  assert.deepEqual(
    restored.seals,
    landmarks.map((_, i) => i),
  );
  for (const badge of ['High sign', 'Blue thread']) assert.ok(restored.achievements.includes(badge));
  assert.deepEqual(decodeProfile('{"seals":[-1,12,1,1,1.1,4]}').seals, [1, 4]);
  assert.deepEqual(decodeProfile('{}').seals, []);
});
test('a generated Studio route with a signal roof survives a share round trip', async () => {
  const sim = await lab();
  const route = example(sim, 'sector', 6);
  assert.ok(route.items.some(b => b.kind === KIND.TOWER));
  assert.deepEqual(decode(encode(route)), route);
});

test('imported gold and blue detours diverge and rejoin at the correct Street tags', async () => {
  const sim = await lab();
  for (const [seed, branch, entry, last, exit] of [
    [6, 6, 11, 9, 16],
    [5, 5, 6, 8, 11],
  ]) {
    const { items, start } = await unpack(await compact(example(sim, 'sector', seed)));
    const run = new Run(sim, blank(), { ...defaults, mode: 'creator' }, undefined, { custom: items, start });
    const pad = (route: number, tag: number) => sim.bodies.find(b => b.route === route && b.tag === tag)!;
    const here = pad(0, entry),
      head = pad(branch, 1);
    const yaw = Math.atan2(head.x - here.x, here.z - head.z);
    sim.runner.ground = here.id;
    assert.equal(nextRoof(run, yaw), head);
    assert.equal(nextRoof(run, yaw + Math.PI), pad(0, entry + 1));
    if (branch === 6) {
      sim.runner.ground = pad(6, 5).id;
      assert.equal(nextRoof(run)?.kind, KIND.LADDER);
      sim.runner.ground = sim.bodies.find(b => b.kind === KIND.TOWER)!.id;
      assert.equal(nextRoof(run), pad(6, 6));
    }
    sim.runner.ground = pad(branch, last).id;
    assert.equal(nextRoof(run), pad(0, exit));
  }
});
