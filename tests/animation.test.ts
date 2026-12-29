import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three/webgpu';
import { lab, run, sprint } from './harness.ts';
import { KIND, MOTION, STATE, Runner } from '../engine/abi.ts';
import { body } from '../engine/runtime.ts';
import { transform, RopeMotion } from '../engine/rendering/batch.ts';
import { Chase, cameraDefaults } from '../engine/rendering/camera.ts';

const close = (actual: number, expected: number, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected}`);
const tau = Math.PI * 2;
test('soles have zero horizontal slip during stance, at a walk through a full sprint', async () => {
  const s = await lab();
  for (const speed of [1.9, 3.25, 5.6, 8.95, 11.2]) {
    const r = { ...s.runner, speed, vz: -speed, land_time: 1 };
    const meters = Math.min(1.38 + speed * 0.245, 3.86) / tau;
    for (const foot of [0, 1]) {
      for (let n = -9; n <= 9; n++) {
        const offset = n * 0.025;
        s.sample({ ...r, stride: (1 - foot) * Math.PI + offset / meters });
        const leg = s.limbs[2 + foot];
        close(leg.z, offset, 1e-4);
        if (!n) close(leg.y, 0.099);
      }
    }
  }
});

test('stride and solver are continuous across wrap and deterministic for all outfits', async () => {
  const s = await lab();
  run(s, 85, sprint);
  const r = s.runner;
  const before = s.snapshot();
  for (let n = 0; n < 10; n++) {
    let prev;
    for (let j = 0; j <= 100; j++) {
      const pose = s.sample({ ...r, stride: (j * tau) / 100 - Math.PI * 0.5 }, n, n % 4);
      const foot = s.limbs[2];
      if (prev) assert.ok(Math.hypot(foot.z - prev.z, foot.y - prev.y) < 0.06);
      prev = { ...foot };
      for (const [i, l] of s.limbs.entries())
        Object.assign(l, {
          sx: (i % 2 ? 1 : -1) * (i < 2 ? 0.194 : 0.097),
          sy: pose.pelvis + (i < 2 ? 0.42 : 0),
          sz: 0,
        });
      s.solve();
      for (const l of s.limbs) {
        close(Math.hypot(l.jx - l.sx, l.jy - l.sy, l.jz - l.sz), l.a);
        close(Math.hypot(l.jx - l.x, l.jy - l.y, l.jz - l.z), l.b);
      }
    }
  }
  assert.deepEqual(s.snapshot(), before);
});

test('apex wings open at speed, then fold toward the point of contact on reach', async () => {
  const s = await lab();
  const r = { ...s.runner, mode: STATE.AIR, ground: 0, vy: 0, vz: -9, speed: 9, age: 0.41 };
  s.sample(r);
  assert.ok(s.limbs[1].x - s.limbs[0].x > 1.54);
  assert.ok(s.limbs[3].y - s.limbs[2].y > 0.4);
  s.sample({ ...r, reach: 1 });
  assert.ok(s.limbs[1].x - s.limbs[0].x < 0.46);
  assert.ok(s.limbs[0].z < -0.57);
});
test('interpolation carries foot phase with position and respects state changes', async () => {
  const s = await lab();
  run(s, 65, sprint);
  const r = { ...Runner };
  for (const a of [0, 0.25, 0.5, 0.75, 1]) {
    s.interpolate(r, a);
    close(r.z, s.previous.z + (s.runner.z - s.previous.z) * a);
    close(r.stride, s.previous.stride + (s.runner.stride - s.previous.stride) * a);
  }
  s.tick({ ...sprint, jump: 1 });
  s.interpolate(r, 0.07);
  assert.equal(r.mode, STATE.AIR);
  assert.equal(r.age, s.runner.age);
});
test('rope follows the pivot at every angle and keeps moving after release', () => {
  const b = body({ x: 5, y: 9, z: 1, kind: KIND.ROPE, h: 5 }, 0);
  const r = { ...Runner, mode: STATE.SWING, grabbed: b.id, fx: 0.6, fz: -0.8, omega: 0.42 };
  const motion = new RopeMotion(),
    m = new Matrix4();
  const ropeEnd = () => {
    motion.move(transform(b, m), b, r);
    const start = new Vector3().applyMatrix4(m);
    close(start.x, b.x);
    close(start.y, b.y);
    close(start.z, b.z);
    return new Vector3(0, -b.h, 0).applyMatrix4(m);
  };
  for (const t of [-1.3, -0.5, 0, 0.35, 0.7, 1.3]) {
    r.theta = t;
    r.time += 0.3;
    const p = ropeEnd();
    close(p.x, b.x + r.fx * Math.sin(t) * b.h);
    close(p.z, b.z + r.fz * Math.sin(t) * b.h);
    close(p.y, b.y - Math.cos(t) * b.h);
  }
  const here = ropeEnd();
  r.grabbed = 0;
  r.time += 0.01;
  assert.ok(here.distanceTo(ropeEnd()) < 0.05);
  r.time += 5;
  close(ropeEnd().y, b.y - b.h);
});
test('rendering compensates moving surfaces and keeps conveyor decks fixed', () => {
  const b = body({ x: 0, y: 3, z: 1, dy: 0.01, motion: MOTION.LIFT }, 0);
  const m = transform(b, new Matrix4(), 0.4);
  close(m.elements[13], 2.994);
  b.motion = MOTION.BELT;
  b.dx = 0.05;
  b.dy = 0;
  close(transform(b, m, 0).elements[12], 0);
});
test('wall and shoulder camera changes blend and photo lens restores gameplay aim', () => {
  const settings = { ...cameraDefaults };
  const chase = new Chase(settings),
    r: Runner = { ...Runner, mode: STATE.GROUND };
  chase.reset(0.231);
  chase.frame(r, [], 1 / 60);
  const pos = chase.camera.position.clone();
  r.mode = STATE.WALL;
  settings.side = -1;
  chase.frame(r, [], 1 / 60);
  assert.ok(pos.distanceTo(chase.camera.position) < 0.31);
  const back = chase.bookmark();
  chase.reset(3);
  chase.pitch = -0.73;
  chase.frame(r, [], 0.06);
  back();
  close(chase.yaw, 0.231);
  close(chase.pitch, 0.205);
  close(chase.camera.fov, 64);
});

test('the active ragdoll responds to impact direction, settles and scrubs without changing the simulation', async () => {
  const s = await lab(),
    r = s.runner;
  s.spawn({ x: 0, y: 0.08, z: 0 }, { vx: 5, vz: -6, vy: -42, apex: 41, drop: 40 });
  s.tick({});
  assert.equal(r.mode, STATE.STUMBLE);
  close(r.impact_side, (r.vz * r.fx - r.vx * r.fz) / 0.24);
  close(r.impact_forward, (r.vx * r.fx + r.vz * r.fz) / 0.24);
  const before = s.snapshot();
  function sample(age: number, side = r.impact_side) {
    const h = s.sample({ ...r, age, land_time: age, impact_side: side });
    return { ...h, limbs: s.limbs.map(b => ({ ...b })) };
  }
  const a = sample(0.187);
  assert.ok(a.pelvis < 0.32 && a.pitch < -1.09);
  assert.ok(a.roll < -0.31 && sample(0.187, -6).roll > 0.2);
  for (let j = 0; j < 180; j++) {
    const pose = sample(j / 145);
    assert.ok(pose.pelvis >= 0.21 && pose.pelvis < 1);
    for (const end of pose.limbs) {
      assert.ok(end.y > 0.092);
      for (const n of Object.values(end)) assert.ok(Number.isFinite(n));
    }
  }
  assert.deepEqual(sample(0.187), a);
  assert.deepEqual(before, s.snapshot());
  const recovered = sample(r.duration);
  assert.ok(recovered.pelvis > 0.79 && Math.abs(recovered.roll) < 0.2);
  run(s, 30, {});
  assert.equal(r.mode, STATE.STUMBLE);
  s.tick({ press: 1, duck: 1 });
  assert.equal(r.mode, STATE.ROLL);
  run(s, 84, {});
  assert.equal(r.mode, STATE.GROUND);
});

test('climbing plants opposite palms and soles on the actual rungs, in both directions', async () => {
  for (const h of [2.85, 3, 4.7, 7.9, 11.95]) {
    const sim = await lab([{ kind: KIND.LADDER, x: 0, y: h, z: 0, w: 1.43, d: 0.14, h }]);
    const gap = h / (9 * Math.ceil(h / 3)),
      r = sim.runner;
    Object.assign(r, { mode: STATE.CLIMB, ground: 0, grabbed: 1, z: 0.35 });
    const planted = [0, 0, 0, 0];
    for (const sign of [-1, 1])
      for (let j = 0; j <= 180; j++) {
        r.y = 0.03 + ((h - 1.9) * (sign === 1 ? j : 180 - j)) / 180;
        r.vy = 3.35 * sign;
        const pose = sim.sample(r);
        const contacts = sim.limbs.map((l, k) => {
          const hand = k < 2;
          Object.assign(l, {
            sx: (k % 2 ? 1 : -1) * (hand ? 0.194 : 0.097),
            sy: pose.pelvis + (hand ? 0.42 : 0),
            sz: hand ? -0.038 : 0,
          });
          return Math.abs(l.z + (hand ? 0.306 : 0.202)) < 1e-8;
        });
        sim.solve();
        assert.ok(contacts[0] || contacts[1]);
        assert.ok(contacts[2] || contacts[3]);
        for (let k = 0; k < 4; k++) {
          if (!contacts[k]) continue;
          const l = sim.limbs[k];
          const at = r.y + l.y + (k < 2 ? 0.067 : -0.126);
          const n = Math.round((h - at) / gap - 0.3);
          close(at, h - (n + 0.3) * gap, 0.002);
          planted[k]++;
        }
      }
    assert.ok(planted.every(n => n >= 100));
  }
});

test('catching a ladder from the edge leaves space for both hands on the rails', async () => {
  for (const w of [0.7, 1.14, 1.43])
    for (const side of [-1, 1]) {
      const s = await lab([{ kind: KIND.LADDER, x: 0, y: 5, z: 0, w, d: 0.14, h: 5 }]);
      s.spawn({ x: w * 0.5 * side, y: 0.18, z: 0.59 });
      run(s, 14, { z: -1, forward: 1, grip: 1 });
      assert.equal(s.runner.mode, STATE.CLIMB);
      s.sample(s.runner);
      for (const hand of s.limbs.slice(0, 2)) assert.ok(Math.abs(s.runner.x + hand.x) < w * 0.44);
    }
});
