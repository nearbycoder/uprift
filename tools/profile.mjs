// Run a reproducible path including the measured HUD, renderer and 120 Hz
// simulation. Sample rAF separately from main-thread submission cost.
import { browse, launch, log } from './browser.mjs';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
const q = Number(process.env.Q ?? 1);
const w = Number(process.env.W ?? 1440),
  h = Number(process.env.H ?? 900);
const count = Number(process.env.N ?? 920);
const label = process.env.OUT ?? 'profile' + q + (process.env.GL ? '-gl' : '');
await browse(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = log(page);
  await launch(page, url + 'play/?studio&new&q=' + q + (process.env.GL ? '&gl' : ''), 'play');
  const data = await page.evaluate(
    async ([count, capture]) => {
      const { app, view, sim } = window.lab;
      cancelAnimationFrame(app.raf);
      const { yardLine } = await import('/game/movement/yard-line.ts');
      const { STATE } = await import('/engine/abi.ts');
      const drive = yardLine(sim),
        run = app.run;
      const next = () => new Promise(requestAnimationFrame);
      const chase = view.chase,
        cam = chase.camera,
        root = view.avatar.root;
      const toScreen = root.position.clone(),
        was = cam.position.clone();
      const values = [],
        images = [],
        moments = [];
      let previousRange = 1,
        previousMode = -1,
        lastY = 0;
      const canvas = document.createElement('canvas');
      canvas.width = 416;
      canvas.height = Math.round((416 * innerHeight) / innerWidth);
      const ctx = canvas.getContext('2d');
      for (let j = 0; j < 27; j++) {
        await next();
        view.frame(sim, 1, 1 / 60);
      }
      let before = await next();
      for (let i = 0; i < count; i++) {
        const now = await next(),
          start = performance.now();
        for (let j = 0; j < 2; j++) run.step(drive() ?? {}, now);
        const r = sim.runner;
        const tick = performance.now();
        app.refresh();
        const delta = Math.atan2(r.fx, -r.fz) - chase.yaw;
        chase.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-6.5 / 60));
        view.frame(sim, 1, 1 / 60);
        app.hud.draw(run, cam, chase.yaw, now / 1000, '', '');
        const stop = performance.now();
        toScreen.copy(root.position);
        toScreen.y += 0.95;
        toScreen.project(cam);
        const offset = Math.max(Math.abs(toScreen.x), Math.abs(toScreen.y));
        values.push({
          frame: i,
          ms: now - before,
          tick: tick - start,
          main: stop - start,
          cam: was.distanceTo(cam.position),
          offset,
          zoom: chase.range,
          change: previousRange - chase.range,
          rootY: root.position.y,
          v: Math.abs(root.position.y - lastY),
          mode: r.mode,
          id: r.ground,
          visible: root.visible,
        });
        was.copy(cam.position);
        previousRange = chase.range;
        lastY = root.position.y;
        before = now;
        if (previousMode !== r.mode) {
          const name = Object.keys(STATE).find(k => STATE[k] === r.mode);
          moments.push([i, name, r.ground]);
          previousMode = r.mode;
        }
        if (capture && i % Math.ceil(count / 20) === 0) {
          ctx.drawImage(view.canvas, 0, 0, canvas.width, canvas.height);
          images.push(canvas.toDataURL('image/jpeg', 0.9).split(',')[1]);
        }
        if (r.ground === 19) break;
      }
      return {
        values,
        moments,
        images,
        device: view.backend,
        draw: [view.canvas.width, view.canvas.height],
        stats: JSON.parse(JSON.stringify(view.renderer.info.render)),
        deviceInfo: navigator.gpu
          ? await navigator.gpu
              .requestAdapter()
              .then(a => a && [a.info.vendor, a.info.architecture, a.info.description])
          : '',
      };
    },
    [count, !!process.env.CAPTURE],
  );
  assert.deepEqual(errors, []);
  const { values, images, ...meta } = data;
  const lines = values.slice(6),
    summary = {};
  for (const prop of ['ms', 'tick', 'main', 'cam', 'offset', 'change', 'v']) {
    const times = lines.map(v => v[prop]).sort((a, b) => a - b);
    summary[prop] = Object.fromEntries(
      [50, 95, 99, 100].map(n => [n, +times[Math.floor(((times.length - 1) * n) / 100)].toFixed(3)]),
    );
  }
  const fps = ((1000 * lines.length) / lines.reduce((a, t) => a + t.ms, 0)).toFixed(2);
  const unseen = lines.filter(t => !t.visible || t.offset > 1);
  console.log(
    label,
    meta.device,
    meta.deviceInfo,
    meta.draw,
    lines.length + ' frames',
    fps + ' fps',
    unseen.length + ' out of frame',
    meta.stats,
  );
  console.table(summary);
  console.log(
    'Largest zoom corrections',
    lines
      .sort((a, b) => b.change - a.change)
      .slice(0, 5)
      .map(({ frame, zoom, change }) => [frame, zoom.toFixed(2), change.toFixed(2)]),
  );
  writeFileSync('build/' + label + '.json', JSON.stringify({ ...meta, fps, summary, values }, null, 1));
  if (images.length) {
    const inputs = images.map(image => Buffer.from(image, 'base64')),
      height = (await sharp(inputs[0]).metadata()).height;
    await sharp({
      create: {
        width: 416 * 4,
        height: height * Math.ceil(inputs.length / 4),
        channels: 3,
        background: '#121e29',
      },
    })
      .composite(inputs.map((input, i) => ({ input, left: (i % 4) * 416, top: Math.floor(i / 4) * height })))
      .jpeg({ quality: 91 })
      .toFile('build/' + label + '.jpg');
  }
});
