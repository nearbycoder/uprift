import type { Binding } from './controls.ts';

export type Source = 'keyboard' | 'gamepad' | 'touch';
export type Axis = { x: number; y: number };
export const padNames = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'LS',
  'RS',
  'D-up',
  'D-down',
  'D-left',
  'D-right',
];
export const padDefaults = {
  jump: 0,
  grip: 2,
  duck: 1,
  trick: 3,
  sprint: 7,
  walk: 6,
  dive: 5,
  side: 4,
  align: 10,
  view: 11,
  guide: 14,
  replay: 15,
  retry: 12,
  anchor: 13,
  photo: 8,
  menu: 9,
} satisfies Partial<Record<Binding, number>>;
export type PadAction = keyof typeof padDefaults;
export const padActions = Object.keys(padDefaults) as PadAction[];
export const padLayout = (bumper = false) =>
  bumper ? { ...padDefaults, jump: 4, grip: 5, side: 0, dive: 2 } : { ...padDefaults };
export const inputDefaults = () => ({
  stickDeadzone: 0.135,
  lookDeadzone: 0.16,
  stickSpeed: 1,
  swipeSpeed: 1,
  rumble: true,
  touchScale: 1,
  touchOpacity: 0.95,
  leftHanded: false,
  edgeSprint: true,
  padMap: padLayout(),
});
export type InputSettings = ReturnType<typeof inputDefaults>;

// A circular dead zone preserves the angle all the way to the rim. Trim
// the last four percent to accommodate worn controllers. Precise camera
// work benefits from a gentler response at the centre of the right stick.
export function radial(out: Axis, x: number, y: number, dead: number, look = false) {
  const n = Math.hypot(x, y);
  if (!Number.isFinite(n) || n <= dead) {
    out.x = out.y = 0;
    return 0;
  }
  const t = Math.min(1, (n - dead) / (0.96 - dead));
  const strength = look ? t * (0.31 + 0.69 * t) : t;
  out.x = (x * strength) / n;
  out.y = (y * strength) / n;
  return strength;
}
export function swapPad(map: typeof padDefaults, action: PadAction, index: number) {
  if (index === 9 || index < 0 || index >= padNames.length || action === 'menu' || !Number.isInteger(index))
    return false;
  const old = padActions.find(key => map[key] === index);
  if (old) map[old] = map[action];
  map[action] = index;
  return true;
}
export function validPad(value: typeof padDefaults) {
  return (
    value.menu === 9 &&
    padActions.every(k => Number.isInteger(value[k]) && value[k] >= 0 && value[k] < 16) &&
    new Set(padActions.map(k => value[k])).size === padActions.length
  );
}

// Poll at display frequency. Button edges then live until consumed by a
// simulation tick. A quick tap between two ticks must still launch a jump.
export class GamepadState {
  readonly move: Axis = { x: 0, y: 0 };
  readonly aim: Axis = { x: 0, y: 0 };
  readonly down = new Set<number>();
  readonly taps = new Set<number>();
  readonly release = new Set<number>();
  readonly muted = new Set<number>();
  active?: Gamepad;
  private index = -1;
  private lastMove: Axis = { x: 0, y: 0 };
  private lastAim: Axis = { x: 0, y: 0 };
  private error = false;
  private devices = new Map<number, number>();
  private alreadyHeld = 0;
  lost = false;

  reset() {
    this.down.clear();
    this.taps.clear();
    this.release.clear();
    this.muted.clear();
    this.move.x = this.move.y = this.aim.x = this.aim.y = 0;
    this.lastMove.x = this.lastMove.y = this.lastAim.x = this.lastAim.y = 0;
    this.index = -1;
    this.active = undefined;
  }
  waitForRelease() {
    for (const id of this.down) this.muted.add(id);
    this.taps.clear();
  }
  // A second pad can take over on a new press or a deliberate deflection.
  // A held trigger on the first pad must not steal focus back on every frame.
  private scan() {
    this.lost = false;
    this.alreadyHeld = 0;
    if (this.error || !navigator.getGamepads) return;
    try {
      const pads = navigator.getGamepads();
      let first: Gamepad | undefined, selected: Gamepad | undefined, newcomer: Gamepad | undefined;
      let priority = 0;
      let firstHeld = 0;
      for (const pad of pads) {
        if (!pad?.connected || pad.mapping === 'xr-standard') continue;
        const previous = this.devices.get(pad.index) ?? 0;
        if (!first) {
          first = pad;
          firstHeld = previous;
        }
        if (pad.index === this.index) selected = pad;
        let mask = 0;
        for (let n = 0; n < 16; n++) {
          const b = pad.buttons[n];
          if (b?.pressed || ((n === 6 || n === 7) && b?.value > (previous & (1 << n) ? 0.14 : 0.29)))
            mask |= 1 << n;
        }
        const motion = Math.max(
          Math.hypot(pad.axes[0], pad.axes[1]),
          Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0),
        );
        if (motion > (previous & 65536 ? 0.24 : 0.52)) mask |= 65536;
        this.devices.set(pad.index, mask);
        const edge = mask & ~previous;
        const rank = edge & 65535 ? 2 : edge ? 1 : 0;
        if (rank > priority || (rank && rank === priority && pad.index === this.index)) {
          newcomer = pad;
          this.alreadyHeld = previous;
          priority = rank;
        }
      }
      for (const id of this.devices.keys()) {
        if (!pads[id]?.connected) this.devices.delete(id);
      }
      this.lost = this.index >= 0 && !selected;
      if (this.lost) {
        this.alreadyHeld = firstHeld;
        return first;
      }
      return newcomer ?? selected ?? first;
    } catch {
      this.error = true;
      this.lost = !!this.active;
    }
  }
  read(settings: InputSettings, pad = this.scan()) {
    if (!pad) {
      if (this.active) this.reset();
      return false;
    }
    const switching = this.index !== pad.index;
    if (switching) {
      this.reset();
      this.index = pad.index;
    }
    this.active = pad;
    const { move, aim, lastMove, lastAim, down, taps, release } = this;
    radial(move, pad.axes[0] ?? 0, pad.axes[1] ?? 0, settings.stickDeadzone);
    radial(aim, pad.axes[2] ?? 0, pad.axes[3] ?? 0, settings.lookDeadzone, true);
    const changed =
      Math.hypot(move.x - lastMove.x, move.y - lastMove.y) > 0.043 ||
      Math.hypot(aim.x - lastAim.x, aim.y - lastAim.y) > 0.03;
    if (changed) {
      Object.assign(lastMove, move);
      Object.assign(lastAim, aim);
    }
    taps.clear();
    release.clear();
    for (let n = 0; n < 16; n++) {
      const b = pad.buttons[n];
      const isTrigger = n === 6 || n === 7;
      const held = b && (b.pressed || (isTrigger && b.value > (down.has(n) ? 0.14 : 0.29)));
      if (held) {
        if (switching && this.alreadyHeld & (1 << n)) this.muted.add(n);
        else if (!down.has(n)) taps.add(n);
        down.add(n);
      } else {
        if (down.delete(n)) release.add(n);
        this.muted.delete(n);
      }
    }
    return taps.size > 0 || (changed && !!(move.x || move.y || aim.x || aim.y));
  }
  pulse(strong: number, weak: number, duration: number) {
    const motor = this.active?.vibrationActuator;
    if (!motor || !motor.playEffect) return;
    try {
      void motor
        .playEffect('dual-rumble', { startDelay: 0, duration, strongMagnitude: strong, weakMagnitude: weak })
        .catch(() => {});
    } catch {}
  }
}

// Estimate *resting* drift, never thumb travel. A deliberately moving stick,
// loss of focus or too few samples leaves both manual settings untouched.
export class StickCalibration {
  private started = 0;
  private index = -1;
  private count = 0;
  private peak = [0, 0];
  private origin = [0, 0, 0, 0];
  running = false;
  start(pad: Gamepad, now: number) {
    this.started = now;
    this.index = pad.index;
    this.count = 0;
    this.peak.fill(0);
    this.running = true;
  }
  sample(pad: Gamepad | undefined, now: number) {
    if (!this.running) return;
    const elapsed = now - this.started;
    if (!pad || pad.index !== this.index || elapsed > 2600 || elapsed < 0) {
      this.running = false;
      return 'cancelled';
    }
    if (elapsed < 400) return;
    for (let stick = 0; stick < 2; stick++) {
      const offset = stick * 2,
        x = pad.axes[offset],
        y = pad.axes[offset + 1];
      if (this.count === 0) {
        this.origin[offset] = x;
        this.origin[offset + 1] = y;
      }
      const motion = Math.hypot(this.origin[offset] - x, this.origin[offset + 1] - y);
      const magnitude = Math.hypot(x, y);
      if (!Number.isFinite(magnitude) || magnitude > 0.3 || motion > 0.072) {
        this.running = false;
        return 'moving';
      }
      this.peak[stick] = Math.max(this.peak[stick], magnitude);
    }
    this.count++;
    if (elapsed < 1550) return;
    this.running = false;
    if (this.count < 12) return 'cancelled';
    // Quantize upward to the same step as the manual adjustment.
    return this.peak.map(n => Math.max(0.06, Math.ceil((n + 0.035) * 200) / 200));
  }
}
