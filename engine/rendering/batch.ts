import { concrete, leafMaterial, type Paving } from '../../shaders/materials.ts';
import * as T from 'three/webgpu';
import { printKit } from './decals.ts';
import type { Library, Palette } from './library.ts';
import { KIND, STATE, MOTION, type Runner, type Body } from '../abi.ts';

export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export function random(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

const tmp = new T.Object3D();
const quat = new T.Quaternion(),
  aim = new T.Vector3(),
  axis = v(0, 1, 0);
const unit = new T.Matrix4();
const origin = new T.Vector3(),
  size = new T.Vector3();
export function transform(b: Body, mat: T.Matrix4, alpha = 1) {
  const lag = b.motion === MOTION.BELT ? 0 : 1 - alpha;
  const c = lag && b.da ? Math.cos(b.yaw - lag * b.da) : b.cos_y,
    s = lag && b.da ? Math.sin(b.yaw - lag * b.da) : b.sin_y;
  mat.set(
    c,
    0,
    s,
    b.x - lag * b.dx,
    b.slope_x,
    1,
    b.slope_z,
    b.y - lag * b.dy,
    -s,
    0,
    c,
    b.z - lag * b.dz,
    0,
    0,
    0,
    1,
  );
  if (b.off) mat.elements[13] = -1e6;
  return mat;
}

export function orientMark(mat: T.Matrix4, next: Body) {
  const e = mat.elements;
  const yaw = Math.atan2(e[12] - next.x, e[14] - next.z),
    c = Math.cos(yaw),
    s = Math.sin(yaw);
  e[0] = e[10] = c;
  e[2] = -s;
  e[8] = s;
}

// The local rope is modelled along -Y. A moving grip drives the whole
// assembly about the eyelet. On release keep its angular velocity and
// let it settle smoothly. This is presentation-only pendulum motion.
const down = v(0, -1, 0),
  swingMatrix = new T.Matrix4(),
  anchor = v(0, 0, 0);
export class RopeMotion {
  private time = -Infinity;
  private fx = 0;
  private fz = -1;
  private theta = 0;
  private omega = 0;
  move(mat: T.Matrix4, b: Body, r: Runner) {
    const age = r.time - this.time;
    if (r.grabbed === b.id) {
      if (r.mode !== STATE.SWING) {
        this.time = -Infinity;
        return;
      }
      this.fx = r.fx;
      this.fz = r.fz;
      this.theta = r.theta;
      this.omega = r.omega;
      this.time = r.time;
    } else if (age < 0 || age > 3.6) return;
    const t = r.time - this.time;
    const w = Math.sqrt(22 / Math.max(0.4, b.h * 0.68)),
      damp = 1.83;
    const a =
      (this.theta * Math.cos(w * t) + ((this.omega + damp * this.theta) * Math.sin(w * t)) / w) *
      Math.exp(-damp * t);
    const sin = Math.sin(a);
    aim.set(this.fx * sin, -Math.cos(a), this.fz * sin).normalize();
    quat.setFromUnitVectors(down, aim);
    anchor.setFromMatrixPosition(mat);
    mat.setPosition(0, 0, 0).premultiply(swingMatrix.makeRotationFromQuaternion(quat)).setPosition(anchor);
  }
}

type Instance = { local: T.Matrix4; root?: Body; bodyId: number; shade: T.Color; bearing?: Body };
type Bin = { geometry: T.BufferGeometry; material: T.Material; items: Instance[]; mesh?: T.InstancedMesh };
type Driver = { mesh: T.InstancedMesh; index: number; body: Body; local: T.Matrix4; bearing?: Body };

function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  draw(context);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  return tex;
}

function materialMap() {
  const noise = random(2722);
  return texture(512, 512, ctx => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 13500; j++) {
      ctx.fillStyle = 'rgba(42,48,57,' + noise() * 0.105 + ')';
      ctx.fillRect(noise() * 512, noise() * 512, noise() * 3, noise() * 3);
    }
    for (let j = 0; j < 4; j++) {
      const x = j * 128;
      ctx.fillStyle = 'rgba(14,18,24,0.13)';
      ctx.fillRect(x, 0, 1.6, 512);
      ctx.fillRect(0, x, 512, 1.6);
      ctx.fillStyle = 'rgba(63,61,72,0.37)';
      for (let k = 0; k < 4; k++) for (const i of [5, 123]) ctx.fillRect(x + i, k * 128 + 5, 2, 2);
    }
    for (let j = 0; j < 4; j++) {
      ctx.save();
      ctx.translate(256, 256);
      ctx.rotate((j * Math.PI) / 2);
      ctx.translate(-256, -256);
      const g = ctx.createLinearGradient(0, 0, 0, 35);
      g.addColorStop(0, 'rgba(62,62,62,0.19)');
      g.addColorStop(1, 'rgba(62,62,62,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 35);
      ctx.restore();
    }
  });
}

function facadeMap(variation: number) {
  return texture(512, 1024, ctx => {
    const rand = random(variation + 77);
    ctx.fillStyle = '#e6e5df';
    ctx.fillRect(0, 0, 512, 1024);
    const count = variation ? 9 : 6;
    for (let j = 0; j < 18; j++) {
      const h = 1024 / 18,
        y = j * h;
      ctx.fillStyle = '#b9b9bc';
      ctx.fillRect(0, y, 512, 4);
      ctx.fillStyle = '#f7f7fa';
      ctx.fillRect(0, y + 4, 512, 2);
      for (let k = 0; k < count; k++) {
        const gap = variation ? 6 : 14;
        const w = 512 / count;
        const x = k * w + gap / 2;
        ctx.fillStyle = [
          '#577484',
          '#5c7282',
          '#758993',
          '#7897a5',
          '#93a5a8',
          '#abc4ca',
          '#526675',
          '#f4ddab',
        ][Math.floor(rand() * 7.24)];
        ctx.fillRect(x, y + 11, w - gap, h - 21);
        ctx.fillStyle = '#354c61';
        ctx.fillRect(x, y + 10, w - gap, 5);
        ctx.fillStyle = 'rgba(34,48,62,.35)';
        ctx.fillRect(x, y + 13, 3, h - 21);
        ctx.fillStyle = '#b5bcc6';
        ctx.fillRect(x + (w - gap) * 0.45, y + 13, 2, h - 21);
        if (!variation && rand() > 0.74) {
          ctx.fillStyle = '#e6e5df';
          ctx.fillRect(x + 5, y + 27, 18, 18);
        }
      }
    }
  });
}

function marks() {
  return texture(256, 256, ctx => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = 'white';
    for (const y of [26, 124]) {
      ctx.beginPath();
      ctx.moveTo(30, y + 62);
      ctx.lineTo(128, y);
      ctx.lineTo(226, y + 62);
      ctx.lineTo(226, y + 109);
      ctx.lineTo(128, y + 49);
      ctx.lineTo(30, y + 109);
      ctx.closePath();
      ctx.fill();
    }
  });
}

export class Surfaces {
  library: Library;
  materials = new Map<string, T.Material>();
  geometries = new Map<string, T.BufferGeometry>();
  constructor(library: Library, maps?: Paving) {
    this.library = library;
    const geo = this.geometries;
    geo.set('box', new T.BoxGeometry());
    geo.set('bar', new T.CylinderGeometry(1, 1, 1, 10));
    geo.set('plane', new T.PlaneGeometry(1, 1));
    geo.set('ring', new T.TorusGeometry(1, 0.057, 6, 42));
    geo.set('ball', new T.IcosahedronGeometry(1, 0));
    const mats = this.materials;
    printKit(mats);
    mats.set('basic', new T.MeshLambertMaterial());
    mats.set(
      'deck',
      maps ? concrete(materialMap(), maps) : new T.MeshLambertMaterial({ map: materialMap() }),
    );
    mats.set('flat', new T.MeshBasicMaterial({ color: new T.Color(3.4, 3.4, 3.4) }));
    mats.set('leaf', leafMaterial());
    mats.set('paint', new T.MeshLambertMaterial({ vertexColors: true }));
    mats.set('markBase', new T.MeshBasicMaterial());
    mats.set('mark', new T.MeshBasicMaterial({ map: marks(), alphaTest: 0.48 }));
    for (let j = 0; j < 2; j++) mats.set('facade' + j, new T.MeshLambertMaterial({ map: facadeMap(j) }));
    mats.set('glass', new T.MeshLambertMaterial({ transparent: true, opacity: 0.58, depthWrite: false }));
  }
  geo(name: string, palette: Palette = {}, distant = false) {
    if (distant && this.library.list.has('~' + name)) name = '~' + name;
    const key = name + JSON.stringify(palette);
    if (this.geometries.has(name)) return name;
    if (!this.geometries.has(key)) this.geometries.set(key, this.library.paint(name, palette));
    return key;
  }
  dispose() {
    for (const g of this.geometries.values()) g.dispose();
    for (const m of this.materials.values()) {
      (m as T.MeshLambertMaterial).map?.dispose();
      m.dispose();
    }
  }
}

export class Batch {
  root = new T.Group();
  bins = new Map<string, Bin>();
  driven: Driver[] = [];
  localMotion?: Map<Body, T.Matrix4>;
  private moving = new Set<T.InstancedMesh>();
  private ropes = new Map<number, RopeMotion>();
  surfaces: Surfaces;
  cast: boolean;
  current?: Body;
  bearing?: Body;
  constructor(surfaces: Surfaces, cast = true) {
    this.surfaces = surfaces;
    this.cast = cast;
  }
  add(name: string, material: string, color: string, matrix: T.Matrix4) {
    const id = name + '|' + material;
    if (!this.bins.has(id))
      this.bins.set(id, {
        geometry: this.surfaces.geometries.get(name)!,
        material: this.surfaces.materials.get(material)!,
        items: [],
      });
    const bin = this.bins.get(id)!;
    const local = matrix.clone();
    const root = this.current;
    const driven = root && (root.motion || root.kind === KIND.ROPE);
    if (root && !driven) local.premultiply(transform(root, unit));
    bin.items.push({
      local,
      shade: new T.Color(color),
      root: driven ? root : undefined,
      bodyId: root?.id ?? 0,
      bearing: this.bearing,
    });
  }
  shape(
    name: string,
    mat: string,
    c: string,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    tmp.position.set(x, y, z);
    tmp.rotation.set(pitch, yaw, roll, 'YXZ');
    tmp.scale.set(w, h, d);
    tmp.updateMatrix();
    this.add(name, mat, c, tmp.matrix);
  }
  model(name: string, x: number, y: number, z: number, w = 1, h = 1, d = 1, yaw = 0, palette: Palette = {}) {
    this.shape(
      this.surfaces.geo(name, palette, !this.cast),
      name === 'tree' || name === 'petal' ? 'leaf' : 'paint',
      '#ffffff',
      x,
      y,
      z,
      w,
      h,
      d,
      yaw,
    );
  }
  box(c: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, mat = 'basic') {
    this.shape('box', mat, c, x, y, z, w, h, d, yaw);
  }
  tube(c: string, a: T.Vector3, b: T.Vector3, r: number, mat = 'basic') {
    const length = aim.subVectors(b, a).length();
    if (length < 1e-5) return;
    quat.setFromUnitVectors(axis, aim.normalize());
    origin.lerpVectors(a, b, 0.5);
    size.set(r, length, r);
    this.add('bar', mat, c, new T.Matrix4().compose(origin, quat, size));
  }
  arrow(x: number, y: number, z: number, size: number, yaw = 0, c = '#fbff83') {
    this.shape('plane', 'mark', c, x, y, z, size, size, 1, yaw, -Math.PI / 2);
  }
  // Merge cached instance descriptions. Drivers resolve their simulation
  // slot by stable id because the world window has just been compacted.
  receive(batch: Batch) {
    for (const [id, source] of batch.bins) {
      let target = this.bins.get(id);
      if (!target) {
        target = { geometry: source.geometry, material: source.material, items: [] };
        this.bins.set(id, target);
      }
      target.items.push(...source.items);
    }
  }
  seal(live?: ReadonlyMap<number, Body>) {
    this.driven.length = 0;
    this.moving.clear();
    for (const id of this.ropes.keys()) if (!live?.has(id)) this.ropes.delete(id);
    for (const bin of this.bins.values()) {
      const n = bin.items.length;
      if (!n) {
        if (bin.mesh) bin.mesh.visible = false;
        continue;
      }
      let mesh = bin.mesh;
      if (!mesh || mesh.instanceMatrix.count < n) {
        mesh?.removeFromParent();
        mesh?.dispose();
        // Retain capacity and WebGPU bindings as adjacent sectors rotate
        // in and out. Three's draw count is independent of the allocation.
        const capacity = live ? Math.max(8, 2 ** Math.ceil(Math.log2(n * 1.15))) : n;
        mesh = bin.mesh = new T.InstancedMesh(bin.geometry, bin.material, capacity);
        mesh.castShadow = this.cast && bin.material.type !== 'MeshBasicMaterial';
        mesh.receiveShadow = this.cast;
        this.root.add(mesh);
      }
      mesh.visible = true;
      mesh.count = n;
      mesh.frustumCulled = true;
      mesh.boundingSphere = null;
      for (let index = 0; index < n; index++) {
        const { local, shade, root, bodyId, bearing } = bin.items[index];
        mesh.setMatrixAt(index, local);
        mesh.setColorAt(index, shade);
        if (root) {
          mesh.frustumCulled = false;
          this.moving.add(mesh);
          this.driven.push({
            mesh,
            index,
            body: live?.get(bodyId) ?? root,
            local,
            bearing: bearing && (live?.get(bearing.id) ?? bearing),
          });
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      bin.items.length = 0;
    }
    this.update();
    return this.root;
  }
  update(r?: Runner, alpha = 1) {
    for (const t of this.driven) {
      const b = t.body;
      transform(b, unit, alpha);
      // An illuminated direction marker tracks the destination even as
      // the turntable rotates below it. Keep the platform translation.
      if (t.bearing) orientMark(unit, t.bearing);
      const motion = this.localMotion?.get(b);
      if (motion) unit.multiply(motion);
      if (r && b.kind === KIND.ROPE) {
        let rope = this.ropes.get(b.id);
        if (!rope) this.ropes.set(b.id, (rope = new RopeMotion()));
        rope.move(unit, b, r);
      }
      t.mesh.setMatrixAt(t.index, unit.multiply(t.local));
    }
    for (const mesh of this.moving) mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.root.removeFromParent();
    for (const bin of this.bins.values()) bin.mesh?.dispose();
    this.bins.clear();
    this.driven.length = 0;
    this.moving.clear();
    this.ropes.clear();
    this.localMotion?.clear();
  }
}

export function isSolid(b: Body) {
  return !b.off && (b.kind < KIND.BAR || b.kind > KIND.PIPE) && b.kind !== KIND.FAN;
}
