import { type Body, KIND, MOTION, STATE, Trial, type Controls, type Runner } from '../engine/abi.ts';
import { Simulation, STEP, type Obstacle } from '../engine/runtime.ts';
import { Journal } from '../engine/replay/history.ts';
import { Trace } from '../engine/replay/trace.ts';
import { anchor, band, layer, HEIGHT, PER_REGION, regions, jetstream, nameOf } from '../worlds/atlas.ts';
import { landmarks, landmarkIndex, nextInLandmark } from '../worlds/landmarks.ts';
import { nextInStreet, postmark } from '../worlds/shops.ts';
import { Stream } from '../worlds/stream.ts';
import { bracket, layout, rules, validMode, type Options } from './modes/catalog.ts';
import {
  award,
  record,
  credit,
  collect,
  type Place,
  type Profile,
  type RecordRow,
  type Mark,
} from './progression/profile.ts';
import { cast } from './characters/wardrobe.ts';

type Sound = 'near' | 'fail' | 'save' | 'win' | 'ping';
export type Notice = { label: string; message: string; sound?: Sound };
export type SessionEvents = {
  notify: (notice: Notice) => void;
  saved: (p: Profile) => void;
  finish: (row: RecordRow, trace: Trace, best: boolean) => void;
};
export const origin: Place = { x: 0, y: 0, z: 0, yaw: 0 };
const idle: SessionEvents = { notify() {}, saved() {}, finish() {} };
const EMPTY = { path: 0, climbed: 0, lost: 0, falls: 0, recoveries: 0, near: 0 };
function nextYaw(sim: Simulation, b: Body) {
  const next =
    b.route === 6
      ? nextInLandmark(sim.bodies, b)
      : b.route === 5
        ? nextInStreet(sim.bodies, b)
        : b.zone
          ? sim.byId.get(b.zone * 100 + b.tag + 1)
          : sim.bodies.find(n => n.zone === 0 && n.tag === b.tag + 1 && n.route === 0);
  const dst = next ?? sim.byId.get((b.zone + 1) * 100 + 1);
  return dst ? Math.atan2(dst.x - b.x, b.z - dst.z) : 0;
}
export const returnPoint = (b: Body, sim: Simulation): Place => ({
  x: b.x,
  y: b.y,
  z: b.z,
  yaw: nextYaw(sim, b),
});
export function trialText(t: Trial) {
  const n = Math.round(t.threshold);
  if (t.started && t.objective === 0)
    return t.timer > t.threshold
      ? 'Time up · reach the relay'
      : 'Reach relay · ' + Math.ceil(t.threshold - t.timer) + ' s left';
  if (t.started && t.objective === 4 && t.meter > 0) return 'Fall recorded · reach the relay';
  if (t.started && t.objective !== 0 && t.objective !== 4 && t.meter >= t.threshold)
    return 'Goal met · reach the relay';
  const count = Math.floor(t.meter);
  return (
    [
      'Reach the relay in ' + n + ' s',
      'Flow  ' + Math.floor(100 * t.meter) + ' / ' + Math.ceil(100 * t.threshold) + '%',
      'Move chain  ' + count + ' / ' + n,
      'Style  ' + count.toLocaleString('en-US') + ' / ' + n.toLocaleString('en-US'),
      'Reach the relay without a fall',
      'Find the pink archive',
      'Marked roofs  ' + count + ' / ' + n,
      'Flips  ' + count + ' / ' + n,
    ][t.objective] || ''
  );
}
export type Launch = { resume?: Mark; ghost?: Trace; custom?: Obstacle[]; start?: Place };
export class Run {
  readonly sim: Simulation;
  readonly profile: Profile;
  readonly options: Options;
  readonly stream: Stream;
  readonly events: SessionEvents;
  readonly journal = new Journal(32);
  readonly trace = new Trace();
  readonly ghost?: Trace;
  readonly custom?: Obstacle[];
  readonly spawn: Place;
  point = origin;
  previous = 0;
  // Unlike previous, the last support survives takeoff for midair Align.
  takeoffSupport = 0;
  serial = 0;
  elapsed = 0;
  started = false;
  done = false;
  best = false;
  result?: RecordRow;
  failure = '';
  stage = 0;
  unlocked = 0;
  peak = 0;
  sector = 0;
  clockStart = 0;
  speed = 0;
  skip = 0;
  weather = 0;
  bridge = false;
  bonus = false;
  clean = true;
  resets = 0;
  private accepted = 0;
  private changed = 0;
  private old = { ...EMPTY };
  private lastMove = 0;
  private wallClock = 0;
  private elapsedAtStart = 0;
  private lastSave = 0;
  private landmark = new Set<number>();
  private current: Place = origin;
  constructor(sim: Simulation, p: Profile, config: Options, events = idle, launch: Launch = {}) {
    this.sim = sim;
    this.profile = p;
    this.options = rules(config);
    this.events = events;
    this.ghost = launch.ghost;
    this.custom = launch.custom;
    const o = this.options,
      g = launch.ghost?.meta;
    const zone =
      o.mode === 'ghost' && g && validMode(g.mode) ? { ...o, mode: g.mode, seed: g.seed, stage: g.stage } : o;
    this.stream = new Stream(sim, layout(zone));
    const stage = o.mode === 'free' ? Math.min(p.metrics.freeZone, o.stage) : zone.stage;
    this.stage = stage;
    this.spawn = origin;
    if (stage) {
      const point = anchor(stage * PER_REGION);
      this.stream.load(point.y, true);
      const b = sim.byId.get(stage * PER_REGION * 100 + 20);
      if (b) this.spawn = returnPoint(b, sim);
    }
    if (launch.custom && launch.start) this.spawn = launch.start;
    const saved = launch.resume;
    if (
      saved &&
      o.mode === 'ascent' &&
      o.difficulty !== 'Merciless' &&
      bracket(saved.options) === bracket(o)
    ) {
      this.point = saved.point;
      this.elapsed = saved.seconds;
      this.respawn(this.point, { high: saved.high, falls: saved.falls, lost: saved.lost });
      this.old.falls = saved.falls;
      this.old.lost = saved.lost;
      this.clean = false;
    } else {
      this.point = this.spawn;
      this.respawn(this.spawn);
    }
    this.peak = this.point.y;
    this.old = { ...EMPTY, falls: sim.runner.falls, lost: sim.runner.lost };
    this.previous = 0;
    this.begin(layer(this.point.y) + 1);
    this.serial = sim.runner.serial;
    this.trace.capture(0, sim.runner, true);
    this.elapsedAtStart = this.elapsed;
  }
  private begin(zone: number) {
    if (zone <= 0 || zone > this.stream.spec.count) {
      this.sector = 0;
      Object.assign(this.sim.trial, Trial);
      return;
    }
    this.sector = zone;
    this.sim.contract(zone, this.stream.spec.seed);
  }
  get zone() {
    return this.stream.zone(layer(this.sim.runner.y));
  }
  get time() {
    return this.options.mode === 'style' ? Math.max(0, 120 - this.elapsed) : this.elapsed;
  }
  get target() {
    return this.stream.spec.count === 0 ? 14 : 14 + 26 * this.stream.spec.count;
  }
  get competitive() {
    return ['speed', 'daily', 'ghost', 'iron'].includes(this.options.mode);
  }
  get here() {
    return this.current;
  }
  get trialName() {
    return nameOf(this.stream.spec.seed, this.sector - 1);
  }
  get risk() {
    return Math.max(0, this.peak - this.sim.runner.y);
  }
  private notify(label: string, message: string, sound?: Sound) {
    this.events.notify({ label, message, sound });
  }
  private respawn(point: Place, extra: Partial<Runner> = {}) {
    if (this.custom) this.sim.replace(this.custom);
    else this.stream.load(point.y, true);
    const r = this.sim.runner;
    this.sim.spawn(point, { fx: Math.sin(point.yaw), fz: -Math.cos(point.yaw), ...extra });
    this.sim.tick({ unlocked: this.unlocked });
    this.takeoffSupport = r.ground || r.grabbed;
    this.previous = 0;
    this.current = point;
    this.journal.rewind();
    this.accepted = r.serial;
    this.resets++;
  }
  returnToMark() {
    if (this.done) return;
    const r = this.sim.runner;
    if (this.competitive || this.options.difficulty === 'Merciless') {
      this.end('The attempt ended. You can start a fresh run.');
      return;
    }
    this.clean = false;
    this.respawn(this.point, {
      high: r.high,
      falls: r.falls,
      lost: r.lost,
      near: r.near,
      path: r.path,
      recoveries: r.recoveries,
      best_chain: r.best_chain,
      climbed: r.climbed,
      style: r.style,
      time: r.time,
    });
    this.begin(layer(this.point.y) + 1);
    this.notify('Return', 'Back at ' + Math.round(this.point.y) + ' m', 'save');
  }
  mark(yaw: number) {
    if (this.done || this.options.difficulty !== 'Training')
      return this.notify('Training only', 'Place anchors in Training difficulty.');
    const r = this.sim.runner,
      b = this.sim.byId.get(r.ground);
    if (!b || b.motion || r.mode !== STATE.GROUND)
      return this.notify('No anchor', 'Stand on a fixed platform first.');
    this.point = { x: r.x, y: r.y, z: r.z, yaw };
    this.notify('Anchor set', Math.round(r.y) + ' m', 'save');
    this.save();
  }
  save() {
    // Include the last landing and its awards even if the player closes
    // the tab before the next periodic metric update.
    if (this.started && !this.done) this.flush();
    const p = this.profile;
    if (
      !this.done &&
      this.options.mode === 'ascent' &&
      this.options.difficulty !== 'Merciless' &&
      this.started &&
      this.cleanForSave()
    ) {
      const r = this.sim.runner;
      p.resume = {
        options: this.options,
        point: this.point,
        seconds: this.elapsed,
        high: r.high,
        falls: r.falls,
        lost: r.lost,
      };
    }
    this.events.saved(p);
  }
  private cleanForSave() {
    return !this.custom && !this.bonus;
  }
  private flush() {
    const r = this.sim.runner,
      p = this.profile;
    if (!this.custom && !this.bonus) {
      credit(p, r, this.old);
      this.old.path = r.path;
      this.old.lost = r.lost;
      this.old.falls = r.falls;
      this.old.climbed = r.climbed;
      this.old.recoveries = r.recoveries;
      this.old.near = r.near;
      for (const tag of award(p)) this.notify('Patch earned', tag, 'ping');
    }
  }
  private touched(b: Body) {
    const sim = this.sim,
      r = sim.runner,
      p = this.profile,
      o = this.options;
    const full =
      o.mode !== 'daily' && o.mode !== 'creator' && o.mode !== 'ghost' && o.mode !== 'endless' && !this.bonus;
    if (o.mode === 'free' && !b.motion && b.w > 1 && b.d > 1) this.point = returnPoint(b, sim);
    if (b.kind === KIND.KEY && this.unlocked !== b.tag) {
      this.unlocked = b.tag;
      this.notify('Switch closed', 'The amber bridge is rising.', 'save');
    }
    if (b.kind === KIND.COUNTER && full && b.zone > 0 && collect(p, 'stamps', b.zone)) {
      const stamp = postmark(b.zone);
      this.notify(stamp.name, stamp.note, 'ping');
    }
    if (b.kind === KIND.TOWER && b.route === 6 && full && b.zone > 0) {
      const index = landmarkIndex(b.zone);
      if (collect(p, 'seals', index)) {
        const record = landmarks[index];
        this.notify(record.name, record.note, 'win');
        this.save();
      }
    }
    if (b.kind === KIND.ARCHIVE && b.zone > 0) {
      if (full && collect(p, 'finds', b.zone))
        this.notify(
          'Archive ' + String(b.zone).padStart(3, '0'),
          'Letter recovered. Jump into the updraft.',
          'win',
        );
    }
    if (b.kind === KIND.GOAL && o.mode !== 'style' && o.mode !== 'free') {
      if (!this.custom && this.target === 14) p.metrics.practice++;
      if (b.zone > 0) this.finishTrial();
      this.end();
      return;
    }
    if (b.kind === KIND.SAVE) {
      if (b.id === 19 && b.zone === 0 && this.sector === 0) {
        if (full) p.metrics.practice++;
        this.begin(1);
        this.notify('Signal Yard clear', 'Follow the arrows toward the next relay.', 'win');
      }
      if (b.zone > 0 && b.tag === 20) {
        this.finishTrial();
        if (b.zone < this.stream.spec.count && b.zone + 1 !== this.sector) this.begin(b.zone + 1);
      }
      const available = b.zone === 0 || b.zone % 3 === 0 || o.difficulty === 'Training';
      if (available && o.difficulty !== 'Merciless' && b.y > this.point.y + 0.15) {
        this.point = returnPoint(b, sim);
        this.notify('Relay saved', Math.round(b.y) + ' m', 'save');
        this.save();
      }
    }
    if (full && r.y >= 0) {
      const zone = band(r.y);
      p.metrics.freeZone = Math.max(p.metrics.freeZone, zone);
      if (collect(p, 'story', zone) && zone > 0) this.notify(regions[zone].name, regions[zone].story, 'win');
      if (b.route === 2 || b.route === 3) p.metrics.bestRoute = Math.max(p.metrics.bestRoute, b.zone);
    }
    this.peak = Math.max(this.peak, r.y);
    this.current = returnPoint(b, sim);
  }
  private finishTrial() {
    const t = this.sim.trial,
      p = this.profile;
    if (!t.finished || !t.won || this.bonus || this.options.mode === 'daily' || this.options.mode === 'ghost')
      return;
    if (collect(p, 'trials', t.zone)) {
      this.notify('Challenge complete', this.trialName, 'win');
      if (t.objective === 0) collect(p, 'sprints', t.zone);
    }
  }
  // Speedrun time is real, monotonic elapsed gameplay time including dropped
  // physics frames and menu pauses. Other runs use the fixed simulation clock.
  updateClock(now: number) {
    if (this.started && !this.done && this.options.mode === 'speed') {
      this.elapsed = Math.max(this.elapsed, (now - this.wallClock) / 1000);
    }
  }
  step(input: Partial<Controls>, now = 0) {
    if (this.done) return;
    const s = this.sim,
      r = s.runner,
      o = this.options,
      p = this.profile;
    if (!this.started) {
      if (!input.x && !input.z && !input.jump && !input.duck && !input.grip && !input.dive && !input.trick)
        return;
      this.started = true;
      this.wallClock = now;
    }
    this.updateClock(now);
    if (o.mode !== 'speed') this.elapsed += STEP;
    const keys = {
      ...input,
      assist: +o.assist,
      ...jetstream(this.zone, r.time, this.weather),
      unlocked: this.bridge ? -this.sector : this.unlocked,
    };
    this.journal.append(s, keys);
    if (r.ground || r.grabbed) this.takeoffSupport = r.ground || r.grabbed;
    s.tick(keys);
    if (!this.custom) this.stream.load(r.y);
    if (this.sector) s.measure();
    this.trace.capture(this.elapsed - this.elapsedAtStart, r);
    if (r.serial !== this.serial) {
      this.serial = r.serial;
      if (r.event > 0 && !this.custom && !this.bonus) collect(p, 'moves', r.event);
      if (r.near > this.old.near && r.near > this.lastMove) {
        this.lastMove = r.near;
        this.notify('Close call', Math.round(r.impact) + ' m/s at contact', 'near');
      }
    }
    const b = s.byId.get(r.ground);
    if (b && this.previous !== b.id) this.touched(b);
    this.previous = r.ground;
    if (this.done) return;
    if (!this.bonus && !this.custom) p.metrics.play += STEP;
    if (this.elapsed - this.changed >= 0.35) {
      this.changed = this.elapsed;
      this.flush();
    }
    if (this.elapsed - this.lastSave > 9) {
      this.lastSave = this.elapsed;
      this.save();
    }
    if (o.mode === 'style' && this.elapsed >= 120) this.end();
    else if (o.mode === 'iron' && this.risk > o.threshold)
      this.end('You dropped more than ' + o.threshold + ' m below your highest landing.');
    else if (r.y < -16) {
      if (o.mode === 'endless') this.end();
      else if (this.competitive || o.difficulty === 'Merciless') this.end('You fell below Signal Yard.');
      else this.returnToMark();
    }
  }
  end(failure = '') {
    if (this.done) return;
    this.done = true;
    this.failure = failure;
    this.flush();
    const p = this.profile,
      r = this.sim.runner,
      o = this.options;
    const row = {
      options: o,
      seconds: this.elapsed,
      score: Math.round(r.style),
      altitude: Math.floor(r.high),
      falls: r.falls,
      at: Date.now(),
      runner: cast[p.dress.courier].name,
    };
    if (!failure && !this.custom && !this.bonus) {
      if (o.mode === 'style') p.metrics.draws++;
      if (this.target === HEIGHT && r.y >= HEIGHT - 0.15 && o.mode !== 'ghost') {
        p.metrics.finishes++;
        if (o.mode === 'ascent' && p.resume && bracket(p.resume.options) === bracket(o)) p.resume = null;
        if (o.mode === 'speed') p.metrics.speed = Math.min(p.metrics.speed || Infinity, this.elapsed);
      }
      if (o.mode !== 'free' && o.mode !== 'ghost') {
        this.best = record(p, row);
        if (this.clean && this.elapsed > 0) this.result = row;
      }
      this.flush();
    }
    this.trace.capture(this.elapsed - this.elapsedAtStart, r, true);
    this.trace.meta = {
      route: bracket(o),
      name: row.runner,
      seconds: this.elapsed - this.elapsedAtStart,
      seed: o.seed,
      stage: o.stage,
      mode: o.mode,
      identity: p.dress.courier,
    };
    this.events.saved(p);
    this.events.finish(row, this.trace, this.best);
  }
}
