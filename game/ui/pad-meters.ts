import { StickCalibration, type GamepadState, type InputSettings } from '../../engine/input/pad.ts';
import { button } from './dom.ts';
import { xbox } from './prompts.ts';

const dial = (side: number) => `
  <div class="stick-scope">
    <div class="stick-name">${xbox(side + 10)} ${side ? 'Look' : 'Move'}<output>0%</output></div>
    <svg viewBox="-56 -56 112 112" aria-hidden="true">
      <circle r="49" fill="#101e2e" stroke="#708398"/>
      <circle r="24.5" fill="none" stroke="#586c81" stroke-dasharray="1.5 3"/>
      <path d="M-49 0H49M0 -49V49" stroke="#576979" stroke-width=".75"/>
      <circle class="dead-area" fill="#f7814a33" stroke="#fe835b" stroke-width="1"/>
      <path class="stick-line" stroke="#d0f754" stroke-width="1.4"/>
      <circle class="stick-mark" r="3.6" fill="#d0f754"/>
      <circle class="raw-mark" r="5.4" fill="none" stroke="#fafcff" stroke-width="1.35"/>
    </svg>
    <div class="travel-meter">${xbox(6 + side)} <span><i></i></span><output>0%</output></div>
  </div>`;

export const meters = `
<section class="pad-meters" aria-label="Controller diagnostics">
  <h3>Input test</h3>
  <div class="scope-pair">${dial(0)}${dial(1)}</div>
  <div class="scope-guide"><span>Raw input</span><span>In game</span><span>Dead zone</span></div>
  <div class="calibration">
    <span role="status">Rest both sticks. Hold View or tap Calibrate.</span>
    <div>${button('calibrate', 'Calibrate', 'Crosshair', 'bare')}${button('vibrate', 'Vibrate', 'AudioLines', 'bare')}</div>
  </div>
</section>`;

const normal = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(-1, v)) : 0);
const attr = (el: Element, key: string, value: string) => {
  if (el.getAttribute(key) !== value) el.setAttribute(key, value);
};
function point(el: Element, x: number, y: number) {
  const f = 49 / Math.max(1, Math.hypot(x, y));
  const tx = (x * f).toFixed(2),
    ty = (y * f).toFixed(2);
  attr(el, 'transform', `translate(${tx} ${ty})`);
  return 'M0 0L' + tx + ' ' + ty;
}
function percentage(out: HTMLOutputElement, value: number) {
  const next = Math.round(value * 100) + '%';
  if (out.value !== next) out.value = next;
}

export class PadMeters {
  private scopes;
  private settings: InputSettings;
  private calibrate: HTMLButtonElement;
  private vibrate: HTMLButtonElement;
  private message: HTMLElement;
  private sliders: HTMLInputElement[];
  private calibration = new StickCalibration();
  private viewSince = 0;
  constructor(root: HTMLElement, settings: InputSettings) {
    this.settings = settings;
    this.scopes = Array.from(root.querySelectorAll('.stick-scope'), el => ({
      area: el.querySelector('.dead-area')!,
      raw: el.querySelector('.raw-mark')!,
      dot: el.querySelector('.stick-mark')!,
      line: el.querySelector('.stick-line')!,
      magnitude: el.querySelector<HTMLOutputElement>('.stick-name output')!,
      meter: el.querySelector<HTMLElement>('.travel-meter i')!,
      travel: el.querySelector<HTMLOutputElement>('.travel-meter output')!,
    }));
    this.message = root.querySelector('.calibration [role="status"]')!;
    this.calibrate = root.querySelector('[data-act="calibrate"]')!;
    this.vibrate = root.querySelector('[data-act="vibrate"]')!;
    this.sliders = ['stickDeadzone', 'lookDeadzone'].map(k =>
      root.querySelector<HTMLInputElement>('[data-setting="' + k + '"]')!,
    );
  }
  reset() {
    this.calibration.running = false;
    this.viewSince = 0;
    this.message.textContent = 'Rest both sticks. Hold View or tap Calibrate.';
  }
  start(pad: GamepadState) {
    if (!pad.active || this.calibration.running) return;
    this.calibration.start(pad.active, performance.now());
    this.viewSince = Infinity;
    this.message.textContent = 'Measuring drift. Keep both sticks still…';
  }
  update(pad: GamepadState) {
    const hardware = pad.active;
    const now = performance.now();
    if (pad.down.has(8) && !pad.muted.has(8)) {
      if (!this.viewSince) this.viewSince = now;
      if (now - this.viewSince >= 900) this.start(pad);
    } else this.viewSince = 0;
    const lock = !hardware || this.calibration.running;
    if (lock !== this.calibrate.disabled) this.calibrate.disabled = lock;
    const silent = !this.settings.rumble || !hardware?.vibrationActuator?.playEffect;
    if (silent !== this.vibrate.disabled) this.vibrate.disabled = silent;
    const axes = hardware?.axes;
    for (let i = 0; i < this.scopes.length; i++) {
      const scope = this.scopes[i],
        stick = i ? pad.aim : pad.move;
      const dead = i ? this.settings.lookDeadzone : this.settings.stickDeadzone;
      attr(scope.area, 'r', (dead * 49).toFixed(2));
      point(scope.raw, normal(axes?.[i * 2] ?? 0), normal(axes?.[i * 2 + 1] ?? 0));
      attr(scope.line, 'd', point(scope.dot, stick.x, stick.y));
      percentage(scope.magnitude, Math.hypot(stick.x, stick.y));
      const pressure = Math.max(0, normal(hardware?.buttons[6 + i]?.value ?? 0));
      percentage(scope.travel, pressure);
      const scale = 'scaleX(' + Number(pressure.toFixed(3)) + ')';
      if (scope.meter.style.transform !== scale) scope.meter.style.transform = scale;
    }
    const result = this.calibration.sample(hardware, performance.now());
    if (!result) return;
    if (typeof result === 'string') {
      this.message.textContent =
        result === 'moving'
          ? 'Stick movement detected. Rest both sticks and try again.'
          : 'Calibration cancelled. Settings unchanged.';
      return;
    }
    this.sliders.forEach((input, i) => {
      input.value = String(result[i]);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    this.message.textContent =
      'Dead zones saved · LS ' + result[0].toFixed(3) + '  RS ' + result[1].toFixed(3);
  }
}
