import * as T from 'three/webgpu';

type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
export function paintMark(width: number, height: number, painter: Painter, flat = false) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const brush = canvas.getContext('2d')!;
  painter(brush, width, height);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const Mat = flat ? T.MeshBasicMaterial : T.MeshLambertMaterial;
  return new Mat({ map, alphaTest: 0.35 });
}

const paper = '#fffcef',
  navy = '#142a38',
  signal = '#ff5323';
function headline(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  w: number,
  color: string,
) {
  c.save();
  c.font = 'italic 800 ' + size + 'px "Barlow Condensed",Impact,sans-serif';
  c.fillStyle = color;
  c.fillText(text, x, y, w);
  c.restore();
}
function mono(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  c.font = 'bold ' + size + 'px monospace';
  c.fillStyle = color;
  c.fillText(text, x, y);
}

export function printKit(bin: Map<string, T.Material>) {
  bin.set(
    'under',
    paintMark(1024, 416, (c, w, h) => {
      c.fillStyle = navy;
      c.fillRect(0, 0, w, h);
      c.fillStyle = signal;
      c.beginPath();
      c.moveTo(763, 0);
      c.lineTo(1024, 0);
      c.lineTo(1024, h);
      c.lineTo(662, h);
      c.fill();
      c.fillStyle = paper;
      c.fillRect(42, 48, 90, 4);
      mono(c, '01   /   UNDERPASS', 160, 62, 34, paper);
      headline(c, 'SLIDE', 36, 360, 349, 606, paper);
      c.strokeStyle = paper;
      c.lineWidth = 24;
      for (let j = 0; j < 2; j++) {
        c.beginPath();
        c.moveTo(761, 126 + j * 81);
        c.lineTo(864, 204 + j * 81);
        c.lineTo(968, 126 + j * 81);
        c.stroke();
      }
      c.strokeStyle = paper;
      c.lineWidth = 1.5;
      c.strokeRect(11, 11, w - 22, h - 22);
    }),
  );
  bin.set(
    'warning',
    paintMark(512, 64, (c, w, h) => {
      c.fillStyle = '#ffbf43';
      c.fillRect(0, 0, w, h);
      c.fillStyle = navy;
      c.transform(1, 0, -0.66, 1, 0, 0);
      for (let i = 0; i < 10; i++) c.fillRect(i * 64, 0, 32, 64);
    }),
  );
  bin.set(
    'airmail',
    paintMark(672, 250, (c, w, h) => {
      c.fillStyle = navy;
      c.fillRect(0, 0, w, h);
      c.fillStyle = signal;
      c.fillRect(0, 0, 21, h);
      headline(c, 'UPRIFT', 42, 178, 216, 552, paper);
      mono(c, 'MUNICIPAL AIR MAIL    /    09', 52, 223, 27, paper);
      c.fillStyle = signal;
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.moveTo(584 + 23 * j, 38);
        c.lineTo(598 + 23 * j, 38);
        c.lineTo(568 + 23 * j, 153);
        c.lineTo(554 + 23 * j, 153);
        c.fill();
      }
    }),
  );
  bin.set(
    'freight',
    paintMark(512, 256, (c, w, h) => {
      c.fillStyle = paper;
      c.fillRect(0, 0, w, h);
      c.fillStyle = navy;
      c.fillRect(0, 0, w, 54);
      mono(c, 'LIFT FREIGHT  //  YD-27', 24, 38, 32, paper);
      headline(c, '04', 19, 226, 190, 190, navy);
      for (let j = 0; j < 44; j++) {
        c.fillStyle = navy;
        c.fillRect(j * 6.8 + 187, 82, 2 + ((j * 31) % 4), 106);
      }
      mono(c, 'U04  566  42  71', 201, 228, 26, navy);
    }),
  );
  bin.set(
    'arrowPaint',
    paintMark(512, 512, c => {
      for (let j = 0; j < 3; j++) {
        c.strokeStyle = paper;
        c.lineWidth = 46;
        c.beginPath();
        c.moveTo(74, 179 + 124 * j);
        c.lineTo(256, 68 + 124 * j);
        c.lineTo(438, 179 + 124 * j);
        c.stroke();
      }
    }),
  );
  bin.set(
    'stripe',
    paintMark(128, 512, (c, w, h) => {
      c.fillStyle = signal;
      c.fillRect(0, 0, w, h);
      c.fillStyle = paper;
      c.fillRect(28, 0, 9, h);
      for (let j = 0; j < 9; j++) c.fillRect(52, 10 + 57 * j, 42, 18);
    }),
  );
}
