import { el, esc, icon, two } from '../game/ui/dom.ts';
import { prompt, movePrompt } from '../game/ui/prompts.ts';
import type { Source } from '../engine/input/pad.ts';
import type { Binding } from '../engine/input/controls.ts';
import { readProfile } from '../game/progression/profile.ts';
import { buttons, toggle, photo, play as playUrl } from './globals.ts';
import { movieSources, modal } from './media.ts';

type Technique = [string, string, Binding[], string];
const lessons: Technique[] = [
  [
    'vault',
    'Speed vault',
    ['up', 'grip'],
    'Run straight at a low obstacle. Hold parkour as you approach, then keep moving as your feet come through.',
  ],
  [
    'slide',
    'Slide',
    ['sprint', 'duck'],
    'Build speed, then hold slide before the low opening. Jump just before releasing to carry speed into the gap.',
  ],
  [
    'wall',
    'Wall run',
    ['sprint', 'jump', 'jump'],
    'Meet a wall at an angle. Hold jump to run along it, then tap jump again to kick away.',
  ],
  [
    'swing',
    'Swing launch',
    ['jump', 'grip', 'jump'],
    'Jump toward a bar. Hold parkour to catch it and press forward. Jump as your feet swing ahead of your hands.',
  ],
  [
    'mantle',
    'Climb up',
    ['grip', 'up'],
    'Catch the ladder with parkour, then steer into the ledge to pull yourself up.',
  ],
  [
    'balance',
    'Rail balance',
    ['up', 'walk'],
    'Land along the beam and hold precision for smaller corrections. Steer back against a lean.',
  ],
  [
    'twist',
    'Twisting flip',
    ['jump', 'grip', 'trick'],
    'Jump from a running start. At the top of the arc, hold parkour and tap trick. Leave room to finish rotating.',
  ],
  [
    'roll',
    'Landing roll',
    ['duck', 'up'],
    'Tap slide just before your feet hit. Steer out of the roll to keep moving after a hard drop.',
  ],
];
const schemes: Source[] = ['keyboard', 'gamepad', 'touch'];
export function techniques() {
  let device: Source = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard',
    selected = 0,
    loaded = -1;
  let active = false,
    skipped = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clip = el<HTMLVideoElement>('#move-clip'),
    toggleVideo = el('#clip-play');
  const display = el('#techniques');
  const picker = el('#device-picker');
  picker.innerHTML = schemes
    .map(
      (s, i) =>
        '<button data-device="' +
        s +
        '">' +
        icon((['Keyboard', 'Gamepad2', 'Move'] as const)[i], 18) +
        ['Keyboard', 'Xbox', 'Touch'][i] +
        '</button>',
    )
    .join('');
  const status = () => {
    const stopped = clip.paused;
    toggleVideo.setAttribute('aria-label', stopped ? 'Play move' : 'Pause move');
    toggleVideo.innerHTML = icon(stopped ? 'Play' : 'Pause', 17);
  };
  const play = () => {
    if (!active || modal().open || document.hidden) {
      clip.pause();
      return;
    }
    if (skipped) {
      clip.poster = photo(lessons[selected][0]);
      clip.pause();
      return;
    }
    const item = lessons[selected];
    if (loaded !== selected) {
      loaded = selected;
      clip.innerHTML = movieSources(item[0]);
      clip.load();
    }
    void clip.play().catch(status);
  };
  function show(index: number) {
    const prior = display.querySelector<HTMLButtonElement>(':focus')?.dataset.i;
    selected = index;
    const s = readProfile().settings;
    const settings = el<HTMLAnchorElement>('#control-link');
    settings.href = playUrl + '?mode=yard&controls=' + device;
    settings.innerHTML =
      (device === 'gamepad'
        ? 'Test Xbox controls'
        : device === 'touch'
          ? 'Touch settings'
          : 'Keyboard settings') + icon('ArrowUpRight');
    for (const btn of buttons('button', picker)) toggle(btn, btn.dataset.device === device);
    display.innerHTML = lessons
      .map(([id, name, keys, instruction], i) => {
        const on = i === selected;
        const combo = keys
          .map(k => (k === 'up' ? movePrompt(s, device) : prompt(s, device, k)))
          .join(icon('ChevronRight', 13));
        return (
          '<button data-i="' +
          i +
          '" aria-expanded="' +
          on +
          '"><b class="mono">' +
          two(i + 1) +
          '</b>' +
          esc(name) +
          icon('ArrowDown', 15) +
          '</button>' +
          (on
            ? '<div class="lesson"><div class="combination">' +
              combo +
              '</div><p>' +
              esc(instruction) +
              '</p></div>'
            : '')
        );
      })
      .join('');
    if (prior)
      display.querySelector<HTMLButtonElement>('[data-i="' + prior + '"]')?.focus({ preventScroll: true });
    el('#tech-count').textContent = two(selected + 1) + ' / ' + two(lessons.length);
    clip.setAttribute('aria-label', lessons[selected][1] + ' demonstration');
    if (loaded !== selected) {
      clip.pause();
      if (loaded >= 0) {
        clip.replaceChildren();
        clip.load();
        loaded = -1;
      }
      if (active) clip.poster = photo(lessons[selected][0]);
    }
    play();
  }
  picker.onclick = e => {
    const target = (e.target as HTMLElement).closest('button');
    if (target) {
      device = target.dataset.device as Source;
      show(selected);
    }
  };
  display.onclick = e => {
    const target = (e.target as HTMLElement).closest('button');
    if (target) {
      const i = Number(target.dataset.i);
      if (i === selected) {
        if (clip.readyState) clip.currentTime = 0;
        skipped = false;
        play();
      } else show(i);
      if (matchMedia('(max-width:930px)').matches) el('#projection').scrollIntoView({ block: 'nearest' });
    }
  };
  clip.addEventListener('play', status);
  clip.addEventListener('pause', status);
  status();
  const flip = () => {
    skipped = !clip.paused;
    play();
  };
  clip.onclick = flip;
  toggleVideo.onclick = flip;
  const observer = new IntersectionObserver(
    entries => {
      active = entries[0].isIntersecting;
      play();
    },
    { threshold: 0.13 },
  );
  observer.observe(clip);
  for (const key of ['visibilitychange', 'mediaopen', 'mediaclose']) document.addEventListener(key, play);
  window.addEventListener('gamepadconnected', () => {
    device = 'gamepad';
    show(selected);
  });
  window.addEventListener('storage', () => show(selected));
  show(selected);
}
