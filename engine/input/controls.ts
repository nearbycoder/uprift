import type { Controls } from '../abi.ts';
import { GamepadState, inputDefaults, padActions, type Source, type InputSettings } from './pad.ts';
export const defaultKeys = {
  up: 'KeyW',
  left: 'KeyA',
  down: 'KeyS',
  right: 'KeyD',
  jump: 'Space',
  grip: 'KeyE',
  sprint: 'ShiftLeft',
  duck: 'KeyC',
  walk: 'KeyQ',
  trick: 'KeyF',
  dive: 'KeyX',
  retry: 'KeyR',
  anchor: 'KeyT',
  replay: 'KeyL',
  align: 'KeyZ',
  photo: 'KeyP',
  view: 'KeyV',
  side: 'KeyB',
  guide: 'Tab',
  debug: 'Backquote',
  fullscreen: 'F11',
  hud: 'KeyH',
  menu: 'Escape',
};
export type Binding = keyof typeof defaultKeys;
export type Keymap = Record<Binding, string>;
export const keyLabel = (key: string) =>
  key
    .replace(/^Key|^Digit/, '')
    .replace('ShiftLeft', 'Shift')
    .replace('ControlLeft', 'Ctrl')
    .replace('Backquote', '`')
    .replace('Escape', 'Esc')
    .replace('Arrow', '')
    .replace('Mouse0', 'LMB')
    .replace('Mouse1', 'MMB')
    .replace('Mouse2', 'RMB');
const bindKeys = Object.keys(defaultKeys) as Binding[];
const moves = new Set<Binding>([
  'jump',
  'grip',
  'duck',
  'sprint',
  'trick',
  'dive',
  'walk',
  'up',
  'down',
  'left',
  'right',
]);
const arrows = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
export class Input {
  private abort = new AbortController();
  private keys = new Set<string>();
  private pressed = new Set<Binding>();
  private mouse = new Map<number, Binding>();
  private gamepad = new Set<Binding>();
  private drag: number | null = null;
  private px = 0;
  private py = 0;
  private tab: HTMLCanvasElement;
  private hook: (action: Binding) => void;
  private paused = false;
  readonly options: InputSettings;
  readonly controller = new GamepadState();
  device: Source;
  enabled = false;
  capture = true;
  mapping: Keymap;
  touch = new Set<Binding>();
  joystick = { x: 0, y: 0 };
  stick = this.controller.move;
  lookX = 0;
  lookY = 0;
  wheel = 0;
  edgeRun = false;
  get pad() {
    return this.device === 'gamepad';
  }
  constructor(
    tab: HTMLCanvasElement,
    keys: Keymap,
    hook: (action: Binding) => void,
    options = inputDefaults(),
  ) {
    this.tab = tab;
    this.mapping = keys;
    this.hook = hook;
    this.options = options;
    this.device = this.fallback();
    const opts = { signal: this.abort.signal };
    window.addEventListener(
      'keydown',
      e => {
        if (
          e.metaKey ||
          e.altKey ||
          (e.ctrlKey && e.code !== 'ControlLeft' && !this.held('duck')) ||
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
          return;
        this.use('keyboard');
        const key = this.match(e.code);
        if (!key && !arrows.has(e.code)) return;
        if (!this.enabled && key !== 'menu') return;
        if (key !== 'menu') e.preventDefault();
        if (e.repeat) return;
        this.keys.add(e.code);
        if (key) this.push(key);
      },
      opts,
    );
    window.addEventListener('keyup', e => this.keys.delete(e.code), opts);
    window.addEventListener(
      'blur',
      () => {
        this.paused = true;
        this.clear();
      },
      opts,
    );
    window.addEventListener(
      'focus',
      () => {
        this.paused = false;
      },
      opts,
    );
    window.addEventListener(
      'pointerdown',
      e => {
        this.use(e.pointerType === 'mouse' ? 'keyboard' : 'touch');
      },
      { ...opts, capture: true },
    );
    tab.addEventListener(
      'pointerdown',
      e => {
        if (!this.enabled) return;
        if (e.pointerType === 'mouse') {
          const locked = document.pointerLockElement === tab;
          const code = this.match('Mouse' + e.button);
          const action =
            code ??
            (e.button === 2
              ? 'grip'
              : e.button === 1
                ? 'align'
                : e.button === 0 && locked
                  ? 'jump'
                  : undefined);
          if (this.capture && action) {
            e.preventDefault();
            this.mouse.set(e.button, action);
            this.push(action);
          }
          if (e.button !== 0) return;
          if (this.capture && !locked) this.lock();
        }
        if (this.drag !== null && e.pointerType !== 'mouse') return;
        this.drag = e.pointerId;
        this.px = e.clientX;
        this.py = e.clientY;
        if (!document.pointerLockElement)
          try {
            tab.setPointerCapture(e.pointerId);
          } catch {}
      },
      opts,
    );
    const end = (e: PointerEvent) => {
      if (this.drag === e.pointerId) this.drag = null;
      if (e.pointerType === 'mouse') this.mouse.delete(e.button);
    };
    window.addEventListener('pointerup', end, opts);
    window.addEventListener('pointercancel', end, opts);
    tab.addEventListener(
      'lostpointercapture',
      e => {
        if (this.drag === e.pointerId) this.drag = null;
      },
      opts,
    );
    window.addEventListener(
      'pointermove',
      e => {
        const locked = document.pointerLockElement === tab;
        if (!this.enabled || (!locked && e.pointerId !== this.drag)) return;
        if (locked && e.pointerType !== 'mouse') return;
        const dx = locked ? e.movementX : e.clientX - this.px,
          dy = locked ? e.movementY : e.clientY - this.py;
        this.px = e.clientX;
        this.py = e.clientY;
        if (Math.abs(dx) > 540 || Math.abs(dy) > 540 || !(dx || dy)) return;
        const swipe = e.pointerType !== 'mouse';
        this.use(swipe ? 'touch' : 'keyboard');
        const scale = swipe
          ? (1020 * this.options.swipeSpeed) / Math.max(335, Math.min(tab.clientWidth, tab.clientHeight))
          : 1;
        this.lookX += dx * scale;
        this.lookY += dy * scale;
      },
      opts,
    );
    tab.addEventListener(
      'wheel',
      e => {
        if (this.enabled) {
          this.use('keyboard');
          this.wheel += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
          e.preventDefault();
        }
      },
      { ...opts, passive: false },
    );
    tab.addEventListener('contextmenu', e => e.preventDefault(), opts);
    tab.addEventListener('auxclick', e => e.preventDefault(), opts);
  }
  private fallback(): Source {
    return matchMedia('(pointer:coarse)').matches ? 'touch' : 'keyboard';
  }
  use(source: Source) {
    if (source === this.device) return;
    if (source !== 'touch') {
      this.touch.clear();
      this.edgeRun = false;
      this.joystick.x = this.joystick.y = 0;
    }
    if (source !== 'gamepad') {
      this.gamepad.clear();
      this.controller.waitForRelease();
    } else {
      this.keys.clear();
      this.mouse.clear();
    }
    this.device = source;
  }
  lock() {
    try {
      this.tab.requestPointerLock?.()?.catch(() => {});
    } catch {}
  }
  match(code: string): Binding | undefined {
    const bound = bindKeys.find(k => this.mapping[k] === code);
    if (bound) return bound;
    if (code === 'ShiftRight' && this.mapping.sprint === 'ShiftLeft') return 'sprint';
    if ((code === 'ControlLeft' || code === 'ControlRight') && this.mapping.duck === 'KeyC') return 'duck';
  }
  private push(k: Binding) {
    if (moves.has(k)) this.pressed.add(k);
    else this.hook(k);
  }
  setTouch(k: Binding, active: boolean) {
    if (active) {
      this.use('touch');
      this.touch.add(k);
      this.push(k);
    } else this.touch.delete(k);
  }
  held(k: Binding) {
    if (this.keys.has(this.mapping[k]) || this.touch.has(k) || this.gamepad.has(k)) return true;
    if (this.mouse.size) for (const action of this.mouse.values()) if (action === k) return true;
    return (
      (k === 'duck' &&
        ((this.keys.has('ControlLeft') && this.match('ControlLeft') === k) ||
          (this.keys.has('ControlRight') && this.match('ControlRight') === k))) ||
      (k === 'sprint' && (this.edgeRun || (this.keys.has('ShiftRight') && this.match('ShiftRight') === k)))
    );
  }
  poll(dt: number) {
    const pad = this.controller;
    const connected = !!pad.active;
    const change = pad.read(this.options);
    if (this.paused || document.hidden) {
      pad.waitForRelease();
      return;
    }
    if (connected && (pad.lost || !pad.active) && this.pad) {
      this.use(this.fallback());
      if (this.capture) this.hook('menu');
      return;
    }
    if (change) this.use('gamepad');
    this.gamepad.clear();
    if (this.pad) {
      const aim = pad.aim;
      const amount = dt * 1410 * this.options.stickSpeed;
      this.lookX += aim.x * amount;
      this.lookY += aim.y * amount * 0.79;
      for (const key of padActions) {
        const code = this.options.padMap[key];
        if (!pad.down.has(code) || pad.muted.has(code)) continue;
        this.gamepad.add(key);
        if (pad.taps.has(code) && (this.enabled || key === 'menu')) this.push(key);
      }
    }
    if (!this.pad) {
      const look = dt * 935;
      this.lookX += look * (+this.keys.has('ArrowRight') - +this.keys.has('ArrowLeft'));
      this.lookY += look * (+this.keys.has('ArrowDown') - +this.keys.has('ArrowUp'));
    }
  }
  sample(yaw: number, assist = true, autoRun = false): Partial<Controls> {
    const side = +this.held('right') - +this.held('left') + this.joystick.x + (this.pad ? this.stick.x : 0);
    const forward = +this.held('up') - +this.held('down') - this.joystick.y - (this.pad ? this.stick.y : 0);
    const n = Math.max(1, Math.hypot(side, forward)),
      x = Math.sin(yaw),
      z = -Math.cos(yaw);
    const grip = this.held('grip') || this.pressed.has('grip');
    const input = {
      x: (forward * x - side * z) / n,
      z: (side * x + forward * z) / n,
      forward: forward / n,
      side: side / n,
      aim_x: x,
      aim_z: z,
      jump: +this.pressed.has('jump'),
      held: +this.held('jump'),
      grip: +grip,
      sprint: +(this.held('sprint') !== autoRun),
      duck: +(this.held('duck') || this.pressed.has('duck')),
      press: +this.pressed.has('duck'),
      walk: +this.held('walk'),
      trick: +this.pressed.has('trick'),
      dive: +this.pressed.has('dive'),
      assist: +assist,
    };
    this.pressed.clear();
    return input;
  }
  rumble(strong: number, weak: number, duration: number) {
    if (this.pad && this.options.rumble) this.controller.pulse(strong, weak, duration);
  }
  resetLook() {
    this.lookX = this.lookY = this.wheel = 0;
  }
  clear() {
    this.keys.clear();
    this.mouse.clear();
    this.pressed.clear();
    this.touch.clear();
    this.gamepad.clear();
    this.controller.waitForRelease();
    this.edgeRun = false;
    this.joystick.x = this.joystick.y = 0;
    this.resetLook();
    this.drag = null;
  }
  dispose() {
    this.abort.abort();
  }
}
