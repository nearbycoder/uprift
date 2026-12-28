import { validateGLB } from './check-glb.mjs';
import { occlusion } from './occlusion.mjs';
// Bloodshot supplies the geometry, material values, part names and mounts.
// This deterministic postpass splits bundles and derives bounds and LODs.
import { NodeIO, Logger } from '@gltf-transform/core';
import { dedup, weld, prune, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const io = new NodeIO();
const source = readFileSync('build/studio.glb');
const digest = buffer => createHash('sha256').update(buffer).digest('hex');
const manifest = { source: digest(source), files: {}, modules: {} };
const names = new Set();
await MeshoptSimplifier.ready;
for (const bundle of ['runner', 'yard']) {
  const doc = await io.readBinary(source);
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  for (const node of doc.getRoot().listNodes()) {
    const name = node.getName();
    if (!/^[a-zA-Z]+__[a-zA-Z]+$/.test(name)) throw Error('Missing module/slot name ' + name);
    const key = name.split('__')[0];
    const courier = /^(head|hat|chest|hips|arm[LR]|hand[LR]|fore[LR]|thigh[LR]|shin[LR]|shoe[LR])$/.test(key);
    if ((bundle === 'runner') !== courier) {
      node.dispose();
      continue;
    }
    if (names.has(name)) throw Error('Duplicate part ' + name);
    names.add(name);
    if (!courier || key === 'hat') node.setTranslation([0, 0, 0]);
    const part = (manifest.modules[key] ??= {
      bundle,
      parts: [],
      min: [1e9, 1e9, 1e9],
      max: [-1e9, -1e9, -1e9],
    });
    part.parts.push(name);
    for (const prim of node.getMesh().listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const attr = prim.getAttribute('NORMAL');
      if (pos.getCount() !== attr.getCount() || !attr.getArray().every(Number.isFinite))
        throw Error('Normal data ' + name);
      if (
        !prim
          .getIndices()
          .getArray()
          .every(i => i < pos.getCount())
      )
        throw Error('Invalid index ' + name);
      const points = pos.getArray();
      if (!points.every(Number.isFinite)) throw Error('Invalid positions ' + name);
      points.forEach((n, i) => {
        const axis = i % 3;
        part.min[axis] = Math.min(part.min[axis], n);
        part.max[axis] = Math.max(part.max[axis], n);
      });
      prim.setAttribute('TEXCOORD_0', null);
    }
  }
  await doc.transform(prune({ keepLeaves: false }), dedup(), weld());
  // Welded lathe poles can collapse two vertices to one. Strip these
  // zero-area triangles and release replaced colour attributes.
  const cleaned = new Set();
  for (const mesh of doc.getRoot().listMeshes())
    for (const prim of mesh.listPrimitives()) {
      const ids = prim.getIndices();
      if (cleaned.has(ids)) continue;
      cleaned.add(ids);
      const src = ids.getArray();
      let end = 0;
      for (let i = 0; i < src.length; i += 3) {
        const a = src[i],
          b = src[i + 1],
          c = src[i + 2];
        if (a === b || b === c || a === c) continue;
        src[end++] = a;
        src[end++] = b;
        src[end++] = c;
      }
      if (end < src.length) ids.setArray(src.slice(0, end));
    }
  if (bundle === 'runner') occlusion(doc);
  await doc.transform(prune());
  for (const lod of [0, 1]) {
    if (lod)
      await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 0.44, error: 0.04 }), prune());
    const filename = bundle + (lod ? '-low' : '') + '.glb';
    const bytes = await io.writeBinary(doc);
    await validateGLB(filename, bytes);
    const path = 'public/models/' + filename;
    if (!existsSync(path) || digest(readFileSync(path)) !== digest(bytes)) writeFileSync(path, bytes);
    const triangles = doc
      .getRoot()
      .listMeshes()
      .reduce(
        (total, m) => total + m.listPrimitives().reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
        0,
      );
    manifest.files[filename] = { bytes: bytes.length, hash: digest(bytes), triangles };
    console.log(filename, triangles, 'triangles', bytes.length, 'bytes');
  }
}
for (const b of Object.values(manifest.modules)) {
  for (const key of ['min', 'max']) b[key] = b[key].map(n => Number(n.toFixed(5)));
}
writeFileSync('assets/generated/modules.json', JSON.stringify(manifest, null, 2) + '\n');
