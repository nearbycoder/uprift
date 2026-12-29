import { pilot } from '../../editor/pilot.ts';
import { MOVE, STATE, type Body, type Controls } from '../../engine/abi.ts';
import type { Simulation } from '../../engine/runtime.ts';
import { anchor } from '../../worlds/atlas.ts';
import { shaft, type Shortcut } from '../../worlds/shaft.ts';

// A demonstration is driven only through the same steer and action fields
// used by the player's input. Time the rising bridge, read the lift cycle
// and delay lateral input until the updraft has supplied enough height.
export function insideLine(sim: Simulation, zone: number, branch: Shortcut) {
  const start = anchor(zone - 1);
  const pieces = shaft(sim, zone);
  const a = Object.fromEntries(Object.entries(pieces).map(([role, b]) => [role, b.id])) as Record<
    keyof typeof pieces,
    number
  >;
  const ids = [
    a.beam,
    a.pole,
    a.key,
    a.bridge,
    a.rotor,
    ...(branch === 'archive' ? [a.archive, a.wing, a.shelf, a.exit, a.relay] : [a.lift, a.spar, a.street]),
  ];
  const r = sim.runner;
  let next = 0,
    age = 0,
    ready = -1;
  function drive(): Partial<Controls> | undefined {
    let b: Body | undefined;
    let climbing = false;
    while (next < ids.length) {
      b = sim.byId.get(ids[next])!;
      climbing = b.id === a.pole || b.id === a.exit;
      if (climbing ? !(r.grabbed === b.id && r.mode === STATE.CLIMB && r.y > b.y - 0.45) : r.ground !== b.id)
        break;
      next++;
      age = 0;
      ready = -1;
    }
    if (next >= ids.length || !b) return;
    const i = age++;
    let m = pilot(sim, b, 2 - i);
    const dx = b.x - r.x,
      dz = b.z - r.z,
      d = Math.hypot(dx, dz) || 1;
    if (climbing) {
      m.x = dx / d;
      m.z = dz / d;
      m.grip = 1;
      m.walk = +(d < 1.82 || r.mode === STATE.CLIMB);
      m.held = 1;
      if (r.mode === STATE.CLIMB) m.jump = 0;
    } else if (b.id === a.key || b.id === a.relay) {
      m.grip = 0;
      m.jump = +(r.mode === STATE.CLIMB);
      m.walk = +(d < 3.2);
      if (m.jump) {
        m.x = dx / d;
        m.z = dz / d;
      }
      if (b.id === a.relay && r.mode === STATE.HANG && r.grabbed !== b.id) m.press = 1;
    } else if (b.id === a.wing) {
      const archive = sim.byId.get(a.archive)!;
      if (r.ground === archive.id) {
        const x = archive.x - r.x,
          z = archive.z - r.z,
          d = Math.hypot(x, z);
        if (ready < 0 && d < 0.7) ready = i;
        m =
          ready < 0
            ? { x: x / Math.max(d, 0.8), z: z / Math.max(d, 0.8), walk: 1 }
            : { held: 1, jump: +(i === ready + 16) };
      } else if (r.mode === STATE.AIR && r.y < archive.y + 1.3) m = { held: 1 };
      else m = { ...m, held: 1, sprint: 1 };
    } else if (b.id === a.lift && r.ground === a.rotor) {
      if (ready < 0 && (b.y - start.y < 12.2 || (b.dy < 0 && b.y - start.y < 14))) ready = i;
      if (ready < 0) {
        const rotor = sim.byId.get(a.rotor)!;
        const x = rotor.x - r.x,
          z = rotor.z - r.z,
          d = Math.hypot(x, z);
        m = d < 0.4 ? {} : { x: x / d, z: z / d, walk: 1 };
      }
    } else if (b.id === a.bridge && i < 85) m = {};
    if (r.mode === STATE.AIR && m.held && [a.beam, a.rotor, a.spar, a.street].includes(b.id)) m.grip = 1;
    if (b.id === a.shelf && r.mode === STATE.AIR && r.takeoff !== MOVE.SWING_LAUNCH && r.age > 0.12)
      m.grip = 1;
    if (b.id === a.shelf && r.mode === STATE.AIR && r.takeoff === MOVE.SWING_LAUNCH) {
      if (d > 2.1) m.walk = 0;
      if (r.age > 0.32) m.grip = 1;
    }
    return m;
  }
  return {
    drive,
    get step() {
      return next;
    },
    get target() {
      return ids[next];
    },
  };
}
