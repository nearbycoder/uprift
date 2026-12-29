// Architectural elevations of the district signal houses. All the detail
// is local to the playable roof. The middle bay stays clear for the ladder.
import { type Body } from '../engine/abi.ts';
import { Batch, v } from '../engine/rendering/batch.ts';
import { paintMark } from '../engine/rendering/decals.ts';
import { landmarks, sealGold } from './landmarks.ts';
import type { Finish } from './architecture.ts';
const cream = '#f8e7c7',
  brass = '#df9c45',
  blue = '#163044',
  amber = '#ffca55',
  charcoal = '#223541';
const { PI } = Math;
const styles = [
  ['#bb6952', '#264f56', '#ecce9d'],
  ['#a13d26', '#303839', '#fab433'],
  ['#a93251', '#284e63', '#ffd4a2'],
  ['#9e4634', '#3b3936', '#d58939'],
  ['#317969', '#17433d', '#bee3b9'],
  ['#166074', '#113b51', '#f5d496'],
  ['#cb462e', '#243852', '#f9efcf'],
  ['#ccd3cd', '#284369', '#74ddde'],
  ['#8d4577', '#632d60', '#fedda2'],
  ['#e8cfad', '#4e3952', '#ecc174'],
];

function plaque(b: Batch, t: number) {
  const m = b.surfaces.materials,
    id = 'signal' + t;
  if (!m.has(id))
    m.set(
      id,
      paintMark(
        768,
        144,
        (c, w, h) => {
          c.fillStyle = styles[t][1];
          c.fillRect(0, 0, w, h);
          c.fillStyle = amber;
          c.fillRect(0, 0, 131, h);
          c.strokeStyle = styles[t][1];
          c.lineWidth = 4;
          c.strokeRect(10, 11, 111, 122);
          c.font = 'bold 67px monospace';
          c.fillStyle = styles[t][1];
          c.fillText(String(t + 1).padStart(2, '0'), 25, 96);
          c.fillStyle = cream;
          c.font = 'italic 800 89px "Barlow Condensed",Impact,sans-serif';
          c.textAlign = 'center';
          c.fillText(landmarks[t].name.toUpperCase(), 448, 104, 574);
          c.fillStyle = amber;
          c.fillRect(152, 10, 589, 4);
          c.fillRect(152, 130, 589, 4);
        },
        true,
      ),
    );
  return id;
}

// Reuse the seal as a pavement inlay on the return terrace.
export function seal(b: Batch, size: number) {
  const m = b.surfaces.materials;
  if (!m.has('wax'))
    m.set(
      'wax',
      paintMark(
        384,
        384,
        c => {
          c.translate(192, 192);
          c.fillStyle = blue;
          c.strokeStyle = sealGold;
          c.lineWidth = 11;
          c.beginPath();
          c.arc(0, 0, 176, 0, 2 * PI);
          c.fill();
          c.stroke();
          c.strokeStyle = cream;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(0, 0, 141, 0, 2 * PI);
          c.stroke();
          c.fillStyle = amber;
          for (let j = 0; j < 32; j++) {
            c.rotate(PI / 16);
            c.fillRect(-2.5, 146, 5, j % 4 ? 8 : 17);
          }
          for (let j = 0; j < 2; j++) {
            c.beginPath();
            c.moveTo(-99, 16 + j * 54);
            c.lineTo(0, -64 + j * 54);
            c.lineTo(99, 16 + j * 54);
            c.lineTo(88, -30 + j * 54);
            c.lineTo(0, -111 + j * 54);
            c.lineTo(-88, -30 + j * 54);
            c.closePath();
            c.fill();
          }
          c.fillStyle = cream;
          c.beginPath();
          c.moveTo(0, 29);
          c.lineTo(24, 59);
          c.lineTo(0, 91);
          c.lineTo(-24, 59);
          c.closePath();
          c.fill();
        },
        true,
      ),
    );
  b.shape('plane', 'wax', '#fff', 0, 0.023, 0, size, size, 1, 0, -PI / 2);
}

// The roofline is also used by the cheap silhouette several blocks away.
function skyline(b: Batch, body: Body, t: number) {
  const { w, d } = body,
    x = w / 2,
    z = -d / 2;
  const [brick, metal, trim] = styles[t];
  const art = (name: string, px: number, py: number, pz: number, s: number, rx = 0, ry = 0, rz = 0) => {
    b.shape(b.surfaces.geo(name, {}, !b.cast), 'paint', '#fff', px, py, pz, s, s, s, ry, rx, rz);
  };
  if (t === 0 || t === 4) {
    for (const side of [-1, 1]) {
      const u = side * (x + (t === 0 ? 1.67 : 2.55));
      b.tube(metal, v(u, 0.31, 0), v(u, -1.67, 0), t === 0 ? 1.43 : 2.21);
      b.tube(brass, v(u, 0.22, 0), v(u, -0.06, 0), t === 0 ? 1.51 : 2.3);
      b.box(metal, side * (x + 0.9), -1.38, 0, 2.84, 1.23, 1.64);
      b.tube(metal, v(u, -1.67, 0), v(side * (x - 0.18), -7.63, 0), 0.27);
      b.model(
        'cupola',
        u,
        0.27,
        0,
        t === 0 ? 1.34 : 2.13,
        t === 0 ? 1.85 : 2.05,
        t === 0 ? 1.34 : 2.13,
        0,
        t === 0 ? { glass: '#53867b', frame: '#244c4b' } : {},
      );
      if (t === 4) {
        b.model('tree', side * (x + 4.08), -4.13, -0.6, 1.33, side === 1 ? 1.58 : 2.12, 1.45, side);
        b.model('island', side * (x + 2.52), -4.22, -0.6, 1.76, 3.8, 1.15);
      }
    }
    if (t === 4) {
      for (const yaw of [0, 0.55, -0.55])
        b.shape('ring', 'basic', metal, 0, -3.6, z - 1.73, x + 2, 9.65, 1.26, yaw);
      b.model('petal', 0, 5.9, z - 1.73, 2.21, 2.46, 2.21);
    }
  } else if (t === 1) {
    for (const k of [-1, 1]) {
      b.model('tower', k * (x + 1.08), 4.97, z + 0.19, 0.83, 5.9, 0.83, 0, { paint: brick, brace: trim });
      b.tube(metal, v(k * (x + 1.08), 5.14, z), v(k * (x + 5), -0.48, 0.16), 0.071);
      b.tube(trim, v(k * (x + 1.08), 5.14, z), v(k * (x + 1), -0.1, -z), 0.064);
      b.model('beacon', k * (x + 1.08), 4.99, z + 0.19, 0.38, 0.38, 0.38);
    }
    b.model('truss', 0, 4.84, z + 0.12, 1.45, 1.38, 4.54, PI / 2, { paint: brick, brace: trim });
    for (const k of [-1, 1]) b.box(trim, k * (x + 2.22), 4.16, z, 0.78, 1.42, 1.57);
  } else if (t === 2) {
    for (const k of [-1, 1]) {
      const u = k * (x + 0.18);
      for (let j = 0; j < 3; j++) {
        const a = u - k * j * 0.34,
          y = 3.82 - j * 0.86;
        b.box(j % 2 ? trim : brick, a, (y - 8) / 2, z + 0.48, 0.44, y + 8, 1.24);
        b.box('#ff6972', a, (y - 8) / 2, z + 1.13, 0.12, y + 8, 0.11, 0, 'flat');
      }
      b.model('marquee', k * (x - 1.65), -0.23, z - 0.62, 1.33, 1.47, 1.17);
    }
  } else if (t === 3) {
    for (const k of [-1, 1]) {
      b.model('tower', k * (x + 2.52), 4.37, -0.84, 1.32, 7.3, 1.48, 0, { paint: '#4c4340', brace: trim });
      b.model('chime', k * (x + 2.52), 0.49, -0.84, 1.87, 1.99, 1.87);
      b.tube(brass, v(k * (x + 4.68), 4.28, -0.84), v(k * (x + 0.36), 4.28, -0.84), 0.19);
    }
  } else if (t === 5) {
    for (const k of [-1, 1]) {
      const u = k * (x + 1.99);
      b.box(metal, u, -5.58, 0, 2.32, 15.9, d - 0.33);
      b.model('dial', u, 0.24, d / 2 + 0.03, 1.5, 1.5, 1.5);
      for (let j = 0; j < 3; j++)
        b.box(trim, u, 2.53 + j * 0.33, 0, 2.65 - j * 0.56, 0.21, d * 0.7 - j * 0.55);
      b.tube(brass, v(u, 1.43, 0), v(u, 4.64, 0), 0.128);
    }
  } else if (t === 6) {
    for (const k of [-1, 1]) {
      b.box(metal, k * (x + 0.27), -0.18, z + 0.41, 0.493, 10.7, 1.47);
      b.tube(trim, v(k * (x - 0.05), -1.19, z - 1.28), v(k * (x + 0.27), 4.87, z + 0.76), 0.136);
      b.tube(metal, v(k * (x + 0.27), 4.84, z + 0.41), v(k * (x - 1.58), 4.72, z + 0.41), 0.41);
    }
    b.model('beacon', 0, 4.57, z + 0.41, 2.66, 2.68, 2.33);
    b.model('aerial', x, -1.92, z, 1.15, 1.38, 1);
    for (let k = 0; k < 2; k++)
      b.shape('ring', 'flat', amber, 0, 6.22 + k * 1.33, z + 0.41, 1.91, 1.63, 0.57, 0, -PI / 2);
  } else if (t === 7) {
    for (const side of [-1, 1]) {
      const a = side * (x + 1.68);
      b.model('tower', a, 2.9, z, 0.98, 6.24, 0.95, 0, { paint: brick, brace: metal });
      art('dish', a, 3.7, z, 2.43, -0.23, side * 0.74, side * 0.21);
    }
    art('dish', 0, 6.82, z - 5.86, 4.28, 0.8, -0.34, 0.137);
    b.tube(metal, v(0, 6.9, z - 5.86), v(0, -9, z + 0.37), 0.63);
  } else if (t === 8) {
    b.shape('ring', 'basic', trim, 0, -0.72, z - 0.46, x + 0.29, x + 0.29, 4.21);
    b.shape('ring', 'flat', '#ffb891', 0, -0.72, z - 0.42, x - 0.35, x - 0.35, 1.67);
    for (const k of [-1, 1]) {
      art('petal', k * (x + 0.83), -0.6, 0, 3.57, 0.12, k * 0.23, -k * 0.32);
      art('island', k * (x + 0.78), -1.19, -0.6, 1.37);
      art('tree', k * (x + 0.7), -5.32, -0.6, 1.66, 0.05, k * 0.55, PI - k * 0.24);
    }
    art('petal', 0, x - 0.48, z - 0.56, 2.11, 0, 0.62);
  } else {
    b.shape('ring', 'basic', brass, 0, 1.72, z - 0.85, 6.86, 6.86, 3.47, 0.28);
    b.shape('ring', 'flat', '#ffce89', 0, 1.72, z - 0.85, 6.38, 6.38, 1.26, 0.28);
    art('letter', 1.14, 6.41, z - 0.83, 3.33, -0.54, -0.62, 0.28);
    for (let j = 0; j < 7; j++) {
      const k = j % 2 ? 1 : -1;
      art(
        'letter',
        k * (x + 1.48 + (j % 3) * 1.8),
        j * 2.15 - 6.59,
        1.61 - j * 0.8,
        1.3 - (j % 3) * 0.26,
        -0.46,
        -0.3 + k * 0.55,
        0.52 * k,
      );
    }
  }
}
export function distantHouse(b: Batch, body: Body, t: number) {
  const { w, h, d } = body;
  b.box(styles[t][0], 0, -h / 2, 0, w, h, d);
  b.box(styles[t][2], 0, -0.31, 0, w + 0.15, 0.65, d + 0.14);
  skyline(b, body, t);
}

// A backlit window wall with a projecting cornice and recessed side bays.
function bays(b: Batch, body: Body, t: number) {
  const { w, h, d } = body,
    X = w * 0.5,
    Z = d * 0.5;
  const [brick, metal, trim] = styles[t];
  const stone = t === 0 || t === 2 || t === 5,
    plants = t === 4 || t === 8,
    factory = t === 1 || t === 3;
  const spacing = plants ? 3.3 : 3.02,
    win = plants ? '#7db7ae' : t === 7 ? '#7cadd7' : t === 2 ? '#6f3f64' : '#375469';
  const rows = Math.max(1, Math.floor((h - 7.4) / spacing));
  const sill = (h - 7.4) / rows;
  b.box(brick, 0, -h * 0.5, 0, w - 0.09, h - 0.08, d - 0.075);
  b.box(metal, 0, -h + 0.23, 0, w + 0.08, 0.46, d + 0.09);
  if (t === 6) {
    for (let j = 0; j < 4; j++) {
      b.box(trim, 0, -3.62 - j * 7.64, 0, w, 3.21, d);
      for (const side of [-1, 1]) {
        b.shape('ring', 'basic', metal, side * 1.93, -3.22 - j * 7.64, Z + 0.04, 0.65, 0.65, 1.5);
        b.tube(blue, v(side * 1.93, -3.22 - j * 7.64, Z), v(side * 1.93, -3.22 - j * 7.64, Z + 0.044), 0.629);
        b.tube(
          trim,
          v(side * 1.93, -3.22 - j * 7.64, Z + 0.045),
          v(side * 1.93, -3.22 - j * 7.64, Z + 0.06),
          0.357,
        );
      }
    }
    return;
  }
  for (const side of [-1, 1]) {
    const x = side * X * 0.566;
    // The center channel doubles as the ladder well.
    b.box(metal, side * (X - 0.23), -h / 2, 0, 0.54, h, d + 0.19);
    b.box(trim, side * (X - 0.26), -h / 2, Z + 0.128, 0.123, h - 0.46, 0.121);
    b.box(metal, side * X, -h * 0.53, 0, 0.1, h * 0.85, d * 0.648);
    b.box(metal, x, -h * 0.5, -Z, 0.81 * X, h * 0.89, 0.13);
    if (factory) {
      b.box(metal, x, -h * 0.5, Z, 0.766 * X, h * 0.938, 0.06);
      b.box(charcoal, x, -h * 0.24, Z + 0.039, 0.737 * X, h * 0.453, 0.044);
      for (let j = 0; j < 4; j++) {
        const y = -h * (0.02 + j * 0.24);
        const start = v(x - X * 0.36, y, Z + 0.087),
          end = v(x + X * 0.36, y - h * 0.24, Z + 0.087);
        b.tube(brass, start, end, 0.117);
        b.tube(brass, v(end.x, start.y, end.z), v(start.x, end.y, start.z), 0.117);
        b.tube(trim, v(side * (X + 0.11), y, -Z + 0.33), v(side * (X + 0.11), y - h * 0.24, Z - 0.33), 0.09);
      }
    } else {
      const panes = plants ? 5 : 4;
      b.box(metal, x, -(h + 7.15) * 0.5, Z, 0.781 * X, h - 7.63, 0.084);
      for (let k = 0; k < rows; k++) {
        const y = -7.41 - sill * (k + 0.5);
        b.box(k % 3 === 0 ? trim : metal, side * X, y, 0, 0.159, sill * 0.78, d * 0.43);
        b.box(k % 3 === 1 ? trim : win, x, y, -Z - 0.081, 0.684 * X, sill * 0.677, 0.11);
        for (let j = 0; j < panes; j++) {
          const u = x + X * 0.767 * ((j + 0.5) / panes - 0.5);
          const light = (j + 2 * k + (side === 1 ? 1 : 0) + t) % 7 === 0;
          b.box(
            light ? cream : win,
            u,
            y,
            Z + 0.078,
            (X * 0.697) / panes,
            sill * (plants ? 0.938 : 0.723),
            0.09,
          );
          if (stone) b.box(cream, u, y + 0.061, Z + 0.168, (X * 0.697) / panes, 0.052, 0.07);
        }
        if (stone || plants) {
          b.box(trim, x, y - sill * 0.394, Z + 0.173, X * 0.812, 0.13, 0.414);
          if (t === 2 && k % 2 === 0) {
            b.box(brick, x, y - sill * 0.21, Z + 0.47, X * 0.803, 0.175, 0.098);
            for (let j = -4; j <= 4; j++)
              b.box(metal, x + j * 0.092 * X, y - sill * 0.32, Z + 0.47, 0.053, 0.73, 0.069);
          }
        }
      }
    }
    if (t === 7 || t === 9)
      for (let j = 0; j < 3; j++)
        b.box(
          j === 0 ? trim : metal,
          side * (X - 0.26 - j * 0.243),
          -0.5 * h,
          Z + 0.236,
          0.123,
          h - (j + 1) * 0.77,
          0.56,
        );
  }
  for (let k = 0; k <= rows; k++) {
    const y = -7.42 - k * sill;
    for (const side of [-1, 1])
      b.box(k === 0 ? trim : metal, side * (X + 1.11) * 0.5, y, 0, X - 0.86, k === 0 ? 0.29 : 0.16, d + 0.32);
  }
}

// Local signs mark each building's former use. Keep the face of the
// ladder clear, even where a cornice runs along both sides of the house.
function detail(b: Batch, t: number) {
  const id = 'houseArt' + t,
    map = b.surfaces.materials;
  if (!map.has(id))
    map.set(
      id,
      paintMark(
        640,
        448,
        (c, w, h) => {
          const [brick, metal, trim] = styles[t];
          c.fillStyle = metal;
          c.fillRect(0, 0, w, h);
          c.lineWidth = 8;
          c.strokeStyle = trim;
          c.strokeRect(12, 12, w - 24, h - 24);
          c.fillStyle = trim;
          c.textAlign = 'center';
          c.font = 'bold 42px monospace';
          if (t === 5) {
            c.fillStyle = amber;
            c.fillRect(29, 30, w - 58, 62);
            c.fillStyle = blue;
            c.fillText('DEPARTURES', w / 2, 77);
            const stops = ['WINTERGLASS', 'LANTERN', 'NORTH LENS', 'GROUND', 'ROOM 409'];
            c.font = 'bold 32px monospace';
            for (let i = 0; i < 5; i++) {
              const y = 119 + 60 * i;
              c.fillStyle = i % 2 ? '#20435a' : '#0c2a38';
              c.fillRect(33, y, 574, 49);
              c.textAlign = 'left';
              c.fillStyle = amber;
              c.fillText(['05:12', '06:36', '09:57', '10:10', '11:44'][i], 52, y + 36);
              c.fillStyle = cream;
              c.fillText(stops[i], 201, y + 36);
              c.fillStyle = i === 3 ? '#ff985d' : trim;
              c.fillText(i === 3 ? '--' : '0' + (i + 1), 529, y + 36);
            }
          } else if (t === 2) {
            c.fillStyle = brick;
            c.fillRect(24, 24, w - 48, h - 48);
            c.fillStyle = '#ffe39b';
            c.beginPath();
            c.arc(320, 190, 143, 0, 2 * PI);
            c.fill();
            for (let j = 0; j < 11; j++) {
              c.fillStyle = metal;
              c.fillRect(26 + 54 * j, 291 - 49 * Math.sin(j * 3), 46, 97 + 49 * Math.sin(j * 3));
            }
            c.fillStyle = cream;
            c.font = 'italic 800 195px "Barlow Condensed",Impact,sans-serif';
            c.lineWidth = 8;
            c.strokeStyle = metal;
            c.strokeText('409', 320, 258);
            c.fillText('409', 320, 258);
            c.fillStyle = metal;
            c.fillRect(24, 341, w - 48, 83);
            c.fillStyle = trim;
            c.font = 'bold 38px monospace';
            c.fillText('ONE NIGHT ONLY', 320, 398);
          } else if (t === 1) {
            c.fillStyle = trim;
            c.fillRect(31, 29, w - 62, h - 58);
            c.fillStyle = metal;
            for (let j = 0; j < 7; j++) {
              for (let k = 0; k < 4; k++) c.fillRect(63 + j * 77 + k * 16, 69, 7, 118);
              c.beginPath();
              c.moveTo(55 + j * 77, 169);
              c.lineTo(120 + j * 77, 85);
              c.strokeStyle = metal;
              c.stroke();
            }
            c.font = 'italic 800 112px "Barlow Condensed",Impact,sans-serif';
            c.fillText('TUESDAY', 320, 313);
            c.font = 'bold 29px monospace';
            c.fillText('NIGHT SHIFT   /   035', 320, 378);
          } else if (t === 0) {
            c.fillStyle = cream;
            c.font = 'italic 800 118px "Barlow Condensed",Impact,sans-serif';
            c.fillText('AIR MAIL', 320, 220);
            c.fillStyle = trim;
            c.font = 'bold 32px monospace';
            c.fillText('COLLECTION AT 10:10', 320, 313);
            for (let k = 0; k < 2; k++) {
              for (let j = 0; j < 16; j++) {
                c.fillStyle = j % 2 ? brick : trim;
                c.beginPath();
                const x = 38 + j * 35,
                  y = 49 + k * 312;
                c.moveTo(x, y);
                c.lineTo(x + 23, y);
                c.lineTo(x + 6, y + 36);
                c.lineTo(x - 17, y + 36);
                c.fill();
              }
            }
          } else if (t === 7) {
            c.fillStyle = cream;
            c.font = 'bold 23px monospace';
            c.fillText('PLATE 008    /    51° N', 320, 398);
            const stars = [
              [71, 129],
              [120, 77],
              [159, 111],
              [175, 247],
              [292, 328],
              [333, 206],
              [389, 172],
              [473, 298],
              [540, 121],
              [590, 243],
            ];
            c.lineWidth = 3;
            c.beginPath();
            for (const [x, y] of stars) c.lineTo(x, y);
            c.stroke();
            for (const [x, y] of stars) {
              c.beginPath();
              c.arc(x, y, 8, 0, 2 * PI);
              c.fill();
            }
          } else {
            c.fillStyle = cream;
            c.fillRect(23, 24, w - 46, h - 48);
            c.strokeStyle = brick;
            c.beginPath();
            c.moveTo(23, 24);
            c.lineTo(320, 259);
            c.lineTo(617, 24);
            c.moveTo(23, 424);
            c.lineTo(255, 214);
            c.moveTo(617, 424);
            c.lineTo(388, 214);
            c.stroke();
            c.fillStyle = '#ea6335';
            c.beginPath();
            c.arc(320, 251, 51, 0, 2 * PI);
            c.fill();
            c.fillStyle = cream;
            c.fillText('↑', 320, 264);
          }
        },
        true,
      ),
    );
  return id;
}

function ornaments(b: Batch, body: Body, t: number) {
  const { w, h, d } = body,
    X = w * 0.5,
    Z = d * 0.5;
  const [brick, metal, trim] = styles[t];
  for (const side of [-1, 1]) {
    const x = side * X * 0.566,
      room = X * 0.735;
    const label = side === -1;
    const art = () => {
      b.box(metal, x, -3.3, Z + 0.021, room, room * 0.685 + 0.23, 0.4);
      b.shape('plane', detail(b, t), '#fff', x, -3.3, Z + 0.241, room * 0.975, room * 0.674, 1);
    };
    if (t === 0) {
      if (label) {
        b.box(trim, x, -3.36, Z + 0.19, room, 5.11, 0.33);
        b.box(metal, x, -3.36, Z + 0.37, room - 0.41, 4.78, 0.25);
        b.model('dial', x, -3.09, Z + 0.6, 1.73, 1.73, 1.73);
        for (let j = -1; j <= 1; j++) b.box(brass, x + j * 0.48, -5.34, Z + 0.553, 0.085, 0.69, 0.134);
      } else {
        art();
        for (const y of [-1.33, -5.31, -5.61]) b.box(trim, x, y, Z + 0.11, room, 0.164, 0.27);
      }
    } else if (t === 1 || t === 3) {
      if (!label && t === 1) art();
      else if (label && t === 3) {
        b.box(metal, x, -2.91, Z + 0.073, room, 4.69, 0.18);
        b.model('chime', x, -4.97, Z + 1.12, 1.85, 2.18, 1.57);
        for (const k of [-1, 1]) b.box(brass, x + k * 2.36, -2.96, Z + 0.62, 0.27, 4.16, 1.47);
      } else {
        const size = t === 1 ? 1.09 : 1.24;
        b.shape(
          b.surfaces.geo('wheel', { paint: t === 1 ? trim : brick, spokes: cream }),
          'paint',
          '#fff',
          x,
          -3.24,
          Z + 0.97,
          size,
          1.166,
          size,
          0,
          PI * 0.5,
          side * 0.27,
        );
      }
      b.model('piston', x, -7.23, Z + 0.47, 1.06, 2.8, 1.04, 0, { bands: trim });
      if (t === 3) {
        for (let j = 0; j < 3; j++) {
          b.tube(
            j === 1 ? brass : metal,
            v(side * (X + 0.12), -h + 1, (j - 1) * 1.2),
            v(side * (X + 0.12), -0.58, (j - 1) * 1.2),
            j === 1 ? 0.422 : 0.26,
          );
        }
      }
    } else if (t === 2) {
      if (!label) art();
      else {
        b.model('marquee', x, -3.43, Z + 0.115, 1.67, 2.04, 1.57);
        for (const s of [-1, 1]) {
          for (let j = 0; j < 3; j++)
            b.box(
              j % 2 ? '#f95f5e' : trim,
              x,
              -3.43 + s * (1.46 + j * 0.27),
              Z + 0.18,
              5.31 - j * 0.63,
              0.112,
              0.113,
              0,
              j % 2 ? 'flat' : 'basic',
            );
        }
      }
    } else if (t === 4 || t === 8) {
      b.box(metal, x, -3.95, Z + 0.038, room, 6.58, 0.133);
      for (let j = 0; j < 5; j++) {
        b.box(
          t === 4 ? '#88bfad' : '#b776a6',
          x + (j - 2) * room * 0.183,
          -3.95,
          Z + 0.125,
          room * 0.168,
          6.32,
          0.114,
        );
        const wide = j % 2 === 1,
          a = x + (j - 2) * room * 0.25;
        b.tube(metal, v(a, -7.19, Z + 0.41), v(a, -(wide ? 11 : 9.42) - j * 0.63, Z + 0.33), 0.042);
        b.model('petal', a, -(wide ? 11 : 9.42) - j * 0.63, Z + 0.36, 0.54, 0.64, 0.54, j * 0.36, {
          bloom: trim,
        });
      }
      if (t === 4) {
        for (let j = 0; j < 5; j++) {
          const size = 1.4 + 0.29 * ((j * 3 + (label ? 2 : 1)) % 5);
          b.model('petal', x + (j - 2) * 0.94, -5.39, Z + 0.49, 1.11, size * 1.65, 1.13, j + 0.44, {
            bloom: j % 2 ? cream : '#ff673b',
          });
        }
        b.box(metal, x, -5.52, Z + 0.23, room, 0.466, 1.12);
      } else {
        b.shape(
          b.surfaces.geo('tree', { leaves: '#ea73a3', canopy: trim, bark: metal }),
          'paint',
          '#fff',
          x,
          -1.21,
          Z + 0.33,
          1.08,
          0.8,
          0.9,
          0,
          0,
          PI,
        );
        b.box(metal, x, -1.19, Z + 0.23, room, 0.466, 1.12);
      }
    } else if (t === 5) {
      if (!label) art();
      else {
        for (let k = -1; k <= 1; k++) {
          const u = x + k * 1.94;
          b.box(metal, u, -3.34, Z + 0.131, 1.8, 5.2, 0.45);
          b.box('#5898a6', u, -3.34, Z + 0.382, 1.46, 4.6, 0.11);
          for (let m = -2; m <= 2; m++) b.box(brass, u, -3.3 + m * 0.71, Z + 0.49, 1.5, 0.083, 0.22);
        }
      }
      b.model('tram', side * (X + 0.014), -11, -1.06, 1, 1.032, 1.28, (side * PI) / 2, {
        cabin: '#843e37',
        paint: trim,
      });
    } else if (t === 7 || t === 9) {
      if (!label) art();
      else {
        b.box(metal, x, -3.69, Z + 0.083, room, 6.57, 0.27);
        for (let k = 0; k < 3; k++) {
          const r = 2.18 - k * 0.47;
          b.shape(
            'ring',
            k === 1 ? 'flat' : 'basic',
            k === 1 ? amber : trim,
            x,
            -3.29,
            Z + 0.239 + k * 0.03,
            r,
            r,
            1.21,
            0,
            k === 2 ? 0.7 : 0,
          );
        }
        if (t === 7) b.model('dish', x, -3.35, Z + 1.16, 0.99, 0.99, 0.99, side * 0.4);
        else b.model('letter', x, -3.25, Z + 0.55, 1.21, 1.31, 1.13, side * 0.71);
      }
    }
    const width = t === 6 ? 2.15 : room;
    if (label) {
      b.box(metal, x, -6.44, Z + 0.455, width + 0.19, width * 0.1875 + 0.14, 0.41);
      b.shape('plane', plaque(b, t), '#fff', x, -6.44, Z + 0.678, width, width * 0.1875, 1);
    } else {
      for (let j = 0; j < 3; j++)
        b.box(j === 1 ? trim : metal, x, -6.22 - j * 0.24, Z + 0.14, width * 0.951, 0.157, 0.37);
    }
  }
}

export function signalHouse(b: Batch, body: Body, p: Finish, t: number, ladder?: Body) {
  const { w, d, h } = body;
  const [, metal, trim] = styles[t];
  // Studio can shrink a whole house into a single ledge. Keep the solid
  // footprint accurate even when the full facade would no longer fit.
  if (w < 6 || d < 4 || h < 8) {
    b.box(p.concrete, 0, -h / 2, 0, w, h, d, 0, 'deck');
    if (Math.min(w, d) > 0.7) seal(b, Math.min(3.41, w * 0.7, d * 0.7));
    return;
  }
  const rise = ladder ? Math.min(h, Math.max(0, body.y - ladder.y + ladder.h)) : 0;
  bays(b, body, t);
  ornaments(b, body, t);
  skyline(b, body, t);
  b.box(p.concrete, 0, -0.255, 0, w, 0.51, d, 0, 'deck');
  b.box(trim, 0, -0.52, -0.09, w + 0.29, 0.27, d + 0.221);
  b.box(metal, 0, -0.73, -0.09, w + 0.13, 0.18, d + 0.135);
  if (rise) b.box(blue, 0, -rise * 0.5, d / 2 + 0.017, 1.74, rise, 0.059);
  for (const s of [-1, 1]) {
    if (rise) b.box(sealGold, s * 0.91, -rise * 0.5, d / 2 + 0.079, 0.089, rise, 0.096, 0, 'flat');
    b.box(metal, 0, 0.004, s * (d * 0.5 - 0.26), w - 0.35, 0.013, 0.275);
    b.box(sealGold, s * (w * 0.5 - 0.22), 0.009, 0, 0.11, 0.018, d - 0.32);
    for (let i = 0; i < 5; i++) {
      const x = s * (w * 0.5 - 0.92 - i * 0.41);
      b.box(sealGold, x, 0.018, 0, 0.166, 0.02, d * 0.62, 0.208);
    }
  }
  seal(b, 3.41);
  b.shape('ring', 'flat', amber, 0, 0.047, 0, 1.789, 1.789, 0.36, 0, -PI * 0.5);
}
