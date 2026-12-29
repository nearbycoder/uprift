import { Journal } from '../../engine/replay/history.ts';
import { HZ, type Simulation } from '../../engine/runtime.ts';
import { KIND } from '../../engine/abi.ts';
import { anchor, PER_REGION, jetstream } from '../../worlds/atlas.ts';
import { ascent, Stream, yard } from '../../worlds/stream.ts';
import { shaft, type Shortcut } from '../../worlds/shaft.ts';
import { insideLine } from './inside-line.ts';
import { landmarks } from '../../worlds/landmarks.ts';
import { signalLine } from './signal-line.ts';
import { yardLine } from './yard-line.ts';

export type Lesson = 'yard' | Shortcut | `signal-${number}`;
export function parseLesson(n?: string | null): Lesson {
  if (n === 'lift' || n === 'archive') return n;
  if (n && /^signal-([1-9]|10)$/.test(n)) return `signal-${Number(n.slice(7))}`;
  return 'yard';
}
export function titleFor(lesson: Lesson) {
  if (lesson === 'lift') return 'The crane shortcut';
  if (lesson === 'archive') return 'The archive shortcut';
  if (lesson === 'yard') return 'Signal Yard';
  return landmarks[Number(lesson.slice(7)) - 1].name;
}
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

const signalCues: Direction[] = [
  ['Fork', 'Turn onto the gold route at the second corner.'],
  ['Approach', 'Run up to the edge and aim for the middle.'],
  ['Turn', 'Steer toward the next marker as you lift off.'],
  ['Pace', 'Carry your momentum around the bend.'],
  ['Terrace', 'Aim for the seal at the foot of the ladder.'],
  ['Signal roof', 'Hold Grab and move forward to climb.'],
  ['Drop', 'Turn to the gold arrow. Run off toward the low roof.'],
  ['Roll out', 'Keep steering as you come out of the roll.'],
  ['Outside line', 'Jump from the forward edge of the platform.'],
  ['Bend', 'Ease off as you land and line up the last leap.'],
  ['Return', 'Follow the last gold marker to the main route.'],
];

// These are actual inputs through the live solver. Recording each lesson
// in scratch memory lets a player branch off at any fixed-timestep frame.
export function demonstration(s: Simulation, lesson: Lesson) {
  const reel = new Journal(),
    chapters: Chapter[] = [];
  const base = lesson === 'yard';
  const stream = new Stream(s, base ? yard : ascent);
  const shortcut = lesson === 'lift' || lesson === 'archive';
  const district = base || shortcut ? -1 : Number(lesson.slice(7)) - 1;
  const zone = district * PER_REGION + 7;
  const at = anchor(district >= 0 ? zone - 1 : 0);
  stream.load(base ? 0 : at.y + (district >= 0 ? 13 : 0), true);
  const start = base ? { x: 0, y: 0, z: 0 } : district < 0 ? at : s.byId.get(zone * 100 + 10)!;
  const aim = shortcut
    ? shaft(s, 1).beam
    : district >= 0
      ? s.bodies.find(b => b.zone === zone && b.route === 6 && b.tag === 1)
      : undefined;
  const yaw = aim ? Math.atan2(aim.x - start.x, start.z - aim.z) : 0;
  s.spawn(start, { fx: Math.sin(yaw), fz: -Math.cos(yaw) });
  s.tick({});
  const regular = base ? yardLine(s) : undefined;
  const path = shortcut ? insideLine(s, 1, lesson) : district >= 0 ? signalLine(s, zone) : undefined;
  const hints = district >= 0 ? signalCues : shaftCues.concat(lesson === 'archive' ? archiveCues : liftCues);
  const r = s.runner;
  let unlocked = 0,
    prior = -1;
  const finish = base ? 19 : district >= 0 ? zone * 100 + 15 : lesson === 'lift' ? 110 : 120;
  let rollCue = false;
  function add([title, tip]: Direction) {
    chapters.push({ at: reel.duration, title, tip });
  }
  for (let tick = 0; tick < HZ * 27 && r.ground !== finish; tick++) {
    const m = path ? path.drive() : regular!();
    if (!m) break;
    const index = path ? path.step : r.ground;
    const hint = path ? hints[index] : yardCues[index];
    if (hint && prior !== index) {
      add(hint);
      prior = index;
    }
    if (district >= 0 && index === 6 && !rollCue && r.vy < -7) {
      add(['Brace', 'Tap Slide just before your feet touch down.']);
      rollCue = true;
    }
    const keys = { ...m, assist: 1, unlocked, ...jetstream(district, r.time) };
    reel.append(s, keys);
    s.tick(keys);
    stream.load(r.y);
    const b = s.byId.get(r.ground);
    if (b?.kind === KIND.KEY) unlocked = b.tag;
  }
  if (r.ground === finish) add(['Line complete', 'Scrub back to a move and choose Try here.']);
  for (let j = 0; j < HZ; j++) {
    const keys = { unlocked, ...jetstream(district, r.time) };
    reel.append(s, keys);
    s.tick(keys);
    stream.load(r.y);
  }
  return { reel, chapters, spec: stream.spec };
}
