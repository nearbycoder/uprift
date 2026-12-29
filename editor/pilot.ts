import type { Simulation } from '../engine/runtime.ts';
import { STATE, KIND, type Body, type Controls } from '../engine/abi.ts';
// Drive the same virtual thumbstick as a player. Estimates the launch point
// in the support's local basis so the pilot can step off turning platforms.
export function pilot(sim: Simulation, target: Body, wait = 0, margin = 0.73): Partial<Controls> {
  const r = sim.runner;
  const support = sim.byId.get(r.ground);
  const dx = target.x - r.x,
    dz = target.z - r.z,
    d = Math.hypot(dx, dz) || 1;
  const x = dx / d,
    z = dz / d;
  let edge = 0;
  if (support) {
    const b = support,
      c = b.cos_y,
      s = b.sin_y,
      m = x * c - z * s,
      n = z * c + x * s,
      rx = r.x - b.x,
      rz = r.z - b.z;
    edge = Math.min(
      (b.w * 0.5 - Math.sign(m) * (rx * c - rz * s)) / (Math.abs(m) || 1e-8),
      (b.d * 0.5 - Math.sign(n) * (rz * c + rx * s)) / (Math.abs(n) || 1e-8),
    );
  }
  const go = !support || wait <= 0;
  // A raised roof can be closer than the takeoff edge. Check both faces
  // in local space and jump before the capsule stops against the wall.
  const ahead = r.vx * x + r.vz * z;
  const inset = Math.max(
    Math.abs(dx * target.cos_y - dz * target.sin_y) - target.w / 2,
    Math.abs(dz * target.cos_y + dx * target.sin_y) - target.d / 2,
  );
  const close = target.y - r.y > sim.params.step && inset < sim.params.radius + Math.max(0.06, ahead / 38);
  const jump = !!support && go && d > 1.8 && (close || (edge < margin && (ahead > 3.5 || edge < 0.32)));
  const plant =
    r.mode === STATE.AIR &&
    target.kind === KIND.BEAM &&
    r.y < target.y - 0.12 &&
    (r.vy < 2 || target.y - r.y > 1.15) &&
    d < 3.35;
  const hold =
    plant ||
    (r.mode === STATE.AIR && target.kind !== KIND.BEAM && d > 1.9 && r.y < target.y - 0.12) ||
    r.mode === STATE.HANG ||
    r.mode === STATE.CLIMB;
  const sprint = go && d > 4.45 && (edge < 1.4 || !support);
  return {
    x: go ? x : 0,
    z: go ? z : 0,
    forward: 1,
    held: +(!support || jump),
    grip: +hold,
    jump: +(
      jump ||
      (r.mode === STATE.SWING && r.age > 0.245) ||
      (r.mode === STATE.CLIMB && r.y >= target.y - 0.36)
    ),
    sprint: +sprint,
    walk: +(plant || (r.mode === STATE.AIR && r.y > target.y + 0.1 && d < 2.9)),
  };
}
