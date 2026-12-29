import { type Simulation } from '../../engine/runtime.ts';
import { KIND, type Controls } from '../../engine/abi.ts';
import { type Stream } from '../../worlds/stream.ts';
import { jetstream, layer } from '../../worlds/atlas.ts';

// A local branch of a recording. It has no profile, Run, clock for records,
// event sinks or public score service. Keep the exact platform phases,
// inherited velocity and buffered actions from the selected instant.
export class Rehearsal {
  private sim: Simulation;
  private stream?: Stream;
  private origin: ReturnType<Simulation['snapshot']>;
  private initialKey: number;
  private unlocked: number;
  private weather: number;
  readonly assist: boolean;
  waiting = true;
  constructor(
    sim: Simulation,
    stream: Stream | undefined,
    recorded: Readonly<Partial<Controls>>,
    weather = 0,
  ) {
    this.sim = sim;
    this.stream = stream;
    this.origin = sim.snapshot();
    this.weather = weather;
    this.assist = recorded.assist !== 0;
    const support = sim.byId.get(sim.runner.ground);
    this.initialKey = this.unlocked = support?.kind === KIND.KEY ? support.tag : (recorded.unlocked ?? 0);
  }
  restore() {
    this.sim.restore(this.origin);
    this.stream?.sync();
    this.unlocked = this.initialKey;
    this.waiting = true;
  }
  step(m: Partial<Controls>) {
    if (this.waiting) {
      if (!m.x && !m.z && !m.grip && !m.jump && !m.trick && !m.duck && !m.dive) return false;
      this.waiting = false;
    }
    const s = this.sim,
      r = s.runner;
    const wind = jetstream(this.stream?.zone(layer(r.y)) ?? 0, r.time, this.weather);
    s.tick({ ...m, ...wind, assist: +this.assist, unlocked: this.unlocked });
    const changed = this.stream?.load(r.y) ?? false;
    const b = s.byId.get(r.ground);
    if (b?.kind === KIND.KEY) this.unlocked = b.tag;
    if (r.y < -16) {
      this.restore();
      return true;
    }
    return changed;
  }
}
