import type { Input } from '../../engine/input/controls.ts';
import { xbox } from './prompts.ts';

const selector = 'button:enabled,input:enabled,select:enabled,a[href],summary';
const controls = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(b => b.getClientRects().length);
const setFocus = (node?: HTMLElement) => {
  if (!node) return;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
};
function navigate(current: HTMLElement, all: HTMLElement[], axis: number, sign: number) {
  const center = (target: HTMLElement) => {
    const rect = (target.closest('.switch,.slider') ?? target).getBoundingClientRect();
    const x = (rect.left + rect.right) / 2,
      y = (rect.top + rect.bottom) / 2;
    return axis ? [y * sign, x] : [x * sign, y];
  };
  const [cx, cy] = center(current);
  let best = Infinity,
    next: HTMLElement | undefined;
  let wrap = Infinity,
    first: HTMLElement | undefined;
  for (const item of all) {
    if (item === current) continue;
    const [x, y] = center(item);
    const side = Math.abs(y - cy),
      distance = x - cx;
    const rank = x + side * 1.47;
    if (rank < wrap) {
      wrap = rank;
      first = item;
    }
    if (distance <= 5) continue;
    const score = distance + 1.6 * side + (side > distance * 1.15 ? side * 1.27 : 0);
    if (score < best) {
      best = score;
      next = item;
    }
  }
  return next ?? first;
}
export const padHelp =
  '<div class="pad-help"><span>' +
  xbox(0) +
  'Select</span><span>' +
  xbox(1) +
  'Back</span><span>' +
  xbox(9) +
  'Menu</span></div>';

export class PadMenu {
  private until = 0;
  private last = '';
  private choice = '';
  private index = -1;
  private all: HTMLElement[] = [];
  private screen = '';
  private node: Element | null = null;
  private allowStick = true;
  private scroll = 0;
  private initial(root: HTMLElement) {
    const screen = root.dataset.screen ?? '';
    if (screen !== this.screen) {
      this.choice = '';
      this.index = -1;
      this.scroll = 0;
      this.allowStick = false;
    }
    this.node = root.firstElementChild;
    this.screen = screen;
    this.last = '';
    this.all = controls(root);
    const match = this.choice && this.all.find(b => b.dataset.act === this.choice);
    const recent = match || this.all[this.index] || this.all.find(b => b === document.activeElement);
    const focus =
      this.all.find(b => b.classList.contains('primary')) ??
      this.all.find(b => b.closest('.controls-tabs') && b.classList.contains('active')) ??
      this.all[0];
    if (this.scroll && root.firstElementChild) root.firstElementChild.scrollTop = this.scroll;
    setFocus(recent ?? focus);
  }
  reset() {
    this.node = null;
    this.screen = '';
    this.all = [];
  }
  tick(input: Input, root: HTMLElement, time: number, back: () => void) {
    const pad = input.controller;
    if (!input.pad || !pad.active) return;
    if (this.node !== root.firstElementChild || this.screen !== root.dataset.screen) this.initial(root);
    if (pad.taps.has(1)) {
      back();
      return;
    }
    if (!this.all.length) return;
    const canStick = !['photo', 'editor', 'replay'].includes(this.screen);
    if (Math.hypot(pad.move.x, pad.move.y) < 0.34) this.allowStick = true;
    const held = (id: number) => +(pad.down.has(id) && !pad.muted.has(id));
    let dx = held(15) - held(14),
      dy = held(13) - held(12);
    if (!dx && !dy && canStick && this.allowStick) {
      const { x, y } = pad.move;
      if (Math.max(Math.abs(x), Math.abs(y)) > 0.52) {
        if (Math.abs(x) > Math.abs(y)) dx = Math.sign(x);
        else dy = Math.sign(y);
      }
    }
    const state = dx + ',' + dy,
      repeat = this.last === state;
    this.last = state;
    const current = document.activeElement as HTMLElement;
    const items = this.all;
    const index = items.indexOf(current);
    if (index !== -1) {
      this.index = index;
      this.choice = current.dataset.act ?? '';
      this.scroll = root.firstElementChild?.scrollTop ?? 0;
    }
    if (!repeat || time > this.until) {
      this.until = time + (repeat ? 0.097 : 0.33);
      if (index >= 0 && dx && current instanceof HTMLSelectElement) {
        const n = current.options.length;
        let next = current.selectedIndex;
        for (let i = 0; i < n; i++) {
          next = (next + dx + n) % n;
          if (!current.options[next].disabled) break;
        }
        if (next !== current.selectedIndex) {
          current.selectedIndex = next;
          current.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
      }
      if (
        index >= 0 &&
        dx &&
        current instanceof HTMLInputElement &&
        ['range', 'number'].includes(current.type)
      ) {
        const amount = current.dataset.scrub !== undefined ? 30 : 1;
        if (dx < 0) current.stepDown(amount);
        else current.stepUp(amount);
        current.dispatchEvent(new Event(current.type === 'range' ? 'input' : 'change', { bubbles: true }));
        return;
      }
      if (dx || dy) setFocus(index < 0 ? items[0] : navigate(current, items, +!!dy, dy || dx));
    }
    if (pad.taps.has(4) || pad.taps.has(5)) {
      const next = pad.taps.has(5) ? 1 : -1;
      const tabs = items.filter(b => b.closest('.navtabs'));
      const selected = tabs.findIndex(b => b.classList.contains('active'));
      const b = tabs.length
        ? tabs[(selected + next + tabs.length) % tabs.length]
        : root.querySelector<HTMLElement>(
            next === 1
              ? '[data-act=next],[data-act=chapter-next]'
              : '[data-act=prev],[data-act=chapter-prev]',
          );
      if (b) {
        this.choice = b.dataset.act ?? '';
        b.click();
        return;
      }
    }
    if (pad.taps.has(0)) {
      if (index === -1) {
        setFocus(items[0]);
        return;
      }
      if (current instanceof HTMLSelectElement) {
        current.selectedIndex = (current.selectedIndex + 1) % current.options.length;
        if (current.selectedOptions[0]?.disabled) current.selectedIndex = 0;
        current.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        current.click();
        this.node = null;
      }
    }
  }
}
