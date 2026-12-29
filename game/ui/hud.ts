import { KIND, MOVE, STATE, type Body } from '../../engine/abi.ts';
import { prompt, movePrompt, xbox } from './prompts.ts';
import { padNames } from '../../engine/input/pad.ts';
import { TouchControls } from './touch.ts';
import { type Input, type Binding } from '../../engine/input/controls.ts';
import { band, regions } from '../../worlds/atlas.ts';
import { shaftTarget, shaftTip } from '../../worlds/shaft.ts';
import type { Run, Notice } from '../session.ts';
import { trialText } from '../session.ts';
import { modeName } from '../modes/catalog.ts';
import { el, esc, icon, key, label, mark, render, show, time, tool, two } from './dom.ts';
import type { PerspectiveCamera } from 'three/webgpu';
import { Vector3 } from 'three/webgpu';

export const moves = Object.keys(MOVE).map(label);

const project = new Vector3();
const meterNumber = new Intl.NumberFormat('en-US');
function write(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
const tutorials: Record<number, [Binding, string]> = {
  1: ['grip', 'Vault the orange crates'],
  3: ['jump', 'Hold to leap across the gap'],
  4: ['grip', 'Reach for the edge in midair'],
  6: ['align', 'Turn toward the next roof'],
  8: ['grip', 'Catch the bar, then jump off'],
  10: ['grip', 'Climb the ladder'],
  13: ['walk', 'Hold for a precise landing'],
  14: ['jump', 'Jump from the suspended load'],
  15: ['align', 'Face the next marker'],
  16: ['jump', 'Wait for the rising platform'],
  19: ['align', 'Find the next street'],
  43: ['grip', 'Climb a yellow ladder or return to the relay'],
};
export function nextRoof(run: Run, yaw?: number): Body | undefined {
  const s = run.sim,
    r = s.runner;
  const parent = s.byId.get(r.ground || r.grabbed);
  if (run.custom) {
    const next =
      parent && parent.tag > 0
        ? s.bodies.find(b => !b.off && b.tag === parent.tag + 1 && b.route === parent.route)
        : undefined;
    return next ?? s.bodies.find(b => b.kind === KIND.GOAL);
  }
  if (parent && parent.tag > 0 && (parent.route === 0 || parent.route === 5)) return run.stream.next(parent);
  if (parent) {
    const branch = shaftTarget(s, parent, yaw);
    if (branch) return branch;
  }
  let best = Infinity,
    goal;
  for (const b of s.bodies) {
    if (b.off || b.route !== 0 || b.tag <= 0 || b.y < r.y - 0.74 || b.id === r.ground) continue;
    const score = Math.hypot(b.x - r.x, (b.y - r.y) * 2, b.z - r.z) + (b.y <= r.y ? 1.35 : 0);
    if (score < best) {
      best = score;
      goal = b;
    }
  }
  return goal;
}

export class Hud {
  private root: HTMLElement;
  private input: Input;
  private ids: Record<string, HTMLElement> = {};
  private note?: Notice;
  private stack: Notice[] = [];
  private expire = 0;
  private last = -1;
  private old = -1;
  private eventUntil = 0;
  private current = '';
  private aim?: Body;
  private updateAim = 0;
  private travel = 0;

  mute = false;
  readonly touchControls: TouchControls;
  private promptKey = '';
  private toolLabels = '';
  constructor(hud: HTMLElement, input: Input) {
    this.input = input;
    this.root = hud;
    hud.innerHTML = `
    <div id="upper"><div class="sign">${mark}<div><small id="mode"></small><strong id="area"></strong></div></div><div id="timer">${icon('Timer', 16)}<span id="digits"></span></div>
    <div id="tools">${tool('moves', 'Controls and moves', 'Gamepad2')}${tool('photo', 'Photo mode', 'Camera')}${tool('full', 'Fullscreen', 'Maximize')}${tool('pause', 'Pause menu', 'Pause')}</div></div>
    <div id="event"><span id="event-title"></span><small id="event-text"></small></div>
    <div id="stats"></div><div id="objective"></div><div id="aside"></div><div id="hint"></div>
    <div id="alt"><div id="number"><em id="metres">0</em><span> M</span></div><small id="high"></small></div>
    <div id="flow"><div id="call"></div><div class="pace"><span><em id="speed">0</em> M/S</span><span id="chain"></span></div>
    <div class="gauge"><div id="energy"></div></div><div class="line"><span>${icon('Zap', 13)} FLOW</span><span id="percent"></span></div></div>
    <div id="compass">${icon('Navigation', 19)}</div><div id="waypoint"></div><div id="startkeys"></div>
    <div id="hot"></div><div id="touch"></div>
    `;
    hud.querySelectorAll<HTMLElement>('[id]').forEach(n => (this.ids[n.id] = n));
    this.touchControls = new TouchControls(this.ids.touch, input);
  }
  reset() {
    this.aim = undefined;
    this.updateAim = 0;
    this.note = undefined;
    this.stack = [];
    this.expire = 0;
    this.old = -1;
    this.eventUntil = 0;
    this.travel = 0;
    this.mute = false;
    this.promptKey = '';
    this.ids['startkeys'].replaceChildren();
    delete this.ids['startkeys'].dataset.render;
  }
  announce(note: Notice) {
    if (this.note?.label === note.label || this.stack.some(n => n.label === note.label)) return;
    if (this.stack.length > 3) this.stack.shift();
    this.stack.push(note);
  }
  draw(
    run: Run,
    camera: PerspectiveCamera,
    yaw: number,
    frameTime: number,
    performanceText: string,
    extra = '',
  ) {
    const h = this.ids,
      r = run.sim.runner,
      s = run.profile.settings,
      o = run.options;
    show(this.root, !this.mute);
    if (this.mute) return;
    const t = frameTime;
    if (t > this.expire) {
      this.note = this.stack.shift();
      if (this.note) {
        this.expire = t + (this.note.message.length > 70 ? 6 : 2.52);
        write(h['event-title'], this.note.label);
        write(h['event-text'], this.note.message);
      }
    }
    const minimal = s.minimal;
    this.root.classList.toggle('minimal', minimal);
    this.root.classList.toggle('contrast', s.contrast);
    const device = this.input.device,
      touch = device === 'touch';
    this.root.classList.toggle('touch', touch);
    this.touchControls.sync(s, touch);
    const labels = this.input.pad ? [s.padMap.guide, s.padMap.menu, s.padMap.photo].join() : '';
    if (this.toolLabels !== labels) {
      this.toolLabels = labels;
      for (const [id, action] of [
        ['moves', 'guide'],
        ['pause', 'menu'],
        ['photo', 'photo'],
      ] as const) {
        const tool = el('[data-act=' + id + ']', h.tools);
        if (this.input.pad) tool.dataset.bind = padNames[s.padMap[action]];
        else delete tool.dataset.bind;
      }
    }
    show(h.event, !!this.note && s.captions);
    const area = run.zone;
    write(h.mode, modeName(o.mode) + '  /  ' + o.difficulty);
    write(h.area, run.custom ? 'Custom route' : area === 0 && r.y < 14 ? 'Signal Yard' : regions[area].name);
    show(h.timer, s.timer || run.competitive || o.mode === 'style');
    if (!h.timer.hidden) write(h.digits, time(run.time));
    show(h.stats, s.stats && !minimal);
    if (!h.stats.hidden)
      render(h.stats, icon('ArrowDown', 14) + r.falls + ' falls <i></i> ' + Math.floor(r.lost) + ' m lost');
    show(h.aside, !!performanceText || !!extra);
    write(h.aside, [performanceText, extra].filter(x => x).join('  ·  '));
    show(h.alt, s.altitude);
    const metres = Math.max(-99, Math.floor(r.y + 0.01));
    write(h.metres, meterNumber.format(metres));
    write(
      h.high,
      'BEST  ' + meterNumber.format(Math.floor(Math.max(run.profile.metrics.high, r.high))) + ' M',
    );
    write(h.speed, r.speed.toFixed(1));
    write(
      h.chain,
      o.mode === 'style' ? Math.floor(r.style) + ' PTS' : r.chain > 1 ? '×' + r.chain + ' CHAIN' : '',
    );
    const percent = Math.floor(r.flow * 100);
    write(h.percent, percent + '%');
    h.energy.style.width = percent + '%';
    this.root.classList.toggle('bright', percent >= 70);
    if (r.serial !== this.old) {
      this.old = r.serial;
      if (
        r.event >= MOVE.SLIDE &&
        r.event !== MOVE.SOFT_LAND &&
        r.event !== MOVE.REACH &&
        r.event !== MOVE.RUNNING_LAND
      ) {
        this.current = moves[r.event];
        this.eventUntil = t + 1.27;
      }
    }
    show(h.call, t < this.eventUntil);
    write(h.call, this.current);
    const falling = r.vy < -13;
    const iron = o.mode === 'iron';
    show(h.hot, falling || iron || !!run.ghost || o.mode === 'style');
    if (!h.hot.hidden)
      write(
        h.hot,
        falling
          ? '−' + Math.floor(r.drop) + ' M   /   ' + Math.floor(-r.vy) + ' M/S'
          : iron
            ? 'FLOOR  ' + (run.peak - o.threshold).toFixed(1) + ' M'
            : run.ghost
              ? 'GHOST  ' + time(run.ghost.meta.seconds)
              : Math.floor(r.style) + ' PTS',
      );
    h.hot.classList.toggle('risk', falling || (iron && run.risk > o.threshold * 0.75));
    const trial = run.sim.trial;
    show(h.objective, !!run.sector && !minimal && s.markers);
    if (run.sector)
      render(
        h.objective,
        '<small>' + icon('Flag', 13) + ' ' + esc(run.trialName) + '</small>' + esc(trialText(trial)),
      );
    const k = (id: Binding) => prompt(s, device, id);
    const contact = r.ground || r.grabbed;
    if (t > this.updateAim || this.last !== contact) {
      this.last = contact;
      if (contact || !this.aim) this.aim = nextRoof(run, yaw);
      this.updateAim = t + 0.35;
    }
    if (this.aim && contact && s.markers && !minimal) {
      const a = Math.atan2(this.aim.x - r.x, r.z - this.aim.z) - yaw;
      this.travel = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      h.compass.style.setProperty('--dir', a - Math.PI / 4 + 'rad');
      show(h.compass, this.travel > 0.75);
      const climb =
        this.aim.kind === KIND.ROPE || this.aim.kind === KIND.PIPE || this.aim.kind === KIND.LADDER;
      const top = climb
        ? Math.max(this.aim.y - this.aim.h + 0.5, Math.min(this.aim.y, r.y + 1.6))
        : this.aim.y + 0.51;
      project.set(this.aim.x, top, this.aim.z).project(camera);
      const visible =
        project.z > -1 &&
        project.z < 1 &&
        Math.abs(project.x) < 0.93 &&
        Math.abs(project.y) < 0.8 &&
        Math.hypot(r.x - this.aim.x, r.z - this.aim.z) > 2.4;
      show(h.waypoint, visible);
      h.waypoint.style.left = 50 * (1 + project.x) + '%';
      h.waypoint.style.top = 50 * (1 - project.y) + '%';
    } else {
      show(h.compass, false);
      show(h.waypoint, false);
      this.travel = 0;
    }
    let msg = '';
    const cue = r.cue;
    if (!run.custom && r.ground === 43) msg = k('retry') + ' Return to relay or find a ladder';
    else if (cue && cue !== MOVE.KONG && cue !== MOVE.SAFETY_VAULT) {
      const action =
        cue === MOVE.SWING_LAUNCH || cue === MOVE.POLE_JUMP || cue === MOVE.WALL_JUMP
          ? 'jump'
          : cue === MOVE.UNDERBAR || cue === MOVE.LANDING_ROLL
            ? 'duck'
            : 'grip';
      msg = k(action) + ' ' + moves[cue];
    } else if (this.travel > 0.85 && r.ground) msg = k('align') + ' Face the next roof';
    else if (!run.custom && r.ground && tutorials[r.ground]) {
      const [action, text] = tutorials[r.ground];
      msg = k(action) + ' ' + text;
    } else if (falling) msg = k('grip') + ' Reach for a ledge';

    if (!msg && r.ground && !run.custom && this.aim) {
      const tile = run.sim.byId.get(r.ground);
      const shortcut = tile && shaftTip(tile);
      if (shortcut) msg = k(shortcut[0]) + ' ' + shortcut[1];
      if (tile && tile.zone > 0 && tile.zone % 2 === 0 && tile.tag === 5 && tile.route === 0)
        msg = 'Blue arrows lead to a side street';
      if (tile?.route === 5 && tile.tag > 0 && tile.tag < 5) msg = 'Land on the blue envelope for a stamp';
    }
    if (touch && !run.started) msg = 'Drag the stick to move · swipe to look';
    const intro = !touch && !minimal && (!run.started || r.path < 2.3);
    show(h.hint, !!msg && s.markers && !minimal && !intro);
    if (msg) render(h.hint, msg);
    show(h.startkeys, intro);
    if (intro) {
      const cache =
        device +
        ':' +
        (this.input.pad
          ? [s.padMap.jump, s.padMap.sprint, s.padMap.grip, s.padMap.duck]
          : [
              s.keys.up,
              s.keys.left,
              s.keys.down,
              s.keys.right,
              s.keys.jump,
              s.keys.sprint,
              s.keys.grip,
              s.keys.duck,
            ]
        ).join();
      if (cache === this.promptKey) return;
      this.promptKey = cache;
      const rows = [
        [movePrompt(s, device), 'Move'],
        [k('sprint'), 'Sprint'],
        [k('jump'), 'Jump'],
        [k('grip'), 'Parkour'],
        [k('duck'), 'Slide'],
        [this.input.pad ? xbox(11) : icon('Mouse', 16), 'Look'],
      ];
      render(h.startkeys, rows.map(([a, b]) => '<span>' + a + b + '</span>').join(''));
    }
  }
}
