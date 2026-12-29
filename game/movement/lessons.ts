import { Journal } from '../../engine/replay/history.ts';
import { HZ, type Simulation } from '../../engine/runtime.ts';
import { KIND } from '../../engine/abi.ts';
import { anchor } from '../../worlds/atlas.ts';
import { ascent, Stream, yard } from '../../worlds/stream.ts';
import { shaft, type Shortcut } from '../../worlds/shaft.ts';
import { insideLine } from './inside-line.ts';
import { yardLine } from './yard-line.ts';

export type Lesson = 'yard' | Shortcut;
export const titles = { yard: 'Signal Yard', lift: 'The crane shortcut', archive: 'The archive shortcut' };
export type Chapter = { at: number; title: string; tip: string };
type Direction = [string, string];

const yardCues: Record<number, Direction> = {
  1: ['Vault', 'Run straight at the crate and hold Grab.'],
  3: ['Takeoff', 'Jump near the edge and hold through the gap.'],
  4: ['Mantle', 'Reach for the lip and keep pushing forward.'],
  6: ['Turn', 'Aim across the rooftops before you jump.'],
  8: ['Swing', 'Hold Grab for the bar. Jump on the upswing.'],
  10: ['Climb', 'Face the ladder and keep holding Grab.'],
  11: ['Beam', 'Line up the beam before you cross.'],
  14: ['Crane', 'Aim for the middle of the moving load.'],
  16: ['Lift', 'Time the jump with the rising platform.'],
  17: ['Relay', 'Jump to the beacon on the far roof.'],
};
const shaftCues: Direction[] = [
  ['Inside line', 'Leap diagonally to the thin beam.'],
  ['Climb', 'Hold Grab and Slow to climb the cable.'],
  ['Transfer', 'Steer to the amber switch and jump.'],
  ['Switch', 'Wait for the bridge, then reach for its lip.'],
  ['Rotor', 'Catch a blade and pull toward the centre.'],
];
const archiveCues: Direction[] = [
  ['Archive', 'Jump to the pink platform beside the rotor.'],
  ['Updraft', 'Jump straight up. Steer once the wind lifts you.'],
  ['Swing', 'Catch the bar and launch toward the small deck.'],
  ['Breakaway', 'Grab the pipe before the deck falls.'],
  ['Relay', 'Jump from the pipe to the wide roof.'],
];
const liftCues: Direction[] = [
  ['Lift', 'Start your run as the load descends.'],
  ['Precision', 'Aim along the narrow diagonal beam.'],
  ['Street', 'Jump to the roof and rejoin the main route.'],
];

// These are actual inputs through the live solver. Recording each lesson
// in scratch memory lets a player branch off at any fixed-timestep frame.
export function demonstration(s: Simulation, lesson: Lesson) {
  const reel = new Journal(),
    chapters: Chapter[] = [];
  const base = lesson === 'yard';
  const stream = new Stream(s, base ? yard : ascent);
  const start = base ? { x: 0, y: 0, z: 0 } : anchor(0);
  stream.load(start.y, true);
  const beam = !base ? shaft(s, 1).beam : undefined;
  const yaw = beam ? Math.atan2(beam.x - start.x, start.z - beam.z) : 0;
  s.spawn(start, { fx: Math.sin(yaw), fz: -Math.cos(yaw) });
  s.tick({});
  const regular = base ? yardLine(s) : undefined;
  const inside = !base ? insideLine(s, 1, lesson) : undefined;
  const hints = shaftCues.concat(lesson === 'archive' ? archiveCues : liftCues);
  const r = s.runner;
  let unlocked = 0,
    prior = -1;
  const finish = base ? 19 : lesson === 'lift' ? 110 : 120;
  function add([title, tip]: Direction) {
    chapters.push({ at: reel.duration, title, tip });
  }
  for (let tick = 0; tick < HZ * 27 && r.ground !== finish; tick++) {
    const m = inside ? inside.drive() : regular!();
    if (!m) break;
    const index = inside ? inside.step : r.ground;
    const hint = inside ? hints[index] : yardCues[index];
    if (hint && prior !== index) {
      add(hint);
      prior = index;
    }
    const keys = { ...m, assist: 1, unlocked };
    reel.append(s, keys);
    s.tick(keys);
    stream.load(r.y);
    const b = s.byId.get(r.ground);
    if (b?.kind === KIND.KEY) unlocked = b.tag;
  }
  if (r.ground === finish) add(['Line complete', 'Scrub back to a move and choose Try here.']);
  for (let j = 0; j < HZ; j++) {
    const keys = { unlocked };
    reel.append(s, keys);
    s.tick(keys);
    stream.load(r.y);
  }
  return { reel, chapters, spec: stream.spec };
}
