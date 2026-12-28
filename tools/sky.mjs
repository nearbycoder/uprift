import { Worker, workerData, parentPort, isMainThread } from 'node:worker_threads';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const width = 2048,
  height = 1024,
  workers = 8;
if (isMainThread) {
  const module = new WebAssembly.Module(readFileSync('build/weather.wasm'));
  const data = await Promise.all(
    Array.from(
      { length: workers },
      (_, index) =>
        new Promise((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: { module, index } });
          worker.once('message', resolve);
          worker.once('error', reject);
        }),
    ),
  );
  await sharp(Buffer.concat(data), { raw: { width, height, channels: 3 } })
    .webp({ quality: 93, smartSubsample: true })
    .toFile('public/models/clouds.webp');
} else {
  const api = (await WebAssembly.instantiate(workerData.module)).exports;
  api.__wasm_call_ctors?.();
  const n = (width * height * 3) / workers,
    p = api.blood_alloc(n, 16);
  api.sky_scan(p, n, (workerData.index * height) / workers, width, height);
  parentPort.postMessage(new Uint8Array(api.memory.buffer, p, n));
}
