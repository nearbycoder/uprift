// Bake soft, local cavity shadows into the Bloodshot parts before LOD
// reduction. A joint-local BVH keeps the result valid as the player bends.
// Optional hats, hair and bag add-ons receive shadows without casting a
// permanent silhouette on alternative outfits.
const { min, max, abs, hypot, sqrt, cos, sin } = Math;
const options = new Set([
  'visor',
  'bill',
  'label',
  'embroidery',
  'brim',
  'halo',
  'bands',
  'knotband',
  'rigger',
  'safety',
  'coil',
  'apron',
  'bib',
  'seedbags',
  'flaps',
  'seedling',
  'fruit',
  'paint',
  'caps',
  'paintbelt',
  'specks',
  'radio',
  'signal',
  'mic',
  'specs',
  'hinge',
  'mantle',
  'hem',
  'scarf',
  'satchel',
  'cover',
  'piping',
  'clasp',
  'bells',
  'wrap',
  'locks',
  'knot',
  'duo',
  'curls',
  'braids',
  'fringe',
  'tie',
  'canister',
  'post',
  'band',
  'wool',
  'bucket',
  'cap',
  'pack',
  'badge',
  'webbing',
  'thread',
  'harness',
  'rib',
]);
const crisp = new Set([
  'whites',
  'lashes',
  'iris',
  'spark',
  'lens',
  'badge',
  'tag',
  'led',
  'nostril',
  'lips',
  'brows',
]);
const pairs = 24;
function tree(data) {
  const lo = [1e4, 1e4, 1e4],
    hi = [-1e4, -1e4, -1e4];
  for (const t of data)
    for (let a = 0; a < 3; a++) {
      lo[a] = min(lo[a], t[a], t[a] + t[a + 3], t[a] + t[a + 6]);
      hi[a] = max(hi[a], t[a], t[a] + t[a + 3], t[a] + t[a + 6]);
    }
  const b = { x: lo[0], y: lo[1], z: lo[2], X: hi[0], Y: hi[1], Z: hi[2] };
  if (data.length < 9) return { ...b, data };
  const span = hi.map((u, i) => u - lo[i]);
  const axis = span.indexOf(max(...span)) + 9;
  data.sort((a, c) => a[axis] - c[axis]);
  const k = data.length >> 1;
  return { ...b, first: tree(data.slice(0, k)), last: tree(data.slice(k)) };
}
function hit(b, x, y, z, u, v, w, a, c, d, q) {
  const tx = (b.x - x) * a,
    bx = (b.X - x) * a,
    ty = (b.y - y) * c,
    by = (b.Y - y) * c,
    tz = (b.z - z) * d,
    bz = (b.Z - z) * d;
  if (max(min(tx, bx), min(ty, by), min(tz, bz), 0) > min(max(tx, bx), max(ty, by), max(tz, bz), q)) return q;
  if (b.data) {
    for (const t of b.data) {
      const px = v * t[8] - w * t[7],
        py = w * t[6] - u * t[8],
        pz = u * t[7] - v * t[6];
      const det = t[3] * px + t[4] * py + t[5] * pz;
      if (abs(det) < 1e-11) continue;
      const sx = x - t[0],
        sy = y - t[1],
        sz = z - t[2];
      const s = (sx * px + sy * py + sz * pz) / det;
      if (s < 0 || s > 1) continue;
      const k = sy * t[5] - sz * t[4],
        l = sz * t[3] - sx * t[5],
        m = sx * t[4] - sy * t[3];
      const f = (u * k + v * l + w * m) / det;
      if (f < 0 || s + f > 1) continue;
      const r = (t[6] * k + t[7] * l + t[8] * m) / det;
      if (r > 0.0001 && r < q) q = r;
    }
    return q;
  }
  return hit(b.last, x, y, z, u, v, w, a, c, d, hit(b.first, x, y, z, u, v, w, a, c, d, q));
}
function basis(x, y, z) {
  const inv = abs(y) > 0.92 ? 1 / hypot(x, y) : 1 / hypot(x, z);
  return abs(y) > 0.92 ? [y * inv, -x * inv, 0] : [z * inv, 0, -x * inv];
}
const kernel = Array.from({ length: pairs }, (_, i) => {
  const s = (i + 0.5) / pairs,
    t = 2.399963229728653 * i;
  return [cos(t) * sqrt(s), sin(t) * sqrt(s), sqrt(1 - s)];
});
function shade(mesh, acc, slot, group) {
  const xyz = mesh.getAttribute('POSITION').getArray(),
    n = mesh.getAttribute('NORMAL').getArray();
  const colors = new Uint8Array(xyz.length);
  const strength = slot === 'skin' ? 0.27 : slot === 'hair' || slot === 'strand' ? 0.41 : 0.68;
  const ray = group === 'head' ? 0.045 : 0.085;
  for (let i = 0; i < xyz.length; i += 3) {
    const nx = n[i],
      ny = n[i + 1],
      nz = n[i + 2];
    const [ax, ay, az] = basis(nx, ny, nz);
    const bx = ny * az - nz * ay,
      by = nz * ax - nx * az,
      bz = nx * ay - ny * ax;
    const x = xyz[i] + nx * 0.001,
      y = xyz[i + 1] + ny * 0.001,
      z = xyz[i + 2] + nz * 0.001;
    let sum = 0;
    if (!crisp.has(slot) && Number.isFinite(ax)) {
      for (let k = 0; k < kernel.length; k++) {
        const p = kernel[k];
        const u = ax * p[0] + bx * p[1] + nx * p[2],
          v = ay * p[0] + by * p[1] + ny * p[2],
          w = az * p[0] + bz * p[1] + nz * p[2];
        const t = hit(acc, x, y, z, u, v, w, 1 / (u || 1e-12), 1 / (v || 1e-12), 1 / (w || 1e-12), ray);
        sum += 1 - t / ray;
      }
    }
    const value = Math.round(255 * (1 - strength * min(1, (sum / kernel.length) * 1.39)));
    colors[i] = colors[i + 1] = colors[i + 2] = value;
  }
  return colors;
}
export function occlusion(doc) {
  const groups = new Map();
  for (const node of doc.getRoot().listNodes()) {
    const [name, slot] = node.getName().split('__');
    const g = groups.get(name) ?? { parts: [], data: [] };
    groups.set(name, g);
    for (const mesh of node.getMesh().listPrimitives()) {
      g.parts.push({ mesh, slot });
      if (options.has(slot)) continue;
      const p = mesh.getAttribute('POSITION').getArray(),
        ids = mesh.getIndices().getArray();
      for (let j = 0; j < ids.length; j += 3) {
        const a = ids[j] * 3,
          b = ids[j + 1] * 3,
          c = ids[j + 2] * 3;
        const x = p[a],
          y = p[a + 1],
          z = p[a + 2];
        g.data.push([
          x,
          y,
          z,
          p[b] - x,
          p[b + 1] - y,
          p[b + 2] - z,
          p[c] - x,
          p[c + 1] - y,
          p[c + 2] - z,
          x + p[b] + p[c],
          y + p[b + 1] + p[c + 1],
          z + p[b + 2] + p[c + 2],
        ]);
      }
    }
  }
  const buffer = doc.getRoot().listBuffers()[0];
  for (const [group, { parts, data }] of groups) {
    const acc = tree(data);
    for (const { mesh, slot } of parts) {
      const a = doc
        .createAccessor()
        .setBuffer(buffer)
        .setType('VEC3')
        .setNormalized(true)
        .setArray(shade(mesh, acc, slot, group));
      mesh.setAttribute('COLOR_0', a);
    }
  }
}
