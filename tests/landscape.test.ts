import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, MeshLambertMaterial, Matrix4, type InstancedMesh } from 'three/webgpu';
import { Batch, type Surfaces } from '../engine/rendering/batch.ts';
import { MOTION } from '../engine/abi.ts';
import { Stream } from '../worlds/stream.ts';
import { lab } from './harness.ts';

test('scouting a distant sector leaves the simulation window and journal intact', async () => {
  const sim = await lab(),
    stream = new Stream(sim);
  stream.load(0, true);
  const before = sim.snapshot(),
    rev = stream.revision;
  const next = stream.sample(71);
  for (let j = 2; j < 106; j++) stream.sample(j);
  assert.equal(stream.revision, rev);
  assert.deepEqual(before, sim.snapshot());
  stream.load(14 + 26 * 71, true);
  assert.deepEqual(
    next,
    sim.bodies.filter(b => b.zone === 72).map(b => ({ ...b })),
  );
});
test('a streamed batch reuses its instance buffers and resolves the new slot for each moving platform', async () => {
  const sim = await lab();
  const kit = {
    geometries: new Map([['box', new BoxGeometry()]]),
    materials: new Map([['basic', new MeshLambertMaterial()]]),
  } as unknown as Surfaces;
  const base = new Batch(kit),
    tile = new Batch(kit);
  const moving = { x: 8, y: 9, z: 10, motion: MOTION.X, id: 98 };
  sim.replace([moving]);
  tile.current = sim.byId.get(98);
  tile.box('#fff', 0, -0.5, 0, 1, 1, 1);
  base.receive(tile);
  base.seal(sim.byId);
  const mesh = base.root.children[0] as InstancedMesh;
  const before = mesh.instanceMatrix;
  sim.replace([
    { x: 988, y: 0, z: 0, id: 3 },
    { ...moving, x: 5 },
  ]);
  base.receive(tile);
  base.seal(sim.byId);
  base.update(sim.runner);
  const now = base.root.children[0] as InstancedMesh;
  assert.equal(before, now.instanceMatrix);
  assert.equal(now.count, 1);
  const model = new Matrix4();
  now.getMatrixAt(0, model);
  assert.equal(model.elements[12], 5);
  sim.byId.get(98)!.x = 11;
  base.update(sim.runner);
  now.getMatrixAt(0, model);
  assert.equal(model.elements[12], 11);
  base.seal(sim.byId);
  assert.equal(now.visible, false);
  base.dispose();
});
test('a route light keeps pointing at a live landing as its turntable rotates', async () => {
  const sim = await lab();
  const kit = {
    geometries: new Map([['box', new BoxGeometry()]]),
    materials: new Map([['basic', new MeshLambertMaterial()]]),
  } as unknown as Surfaces;
  const root = new Batch(kit);
  sim.replace([
    { x: 3, y: 0.1, z: 2, motion: MOTION.TURN, amp: 1, period: 2 },
    { x: -4, y: 3, z: 8, motion: MOTION.X, amp: 1.2, period: 4 },
  ]);
  root.current = sim.bodies[0];
  root.bearing = sim.bodies[1];
  root.box('#fff', 0, 0.04, 0, 1, 1, 1);
  root.seal(sim.byId);
  const model = new Matrix4();
  for (let i = 0; i < 500; i++) {
    sim.tick({});
    root.update(sim.runner);
    (root.root.children[0] as InstancedMesh).getMatrixAt(0, model);
    const [b, d] = sim.bodies;
    const len = Math.hypot(d.x - b.x, d.z - b.z);
    assert.ok(Math.abs(-model.elements[8] - (d.x - b.x) / len) < 1e-6);
    assert.ok(Math.abs(-model.elements[10] - (d.z - b.z) / len) < 1e-6);
  }
  root.dispose();
});

test('the yard loads its first street before the last jump and never reloads it in midair', async () => {
  const sim = await lab(),
    stream = new Stream(sim);
  stream.load(0);
  assert.ok(sim.byId.has(1) && sim.byId.has(201));
  const initial = stream.revision;
  for (let height = -9; height <= 35; height++) assert.equal(stream.load(height), false);
  stream.sync();
  assert.equal(stream.load(13.5), false);
  assert.equal(stream.revision, initial);
  assert.equal(stream.load(36), true);
  const practice = new Stream(sim, { count: 0, seed: 0 });
  practice.load(0, true);
  assert.ok(sim.bodies.every(b => b.zone === 0));
});
