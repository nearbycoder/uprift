// Run against a development build. Only normal control inputs advance the
// actor after spawning. The lens is independent of the player controls.
import { browse, launch, log } from './browser.mjs';
import { shots } from './shots.mjs';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const [mode = 'scout', ...names] = process.argv.slice(2);
const scout = mode === 'scout',
  gallery = mode === 'gallery';
const width = Number(process.env.WIDTH || (scout ? 800 : gallery ? 1920 : 1440)),
  height = Math.round((width * 9) / 16);
const source = names.length ? shots.filter(s => names.includes(s.id)) : shots;
const id = process.env.LABEL || 'contact';
const prefix = 'build/film/';
mkdirSync(prefix, { recursive: true });
mkdirSync('public/photos', { recursive: true });
await browse(async (browser, url) => {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = log(page);
  await launch(page, url + 'play/?studio&new&q=2');
  await page.evaluate(async () => {
    const { lab } = window,
      { view, sim, app } = lab;
    cancelAnimationFrame(app.raf);
    const [{ challenge }, { yardLine }, { pilot }, { anchor, jetstream }, { KIND, STATE, MOVE }, { outfit }] =
      await Promise.all([
        import('/game/modes/featured.ts'),
        import('/game/movement/yard-line.ts'),
        import('/editor/pilot.ts'),
        import('/worlds/atlas.ts'),
        import('/engine/abi.ts'),
        import('/game/characters/wardrobe.ts'),
      ]);
    const r = sim.runner;
    const normal = { forward: 1, z: -1 },
      sprint = { ...normal, sprint: 1 };
    window.prepare = spec => {
      const { zone = -1, path, from, to, dir, courier = 0 } = spec;
      view.avatar.dress(outfit({ courier, items: {} }));
      lab.goto(zone);
      view.dusk = !!spec.dusk;
      const stream = lab.stream;
      let fx = 0,
        fz = -1,
        wait = 0,
        tag = 1;
      const plane = { x: 0, y: 0, z: -5.2, w: 6.2, d: 21.7, h: 11 };
      let drive = yardLine(sim);
      if (path === 'slide' || path === 'wall' || path === 'twist' || path === 'roll') {
        // Four short courses made from the same parts as the challenge editor.
        const trim =
          path === 'slide'
            ? [{ x: 0, y: 2.9, z: -5.6, w: 5.75, d: 0.66, h: 1.69, kind: KIND.WALL }]
            : path === 'wall'
              ? [{ x: 1.49, y: 6, z: -8, w: 2, d: 24, h: 13, kind: KIND.WALL }]
              : [];
        const decks =
          path === 'twist'
            ? [
                { ...plane, z: 2.33, d: 12.25 },
                { ...plane, y: -0.29, z: -13.4, d: 9.5 },
              ]
            : path === 'wall'
              ? [
                  { ...plane, z: 1.68, d: 12.5 },
                  { ...plane, z: -13.7, y: 0.71, d: 9.6, w: 8.28, x: -3 },
                ]
              : [plane];
        sim.replace([...decks, ...trim]);
        sim.spawn(
          { x: 0, y: path === 'roll' ? 8.2 : 0, z: 0 },
          path === 'roll' ? { vx: 0, vy: -10, vz: -5.6, apex: 11 } : {},
        );
        sim.tick({});
        view.build(sim, 0);
        view.avatar.reset();
        if (path === 'slide') drive = k => ({ ...sprint, duck: +(k >= 66 && k < 136), press: +(k === 66) });
        if (path === 'wall') drive = k => ({ ...sprint, held: +(k >= 58), jump: +(k === 58 || k === 116) });
        if (path === 'twist')
          drive = k => ({
            ...sprint,
            jump: +(k === 56),
            held: +(k >= 56),
            grip: +(k === 71),
            trick: +(k === 71),
          });
        if (path === 'roll') drive = k => ({ ...sprint, press: +(k === 54), duck: +(k >= 54 && k < 65) });
      } else if (path === 'ascent' || path === 'vista') {
        const next = sim.byId.get((zone + 1) * 100 + 1);
        const start = anchor(zone),
          d = Math.hypot(next.x - start.x, next.z - start.z);
        fx = (next.x - start.x) / d;
        fz = (next.z - start.z) / d;
        drive = () => {
          if (path === 'vista') return {};
          if (r.ground === (zone + 1) * 100 + tag) {
            tag++;
            wait = 2;
          }
          const b = sim.byId.get((zone + 1) * 100 + tag);
          return b ? { ...pilot(sim, b, wait--), ...jetstream(stream.zone(zone), r.time) } : {};
        };
      } else if (path === 'challenge') {
        const route = challenge(spec.id);
        sim.replace(route.items);
        sim.spawn(route.start);
        sim.tick({});
        view.build(sim, 0);
        view.avatar.reset();
        tag = 2;
        wait = 2;
        drive = () => {
          if (r.ground === tag) {
            tag++;
            wait = 2;
          }
          const b = sim.byId.get(tag);
          return b?.tag ? pilot(sim, b, wait--) : {};
        };
      } else if (path === 'drop') {
        sim.spawn(
          { x: 23.5, y: anchor(zone).y + 1, z: -8 },
          { fx: 0.74, fz: -0.66, vy: -12, apex: anchor(zone).y + 1 },
        );
        view.avatar.reset();
        drive = () => ({});
      }
      if (dir) [fx, fz] = dir;
      let tick = 0,
        progress = 0,
        previous = -1;
      const seen = [];
      view.compose = (cam, p) => {
        const u = progress;
        const [side, up, back, ahead, eye, field] = from.map((n, i) => n + (to[i] - n) * u);
        const lift = path === 'roll' ? Math.max(0, p.y - 1.25) * 0.25 : 0;
        cam.position.set(p.x - fz * side - fx * back, p.y + up - lift, p.z + fx * side - fz * back);
        cam.lookAt(p.x + fx * ahead, p.y + eye - lift * 0.7, p.z + fz * ahead);
        cam.fov = field;
        cam.updateProjectionMatrix();
      };
      window.snap = frame => {
        progress = frame / Math.max(1, spec.frames - 1);
        const time = Math.round(spec.start + (spec.end - spec.start) * progress);
        while (tick < time) {
          const e = r.serial;
          sim.tick(drive(tick) || {});
          if (path === 'drop' && stream.load(r.y)) view.build(sim, app.run.zone, stream);
          if (e !== r.serial) seen.push([tick, Object.keys(MOVE).find(k => MOVE[k] === r.event)]);
          tick++;
        }
        if (previous < 0) {
          view.avatar.reset();
          view.frame(sim, 1, 5);
          view.avatar.reset();
        }
        const delta = previous < 0 ? 1 / 60 : Math.max(1, time - previous) / 120;
        if (delta > 0.13) view.avatar.reset();
        view.frame(sim, 1, delta);
        previous = time;
        return {
          photo: view.canvas.toDataURL('image/jpeg', 0.961).split(',')[1],
          events: seen,
          position: [r.x, r.y, r.z],
        };
      };
    };
  });
  const frames = [];
  const thumb = 374,
    th = 210;
  for (const [row, spec] of source.entries()) {
    const { frames: n, id } = spec;
    const dir = prefix + id;
    if (!scout && !gallery) mkdirSync(dir, { recursive: true });
    if (!scout && !gallery && process.env.SKIP && existsSync(dir + '/' + (n - 1) + '.jpg')) continue;
    await page.evaluate(spec => window.prepare(spec), spec);
    const list = gallery
      ? [spec.photo ?? Math.floor(n * 0.47)]
      : scout
        ? [0.09, 0.49, 0.92].map(f => Math.floor(f * n))
        : Array.from({ length: n }, (_, k) => k);
    let last;
    for (const [col, f] of list.entries()) {
      last = await page.evaluate(frame => window.snap(frame), f);
      const data = Buffer.from(last.photo, 'base64');
      if (scout)
        frames.push({
          input: await sharp(data).resize(thumb, th).png().toBuffer(),
          left: col * thumb,
          top: th * row,
        });
      else if (gallery)
        await sharp(data)
          .webp({ quality: 90 })
          .toFile('public/photos/' + id + '.webp');
      else writeFileSync(dir + '/' + f + '.jpg', data);
    }
    console.log(
      id,
      last.events.map(([t, k]) => t + ' ' + k).join(' '),
      last.position.map(c => c.toFixed(1)),
    );
  }
  if (scout) {
    const sheets = 6;
    for (let i = 0; i < source.length; i += sheets) {
      const slab = frames.slice(i * 3, i * 3 + sheets * 3).map(p => ({ ...p, top: p.top - i * th }));
      await sharp({
        create: { width: 3 * thumb, height: (slab.length * th) / 3, channels: 3, background: 'black' },
      })
        .composite(slab)
        .jpeg({ quality: 90 })
        .toFile(prefix + id + '-' + i / sheets + '.jpg');
    }
  }
  assert.deepEqual(errors, []);
});
