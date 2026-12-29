import { Batch, random, v, type Surfaces } from '../engine/rendering/batch.ts';
import { KIND, MOTION, type Body } from '../engine/abi.ts';
import { postOffice, postBlue, stamp } from './signs.ts';
import { nextInLandmark, sealGold } from './landmarks.ts';
import { seal, signalHouse } from './signals.ts';
import { nextInStreet } from './shops.ts';
import { streetTag } from './atlas.ts';
const { abs, min, max, cos, sin, PI } = Math;
export type Finish = {
  concrete: string;
  fascia: string;
  wall: string;
  rail: string;
  primary: string;
  glass: string;
  shade: string;
  signal: string;
};
export const yard: Finish = {
  concrete: '#d3d4ce',
  fascia: '#42586b',
  wall: '#4797a1',
  rail: '#ffba24',
  primary: '#ff571d',
  glass: '#81cbcc',
  shade: '#263847',
  signal: '#edff58',
};
const faint = '#edf1de';
const marks = '#edff50';
const dark = '#253641';
function building(batch: Batch, b: Body, p: Finish, rand: () => number) {
  const { w, h, d } = b,
    thick = min(h, 0.37);
  const concrete = b.material === 6 ? '#88999b' : b.material === 7 ? '#779ab0' : p.concrete;
  batch.box(concrete, 0, -thick / 2, 0, w, thick, d, 0, 'deck');
  if (h > thick) {
    const far = b.route === 4;
    const isRoof = h > 3.5 && min(w, d) > 2.4;
    const h1 = h - thick;
    const tint = rand() < 0.36 ? '#a5c6c8' : rand() < 0.4 ? '#c6b4ac' : '#b8c5c4';
    batch.box(
      isRoof ? tint : p.fascia,
      0,
      -thick - h1 / 2,
      0,
      w - 0.03,
      h1,
      d - 0.03,
      0,
      isRoof ? 'facade' + (b.id % 2) : 'basic',
    );
    if (!far) {
      batch.box(p.shade, 0, -thick, 0, w + 0.025, 0.112, d + 0.025);
      for (const sign of [-1, 1]) {
        batch.box(p.fascia, sign * (w / 2 - 0.23), -thick / 2 - 0.031, 0, 0.09, thick - 0.055, d + 0.025);
        if (isRoof) {
          for (const s of [-1, 1]) {
            batch.box(
              p.fascia,
              sign * (w / 2 - 0.092),
              -h / 2 - 0.1,
              s * (d / 2 - 0.092),
              0.204,
              h - 0.2,
              0.204,
            );
          }
          if (h > 6)
            batch.tube(
              '#839295',
              v(w / 2 + 0.028, -0.36, sign * d * 0.33),
              v(w / 2 + 0.028, -h, sign * d * 0.33),
              0.061,
            );
        }
      }
    }
  }
  if (b.route === 4) return;
  if (h > 4 && w > 3.4 && d > 3.9 && rand() < 0.51) {
    batch.shape(
      'plane',
      'airmail',
      '#fff',
      0,
      -1.72,
      d * 0.5 + 0.011,
      min(4.8, w * 0.83),
      min(w * 0.31, 1.82),
      1,
    );
  }
  if (w > 2.6 && d > 3.15) {
    batch.shape(
      'plane',
      'warning',
      '#fff',
      0,
      0.012,
      d / 2 - 0.105,
      min(w * 0.53, 2.3),
      0.136,
      1,
      0,
      -PI / 2,
    );
    for (const sign of [-1, 1]) {
      batch.shape(
        'plane',
        'warning',
        '#fff',
        sign * (w * 0.5 - 0.071),
        0.014,
        0,
        1.77,
        0.09,
        1,
        PI / 2,
        -PI / 2,
      );
    }
  }
  for (const edge of [-1, 1]) {
    const stripe = b.motion ? p.rail : b.route === 2 ? '#fd6a29' : p.primary;
    batch.box(stripe, 0, -0.11, edge * d * 0.5, min(w * 0.69, 3.4), 0.155, 0.038);
    batch.box(stripe, edge * w * 0.5, -0.11, 0, 0.041, 0.16, min(d * 0.67, 2.94));
    for (const j of [-1, 1]) {
      batch.box(faint, j * (w / 2 - 0.39), 0.007, edge * (d / 2 - 0.155), 0.59, 0.014, 0.055);
      batch.box(faint, j * (w / 2 - 0.155), 0.007, edge * (d / 2 - 0.39), 0.055, 0.015, 0.59);
    }
    batch.box('#f8f3dc', edge * (w / 2 - 0.207), 0.005, 0, 0.044, 0.011, d * 0.51);
  }
  if (b.kind === KIND.SAVE || b.kind === KIND.GOAL) {
    const goal = b.kind === KIND.GOAL;
    const tint = goal ? '#f5ff74' : '#37f5ed';
    const pad = min(2.33, w * 0.77, d * 0.77);
    batch.box(p.shade, 0, 0.013, 0, pad, 0.025, pad);
    for (const q of [-1, 1]) {
      batch.box(tint, q * pad * 0.448, 0.032, 0, 0.063, 0.017, pad * 0.923, 0, 'flat');
      batch.box(tint, 0, 0.032, q * pad * 0.448, pad * 0.935, 0.017, 0.06, 0, 'flat');
    }
    batch.arrow(0, 0.046, 0, pad * 0.59, 0, tint);
    if (goal) {
      for (let i = 0; i < 3; i++)
        batch.shape('ring', 'flat', tint, 0, 0.25 + 0.29 * i, 0, 1.02, 1.02, 1, 0, -PI / 2);
      batch.tube(tint, v(0, 0, 0), v(0, 15, 0), 0.042, 'flat');
    }
  }
}

function structure(batch: Batch, b: Body, p: Finish, rand: () => number, theme: number, bodies: Body[]) {
  const { w, h, d, kind: k } = b;
  if (k === KIND.TOWER) {
    signalHouse(
      batch,
      b,
      p,
      theme,
      bodies.find(o => o.zone === b.zone && o.route === 6 && o.kind === KIND.LADDER),
    );
  } else if (k === KIND.KIOSK) {
    postOffice(batch, b, p, theme);
  } else if (k === KIND.COUNTER) {
    building(batch, b, p, rand);
    stamp(batch);
    for (const side of [-1, 1])
      batch.box(postBlue, 0, -0.115, d * 0.502 * side, 4.03, 0.153, 0.049, 0, 'flat');
  } else if (k === KIND.TRAM) {
    batch.model('tram', 0, 0, 0, w / 3.23, h / 2.78, d / 7.72, 0, {
      cabin: b.id % 4 ? '#eb7635' : '#3495a2',
      paint: p.concrete,
    });
    for (const side of [-1, 1]) batch.box('#253948', w * side * 0.396, 0.009, 0, 0.115, 0.014, d * 0.93);
  } else if (k === KIND.BOULDER) {
    const pink = p.wall === '#ab4ca5';
    batch.model(
      'island',
      0,
      0,
      0,
      w / 4,
      h / 3.63,
      d / 4,
      0,
      pink ? { leaf: '#f89ac2', stone: '#826693', vine: '#bb658f', vein: '#634983' } : {},
    );
    batch.box(pink ? '#f9ddc1' : '#cdca94', 0, -0.062, 0, w * 0.84, 0.142, d * 0.83, 0, 'deck');
    for (const side of [-1, 1])
      for (const sign of [-1, 1]) {
        if ((b.id + side * (sign + 2)) % 4 === 0)
          batch.model(
            'petal',
            side * w * 0.45,
            -0.11,
            sign * d * 0.4,
            0.62,
            0.54 + rand() * 0.48,
            0.69,
            0,
            pink ? { blade: '#bd73a2', bloom: '#f6e5cf', edge: '#f67db1' } : {},
          );
      }
  } else if (k === KIND.WING) {
    batch.model('wing', 0, 0, 0, w / 4, h / 1.16, d / 4, 0, { shell: p.concrete, inside: p.shade });
    for (const s of [-1, 1]) {
      batch.box(p.primary, s * 0.431 * w, 0.009, 0, 0.116, 0.016, d * 0.89, 0, 'flat');
      batch.box(p.fascia, 0, 0.009, s * d * 0.434, w * 0.85, 0.015, 0.041);
    }
  } else if (k === KIND.TURBINE) {
    batch.model('wheel', 0, -0.066, 0, w / 3.99, h / 1.24, d / 3.99, 0, { paint: p.rail });
    batch.box(p.fascia, 0, -0.073, 0, w, 0.145, d);
    for (const s of [-1, 1]) {
      batch.shape('plane', 'warning', '#fff', 0, 0.012, s * d * 0.444, w * 0.87, 0.176, 1, 0, -PI / 2);
      batch.box(p.rail, s * w * 0.455, 0.012, 0, 0.146, 0.021, d * 0.93);
    }
  } else if (k === KIND.FAN) {
    for (let j = 0; j < 4; j++)
      batch.shape(
        'ring',
        'flat',
        '#c8faff',
        0,
        0.23 + j * 1.049,
        0,
        1.16 - j * 0.121,
        1.16 - j * 0.121,
        0.32,
        0,
        -PI / 2,
      );
    for (const side of [-1, 1])
      batch.shape('plane', 'mark', '#affbff', 0, 1.19, d * 0.37 * side, 1.43, 1.66, 1, side === 1 ? 0 : PI);
  } else if (k === KIND.ARCHIVE || k === KIND.KEY) {
    building(batch, b, p, rand);
    const c = k === KIND.ARCHIVE ? '#fa50bf' : '#ffbf29';
    for (let j = 0; j < 2; j++)
      batch.shape('ring', 'flat', c, 0, 0.06, 0, 0.96 - j * 0.22, 0.96 - j * 0.22, 0.62, 0, -PI / 2);
    batch.box(c, 0, 0.083, 0, 0.62, 0.038, 0.62, 0.785, 'flat');
  } else if (k === KIND.BRIDGE && b.motion === MOTION.GATE) {
    batch.model('truss', 0, 0, 0, d, h, w / 4, PI / 2, { paint: '#ffd164' });
    batch.box('#ffb921', 0, 0.011, 0, w * 0.7, 0.028, 0.147, 0, 'flat');
  } else if (k === KIND.BLOCK) {
    if (b.material === 4) batch.model('cooler', 0, -h, 0, w / 1.8, h / 1.1, d / 1.4);
    else {
      batch.model('crate', 0, -h, 0, w, h, d, 0, { paint: p.primary });
      batch.shape(
        'plane',
        'freight',
        '#fff',
        -w * 0.265,
        -h * 0.376,
        d * 0.527,
        min(w * 0.187, 0.65),
        min(w * 0.094, 0.326),
        1,
      );
      for (const side of [-1, 1]) {
        batch.shape(
          'plane',
          'warning',
          '#fff',
          0,
          -h * 0.94,
          d * 0.542 * side,
          w * 0.6,
          h * 0.088,
          1,
          side < 0 ? PI : 0,
        );
        batch.box('#293447', w * 0.396 * side, 0.008, 0, 0.034, 0.02, d * 1.015);
      }
    }
  } else if (k === KIND.DRUM) {
    batch.model('drum', 0, -h, 0, w / 0.84, h, d / 0.84);
  } else if (k === KIND.RAIL) {
    const across = w > d,
      x = across ? w / 2 : 0,
      z = across ? 0 : d / 2;
    batch.tube(p.rail, v(-x, -0.051, -z), v(x, -0.051, z), 0.066);
    const count = Math.ceil(max(w, d) / 1.85);
    for (let j = 0; j <= count; j++) {
      const u = (j / count) * 1.96 - 0.98;
      batch.tube(p.fascia, v(x * u, -h, z * u), v(x * u, -0.062, z * u), 0.043);
    }
  } else if (k === KIND.WALL) {
    batch.box(b.material === 6 ? p.shade : p.wall, 0, -h / 2, 0, w, h, d, 0, 'deck');
    if (w > 3.5 && h > 1 && h < 2.41) {
      batch.shape('plane', 'under', '#ffffff', 0, -h * 0.53, d * 0.5 + 0.033, w * 0.91, h * 0.72, 1);
      batch.shape('plane', 'warning', '#ffffff', 0, -h * 0.963, d * 0.5 + 0.05, w * 0.87, h * 0.074, 1);
    }
    for (const s of [-1, 1]) {
      batch.box(p.primary, 0, -0.109, (s * d) / 2, w, 0.203, 0.022);
      batch.box(p.primary, (s * w) / 2, -0.109, 0, 0.022, 0.203, d);
      for (const z of [-1, 1])
        batch.box(p.fascia, s * (w / 2 - 0.03), -h / 2, z * (d / 2 - 0.03), 0.102, h, 0.102);
      if (h > 4) {
        batch.shape(
          'plane',
          'stripe',
          '#fff',
          0,
          -h * 0.42,
          s * (d / 2 + 0.044),
          w * 0.7,
          h * 0.74,
          1,
          s > 0 ? 0 : PI,
        );
        for (const q of [-1, 1])
          batch.box('#e7e6dd', s * (w / 2 + 0.021), -h * 0.53, q * d * 0.468, 0.023, h * 0.97, 0.117);
        for (let j = 0; j < 3; j++) {
          batch.box(faint, (s * w) / 2, -h * 0.27 - j * 0.224, 0, 0.029, 0.064, d * 0.89);
        }
        for (let j = 0; j < 4; j++)
          batch.shape(
            'plane',
            'mark',
            faint,
            s * (w / 2 + 0.015),
            -h * 0.2,
            d * (j / 4 - 0.375),
            0.84,
            0.84,
            1,
            (s * PI) / 2,
            0,
            PI / 2,
          );
      }
    }
  } else if (k === KIND.BEAM || k === KIND.CRANE) {
    if (w > d) batch.model('truss', 0, 0, 0, d, h, w / 4, PI / 2, { paint: p.rail });
    else batch.model('truss', 0, 0, 0, w, h, d / 4, 0, { paint: p.rail });
    if (min(w, d) > 1.46) {
      for (const s of [-1, 1]) {
        const across = w > d;
        const span = across ? d : w;
        batch.shape(
          'plane',
          'warning',
          '#fff',
          across ? 0 : s * span * 0.35,
          0.021,
          across ? s * span * 0.35 : 0,
          max(w, d) * 0.967,
          0.034 * span + 0.046,
          1,
          across ? 0 : PI * 0.5,
          -PI / 2,
        );
      }
    }
    if (k === KIND.CRANE)
      for (const s of [-1, 1])
        for (const q of [-1, 1]) {
          batch.tube(dark, v(s * w * 0.477, 0, q * d * 0.472), v(s * 0.21, 5.8, q * 0.18), 0.026);
          batch.box(dark, 0, 5.8, 0, 0.52, 0.5, 0.52);
        }
  } else if (k === KIND.PIPE || k === KIND.ROPE) {
    const rope = k === KIND.ROPE;
    batch.tube(rope ? p.rail : p.primary, v(0, 0, 0), v(0, -h, 0), w / 2);
    for (let j = 0; j < h; j += rope ? 0.51 : 1.08) {
      batch.tube(rope ? dark : faint, v(0, -j, 0), v(0, -j - 0.09, 0), w * 0.62);
    }
    if (rope) batch.shape('ball', 'basic', p.shade, 0, 0.22, 0, 0.32, 0.333, 0.32);
  } else if (k === KIND.LADDER) {
    const steps = Math.ceil(h / 3);
    for (let j = 0; j < steps; j++)
      batch.model('ladder', 0, (-h * j) / steps, 0, w, h / (3 * steps), 1, 0, {
        paint: b.route === 6 ? sealGold : p.rail,
      });
  } else if (k === KIND.BAR) {
    batch.tube(p.rail, v(-w / 2, -0.059, 0), v(w / 2, -0.059, 0), 0.078);
    for (const s of [-1, 1]) {
      batch.tube(p.shade, v(s * w * 0.49, -0.09, 0), v(s * w * 0.49, 3.16, 0), 0.053);
      batch.box(p.primary, s * w * 0.49, 0, 0, 0.24, 0.36, 0.291);
    }
    batch.box(p.fascia, 0, 3.16, 0, w * 1.37, 0.345, 0.51);
  } else {
    building(batch, b, p, rand);
  }
}

function direction(batch: Batch, b: Body, next: Body, p: Finish, side?: string) {
  const turns = b.motion === MOTION.TURN || b.motion === MOTION.ORBIT || b.motion === MOTION.SWAY;
  if (turns) batch.bearing = next;
  const a = turns ? 0 : Math.atan2(b.ox - next.ox, b.oz - next.oz) - b.angle;
  const scale = min(side ? 1.16 : 1.43, b.w * 0.61, b.d * 0.61);
  const dist =
    (turns
      ? min(b.w, b.d) * 0.5
      : min((b.w * 0.5) / (abs(sin(a)) + 1e-5), (b.d * 0.5) / (abs(cos(a)) + 1e-5))) -
    scale * 0.72;
  const x = -sin(a) * max(0, dist),
    z = -cos(a) * max(0, dist);
  if (side === sealGold) {
    batch.box(p.shade, x, 0.043, z, scale * 1.133, 0.039, scale * 1.133, a);
    batch.box('#ffac32', x, 0.066, z, scale, 0.015, scale, a, 'markBase');
    batch.arrow(x, 0.083, z, scale * 0.76, a, '#18273b');
  } else {
    batch.box(p.shade, x, 0.043, z, scale * 1.04, 0.039, scale * 1.04, a);
    batch.arrow(x, 0.071, z, scale * 0.809, a, side ?? marks);
  }
  batch.bearing = undefined;
}
export function course(surface: Surfaces, bodies: Body[], p: Finish, continuation?: Body, theme = 0) {
  const batch = new Batch(surface);
  const rand = random(3277 + (bodies[0]?.zone ?? 0) * 719);
  for (const b of bodies) {
    batch.current = b;
    structure(batch, b, p, rand, theme, bodies);
    if (b.motion === MOTION.COLLAPSE || b.motion === MOTION.BELT) {
      for (const i of [-1, 0, 1]) {
        const warning = b.motion === MOTION.COLLAPSE;
        batch.shape(
          'plane',
          warning ? 'warning' : 'mark',
          warning ? '#fd4931' : '#f4d456',
          0,
          0.024,
          i * b.d * 0.27,
          b.w * 0.68,
          warning ? 0.28 : b.d * 0.21,
          1,
          0,
          -PI / 2,
        );
      }
    }
    if (b.motion === MOTION.PISTON || (b.motion === MOTION.LIFT && b.zone > 0)) {
      batch.model('piston', 0, -b.h + 0.16, 0, b.w * 0.29, 0.96, b.d * 0.29);
    }
    if (b.tag > 0 && b.kind !== KIND.GOAL && b.route === 0) {
      const next =
        bodies.find(n => n.zone === b.zone && n.tag === b.tag + 1 && n.route === 0) ??
        bodies.find(n => n.zone === b.zone + 1 && n.tag === 1 && n.route === 0) ??
        continuation;
      if (next) direction(batch, b, next, p);
      if (b.tag === streetTag(b.zone, 5)) {
        const detour = bodies.find(n => n.zone === b.zone && n.route === 5 && n.tag === 1);
        if (detour) direction(batch, b, detour, p, postBlue);
      }
      if (b.tag === streetTag(b.zone, 10)) {
        const golden = bodies.find(o => o.zone === b.zone && o.route === 6 && o.tag === 1);
        if (golden) direction(batch, b, golden, p, sealGold);
      }
    } else if (b.route === 6 && (b.tag > 0 || b.kind === KIND.TOWER)) {
      const next = nextInLandmark(bodies, b);
      if (next) direction(batch, b, next, p, sealGold);
      if (b.tag === 5) {
        seal(batch, 1.89);
        const ladder = bodies.find(n => n.zone === b.zone && n.route === 6 && n.kind === KIND.LADDER);
        if (ladder) direction(batch, b, ladder, p, sealGold);
      }
    } else if (b.tag > 0 && b.route === 5) {
      const next = nextInStreet(bodies, b);
      if (next) direction(batch, b, next, p, postBlue);
    }
  }
  batch.current = undefined;
  if (bodies.some(b => b.id === 1 && b.w === 14 && b.z === -1.7)) {
    for (const side of [-1, 1]) {
      batch.box(p.primary, side * 1.61, 0.012, 0, 0.087, 0.023, 9.76);
      batch.box('#f5f1e3', side * 1.742, 0.009, 0, 0.061, 0.018, 9.76);
      for (let j = 0; j < 14; j++)
        batch.box(p.shade, side * 1.871, 0.013, j * 0.691 - 4.51, 0.084, 0.026, 0.218);
      batch.model('tower', side * 4.66, -0.18, -2, 1, 2, 1);
      if (side === 1) batch.model('tree', -9.18, 0.31, -10.96, 1.39, 1.26, 1.37);
    }
    batch.model('aerial', -8.71, 2.74, -32.26);
    batch.model('cooler', -10.47, 1.82, -25.68, 0.85, 1, 0.85);
    for (let j = 0; j < 4; j++) {
      batch.model('tower', 11, -2.37, -5.27 - j * 3.61, 1.29, 2.1, 1.21);
    }
  }
  return batch;
}

export function skyline(surface: Surfaces, seed = 614, base = 0, quality = 1) {
  const b = new Batch(surface, false),
    r = random(seed);
  const tones = ['#e2ceb4', '#b9c8c7', '#e0c2ac', '#729baa', '#bba99e', '#98acb2', '#d5d3bb', '#99b2af'];
  for (let j = 0; j < (quality ? 340 : 145); j++) {
    const a = r() * 2 * PI,
      gap = j < 32 ? 1 : 0;
    const dist = gap ? 59 + r() * 23 : 81 + r() * 199;
    const x = sin(a) * dist,
      z = cos(a) * dist - 11;
    const perimeter = max(abs(x), abs(z + 11));
    if (perimeter < 33) continue;
    const height = base - 19 + r() * (gap ? 18 : 34) + r() ** 7 * (gap ? 9 : 58);
    const w = 5 + r() * 11,
      d = 6 + r() * 11;
    const depth = height - base + 89;
    b.box(tones[j % tones.length], x, height - depth / 2, z, w, depth, d, 0, 'facade' + (j % 2));
    b.box('#bdc1b5', x, height, z, w + 0.38, 0.58, d + 0.42);
    b.box('#93a7a7', x + w * 0.23, height + 1, z + d * 0.21, w * 0.37, 2, d * 0.43);
    if (j < 128) {
      const k = j % 6;
      if (k === 0) b.model('tank', x - w * 0.18, height + 0.3, z - 2, 1.53, 1.65, 1.53);
      if (k === 1) b.model('aerial', x, height + 2, z + 1, 1.54, 2.17, 1.54);
      if (k === 2 || k === 3) {
        for (let i = 0; i < 3; i++)
          b.model('tree', x - w * 0.39, height, z - d * 0.25 + i * 3, 0.84, 1 + r() * 0.4, 0.95);
      }
      if (k === 4) b.model('cooler', x, height, z, 1.72, 1.56, 1.87);
    }
  }
  // The Lift has left entire blocks and their utility connections overhead.
  for (let j = 0; j < (quality ? 43 : 23); j++) {
    const a = r() * PI * 2,
      dist = 61 + r() * 89;
    const x = dist * cos(a),
      y = base + 23 + 79 * r(),
      z = dist * sin(a);
    const w = 5 + r() * 16,
      d = 6 + 12 * r();
    b.box(tones[j % tones.length], x, y, z, w, 6 + r() * 10, d, 0, 'facade' + (j % 2));
    b.box('#536e80', x, y - 6.4, z, w + 0.28, 0.56, d + 0.36);
    b.box('#4c6778', x, y - 7.3, z, w * 0.6, 1.33, d * 0.68);
    for (let k = 0; k < 4; k++) {
      const ex = x + w * (r() - 0.5),
        ez = z + d * (r() - 0.5);
      b.tube('#445b69', v(ex, y - 5.1, ez), v(ex + r() * 2, y - 8 - r() * 6, ez), 0.059);
    }
    b.model('aerial', x, y + 6, z, 1, 1.55, 1);
    if (j % 2 === 1) b.model('tree', x + 1.7, y + 5.2, z - 1.5, 1.41, 1.44, 1.41);
  }
  for (const [x, y, z, angle] of [
    [-20, 17, -51, 1.08],
    [61, 34, -32, -1.1],
    [-58, 19, 9, -0.27],
    [20, 47, 62, 2.34],
  ]) {
    crane(b, x, y + base, z, angle);
  }
  b.seal();
  return b;
}

export function crane(b: Batch, x: number, y: number, z: number, a: number) {
  const rand = '#e59035';
  for (let j = 0; j < 10; j++)
    b.model('tower', x, y - j * 6, z, 1.49, 2, 1.49, 0, { paint: rand, brace: '#ca7138' });
  for (let j = -2; j < 6; j++)
    b.model('truss', x + sin(a) * (j * 6 + 3), y, z + cos(a) * (j * 6 + 3), 1.63, 1.52, 1.5, a, {
      paint: rand,
    });
  const hook = v(x, y + 7, z);
  b.box('#f28336', x, y + 3.1, z, 0.93, 7.3, 0.89);
  b.box('#d8d7c2', x - sin(a) * 9.7, y - 1.6, z - cos(a) * 9.7, 2.6, 3.8, 4, a);
  for (const dz of [-10, 10, 19, 32]) b.tube(dark, hook, v(x + sin(a) * dz, y, z + cos(a) * dz), 0.068);
  b.tube(dark, v(x + sin(a) * 22, y, z + cos(a) * 22), v(x + sin(a) * 22, y - 10, z + cos(a) * 22), 0.058);
  b.model('crate', x + sin(a) * 22, y - 12, z + cos(a) * 22, 3.1, 2.2, 2.41, a);
}
