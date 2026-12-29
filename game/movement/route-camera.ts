import { KIND, type Body } from '../../engine/abi.ts';
import { atFork, landmarkIndex } from '../../worlds/landmarks.ts';
import { shaftTarget } from '../../worlds/shaft.ts';
import type { Run } from '../session.ts';

// Once the launch roof is out of reach, Align should help with a recovery.
// Estimate where the current velocity crosses each lower deck and favour
// reachable landing space over the highest nearby platform.
function lowerLanding(run: Run) {
  const r = run.sim.runner,
    g = Math.max(1, run.sim.params.gravity);
  let score = Infinity,
    landing: Body | undefined;
  for (const b of run.sim.bodies) {
    const drop = r.y - b.y;
    if (
      b.off ||
      drop < 0.4 ||
      drop > 24 ||
      Math.min(b.w, b.d) < 0.6 ||
      (b.kind >= KIND.BAR && b.kind <= KIND.PIPE) ||
      b.kind === KIND.FAN ||
      b.kind === KIND.WALL
    )
      continue;
    const t = (r.vy + Math.sqrt(r.vy * r.vy + 2 * g * drop)) / g;
    const x = b.x - r.x - r.vx * t,
      z = b.z - r.z - r.vz * t;
    const gap = Math.hypot(
      Math.max(0, Math.abs(x * b.cos_y - z * b.sin_y) - b.w / 2),
      Math.max(0, Math.abs(z * b.cos_y + x * b.sin_y) - b.d / 2),
    );
    const miss = gap - Math.min(0.5 * run.sim.params.air_control * t * t, t * 7);
    if (miss > run.sim.params.reach_out) continue;
    const cost = Math.max(0, miss) * 4 + gap + drop * 0.12;
    if (cost < score) {
      score = cost;
      landing = b;
    }
  }
  return landing;
}

export function nextRoof(run: Run, yaw?: number): Body | undefined {
  const s = run.sim,
    r = s.runner;
  const contact = r.ground || r.grabbed;
  // Resolve by id. Streaming can reassign a body's memory to a different roof.
  const parent = s.byId.get(contact || run.takeoffSupport);
  if (!contact && r.vy < -8 && (!parent || r.y < parent.y - 1.6)) {
    return lowerLanding(run);
  }
  if (
    parent?.route === 6 &&
    parent.tag === 5 &&
    (run.custom || !run.profile.seals.includes(landmarkIndex(parent.zone)))
  ) {
    const ladder = s.bodies.find(b => b.zone === parent.zone && b.route === 6 && b.kind === KIND.LADDER);
    if (ladder) return ladder;
  }
  if (parent?.route === 6 || parent?.route === 5) {
    const branch = run.stream.next(parent);
    if (branch) return branch;
  }
  if (parent?.route === 0 && parent.tag > 0) {
    const fork = atFork(s.bodies, parent, yaw);
    if (fork) return fork;
    if (!run.custom) return run.stream.next(parent);
  }
  if (run.custom) {
    const next =
      parent && parent.tag > 0
        ? s.bodies.find(b => !b.off && b.tag === parent.tag + 1 && b.route === parent.route)
        : undefined;
    return next ?? s.bodies.find(b => b.kind === KIND.GOAL);
  }
  if (parent) {
    const branch = shaftTarget(s, parent, yaw);
    if (branch) return branch;
  }
  let best = Infinity,
    goal;
  for (const b of s.bodies) {
    if (b.off || b.route !== 0 || b.tag <= 0 || b.y < r.y - 0.74 || b.id === r.ground) continue;
    const score = Math.hypot(b.x - r.x, (b.y - r.y) * 2, b.z - r.z) + (b.y <= r.y ? 1.35 : 0);
    if (score < best) {
      best = score;
      goal = b;
    }
  }
  return goal;
}

// An explicit Align may span a jump. Optional assisted turns only run on
// the deck where they started. Looking around always returns full control.
export class RouteCamera {
  private support = 0;
  private freeLook = 0;
  private turn?: { start: number; delta: number; time: number; duration: number; support: number };
  reset() {
    this.support = 0;
    this.freeLook = 0;
    this.turn = undefined;
  }
  private start(yaw: number, x: number, z: number, support = 0) {
    if (Math.hypot(x, z) < 0.7) return;
    const angle = Math.atan2(x, -z) - yaw;
    const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
    const size = Math.abs(delta);
    if (support && (size < 0.29 || size > 2.05)) return;
    this.turn = {
      start: yaw,
      delta,
      time: 0,
      duration: support ? 0.22 + size * 0.15 : 0.115 + size * 0.102,
      support,
    };
  }
  align(run: Run, yaw: number) {
    const b = nextRoof(run, yaw),
      r = run.sim.runner;
    if (b) this.start(yaw, b.x - r.x, b.z - r.z);
  }
  frame(run: Run, yaw: number, dt: number, looking: boolean) {
    const id = run.sim.runner.ground;
    const newLanding = id && this.support && id !== this.support;
    if (id) this.support = id;
    const follow = run.profile.settings.followTurns && run.options.assist;
    if (looking) {
      this.turn = undefined;
      this.freeLook = 1.05;
      return yaw;
    }
    this.freeLook = Math.max(0, this.freeLook - dt);
    if (this.turn?.support && (!follow || id !== this.turn.support)) this.turn = undefined;
    if (newLanding && follow && !this.turn && !this.freeLook) {
      const here = run.sim.byId.get(id);
      if (here && here.tag > 0) {
        const b = nextRoof(run, yaw);
        if (b) this.start(yaw, b.x - here.x, b.z - here.z, id);
      }
    }
    const turn = this.turn;
    if (!turn) return yaw;
    const u = Math.min(1, (turn.time += dt) / turn.duration);
    if (u === 1) this.turn = undefined;
    return turn.start + turn.delta * u * u * (3 - 2 * u);
  }
}
