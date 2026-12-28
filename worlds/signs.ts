import { paintMark } from '../engine/rendering/decals.ts';
import type { Batch } from '../engine/rendering/batch.ts';
import type { Body } from '../engine/abi.ts';
import type { Finish } from './architecture.ts';
import { counters } from './shops.ts';
export const postBlue = '#39efff';
const cream = '#fff7df',
  blue = '#0e354b';

function envelope(c: CanvasRenderingContext2D, x: number, y: number, w: number, ink: string) {
  c.save();
  c.translate(x, y);
  c.scale(w / 100, w / 100);
  c.lineWidth = 6;
  c.strokeStyle = ink;
  c.lineJoin = 'round';
  c.strokeRect(-50, -33, 100, 66);
  c.beginPath();
  c.moveTo(-49, -32);
  c.lineTo(0, 4);
  c.lineTo(49, -32);
  c.moveTo(-49, 32);
  c.lineTo(-12, -6);
  c.moveTo(49, 32);
  c.lineTo(12, -6);
  c.stroke();
  c.restore();
}
function glazing(c: CanvasRenderingContext2D, w: number, h: number) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#122a3c');
  sky.addColorStop(0.47, '#326785');
  sky.addColorStop(1, '#122933');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 19; i++) {
    const y = h * (0.31 + ((i * 11) % 8) * 0.044);
    c.fillStyle = i % 3 ? '#234156' : '#173b4d';
    c.fillRect((w * i) / 19, y, w / 19 + 2, h);
    c.fillStyle = '#34637c';
    for (let j = 0; y + 19 * j < h; j++)
      if ((i + j) % 3) c.fillRect((w * (i + 0.15)) / 19, y + 19 * j + 5, w * 0.03, 7);
  }
  c.save();
  c.transform(1, 0, -0.65, 1, w * 0.42, 0);
  c.fillStyle = '#b4edff20';
  for (const [x, d] of [
    [0, 0.19],
    [0.211, 0.045],
    [0.78, 0.06],
    [0.93, 0.14],
    [1.12, 0.16],
  ])
    c.fillRect(w * x, 0, w * d, h);
  c.restore();
  c.fillStyle = '#07162080';
  c.fillRect(0, 0, w, h * 0.112);
}
function shopKit(batch: Batch) {
  const mats = batch.surfaces.materials;
  if (mats.has('door')) return;
  mats.set(
    'door',
    paintMark(
      320,
      388,
      (c, w, h) => {
        glazing(c, w, h);
        c.translate(164, 179);
        c.rotate(-0.098);
        c.lineWidth = 3;
        c.strokeStyle = cream;
        c.beginPath();
        c.moveTo(-93, 0);
        c.lineTo(0, -100);
        c.lineTo(93, 0);
        c.stroke();
        c.fillStyle = cream;
        c.fillRect(-105, -10, 210, 100);
        c.fillStyle = '#b83a20';
        c.fillRect(-100, -5, 200, 90);
        c.font = 'italic 800 76px "Barlow Condensed",Impact,sans-serif';
        c.fillStyle = cream;
        c.fillText('OPEN', -67, 66, 147);
      },
      true,
    ),
  );
  mats.set('highlights', paintMark(864, 416, glazing, true));
  mats.set(
    'postbox',
    paintMark(
      384,
      160,
      (c, w, h) => {
        c.fillStyle = '#eee5d1';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#ef4d25';
        c.fillRect(5, 5, w - 10, h - 10);
        c.fillStyle = cream;
        c.font = 'bold 34px monospace';
        c.fillText('LETTERS', 156, 62);
        envelope(c, 90, 50, 64, cream);
        c.fillStyle = blue;
        c.fillRect(47, 88, 290, 46);
        c.fillStyle = '#080f17';
        c.fillRect(47, 88, 290, 15);
      },
      true,
    ),
  );
}
export function postOffice(batch: Batch, b: Body, p: Finish, theme: number) {
  const { w, h, d } = b;
  const { name, colour } = counters[theme];
  const mats = batch.surfaces.materials;
  shopKit(batch);
  const key = 'shop' + theme;
  if (!mats.has(key))
    mats.set(
      key,
      paintMark(
        1024,
        128,
        (c, width, height) => {
          c.fillStyle = colour;
          c.fillRect(0, 0, width, height);
          c.fillStyle = cream;
          c.fillRect(0, 0, 162, 128);
          envelope(c, 81, 64, 93, colour);
          c.font = 'italic 800 105px "Barlow Condensed",Impact,sans-serif';
          c.fillText(name.toUpperCase(), 201, 100, 646);
          c.lineWidth = 2;
          c.strokeStyle = cream;
          c.strokeRect(889, 16, 110, 96);
          c.font = 'bold 24px monospace';
          c.fillText('DEPOT', 908, 48);
          c.font = 'bold 58px monospace';
          c.fillText(String(theme + 1).padStart(2, '0'), 909, 101);
        },
        true,
      ),
    );
  batch.model('kiosk', 0, 0, 0, w / 6.14, h / 7.57, d / 3.35, 0, {
    brick: p.fascia,
    canvas: colour,
    trim: cream,
    windows: p.shade,
    metal: blue,
  });
  batch.shape('plane', key, '#fff', 0, -h * 0.0834, d * 0.498, w * 0.94, h * 0.0945, 1);
  batch.shape('plane', 'door', '#fff', -w * 0.324, -h * 0.276, d * 0.449, w * 0.226, h * 0.216, 1);
  batch.shape('plane', 'postbox', '#fff', -w * 0.324, -h * 0.428, d * 0.491, w * 0.165, h * 0.057, 1);
  batch.shape('plane', 'highlights', '#fff', w * 0.13, -h * 0.289, d * 0.445, w * 0.626, h * 0.246, 1);
  batch.shape('plane', 'freight', '#fff', -w * 0.076, -h * 0.442, d * 0.497, w * 0.132, h * 0.048, 1);
  for (let j = 0; j < 6; j++)
    batch.shape(
      'ball',
      'flat',
      '#ffdfa0',
      w * (-0.402 + j * 0.16),
      -h * 0.173,
      d * 0.566,
      0.055,
      0.081,
      0.055,
    );
  for (const s of [-1, 1]) {
    batch.shape(
      'plane',
      'airmail',
      '#fff',
      s * w * 0.512,
      -0.56 * h,
      0,
      d * 0.75,
      h * 0.115,
      1,
      (s * Math.PI) / 2,
    );
    batch.box(postBlue, s * w * 0.47, -h * 0.174, d * 0.497, 0.08, h * 0.05, 0.035, 0, 'flat');
    if (theme === 4 || theme === 8)
      batch.model(
        'petal',
        w * s * 0.37,
        -0.1,
        -d * 0.4,
        1.12,
        1.3,
        1.21,
        0,
        theme === 8 ? { blade: '#dc98c4', bloom: '#f6e5cf', edge: '#f67db1' } : {},
      );
  }
}
export function stamp(batch: Batch) {
  const mats = batch.surfaces.materials;
  if (!mats.has('stamp'))
    mats.set(
      'stamp',
      paintMark(
        384,
        384,
        c => {
          c.fillStyle = blue;
          c.beginPath();
          c.arc(192, 192, 189, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = postBlue;
          c.lineWidth = 14;
          c.beginPath();
          c.arc(192, 192, 172, 0, Math.PI * 2);
          c.stroke();
          c.translate(192, 192);
          c.rotate(-0.17);
          envelope(c, 0, 0, 182, cream);
          for (const s of [-1, 1])
            for (let j = -2; j <= 2; j++) {
              c.fillStyle = postBlue;
              c.fillRect(j * 24 - 5, s * 99 - 4, 10, 8);
            }
        },
        true,
      ),
    );
  batch.shape('plane', 'stamp', '#fff', 0, 0.029, 0, 2.6, 2.6, 1, 0, -Math.PI / 2);
}
