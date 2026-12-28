// Deterministic cut list for the site and move guide. Run film.mjs first.
// Frames are sampled on a 160 BPM grid in the game's original 'Courier Heat'.
import { mkdirSync, linkSync, existsSync, unlinkSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { shots } from './shots.mjs';
const width = 1440,
  height = 810,
  rate = 30;
const out = 'public/reel',
  folder = 'build/film',
  edit = folder + '/edit';
mkdirSync(out, { recursive: true });
mkdirSync(edit, { recursive: true });
const clip = (id, n) => folder + '/' + id + '/' + n + '.jpg';
const run = (...args) =>
  execFileSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-nostdin', '-threads', '6', '-framerate', String(rate), ...args],
    { stdio: 'inherit' },
  );
const colour = [
  '-pix_fmt',
  'yuv420p',
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
];
const mp4 = [
  '-c:v',
  'libx264',
  '-threads',
  '8',
  '-preset',
  'medium',
  '-crf',
  '21',
  '-movflags',
  '+faststart',
  ...colour,
];
const webm = [
  '-c:v',
  'libvpx-vp9',
  '-threads',
  '8',
  '-crf',
  '34',
  '-b:v',
  '0',
  '-row-mt',
  '1',
  '-cpu-used',
  '5',
  ...colour,
];
const moves = ['vault', 'swing', 'mantle', 'balance', 'slide', 'wall', 'twist', 'roll'];
if (!process.argv.includes('edit'))
  for (const id of moves) {
    const { frames } = shots.find(s => s.id === id);
    const args = [
      '-i',
      clip(id, '%d'),
      '-frames:v',
      String(frames),
      '-vf',
      'scale=960:540:out_color_matrix=bt709',
      '-an',
    ];
    run(...args, ...mp4, out + '/' + id + '.mp4');
    run(...args, ...webm, out + '/' + id + '.webm');
    console.log(id, frames);
  }
const list = [
  ['yard', 4, 0.04, 0.92],
  ['vault', 4, 0.04, 0.97],
  ['slide', 4, 0.1, 0.92],
  ['wall', 4, 0.04, 0.94],
  ['swing', 6, 0.03, 0.99],
  ['mantle', 4, 0.14, 0.91],
  ['balance', 2, 0.12, 0.93],
  ['twist', 4, 0.12, 0.89],
  ['region-1', 2, 0.15, 0.66],
  ['region-2', 2, 0.54, 0.95],
  ['region-3', 2, 0.52, 0.97],
  ['region-4', 2, 0.56, 0.99],
  ['region-5', 4, 0.27, 0.99],
  ['region-6', 2, 0.6, 0.96],
  ['region-7', 2, 0.21, 0.85],
  ['drop', 6, 0.04, 0.99],
  ['roll', 4, 0.14, 0.98],
  ['region-8', 2, 0.13, 0.68],
  ['region-9', 4, 0.02, 0.97],
  ['skyward', 6, 0.04, 0.99],
  ['logo', 10],
];
let cursor = 0,
  beat = 0;
const lockup = readFileSync('public/art/uprift.svg', 'utf8')
  .replace('#101d30', '#fff8e5')
  .replace('<svg ', '<svg width="826" height="224" ');
async function endcard(k, n) {
  const a = 1 - Math.pow(1 - Math.min(1, k / 12), 4);
  const zoom = 0.77 + 0.194 * a + (0.036 * k) / n,
    top = height * 0.453 - 112 * zoom;
  const svg =
    '<svg width="1440" height="810" xmlns="http://www.w3.org/2000/svg">' +
    '<path fill="#101d30" d="M0 0H1440V810H0Z"/>' +
    '<g transform="translate(' +
    ((1 - a) * 380 - (32 * k) / n) +
    ',0) skewX(-12)">' +
    '<path fill="#15263b" d="M218 0H494V810H218ZM1289 0H1404V810H1289Z"/>' +
    '<path fill="#1a2b40" d="M195 0H206V810H195ZM1266 0H1277V810H1266Z"/></g>' +
    '<g transform="translate(' +
    (width / 2 - 413 * zoom + width * (1 - a)) +
    ',' +
    top +
    ') scale(' +
    zoom +
    ')">' +
    lockup +
    '</g>' +
    '<g transform="translate(' +
    (width / 2 - 350 - (1 - a) * 900) +
    ',534) skewX(-16)"><path d="M0 0h132v14H0zm567 0h133v14H567z" fill="#ff5424"/></g>' +
    '<text font-family="DejaVu Sans" font-size="23" font-weight="bold" text-anchor="middle" letter-spacing="3" fill="#fff8e5" x="720" y="550" opacity="' +
    Math.max(0, Math.min(1, (k - 9) / 9)) +
    '">PLAY IN YOUR BROWSER</text></svg>';
  return sharp(Buffer.from(svg)).jpeg({ quality: 96, chromaSubsampling: '4:4:4' }).toBuffer();
}
for (const [id, beats, a, b] of list) {
  beat += beats;
  const end = Math.round(((beat * 60) / 160) * rate),
    frames = end - cursor;
  const last = (shots.find(s => s.id === id)?.frames || 0) - 1;
  for (let i = 0; i < frames; i++) {
    const file = edit + '/' + cursor + '.jpg';
    if (existsSync(file)) unlinkSync(file);
    if (id === 'logo') writeFileSync(file, await endcard(i, frames));
    else linkSync(clip(id, Math.round((a + ((b - a) * i) / (frames - 1)) * last)), file);
    cursor++;
  }
}
const duration = cursor / rate;
const args = [
  '-i',
  edit + '/%d.jpg',
  '-i',
  'public/audio/01.mp3',
  '-t',
  String(duration),
  '-af',
  'afade=t=in:d=0.11,afade=t=out:st=' + (duration - 1.47) + ':d=1.44',
  '-vf',
  'scale=1280:720:out_color_matrix=bt709,fade=t=out:st=' + (duration - 0.5) + ':d=0.5',
];
run(...args, ...mp4, '-c:a', 'aac', '-b:a', '160k', out + '/trailer.mp4');
run(...args, ...webm, '-c:a', 'libopus', '-b:a', '128k', out + '/trailer.webm');
console.log(cursor + ' frames, ' + duration + ' seconds');
