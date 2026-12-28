// All export pivots are in joint space. Assemble the visible pieces once on a
// shared bind skeleton. This gives both halves of a seam the same skin weights
// where the two meet, while keeping hard fittings on a single joint.
import * as T from 'three/webgpu';
import type { Library } from '../rendering/library.ts';
import type { Outfit } from './rig.ts';

const rest: Record<string, [number, number, number]> = {
  hips: [0, 0, 0],
  chest: [0, 0, 0],
  head: [0, 0.658, -0.018],
  hat: [0, 0.658, -0.018],
  eyes: [0, 0.656, -0.018],
  tail: [0, 0.777, 0.076],
  brows: [0, 0.678, -0.018],
};
for (const side of ['L', 'R']) {
  const s = side === 'L' ? -1 : 1;
  rest['arm' + side] = [s * 0.194, 0.42, 0];
  rest['fore' + side] = [s * 0.194, 0.119, 0];
  rest['hand' + side] = [s * 0.194, -0.15, 0];
  rest['thigh' + side] = [s * 0.097, 0, 0];
  rest['shin' + side] = [s * 0.097, -0.432, 0];
  rest['shoe' + side] = [s * 0.097, -0.841, 0];
  rest['finger' + side] = [s * 0.194, -0.246, 0];
}
const keys = Object.keys(rest);
const joints = Object.fromEntries(keys.map((k, i) => [k, i]));
const eyeParts = new Set(['whites', 'lashes', 'iris', 'spark']);
const hairParts = new Set(['hair', 'knot', 'strand', 'locks', 'duo', 'braids', 'fringe', 'curls']);
const bright = new Set(['spark', 'badge', 'tag', 'led']);
const tailoring = new Set([
  'shell',
  'hood',
  'cargo',
  'harness',
  'rib',
  'pocket',
  'flap',
  'webbing',
  'pack',
  'lining',
  'shirt',
  'shoes',
  'stripes',
]);
// Jaw width, cheek fullness, eye openness, brow rise (mm), smile,
// nose projection and mouth width. Deform all overlays together so the
// lashes and catch lights stay in their sockets through a blink.
const faces = [
  [0.04, -0.06, 1, 0.6, 0.68, 0.69, 1.02],
  [0.88, 0.05, 0.85, -0.6, 0.21, 1.21, 1.18],
  [0.18, 0.68, 1.19, 1.5, 0.94, 0.75, 0.99],
  [0.55, 0.39, 0.92, 2.4, 1.15, 0.91, 1.21],
  [-0.21, 0.37, 1.06, 1.1, 0.16, 1.15, 0.96],
  [0.63, -0.68, 0.86, -0.26, 0.59, 1.29, 1.12],
  [-0.02, -0.41, 1.07, 1.8, 0.37, 0.93, 0.97],
  [0.23, 0.54, 1.01, -0.6, 0.49, 1.05, 1.04],
  [-0.08, 0.19, 0.92, 2.7, 1.05, 0.78, 0.93],
  [1.13, -0.26, 0.79, -1.4, 0.25, 1.28, 1.26],
];
const rough: Record<string, number> = {
  iris: 0.25,
  lens: 0.26,
  whites: 0.4,
  hair: 0.51,
  brows: 0.75,
  skin: 0.71,
  tag: 0.38,
  led: 0.31,
  badge: 0.48,
  pack: 0.57,
  webbing: 0.52,
  sole: 0.68,
  gloves: 0.58,
  hood: 0.59,
  shell: 0.57,
  zip: 0.38,
};
const { min, max, abs, exp, sin, cos } = Math;
const f = (x: number) => {
  x = min(1, max(0, x));
  return x * x * (3 - 2 * x);
};
const sq = (x: number) => x * x;
const v = new T.Vector3();
const tint = new T.Color();
const identity = new T.Matrix4();

function weight(key: string, slot: string, x: number, y: number, z: number) {
  const side = key.slice(-1),
    which = key.slice(0, -1),
    s = side === 'L' ? -1 : 1;
  let parent = key;
  let blend = 0;
  if (key === 'head') {
    if (eyeParts.has(slot)) {
      blend = 1;
      parent = 'eyes';
    }
    if (slot === 'brows') {
      blend = 1;
      parent = 'brows';
    }
    if (slot === 'knot' || slot === 'locks') {
      parent = 'tail';
      blend = f((z + y - 0.19) / 0.086);
    }
  } else if (which === 'hand') {
    if (slot === 'skin' && z > -0.059) {
      parent = 'finger' + side;
      blend = f((-y - 0.097) / 0.036);
    } else if (y > -0.03) {
      parent = 'fore' + side;
      blend = 0.36 * f((y + 0.03) / 0.031);
    }
  } else if (which === 'arm') {
    if (y < -0.19) {
      parent = 'fore' + side;
      blend = 0.45 * f((-y - 0.194) / 0.13);
    } else {
      parent = 'chest';
      blend = 0.65 * f((y + 0.082) / 0.134) * f((0.082 - x * s) / 0.13);
    }
  } else if (which === 'fore') {
    if (y > -0.088) {
      parent = 'arm' + side;
      blend = 0.52 * f((y + 0.088) / 0.111);
    } else {
      parent = 'hand' + side;
      blend = 0.27 * f((-y - 0.222) / 0.056);
    }
  } else if (which === 'thigh' && slot === 'cargo') {
    if (y < -0.264) {
      parent = 'shin' + side;
      blend = 0.47 * f((-y - 0.321) / 0.14);
    } else {
      parent = 'hips';
      blend = 0.9 * f((y + 0.138) / 0.163);
    }
  } else if (which === 'shin') {
    if (y > -0.14) {
      parent = 'thigh' + side;
      blend = 0.55 * f((y + 0.103) / 0.125);
    } else {
      parent = 'shoe' + side;
      blend = 0.29 * f((-y - 0.349) / 0.068);
    }
  } else if (key === 'chest') {
    if (slot === 'shell') {
      if (y > 0.254) {
        parent = x < 0 ? 'armL' : 'armR';
        blend = 0.47 * f((abs(x) - 0.125) / 0.1) * f((y - 0.26) / 0.146);
      } else {
        parent = 'hips';
        blend = 0.92 * f((0.267 - y) / 0.26);
      }
    } else if (['zip', 'lining', 'shirt'].includes(slot)) {
      parent = 'hips';
      blend = 0.92 * f((0.267 - y) / 0.26);
    } else if (slot === 'skin') {
      parent = 'head';
      blend = 0.81 * f((y - 0.478) / 0.144);
    }
  } else if (key === 'hips' && slot === 'cargo') {
    parent = x < 0 ? 'thighL' : 'thighR';
    blend = 0.57 * f((0.02 - y) / 0.14) * f(abs(x) / 0.086);
  }
  return [joints[parent], blend];
}

function dye(
  outfit: Outfit,
  key: string,
  slot: string,
  src: T.Color,
  x: number,
  y: number,
  z: number,
  occ: number,
) {
  const isHead = key === 'head';
  const hair = hairParts.has(slot),
    fabric = tailoring.has(slot);
  const paint = tint.copy(src);
  const side = key.endsWith('L') ? -1 : 1;
  if (slot === 'skin') {
    if (isHead && z < -0.048) {
      const rouge =
        exp(-sq((abs(x) - 0.048) / 0.029) - sq((y + 0.027) / 0.017)) +
        0.68 * exp(-sq(x / 0.013) - sq((y + 0.033) / 0.014));
      const lip = exp(-sq(x / 0.0225) - sq((y + 0.059) / 0.0067));
      const eye = exp(-sq((abs(x) - 0.035) / 0.022) - sq((y - 0.009) / 0.012));
      paint.r *= 1.17 + 0.079 * rouge;
      paint.g *= 1.04 - 0.209 * rouge - 0.66 * lip;
      paint.b *= 1.04 - 0.14 * rouge - 0.24 * lip;
      paint.multiplyScalar(1 - 0.22 * eye);
    } else if (key === 'chest') paint.multiplyScalar(0.76);
  } else if (hair) {
    const a = Math.atan2(x, z - 0.017);
    const glow =
      0.96 + 0.146 * sin(a * 15 + y * 16) + 0.11 * sin(21 * a - 31 * y) + 0.27 * f((y + 0.02) / 0.163);
    paint.multiplyScalar(glow);
  } else if (fabric) {
    const tone =
      0.982 + 0.051 * sin(156 * x * side + 141 * y - 119 * z) + 0.027 * cos(y * 486 + 207 * z + 292 * x);
    paint.multiplyScalar(tone);
    if (['cargo', 'flap', 'pocket', 'pack'].includes(slot)) paint.multiplyScalar(1.3);
    if (slot === 'shell' || slot === 'hood' || slot === 'lining') paint.multiplyScalar(1.17);
    if (key === 'chest' && slot === 'shell') {
      // Softer ambient shadow below the folded hood and behind the backpack.
      const hood = f((z - 0.038) / 0.09) * f((y - 0.275) / 0.074);
      const back = outfit.hide?.includes('pack') ? 0 : f((z - 0.046) / 0.08) * f((0.175 - abs(x)) / 0.055);
      paint.multiplyScalar(1 - 0.29 * max(hood, back));
    }
  } else if (slot === 'iris') paint.multiplyScalar(0.72 + 2.13 * f((0.007 - y) / 0.017));
  return paint.multiplyScalar(occ);
}

export class Skin {
  readonly bones: Record<string, T.Bone> = {};
  readonly skeleton: T.Skeleton;
  readonly body: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardNodeMaterial>;
  private library: Library;
  constructor(
    library: Library,
    root: T.Group,
    frame: T.Group,
    spine: T.Group,
    material: T.MeshStandardNodeMaterial,
    ghost: boolean,
  ) {
    this.library = library;
    const bones = this.bones;
    for (const name of keys) {
      const b = (bones[name] = new T.Bone());
      b.name = name;
      if (['head', 'chest', 'hat'].includes(name)) spine.add(b);
      else if (['tail', 'eyes', 'brows'].includes(name)) {
        bones.head.add(b);
        const [x, y, z] = rest[name];
        b.position.set(x, y - 0.658, z + 0.018);
      } else if (name.startsWith('finger')) {
        bones['hand' + name.slice(-1)].add(b);
        b.position.y = -0.096;
      } else frame.add(b);
    }
    this.skeleton = new T.Skeleton(
      Object.values(bones),
      keys.map(n => {
        const [x, y, z] = rest[n];
        return new T.Matrix4().makeTranslation(-x, -y, -z);
      }),
    );
    const body = (this.body = new T.SkinnedMesh(new T.BufferGeometry(), material));
    body.name = 'Courier';
    body.castShadow = !ghost;
    body.receiveShadow = !ghost;
    body.frustumCulled = false;
    body.bind(this.skeleton, identity);
    root.add(body);
  }
  dress(outfit: Outfit) {
    const all = [];
    let count = 0,
      indices = 0;
    const hide = new Set(outfit.hide || []);
    for (const key of keys) {
      if (key === 'hat' && !outfit.hat) continue;
      const slots = this.library.list.get(key) ?? [];
      for (const part of slots) {
        if (hide.has(part.slot)) continue;
        all.push(part);
        count += part.geometry.attributes.position.count;
        indices += part.geometry.index!.count;
      }
    }
    const positions = new Float32Array(count * 3),
      normals = new Float32Array(count * 3),
      colors = new Float32Array(count * 3),
      finish = new Float32Array(count * 3);
    const skinIndices = new Uint16Array(count * 4),
      weights = new Float32Array(count * 4);
    const triangles = count > 65534 ? new Uint32Array(indices) : new Uint16Array(indices);
    let head = 0,
      index = 0;
    for (const { name: key, slot, color, geometry: g } of all) {
      const paint = outfit.colors[slot] ? new T.Color(outfit.colors[slot]) : color;
      const [dx, dy, dz] = rest[key];
      const id = joints[key];
      const type =
        slot === 'skin' ? 1 : slot === 'spark' ? 4 : bright.has(slot) ? 3 : hairParts.has(slot) ? 2 : 0;
      const surface = rough[slot] ?? 0.71;
      const p = g.attributes.position,
        n = g.attributes.normal,
        ao = g.attributes.color;
      const skin = key === 'head' && slot === 'skin';
      const [jaw, cheek, openness, arch, smile, nose, mouth] = faces[outfit.identity ?? 0] ?? faces[0];
      const cap = (outfit.hat ?? 0) > 0 && outfit.hat !== 4;
      const tuck = key === 'head' && (slot === 'hair' || slot === 'strand') && !!outfit.hat;
      const width = outfit.build ?? 1;
      const xscale =
        key === 'chest'
          ? width
          : key === 'hips'
            ? 1 + (width - 1) * 0.55
            : key.startsWith('arm') || key.startsWith('fore')
              ? width
              : key.startsWith('thigh') || key.startsWith('shin')
                ? 1 + (width - 1) * 0.47
                : 1;
      const zscale = key === 'chest' || key === 'hips' || key.startsWith('arm') ? 1 + (width - 1) * 0.45 : 1;
      for (let i = 0; i < g.index!.count; i++) triangles[index++] = g.index!.getX(i) + head;
      for (let j = 0; j < p.count; j++) {
        const k = head * 3,
          b = head * 4;
        let y = p.getY(j),
          z = p.getZ(j) * zscale,
          x = p.getX(j) * xscale;
        if (tuck) {
          const h = cap ? f((y - 0.009) / 0.039) : f((y - 0.02) / 0.024) * f((0.092 - y) / 0.023);
          x *= 1 - 0.14 * h;
          z *= 1 - 0.23 * h;
          if (cap) y *= 1 - 0.17 * h;
        } else if (skin) {
          x *= 1 + jaw * 0.194 * f((-y - 0.025) / 0.061) + cheek * 0.072 * exp(-sq((y + 0.03) / 0.028));
          if (z < -0.049) {
            z -= 0.015 * (nose - 1) * exp(-sq(x / 0.011) - sq((y + 0.028) / 0.017));
            z -= 0.006 * cheek * exp(-sq((abs(x) - 0.05) / 0.032) - sq((y + 0.032) / 0.027));
            y += 0.0031 * smile * f(abs(x) / 0.023) * exp(-sq((y + 0.06) / 0.013));
          }
        } else if (slot === 'brows') {
          y += arch * 0.001 + 0.09 * (jaw - 0.37) * (0.032 - abs(x));
        } else if (eyeParts.has(slot)) {
          y = (y + 0.0018) * openness - 0.0018;
        } else if (slot === 'lips') {
          x *= mouth;
          z -= 0.0018;
          y += 0.0045 * smile * f(abs(x) / 0.023);
        } else if (slot === 'nostril') {
          z += 0.0035 * (1 - nose);
        }
        const [other, portion] = weight(key, slot, x, y, z);
        positions[k] = x + dx;
        positions[k + 1] = y + dy;
        positions[k + 2] = z + dz;
        v.fromBufferAttribute(n, j).normalize().toArray(normals, k);
        const shade = ao ? ao.getX(j) : 1;
        dye(outfit, key, slot, paint, x, y, z, shade).toArray(colors, k);
        finish[k] = surface;
        finish[k + 1] = type;
        finish[k + 2] = shade;
        skinIndices[b] = id;
        skinIndices[b + 1] = other;
        weights[b] = 1 - portion;
        weights[b + 1] = portion;
        head++;
      }
    }
    const g = new T.BufferGeometry();
    const attrs = {
      position: positions,
      normal: normals,
      color: colors,
      finish,
      skinWeight: weights,
      skinIndex: skinIndices,
    };
    for (const [name, a] of Object.entries(attrs))
      g.setAttribute(name, new T.BufferAttribute(a, name.startsWith('skin') ? 4 : 3));
    g.setIndex(new T.BufferAttribute(triangles, 1));
    this.body.geometry.dispose();
    this.body.geometry = g;
  }
  dispose() {
    this.skeleton.dispose();
    this.body.geometry.dispose();
    this.body.removeFromParent();
  }
}
