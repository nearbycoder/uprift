import { browse, launch, log } from './browser.mjs';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const options = process.argv.slice(2);
const tag = options[0] ?? 'fit',
  head = options.includes('head'),
  crew = options.includes('crew'),
  detail = options.includes('detail');
const impact = options.includes('fall');
const wide = options.includes('wide'),
  back = options.includes('back'),
  faces = options.includes('faces');
const quality = Number(process.env.Q ?? 2);
const w = wide ? 1600 : crew ? 450 : head || detail ? 700 : 630,
  h = wide ? 1100 : crew ? 650 : head || detail ? 700 : 900;
await browse(async (browser, url) => {
  const folder = 'build/' + tag;
  mkdirSync(folder, { recursive: true });
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = log(page);
  await launch(page, url + 'play/?studio&new&q=' + quality, 'play');
  await page.evaluate(async () => {
    const lab = window.lab;
    cancelAnimationFrame(lab.app.raf);
    const { outfit, cast } = await import('/game/characters/wardrobe.ts');
    const { view, sim } = lab;

    const { avatar, renderer, scene } = view;
    const cam = view.chase.camera;
    for (const o of scene.children) if (!o.isLight && o !== avatar.root) o.visible = false;
    scene.background = view.light ? view.weather.shadow.material.color.clone().set('#acc8dc') : null;
    const sun = scene.children.find(o => o.isDirectionalLight);
    sun.position.set(-4, 6, 2);
    sun.target.position.set(0, 1, 0);
    sun.intensity = 2.45;
    let shadow = 0;
    window.snap = (
      slot,
      yaw,
      aim = 0.91,
      extent = 2.03,
      offset = 0,
      elevation = 0.034,
      action = 'idle',
      stride = 1.41,
      at = 4.1,
      items = {},
    ) => {
      if (slot !== shadow || Object.keys(items).length) {
        shadow = slot;
        avatar.dress(outfit({ courier: slot, items }));
      }
      avatar.reset();
      sim.spawn({ x: 0, y: 0, z: 0 });
      sim.tick({});
      const r = sim.runner;
      r.time = at;
      r.land_time = 1;
      if (action === 'leap')
        Object.assign(r, { mode: 1, vy: 0.05, speed: 8.9, vz: -8.9, age: 0.4, ground: 0, stride });
      if (action === 'fall')
        Object.assign(r, {
          mode: 10,
          age: at,
          duration: 1.11,
          land_time: at,
          impact: 42.67,
          impact_side: 4.2,
          impact_forward: 6.5,
          duck: Math.max(0, Math.min(1, at * 8)),
        });
      if (action === 'run') Object.assign(r, { mode: 0, speed: 8.9, vz: -8.9, age: 0.4, stride, action: 3 });
      avatar.animate(sim, r, 1 / 60, false, true);
      avatar.root.updateMatrixWorld(true);
      avatar.skin.skeleton.update();
      const dist = extent * 2.85;
      cam.position.set(Math.sin(yaw) * dist + offset, aim + elevation * dist, Math.cos(yaw) * dist);
      cam.lookAt(offset, aim, 0);
      cam.fov = (2 * Math.atan((extent * 0.5) / dist) * 180) / Math.PI;
      cam.updateProjectionMatrix();
      sun.position.set(-3.1 + 2 * Math.sin(yaw), 5.5, 4 * Math.cos(yaw));
      renderer.render(scene, cam);
      return view.canvas.toDataURL('image/png');
    };
  });
  const list = impact
    ? [0, 0.058, 0.128, 0.183, 0.274, 0.418, 0.54, 0.68, 0.839, 0.97, 1.08, 1.11].map((at, i) => [
        0,
        2.4,
        0.68,
        1.712,
        0,
        0.15,
        'fall',
        0,
        at,
      ])
    : wide
      ? [
          [0, 0.46, 0.936, 2.0, -0.12, -0.13, 'leap'],
          [0, -0.3, 0.936, 2.0, -0.13, -0.13, 'leap'],
          [0, 2.51, 0.935, 2.0, 0.12, -0.106, 'leap'],
          [0, 1.44, 0.936, 2.0, 0, -0.03, 'leap'],
        ]
      : head
        ? [
            [0, Math.PI, 1.56, 0.486],
            [0, 2.53, 1.56, 0.486],
            [0, 1.53, 1.56, 0.486],
            [0, 0, 1.56, 0.486],
          ]
        : crew
          ? Array.from({ length: 10 }, (_, i) =>
              faces ? [i, 2.92, 1.562, 0.58] : [i, back ? -0.6 : 2.72, 0.91, 2.09],
            )
          : detail
            ? [
                [0, 0.44, 1.208, 0.85],
                [0, 2.69, 1.207, 0.845],
                [0, 1.63, 0.182, 0.48, 0.11],
                [0, -0.22, 0.416, 0.94],
              ]
            : [
                [0, 0],
                [0, 2.716],
                [0, 1.49],
                [0, -0.49, 0.95, 2.12, 0, -0.053, 'leap'],
                [0, 0.86, 0.93, 2.05, 0, 0.023, 'run'],
                [0, 2.86, 0.95, 2.12, 0, 0.063, 'leap'],
              ];
  const frames = [];
  const cols = impact ? 4 : wide ? 2 : crew ? 5 : head || detail ? 2 : 3;
  const tw = impact ? 318 : wide ? 725 : crew ? 295 : head || detail ? 518 : 445,
    th = Math.round((tw * h) / w);
  for (const [i, params] of list.entries()) {
    const out = await page.evaluate(args => window.snap(...args), params);
    const data = Buffer.from(out.split(',')[1], 'base64');
    writeFileSync(folder + '/' + i + '.png', data);
    frames.push({
      input: await sharp(data).resize(tw, th).png().toBuffer(),
      left: tw * (i % cols),
      top: Math.floor(i / cols) * th,
    });
  }
  await sharp({
    create: {
      width: tw * cols,
      height: Math.ceil(list.length / cols) * th,
      channels: 3,
      background: '#acc8dc',
    },
  })
    .composite(frames)
    .jpeg({ quality: 95 })
    .toFile(folder + '.jpg');
  console.log(await page.evaluate(() => [lab.view.backend, lab.view.renderer.info.render]), errors.length);
});
