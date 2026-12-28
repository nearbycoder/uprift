import { Matrix4 } from 'three/webgpu';
import { Batch, random, v, type Surfaces } from '../engine/rendering/batch.ts';
import { skyline, crane } from './architecture.ts';
import { climates } from './climate.ts';
import { MOTION, type Body } from '../engine/abi.ts';
import { body } from '../engine/runtime.ts';
const { PI, cos, sin } = Math;
const TAU = 2 * PI;
const dark = '#314055';
const bone = '#ede7d3';

function windmill(b: Batch, x: number, y: number, z: number, angle: number, h: number) {
  const dx = sin(angle),
    dz = cos(angle);
  b.tube('#b3c3cb', v(x, y - h, z), v(x, y, z), h * 0.029);
  b.tube('#f8f2db', v(x - 2 * dx, y, z - 2 * dz), v(x + dx * 4, y, z + dz * 4), 1.37);
  b.box('#ff642c', x, y - h * 0.19, z, h * 0.066, 0.68, h * 0.066, angle);
}
function trains(b: Batch, x: number, y: number, z: number, a: number, n: number) {
  for (const side of [-1, 1]) {
    b.box(dark, x + side * 1.29 * cos(a), y - 0.48, z - side * 1.29 * sin(a), 0.36, 0.66, n * 8.25, a);
    b.box('#c7c2b8', x + side * 1.29 * cos(a), y - 0.1, z - side * 1.29 * sin(a), 0.39, 0.138, n * 8.25, a);
  }
  for (let k = 0; k < n; k++) {
    const t = 8.25 * (k - n * 0.5 + 0.5);
    b.model(
      'tram',
      x + t * sin(a),
      y + 2.65,
      z + t * cos(a),
      1,
      1,
      1,
      a,
      k % 4 === 0 ? { cabin: '#cb3724' } : { cabin: '#efb349' },
    );
  }
}
function vial(b: Batch, x: number, y: number, z: number, w: number, h: number, a: number) {
  b.box('#edf0de', x, y, z, w, h, w * 0.81, a, 'facade1');
  for (const side of [-1, 1]) {
    b.box('#84aabe', x, y + side * h * 0.5, z, w + 0.77, 0.62, w * 0.81 + 0.65, a);
    for (let j = 0; j < 6; j++) {
      const k = (j * h) / 6 - h / 2;
      b.box(
        '#d2dcd9',
        x + w * 0.46 * side * cos(a),
        y + k,
        z - w * 0.46 * side * sin(a),
        w * 0.221,
        0.305,
        w * 0.925,
        a,
      );
    }
  }
  b.model('tank', x, y + h / 2 + 0.3, z, 1.37, 1.43, 1.37);
  b.model('aerial', x + 1, y + h / 2 + 0.91, z + 1, 2.15, 2.37, 2.15);
}

export class Vista {
  region: number;
  private drivers: { b: Body; spin: number; drift: number; spinZ?: Matrix4 }[] = [];
  private batch: Batch;
  base: number;
  constructor(surface: Surfaces, region: number, base: number, quality: number) {
    this.region = region;
    this.base = base;
    if (!region) {
      this.batch = skyline(surface, 471, 0, quality);
      this.batch.root.position.y = Math.max(0, base - 110);
      return;
    }
    const p = climates[region].kit;
    const b = (this.batch = new Batch(surface, false));
    const rand = random(81347 + region * 624);
    const count =
      region === 4 || region === 8
        ? quality
          ? 36
          : 22
        : region === 5 || region === 9
          ? quality
            ? 43
            : 25
          : quality
            ? 64
            : 34;
    const driver = (x: number, y: number, z: number, spin: number, drift = 0, axis?: number) => {
      const ref = body({ x, y, z, motion: MOTION.TURN }, this.drivers.length);
      const spinZ = axis === undefined ? undefined : new Matrix4();
      if (spinZ) {
        ref.cos_y = cos(axis!);
        ref.sin_y = sin(axis!);
        b.localMotion ??= new Map();
        b.localMotion.set(ref, spinZ);
      }
      this.drivers.push({ b: ref, spin, drift, spinZ });
      b.current = ref;
    };
    for (let j = 0; j < count; j++) {
      const a = j * 2.39996;
      const reach =
        region === 1 && j < 7 ? 36 : region === 3 ? 26 : region === 2 ? 22 : region === 6 ? 19 : 17;
      const radius = 64 + reach + Math.pow(rand(), 1.77) * 143;
      const x = radius * cos(a),
        z = radius * sin(a);
      const y = (rand() - 0.52) * 172;
      const w = 6 + rand() * 13,
        h = 14 + rand() * 39;
      b.current = undefined;
      if (region === 1) {
        if (j < 7) {
          crane(b, x, y, z, a + PI / 2);
          continue;
        }
        if (j % 5 === 0) b.model('tower', x, y, z, 4.56, 10, 4.56);
        else {
          for (let n = 0; n < 5; n++) b.box('#c4b9a5', x, y - 4.5 * n, z, w, 0.74, w * 0.83);
          for (const s of [-1, 1])
            for (const k of [-1, 1]) {
              b.box('#8c8581', x + w * 0.44 * s, y - 7, z + w * 0.365 * k, 0.76, 24, 0.76);
              b.box('#97574c', x + w * 0.44 * s, y + 5.5, z + w * 0.365 * k, 0.14, 5.86, 0.14);
            }
          if (j % 2) b.model('truss', x, y + 0.3, z, w * 0.37, 2.13, 6, a, { paint: p.rail });
        }
      } else if (region === 2) {
        vial(b, x, y, z, w, h, a);
        b.box('#d0c4b3', x, y - h / 2 - 0.68, z, w * 1.81, 0.79, w * 1.53, a);
        if (j % 4 === 0) b.model('tree', x + w * 0.56, y - h / 2, z, 2, 2, 2);
      } else if (region === 3) {
        b.model('piston', x, y, z, w * 0.31, h * 0.43, w * 0.31);
        b.tube(dark, v(x, y - 4, z), v(x + 24, y - 4, z), 1.74);
        b.tube('#f98c38', v(x, y - 7.34, z), v(x + 24, y - 7.34, z), 0.79);
        driver(x, y + 1, z, j % 2 ? 0.32 : -0.26);
        b.model('wheel', 0, 0, 0, w * 0.44, w * 0.421, w * 0.44, 0, { paint: j % 3 ? '#5c737c' : '#cb5725' });
      } else if (region === 4 || region === 8) {
        const flipped = region === 8 && j % 2 === 1;
        const kit: Record<string, string> = flipped
          ? { leaf: '#f5a7b7', stone: '#896d9b', vine: '#c65590', vein: '#724d93' }
          : region === 8
            ? { leaf: '#dd669e', stone: '#aa6d99', vine: '#ffadbe', vein: '#6e4f8d' }
            : {};
        const scale = w * 0.29;
        b.shape(
          b.surfaces.geo('island', kit, true),
          'paint',
          '#fff',
          x,
          y,
          z,
          scale,
          w * 0.26,
          scale,
          a,
          flipped ? PI : 0,
        );
        for (let k = 0; k < (j < 22 ? 2 : 1); k++) {
          const glow: Record<string, string> = region === 8 ? { leaves: '#c558a3', canopy: '#f6babc' } : {};
          b.shape(
            b.surfaces.geo('tree', glow, true),
            'leaf',
            '#fff',
            x + w * 0.295 * cos(k * 2.1),
            y,
            z + w * 0.32 * sin(k * 2.1),
            2.2,
            1.83 + rand() * 2.44,
            2.2,
            a,
            flipped ? PI : 0,
          );
        }
        if (region === 4 && j % 3 === 0) {
          for (let i = 0; i < 4; i++) {
            b.box(
              i === 0 ? '#f3ffff' : '#6ccfe2',
              x + w * 0.53 + i * 0.52,
              y - h * 0.81,
              z,
              0.68,
              h * 1.62,
              2.02 + i * 0.16,
              0,
              'glass',
            );
          }
          b.model('petal', x, y, z, 3.46, 5.13, 3.87);
        } else if (region === 8) {
          b.shape('ring', 'basic', '#fdcb71', x, y, z, w, w, 1, a + PI * 0.5, PI * 0.21);
          b.shape('ring', 'flat', '#ffd596', x, y, z, w * 0.86, w * 0.86, 0.62, a + PI * 0.5, PI * 0.21);
        }
      } else if (region === 5) {
        if (j % 4 === 0) vial(b, x, y, z, w, h, a);
        else {
          if (j % 3 === 0) {
            driver(x, y, z, 0, 17);
            trains(b, 0, 0, 0, a, 4);
          } else trains(b, x, y, z, a, 3);
        }
      } else if (region === 6) {
        windmill(b, x, y, z, a, h);
        const len = 0.77 * w;
        // Rotor pivots around a horizontal axle as part of the storm.
        driver(x + 4 * sin(a), y, z + 4 * cos(a), 0.48 + 0.29 * (j % 3), 0, a);
        b.shape('ball', 'basic', '#f8f8df', 0, 0, 0, 1.22, 1.22, 1.73);
        for (let i = 0; i < 3; i++) {
          const q = a + (TAU / 3) * i;
          const hub = v(0, 0, 0);
          const end = v(len * cos(q), len * sin(q), 0);
          b.tube('#f2ece3', hub, end, 0.51);
          b.tube('#fe884f', end, hub.clone().lerp(end, 0.87), 0.56);
        }
      } else if (region === 7) {
        b.model('wing', x, y, z, w * 0.23, h, w * 0.26, a);
        b.shape(
          b.surfaces.geo('dish', {}, true),
          'paint',
          '#fff',
          x,
          y + w * 0.42,
          z,
          w * 0.47,
          w * 0.5,
          w * 0.47,
          a,
          0.41 + rand() * 0.39,
        );
        b.model('aerial', x + w * 0.396, y, z + w * 0.39, 3.14, 6.1, 3.14);
        b.box('#ec82b5', x + w * 0.396, y + 19.5, z + w * 0.39, 0.45, 0.72, 0.45, a, 'flat');
      } else {
        b.shape('ring', 'basic', '#ffcf77', x, y, z, w, w, w * 0.61, -a + PI / 2, 0.16);
        b.shape('ring', 'flat', '#ffce6f', x, y, z, w * 0.83, w * 0.83, 2.82, -a + PI / 2, 0.16);
        b.model('wing', x, y - w, z, w * 0.27, h * 0.46, w * 0.27, a, { shell: bone });
        if (j % 4 === 0) b.tube('#fff5dd', v(x, y - w, z), v(x, y + 139, z), 0.097, 'flat');
      }
    }
    b.current = undefined;
    b.seal();
    this.batch.root.position.y = base;
  }
  get root() {
    return this.batch.root;
  }
  update(t: number, y: number) {
    // Show both skylines at a border. The visual anchors never cross
    // into the adjacent district and are stable on the return journey.
    if (this.region === 0)
      this.root.position.y = this.base + Math.min(212, Math.max(0, y - this.base - 66) * 0.86);
    else this.root.position.y = this.base + Math.max(87, Math.min(225, 156 + (y - this.base - 156) * 0.76));
    for (const { b, spin, drift, spinZ } of this.drivers) {
      if (spinZ) spinZ.makeRotationZ(t * spin);
      else {
        b.cos_y = cos(t * spin);
        b.sin_y = sin(t * spin);
      }
      b.y = b.oy + drift * sin(0.23 * t + b.ox);
    }
    this.batch.update();
  }
  dispose() {
    this.batch.dispose();
  }
}
