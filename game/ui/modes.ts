import type { Source } from '../../engine/input/pad.ts';
import { button, icon, key, tool, time, esc } from './dom.ts';
import { top, range } from './screens.ts';
import type { Lens } from '../../engine/rendering/lens.ts';
export const filters: Record<string, string> = {
  None: 'none',
  Fresco: 'saturate(1.32) contrast(1.13)',
  Ink: 'grayscale(1) contrast(1.31)',
  Postcard: 'sepia(.43) contrast(1.09) saturate(1.38)',
  Midnight: 'hue-rotate(31deg) brightness(.78) saturate(1.38)',
};
export function cameraPanel(lens: Lens, quality: number, unlocked: boolean, device: Source = 'keyboard') {
  const { fov, range: dist, roll, focus, aperture, filter } = lens;
  return (
    '<div class="drawer optics">' +
    top('Photo mode', 'Free camera', 'close-camera') +
    '<p>' +
    {
      keyboard: 'Drag to orbit. WASD pans, E and Q move vertically. Scroll to zoom. H hides the controls.',
      gamepad:
        'Orbit with the right stick and pan with the left. Grab raises the camera. Precision lowers it. Use the D-pad for settings.',
      touch:
        'Swipe the scenery to orbit. Adjust distance and field of view below. Use the eye to hide the controls.',
    }[device] +
    '</p>' +
    range('Field of view', 'fov', fov, 16, 108, 1, '°', 'lens') +
    range('Distance', 'range', dist, 0.3, 85, 0.1, ' m', 'lens') +
    range('Roll', 'roll', roll, -3.14, 3.14, 0.01, '', 'lens') +
    (quality
      ? range('Focus', 'focus', focus, 0.5, 80, 0.1, ' m', 'lens') +
        range('Bokeh', 'aperture', aperture, 0, 5, 0.05, '', 'lens')
      : '<p>Choose Balanced or Cinematic quality to use depth of field.</p>') +
    '<label>Film<select data-filter>' +
    Object.keys(filters)
      .map(
        (name, i) =>
          '<option value="' +
          name +
          '" ' +
          (name === filter ? 'selected' : '') +
          ' ' +
          (!unlocked && i > 2 ? 'disabled' : '') +
          '>' +
          name +
          (!unlocked && i > 2 ? ' · Earn a patch' : '') +
          '</option>',
      )
      .join('') +
    '</select></label>' +
    '<div class="buttons">' +
    button('snap', 'Save PNG', 'Camera', 'btn primary') +
    tool('reset-camera', 'Reset camera', 'RotateCcw') +
    tool('hide-camera', 'Hide controls', 'EyeOff') +
    '</div></div>'
  );
}
export function replayPanel(
  to: number,
  at: number,
  playing: boolean,
  speed: number,
  free: boolean,
  title?: string,
) {
  return (
    (free
      ? ''
      : '<div class="lesson-tape">' +
        (title ? tool('chapter-prev', 'Previous move', 'ChevronLeft') : '') +
        '<div class="lesson-copy"><small data-lesson-title></small><span data-lesson-tip></span></div><div data-lesson-keys></div>' +
        (title ? tool('chapter-next', 'Next move', 'ChevronRight') : '') +
        '</div>') +
    '<div class="transport"><div class="bar"><small>' +
    icon('Video', 15) +
    (title ? esc(title) : 'Instant replay') +
    '</small><div class="buttons">' +
    button(
      'try-here',
      'Try here',
      'Footprints',
      'btn primary',
      'title="Practice from this frame without changing your run"',
    ) +
    tool('back', 'Return', 'X') +
    '</div></div><input aria-label="Replay position" data-scrub type="range" min="0" max="' +
    to +
    '" step="0.0083333" value="' +
    at +
    '"><div class="bar"><div class="buttons">' +
    tool('rewind', 'Start over', 'RotateCcw') +
    tool('playback', playing ? 'Pause' : 'Play', playing ? 'Pause' : 'Play') +
    '<span id="scrub-time">' +
    time(at, 1) +
    ' / ' +
    time(to, 1) +
    '</span></div><div class="buttons"><select aria-label="Playback rate" data-rate>' +
    [0.125, 0.25, 0.5, 1, 1.5, 2]
      .map(s => '<option value="' + s + '" ' + (speed === s ? 'selected' : '') + '>' + s + '×</option>')
      .join('') +
    '</select>' +
    button('free-camera', free ? 'Follow' : 'Orbit', 'Camera', 'btn soft') +
    '</div></div></div>'
  );
}
