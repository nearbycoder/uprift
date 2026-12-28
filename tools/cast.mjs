// Transparent turnarounds for the website. Same skinned meshes, skeleton,
// IK, clothing and dyes as the playable courier. No post-painted features.
import { browse, launch, log } from './browser.mjs';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const directory = 'public/couriers';
mkdirSync(directory, { recursive: true });
await browse(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width: 800, height: 800 } });
  const errors = log(page);
  await launch(page, url + 'play/?new&studio&q=2');
  const info = await page.evaluate(async () => {
    const { app, view, sim } = window.lab;
    cancelAnimationFrame(app.raf);
    const [{ outfit, cast }, T] = await Promise.all([
      import('/game/characters/wardrobe.ts'),
      import('/tools/three.mjs'),
    ]);
    const renderer = new T.WebGPURenderer({ alpha: true, antialias: true });
    renderer.setSize(896, 1360);
    await renderer.init();
    renderer.setClearColor(0, 0);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.116;
    const stage = new T.Scene();
    const sun = new T.DirectionalLight('#ffefdf', 2.89);
    const rim = new T.DirectionalLight('#c1e6ff', 3.63);
    rim.position.set(4, 4, 5);
    sun.position.set(-4, 5, -3.6);
    stage.add(sun, rim, new T.HemisphereLight('#e4f1ff', '#ffc79c', 1.78), view.avatar.root);
    const cam = new T.PerspectiveCamera(23.9, 896 / 1360, 0.05, 100);
    cam.position.set(1.96, 1.32, -4.66);
    cam.lookAt(0.048, 0.905, 0);
    cam.updateProjectionMatrix();
    sim.spawn({ x: 0, y: 0, z: 0 });
    sim.tick({});
    window.renderCourier = (courier, shell) => {
      const a = view.avatar;
      const items = shell < 0 ? {} : { shell };
      a.dress(outfit({ courier, items }));
      const r = sim.runner;
      r.time = 1.27 + courier * 0.16;
      r.land_time = 1;
      a.reset();
      a.animate(sim, r, 1 / 60, false, true);
      a.root.updateMatrixWorld(true);
      a.skin.skeleton.update();
      renderer.render(stage, cam);
      return renderer.domElement.toDataURL().split(',')[1];
    };
    return cast.map(entry => entry.coat);
  });
  const captured = [];
  for (const [i, coat] of info.entries()) {
    for (const j of [-1, 1, 2, 5]) {
      if (j === coat) continue;
      const data = Buffer.from(await page.evaluate(([n, s]) => window.renderCourier(n, s), [i, j]), 'base64');
      const img = sharp(data);
      await img
        .resize(688)
        .webp({ quality: 91, alphaQuality: 94 })
        .toFile(directory + '/' + i + '-' + (j < 0 ? 'standard' : j) + '.webp');
      if (j === -1) {
        captured.push({
          input: await sharp(data).resize(198, 300).png().toBuffer(),
          left: (i % 5) * 198,
          top: Math.floor(i / 5) * 300,
        });
        await sharp(data)
          .extract({ top: 0, left: 230, width: 440, height: 440 })
          .resize(152)
          .webp({ quality: 88 })
          .toFile(directory + '/' + i + '-face.webp');
      }
    }
  }
  await sharp({ create: { width: 990, height: 600, channels: 3, background: '#abd5de' } })
    .composite(captured)
    .jpeg({ quality: 94 })
    .toFile('build/roster.jpg');
  assert.deepEqual(errors, []);
});
