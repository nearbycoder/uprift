import { chromium } from 'playwright';
import { createServer } from 'vite';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  headless: true,
  channel: 'chromium',
  args: [
    '--no-sandbox',
    '--ignore-gpu-blocklist',
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--use-vulkan=native',
    '--enable-unsafe-webgpu',
  ],
});
try {
  const w = +(process.env.WIDTH ?? 1360),
    h = Math.round((w * 9) / 16);
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => console.error(e));
  page.on('console', c => {
    if (!['debug', 'info', 'log'].includes(c.type())) console.log(c.type(), c.text().slice(0, 200));
  });
  await page.goto(server.resolvedUrls.local[0] + 'play/?q=2&studio');
  await page.waitForFunction(() => window.lab, undefined, { timeout: 45000 });
  await page.addStyleTag({ content: '#ui,#instruments,.hud{display:none!important}' });
  mkdirSync('build/captures', { recursive: true });
  const street = process.env.SHOP;
  const list = process.argv.slice(2).length
    ? process.argv.slice(2).map(Number)
    : street
      ? Array.from({ length: 10 }, (_, i) => i * 12 + 1)
      : [-1, 12, 24, 36, 48, 60, 72, 84, 96, 108];
  const frames = [];
  for (const [i, j] of list.entries()) {
    await page.evaluate(
      ({ j, street }) => {
        const { goto, view, sim } = window.lab;
        goto(j);
        view.chase.pitch = 0.14;
        if (!street) return;
        const b = sim.bodies.find(n => n.zone === j + 1 && n.route === 5 && n.tag === 5);
        const k = sim.bodies.find(n => n.zone === j + 1 && n.kind === 22);
        const yaw = Math.atan2(k.x - b.x, b.z - k.z);
        sim.spawn({ x: b.x, y: b.y, z: b.z }, { fx: Math.sin(yaw), fz: -Math.cos(yaw) });
        sim.tick({});
        view.chase.reset(yaw);
        view.avatar.reset();
        view.compose = c => {
          c.position.set(
            b.x - 2.94 * Math.sin(yaw) - 1.81 * Math.cos(yaw),
            b.y + 2.02,
            b.z + 2.94 * Math.cos(yaw) - 1.81 * Math.sin(yaw),
          );
          c.lookAt(k.x, b.y + 1.41, k.z);
          c.fov = 46;
          c.updateProjectionMatrix();
        };
      },
      { j, street },
    );
    await page.waitForTimeout(1370);
    const data = await page.screenshot({ path: 'build/captures/' + (street ? 'shop-' : '') + j + '.png' });
    console.log(
      j,
      await page.evaluate(() => [
        lab.view.backend,
        lab.view.renderer.info.render.triangles,
        lab.sim.bodies.length,
      ]),
    );
    frames.push({
      input: await sharp(data).resize(450).png().toBuffer(),
      left: (i % 2) * 450,
      top: Math.floor(i / 2) * 253,
    });
  }
  await sharp({
    create: { width: 900, height: Math.ceil(list.length / 2) * 253, channels: 3, background: 'black' },
  })
    .composite(frames)
    .jpeg()
    .toFile(street ? 'build/counters.jpg' : 'build/regions.jpg');
} finally {
  await browser.close();
  await server.close();
}
