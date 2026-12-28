// Orthographic asset inspection is CPU-only. The same depth and
// normal pass runs on headless build workers without a graphics device.
import { NodeIO } from '@gltf-transform/core';
import { Vector3 } from 'three';
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const io = new NodeIO();
const kit = await io.read('public/models/yard.glb');
const bank = new Map();
for (const node of kit.getRoot().listNodes()) {
  const name = node.getName().split('__')[0];
  const primitives = bank.get(name) ?? [];
  primitives.push(...node.getMesh().listPrimitives());
  bank.set(name, primitives);
}
const W = 622,
  H = 474;
const l = new Vector3(-0.6, 0.88, -0.29).normalize(),
  r = new Vector3(0.79, 0.47, -0.84).normalize();
const transfer = Array.from({ length: 4096 }, (_, i) => {
  const c = i / 2048;
  return Math.round(255 * Math.min(1, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
});
function tint(n) {
  return transfer[Math.max(0, Math.min(4095, Math.floor(2048 * n)))];
}
function raster(prims, front) {
  const d = new Vector3(-0.72, 0.56, front ? 1 : -1).normalize();
  const u = new Vector3().crossVectors(new Vector3(0, 1, 0), d).normalize();
  const v = new Vector3().crossVectors(d, u);
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  const meshes = prims.map(prim => {
    const color = prim.getMaterial()?.getBaseColorFactor() || [1, 1, 1];
    const P = prim.getAttribute('POSITION').getArray(),
      N = prim.getAttribute('NORMAL').getArray();
    const verts = [];
    const pt = new Vector3(),
      normal = new Vector3();
    for (let j = 0; j < P.length; j += 3) {
      pt.fromArray(P, j);
      normal.fromArray(N, j).normalize();
      const x = pt.dot(u),
        y = -pt.dot(v),
        z = pt.dot(d);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      const diffuse =
        0.48 + 0.16 * normal.y + 0.62 * Math.max(0, normal.dot(l)) + 0.27 * Math.max(0, normal.dot(r));
      const rim = 0.14 * (1 - Math.abs(normal.dot(d))) ** 3;
      verts.push({ x, y, z, shade: diffuse, edge: rim });
    }
    return { verts, color, ids: prim.getIndices().getArray() };
  });
  const pixels = Buffer.alloc(W * H * 4),
    depth = new Float32Array(W * H).fill(-Infinity);
  const scale = Math.min((W * 0.91) / (maxX - minX), (H * 0.89) / (maxY - minY));
  for (const { verts, color, ids } of meshes) {
    for (const p of verts) {
      p.x = (p.x - (minX + maxX) / 2) * scale + W / 2;
      p.y = (p.y - (minY + maxY) / 2) * scale + H / 2;
    }
    for (let i = 0; i < ids.length; i += 3) {
      const a = verts[ids[i]],
        b = verts[ids[i + 1]],
        c = verts[ids[i + 2]];
      const dx = b.x - a.x,
        dy = b.y - a.y,
        ex = c.x - a.x,
        ey = c.y - a.y;
      const area = dx * ey - dy * ex;
      if (Math.abs(area) < 1e-8) continue;
      const lo = Math.ceil(Math.min(a.x, b.x, c.x)),
        hi = Math.floor(Math.max(a.x, b.x, c.x));
      const row = Math.ceil(Math.min(a.y, b.y, c.y)),
        end = Math.floor(Math.max(a.y, b.y, c.y));
      for (let y = row; y <= end; y++)
        for (let x = lo; x <= hi; x++) {
          const s = ((x - a.x) * ey - (y - a.y) * ex) / area,
            t = (dx * (y - a.y) - dy * (x - a.x)) / area,
            f = 1 - s - t;
          if (Math.min(f, s, t) < -1e-6) continue;
          const z = f * a.z + s * b.z + t * c.z,
            n = y * W + x;
          if (z <= depth[n]) continue;
          depth[n] = z;
          const lum = f * a.shade + s * b.shade + t * c.shade,
            edge = f * a.edge + s * b.edge + t * c.edge;
          for (let k = 0; k < 3; k++) pixels[n * 4 + k] = tint(lum * color[k] + edge);
          pixels[n * 4 + 3] = 255;
        }
    }
  }
  return sharp(pixels, { raw: { width: W, height: H, channels: 4 } }).resize(280, 216, {
    fit: 'contain',
    background: '#0000',
  });
}
mkdirSync('public/parts', { recursive: true });
const layout = [];
for (const [i, [id, prims]] of [...bank.entries()].entries()) {
  const thumb = await raster(prims, id === 'kiosk')
    .webp({ quality: 90, alphaQuality: 96 })
    .toBuffer();
  writeFileSync('public/parts/' + id + '.webp', thumb);
  const left = (i % 6) * 224,
    top = Math.floor(i / 6) * 200;
  layout.push({ input: await sharp(thumb).resize(204, 158).png().toBuffer(), left: left + 10, top: top + 7 });
  const badge =
    '<svg xmlns="http://www.w3.org/2000/svg" width="224" height="200">' +
    '<rect x="5" y="5" width="214" height="190" fill="none" rx="4" stroke="#506070" stroke-width="1"/>' +
    '<text x="16" y="181" font-family="monospace" font-size="13" font-weight="bold" fill="#dffc4f">' +
    String(i + 1).padStart(2, '0') +
    ' </text>' +
    '<text x="42" y="181" font-family="sans-serif" font-size="14" font-weight="bold" fill="#ffffff">' +
    id.toUpperCase() +
    '</text></svg>';
  layout.push({ input: Buffer.from(badge), left, top });
}
await sharp({
  create: { width: 6 * 224, height: Math.ceil(bank.size / 6) * 200, channels: 3, background: '#172639' },
})
  .composite(layout)
  .webp({ quality: 91 })
  .toFile('assets/generated/library.webp');
console.log('Rendered', bank.size, 'module thumbnails and model sheet.');
