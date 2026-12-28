import { KIND, MOTION, type Body } from '../engine/abi.ts';
import type { Obstacle } from '../engine/runtime.ts';
type Piece = { name: string; asset: string; props: Pick<Body, 'kind' | 'w' | 'h' | 'd'> & Partial<Body> };
export const pieces: Piece[] = [
  { name: 'Cargo', asset: 'crate', props: { kind: KIND.BLOCK, w: 1.67, h: 0.94, d: 1.06, material: 1 } },
  { name: 'Vent', asset: 'cooler', props: { kind: KIND.BLOCK, w: 1.8, h: 1.1, d: 1.4, material: 4 } },
  { name: 'Drum', asset: 'drum', props: { kind: KIND.DRUM, w: 0.84, h: 1.02, d: 0.84, material: 3 } },
  { name: 'Girder', asset: 'truss', props: { kind: KIND.BEAM, w: 0.84, h: 0.72, d: 4.7, material: 3 } },
  { name: 'Ladder', asset: 'ladder', props: { kind: KIND.LADDER, w: 1.1, h: 3.6, d: 0.12, material: 3 } },
  {
    name: 'Tram',
    asset: 'tram',
    props: { kind: KIND.TRAM, w: 3.23, h: 2.78, d: 7.72, motion: MOTION.X, amp: 1.25, period: 6 },
  },
  {
    name: 'Gear',
    asset: 'wheel',
    props: { kind: KIND.TURBINE, w: 4.8, h: 1.37, d: 4.8, motion: MOTION.TURN, amp: 1, period: 11 },
  },
  {
    name: 'Piston',
    asset: 'piston',
    props: { kind: KIND.DECK, w: 3.2, h: 0.48, d: 3.2, motion: MOTION.PISTON, amp: 2.3, period: 5.7 },
  },
  { name: 'Garden', asset: 'island', props: { kind: KIND.BOULDER, w: 4, h: 3.62, d: 4, material: 6 } },
  { name: 'Wing', asset: 'wing', props: { kind: KIND.WING, w: 4, h: 1.2, d: 4 } },
  { name: 'Depot', asset: 'kiosk', props: { kind: KIND.KIOSK, w: 6.14, h: 7.57, d: 3.35 } },
  {
    name: 'Breakaway',
    asset: 'pod',
    props: { kind: KIND.DECK, w: 3.25, h: 0.35, d: 2.45, motion: MOTION.COLLAPSE, amp: 1.16, period: 4.3 },
  },
];
export const bearings = ['Ahead', 'Right', 'Behind', 'Left'] as const;
export function place(origin: Body, selection: number, axis: number, gap: number): Obstacle {
  const { props } = pieces[selection];
  const angle = (origin.angle - (axis * Math.PI) / 2) % (Math.PI * 2);
  const span = (axis % 2 ? origin.w : origin.d) / 2 + props.d / 2 + gap;
  const offset =
    props.kind === KIND.LADDER
      ? props.h - 0.28
      : props.kind === KIND.BLOCK || props.kind === KIND.DRUM
        ? props.h
        : 1.1;
  const item = {
    ...props,
    x: origin.ox - Math.sin(angle) * span,
    y: origin.oy + offset,
    z: origin.oz - Math.cos(angle) * span,
    yaw: angle,
  };
  if ([item.x, item.y, item.z].some(v => Math.abs(v) > 300))
    throw Error('This piece would fall outside the editable area.');
  return item;
}
