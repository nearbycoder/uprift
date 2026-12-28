import { readFileSync } from 'node:fs';
import sharp from 'sharp';
const module = new WebAssembly.Module(readFileSync('build/weather.wasm'));
const api = (await WebAssembly.instantiate(module)).exports;
api.__wasm_call_ctors?.();
const width = 512,
  n = width * width * 3,
  p = api.blood_alloc(n * 2, 16);
api.sky_paving(p, 2 * n, width);
for (const [j, name] of ['paving-normal', 'paving-arm'].entries()) {
  const bytes = Buffer.from(api.memory.buffer, p + j * n, n);
  await sharp(bytes, { raw: { width, height: width, channels: 3 } })
    .webp({ lossless: true, effort: 5 })
    .toFile('public/models/' + name + '.webp');
}
