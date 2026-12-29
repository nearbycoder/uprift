import { browse, launch, log } from './browser.mjs';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const q = +(process.env.Q ?? 1),
  label = process.env.OUT ?? 'stream';
await browse(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = log(page);
  await launch(page, url + 'play/?studio&new&q=' + q + (process.env.GL ? '&gl' : ''), 'play');
  const report = await page.evaluate(
    async ({ frames, height }) => {
      const { sim, app, view } = lab;
      cancelAnimationFrame(app.raf);
      const stream = app.run.stream,
        chase = view.chase,
        rows = [];
      const next = () => new Promise(requestAnimationFrame);
      const camera = chase.camera;
      const compass = camera.position.clone();
      view.compose = (cam, r) => {
        cam.position.set(-31, r.y + 5, 37);
        cam.lookAt(compass.set(0, r.y + 3, 4));
      };
      for (let j = 0; j < 8; j++) {
        await next();
        view.frame(sim, 1, 1 / 60);
      }
      let at = await next();
      for (let j = 0; j <= frames; j++) {
        const now = await next(),
          begin = performance.now();
        const y = height * (j / frames);
        const r = sim.runner;
        r.y = y;
        r.time += 1 / 60;
        const revision = stream.revision,
          region = view.region;
        stream.load(y);
        sim.tick({});
        const ts = performance.now();
        app.refresh();
        const tm = performance.now();
        view.frame(sim, 1, 1 / 60);
        const end = performance.now();
        rows.push({
          j,
          y,
          dt: now - at,
          main: end - begin,
          replace: ts - begin,
          rebuild: tm - ts,
          draw: end - tm,
          tri: view.renderer.info.render.triangles,
          calls: view.renderer.info.render.drawCalls,
          revision: revision !== stream.revision,
          zone: region !== view.region,
          memory: { ...view.renderer.info.memory },
          current: view.region,
        });
        at = now;
      }
      return { backend: view.backend, rows };
    },
    { frames: Number(process.env.N ?? 625), height: Number(process.env.TOP ?? 3134) },
  );
  assert.deepEqual(errors, []);
  writeFileSync('build/' + label + '.json', JSON.stringify(report, null, 1));
  const rows = report.rows,
    build = rows.filter(v => v.revision || v.zone);
  const summary = {};
  for (const n of ['dt', 'main', 'replace', 'rebuild', 'draw', 'tri', 'calls']) {
    const table = (n === 'rebuild' || n === 'replace' ? build : rows).map(r => r[n]).sort((a, b) => a - b);
    summary[n] = Object.fromEntries(
      [50, 90, 95, 99, 100].map(p => [
        p,
        Number(table[Math.round(((table.length - 1) * p) / 100)].toFixed(3)),
      ]),
    );
  }
  console.log(
    report.backend,
    build.length + ' rebuilds',
    rows.filter(r => r.dt > 25).length + ' missed frames in ' + rows.length,
  );
  console.table(summary);
  console.log(
    'peak resource counts',
    Math.max(...rows.map(r => r.memory.geometries)),
    Math.max(...rows.map(r => r.memory.textures)),
  );
  console.log(
    'longest frames',
    rows
      .sort((a, b) => b.main - a.main)
      .slice(0, 6)
      .map(r => [r.y.toFixed(1), r.main.toFixed(2), r.zone]),
  );
});
