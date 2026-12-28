import type { Settings } from '../progression/profile.ts';
import { keyLabel, type Binding } from '../../engine/input/controls.ts';
import { padNames, type PadAction, type Source } from '../../engine/input/pad.ts';
import { esc, icon, key, type SymbolName } from './dom.ts';

const glyphs = new Map<string, string>();
export function xbox(id: number, press = false) {
  const text = padNames[id];
  if (!text) return '';
  const k = text + press;
  if (glyphs.has(k)) return glyphs.get(k)!;
  const desc = press && [10, 11].includes(id) ? text + ' click' : text;
  let body = text,
    cls = 'face';
  if (id >= 4 && id < 8) cls = id < 6 ? 'bumper' : 'trigger';
  if (id === 8 || id === 9) {
    cls = 'system';
    body = icon(id === 8 ? 'Copy' : 'Menu', 13);
  }
  if (id === 10 || id === 11) {
    cls = 'analog';
    if (press) body += '<i></i>';
  }
  if (id >= 12) {
    cls = 'dpad';
    body =
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" style="transform:rotate(' +
      [0, 180, 270, 90][id - 12] +
      'deg)" aria-hidden="true"><path d="M8 1h8v7h7v8h-7v7H8v-7H1V8h7z" fill="#111d2a" stroke="#d5deeb" stroke-linejoin="round" stroke-width="1.35"/><path d="M9 2h6v8H9z" fill="#e1ff40"/></svg>';
  }
  const html =
    '<kbd title="' +
    desc +
    '" aria-label="' +
    desc +
    '" class="xbox ' +
    cls +
    '" data-key="' +
    text +
    '">' +
    body +
    '</kbd>';
  glyphs.set(k, html);
  return html;
}
export const touchLabels: Partial<Record<Binding, string>> = {
  sprint: 'Run',
  walk: 'Aim slow',
  align: 'Align',
  grip: 'Grab',
  jump: 'Jump',
  duck: 'Slide',
  trick: 'Flip',
  dive: 'Dive',
  up: 'Push up',
  retry: 'Return',
  anchor: 'Anchor',
  photo: 'Photo mode',
  replay: 'Replay',
  view: 'View',
  side: 'Shoulder',
  guide: 'Guide',
  menu: 'Pause',
};
export const touchIcons: Partial<Record<Binding, SymbolName>> = {
  sprint: 'FastForward',
  walk: 'Crosshair',
  align: 'Navigation',
  grip: 'Grip',
  jump: 'ArrowUp',
  duck: 'ArrowDown',
  trick: 'RotateCcw',
  dive: 'MoveUpRight',
};
export const devices: Record<Source, string> = {
  keyboard: 'Keyboard & mouse',
  gamepad: 'Xbox controller',
  touch: 'Touch',
};
export function prompt(s: Settings, kind: Source, id: Binding) {
  if (kind === 'gamepad') {
    if (['up', 'down', 'left', 'right'].includes(id)) return xbox(10);
    const index = s.padMap[id as PadAction];
    if (index === undefined) return '<small>Menu</small>';
    return xbox(index, true);
  }
  if (kind === 'touch') {
    const title = touchLabels[id];
    if (!title) return '<small>Menu</small>';
    const name = touchIcons[id];
    return '<kbd class="glass-key">' + (name ? icon(name, 14) : '') + esc(title) + '</kbd>';
  }
  return key(keyLabel(s.keys[id]));
}
export function movePrompt(s: Settings, kind: Source) {
  if (kind === 'gamepad') return xbox(10);
  if (kind === 'touch') return key('Stick');
  return key(keyLabel(s.keys.up) + keyLabel(s.keys.left) + keyLabel(s.keys.down) + keyLabel(s.keys.right));
}
