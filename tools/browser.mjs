import { chromium, firefox, webkit } from 'playwright';
import { createServer, preview } from 'vite';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';

const vulkan = [
  '--ignore-gpu-blocklist',
  '--use-angle=vulkan',
  '--enable-features=Vulkan',
  '--use-vulkan=native',
  '--enable-unsafe-webgpu',
];
const gpu = process.env.SW ? ['--enable-unsafe-swiftshader'] : vulkan;
export async function browse(body, name = process.env.BROWSER || 'chromium') {
  const web = { chromium, firefox, webkit }[name];
  let server, browser;
  try {
    let url = process.env.UPRIFT_URL;
    if (!url) {
      if (process.env.BUILD) {
        server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
      } else {
        server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
        await server.listen();
      }
      url = server.resolvedUrls.local[0];
    }
    browser = await web.launch({
      ...(process.env.UPRIFT_BROWSER_PATH ? { executablePath: process.env.UPRIFT_BROWSER_PATH } : {}),
      headless: !process.env.WINDOWED,
      ...(name === 'chromium'
        ? { channel: 'chromium', args: ['--no-sandbox', ...gpu] }
        : name === 'firefox'
          ? { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false } }
          : {}),
    });
    mkdirSync('build/checks', { recursive: true });
    await body(browser, url);
  } finally {
    await browser?.close();
    await server?.close();
  }
}
export function log(page, errors = []) {
  page.setDefaultTimeout(22000);
  page.on('pageerror', e => {
    console.error(e);
    errors.push(e.message);
  });
  page.on('console', msg => {
    if (['error', 'warning'].includes(msg.type())) {
      const text = msg.text().slice(0, 800);
      console.log(msg.type(), text);
      if (msg.type() === 'error' && !text.includes('404 (Not Found)')) errors.push(text);
    }
  });
  page.on('response', r => {
    if (r.status() >= 400) errors.push([r.url(), r.status()]);
  });
  return errors;
}
export async function shot(page, label) {
  if (process.env.HEADLESS_CI) return;
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'build/checks/' + label + '.png', animations: 'disabled' });
}
export async function sheet(list, title = 'tests', width = 495, columns = 2) {
  if (process.env.HEADLESS_CI) return;
  const inputs = [];
  let y = 0,
    max = 0;
  for (const [idx, src] of list.entries()) {
    const image = sharp('build/checks/' + src + '.png');
    const input = await image.resize(width).png().toBuffer();
    const { height } = await sharp(input).metadata();
    inputs.push({ input, left: (idx % columns) * width, top: y });
    max = Math.max(max, height);
    if (idx % columns === columns - 1 || idx === list.length - 1) {
      y += max;
      max = 0;
    }
  }
  await sharp({ create: { width: width * columns, height: y, channels: 3, background: '#18293b' } })
    .composite(inputs)
    .jpeg({ quality: 91 })
    .toFile('build/' + title + '.jpg');
}
export async function launch(page, url, expected = undefined) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#hud,.wait h2'), undefined, { timeout: 60000 });
  const msg = page.locator('.wait h2');
  assert.ok(!(await msg.count()), (await page.locator('body').innerText()).slice(0, 520));
  if (expected) await page.waitForSelector('[data-screen="' + expected + '"]', { state: 'attached' });
  await page.waitForFunction(
    () =>
      document.querySelector('#area')?.textContent || document.querySelector('#overlay')?.childElementCount,
    undefined,
    { timeout: 30000 },
  );
}
