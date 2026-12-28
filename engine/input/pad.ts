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
  lookDeadzone: 0.158,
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
  private scan() {
    if (this.error || !navigator.getGamepads) return;
    try {
      const pads = navigator.getGamepads();
      let first: Gamepad | undefined, selected: Gamepad | undefined;
      for (const pad of pads) {
        if (!pad?.connected) continue;
        first ??= pad;
        if (pad.index === this.index) selected = pad;
        else if (pad.buttons.some(b => b.pressed)) return pad;
      }
      return selected ?? first;
    } catch {
      this.error = true;
    }
  }
  read(settings: InputSettings, pad = this.scan()) {
    if (!pad) {
      if (this.active) this.reset();
      return false;
    }
    if (this.index !== pad.index) {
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
        if (!down.has(n)) taps.add(n);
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
