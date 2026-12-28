import { KIND, MOTION } from '../../engine/abi.ts';
import type { Obstacle } from '../../engine/runtime.ts';
import type { Route } from '../../editor/route.ts';

// Studio-compatible runs. The numbered path is a solvable reference line,
// while unnumbered pieces can be used for skips, catches and detours.
export const featured = [
  {
    id: 'switchback',
    title: 'Switchback Express',
    skill: 'First run',
    text: 'Chase the orange roofs around the corner. A low rail across the inside offers a faster line.',
  },
  {
    id: 'turntable',
    title: 'Last Train East',
    skill: 'Technical',
    text: 'Leap between moving carriages, then cross the turntable before the last train pulls away.',
  },
  {
    id: 'shards',
    title: 'Shatterproof',
    skill: 'Expert',
    text: 'Stay light on the red plates. A line of thin beams hangs just below them for emergency catches.',
  },
] as const;

export function challenge(id: string): Route | undefined {
  const feature = featured.find(f => f.id === id);
  if (!feature) return;
  const items: Obstacle[] = [];
  function pad(x: number, y: number, z: number, options: Partial<Obstacle> = {}) {
    items.push({
      x,
      y,
      z,
      w: 4.1,
      h: 0.68,
      d: 4.1,
      material: 1,
      kind: KIND.DECK,
      tag: items.length + 1,
      ...options,
    });
  }
  const goal = { kind: KIND.GOAL, material: 5, w: 5.2, d: 5.2, h: 1.8 };
  pad(0, 0, 0, { kind: KIND.SAVE, material: 0, w: 6, h: 4, d: 6 });
  if (id === 'switchback') {
    pad(0, 1.05, -6.4, { h: 4 });
    pad(1.1, 2.14, -12.1, { material: 0, h: 4 });
    pad(6.9, 3.25, -13.9, { h: 6 });
    pad(12.6, 4.4, -13.1, { material: 0, h: 6 });
    pad(15.5, 5.5, -7.7, { h: 8 });
    pad(14.4, 6.7, -1.7, { material: 0, h: 9 });
    pad(8.6, 7.85, 1.4, goal);
    pad(7, 2.42, -6.8, { tag: 0, kind: KIND.BEAM, w: 7.2, d: 0.38, h: 0.27, material: 3 });
    pad(10.7, 4, -4.9, { tag: 0, kind: KIND.BLOCK, w: 2, d: 2.5, h: 8, material: 4 });
    pad(5, -2.85, -7, { tag: 0, w: 28, d: 27, material: 0 });
    pad(-3.9, -1.42, -1.5, { tag: 0, w: 2, d: 4 });
  } else if (id === 'turntable') {
    const tram = { kind: KIND.TRAM, w: 3.1, h: 2.5, d: 5.5, motion: MOTION.X, amp: 1.45, period: 5.4 };
    pad(0, 1.24, -7.65, tram);
    pad(-2, 2.5, -14.7, { ...tram, phase: 3.1, material: 0 });
    pad(2.5, 3.75, -20.3, {
      kind: KIND.DRUM,
      w: 5,
      d: 5,
      h: 1.6,
      motion: MOTION.TURN,
      amp: 0.49,
      period: 6.1,
    });
    pad(9.25, 5.04, -20.5, { ...tram, w: 5.5, d: 3.1, motion: MOTION.Z, phase: 0.8 });
    pad(16.8, 6.25, -19.5, { ...tram, w: 5.5, d: 3.1, motion: MOTION.Z, phase: 3.95, material: 0 });
    pad(22.7, 7.5, -16.25, { ...tram, phase: 1.5 });
    pad(21.7, 8.65, -8.7, goal);
    for (let j = 0; j < 3; j++)
      pad(4.85 + 4.6 * j, 2.4, -13, {
        tag: 0,
        kind: KIND.BAR,
        w: 2.2,
        d: 0.12,
        h: 0.14,
        material: 2,
        yaw: Math.PI / 2,
      });
    pad(18.2, 5, -13.55, { tag: 0, kind: KIND.CRANE, w: 2, h: 1, d: 2, material: 1 });
  } else {
    for (let j = 0; j < 10; j++) {
      const k = j < 5 ? j + 1 : 10 - j;
      pad((j < 5 ? 0 : 6.55) + (j % 2 ? 0.68 : -0.68), 1.24 * (j + 1), -6.1 * k, {
        w: 2.45,
        d: 3,
        h: 0.48,
        material: j === 4 ? 5 : 1,
        motion: j === 4 ? MOTION.TURN : MOTION.COLLAPSE,
        amp: j === 4 ? 0.46 : 0.56,
        period: 4.1,
      });
    }
    pad(7.4, 13.55, 0.5, goal);
    for (let j = 0; j < 5; j++)
      pad(3.35, j * 1.32 - 0.24, -6.1 * (j + 1), {
        tag: 0,
        kind: KIND.BEAM,
        w: 4.3,
        d: 0.42,
        h: 0.26,
        material: 3,
      });
    pad(3.4, 6.2, -34, { tag: 0, kind: KIND.ROPE, w: 0.3, d: 0.3, h: 10.9, material: 2 });
  }
  return { title: feature.title, start: { x: 0, y: 0, z: 0, yaw: 0 }, items };
}
