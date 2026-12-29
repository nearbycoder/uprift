import { asset as fileURL } from '../engine/storage/asset.ts';
import * as T from 'three/webgpu';
import { Body, KIND, MOTION } from '../engine/abi.ts';
import { body, type Simulation } from '../engine/runtime.ts';
import { transform, v } from '../engine/rendering/batch.ts';
import type { View } from '../engine/rendering/view.ts';
import { HZ } from '../engine/runtime.ts';
import { Playtest } from './playtest.ts';
import { Drafts, type Project } from './drafts.ts';
import { bearings, pieces, place } from './kit.ts';
import type { Input } from '../engine/input/controls.ts';
import { Lens } from '../engine/rendering/lens.ts';
import { compact, decode, encode, example, survey, tryJump, type Route } from './route.ts';
import { button, tool, esc, label, download, readFile, el } from '../game/ui/dom.ts';
import type { Trace } from '../engine/replay/trace.ts';
import { routeDraft } from '../game/progression/exchange.ts';
import { top } from '../game/ui/screens.ts';

const kinds = Object.keys(KIND).map(label),
  motion = Object.keys(MOTION).map(label);
const substances = ['Concrete', 'Signal paint', 'Cladding', 'Alloy', 'Vent', 'Ivory', 'Moss', 'Glaze'];
const fields = [
  'x',
  'y',
  'z',
  'w',
  'h',
  'd',
  'yaw',
  'slope_x',
  'slope_z',
  'amp',
  'period',
  'phase',
  'tag',
] as const;
const descriptors = [
  'X',
  'Top Y',
  'Z',
  'Width',
  'Height',
  'Depth',
  'Yaw (rad)',
  'Slope X',
  'Slope Z',
  'Travel',
  'Period',
  'Phase',
  'Marker',
];
function options(list: string[], active: number) {
  return list
    .map(
      (l, i) => '<option value="' + i + '" ' + (i === active ? 'selected' : '') + '>' + esc(l) + '</option>',
    )
    .join('');
}
export class Studio {
  readonly scene: T.Group = new T.Group();
  readonly sim: Simulation;
  readonly check: Simulation;
  readonly lens: Lens;
  readonly view: View;
  readonly root: HTMLElement;
  readonly toast: (message: string) => void;
  private route: Route;
  private past: string[] = [];
  private future: string[] = [];
  private picking?: [number, number];
  private focus = 0;
  private destination = 1;
  private line?: T.Line;
  private edge = new T.EdgesGeometry(new T.BoxGeometry());
  private selected = new T.LineBasicMaterial({
    color: new T.Color(2.7, 1.9, 0.1),
    depthTest: false,
    transparent: true,
  });
  private possible = new T.LineBasicMaterial({ color: '#57f7fe', transparent: true, opacity: 0.66 });
  private trap = new T.LineBasicMaterial({ color: '#ff344a', transparent: true, opacity: 0.79 });
  private analysis: ReturnType<typeof survey>;
  private info = '';
  private jumpInfo = '';
  private draft?: { body: string; url: string; copy: string };
  private library = new Drafts();
  private shelf = false;
  private entries: Project[] = [];
  private deleting?: Project;
  private display = true;
  private showKit = false;
  private heading = 0;
  private gap = 1.65;
  private trial?: Playtest;
  private clock = 0;
  private report = 0;
  constructor(
    view: View,
    sim: Simulation,
    check: Simulation,
    root: HTMLElement,
    toast: (message: string) => void,
    start?: Route,
  ) {
    this.view = view;
    this.root = root;
    this.sim = sim;
    this.check = check;
    this.toast = toast;
    this.route = start ?? this.library.resume() ?? example(sim);
    if (!this.library.active) this.library.preview(this.route);
    this.analysis = survey(this.route);
    this.lens = new Lens(view.chase, sim.runner);
    this.lens.pitch = 0.67;
    this.lens.range = 14;
    view.scene.add(this.scene);
    this.scene.visible = false;
    view.canvas.addEventListener('pointerdown', e => {
      if (this.scene.visible) this.picking = [e.clientX, e.clientY];
    });
    view.canvas.addEventListener('pointerup', e => {
      const a = this.picking;
      if (a && this.scene.visible && Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 4) this.pick(e);
      this.picking = undefined;
    });
  }
  get design() {
    return decode(encode(this.route));
  }
  import(data: Route, preview = true) {
    this.route = decode(encode(data));
    if (preview) this.library.preview(this.route);
    this.past = [];
    this.future = [];
    this.shelf = false;
    this.deleting = undefined;
    this.draft = undefined;
    this.focus = 0;
    this.reset();
    el('.studio', this.root).scrollTop = 0;
  }
  open(recording?: Trace) {
    this.view.compose = this.lens.apply;
    this.scene.visible = true;
    this.reset();
    if (recording && recording.length > 1) {
      const line: number[][] = [];
      for (let i = 0; i < recording.meta.seconds; i += Math.max(0.083, recording.meta.seconds / 3600)) {
        const p = recording.sample(i);
        if (p) line.push([p.x, p.y + 0.11, p.z]);
      }
      this.stroke(line, '#e5ff3d');
    }
  }
  frame(input: Input, dt: number) {
    const trial = this.trial;
    this.lens.move(input, dt);
    if (trial) {
      this.clock += dt * HZ;
      while (this.clock >= 1 && !trial.done) {
        trial.step();
        this.clock--;
      }
      const runner = this.sim.runner;
      this.lens.at.lerp(v(runner.x, runner.y + 0.6, runner.z), 1 - Math.exp(-dt * 8));
      if (trial.done) {
        this.trial = undefined;
        this.info = trial.status;
        this.stroke(trial.path, trial.passed ? '#dbff57' : '#ff673c');
        this.highlight();
        this.paint();
      } else if (trial.seconds >= this.report) {
        this.report = trial.seconds + 0.14;
        el('.test-status', this.root).textContent = trial.status;
      }
    }
    this.view.frame(this.sim, trial && !trial.done ? this.clock : 1, dt, !!trial?.passed);
  }
  close() {
    this.trial = undefined;
    this.scene.visible = false;
    this.view.compose = undefined;
  }
  private pick(e: PointerEvent) {
    if (this.trial) return;
    const ray = new T.Raycaster();
    const b = this.view.canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height),
      this.view.chase.camera,
    );
    let pick = -1,
      distance = Infinity;
    this.sim.bodies.forEach((o, index) => {
      const matrix = transform(o, new T.Matrix4());
      const local = ray.ray.clone().applyMatrix4(matrix.clone().invert());
      const hit = local.intersectBox(
        new T.Box3(v(-o.w / 2, -o.h, -o.d / 2), v(o.w / 2, 0, o.d / 2)),
        new T.Vector3(),
      );
      if (!hit) return;
      const d = hit.applyMatrix4(matrix).distanceTo(ray.ray.origin);
      if (d < distance) {
        distance = d;
        pick = index;
      }
    });
    if (pick >= 0) {
      this.focus = pick;
      this.select(false);
    }
  }
  private snapshot() {
    this.past.push(encode(this.route));
    this.future = [];
    if (this.past.length > 55) this.past.shift();
  }
  private stroke(pts: number[][], hue: string) {
    this.clearLine();
    const g = new T.BufferGeometry().setFromPoints(pts.map(([x, y, z]) => v(x, y, z)));
    this.line = new T.Line(g, new T.LineBasicMaterial({ color: hue, depthTest: false, transparent: true }));
    this.line.renderOrder = 15;
    this.scene.add(this.line);
  }
  private clearLine() {
    if (this.line) {
      this.line.removeFromParent();
      this.line.geometry.dispose();
      (this.line.material as T.Material).dispose();
      this.line = undefined;
    }
  }
  private highlight() {
    this.scene.clear();
    const valid = new Set(this.analysis.edges.filter(n => n.from === this.focus + 1).map(n => n.to));
    const traps = new Set(this.analysis.traps.map(b => b.id));
    for (const b of this.sim.bodies) {
      const chosen = b.id === this.focus + 1;
      if (!chosen && (!this.display || (!valid.has(b.id) && !traps.has(b.id)))) continue;
      const m = new T.LineSegments(
        this.edge,
        chosen ? this.selected : traps.has(b.id) ? this.trap : this.possible,
      );
      m.matrixAutoUpdate = false;
      transform(b, m.matrix)
        .multiply(new T.Matrix4().makeTranslation(0, -b.h / 2, 0))
        .scale(v(b.w + 0.05, b.h + 0.05, b.d + 0.05));
      m.renderOrder = chosen ? 20 : 6;
      this.scene.add(m);
    }
    if (this.line) this.scene.add(this.line);
  }
  private select(center = true) {
    this.focus = Math.max(0, Math.min(this.sim.bodies.length - 1, this.focus));
    const b = this.sim.bodies[this.focus];
    if (center) this.lens.at.set(b.x, b.y, b.z);
    this.destination = Math.min(this.route.items.length - 1, this.focus + 1);
    this.info = this.jumpInfo = '';
    this.highlight();
    this.paint();
  }
  private reset(center = true) {
    this.trial = undefined;
    this.route = this.design;
    this.analysis = survey(this.route);
    this.sim.replace(this.route.items);
    const { start: p } = this.route;
    this.sim.spawn(p, { fx: Math.sin(p.yaw), fz: -Math.cos(p.yaw) });
    this.sim.tick({});
    this.view.build(this.sim, 0);
    this.clearLine();
    const was = this.library.status;
    const updated = this.library.save(this.route);
    if (updated === 'temporary' && was !== 'temporary')
      this.toast('Browser storage unavailable. Download the route before leaving.');
    if (updated === 'conflict')
      this.toast('Another tab changed this route. Your edits are in a separate copy.');
    this.select(center);
  }
  private projects() {
    const status = this.library.status;
    const head =
      '<div class="buttons studio-shelf-tools">' +
      button('ed/drafts', 'My routes', 'Layers2', 'bare', 'aria-expanded="' + this.shelf + '"') +
      button('ed/keep', status === 'preview' ? 'Save route' : 'Save a copy', 'Save', 'bare') +
      '</div>';
    const warning =
      status === 'temporary'
        ? '<p class="storage-alert">Session only. Download this route before closing the tab.</p>'
        : '';
    if (!this.shelf) return head + warning;
    this.entries = this.library.list();
    const list = this.entries
      .map(d => {
        const active = d.id === this.library.active;
        const meta = d.temporary
          ? 'Session only'
          : d.updated
            ? new Date(d.updated).toLocaleDateString()
            : 'Original';
        const title = d.title || 'Untitled route';
        if (this.deleting?.id === d.id)
          return (
            '<div class="draft-confirm"><strong>Delete “' +
            esc(this.deleting.title || 'Untitled route') +
            '”?</strong><div class="buttons">' +
            button('ed/cancel-remove', 'Keep', undefined, 'bare') +
            button('ed/confirm-remove', 'Delete draft', 'Trash2', 'bare') +
            '</div></div>'
          );
        return (
          '<div class="draft-row"><button data-act="ed/open-' +
          d.id +
          '" ' +
          (active ? 'aria-current="true"' : '') +
          '><b>' +
          esc(title) +
          '</b><span>' +
          (active ? 'Open · ' : '') +
          d.count +
          ' pieces · ' +
          esc(meta) +
          '</span></button>' +
          tool('ed/remove-' + d.id, 'Delete ' + title, 'Trash2') +
          '</div>'
        );
      })
      .join('');
    return (
      head +
      warning +
      '<section class="draft-shelf" aria-label="Local routes">' +
      (list || '<p>Your edits save here on this device. Open a shared link to start a separate remix.</p>') +
      '</section>'
    );
  }
  private paint() {
    if (this.draft && this.draft.body !== encode(this.route)) this.draft = undefined;
    const draft = this.draft;
    const share = draft
      ? '<p>This route includes the title, start point and every obstacle. Posting makes it public under your GitHub name.</p>' +
        (draft.copy
          ? '<p>Copy this long draft and paste it into the issue description.</p><textarea aria-label="Challenge post" readonly>' +
            esc(draft.copy) +
            '</textarea>' +
            button('ed/copy-post', 'Copy draft', 'Copy', 'btn soft')
          : '') +
        '<a class="btn soft" href="' +
        esc(draft.url) +
        '" target="_blank" rel="noopener noreferrer">Review on GitHub ↗</a>'
      : button('ed/publish', 'Share a challenge', 'Users', 'btn soft');
    const b = body(this.route.items[this.focus], this.focus),
      a = this.analysis;
    const library = this.showKit
      ? '<div class="kitpane"><div class="fieldgrid"><label>Direction<select data-ed="heading">' +
        options([...bearings], this.heading) +
        '</select></label><label>Gap (m)<input data-ed="gap" type="number" value="' +
        this.gap +
        '" min="-3" max="16" step=".25"></label></div>' +
        '<p>Pick a piece to add it beside the selected obstacle.</p>' +
        '<div class="kit-list">' +
        pieces
          .map(
            ({ name, asset }, i) =>
              '<button data-act="ed/piece-' +
              i +
              '"><img alt="" src="' +
              fileURL('parts/' + asset + '.webp') +
              '">' +
              name +
              '</button>',
          )
          .join('') +
        '</div></div>'
      : '';
    const listing = this.sim.bodies.map(
      (item, i) => '#' + (i + 1) + '  ' + kinds[item.kind] + ' · ' + item.y.toFixed(1) + ' m',
    );
    const possible = a.edges.find(e => e.from === this.focus + 1 && e.to === this.destination + 1);
    const msg = possible
      ? possible.difficulty +
        ' · span ' +
        possible.span.toFixed(1) +
        ' m · rise ' +
        possible.rise.toFixed(1) +
        ' m'
      : 'Outside estimated reach';
    const scroll = el<HTMLElement>('.studio', this.root)?.scrollTop ?? 0;
    this.root.innerHTML =
      '<div class="studio">' +
      top(
        'Route studio',
        'Creator   /   ' +
          { preview: 'Preview', saved: 'Saved locally', temporary: 'Session only' }[this.library.status],
        'close-editor',
      ) +
      '<div class="buttons studio-actions">' +
      button('ed/test', 'Run', 'Play', 'btn primary') +
      tool('ed/undo', 'Undo', 'Undo2') +
      tool('ed/redo', 'Redo', 'Redo2') +
      tool('ed/link', 'Copy play link', 'Share2') +
      tool('ed/file', 'Download route', 'Download') +
      tool('ed/import', 'Import route', 'Upload') +
      '</div>' +
      '<label>Title<input data-ed="title" maxlength="44" value="' +
      esc(this.route.title) +
      '"></label>' +
      this.projects() +
      '<div class="buttons">' +
      button('ed/blank', 'Blank', 'Plus', 'bare') +
      button('ed/yard', 'Yard', 'Boxes', 'bare') +
      button('ed/generate', 'Generate', 'Layers2', 'bare') +
      '</div>' +
      '<p class="help">Click to select. Drag to orbit and scroll to zoom. WASD pans. E and Q raise or lower the camera.</p>' +
      '<div class="bar"><small>Selection · ' +
      this.sim.bodies.length +
      ' / 180</small>' +
      tool('ed/focus', 'Frame selection', 'Focus') +
      '</div>' +
      '<select aria-label="Selected obstacle" data-ed="pick">' +
      options(listing, this.focus) +
      '</select>' +
      '<div class="buttons">' +
      button('ed/add', 'Add', 'Plus', 'bare') +
      button('ed/copy', 'Clone', 'Copy', 'bare') +
      button('ed/delete', 'Delete', 'Trash2', 'bare') +
      button('ed/spawn', 'Spawn here', 'Flag', 'bare') +
      '</div>' +
      '<div class="bar">' +
      button('ed/kit', this.showKit ? 'Close kit' : 'Piece library', 'Boxes', 'btn soft') +
      button(
        'ed/verify',
        this.trial ? 'Stop pilot' : 'Test route',
        this.trial ? 'Pause' : 'Route',
        'btn soft',
      ) +
      '</div>' +
      '<p role="status" class="hot test-status">' +
      esc(this.trial?.status ?? this.info) +
      '</p>' +
      library +
      '<div class="fieldgrid"><label>Type<select data-ed="kind">' +
      options(kinds, b.kind) +
      '</select></label><label>Surface<select data-ed="material">' +
      options(substances, b.material) +
      '</select></label><label>Motion<select data-ed="motion">' +
      options(motion, b.motion) +
      '</select></label></div>' +
      '<div class="fieldgrid">' +
      fields
        .map(
          (k, i) =>
            '<label>' +
            descriptors[i] +
            '<input type="number" data-ed="' +
            k +
            '" value="' +
            Number(b[k].toFixed(3)) +
            '" step="' +
            (k === 'tag' ? 1 : k === 'yaw' || k.startsWith('slope') ? 0.05 : 0.1) +
            '"></label>',
        )
        .join('') +
      '</div>' +
      '<small>Reachability</small><p>' +
      esc(a.info) +
      ' ' +
      a.reached.size +
      ' / ' +
      a.nodes.length +
      ' candidate surfaces. Cyan marks nearby jumps. Red marks possible traps.</p>' +
      '<label>Jump to<select data-ed="to">' +
      options(listing, this.destination) +
      '</select></label><p>' +
      esc(msg) +
      '</p><div class="buttons">' +
      button('ed/jump', 'Test jump', 'Route', 'btn soft') +
      button('ed/edges', this.display ? 'Hide edges' : 'Show edges', 'Eye', 'bare') +
      '</div>' +
      '<p class="hot">' +
      esc(this.trial ? '' : this.jumpInfo) +
      '</p><div class="share-run">' +
      share +
      '</div></div>';
    el<HTMLElement>('.studio', this.root).scrollTop = scroll;
  }
  change(name: string, value: string) {
    const n = Number(value);
    if (name === 'heading') {
      this.heading = n;
      return;
    }
    if (name === 'gap') {
      this.gap = Math.max(-3, Math.min(16, n || 0));
      this.paint();
      return;
    }
    if (this.trial) this.reset(false);
    if (name === 'pick') {
      this.focus = n;
      this.select();
      return;
    }
    if (name === 'to') {
      this.destination = n;
      this.paint();
      return;
    }
    this.snapshot();
    if (name === 'title') this.route.title = value.slice(0, 44);
    else if ([...fields, 'kind', 'material', 'motion'].includes(name)) {
      const b = this.route.items[this.focus];
      b[name as keyof Body] = n;
      if (name === 'motion' && n && !b.amp) b.amp = n === MOTION.TILT ? 0.13 : 1.25;
    }
    try {
      this.reset(false);
    } catch (e) {
      this.route = decode(this.past.pop()!);
      this.reset(false);
      throw e;
    }
  }
  async action(act: string) {
    if (act === 'drafts') {
      this.shelf = !this.shelf;
      this.deleting = undefined;
      this.paint();
      return;
    }
    if (act === 'keep') {
      const route = this.design;
      if (this.library.active) route.title = (route.title || 'Untitled route').slice(0, 37) + ' · copy';
      const saved = this.library.save(route, true);
      this.import(route, false);
      this.toast(
        saved === 'temporary'
          ? 'Session copy only. Download before leaving.'
          : 'Saved this route on your device.',
      );
      return;
    }
    if (act.startsWith('open-')) {
      this.import(this.library.open(act.slice(5)), false);
      return;
    }
    if (act.startsWith('remove-') || act === 'cancel-remove' || act === 'confirm-remove') {
      if (act === 'confirm-remove' && this.deleting) {
        const d = this.deleting;
        this.deleting = undefined;
        try {
          this.library.remove(d);
        } finally {
          this.paint();
        }
        return;
      }
      this.deleting = act === 'cancel-remove' ? undefined : this.entries.find(d => d.id === act.slice(7));
      this.paint();
      return;
    }
    if (act === 'kit') {
      this.showKit = !this.showKit;
      this.paint();
      return;
    }
    if (act === 'verify') {
      if (this.trial) {
        this.reset();
        return;
      }
      this.trial = new Playtest(this.sim, this.route);
      this.view.build(this.sim, 0);
      this.view.avatar.reset();
      this.scene.clear();
      this.clearLine();
      this.clock = this.report = 0;
      this.info = this.jumpInfo = '';
      this.showKit = false;
      this.paint();
      return;
    }
    if (this.trial) this.reset(false);
    const b = this.sim.bodies[this.focus];
    if (act.startsWith('piece-')) {
      if (this.route.items.length >= 180) throw Error('This route already contains 180 pieces.');
      const part = place(b, Number(act.slice(6)), this.heading, this.gap);
      this.snapshot();
      this.route.items.push(part);
      this.focus = this.route.items.length - 1;
      this.reset();
      return;
    }
    if (act === 'file') {
      download(new Blob([encode(this.route)], { type: 'application/json' }), 'uprift.route.json');
      return;
    }
    if (act === 'publish') {
      const body = encode(this.route);
      const post = routeDraft(this.route.title, await compact(decode(body)));
      if (encode(this.route) === body) {
        this.draft = { body, ...post };
        this.paint();
        el<HTMLElement>('.share-run a', this.root).focus();
      }
      return;
    }
    if (act === 'copy-post' && this.draft?.copy) {
      await navigator.clipboard.writeText(this.draft.copy);
      this.toast('Draft copied');
      return;
    }
    if (act === 'link') {
      const url = new URL(location.href);
      url.search = '';
      url.hash = 'route=' + (await compact(this.route));
      await navigator.clipboard.writeText(url.href);
      this.toast('Play link copied');
      return;
    }
    if (act === 'import') {
      const f = await readFile('.json', 200000);
      this.import(decode(await f.text()));
      return;
    }
    if (act === 'focus') {
      this.lens.at.set(b.x, b.y, b.z);
      return;
    }
    if (act === 'edges') {
      this.display = !this.display;
      this.highlight();
      this.paint();
      return;
    }
    if (act === 'jump') {
      const result = tryJump(this.check, this.route, this.focus + 1, this.destination + 1);
      this.stroke(result.line, result.ok ? '#d2ff41' : '#ff5656');
      this.jumpInfo = result.ok
        ? 'Landing confirmed in ' + result.seconds.toFixed(2) + ' s.'
        : 'Pilot missed. Try a manual line or shorten the gap.';
      this.paint();
      return;
    }
    if (act === 'undo' || act === 'redo') {
      const past = act === 'undo' ? this.past : this.future,
        other = act === 'undo' ? this.future : this.past;
      if (!past.length) return;
      other.push(encode(this.route));
      this.route = decode(past.pop()!);
      this.reset();
      return;
    }
    if ((act === 'copy' || act === 'add') && this.route.items.length >= 180)
      throw Error('This route already contains 180 pieces.');
    if (act === 'generate' || act === 'blank' || act === 'yard') {
      this.import(example(this.sim, act, Math.floor(Math.random() * 100000)));
      return;
    }
    this.snapshot();
    if (act === 'copy' || act === 'add') {
      const r = this.route;
      const newBox =
        act === 'copy'
          ? { ...this.route.items[this.focus], x: Math.min(300, b.ox + b.w + 1.1), tag: 0 }
          : {
              x: b.x,
              y: Math.min(300, b.y + 1.3),
              z: Math.max(-300, b.oz - b.d / 2 - 3.7),
              w: 4,
              h: 1.36,
              d: 4,
            };
      r.items.push(newBox);
      this.focus = r.items.length - 1;
    } else if (act === 'delete' && this.route.items.length > 1) this.route.items.splice(this.focus, 1);
    else if (act === 'spawn') {
      this.route.start = { x: b.x, y: b.y, z: b.z, yaw: this.lens.yaw % (2 * Math.PI) };
      this.toast('Start point moved.');
    }
    this.reset();
  }
}
