import { GamepadState } from '../engine/input/pad.ts';
import { readProfile } from '../game/progression/profile.ts';
import { el } from '../game/ui/dom.ts';
import { xbox } from '../game/ui/prompts.ts';
import { modal } from './media.ts';

// Treat the cover as a launcher on a TV. In an embedded game the iframe
// owns the pad exclusively, so B/slide will never dismiss a running game.
export function controller() {
  if (!navigator.getGamepads) return;
  const pad = new GamepadState(),
    settings = readProfile().settings;
  const play = el<HTMLAnchorElement>('.hero .primary'),
    watch = el('#watch');
  const shortcuts = document.createElement('div');
  shortcuts.className = 'site-pad';
  shortcuts.innerHTML = xbox(0) + ' Play ' + xbox(2) + ' Trailer ' + xbox(3) + ' Controls';
  document.body.append(shortcuts);
  let on = false,
    frame = 0;
  function mode(active: boolean) {
    if (on === active) return;
    on = active;
    document.body.classList.toggle('has-pad', active);
    if (active) el('[data-device="gamepad"]').click();
  }
  const show = () => {
    if (frame || document.hidden) return;
    const tick = () => {
      frame = 0;
      if (document.hidden) return;
      if (pad.read(settings)) mode(true);
      if (!pad.active) {
        mode(false);
        return;
      }
      const box = modal();
      if (box.open) {
        if (!box.classList.contains('frame')) {
          if (pad.taps.has(1)) box.close();
          if (box.classList.contains('gallery')) {
            if (pad.taps.has(15) || pad.taps.has(5)) el('.gallery-caption button:last-child').click();
            if (pad.taps.has(14) || pad.taps.has(4)) el('.gallery-caption button:first-child').click();
          }
          const clip = box.querySelector('video');
          if (clip && pad.taps.has(0)) {
            if (clip.paused) void clip.play().catch(() => {});
            else clip.pause();
          }
        }
      } else if (on && document.hasFocus()) {
        if (pad.taps.has(0) || pad.taps.has(9)) play.click();
        else if (pad.taps.has(2)) watch.click();
        else if (pad.taps.has(3)) el('#control-link').click();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  document.addEventListener('pointerdown', () => mode(false), true);
  document.addEventListener('keydown', () => mode(false));
  window.addEventListener('gamepadconnected', show);
  document.addEventListener('visibilitychange', show);
  window.addEventListener('pageshow', show);
  show();
}
