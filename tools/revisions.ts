import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
export const digest = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16);
export function revisions() {
  const bundle = ['uprift.wasm'];
  for (const dir of ['models', 'audio', 'parts']) {
    for (const file of readdirSync('public/' + dir).sort()) {
      if (/\.(glb|webp|mp3)$/.test(file)) bundle.push(dir + '/' + file);
    }
  }
  return Object.fromEntries(bundle.map(path => [path, digest('public/' + path)]));
}
