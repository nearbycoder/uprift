import type { Binding, Input } from '../../engine/input/controls.ts';
import { radial } from '../../engine/input/pad.ts';
import type { Settings } from '../progression/profile.ts';
import { icon, el } from './dom.ts';
import { touchLabels, touchIcons } from './prompts.ts';

const actions: Binding[] = ['jump', 'grip', 'duck', 'trick', 'dive', 'sprint', 'walk', 'align'];
const toggles = new Set<Binding>(['sprint', 'walk']);
const chords: Partial<Record<Binding, Binding[]>> = {
  grip: ['jump', 'trick'],
  jump: ['grip', 'trick', 'dive'],
  duck: ['jump', 'trick'],
  trick: ['duck'],
};
function control(k: Binding) {
  return (
    '<button type="button" tabindex="-1" aria-label="' +
    (k === 'walk' ? 'Precision' : touchLabels[k]) +
    '" data-touch="' +
    k +
    '">' +
    icon(touchIcons[k]!, 22) +
    '<b>' +
    (k === 'walk' ? 'Slow' : touchLabels[k]) +
    '</b></button>'
  );
}

export class TouchControls {
  private input: Input;
  private field: HTMLElement;
  private stick: HTMLElement;
  private thumb: HTMLElement;
  private buttons = new Map<Binding, HTMLElement>();
  private held = new Map<number, Binding[]>();
  private drag = -1;
  private rect?: DOMRect;
  private auto = false;
  private shown = false;
  private layout = '';
  constructor(node: HTMLElement, input: Input) {
    this.input = input;
    this.field = node;
    node.hidden = true;
    node.innerHTML =
      '<div class="touch-zone movement"><div id="stick" aria-label="Move"><div class="ring">' +
      icon('ChevronsUp', 20) +
      '</div><i></i></div>' +
      actions.slice(5).map(control).join('') +
      '</div><div class="touch-zone actions">' +
      actions.slice(0, 5).map(control).join('') +
      '</div>';
    for (const action of actions) {
      const b = el('[data-touch=' + action + ']', node);
      this.buttons.set(action, b);
      b.oncontextmenu = e => e.preventDefault();
      b.onpointerdown = e => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        if (toggles.has(action)) {
          input.setTouch(action, !input.touch.has(action));
          input.setTouch(action === 'walk' ? 'sprint' : 'walk', false);
          this.updateButton(action);
          return;
        }
        const phases = [action];
        this.held.set(e.pointerId, phases);
        input.setTouch(action, true);
        this.updateButton(action);
      };
      b.onpointermove = e => {
        const phases = this.held.get(e.pointerId);
        if (!phases || phases.length !== 1) return;
        const next = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-touch]')
          ?.dataset.touch as Binding;
        if (!chords[action]?.includes(next)) return;
        phases.push(next);
        input.setTouch(next, true);
        this.updateButton(next);
      };
      const up = (e: PointerEvent) => {
        const phases = this.held.get(e.pointerId);
        if (!phases) return;
        this.held.delete(e.pointerId);
        for (const key of phases) {
          if (!Array.from(this.held.values()).some(list => list.includes(key))) input.setTouch(key, false);
          this.updateButton(key);
        }
      };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = up;
    }
    const stick = (this.stick = el('#stick', node));
    this.thumb = el('i', stick);
    stick.onpointerdown = e => {
      if (this.drag !== -1) return;
      e.preventDefault();
      this.drag = e.pointerId;
      this.rect = stick.getBoundingClientRect();
      stick.setPointerCapture(e.pointerId);
      this.move(e);
    };
    stick.onpointermove = e => this.move(e);
    stick.onpointerup =
      stick.onpointercancel =
      stick.onlostpointercapture =
        e => {
          if (e.pointerId === this.drag) this.release();
        };
    window.addEventListener('blur', () => this.clear());
    window.addEventListener('orientationchange', () => this.clear());
  }
  private move(e: PointerEvent) {
    const b = this.rect;
    if (!b || this.drag !== e.pointerId) return;
    const input = this.input;
    const x = (e.clientX - b.x - b.width * 0.5) / (b.width * 0.38),
      y = (e.clientY - b.y - b.height * 0.5) / (b.height * 0.38);
    radial(input.joystick, x, y, 0.085);
    const u = input.joystick;
    input.edgeRun =
      !this.auto &&
      !input.touch.has('walk') &&
      input.options.edgeSprint &&
      Math.hypot(x, y) > (input.edgeRun ? 0.93 : 1.27);
    const flip = input.options.leftHanded ? -1 : 1;
    this.thumb.style.transform = 'translate(' + u.x * flip * 83 + '%,' + u.y * 83 + '%)';
    this.stick.classList.add('active');
    this.updateButton('sprint');
  }
  private updateButton(action: Binding) {
    const b = this.buttons.get(action)!;
    const active =
      action === 'sprint'
        ? this.input.held(action) !== this.auto && !this.input.held('walk')
        : this.input.touch.has(action);
    b.classList.toggle('down', active);
    if (action === 'sprint') this.stick.classList.toggle('running', active);
    if (toggles.has(action) && b.getAttribute('aria-pressed') !== String(active))
      b.setAttribute('aria-pressed', String(active));
  }
  private release() {
    this.drag = -1;
    this.rect = undefined;
    this.input.joystick.x = this.input.joystick.y = 0;
    this.input.edgeRun = false;
    this.thumb.style.transform = 'none';
    this.stick.classList.remove('active');
    this.updateButton('sprint');
  }
  clear() {
    this.held.clear();
    this.input.touch.clear();
    this.release();
    for (const k of actions) this.updateButton(k);
  }
  sync(s: Settings, on: boolean) {
    if (this.shown !== on) {
      this.shown = on;
      this.field.hidden = !on;
      if (!on) this.clear();
    }
    if (!on) return;
    this.auto = s.autorun;
    const layout = [s.touchScale, s.touchOpacity, s.leftHanded, innerWidth, innerHeight].join('/');
    if (layout !== this.layout) {
      this.layout = layout;
      const scale = Math.min(s.touchScale, (innerWidth - 12) / 417, (innerHeight - 75) / 226, 1.32);
      this.field.style.setProperty('--size', String(Math.max(0.67, scale)));
      this.field.style.opacity = String(s.touchOpacity);
      this.field.classList.toggle('mirrored', s.leftHanded);
    }
    this.updateButton('walk');
    this.updateButton('sprint');
  }
}
