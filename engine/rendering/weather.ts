import * as T from 'three/webgpu';
import { KIND, type Body, type Runner } from '../abi.ts';
import { random, v, isSolid } from './batch.ts';
const { PI, sin, cos, min, max, abs } = Math;
const up = v(0, 1, 0),
  normal = v(0, 1, 0);
function spot() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.38, '#ffffffaa');
  g.addColorStop(0.76, '#ffffff29');
  g.addColorStop(1, '#ffffff00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}

export class Weather {
  private rain: T.LineSegments<T.BufferGeometry, T.LineBasicMaterial>;
  private motes: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private dummy = new T.Object3D();
  private shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private texture = spot();
  private seeds: Float32Array;
  private count: number;
  private halo: T.InstancedMesh;
  private sparks: T.InstancedMesh;
  private last = -1;
  private birth = -100;
  private landing = v(0, 0, 0);
  private power = 0;
  lightning = true;
  disabled = false;
  constructor(scene: T.Scene, quality: number) {
    this.count = [78, 210, 320][quality];
    const rand = random(737);
    this.seeds = Float32Array.from({ length: this.count * 4 }, rand);
    const g = new T.BufferGeometry();
    g.setAttribute(
      'position',
      new T.BufferAttribute(new Float32Array(this.count * 6), 3).setUsage(T.DynamicDrawUsage),
    );
    this.rain = new T.LineSegments(
      g,
      new T.LineBasicMaterial({ transparent: true, opacity: 0.45, color: '#c0eeff', depthWrite: false }),
    );
    this.rain.frustumCulled = false;
    this.motes = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.5, 0),
      new T.MeshBasicMaterial({ color: '#fff6da' }),
      this.count,
    );
    this.motes.frustumCulled = false;
    this.shadow = new T.Mesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({
        transparent: true,
        map: this.texture,
        color: '#182432',
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    this.shadow.geometry.rotateX(-PI / 2);
    this.shadow.renderOrder = 4;
    this.halo = new T.InstancedMesh(
      new T.PlaneGeometry(),
      new T.MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        color: new T.Color(0.73, 1.44, 1.62),
        opacity: 0.4,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
      40,
    );
    this.sparks = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.5, 0),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.73, depthWrite: false, color: '#e2eeef' }),
      20,
    );
    this.halo.frustumCulled = false;
    this.sparks.frustumCulled = false;
    scene.add(this.motes, this.rain, this.shadow, this.halo, this.sparks);
  }
  private shade(r: Runner, bodies: Body[]) {
    let floor = -Infinity,
      support: Body | undefined;
    for (const b of bodies) {
      if (!isSolid(b) || b.y < r.y - 12.3 || b.y > r.y + 2.9) continue;
      const dx = r.x - b.x,
        dz = r.z - b.z;
      const x = dx * b.cos_y - dz * b.sin_y,
        z = dx * b.sin_y + dz * b.cos_y;
      if (abs(x) > b.w / 2 + 0.035 || abs(z) > b.d / 2 + 0.035) continue;
      const h = b.y + x * b.slope_x + z * b.slope_z;
      if (h > floor && h < r.y + 0.24) {
        floor = h;
        support = b;
      }
    }
    const s = this.shadow;
    s.visible = !!support;
    if (!support) return;
    const gap = max(0, r.y - floor);
    const w = min(1.08 + gap * 0.055, support.w + 0.32);
    s.material.opacity = 0.58 / (1 + gap * 0.49);
    s.scale.set(w, 1, w * 0.8);
    const { slope_x: x, slope_z: z, sin_y: si, cos_y: c } = support;
    normal.set(-x * c - z * si, 1, -z * c + x * si).normalize();
    s.quaternion.setFromUnitVectors(up, normal);
    s.position.set(r.x, floor + 0.068, r.z);
  }
  update(r: Runner, bodies: Body[], camera: T.PerspectiveCamera, zone: number, downpour: number) {
    const t = r.time;
    this.shade(r, bodies);
    const rain = downpour >= 0 && (zone === 6 || downpour >= 0.8) && !this.disabled;
    this.motes.visible = !this.disabled && !rain;
    this.rain.visible = !this.disabled && (rain || r.vy < -16);
    const seeds = this.seeds;
    const at = this.dummy,
      verts = this.rain.geometry.getAttribute('position');
    const collection = zone === 4 || zone === 8,
      pink = zone === 8;
    const lum = zone === 7 || zone === 3 || zone === 9;
    this.motes.material.color.set(
      pink ? '#ff91a4' : zone === 4 ? '#abdb52' : zone === 3 ? '#ff9f48' : lum ? '#82e5ff' : '#fff3d2',
    );
    const n = this.disabled
      ? 0
      : this.rain.visible
        ? this.count
        : Math.round(this.count * (collection ? 0.73 : 0.41));
    this.motes.count = n;
    this.rain.geometry.setDrawRange(0, n * 2);
    const loop = (v: number, len: number) => v - len * Math.floor(v / len + 0.5);
    for (let i = 0; i < n; i++) {
      const a = seeds[i * 4],
        b = seeds[i * 4 + 1],
        c = seeds[i * 4 + 2],
        d = seeds[i * 4 + 3];
      const x = r.x + loop(a * 38 + (rain ? -3.4 : 0.42) * t - r.x, 38);
      const z = r.z + loop(c * 38 + sin(t * 0.47 + a * 42) - r.z, 38);
      const y = r.y + loop(b * 23 + t * (rain ? -23 : lum ? 0.71 : -0.55) - r.y + cos(t + b * 52) * 0.53, 23);
      if (this.rain.visible) {
        verts.setXYZ(i * 2, x, y, z);
        verts.setXYZ(i * 2 + 1, x + (rain ? 0.104 : 0), y + (rain ? 0.66 : 1.8) * (d + 0.2), z);
      } else {
        at.position.set(x, y, z);
        at.rotation.set(b * 8 + t, c * 15 + t * 0.7, d * 8 + t * 1.73);
        const s = (collection ? 0.133 : 0.048) * (d + 0.46);
        at.scale.set(s, s * 0.53, s * 0.28);
        at.updateMatrix();
        this.motes.setMatrixAt(i, at.matrix);
      }
    }
    if (this.rain.visible) verts.needsUpdate = true;
    if (this.motes.visible) this.motes.instanceMatrix.needsUpdate = true;
    if (this.last !== r.serial && r.land_time < 0.1 && r.impact > 6) {
      this.landing.set(r.x, r.y, r.z);
      this.birth = t;
      this.power = min(1, r.impact / 18);
    }
    this.last = r.serial;
    const age = t - this.birth;
    this.sparks.visible = !this.disabled && age >= 0 && age < 0.46;
    if (this.sparks.visible) {
      for (let i = 0; i < 20; i++) {
        const a = i * 2.4,
          s = 0.082 * (1 - age * 2) * this.power,
          rad = (1.13 + seeds[i]) * age;
        at.scale.set(s * 1.47, s, s);
        at.position.set(
          this.landing.x + rad * cos(a),
          this.landing.y + age * (2.6 + seeds[i + 10] - age * 7.3),
          this.landing.z + rad * sin(a),
        );
        at.updateMatrix();
        this.sparks.setMatrixAt(i, at.matrix);
      }
      this.sparks.instanceMatrix.needsUpdate = true;
    }
    let k = 0;
    for (const b of bodies) {
      if (k >= 40 || (b.kind !== KIND.FAN && b.kind !== KIND.GOAL && b.kind !== KIND.KEY)) continue;
      if (abs(r.y - b.y) > 36) continue;
      at.rotation.copy(camera.rotation);
      at.scale.setScalar(1.14 + 0.12 * sin(3 * t));
      at.position.set(b.x, b.y + 0.45 + 0.21 * sin(2 * t), b.z);
      at.updateMatrix();
      this.halo.setMatrixAt(k++, at.matrix);
    }
    this.halo.count = k;
    this.halo.instanceMatrix.needsUpdate = true;
    const phase = t % 13.4;
    return rain && this.lightning
      ? 0.38 * Math.exp(-Math.pow((phase - 5.36) * 15, 2)) +
          0.15 * Math.exp(-Math.pow((phase - 5.67) * 21, 2))
      : 0;
  }
  dispose() {
    this.texture.dispose();
    for (const obj of [this.sparks, this.shadow, this.halo, this.motes, this.rain]) {
      obj.geometry.dispose();
      (obj.material as T.Material).dispose();
      obj.removeFromParent();
      if (obj instanceof T.InstancedMesh) obj.dispose();
    }
  }
}
