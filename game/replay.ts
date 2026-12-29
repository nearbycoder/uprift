import type { Journal } from '../engine/replay/history.ts';
import { PhysicsClock, type Simulation } from '../engine/runtime.ts';
import type { View } from '../engine/rendering/view.ts';
import { Lens } from '../engine/rendering/lens.ts';
import type { Input, Binding } from '../engine/input/controls.ts';
import type { Run } from './session.ts';
import { Stream } from '../worlds/stream.ts';
import { layer } from '../worlds/atlas.ts';
import { demonstration, titleFor, type Chapter, type Lesson } from './movement/lessons.ts';
import { Rehearsal } from './movement/rehearsal.ts';
import { prompt, movePrompt, xbox } from './ui/prompts.ts';
import { moves } from './ui/hud.ts';
import { el, render, time, icon, button } from './ui/dom.ts';
import { replayPanel } from './ui/modes.ts';
import type { Settings } from './progression/profile.ts';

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
  private prev = -1;
  private lesson?: Lesson;
  private chapters: Chapter[];
  private settings: Settings;
  private weather: number;
  private clock = new PhysicsClock();
  private originCamera?: () => void;
  private attempt?: Rehearsal;
  private previousDevice = '';
  sim: Simulation;
  speed = 0.5;
  running = true;
  get practicing() {
    return !!this.attempt;
  }
  constructor(s: Simulation, run: Run, view: View, root: HTMLElement, lesson?: Lesson) {
    this.sim = s;
    this.root = root;
    this.view = view;
    this.settings = run.profile.settings;
    this.lesson = lesson;
    const guide = lesson ? demonstration(s, lesson) : undefined;
    this.chapters = guide?.chapters ?? [];
    this.reel = guide?.reel ?? run.journal;
    this.custom = !!run.custom && !lesson;
    this.time = lesson ? 0 : Math.max(0, this.reel.duration - 9);
    this.weather = lesson ? 0 : run.weather;
    this.scene = new Stream(s, guide?.spec ?? run.stream.spec);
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
    this.speed = lesson ? 1 : 0.5;
    this.player.seek(this.time);
    view.avatar.reset();
    view.chase.reset(Math.atan2(s.runner.fx, -s.runner.fz));
    view.echo = undefined;
    this.redraw();
  }
  redraw() {
    this.prev = -1;
    this.root.innerHTML = replayPanel(
      this.reel.duration,
      this.time,
      this.running,
      this.speed,
      !!this.lens,
      this.lesson ? titleFor(this.lesson) : undefined,
    );
  }
  private chapter() {
    return Math.max(
      0,
      this.chapters.findLastIndex(c => c.at <= this.time + 1e-6),
    );
  }
  private play(on: boolean) {
    this.running = on;
    const node = el<HTMLButtonElement>('[data-act=playback]', this.root);
    const label = on ? 'Pause' : 'Play';
    node.title = label;
    node.setAttribute('aria-label', label);
    node.innerHTML = icon(label);
  }
  action(k: string) {
    if (k === 'free-camera') {
      this.lens = this.lens ? undefined : new Lens(this.view.chase, this.sim.runner);
      this.view.compose = this.lens?.apply;
      this.redraw();
    }
    if (k === 'playback') {
      if (this.time >= this.reel.duration) this.seek(0);
      this.play(!this.running);
    }
    if (k === 'rewind') {
      this.seek(0);
      this.play(true);
    }
    if ((k === 'chapter-prev' || k === 'chapter-next') && this.chapters.length) {
      const at = this.chapter();
      const next = (at + (k === 'chapter-prev' ? -1 : 1) + this.chapters.length) % this.chapters.length;
      this.scrub(this.chapters[next].at);
    }
  }
  scrub(n: number) {
    if (this.running) this.play(false);
    this.seek(n);
  }
  private seek(n: number) {
    if (this.attempt) return;
    this.prev = -1;
    const cut = Math.abs(this.time - n) > 0.1;
    this.time = Math.max(0, Math.min(n, this.reel.duration));
    this.player.seek(this.time);
    if (cut) {
      this.view.avatar.reset();
      if (!this.lens && this.lesson) {
        const r = this.sim.runner;
        this.view.chase.reset(Math.atan2(r.fx, -r.fz));
      }
    }
  }
  // Start, retry and leave operate on the scratch simulation exclusively.
  // Restoring explicitly matters when the replay cursor didn't move.
  practice(playing: boolean) {
    if (!this.attempt && playing) {
      this.running = false;
      this.lens = undefined;
      this.view.compose = undefined;
      this.originCamera = this.view.chase.bookmark();
      this.attempt = new Rehearsal(
        this.sim,
        this.custom ? undefined : this.scene,
        this.reel.controlsAt(this.time),
        this.weather,
      );
    }
    if (!this.attempt) return;
    this.attempt.restore();
    this.originCamera?.();
    this.clock.elapsed = 0;
    this.view.avatar.reset();
    this.refresh = true;
    if (playing) {
      this.root.innerHTML =
        '<div class="practice-bar"><div><small>Practice</small><b data-practice-status></b></div><div class="buttons">' +
        button('retry-practice', 'Retry', 'RotateCcw', 'btn soft') +
        button('leave-practice', 'Replay', 'Video', 'btn soft') +
        '</div></div>';
      this.previousDevice = '';
    } else {
      this.attempt = undefined;
      this.originCamera = undefined;
      this.redraw();
    }
  }
  private tutor(input: Input) {
    const device = input.device,
      m = this.reel.controlsAt(this.time);
    const holder = el('[data-lesson-keys]', this.root);
    if (this.lesson && (this.previousDevice !== device || this.prev === -1)) {
      el('[data-act=chapter-prev]', this.root).innerHTML =
        device === 'gamepad' ? xbox(4) : icon('ChevronLeft');
      el('[data-act=chapter-next]', this.root).innerHTML =
        device === 'gamepad' ? xbox(5) : icon('ChevronRight');
    }
    const parts: string[] = [];
    const direction = Math.hypot(m.x ?? 0, m.z ?? 0) > 0.085;
    if (direction) {
      const angle = Math.atan2(m.x ?? 0, -(m.z ?? 0)) - this.view.chase.yaw;
      const rotation = Math.round((angle * 4) / Math.PI) * 45;
      parts.push(
        '<span class="lesson-direction"><i style="transform:rotate(' +
          rotation +
          'deg)">' +
          icon('ArrowUp', 16) +
          '</i>' +
          movePrompt(this.settings, device) +
          '</span>',
      );
    }
    const add = (b: Binding) => parts.push(prompt(this.settings, device, b));
    if (m.walk) add('walk');
    else if (m.sprint) add('sprint');
    if (m.grip) add('grip');
    if (m.held || m.jump) add('jump');
    if (m.duck) add('duck');
    if (m.dive) add('dive');
    if (m.trick) add('trick');
    render(holder, parts.join('') || '<small>Release</small>');
    const index = this.chapter(),
      cue = this.chapters[index];
    const title = cue
      ? index + 1 + ' / ' + this.chapters.length + ' · ' + cue.title
      : moves[this.sim.runner.event] || 'Replay';
    el('[data-lesson-title]', this.root).textContent = title;
    el('[data-lesson-tip]', this.root).textContent = cue?.tip ?? '';
  }
  private world() {
    const r = this.sim.runner;
    const region = this.custom ? 0 : this.scene.zone(layer(r.y));
    if (this.refresh || this.view.region !== region) {
      this.view.build(this.sim, region, this.custom ? undefined : this.scene);
      this.refresh = false;
    }
  }
  draw(dt: number, input: Input) {
    const r = this.sim.runner;
    if (this.attempt) {
      const branch = this.attempt;
      this.view.chase.rotate(input);
      const alpha = this.clock.advance(dt, () => {
        const controls = input.sample(this.view.chase.yaw, branch.assist, this.settings.autorun);
        if (branch.step(controls)) this.refresh = true;
      });
      this.world();
      this.view.frame(this.sim, alpha, dt, false, branch.waiting);
      const status = el('[data-practice-status]', this.root);
      const message = branch.waiting
        ? 'Move when ready'
        : Math.floor(r.y) + ' m · ' + (moves[r.event] || 'Moving');
      if (status.textContent !== message) status.textContent = message;
      if (this.previousDevice !== input.device) {
        for (const action of ['retry', 'replay'] as const) {
          const b = el(
            action === 'retry' ? '[data-act=retry-practice]' : '[data-act=leave-practice]',
            this.root,
          );
          b.innerHTML =
            (input.device === 'touch'
              ? icon(action === 'retry' ? 'RotateCcw' : 'Video', 16)
              : prompt(this.settings, input.device, action)) +
            '<span>' +
            (action === 'retry' ? 'Retry' : 'Replay') +
            '</span>';
        }
        this.previousDevice = input.device;
      }
      return;
    }
    if (this.running) {
      this.time = Math.min(this.reel.duration, this.time + dt * this.speed);
      if (this.time >= this.reel.duration) {
        this.play(false);
        this.prev = -1;
      }
    }
    this.player.seek(this.time);
    this.world();
    if (this.lens) this.lens.move(input, dt);
    else {
      this.view.chase.rotate(input);
      if (this.lesson) {
        const chase = this.view.chase;
        const diff = Math.atan2(r.fx, -r.fz) - chase.yaw;
        chase.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 6.5));
      }
    }
    this.view.frame(this.sim, 1, dt, this.lesson === 'yard' && r.ground === 19);
    const slider = el<HTMLInputElement>('[data-scrub]', this.root);
    if (slider) slider.value = '' + this.time;
    if (Math.abs(this.prev - this.time) > 0.028 || !this.running || this.previousDevice !== input.device) {
      el('#scrub-time', this.root).textContent = time(this.time, 1) + ' / ' + time(this.reel.duration, 1);
      if (!this.lens) this.tutor(input);
      this.previousDevice = input.device;
      this.prev = this.time;
    }
  }
}
