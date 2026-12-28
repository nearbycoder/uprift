import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({
  headless: true,
  channel: 'chromium',
  args: process.env.SW
    ? ['--no-sandbox', '--enable-unsafe-swiftshader']
    : [
        '--no-sandbox',
        '--ignore-gpu-blocklist',
        '--use-angle=vulkan',
        '--enable-features=Vulkan',
        '--use-vulkan=native',
        '--enable-unsafe-webgpu',
      ],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', e => console.error(e));
  page.on('console', c => {
    if (c.type() !== 'debug') console.log(c.type(), c.text().slice(0, 560));
  });
  await page.goto(server.resolvedUrls.local[0] + 'play/' + (process.argv[2] || ''));
  await page.waitForFunction(() => window.lab, undefined, { timeout: 20000 });
  await page.waitForTimeout(1800);
  console.log(await page.evaluate(() => [document.body.innerText, window.lab.view.renderer.info.render]));
  await page.screenshot({ path: 'build/' + (process.env.OUT || '') + 'yard.png' });
  await page.keyboard.down('Shift');
  await page.keyboard.down('w');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'build/' + (process.env.OUT || '') + 'run.png' });
  await page.waitForTimeout(500);
  await page.keyboard.down('Space');
  await page.waitForTimeout(440);
  await page.screenshot({ path: 'build/' + (process.env.OUT || '') + 'jump.png' });
  console.log(await page.evaluate(() => [document.body.innerText, { ...window.lab.sim.runner }]));
} finally {
  await browser.close();
  await server.close();
}
