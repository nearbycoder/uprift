import * as T from 'three/webgpu';
import type { Runner } from '../abi.ts';
const { sin, cos, min, max, abs } = Math;
const start = new T.Vector3(),
  target = new T.Vector3(),
  velocity = new T.Vector3(),
  offset = new T.Vector3(),
  tangent = new T.Vector3();
const up = new T.Vector3(0, 1, 0),
  wide = new T.Vector3(),
  base = new T.Color();
const count = 23;
const profiles = [
  // Length, half width, bias, stiffness. Two tied ends and the split coat tails.
  [0.98, 0.032, -1, 19],
  [0.59, 0.019, 0.28, 24],
  [0.402, 0.076, -0.24, 33],
  [0.334, 0.057, 0.21, 34],
  [0.29, 0.012, -0.49, 21],
];
function strip() {
  const pos = new Float32Array(count * 3 * 3 * profiles.length),
    colors = new Float32Array(pos.length);
  const tri: number[] = [];
  profiles.forEach((_, j) => {
    const s = j * count * 3;
    for (let k = 0; k < count - 1; k++)
      for (let d = 0; d < 2; d++) {
        const a = s + k * 3 + d;
        tri.push(a, a + 3, a + 1, a + 3, a + 4, a + 1);
      }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  g.setIndex(tri);
  return g;
}
export class Streamer {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  private chains = profiles.map(() => Array.from({ length: count }, () => new T.Vector3()));
  private prev = profiles.map(() => Array.from({ length: count }, () => new T.Vector3()));
  private time = 0;
  private knot = true;
  private initialized = false;
  constructor(root: T.Group, ghost: boolean) {
    const mat = new T.MeshStandardMaterial({
      side: T.DoubleSide,
      roughness: 0.61,
      transparent: ghost,
      opacity: ghost ? 0.36 : 1,
      vertexColors: true,
    });
    const mesh = (this.mesh = new T.Mesh(strip(), mat));
    mesh.name = 'Wind strips';
    mesh.frustumCulled = false;
    mesh.castShadow = !ghost;
    root.add(mesh);
  }
  tint(color: string, coat: string, tied: boolean) {
    this.knot = tied;
    const colors = this.mesh.geometry.getAttribute('color');
    profiles.forEach((_, j) => {
      base.set(j < 2 ? color : j === 4 ? '#202535' : coat);
      for (let k = 0; k < count; k++)
        for (let i = 0; i < 3; i++) {
          const c = (i === 0 ? 1.29 : i === 1 ? 1.014 : 0.82) * (0.976 + 0.09 * sin(0.7 * k + j));
          colors.setXYZ(j * count * 3 + k * 3 + i, base.r * c * 1.15, base.g * c * 1.13, base.b * c);
        }
    });
    colors.needsUpdate = true;
    this.mesh.material.emissive.set(color).multiplyScalar(0.079);
  }
  update(leader: T.Bone, torso: T.Object3D, frame: T.Object3D, r: Runner, dt: number, reset: boolean) {
    if (!this.mesh.visible) return;
    const pos = this.mesh.geometry.getAttribute('position');
    const motion = min(1, r.speed / 8.8 + abs(r.vy) * 0.03);
    const wind = 0.16 + motion * 0.84;
    const delta = min(0.05, dt);
    this.time = reset ? r.time : this.time + delta;
    const t = this.time;
    for (let j = 0; j < profiles.length; j++) {
      const [length, width, bias, stiffness] = profiles[j];
      const row = this.chains[j],
        last = this.prev[j];
      const belt = j >= 2;
      const len = length / (count - 1);
      if (belt) start.set(j === 4 ? -0.115 : -0.148, 0.062, 0.078);
      else {
        if (this.knot) start.set(-0.05, 0.122, 0.109);
        else start.set(-0.055, 0.044, 0.099);
        start.applyQuaternion(leader.quaternion).add(leader.position);
      }
      start
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
        .applyQuaternion(frame.quaternion)
        .add(frame.position);
      row[0].copy(start);
      // Integrate damped local inertia, then satisfy distance constraints
      // from the cloth pin out to the loose end. Reset on cuts and respawns.
      for (let i = 1; i < count; i++) {
        const a = i / (count - 1);
        const wave = sin(10 * a - t * (6 + 3 * wind) + j * 2.7);
        const strafe = belt ? -0.25 + 0.21 * bias : -0.627 + 0.126 * bias;
        const dx = strafe + 0.16 * wave + 0.11 * sin(t * 2.4 - 7 * a) + 0.59 * r.lean;
        const dy =
          -(belt ? 0.93 : 0.772) * (1 - wind) +
          0.24 * wave -
          0.018 * max(-23, min(14, r.vy)) +
          (belt ? 0 : 0.14);
        const dz = (belt ? 0.36 : 0.42) + wind * 0.73 - 0.11 * wave;
        target
          .set(dx, dy, dz)
          .normalize()
          .multiplyScalar(len)
          .add(row[i - 1]);
        const p = row[i],
          q = last[i];
        if (reset || !this.initialized) {
          p.copy(target);
          q.copy(p);
        } else {
          velocity
            .subVectors(p, q)
            .multiplyScalar(Math.exp(-delta * 13))
            .clampLength(0, len * 0.63);
          q.copy(p);
          p.add(velocity);
          p.lerp(target, 1 - Math.exp(-delta * (stiffness + 11 * (1 - a))));
          offset.subVectors(p, row[i - 1]);
          p.copy(row[i - 1]).addScaledVector(offset.normalize(), len);
        }
      }
      for (let i = 0; i < count; i++) {
        const a = i / (count - 1);
        tangent.subVectors(row[min(count - 1, i + 1)], row[max(0, i - 1)]).normalize();
        wide.crossVectors(tangent, up).normalize();
        const phi = (belt ? 0.6 : 1.27) + sin(a * 8.32 - 4 * t + j * 2.21) * (belt ? 0.35 : 0.78);
        wide.applyAxisAngle(tangent, phi);
        const w = width * (1 - (belt ? 0.53 : 0.44) * a) * (i === count - 1 ? 0.63 : 1);
        for (let k = 0; k < 3; k++) {
          offset.copy(row[i]).addScaledVector(wide, w * (k - 1));
          if (k === 1) offset.y += width * 0.155;
          if (i === count - 1 && k !== 0) offset.addScaledVector(tangent, (k === 2 ? 1 : -1) * w);
          pos.setXYZ(3 * (j * count + i) + k, offset.x, offset.y, offset.z);
        }
      }
    }
    this.initialized = true;
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
