import { anchor } from './atlas.ts';
import type { Simulation } from '../engine/runtime.ts';
import { KIND, type Body } from '../engine/abi.ts';

export type Shortcut = 'archive' | 'lift';

// The district grammar can emit a different number of walls, ladders and
// recovery shelves before the central route. Identify its pieces by route
// and purpose, never by the absolute index of a recycled collision slot.
export function shaft(sim: Simulation, zone: number) {
  const [beam, pole, key, bridge, rotor, lift, spar] = sim.bodies.filter(
    b => b.zone === zone && b.route === 2,
  );
  const [archive, , wing, bar, shelf, exit] = sim.bodies.filter(b => b.zone === zone && b.route === 3);
  return {
    beam,
    pole,
    key,
    bridge,
    rotor,
    lift,
    spar,
    archive,
    wing,
    bar,
    shelf,
    exit,
    street: sim.byId.get(zone * 100 + 10)!,
    relay: sim.byId.get(zone * 100 + 20)!,
  };
}

// Offer the branch the player is looking towards. Facing straight down the
// approach leaves both lines open, with the lift as the conservative choice.
export function shaftTarget(sim: Simulation, support: Body, yaw?: number) {
  if (support.zone <= 0 || (support.route !== 2 && support.route !== 3)) return;
  const a = shaft(sim, support.zone);
  if (support === a.rotor) {
    if (yaw === undefined) return sim.trial.objective === 5 ? a.archive : a.lift;
    const across = (b: Body) => Math.sin(yaw) * (b.x - support.x) - Math.cos(yaw) * (b.z - support.z);
    const diff = across(a.archive) - across(a.lift);
    return diff > 1.5 || (diff >= -1.5 && sim.trial.objective === 5) ? a.archive : a.lift;
  }
  const path =
    support.route === 3
      ? [a.archive, a.wing, a.bar, a.shelf, a.exit, a.relay]
      : [a.beam, a.pole, a.key, a.bridge, a.rotor, a.lift, a.spar, a.street];
  const index = path.indexOf(support);
  if (index >= 0) return path[index + 1];
}

export function shaftTip(tile: Body): ['walk' | 'jump' | 'grip' | 'align', string] | undefined {
  if (tile.zone <= 0 || (tile.route !== 2 && tile.route !== 3)) return;
  switch (tile.kind) {
    case KIND.ARCHIVE:
      return ['jump', 'Jump straight up, then steer to the wing'];
    case KIND.KEY:
      return ['jump', 'Wait for the amber bridge to rise'];
    case KIND.BRIDGE:
      return ['grip', 'Catch the turning blades'];
    case KIND.TURBINE:
      return ['align', 'Look toward the lift or the pink updraft'];
    case KIND.CRANE:
      return ['walk', 'Aim for the narrow beam'];
    case KIND.BEAM:
      return tile.y - anchor(tile.zone - 1).y < 5
        ? ['grip', 'Hold Grab and Slow to climb']
        : ['jump', 'Rejoin the marked rooftops'];
    case KIND.WING:
      return ['grip', 'Catch the bar, then jump forward'];
    case KIND.DECK:
      return ['grip', 'Grab the pipe before the deck falls'];
  }
}
