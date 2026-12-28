import {
  padActions,
  padNames,
  type PadAction,
  type InputSettings,
  type GamepadState,
} from '../../engine/input/pad.ts';
import { esc } from './dom.ts';
import { PadMeters } from './pad-meters.ts';

// All physical controls, travel and recesses live in one coordinate system.
// The two shells share the same contour so both grips scale with the panel.
const definitions = `
<defs>
  <linearGradient id="cg-shell" x1="0" y1="0" x2=".13" y2="1">
    <stop stop-color="#fff"/><stop offset=".25" stop-color="#f4f6f7"/><stop offset=".64" stop-color="#e3e7ee"/><stop offset="1" stop-color="#98a6b9"/>
  </linearGradient>
  <radialGradient id="cg-palm" cx=".58" cy=".39" r=".71">
    <stop offset=".56" stop-color="#96a6b8" stop-opacity="0"/><stop offset=".8" stop-color="#9aafc6" stop-opacity=".22"/><stop offset="1" stop-color="#2f3c50" stop-opacity=".69"/>
  </radialGradient>
  <linearGradient id="cg-edge" x1="0" y1=".55" x2="1" y2=".42">
    <stop stop-color="#79889e" stop-opacity=".81"/><stop offset=".11" stop-color="#eff4ff" stop-opacity=".12"/>
    <stop offset=".4" stop-color="#fff" stop-opacity=".35"/><stop offset=".66" stop-color="#eef4ff" stop-opacity=".14"/><stop offset="1" stop-color="#213346" stop-opacity=".66"/>
  </linearGradient>
  <linearGradient id="cg-machined" x1=".2" y1="0" x2=".6" y2="1">
    <stop stop-color="#758293"/><stop offset=".34" stop-color="#353e4c"/><stop offset=".85" stop-color="#1e2532"/><stop offset="1" stop-color="#0e1521"/>
  </linearGradient>
  <linearGradient id="cg-notch" x1="0" y1="0" x2=".2" y2="1">
    <stop stop-color="#657484"/><stop offset=".27" stop-color="#c9cfd6"/><stop offset=".62" stop-color="#f9ffff"/><stop offset="1" stop-color="white"/>
  </linearGradient>
  <radialGradient id="cg-cup" cx=".5" cy=".62" r=".51">
    <stop offset=".37" stop-color="#070911"/><stop offset=".79" stop-color="#171d29"/><stop offset=".96" stop-color="#333d4b"/><stop offset="1" stop-color="#11151d"/>
  </radialGradient>
  <radialGradient id="cg-rubber" cx=".52" cy=".73" r=".74">
    <stop stop-color="#354152"/><stop offset=".75" stop-color="#1c2531"/><stop offset="1" stop-color="#0d141c"/>
  </radialGradient>
  <radialGradient id="cg-gloss" cx=".35" cy=".09" r=".91">
    <stop stop-color="#6f7c8e"/><stop offset=".49" stop-color="#242c38"/><stop offset=".96" stop-color="#101522"/><stop offset="1" stop-color="#414d5d"/>
  </radialGradient>
  <linearGradient id="cg-cap" x1=".5" x2=".5" y1="0" y2="1">
    <stop stop-color="#fcffff"/><stop offset=".5" stop-color="#dbe0e7"/><stop offset="1" stop-color="#b7c3d4"/>
  </linearGradient>
  <pattern id="cg-dots" width="9" height="9" patternUnits="userSpaceOnUse">
    <circle cx="1.6" cy="1.6" r="1.42" fill="#344254"/><circle cx="6.1" cy="6.1" r="1.42" fill="#344254"/>
  </pattern>
  <path id="cg-body" d="M440 88H334C304 88 287 95 256 95H178C125 95 101 106 79 151C47 229 16 369 17 445C18 494 34 525 65 531C111 540 143 481 173 435C197 399 217 401 251 401H629C663 401 683 399 707 435C737 481 769 540 815 531C846 525 862 494 863 445C864 369 833 229 801 151C779 106 755 95 702 95H624C593 95 576 88 546 88Z"/>
  <path id="cg-grip" d="M119 126C73 180 32 378 31 443Q33 516 66 520C116 521 146 422 205 395C159 399 106 373 94 321Q83 222 119 126Z"/>
  <g id="cg-grips">
    <use href="#cg-grip" fill="url(#cg-edge)"/>
    <path d="M31 438Q45 317 88 276C77 345 142 407 193 396C149 427 118 517 68 521Q36 514 31 438Z" fill="url(#cg-dots)" opacity=".19"/>
    <path d="M26 449Q28 406 55 367Q96 314 86 236" fill="none" stroke="#76879c" stroke-width="2" opacity=".48"/>
    <path d="M24 437Q42 163 143 81Q57 103 24 437" fill="white" opacity=".74"/>
    <path d="M36 491Q57 554 121 484L161 430C99 498 56 520 36 491" fill="#3c5069" opacity=".19"/>
  </g>
  <g id="cg-well">
    <circle r="83" fill="url(#cg-notch)"/><circle r="78" fill="#101623"/>
    <circle r="73" fill="url(#cg-cup)" stroke="#242c3a" stroke-width="3"/>
    <circle cy="10" r="59" fill="#020611" opacity=".72"/>
  </g>
  <g id="cg-stick">
    <circle cy="6" r="58" fill="#090e19"/><circle r="58" fill="url(#cg-machined)" stroke="#0c131d" stroke-width="2"/>
    <circle r="54" fill="#18212d" stroke="#8290a0" stroke-width="2" stroke-dasharray="1.2 4"/>
    <circle r="49" fill="url(#cg-machined)" stroke="#060b14" stroke-width="3"/>
    <circle r="45" fill="none" stroke="#9ca6b6" stroke-opacity=".47" stroke-width="3" stroke-dasharray="2 3"/>
    <circle r="40" fill="url(#cg-rubber)" stroke="#1d2838" stroke-width="3"/>
    <path d="M-28 25Q0 47 28 25" stroke="#728198" stroke-width="2" fill="none" opacity=".52"/>
    <circle r="36" fill="url(#cg-dots)" opacity=".34"/>
  </g>
  <g id="cg-button">
    <circle r="38" fill="url(#cg-notch)"/><circle r="35" fill="#060b14"/>
    <circle r="31.5" cy="-1" fill="url(#cg-gloss)" stroke="#415066" stroke-width="1.5"/>
    <path d="M-25 -13A28 28 0 0 1 19 -23Q5 -15 -25 -13" fill="#fff" opacity=".29"/>
  </g>
  <g id="cg-centre">
    <circle r="28" fill="url(#cg-notch)"/><circle r="25" fill="#101621"/>
    <circle r="22.7" cy="-1" fill="url(#cg-machined)"/>
  </g>
</defs>`;

type Layout = InputSettings['padMap'];
function physical(layout: Layout, names: Record<PadAction, string>, id: number, shape: string, travel = '') {
  const action = padActions.find(k => layout[k] === id)!;
  const label = padNames[id] + ' · ' + names[action];
  const bind = action !== 'menu' ? ' data-act="pad-face/' + action + '"' : '';
  return `<g class="pad-part" data-pad="${id}"${bind}><title>${esc(label)}</title>${travel ? '<g class="travel ' + travel + '">' : ''}${shape}${travel ? '</g>' : ''}</g>`;
}

export function diagram(layout: Layout, names: Record<PadAction, string>) {
  const key = (id: number, shape: string, travel = '') => physical(layout, names, id, shape, travel);
  const stick = (id: number, x: number, y: number) => `
    <g transform="translate(${x} ${y}) scale(.91)"><use href="#cg-well"/>
      ${key(id, '<use href="#cg-stick"/><circle class="light" r="55" stroke-width="7"/>', 'thumb')}
    </g>`;
  const shoulders = [0, 1]
    .map(i => {
      const reflect = i ? 'translate(880 0) scale(-1 1)' : '';
      const tx = i ? 680 : 200,
        bx = i ? 660 : 220;
      return (
        key(
          i + 6,
          `<g transform="${reflect}">
      <path d="M144 68L153 32Q157 12 179 10H224Q245 13 249 33L253 59Z" fill="url(#cg-machined)" stroke="#8798ad" stroke-width="2"/>
      <path class="light" d="M150 66L159 31Q163 17 179 16H224Q240 19 243 34L247 59Z"/>
    </g><text x="${tx}" y="40">${i ? 'RT' : 'LT'}</text>`,
          'trigger',
        ) +
        key(
          i + 4,
          `<g transform="${reflect}">
        <path d="M109 111Q118 63 167 52Q208 44 275 51Q318 55 348 90L341 113Z" fill="#090e17" stroke="#111c2b" stroke-width="5"/>
        <path d="M114 107Q125 67 165 57Q210 47 272 54Q313 58 347 92L332 101Z" fill="url(#cg-machined)" stroke="#8b97a6" stroke-width="2"/>
        <path class="light" d="M119 102Q130 70 166 62Q219 54 272 59Q313 65 336 92Z"/>
      </g><text x="${bx}" y="79">${i ? 'RB' : 'LB'}</text>`,
          'shoulder',
        )
      );
    })
    .join('');
  const face = [
    [688, 270],
    [750, 208],
    [626, 208],
    [688, 146],
  ]
    .map(
      ([x, y], i) =>
        `<g transform="translate(${x} ${y})" >
      ${key(i, `<use href="#cg-button"/><circle class="light" r="32"/><text class="face-letter" fill="${['#99ef69', '#ff634d', '#48bcff', '#ffda4f'][i]}" y="13">${padNames[i]}</text>`, 'cap')}
    </g>`,
    )
    .join('');
  const dpad = [0, 180, 270, 90]
    .map(
      (angle, i) =>
        `<g transform="rotate(${angle})">
      <path d="M-28 -67H28L67 -28 30 -12 14 -23 -28 -29Z" fill="${['#424f60', '#1a2330', '#2c3747', '#1e2936'][i]}"/>
      ${key(
        12 + i,
        `<path d="M-24 -64H24L19 -24 0 0 -19 -24Z" fill="url(#cg-machined)" stroke="#111927" stroke-width="1.5"/>
        <path d="M-10 -44L0 -53 10 -44" fill="none" stroke="#9facbc" stroke-width="4" stroke-linejoin="round"/>
        <path class="light" d="M-21 -61H21L16 -24H-16Z"/>`,
      )}
    </g>`,
    )
    .join('');
  return `<div class="pad-art">
  <svg class="controller" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 558" role="img" aria-label="Xbox layout with live sticks, buttons, bumpers and triggers">
    ${definitions}
    <use href="#cg-body" fill="#020914" transform="translate(0,17)" opacity=".5"/>
    <use href="#cg-body" fill="url(#cg-machined)" stroke="#07111c" stroke-width="6" transform="translate(0,9)"/>
    ${shoulders}
    <path d="M170 262H710L690 356Q665 425 609 415H271Q215 425 190 356Z" fill="#111825"/>
    <path d="M360 410H520" stroke="#526074" stroke-width="5"/>
    <use href="#cg-body" fill="url(#cg-shell)" stroke="#a8b4c6" stroke-width="3"/>
    <use href="#cg-body" fill="url(#cg-palm)"/>
    <path d="M98 127Q126 98 176 98H253Q279 98 309 94Q330 91 366 91H514Q550 91 571 94Q601 98 627 98H704Q754 98 782 127" stroke="#fff" fill="none" stroke-width="4" opacity=".78"/>
    <use href="#cg-grips"/><use href="#cg-grips" transform="translate(880 0) scale(-1 1)"/>
    <path d="M260 396H620" stroke="#fff" opacity=".6" stroke-width="2"/>
    <g transform="translate(440,139)">
      <circle r="39" fill="url(#cg-notch)"/><circle r="36" fill="#101723"/>
      <circle r="32" fill="url(#cg-gloss)"/>
      <path d="M-17 -7L2 -20 20 -7 18 4 0 -8 -19 4ZM-20 9L-1 -3 17 9 15 20 -2 8 -22 20Z" fill="#ff6a2e"/>
    </g>
    <g transform="translate(364,210)">
      ${key(8, `<use href="#cg-centre"/><circle r="22" class="light"/><path d="M-6 -5H12V9H-6ZM-10 4H-13V-11H5V-8" stroke="currentColor" fill="none" stroke-width="3.2"/>`)}
    </g>
    <g transform="translate(516,210)">
      ${key(9, `<use href="#cg-centre"/><circle r="22" class="light"/><path d="M-12 -9H12M-12 -1H12M-12 7H12" stroke="currentColor" stroke-width="3.7" stroke-linecap="round"/>`)}
    </g>
    <rect x="408" y="239" width="64" height="39" rx="19.5" fill="url(#cg-notch)"/>
    <rect x="411" y="241" width="58" height="33" rx="16.5" fill="url(#cg-cap)" stroke="#8b9bab" stroke-width="1.6"/>
    <path d="M430 257V264H450V257M440 260V248M434 254L440 248 446 254" fill="none" stroke="#687688" stroke-width="3.2" stroke-linejoin="round"/>
    <g transform="translate(318 317) scale(.92)">
      <circle r="81" fill="url(#cg-notch)"/><circle r="76" fill="#0e1623"/>
      <path d="M-28 -67H28L67 -28V28L28 67H-28L-67 28V-28Z" fill="url(#cg-rubber)" stroke="#626f7f" stroke-width="3"/>
      ${dpad}<path d="M-20 -22H20L22 -20V20L20 22H-20L-22 20V-20Z" fill="url(#cg-rubber)"/>
    </g>
    ${stick(10, 194, 202)}${stick(11, 562, 317)}
    ${face}
  </svg></div>`;
}

// Visual feedback runs even when the mouse is the most recent input. A
// press used for testing is never passed on to the menu navigator.
export class ControllerPanel {
  private parts: SVGGElement[];
  private bindings: HTMLButtonElement[];
  private status: HTMLElement;
  private legend: HTMLElement;
  private test: HTMLButtonElement;
  private keys: HTMLElement;
  private hover = -1;
  private focused = -1;
  private labels: string[];
  private down = '';
  private left = '';
  private right = '';
  private available?: boolean;
  private locked: number;
  private layout: HTMLElement;
  private tune: HTMLButtonElement;
  readonly meters: PadMeters;
  testing = false;
  constructor(root: HTMLElement, settings: InputSettings) {
    this.layout = root.querySelector('.pad-layout')!;
    this.tune = root.querySelector('[data-act="pad-tuning"]')!;
    this.meters = new PadMeters(this.layout, settings);
    this.status = root.querySelector('#device-live')!;
    this.legend = root.querySelector('.pad-legend')!;
    this.keys = root.querySelector('.pad-readout')!;
    this.test = root.querySelector('[data-act="pad-test"]')!;
    this.parts = Array.from(root.querySelectorAll<SVGGElement>('[data-pad]')).sort(
      (a, b) => +a.dataset.pad! - +b.dataset.pad!,
    );
    this.bindings = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-bind-id]')).sort(
      (a, b) => +a.dataset.bindId! - +b.dataset.bindId!,
    );
    this.locked = this.bindings.findIndex(b => b.classList.contains('listening'));
    this.labels = this.parts.map(n => n.querySelector('title')!.textContent!);
    const watch = (el: Element, index: number) => {
      el.addEventListener('pointerenter', () => {
        this.hover = index;
        this.drawHighlight();
      });
      el.addEventListener('pointerleave', () => {
        this.hover = -1;
        this.drawHighlight();
      });
      el.addEventListener('focus', () => {
        this.focused = index;
        this.drawHighlight();
      });
      el.addEventListener('blur', () => {
        this.focused = -1;
        this.drawHighlight();
      });
    };
    this.bindings.forEach(watch);
    this.parts.forEach(watch);
    this.drawHighlight();
  }
  private drawHighlight() {
    const target = this.testing
      ? -1
      : this.locked >= 0
        ? this.locked
        : this.hover >= 0
          ? this.hover
          : this.focused;
    this.parts.forEach((node, id) => node.classList.toggle('highlight', id === target));
    this.bindings.forEach((node, id) => node.classList.toggle('highlight', id === target));
    const msg =
      this.locked >= 0
        ? this.labels[this.locked].split(' · ')[1] + ' · Press or tap a button'
        : this.down ||
          (this.testing ? 'Press buttons or move the sticks' : target >= 0 ? this.labels[target] : '');
    this.legend.hidden = !!msg;
    this.keys.hidden = !msg;
    if (this.keys.textContent !== msg) this.keys.textContent = msg;
  }
  toggleTuning() {
    const on = this.layout.classList.toggle('pad-tuning');
    this.tune.setAttribute('aria-pressed', String(on));
    this.tune.querySelector('span')!.textContent = on ? 'Buttons' : 'Tuning';
  }
  toggle() {
    this.testing = !this.testing;
    this.layout.classList.toggle('testing', this.testing);
    this.meters.reset();
    this.test.setAttribute('aria-pressed', String(this.testing));
    this.test.querySelector('span')!.textContent = this.testing ? 'Stop test · Menu' : 'Test inputs';
    this.test.closest('.pad-lab')!.classList.toggle('testing', this.testing);
    this.drawHighlight();
  }
  update(pad: GamepadState) {
    const online = !!pad.active;
    if (this.available !== online) {
      this.available = online;
      this.status.textContent = online ? 'Connected' : 'Press any button';
      this.status.classList.toggle('pressed', online);
      if (!online && this.testing) this.toggle();
    }
    if (this.testing) this.meters.update(pad);
    let text = '';
    for (let i = 0; i < 16; i++) {
      const part = this.parts[i];
      const down = pad.down.has(i);
      part.classList.toggle('active', down);
      this.bindings[i].classList.toggle('pressed', down);
      if (down)
        text += (text ? '   +   ' : '') + (this.testing ? padNames[i].replace('D-', 'D‑') : this.labels[i]);
      if (i === 10 || i === 11) {
        const stick = i === 10 ? pad.move : pad.aim;
        const position = 'translate(' + (stick.x * 18).toFixed(1) + ' ' + (stick.y * 18).toFixed(1) + ')';
        if (position !== (i === 10 ? this.left : this.right)) {
          part.setAttribute('transform', position);
          if (i === 10) this.left = position;
          else this.right = position;
        }
        if (this.testing && !down && (stick.x || stick.y))
          text +=
            (text ? '   +   ' : '') +
            (i === 10 ? 'Move' : 'Look') +
            ' ' +
            Math.round(100 * Math.hypot(stick.x, stick.y)) +
            '%';
      } else if (i === 6 || i === 7) {
        const pct = Math.round(100 * (pad.active?.buttons[i]?.value || 0));
        if (pct !== Number(part.dataset.travel || 0)) {
          part.dataset.travel = String(pct);
          part.setAttribute('transform', 'translate(0 ' + (pct * 0.09).toFixed(1) + ')');
        }
        if (this.testing && pct > 0)
          text += (down ? '' : (text ? '   +   ' : '') + padNames[i]) + ' ' + pct + '%';
      }
    }
    if (text !== this.down) {
      this.down = text;
      this.drawHighlight();
    }
  }
}
