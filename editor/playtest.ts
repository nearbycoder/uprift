import { KIND, type Body } from '../engine/abi.ts';
import { HZ, type Simulation } from '../engine/runtime.ts';
import { yardLine } from '../game/movement/yard-line.ts';
import { pilot } from './pilot.ts';
import { survey, type Route } from './route.ts';

// Prefer the builder's markers. On an unmarked route choose a chain of
// estimated jumps that penalises high-risk gaps. The graph is only advice.
// A pass requires a real landing reached through the Blood controller.
function line(route: Route) {
  const { start, nodes, edges } = survey(route);
  if (!start) throw Error('Place the start on a solid roof to test it.');
  const goals = nodes.filter(b => b.kind === KIND.GOAL);
  if (!goals.length) throw Error('Add a goal to test the whole route.');
  const markers = nodes
    .filter(b => b.route === 0 && b.tag > 0 && b.id !== start.id)
    .sort((a, b) => a.tag - b.tag);
  const final = markers.findIndex(b => b.kind === KIND.GOAL);
  if (final > 0) return [start, ...markers.slice(0, final + 1)];
  const paths = new Map<number, Body[]>([[start.id, [start]]]);
  const costs = new Map<number, number>([[start.id, 0]]);
  const open = new Set([start.id]);
  const lookup = new Map(nodes.map(n => [n.id, n]));
  const neighbours = new Map<number, typeof edges>();
  for (const edge of edges) {
    const group = neighbours.get(edge.from) ?? [];
    group.push(edge);
    neighbours.set(edge.from, group);
  }
  while (open.size) {
    const from = [...open].reduce((best, j) => (costs.get(j)! < costs.get(best)! ? j : best));
    open.delete(from);
    const path = paths.get(from)!;
    if (lookup.get(from)!.kind === KIND.GOAL) return path;
    for (const edge of neighbours.get(from) ?? []) {
      const weight =
        1 + edge.span ** 2 * 0.21 + Math.abs(edge.rise) * 0.38 + (edge.difficulty === 'Expert' ? 6 : 0);
      const cost = costs.get(from)! + weight;
      if (cost >= (costs.get(edge.to) ?? Infinity)) continue;
      costs.set(edge.to, cost);
      paths.set(edge.to, [...path, lookup.get(edge.to)!]);
      open.add(edge.to);
    }
  }
  // A manual combo or swing may work even if no edge was estimated.
  return [start, ...markers.filter(b => b.kind !== KIND.GOAL), goals[0]];
}
export class Playtest {
  readonly sim: Simulation;
  readonly targets: number[];
  private reference?: ReturnType<typeof yardLine>;
  private next = 1;
  private age = 0;
  private ticks = 0;
  private key = 0;
  readonly path: number[][] = [];
  done = false;
  passed = false;
  get seconds() {
    return this.ticks / HZ;
  }
  get aim() {
    return this.targets[this.next];
  }
  get status() {
    if (this.passed) return 'Goal reached in ' + this.seconds.toFixed(2) + ' s without a reset.';
    if (this.done) return 'Pilot missed #' + this.aim + '. Try another line or run it manually.';
    return 'Testing landing #' + this.aim + ' · ' + this.seconds.toFixed(1) + ' s';
  }
  constructor(sim: Simulation, route: Route) {
    this.sim = sim;
    const plan = line(route);
    this.targets = plan.map(b => b.id);
    sim.replace(route.items);
    const { start } = route;
    sim.spawn(start, { fx: Math.sin(start.yaw), fz: -Math.cos(start.yaw) });
    sim.tick({});
    if (plan.length === 14 && plan[1].id === 3 && plan[13].id === 19 && sim.byId.get(9)?.kind === KIND.BAR)
      this.reference = yardLine(sim);
    this.path.push([start.x, start.y + 0.09, start.z]);
    if (this.targets.length < 2)
      this.done = this.passed = sim.byId.get(sim.runner.ground)?.kind === KIND.GOAL;
  }
  step() {
    if (this.done) return;
    const s = this.sim,
      r = s.runner,
      b = s.byId.get(this.aim);
    if (!b) {
      this.done = true;
      return;
    }
    const controls = this.reference ? this.reference() : pilot(s, b, 2 - this.age);
    s.tick({ ...controls, unlocked: this.key, assist: 1 });
    this.age++;
    this.ticks++;
    if (this.ticks % 4 === 0) this.path.push([r.x, r.y + 0.09, r.z]);
    const tile = s.byId.get(r.ground);
    if (tile?.kind === KIND.KEY) this.key = tile.tag;
    if (tile?.kind === KIND.GOAL) {
      this.done = this.passed = true;
      return;
    }
    if (r.ground === this.aim) {
      this.next++;
      this.age = 0;
    }
    if (this.age > 4.5 * HZ || r.y < Math.min(-16, b.y - 11) || this.next >= this.targets.length)
      this.done = true;
  }
}
