import { ascent, yard, type ChartSpec } from '../../worlds/stream.ts';
import { CAMPAIGN_SEED, dailySeed } from '../../worlds/atlas.ts';
export const modes = [
  ['ascent', 'The Ascent', 'Carry the last letter through ten districts to the 3,134 m summit.'],
  ['yard', 'Signal Yard', 'Master the 14 m rooftop circuit. Recover below the course and climb back.'],
  ['free', 'Free Runner', 'Return to any district you have reached. Every safe landing is a recovery point.'],
  ['speed', 'Speedrun', 'Start at street level. One clock, stock physics, no assists or returns.'],
  [
    'iron',
    'Iron Run',
    'Stay within your chosen distance of your highest landing. A long drop ends the attempt.',
  ],
  [
    'endless',
    'Endless Tower',
    'Share a seed and climb a changing skyline. Finish your run from the pause menu.',
  ],
  [
    'daily',
    'Daily Climb',
    'A three-sector sprint drawn from today’s UTC date. Everyone gets the same route.',
  ],
  [
    'ghost',
    'Ghost Race',
    'Race a saved or imported line. Your opponent is a recording and cannot block you.',
  ],
  ['creator', 'Challenge Creator', 'Edit the yard, test your own routes and share them with a link.'],
  ['style', 'Freestyle', 'Link tricks, swings and recoveries. Score as much as you can in two minutes.'],
] as const;
export type Mode = (typeof modes)[number][0];
export const difficulties = ['Adventure', 'Merciless', 'Training'] as const;
export type Difficulty = (typeof difficulties)[number];
export type Options = {
  mode: Mode;
  difficulty: Difficulty;
  assist: boolean;
  seed: number;
  threshold: number;
  stage: number;
};
export const defaults: Options = {
  mode: 'ascent',
  difficulty: 'Adventure',
  assist: true,
  seed: CAMPAIGN_SEED,
  threshold: 12,
  stage: 0,
};
export const modeName = (id: string) => modes.find(x => x[0] === id)?.[1] ?? 'The Ascent';
export const validMode = (s: unknown): s is Mode => modes.some(([id]) => id === s);
export function rules(raw: Partial<Options>, date = new Date()): Options {
  const o = { ...defaults, ...raw };
  if (!validMode(o.mode)) o.mode = 'ascent';
  if (!difficulties.includes(o.difficulty)) o.difficulty = 'Adventure';
  o.stage = Math.min(9, Math.max(0, Math.floor(o.stage) || 0));
  o.threshold =
    o.mode === 'iron' ? Math.min(100, Math.max(4, Math.floor(o.threshold) || 12)) : defaults.threshold;
  o.assist = !!o.assist;
  if (['speed', 'iron'].includes(o.mode)) o.difficulty = 'Merciless';
  if (['free', 'creator'].includes(o.mode)) o.difficulty = 'Training';
  if (o.mode === 'speed' || o.mode === 'daily') o.assist = false;
  if (o.mode === 'daily') {
    o.difficulty = 'Merciless';
    o.seed = dailySeed(date);
  } else if (o.mode === 'endless' || o.mode === 'ghost') o.seed = Math.floor(o.seed) >>> 0;
  else o.seed = CAMPAIGN_SEED;
  if (!['free', 'ghost'].includes(o.mode)) o.stage = 0;
  return o;
}
export function layout(o: Options): ChartSpec {
  if (['yard', 'creator', 'style'].includes(o.mode)) return { ...yard };
  if (o.mode === 'endless') return { count: Infinity, seed: o.seed, endless: true };
  if (o.mode === 'daily') return { count: 3, seed: o.seed, daily: true };
  return { ...ascent };
}
export function bracket(o: Options) {
  const custom =
    o.mode === 'iron'
      ? o.threshold
      : o.mode === 'endless' || o.mode === 'daily'
        ? o.seed
        : o.mode === 'free'
          ? o.stage
          : 0;
  return [o.mode, o.difficulty, o.assist ? 'guided' : 'manual', custom].join('/');
}
export const difficultyText: Record<Difficulty, string> = {
  Adventure: 'Return to marked relay pads. In the upper world, a relay opens every three sectors.',
  Merciless: 'No checkpoints. Falling can cost the entire climb.',
  Training: 'Mark any safe landing and see your projected jump.',
};
