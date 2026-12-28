import type { Simulation } from '../../engine/runtime.ts';
import { KIND, STATE } from '../../engine/abi.ts';

// Closed-loop input driver, used both by the yard regression test and the
// in-game demonstration. No teleports or overrides after the initial spawn.
export function yardLine(sim: Simulation) {
  const tags = sim.bodies.filter(b => b.zone === 0 && b.tag > 0).sort((a, b) => a.tag - b.tag);
  let next = 1;
  return () => {
    const r = sim.runner;
    if (tags[next]?.id === r.ground) next++;
    const target = tags[next],
      support = sim.byId.get(r.ground);
    if (!target) return;
    const dx = target.x - r.x,
      dz = target.z - r.z,
      d = Math.hypot(dx, dz) || 1;
    const x = dx / d,
      z = dz / d;
    const b = support || tags[next - 1];
    const edge = Math.min(
      (b.w * 0.5 - Math.sign(x) * (r.x - b.x)) / Math.abs(x),
      (b.d * 0.5 - Math.sign(z) * (r.z - b.z)) / Math.abs(z),
    );
    const jump = !!support && d > 2 && edge < 1.2 && target.kind !== KIND.BEAM && b.kind !== KIND.BEAM;
    let grip =
      (next === 1 && r.z > -6) ||
      r.mode === STATE.AIR ||
      r.mode === STATE.HANG ||
      r.mode === STATE.CLIMB ||
      next === 6;
    if (next === 5 && r.x > 12.6) grip = false;
    return {
      x,
      z,
      forward: 1,
      held: +(!support && !r.grabbed && next !== 5),
      grip: +grip,
      jump: +jump,
      sprint: 0,
    };
  };
}
