import { KIND, type Controls } from '../../engine/abi.ts';
import { type Simulation } from '../../engine/runtime.ts';
import { pilot } from '../../editor/pilot.ts';

// Only store IDs across a streaming boundary. The signal roof is higher
// than the next relay, so climbing it can compact the entire body array.
export function signalLine(sim: Simulation, zone: number, visit = true) {
  const district = sim.bodies.filter(b => b.zone === zone && b.route === 6);
  const ladder = district.find(b => b.kind === KIND.LADDER)!.id;
  const seal = district.find(b => b.kind === KIND.TOWER)!.id;
  const ids = district
    .filter(b => b.tag > 0)
    .sort((a, b) => a.tag - b.tag)
    .map(b => b.id);
  if (visit) ids.splice(5, 0, seal);
  const finish = zone * 100 + 15;
  ids.push(finish);
  let step = 0,
    wait = 0,
    rolled = false;
  const r = sim.runner;
  function drive(): Partial<Controls> | undefined {
    if (r.ground === ids[step]) {
      step++;
      wait = 2;
    }
    const next = ids[step];
    if (!next) return;
    const b = sim.byId.get(next === seal ? ladder : next);
    if (!b) return;
    const dx = b.x - r.x,
      dz = b.z - r.z,
      distance = Math.hypot(dx, dz) || 1;
    const go = { x: dx / distance, z: dz / distance, forward: 1 };
    if (next === seal) return { ...go, grip: 1, walk: +(distance < 0.7) };
    if (ids[step - 1] === seal) {
      // Brake on approach and tap once inside the normal roll window.
      const press = !rolled && r.vy < -12 && r.y - b.y < 4.17;
      rolled ||= press;
      return { ...go, walk: +(distance < 2.6), sprint: +(distance > 5), duck: +rolled, press: +press };
    }
    return pilot(sim, b, wait--);
  }
  return {
    drive,
    finish,
    get step() {
      return step;
    },
  };
}
