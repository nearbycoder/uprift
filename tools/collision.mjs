// One closed convex proxy per Bloodshot module, in the same local frame
// and at both LODs. Use support directions to control the cost for curved
// clothing. Precise gameplay collision uses the analytic parkour surfaces.
import { NodeIO, Document, Logger } from '@gltf-transform/core';
import { weld, prune } from '@gltf-transform/functions';
import { Vector3 } from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { writeFileSync } from 'node:fs';
import { validateGLB } from './check-glb.mjs';

const io = new NodeIO();
const cloud = new Map();
for (const file of ['yard', 'runner']) {
  const kit = await io.read('public/models/' + file + '.glb');
  for (const node of kit.getRoot().listNodes()) {
    const name = node.getName().split('__')[0];
    if (!cloud.has(name)) cloud.set(name, []);
    for (const prim of node.getMesh().listPrimitives())
      cloud.get(name).push(prim.getAttribute('POSITION').getArray());
  }
}
const directions = [];
for (let x = -2; x <= 2; x++)
  for (let y = -2; y <= 2; y++)
    for (let z = -2; z <= 2; z++)
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) === 2) directions.push([x, y, z]);
function proxy(parts) {
  const support = new Map();
  for (const [nx, ny, nz] of directions) {
    let best = -Infinity,
      position;
    for (const vertices of parts)
      for (let i = 0; i < vertices.length; i += 3) {
        const x = vertices[i],
          y = vertices[i + 1],
          z = vertices[i + 2];
        const d = x * nx + y * ny + z * nz;
        if (d > best) {
          best = d;
          position = [x, y, z];
        }
      }
    support.set(position.join(','), new Vector3(...position));
  }
  if (support.size < 4) throw Error('A solid collision proxy needs non-coplanar vertices.');
  const g = new ConvexGeometry([...support.values()]);
  const vertices = g.getAttribute('position').array;
  g.dispose();
  if (!vertices.every(Number.isFinite) || vertices.length < 36) throw Error('Degenerate collision proxy.');
  return vertices;
}

const doc = new Document();
doc.setLogger(new Logger(Logger.Verbosity.WARN));
const scene = doc.createScene('UPRIFT collision kit'),
  buffer = doc.createBuffer();
doc.getRoot().setDefaultScene(scene);
let faces = 0;
for (const [name, parts] of cloud) {
  const data = proxy(parts);
  faces += data.length / 9;
  const v = doc.createAccessor().setBuffer(buffer).setType('VEC3').setArray(data);
  const mesh = doc.createMesh(name).addPrimitive(doc.createPrimitive().setAttribute('POSITION', v));
  scene.addChild(
    doc
      .createNode(name + '_collision')
      .setMesh(mesh)
      .setExtras({ source: name, shape: 'convex' }),
  );
}
await doc.transform(weld(), prune());
const bytes = await io.writeBinary(doc);
await validateGLB('collision.glb', bytes);
writeFileSync('assets/generated/collision.glb', bytes);
console.log(cloud.size, 'convex proxies,', faces, 'triangles,', bytes.length, 'bytes');
