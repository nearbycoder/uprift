import { revisions, digest } from './revisions.ts';
import { statSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

// This manifest deliberately omits the marketing site, footage, private
// game data and Twitch callback. All scope paths work under subdirectories.
const files = { ...revisions() };
for (const name of readdirSync('dist/assets').sort()) {
  if (!/^site-/.test(name)) files['assets/' + name] = digest('dist/assets/' + name);
}
files['play/index.html'] = digest('dist/play/index.html');
files['mark.svg'] = digest('dist/mark.svg');
files['art/liftoff.webp'] = digest('dist/art/liftoff.webp');
let bytes = 0;
const integrity = [];
const paths = Object.entries(files).map(([file, rev]) => {
  const built = 'dist/' + file;
  if (digest(built) !== rev) throw Error('Output differs from source ' + file);
  bytes += statSync(built).size;
  integrity.push('sha256-' + createHash('sha256').update(readFileSync(built)).digest('base64'));
  return file.startsWith('assets/') || file === 'mark.svg' || file === 'art/liftoff.webp'
    ? file
    : file + '?rev=' + rev;
});
const code = readFileSync('tools/cache-worker.js', 'utf8');
const release = createHash('sha256').update(JSON.stringify(files)).update(code).digest('hex').slice(0, 16);
writeFileSync(
  'dist/play/worker.js',
  'self.UPRIFT_PACK = ' + JSON.stringify({ paths, integrity, release, bytes }) + ';\n' + code,
);
console.log('Optional offline game ·', paths.length, 'files ·', (bytes / 1e6).toFixed(2), 'MB ·', release);
