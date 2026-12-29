import { Offline } from '../engine/storage/offline.ts';
import { asset as fileURL } from '../engine/storage/asset.ts';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource-variable/manrope';
import './ui/play.css';
import './ui/controller.css';
import './ui/touch.css';
import {
  inputDefaults,
  padLayout,
  padActions,
  swapPad,
  type PadAction,
  type Source,
} from '../engine/input/pad.ts';
import { loadModule, PhysicsClock, Simulation } from '../engine/runtime.ts';
import { defaultKeys, Input, type Binding } from '../engine/input/controls.ts';
import { View, type Quality } from '../engine/rendering/view.ts';
import { Instruments } from '../engine/rendering/instruments.ts';
import { Portrait } from '../engine/rendering/portrait.ts';
import { Lens } from '../engine/rendering/lens.ts';
import { Tuning, KIND, MOVE } from '../engine/abi.ts';
import { Mixer } from '../engine/audio/mixer.ts';
import { Trace, vault } from '../engine/replay/trace.ts';
import { Channel } from '../engine/net/chat.ts';
import { Poll, type Choice } from './modes/vote.ts';
import { Run, type Launch, type Notice } from './session.ts';
import { readProfile, persist, type Profile } from './progression/profile.ts';
import { difficulties, rules, validMode, type Options, type Difficulty } from './modes/catalog.ts';
import { outfit, rank, categories, cost, cast } from './characters/wardrobe.ts';
import { Hud } from './ui/hud.ts';
import { RouteCamera } from './movement/route-camera.ts';
import { button, esc, el, logo, download, readFile, show, tool } from './ui/dom.ts';
import { anchor } from '../worlds/atlas.ts';
import { Studio } from '../editor/studio.ts';
import { challenge } from './modes/featured.ts';
import { unpack, type Route } from '../editor/route.ts';
import { Playback } from './replay.ts';
import { parseLesson, type Lesson } from './movement/lessons.ts';
import { ControllerPanel } from './ui/gamepad.ts';
import { PadMenu, padHelp } from './ui/stream.ts';
import { filters, cameraPanel } from './ui/modes.ts';
import * as panels from './ui/screens.ts';

const ui = el('#ui');
const query = new URLSearchParams(location.search);
const canvas = el<HTMLCanvasElement>('#game');
const settingsKey = 'uprift.player.v1';
const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const base = import.meta.env.BASE_URL;
type Screen =
  | 'play'
  | 'pause'
  | 'modes'
  | 'settings'
  | 'moves'
  | 'closet'
  | 'log'
  | 'lab'
  | 'stream'
  | 'finish'
  | 'photo'
  | 'replay'
  | 'editor';
class Game {
  readonly view: View;
  readonly sim: Simulation;
  readonly profile: Profile;
  readonly mixer: Mixer;
  readonly input: Input;
  readonly instruments = new Instruments(document.body);
  readonly poll = new Poll();
  readonly channel = new Channel();
  readonly clock = new PhysicsClock();
  readonly padMenu = new PadMenu();
  readonly hud: Hud;
  readonly overlay: HTMLElement;
  readonly editor: Studio;
  readonly offline = new Offline();
  readonly scratch: Simulation;
  run!: Run;
  screen: Screen = 'play';
  sub = 'Career';
  pending!: Options;
  tab = 'Gameplay';
  section = 'Yard basics';
  category = 'shell';
  portrait?: Portrait;
  lens?: Lens;
  playback?: Playback;
  binding?: Binding;
  padBinding?: PadAction;
  private controllerPanel?: ControllerPanel;
  configDevice: Source = 'keyboard';
  private lastDevice?: Source;
  private restoreChase?: () => void;
  private lastImpact = 0;
  private menuClick = false;
  private moveOrigin: Screen = 'pause';
  lastGhost?: Trace;
  file?: Route;

  private timer = 0;
  private before = 0;
  private lastBuild = 0;
  private lastRespawn = 0;
  private lastSaveError = false;
  private hiddenControls = false;
  private routeCamera = new RouteCamera();
  private currentOptions?: Launch;

  private raf = 0;
  private client = import.meta.env.VITE_TWITCH_CLIENT_ID || '';
  private previous: Screen = 'pause';
  private lessonOrigin?: { page: number; action: string };
  private lastPaint = 0;
  constructor(p: Profile, simulations: Simulation[], view: View) {
    this.profile = p;
    this.sim = simulations[0];
    this.scratch = simulations[1];
    this.view = view;
    ui.innerHTML = '<div id="hud"></div><div id="overlay"></div><div id="toast" role="status" hidden></div>';
    this.overlay = el('#overlay');
    this.overlay.insertAdjacentHTML('afterend', padHelp);
    this.mixer = new Mixer(p.settings);
    this.input = new Input(canvas, p.settings.keys, k => this.key(k), p.settings);
    this.hud = new Hud(el('#hud'), this.input);
    this.editor = new Studio(view, simulations[2], simulations[3], this.overlay, t => this.message(t));
    this.instruments.debug = query.has('debug');
    this.channel.onMessage = (user, text) => this.poll.submit(user, text);
    this.channel.onChange = () => {
      if (this.run && this.channel.status !== 'Chat connected' && (this.poll.active || this.poll.winner)) {
        this.poll.cancel();
        this.effect();
      }
      if (this.screen === 'stream') this.paint();
    };
    this.bind();
    this.offline.onUpdate = () => this.updateOffline();
    void this.offline.init();
  }
  private bind() {
    const unlock = () => this.mixer.unlock();
    window.addEventListener('keydown', unlock, { capture: true });
    window.addEventListener('pointerdown', unlock, { capture: true });
    const rebind = (code: string) => {
      const old = this.binding;
      this.binding = undefined;
      if (
        old &&
        code !== 'Escape' &&
        !['MetaLeft', 'MetaRight', 'AltLeft', 'AltRight', 'ControlRight', 'Fn'].includes(code)
      ) {
        const map = this.profile.settings.keys;
        const dupe = (Object.keys(map) as Binding[]).find(k => map[k] === code);
        if (dupe) map[dupe] = map[old];
        map[old] = code;
        this.store();
      }
      this.paint();
    };
    window.addEventListener(
      'pointerdown',
      e => {
        this.menuClick = true;
        if (this.binding && e.pointerType === 'mouse') {
          e.preventDefault();
          e.stopImmediatePropagation();
          rebind('Mouse' + e.button);
        }
      },
      true,
    );
    window.addEventListener(
      'pointerup',
      () => {
        this.menuClick = false;
      },
      true,
    );
    window.addEventListener(
      'pointercancel',
      () => {
        this.menuClick = false;
      },
      true,
    );
    this.overlay.addEventListener('contextmenu', e => {
      if (this.tab === 'Controls') e.preventDefault();
    });
    window.addEventListener(
      'keydown',
      e => {
        if (this.binding) {
          e.preventDefault();
          e.stopImmediatePropagation();
          rebind(e.code);
          return;
        }
        if (this.controllerPanel?.testing && e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.controllerPanel.toggle();
          this.input.clear();
          return;
        }
        if (this.padBinding && e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.padBinding = undefined;
          this.paint();
          return;
        }
        if (e.key === 'Escape' && this.screen !== 'play') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.back();
        }
      },
      true,
    );
    ui.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (b) {
        e.preventDefault();
        void this.action(b.dataset.act!).catch(error => this.error(error));
      } else if (e.target === this.overlay && this.screen !== 'finish') this.back();
    });
    const change = (e: Event) => {
      const target = e.target as HTMLInputElement;
      if ((e.type === 'change' && target.type === 'range') || (e.type === 'input' && target.type !== 'range'))
        return;
      try {
        this.change(target);
      } catch (error) {
        this.error(error);
      }
    };
    this.overlay.addEventListener('input', change);
    this.overlay.addEventListener('change', change);
    document.addEventListener('visibilitychange', () => {
      this.mixer.silent(document.hidden);
      if (!document.hidden) this.view.dirty = true;
      this.before = 0;
      if (document.hidden) {
        if (this.playback?.practicing) this.practice(false);
        if (this.screen === 'play') this.display('pause');
        this.run?.save();
      }
    });
    window.addEventListener('blur', () => {
      if (this.playback?.practicing) this.practice(false);
      if (this.screen === 'play' && this.run?.started && !query.has('studio')) this.display('pause');
    });
    window.addEventListener('pagehide', () => {
      this.run?.save();
      this.channel.disconnect();
    });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.playback?.practicing) this.practice(false);
      if (!document.pointerLockElement && this.screen === 'play' && this.run?.started) this.display('pause');
    });
    window.addEventListener('error', e => {
      if (e.error) console.error(e.error);
    });
    window.addEventListener('gamepadconnected', () =>
      this.message('Gamepad connected · Start opens the menu.'),
    );
  }
  private store() {
    if (!persist(this.profile) && !this.lastSaveError) {
      this.lastSaveError = true;
      this.message('Storage is unavailable. Your progress will last for this session.');
    }
  }
  error(e: unknown) {
    this.message(e instanceof Error ? e.message : 'This action could not be completed.');
  }
  message(text: string) {
    const toast = el('#toast');
    toast.textContent = text;
    show(toast, true);
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => show(toast, false), 3700);
  }
  private notify(n: Notice) {
    if (n.sound) this.mixer.cue(n.sound === 'ping' ? 'pick' : n.sound);
    this.hud.announce(n);
  }
  private setGhost(trace: Trace, saved = false) {
    this.lastGhost = trace;
    if (saved)
      void vault('last-ghost', trace.binary()).catch(() =>
        this.message('Ghost storage is full. Export the file before leaving.'),
      );
  }
  private refresh() {
    const run = this.run;
    if (this.lastRespawn !== run.resets) {
      this.lastRespawn = run.resets;
      const yaw = run.here.yaw;
      this.view.chase.reset(yaw);
      this.routeCamera.reset();
      this.view.avatar.reset();
      this.lastBuild = -1;
    }
    const zone = run.zone;
    if (this.lastBuild !== run.stream.revision || this.view.region !== zone) {
      this.lastBuild = run.stream.revision;
      this.view.build(this.sim, zone, run.custom ? undefined : run.stream);
    }
  }
  start(o: Options, args: Launch = {}) {
    this.restoreChase = undefined;
    this.poll.cancel();
    this.view.dusk = false;
    this.view.storm = 0;
    this.editor.close();
    this.view.compose = undefined;
    this.lens = undefined;
    this.playback = undefined;
    this.clock.elapsed = 0;
    Object.assign(this.sim.params, Tuning);
    this.currentOptions = args;
    this.run = new Run(
      this.sim,
      this.profile,
      o,
      {
        notify: n => this.notify(n),
        saved: () => this.store(),
        finish: (_row, trace) => {
          const won = !this.run.failure;
          this.mixer.cue(won ? 'win' : 'fail');
          if (won && this.run.clean && !this.run.custom && !this.run.bonus && o.mode !== 'ghost')
            this.setGhost(trace, true);
          this.display('finish');
        },
      },
      args,
    );
    this.pending = this.run.options;
    this.lastRespawn = 0;
    this.lastBuild = -1;
    this.hud.reset();
    this.lastImpact = 0;
    this.view.avatar.dress(outfit(this.profile.dress, this.profile.settings.trail));
    const ghost = args.ghost;
    this.view.rival(ghost ? outfit({ courier: ghost.meta.identity, items: {} }) : undefined);
    this.refresh();
    this.display('play');
    this.before = 0;
  }
  async boot() {
    const p = this.profile,
      s = p.settings;
    const mode = query.get('mode') ?? 'ascent';
    if (query.has('courier')) {
      const courier = Number(query.get('courier')),
        shell = Number(query.get('shell'));
      if (Number.isInteger(courier) && cast[courier]) {
        const items =
          query.has('shell') &&
          Number.isInteger(shell) &&
          categories.shell.options[shell] &&
          cost('shell', shell) <= rank(p)
            ? { shell }
            : ({} as Record<string, number>);
        p.dress = { courier, items };
        this.store();
      }
      const address = new URL(location.href);
      address.searchParams.delete('courier');
      address.searchParams.delete('shell');
      history.replaceState({}, '', address);
    }
    const level = query.get('difficulty');
    const difficulty =
      difficulties.find(d => d.toLowerCase() === level?.toLowerCase()) ??
      (query.has('training') ? 'Training' : s.difficulty);
    const route = new URLSearchParams(location.hash.slice(1)).get('route');
    let o = rules({
      mode: validMode(mode) ? mode : 'ascent',
      seed: Number(query.get('seed') ?? 26527),
      threshold: Number(query.get('threshold') ?? 12),
      difficulty,
      assist: query.has('assist') ? query.get('assist') !== '0' : s.assist,
    });
    try {
      const buf = await vault<ArrayBuffer>('last-ghost');
      if (buf) this.setGhost(Trace.parse(buf));
    } catch {}
    const featured = challenge(query.get('challenge') || '');
    if (route || featured) {
      try {
        const custom = route ? await unpack(route) : featured!;
        this.file = custom;
        this.start(rules({ mode: 'creator' }), { custom: custom.items, start: custom.start });
        this.message(custom.title + (route ? ' · Shared route' : ' · Studio challenge'));
      } catch (error) {
        this.start(rules({}));
        this.error(error);
      }
    } else {
      if (
        !query.has('mode') &&
        !query.has('new') &&
        p.resume &&
        o.difficulty !== 'Merciless' &&
        !level &&
        !query.has('training')
      )
        o = rules(p.resume.options);
      const resume = !query.has('new') && o.mode === 'ascent' ? (p.resume ?? undefined) : undefined;
      const ghost = o.mode === 'ghost' ? this.lastGhost : undefined;
      const missing = o.mode === 'ghost' && !ghost;
      this.start(missing ? rules({}) : o, { resume, ghost });
      if (missing) {
        this.pending = o;
        this.display('modes');
      }
      if (o.mode === 'creator') this.display('editor');
      else if (query.has('demo')) {
        this.replay(parseLesson(query.get('demo')));
      } else if (query.has('modes')) this.display('modes');
      else if (query.has('controls')) {
        const scheme = query.get('controls');
        this.tab = 'Controls';
        this.display('settings');
        this.configDevice = scheme === 'gamepad' || scheme === 'touch' ? scheme : 'keyboard';
        this.paint();
      }
    }
    if (import.meta.env.DEV) {
      const app = this;
      Object.assign(window, {
        lab: {
          sim: this.sim,
          get stream() {
            return app.run.stream;
          },
          view: this.view,
          input: this.input,
          app: this,
          goto: (j: number) => this.jumpTo(j),
        },
      });
      if (query.has('sector')) this.jumpTo(Number(query.get('sector')));
    }
    this.raf = requestAnimationFrame(this.frame);
  }
  private jumpTo(j: number) {
    const start = j < 0 ? { x: 0, y: 0, z: 0 } : anchor(j),
      sim = this.sim;
    this.run.stream.load(start.y, true);
    const next = j >= 0 ? sim.byId.get((j + 1) * 100 + 1) : undefined;
    const yaw = next ? Math.atan2(next.x - start.x, start.z - next.z) : 0;
    sim.spawn(start, { fx: Math.sin(yaw), fz: -Math.cos(yaw) });
    sim.tick({});
    this.view.chase.reset(yaw);
    this.view.avatar.reset();
    this.view.build(sim, this.run.zone, this.run.stream);
    this.run.bonus = true;
  }
  private playPending(resume = false) {
    const o =
      resume && this.profile.resume
        ? rules(this.profile.resume.options)
        : rules({ ...this.pending, assist: this.profile.settings.assist });
    if (o.mode === 'creator') {
      this.display('editor');
      return;
    }
    if (o.mode === 'ghost' && !this.lastGhost) {
      this.message('Import a ghost or finish a run first.');
      return;
    }
    this.run.save();
    if (!['speed', 'daily', 'iron', 'free', 'ghost'].includes(o.mode))
      this.profile.settings.difficulty = o.difficulty;
    if (o.mode === 'ascent' && !resume) this.profile.resume = null;
    this.store();
    this.start(o, {
      resume: resume ? (this.profile.resume ?? undefined) : undefined,
      ghost: o.mode === 'ghost' ? this.lastGhost : undefined,
    });
    const target = new URL(location.href);
    target.hash = '';
    target.search = '';
    if (o.mode !== 'ascent') target.searchParams.set('mode', o.mode);
    if (o.mode === 'endless') target.searchParams.set('seed', '' + o.seed);
    history.replaceState({}, '', target);
  }
  private updateOffline() {
    const block = el<HTMLElement>('#offline', this.overlay);
    if (!block) return;
    block.hidden = this.offline.state === 'unavailable';
    const control = el<HTMLButtonElement>('button', block);
    const saved = this.offline.state === 'saved';
    control.disabled = this.offline.state === 'working';
    control.textContent = saved ? 'Remove offline copy' : 'Save for offline play';
    el('p', block).textContent =
      this.offline.message ||
      (saved
        ? 'Ready offline. Open this play page to run without a connection.'
        : 'Keep the game and all 20 tracks on this device. Allow about 35 MB.');
  }
  private paint() {
    const s = this.screen,
      r = this.run,
      p = this.profile,
      box = this.overlay;
    const page = box.firstElementChild?.scrollTop ?? 0;
    const active = box.contains(document.activeElement) ? (document.activeElement as HTMLElement) : undefined;
    if (s === 'pause') box.innerHTML = panels.pause(r, this.input.device);
    if (s === 'settings')
      box.innerHTML = panels.settings(
        p.settings,
        this.tab,
        r,
        this.view.quality,
        this.binding,
        this.configDevice,
        this.padBinding,
      );
    if (s === 'settings' && this.tab === 'Gameplay') this.updateOffline();
    if (s === 'modes')
      box.innerHTML = panels.choose(
        p,
        this.pending,
        this.lastGhost
          ? this.lastGhost.meta.name +
              ' · ' +
              this.lastGhost.meta.mode +
              ' · ' +
              this.lastGhost.meta.seconds.toFixed(2) +
              ' s'
          : '',
      );
    if (s === 'moves') box.innerHTML = panels.guide(p.settings, this.section, p, this.input.device);
    if (s === 'closet') box.innerHTML = panels.wardrobe(p, this.category);
    if (s === 'log') box.innerHTML = panels.logbook(r, this.sub);
    if (s === 'stream') box.innerHTML = panels.community(r, this.channel, this.poll, this.client);
    if (s === 'finish') box.innerHTML = panels.conclusion(r, r.options.mode === 'yard' && !r.failure);
    if (s === 'photo' && this.lens)
      box.innerHTML = this.hiddenControls
        ? tool('hide-camera', 'Show controls', 'Eye')
        : cameraPanel(this.lens, this.view.quality, p.achievements.length > 0, this.input.device);
    if (s === 'lab') box.innerHTML = panels.labPanel(this.run.sim, this.instruments.debug);
    if (s === 'play') box.replaceChildren();
    this.controllerPanel =
      s === 'settings' && this.configDevice === 'gamepad' && this.tab === 'Controls'
        ? new ControllerPanel(box, p.settings)
        : undefined;
    if ((s === 'settings' || s === 'closet') && box.firstElementChild) {
      box.firstElementChild.scrollTop = page;
      if (active?.dataset.slot !== undefined)
        box.querySelector<HTMLElement>('[data-slot]')?.focus({ preventScroll: true });
    }
  }
  display(s: Screen) {
    const before = this.screen;
    el('#hud').classList.remove('rehearsing');
    if (before === 'closet') this.view.avatar.reset();
    if (before === 'photo' || before === 'editor' || before === 'replay') {
      this.view.compose = undefined;
      this.lens = undefined;
      this.playback = undefined;
      if (before === 'editor') this.editor.close();
      this.restoreChase?.();
      this.restoreChase = undefined;
      if (before !== 'photo') {
        this.lastBuild = -1;
        this.view.avatar.reset();
        this.refresh();
      }
      if (this.view.finish) this.view.finish.aperture.value = 0;
      canvas.style.filter = '';
    }
    if (s === 'photo' || s === 'editor' || s === 'replay') this.restoreChase = this.view.chase.bookmark();
    if (s === 'moves' && before !== 'replay') this.moveOrigin = before;
    if (s === 'settings' && before !== 'settings') this.configDevice = this.input.device;
    this.previous = before;
    this.screen = s;
    this.view.dirty = true;
    this.binding = undefined;
    this.padBinding = undefined;
    this.overlay.replaceChildren();
    this.padMenu.reset();
    this.overlay.dataset.screen = s;
    document.body.dataset.layer = s;
    this.input.enabled = ['closet', 'photo', 'editor', 'replay', 'play'].includes(s);
    this.input.capture = s === 'play';
    this.input.clear();
    this.hud.touchControls.clear();
    this.mixer.pause(s !== 'play' && s !== 'replay');
    this.instruments.training = false;
    if (s !== 'play' && document.pointerLockElement) document.exitPointerLock();
    if (s === 'play') {
      canvas.focus({ preventScroll: true });
    }
    if (s === 'pause') this.run.save();
    if (s === 'photo') {
      this.hiddenControls = false;
      this.lens = new Lens(this.view.chase, this.sim.runner);
      this.view.compose = this.lens.apply;
    }
    if (s === 'closet') {
      this.scratch.yard();
      this.scratch.spawn({ x: 0, y: 0, z: 0 });
      this.scratch.tick({});
      this.view.avatar.reset();
      this.portrait ??= new Portrait(this.view.renderer);
      this.portrait.focus('full', true);
    }
    if (s === 'editor') {
      if (this.file) {
        this.editor.import(this.file);
        this.file = undefined;
      }
      this.editor.open(this.run.custom ? this.run.trace : undefined);
    }
    if (s === 'modes' && before !== 'modes' && !this.pending) this.pending = this.run.options;
    show(el('#hud'), s === 'play' && !this.hud.mute);
    show(el('#instruments'), false);
    this.paint();
  }
  back() {
    const s = this.screen;
    if (this.playback?.practicing) {
      this.practice(false);
      return;
    }
    if (s === 'play') {
      this.display('pause');
      return;
    }
    if (s === 'finish') {
      this.display('modes');
      return;
    }
    if (s === 'pause') {
      this.display(this.run.done ? 'finish' : 'play');
      return;
    }
    if (s === 'photo' || s === 'replay') {
      const from = this.previous;
      const restore = s === 'replay' ? this.lessonOrigin : undefined;
      this.lessonOrigin = undefined;
      this.display(
        this.run.done ? 'finish' : from === 'play' || from === 'moves' || from === 'log' ? from : 'pause',
      );
      if (restore && this.screen === from) {
        if (this.overlay.firstElementChild) this.overlay.firstElementChild.scrollTop = restore.page;
        this.overlay
          .querySelector<HTMLElement>('[data-act="' + restore.action + '"]')
          ?.focus({ preventScroll: true });
      }
    } else if (this.run.done) this.display('finish');
    else if (s === 'moves' && this.moveOrigin === 'play') this.display('play');
    else this.display('pause');
  }
  private key(k: Binding) {
    const p = this.profile.settings;
    if (k === 'menu') {
      if (this.controllerPanel?.testing) {
        this.controllerPanel.toggle();
        this.input.clear();
        return;
      }
      if (this.padBinding || this.binding) {
        this.binding = undefined;
        this.padBinding = undefined;
        this.paint();
        return;
      }
      this.back();
      return;
    }
    if (k === 'fullscreen') {
      void this.action('full').catch(e => this.error(e));
      return;
    }
    if (this.screen === 'photo') {
      if (k === 'hud') {
        this.hiddenControls = !this.hiddenControls;
        this.paint();
      }
      if (k === 'photo') this.back();
      return;
    }
    if (this.screen === 'replay') {
      if (k === 'replay') this.back();
      if (this.playback?.practicing) {
        if (k === 'retry') this.practice(true);
        if (k === 'view') p.firstPerson = !p.firstPerson;
        if (k === 'side') p.side *= -1;
        if (k === 'align') {
          const r = this.scratch.runner;
          this.view.chase.yaw = Math.atan2(r.fx, -r.fz);
        }
      }
      return;
    }
    if (this.screen !== 'play') return;
    if (k === 'debug') this.instruments.debug = !this.instruments.debug;
    if (k === 'retry') {
      if (this.run.competitive || this.run.options.difficulty === 'Merciless') this.restart();
      else this.run.returnToMark();
    }
    if (k === 'view') p.firstPerson = !p.firstPerson;
    if (k === 'side') p.side *= -1;
    if (k === 'align') this.routeCamera.align(this.run, this.view.chase.yaw);
    if (k === 'guide') this.display('moves');
    if (k === 'anchor') this.run.mark(this.view.chase.yaw);
    if (k === 'photo') this.display('photo');
    if (k === 'hud') this.hud.mute = !this.hud.mute;
    if (k === 'replay') this.replay();
  }
  private restart() {
    const source = this.currentOptions;
    if (this.run.options.mode === 'ascent') {
      this.profile.resume = null;
      this.store();
    }
    this.start(this.run.options, { ghost: source?.ghost, custom: source?.custom, start: source?.start });
  }
  private practice(on: boolean) {
    if (!this.playback) return;
    this.playback.practice(on);
    this.input.capture = on;
    this.input.clear();
    this.hud.touchControls.clear();
    this.padMenu.reset();
    const hud = el('#hud');
    hud.classList.toggle('rehearsing', on);
    this.hud.touchControls.sync(this.profile.settings, on && this.input.device === 'touch');
    show(hud, on);
    if (on) canvas.focus({ preventScroll: true });
    else if (document.pointerLockElement) document.exitPointerLock();
  }
  private replay(demo?: Lesson) {
    if (!demo && this.run.journal.length < 10) {
      this.message('Move through the course to record a replay.');
      return;
    }
    this.lessonOrigin =
      demo && (this.screen === 'log' || this.screen === 'moves')
        ? {
            page: this.overlay.firstElementChild?.scrollTop ?? 0,
            action: demo === 'yard' ? 'demo' : 'demo/' + demo,
          }
        : undefined;
    this.display('replay');
    Object.assign(this.scratch.params, Tuning);
    this.playback = new Playback(this.scratch, this.run, this.view, this.overlay, demo);
  }
  private change(e: HTMLInputElement) {
    const d = e.dataset,
      value = e.value,
      n = Number(value),
      p = this.profile;
    if (e.id === 'client-id') this.client = value.trim();
    if (d.ed) {
      this.editor.change(d.ed, value);
      return;
    }
    if (d.tune) {
      const k = d.tune as keyof typeof Tuning;
      if (Object.hasOwn(Tuning, k) && Number.isFinite(n)) {
        this.sim.params[k] = n;
        this.run.bonus = true;
        this.run.clean = false;
      }
    }
    if (e.nextElementSibling instanceof HTMLOutputElement)
      e.nextElementSibling.value = Number(n.toFixed(3)) + (e.nextElementSibling.dataset.unit ?? '');
    if (d.setting) {
      const key = d.setting;
      if (!Object.hasOwn(p.settings, key)) return;
      Object.assign(p.settings, { [key]: e.type === 'checkbox' ? e.checked : n });
      if (this.tab === 'Camera' || key === 'trail') this.view.dirty = true;
      if (key === 'trail') this.view.avatar.dress(outfit(p.dress, p.settings.trail));
      this.mixer.apply();
      this.store();
    }
    if (d.seed !== undefined) this.pending = { ...this.pending, seed: n >>> 0 };
    if (d.threshold !== undefined) this.pending = { ...this.pending, threshold: n };
    if (d.stage !== undefined) this.pending = { ...this.pending, stage: n };
    if (d.slot !== undefined && categories[value]) {
      this.category = value;
      this.portrait?.focus(value);
      this.paint();
    }
    if (d.lens && this.lens) Object.assign(this.lens, { [d.lens]: n });
    if (d.filter !== undefined && this.lens) {
      this.lens.filter = value;
      canvas.style.filter = filters[value] ?? 'none';
    }
    if (d.rate !== undefined && this.playback) this.playback.speed = n;
    if (d.scrub !== undefined && this.playback) this.playback.scrub(n);
    if (d.vote) {
      if (e.checked) this.poll.enabled.add(d.vote as Choice);
      else this.poll.enabled.delete(d.vote as Choice);
      this.paint();
    }
  }
  private dress() {
    const suit = outfit(this.profile.dress, this.profile.settings.trail);
    if (this.poll.winner === 'ribbon') suit.trail = '#fc34e5';
    this.view.avatar.dress(suit);
  }
  private effect(winner?: Choice) {
    const run = this.run;
    this.view.dirty = true;
    this.view.dusk = winner === 'dusk';
    this.view.storm = winner === 'sun' ? -1 : winner === 'rain' ? 1 : 0;
    run.weather = winner === 'rain' ? 1 : winner === 'sun' && run.zone === 6 ? -1 : 0;
    run.bridge = winner === 'bridge';
    this.dress();
  }
  private async action(id: string) {
    const [key, value] = id.split('/'),
      p = this.profile,
      s = p.settings;
    switch (key) {
      case 'back':
      case 'close-camera':
      case 'close-editor':
        this.back();
        return;
      case 'pause':
      case 'settings':
      case 'closet':
      case 'moves':
      case 'stream':
      case 'lab':
      case 'photo':
        this.display(key);
        return;
      case 'modes':
        this.pending = { ...this.run.options };
        this.display('modes');
        return;
      case 'edit':
        this.display('editor');
        return;
      case 'log':
        this.sub = value || 'Career';
        this.display('log');
        return;
      case 'demo':
        this.replay(parseLesson(value));
        return;
      case 'replay':
        this.replay();
        return;
      case 'full':
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
        else this.message('Fullscreen is unavailable in this browser.');
        return;
      case 'return':
        this.run.returnToMark();
        if (!this.run.done) this.display('play');
        return;
      case 'offline':
        await this.offline.toggle();
        return;
      case 'restart':
        this.restart();
        return;
      case 'finish':
        this.run.end();
        return;
      case 'continue':
        this.playPending(true);
        return;
      case 'start':
        this.playPending();
        return;
      case 'ascent': {
        const o = rules(p.resume?.options ?? { mode: 'ascent', difficulty: 'Adventure', assist: s.assist });
        const pos = anchor(0);
        const first = this.sim.chart(0, 0, o.seed).find(b => b.tag === 1 && b.route === 0);
        const yaw = first ? Math.atan2(first.x - pos.x, pos.z - first.z) : 0;
        this.start(o, {
          resume: p.resume ?? {
            options: o,
            point: { ...pos, yaw },
            seconds: this.run.elapsed,
            high: this.sim.runner.high,
            lost: this.sim.runner.lost,
            falls: this.sim.runner.falls,
          },
        });
        history.replaceState({}, '', base + 'play/');
        return;
      }
      case 'practice':
        this.run.save();
        this.start(rules({ mode: 'yard', difficulty: 'Training', assist: s.assist }));
        return;
      case 'mode':
        if (validMode(value))
          this.pending = rules({ mode: value, assist: s.assist, difficulty: s.difficulty });
        this.paint();
        return;
      case 'difficulty':
        this.pending = rules({ ...this.pending, difficulty: value as Difficulty });
        this.paint();
        return;
      case 'share-seed': {
        const o = rules(this.pending),
          url = new URL(base + 'play/', location.origin);
        url.searchParams.set('mode', o.mode);
        if (o.mode === 'endless') {
          url.searchParams.set('seed', String(o.seed));
          url.searchParams.set('difficulty', o.difficulty);
          url.searchParams.set('assist', o.assist ? '1' : '0');
        }
        await navigator.clipboard.writeText(url.href);
        this.message(
          o.mode === 'daily' ? 'Daily link copied · course changes at midnight UTC.' : 'Tower link copied.',
        );
        return;
      }
      case 'tab':
        this.tab = value;
        this.binding = undefined;
        this.padBinding = undefined;
        this.paint();
        this.overlay.firstElementChild?.scrollTo(0, 0);
        return;
      case 'guide':
        this.section = value;
        this.paint();
        return;
      case 'quality':
        s.quality = Number(value);
        this.store();
        this.paint();
        return;
      case 'reload': {
        this.run.save();
        const url = new URL(location.href);
        url.searchParams.delete('q');
        history.replaceState({}, '', url);
        location.reload();
        return;
      }
      case 'quick':
        this.display('play');
        this.key(value as Binding);
        return;
      case 'controls':
        this.configDevice = value as Source;
        this.binding = undefined;
        this.padBinding = undefined;
        this.paint();
        return;
      case 'pad-tuning':
        if (this.padBinding) {
          this.padBinding = undefined;
          this.paint();
        }
        this.controllerPanel?.toggleTuning();
        this.padMenu.reset();
        return;
      case 'calibrate':
        if (this.controllerPanel?.testing) this.controllerPanel.meters.start(this.input.controller);
        return;
      case 'vibrate':
        if (this.controllerPanel?.testing && s.rumble) this.input.controller.pulse(0.5, 0.65, 180);
        return;
      case 'pad-test':
        if (this.padBinding) {
          this.padBinding = undefined;
          this.paint();
        }
        this.controllerPanel?.toggle();
        this.padMenu.reset();
        this.input.controller.waitForRelease();
        return;
      case 'pad-face':
      case 'pad-bind':
        if (this.controllerPanel?.testing) return;
        if (!padActions.includes(value as PadAction) || value === 'menu') return;
        const selected = value as PadAction;
        if (this.padBinding && key === 'pad-face') {
          if (swapPad(s.padMap, this.padBinding, s.padMap[selected])) this.store();
          this.padBinding = undefined;
        } else this.padBinding = this.padBinding === selected ? undefined : selected;
        this.input.controller.waitForRelease();
        this.paint();
        return;
      case 'bumper':
      case 'pad-reset':
        Object.assign(s.padMap, padLayout(key === 'bumper'));
        this.padBinding = undefined;
        this.store();
        this.paint();
        return;
      case 'touch-reset': {
        const { touchScale, touchOpacity, swipeSpeed, leftHanded, edgeSprint } = inputDefaults();
        Object.assign(s, { touchScale, touchOpacity, swipeSpeed, leftHanded, edgeSprint });
        this.store();
        this.paint();
        return;
      }
      case 'bind':
        this.binding = value as Binding;
        this.paint();
        return;
      case 'bindings-reset':
        Object.assign(s.keys, defaultKeys);
        this.store();
        this.paint();
        return;
      case 'debug':
        this.instruments.debug = !this.instruments.debug;
        this.paint();
        return;
      case 'tune-reset':
        Object.assign(this.sim.params, Tuning);
        this.paint();
        return;
      case 'prev':
      case 'next':
      case 'wear':
      case 'undress': {
        if (key === 'wear') {
          const n = Number(value);
          if (categories[this.category]?.options[n] && cost(this.category, n) <= rank(p))
            p.dress.items[this.category] = n;
        } else {
          this.portrait?.focus();
          if (key !== 'undress')
            p.dress.courier = (p.dress.courier + (key === 'prev' ? -1 : 1) + cast.length) % cast.length;
          p.dress.items = {};
        }
        this.dress();
        this.store();
        this.paint();
        return;
      }
      case 'rotate':
        this.portrait?.flip();
        return;
      case 'fit':
        this.portrait?.focus();
        return;
      case 'zoom':
        this.portrait?.magnify(value === 'in' ? 0.77 : 1.3);
        return;
      case 'ghost-save': {
        const trace =
          this.run.done &&
          this.run.options.mode !== 'ghost' &&
          this.run.clean &&
          !this.run.failure &&
          !this.run.custom &&
          !this.run.bonus
            ? this.run.trace
            : this.lastGhost;
        if (!trace) {
          this.message('Complete an uninterrupted run to save a ghost.');
          return;
        }
        download(
          new Blob([trace.binary()], { type: 'application/octet-stream' }),
          'uprift-' + trace.meta.mode + '.ghost',
        );
        return;
      }
      case 'ghost-upload': {
        const file = await readFile('.ghost');
        const ghost = Trace.parse(await file.arrayBuffer());
        this.setGhost(ghost, true);
        this.pending = rules({ mode: 'ghost', assist: s.assist });
        this.display('modes');
        return;
      }
      case 'ed':
        if (value === 'test') {
          const data = this.editor.design;
          this.run.save();
          this.start(rules({ mode: 'creator', assist: s.assist }), { custom: data.items, start: data.start });
          return;
        }
        await this.editor.action(value);
        return;
      case 'snap':
        this.view.shoot(blob => download(blob, 'uprift-' + Math.floor(this.sim.runner.y) + 'm.png'));
        return;
      case 'reset-camera':
        this.lens?.reset(this.view.chase, this.sim.runner);
        canvas.style.filter = '';
        this.paint();
        return;
      case 'hide-camera':
        this.hiddenControls = !this.hiddenControls;
        this.paint();
        return;
      case 'retry-practice':
      case 'leave-practice':
      case 'try-here':
        this.practice(key !== 'leave-practice');
        return;
      case 'chapter-next':
      case 'chapter-prev':
      case 'rewind':
      case 'playback':
      case 'free-camera':
        this.playback?.action(key);
        return;
      case 'link-twitch':
        this.client = el<HTMLInputElement>('#client-id').value.trim();
        this.channel.authorize(this.client);
        return;
      case 'disconnect':
        this.channel.disconnect();
        return;
      case 'vote':
        if (this.run.competitive || this.channel.status !== 'Chat connected' || this.poll.enabled.size < 2)
          return;
        this.poll.start(performance.now() / 1000);
        this.display('play');
        return;
      case 'stop-vote':
        this.poll.cancel();
        this.effect();
        this.paint();
        return;
      case 'minimal':
        s.minimal = !s.minimal;
        this.store();
        this.message('Minimal HUD ' + (s.minimal ? 'on' : 'off'));
        return;
    }
  }
  private frame = (now: number) => {
    const dt = this.before ? Math.max(0, (now - this.before) / 1000) : 1 / 60;
    this.before = now;
    const t = now / 1000,
      step = Math.min(0.1, dt),
      input = this.input,
      view = this.view;
    const s = this.profile.settings;
    try {
      input.poll(step);
      if (input.device !== this.lastDevice && !this.menuClick) {
        document.body.dataset.device = this.lastDevice = input.device;
        if (['moves', 'pause', 'photo'].includes(this.screen)) this.paint();
        if (!input.pad) this.padMenu.reset();
      }
      this.controllerPanel?.update(input.controller);
      if (input.pad && !this.controllerPanel?.testing) {
        if (input.controller.taps.size || input.stick.x || input.stick.y) this.mixer.unlock();
        if (this.padBinding) {
          const code = input.controller.taps.values().next().value;
          if (code !== undefined) {
            if (swapPad(s.padMap, this.padBinding, code)) this.store();
            this.padBinding = undefined;
            input.controller.waitForRelease();
            this.paint();
          }
        } else if (this.screen !== 'play' && !this.playback?.practicing)
          this.padMenu.tick(input, this.overlay, t, () => this.back());
      }
      const run = this.run;
      run.updateClock(now);
      view.weather.lightning = s.flashes;
      const decision = this.poll.tick(t);
      if (decision) {
        if (this.poll.winner) {
          run.bonus = true;
          this.message('Chat chose ' + this.poll.winner + ' · unranked run');
        }
        this.effect(this.poll.winner);
        if (this.screen === 'stream') this.paint();
      }
      if (this.screen === 'play') {
        const camera = view.chase;
        camera.rotate(input);
        camera.yaw = this.routeCamera.frame(run, camera.yaw, step, !!(input.lookX || input.lookY));
        const begin = performance.now();
        let ticks = 0;
        const alpha = this.clock.advance(dt, () => {
          if (!run.done) {
            run.step(input.sample(camera.yaw, run.options.assist, s.autorun), now);
            ticks++;
          }
        });
        this.instruments.meter(dt, performance.now() - begin, ticks);
        this.refresh();
        const state = this.sim.runner;
        if (input.pad && state.serial !== this.lastImpact) {
          this.lastImpact = state.serial;
          if (
            state.event === MOVE.LEDGE_GRAB ||
            state.event === MOVE.WALL_CATCH ||
            state.event === MOVE.RECOVERY
          )
            input.rumble(0.22, 0.63, 90);
          else if (
            state.event === MOVE.STUMBLE ||
            state.event === MOVE.LANDING_ROLL ||
            state.event === MOVE.SLIDE_LAND
          )
            input.rumble(Math.min(0.88, state.impact / 29), 0.35, 125);
          else if (
            state.event === MOVE.SWING_LAUNCH ||
            state.event === MOVE.WALL_JUMP ||
            state.event === MOVE.LONG_JUMP
          )
            input.rumble(0, 0.39, 69);
        }
        view.echo = run.ghost?.sample(run.elapsed);
        view.frame(this.sim, alpha, step, run.done && !run.failure, !run.started);
        if (!run.done) {
          this.instruments.training = run.options.difficulty === 'Training' && s.trajectory;
          this.instruments.draw(this.sim, camera.camera, view.renderer, view.backend);
          const meter = s.profile
            ? view.backend +
              ' · ' +
              this.instruments.fps +
              ' fps · ' +
              this.instruments.cost.toFixed(3) +
              ' ms/tick'
            : '';
          this.hud.draw(run, camera.camera, camera.yaw, t, meter, this.poll.readout(t));
          this.mixer.frame(this.sim.runner, run.zone, run.zone === 6 ? 0.86 : run.weather);
        }
      } else if (this.playback) {
        if (this.playback.practicing) this.hud.touchControls.sync(s, input.device === 'touch');
        this.playback.draw(step, input);
        this.mixer.frame(this.scratch.runner, view.region, 0);
      } else if (this.screen === 'editor') {
        this.editor.frame(input, step);
      } else if (this.screen === 'photo' && this.lens) {
        this.lens.move(input, step);
        if (view.finish) {
          view.finish.aperture.value = this.lens.aperture;
          view.finish.focus.value = this.lens.focus;
        }
        view.frame(this.sim, 1, step, run.done && !run.failure, false, true);
      } else if (this.screen === 'closet') {
        this.portrait?.draw(this.scratch, view.avatar, el('.wardrobe'), input, this.category, step);
      } else if (view.dirty || (this.screen === 'finish' && now - this.lastPaint > 64)) {
        // Paused scenes have no simulation changes. Keep polling every
        // display frame for menus and the tester without resubmitting 3D.
        this.lastPaint = now;
        view.frame(this.sim, 1, Math.min(0.075, Math.max(dt, 1 / 20)), run.done && !run.failure);
      }
      input.resetLook();
      this.raf = requestAnimationFrame(this.frame);
    } catch (error) {
      this.run.save();
      this.mixer.dispose();
      this.input.dispose();
      failure(error);
    }
  };
}

function failure(e: unknown) {
  console.error(e);
  const retry = new URL(location.href);
  retry.searchParams.set('gl', '1');
  retry.searchParams.set('q', '0');
  const message = e instanceof Error ? e.message.slice(0, 220) : 'The game could not start.';
  ui.innerHTML =
    '<div class="wait">' +
    logo +
    '<h2>Unable to launch</h2><p>' +
    esc(message) +
    '</p><p>Enable hardware acceleration and check that your browser supports WebAssembly and WebGPU or WebGL 2. Try the lighter renderer to reduce graphics requirements.</p><div class="buttons"><a class="btn primary" href="' +
    esc(retry.href) +
    '">Try WebGL 2</a><a class="btn soft" href="' +
    base +
    '">Home</a></div></div>';
}
async function start() {
  ui.innerHTML =
    '<div class="wait">' +
    logo +
    '<div class="loading" role="progressbar" aria-label="Loading UPRIFT" aria-valuemin="0" aria-valuemax="5"><i></i></div><small>Loading the city</small></div>';
  const p = readProfile();
  const fast = query.get('q'),
    low = matchMedia('(pointer:coarse)').matches;
  if (low)
    try {
      if (!localStorage.getItem(settingsKey)) p.settings.quality = 0;
    } catch {
      p.settings.quality = 0;
    }
  const q = fast !== null && ['0', '1', '2'].includes(fast) ? Number(fast) : p.settings.quality;
  const view = new View(canvas, p.settings, q as Quality, query.has('gl'));
  const progress = el('.loading');
  let done = 0;
  const next = () => {
    progress.setAttribute('aria-valuenow', String(++done));
    el('i', progress).style.width = done * 20 + '%';
    if (done === 5) el('.wait small').textContent = 'Warming up the renderer';
  };
  const [sims] = await Promise.all([
    loadModule(fileURL('uprift.wasm'))
      .then(module => Promise.all(Array.from({ length: 4 }, () => Simulation.create(module))))
      .then(set => {
        next();
        return set;
      }),
    view.init(outfit(p.dress, p.settings.trail), next),
  ]);
  const game = new Game(p, sims, view);
  await game.boot();
}
start().catch(failure);
