import assert from 'node:assert/strict';
import { browse, launch, log, sheet, shot } from './browser.mjs';
import { KIND } from '../engine/abi.ts';
import { PER_REGION, regions } from '../worlds/atlas.ts';
import { landmarks } from '../worlds/landmarks.ts';

const q = +(process.env.Q ?? 1),
  w = +(process.env.WIDTH ?? 1152);
await browse(async (browser, root) => {
  const page = await browser.newPage({ viewport: { width: w, height: Math.floor((w * 9) / 16) } });
  const errors = log(page);
  await launch(page, root + 'play/?studio&new&q=' + q + (process.env.GL ? '&gl' : ''), 'play');
  await page.addStyleTag({ content: '#ui,#instruments,.hud{display:none!important}' });
  const frames = [];
  await page.evaluate(() => {
    cancelAnimationFrame(lab.app.raf);
  });
  const ids = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : regions.map(r => r.index);
  for (const i of ids) {
    const report = await page.evaluate(
      async ({ j, kind, angle }) => {
        const { app, view, sim } = lab,
          stream = app.run.stream;
        const y = 14 + j * 26 + 13;
        stream.load(y, true);
        const roof = sim.bodies.find(b => b.zone === j + 1 && b.route === 6 && b.kind === kind);
        const court = sim.bodies.find(b => b.zone === j + 1 && b.route === 6 && b.tag === 5);
        const start =
          angle === 'fork'
            ? sim.byId.get((j + 1) * 100 + 10)
            : angle === 'roof'
              ? roof
              : sim.bodies.find(
                  b => b.zone === j + 1 && b.route === 6 && b.tag === (angle === 'ladder' ? 5 : 4),
                );
        const v = Math.atan2(roof.x - court.x, court.z - roof.z);
        const yaw = angle === 'roof' ? v + Math.PI : Math.atan2(roof.x - start.x, start.z - roof.z);
        sim.spawn(start, { fx: Math.sin(yaw), fz: -Math.cos(yaw) });
        sim.tick({});
        view.chase.reset(yaw);
        view.avatar.reset();
        app.refresh();
        const a = Math.sin(v),
          c = Math.cos(v);
        view.compose = cam => {
          if (angle === 'fork' || angle === 'ladder' || angle === 'roof') {
            cam.position.set(
              start.x - 4.5 * Math.sin(yaw) - 1.22 * Math.cos(yaw),
              start.y + 2.47,
              start.z + 4.5 * Math.cos(yaw) - 1.22 * Math.sin(yaw),
            );
            cam.lookAt(
              start.x + 7 * Math.sin(yaw),
              start.y + (angle === 'roof' ? -1.57 : 2.5),
              start.z - 7 * Math.cos(yaw),
            );
            cam.fov = 67;
          } else {
            cam.position.set(roof.x - 22 * a - 7.4 * c, roof.y - 3.8, roof.z + 22 * c - 7.4 * a);
            cam.lookAt(roof.x, roof.y - 4.08, roof.z);
            cam.fov = 61;
          }
          cam.updateProjectionMatrix();
        };
        for (let n = 0; n < 9; n++) {
          await new Promise(requestAnimationFrame);
          view.frame(sim, 1, 1 / 60);
        }
        return {
          region: view.region,
          fork: y,
          draws: view.renderer.info.render.drawCalls,
          tri: view.renderer.info.render.triangles,
          bodies: sim.bodies.length,
        };
      },
      { j: i * PER_REGION + 6, kind: KIND.TOWER, angle: process.env.ANGLE || 'front' },
    );
    assert.equal(report.region, i);
    assert.equal(report.fork, landmarks[i].fork);
    assert.ok(report.bodies < 200);
    const name = (process.env.ANGLE || 'front') + '-signal-' + i;
    frames.push(name);
    await shot(page, name);
    console.log(landmarks[i].name, report);
  }
  await sheet(frames, (process.env.ANGLE || 'front') + '-signals', 425, 2);
  assert.deepEqual(errors, []);
});
