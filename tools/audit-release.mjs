import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import assert from 'node:assert/strict';
import { tracks } from '../audio/catalog.ts';
import { cast, defaultOption } from '../game/characters/wardrobe.ts';
import { featured } from '../game/modes/featured.ts';
import { regions } from '../worlds/atlas.ts';
import { pieces } from '../editor/kit.ts';
const read = p => readFileSync(p, 'utf8');
const docs = dir =>
  readdirSync(dir)
    .filter(file => file.endsWith('.md'))
    .map(file => dir + '/' + file);
const requireFile = path => {
  assert.ok(existsSync(path), 'Missing ' + path);
  assert.ok(statSync(path).size > 0, 'Empty ' + path);
};
let links = 0;
for (const file of [...docs('.'), ...docs('docs')]) {
  for (const [, link] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
    const local = link.split('#')[0];
    if (!local || local.includes('://')) continue;
    const target = relative(process.cwd(), resolve(dirname(file), local));
    assert.ok(!target.startsWith('..'), target);
    requireFile(target);
    links++;
  }
}
for (const [, file] of (read('index.html') + read('website/media.ts')).matchAll(
  /\/blob\/main\/([\w.\/-]+)/g,
)) {
  requireFile(file);
  links++;
}
for (const path of [
  'LICENSE',
  'public/uprift.wasm',
  'public/art/liftoff.webp',
  'public/art/uprift.svg',
  'public/reel/flight.vtt',
])
  requireFile(path);
assert.equal(read('LICENSE'), read('public/licenses/uprift.txt'));
for (const entry of tracks) requireFile('public/audio/' + entry.file);
for (const item of pieces) requireFile('public/parts/' + item.asset + '.webp');
for (const entry of featured) requireFile('public/photos/' + entry.id + '.webp');
for (const { index } of regions) requireFile('public/photos/region-' + index + '.webp');
for (let n = 0; n < cast.length; n++) {
  const coat = defaultOption(n, 'shell');
  for (const key of ['face', 'standard', 1, 2, 5])
    if (key !== coat) requireFile('public/couriers/' + n + '-' + key + '.webp');
}
for (const clip of ['trailer', 'vault', 'swing', 'mantle', 'balance', 'slide', 'wall', 'twist', 'roll']) {
  for (const ext of ['webm', 'mp4']) requireFile('public/reel/' + clip + '.' + ext);
}
console.log(
  'Checked',
  links,
  'local references, all wardrobe images, districts, soundtrack, material previews, films and release notices.',
);
