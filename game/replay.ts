import { Journal } from '../engine/replay/history.ts';
import { type Simulation } from '../engine/runtime.ts';
import type { View } from '../engine/rendering/view.ts';
import { Lens } from '../engine/rendering/lens.ts';
import { type Input } from '../engine/input/controls.ts';
import { type Run } from './session.ts';
import { Stream, yard } from '../worlds/stream.ts';
import { layer } from '../worlds/atlas.ts';
import { yardLine } from './movement/yard-line.ts';
import { el, time } from './ui/dom.ts';
import { replayPanel } from './ui/modes.ts';

export function demonstration(s: Simulation) {
  const journal = new Journal();
  s.yard();
  s.spawn({ x: 0, y: 0, z: 0 });
  s.tick({});
  const drive = yardLine(s);
  for (let i = 0; i < 3600 && s.runner.ground !== 19; i++) {
    const controls = drive() ?? {};
    journal.append(s, controls);
    s.tick(controls);
  }
  for (let j = 0; j < 80; j++) {
    journal.append(s, {});
    s.tick({});
  }
  return journal;
}
export class Playback {
  private reel: Journal;
  private time = 0;
  private player: ReturnType<Journal['player']>;
  private scene: Stream;
  private lens?: Lens;
  private root: HTMLElement;
  private view: View;
  private custom = false;
  private refresh = true;
  private prev = 0;
  sim: Simulation;
  speed = 0.5;
  running = true;
  demo = false;
  constructor(s: Simulation, run: Run, view: View, root: HTMLElement, demo = false) {
    this.sim = s;
    this.root = root;
    this.view = view;
    this.demo = demo;
    this.reel = demo ? demonstration(s) : run.journal;
    this.custom = !!run.custom && !demo;
    this.time = demo ? 0 : Math.max(0, this.reel.duration - 9);
    this.scene = new Stream(s, demo ? yard : run.stream.spec);
    this.player = this.reel.player(
      s,
      () => {
        this.refresh = true;
        this.scene.sync();
      },
      () => {
        if (!this.custom && this.scene.load(s.runner.y)) this.refresh = true;
      },
    );
    this.speed = demo ? 1 : 0.5;
    this.player.seek(this.time);
    view.avatar.reset();
    view.chase.reset(Math.atan2(s.runner.fx, -s.runner.fz));
    view.echo = undefined;
    this.redraw();
  }
  redraw() {
    this.root.innerHTML = replayPanel(
      this.reel.duration,
      this.time,
      this.running,
      this.speed,
      !!this.lens,
      this.demo,
    );
  }
  action(k: string) {
    if (k === 'free-camera') {
      this.lens = this.lens ? undefined : new Lens(this.view.chase, this.sim.runner);
      this.view.compose = this.lens?.apply;
    }
    if (k === 'playback') {
      if (this.time >= this.reel.duration) this.time = 0;
      this.running = !this.running;
    }
    if (k === 'rewind') {
      this.seek(0);
      this.running = true;
    }
    this.redraw();
  }
  seek(n: number) {
    if (Math.abs(this.time - n) > 0.1) this.view.avatar.reset();
    this.time = n;
    this.player.seek(n);
  }
  draw(dt: number, input: Input) {
    if (this.running) {
      this.time = Math.min(this.reel.duration, this.time + dt * this.speed);
      if (this.time >= this.reel.duration) {
        this.running = false;
        this.redraw();
      }
    }
    this.player.seek(this.time);
    const r = this.sim.runner;
    const region = this.custom ? 0 : this.scene.zone(layer(r.y));
    if (this.refresh || this.view.region !== region) {
      this.view.build(this.sim, region, this.custom ? undefined : this.scene);
      this.refresh = false;
    }
    if (this.lens) this.lens.move(input, dt);
    else {
      this.view.chase.rotate(input);
      if (this.demo) {
        const chase = this.view.chase;
        const diff = Math.atan2(r.fx, -r.fz) - chase.yaw;
        chase.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 6.5));
      }
    }
    this.view.frame(this.sim, 1, dt, this.demo && r.ground === 19);
    const slider = el<HTMLInputElement>('[data-scrub]', this.root);
    if (slider) slider.value = '' + this.time;
    if (Math.abs(this.prev - this.time) > 0.035 || !this.running) {
      el('#scrub-time', this.root).textContent = time(this.time, 1) + ' / ' + time(this.reel.duration, 1);
      this.prev = this.time;
    }
  }
}
