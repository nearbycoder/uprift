import { cameraDefaults } from '../../engine/rendering/settings.ts';
import { inputDefaults, padLayout, validPad } from '../../engine/input/pad.ts';
import { defaultKeys } from '../../engine/input/controls.ts';
import { soundDefaults } from '../../engine/audio/mixer.ts';
import { defaults, bracket, type Options } from '../modes/catalog.ts';
import { MOVE, type Runner } from '../../engine/abi.ts';
import { band, HEIGHT } from '../../worlds/atlas.ts';
import type { Point } from '../../engine/runtime.ts';

export type Place = Point & { yaw: number };
export type Mark = {
  point: Place;
  seconds: number;
  high: number;
  falls: number;
  lost: number;
  options: Options;
};
export type RecordRow = {
  options: Options;
  seconds: number;
  score: number;
  altitude: number;
  at: number;
  falls: number;
  runner: string;
};
export type Wardrobe = { courier: number; items: Record<string, number> };
export const storageKey = 'uprift.player.v1';
export const config = () => ({
  ...cameraDefaults,
  ...soundDefaults,
  ...inputDefaults(),
  keys: { ...defaultKeys },
  quality: 1,
  assist: true,
  markers: true,
  stats: true,
  timer: true,
  trail: true,
  altitude: true,
  flashes: true,
  profile: false,
  autorun: false,
  followTurns: false,
  minimal: false,
  captions: true,
  trajectory: true,
  contrast: false,
  difficulty: defaults.difficulty,
});
export type Settings = ReturnType<typeof config>;
export const blank = () => ({
  settings: config(),
  dress: { courier: 0, items: {} } as Wardrobe,
  records: [] as RecordRow[],
  resume: null as Mark | null,
  metrics: {
    high: 0,
    metres: 0,
    ascent: 0,
    lost: 0,
    falls: 0,
    bestChain: 0,
    rescues: 0,
    close: 0,
    score: 0,
    finishes: 0,
    practice: 0,
    draws: 0,
    speed: 0,
    play: 0,
    bestRoute: 0,
    freeZone: 0,
  },
  achievements: [] as string[],
  moves: [] as number[],
  finds: [] as number[],
  trials: [] as number[],
  sprints: [] as number[],
  stamps: [] as number[],
  seals: [] as number[],
  story: [] as number[],
  looked: false,
});
export type Profile = ReturnType<typeof blank>;
export function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
function populated<T extends Record<string, unknown>>(base: T, src: unknown): T {
  if (!object(src)) return base;
  for (const k of Object.keys(base) as (keyof T)[]) {
    const v = src[k as string],
      prior = base[k];
    if (typeof prior !== typeof v) continue;
    if ((typeof v === 'number' && !Number.isFinite(v)) || (typeof v === 'string' && v.length > 64)) continue;
    if (object(prior)) populated(prior, v);
    else base[k] = v as T[keyof T];
  }
  return base;
}
export function decodeProfile(raw: string | null): Profile {
  const base = blank();
  if (!raw) return base;
  try {
    const o: unknown = JSON.parse(raw);
    if (!object(o)) return base;
    const s = populated(base.settings, o.settings);
    if (!validPad(s.padMap)) s.padMap = padLayout();
    if (![0, 1, 2].includes(s.quality)) s.quality = 1;
    for (const [k, min, max] of [
      ['stickDeadzone', 0.04, 0.36],
      ['lookDeadzone', 0.04, 0.36],
      ['stickSpeed', 0.2, 3],
      ['swipeSpeed', 0.2, 3],
      ['touchScale', 0.76, 1.32],
      ['touchOpacity', 0.3, 1],
      ['music', 0, 1],
      ['effects', 0, 1],
      ['shake', 0, 1],
      ['distance', 2.5, 8],
      ['fov', 44, 100],
      ['sensitivity', 0.2, 3],
      ['shoulder', 0, 1.5],
    ] as const)
      s[k] = Math.max(min, Math.min(max, s[k]));
    populated(base.metrics, o.metrics);
    if (object(o.dress)) {
      const c = Number(o.dress.courier);
      base.dress.courier = Number.isInteger(c) && c >= 0 && c < 10 ? c : 0;
      if (object(o.dress.items))
        base.dress.items = Object.fromEntries(
          Object.entries(o.dress.items).filter(
            ([k, v]) => /^[a-z]+$/.test(k) && Number.isInteger(v) && Number(v) >= 0 && Number(v) <= 24,
          ),
        ) as Record<string, number>;
    }
    for (const k of ['moves', 'finds', 'trials', 'sprints', 'story', 'stamps', 'seals'] as const) {
      const a = o[k];
      if (Array.isArray(a))
        base[k] = Array.from(
          new Set(a.filter(n => Number.isInteger(n) && n >= 0 && n < (k === 'seals' ? 10 : 10000))),
        );
    }
    if (Array.isArray(o.achievements))
      base.achievements = o.achievements.filter(k => typeof k === 'string' && k.length < 80);
    if (Array.isArray(o.records))
      base.records = o.records
        .filter(
          row =>
            object(row) &&
            object(row.options) &&
            typeof row.runner === 'string' &&
            Number.isFinite(row.seconds) &&
            Number.isFinite(row.at) &&
            Number.isFinite(row.altitude) &&
            Number.isFinite(row.score),
        )
        .slice(0, 400) as RecordRow[];
    if (
      object(o.resume) &&
      object(o.resume.options) &&
      object(o.resume.point) &&
      ['x', 'y', 'z', 'yaw'].every(k => Number.isFinite((o.resume as Mark).point[k as keyof Place])) &&
      Number.isFinite(o.resume.seconds) &&
      Number.isFinite(o.resume.high) &&
      Number(o.resume.point.y) <= HEIGHT
    )
      base.resume = o.resume as Mark;
    base.looked = o.looked === true;
  } catch {}
  return base;
}
export function readProfile() {
  try {
    return decodeProfile(localStorage.getItem(storageKey));
  } catch {
    return blank();
  }
}
export function persist(p: Profile) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export function compare(a: RecordRow, b: RecordRow) {
  if (a.options.mode === 'endless') return b.altitude - a.altitude || a.seconds - b.seconds;
  if (a.options.mode === 'style') return b.score - a.score || b.altitude - a.altitude;
  return a.seconds - b.seconds || a.falls - b.falls;
}
export function board(p: Profile, o: Options) {
  return p.records.filter(row => bracket(row.options) === bracket(o)).sort(compare);
}
export function record(p: Profile, row: RecordRow) {
  const best = board(p, row.options)[0];
  p.records.unshift(row);
  p.records.length = Math.min(p.records.length, 400);
  return !best || compare(row, best) < 0;
}
export const medals = [
  ['First delivery', 'Finish the rooftop circuit.', p => p.metrics.practice > 0],
  ['One breath', 'Link eight movements.', p => p.metrics.bestChain >= 8],
  ['Change of plans', 'Make an emergency recovery.', p => p.metrics.rescues > 0],
  ['First class', 'Land on a blue side street counter.', p => p.stamps.length > 0],
  [
    'Post round',
    'Visit a counter in all ten districts.',
    p => new Set(p.stamps.map(n => Math.floor((n - 1) / 12))).size >= 10,
  ],
  ['Philatelist', 'Collect every postmark.', p => p.stamps.length === 60],
  ['High sign', 'Collect a gold seal on a signal roof.', p => p.seals.length > 0],
  ['Blue thread', 'Read all ten messages from the signal roofs.', p => p.seals.length === 10],
  ['Rooftop library', 'Discover 20 distinct techniques.', p => p.moves.length >= 20],
  ['Across the grain', 'Reach an archive under the outside road.', p => p.finds.length >= 1],
  ['Parcel express', 'Beat three local challenges.', p => p.trials.length >= 3],
  ['Overtime', 'Finish a two-minute freestyle session.', p => p.metrics.draws > 0],
  ['Taking the stairs', 'Climb 500 vertical metres in total.', p => p.metrics.ascent >= 500],
  ['Weather report', 'Reach the Storm Belt.', p => band(p.metrics.high) >= 6],
  [
    'No floor',
    'Use the wall, swing and a rail in one career.',
    p => [MOVE.WALL_RUN, MOVE.SWING_LAUNCH, MOVE.BALANCE].every(id => p.moves.includes(id)),
  ],
  ['Double booking', 'Find ten archives.', p => p.finds.length >= 10],
  ['Mailbag', 'Perform 45 different techniques.', p => p.moves.length >= 45],
  ['Dead letter office', 'Set a speedrun time.', p => p.metrics.speed > 0],
  ['Address unknown', 'Send the message home from the summit.', p => p.metrics.finishes >= 1],
] as [string, string, (p: Profile) => boolean][];
export function award(p: Profile) {
  const fresh: string[] = [];
  for (const [id, , ok] of medals)
    if (!p.achievements.includes(id) && ok(p)) {
      p.achievements.push(id);
      fresh.push(id);
    }
  return fresh;
}
export function collect(
  p: Profile,
  k: 'moves' | 'finds' | 'trials' | 'story' | 'sprints' | 'stamps' | 'seals',
  id: number,
) {
  if (p[k].includes(id)) return false;
  p[k].push(id);
  return true;
}
export function credit(
  p: Profile,
  r: Runner,
  last: Pick<Runner, 'path' | 'climbed' | 'lost' | 'falls' | 'recoveries' | 'near'>,
) {
  const m = p.metrics;
  m.metres += Math.max(0, r.path - last.path);
  m.ascent += Math.max(0, r.climbed - last.climbed);
  m.lost += Math.max(0, r.lost - last.lost);
  m.falls += Math.max(0, r.falls - last.falls);
  m.rescues += Math.max(0, r.recoveries - last.recoveries);
  m.close += Math.max(0, r.near - last.near);
  m.high = Math.max(m.high, r.high);
  m.bestChain = Math.max(m.bestChain, r.best_chain);
  m.score = Math.max(m.score, r.style);
}
