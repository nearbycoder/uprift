import { HZ, type Simulation } from '../runtime.ts';
import { Controls, type Tuning } from '../abi.ts';

type Frame = ReturnType<Simulation['snapshot']> & { tuning: Tuning };
type Strip = { tick: number; snapshot: Frame; inputs: Partial<Controls>[] };

// A bounded input journal. Each second has a self-contained snapshot of the
// resident world, including deforming platforms and contact timers.
export class Journal {
  private strips: Strip[] = [];
  private total = 0;
  private capacity: number;
  constructor(seconds = 30) {
    this.capacity = seconds;
  }
  get length() {
    return this.total - (this.strips[0]?.tick ?? 0);
  }
  get duration() {
    return this.length / HZ;
  }
  // At a seek point the runner has already consumed the previous tick.
  // This is the input for the next step, including any active switch.
  controlsAt(seconds: number): Readonly<Partial<Controls>> {
    if (!this.length) return {};
    const tick = Math.max(0, Math.min(this.length - 1, Math.round(seconds * HZ)));
    return this.strips[Math.floor(tick / HZ)].inputs[tick % HZ];
  }
  rewind() {
    this.total = 0;
    this.strips = [];
  }
  append(sim: Simulation, input: Partial<Controls>) {
    if (this.total % HZ === 0) {
      const snapshot = { ...sim.snapshot(), tuning: { ...sim.params } };
      this.strips.push({ tick: this.total, snapshot, inputs: [] });
      if (this.strips.length > this.capacity) this.strips.shift();
    }
    this.strips.at(-1)!.inputs.push({ ...input });
    this.total++;
  }
  player(sim: Simulation, onTeleport: () => void, afterTick: () => void) {
    let at = -1;
    const seek = (seconds: number) => {
      const n = Math.max(0, Math.min(this.length, Math.round(seconds * HZ)));
      if (!this.length || n === at) return;
      if (n < at || at === -1 || n - at > HZ) {
        const offset = Math.floor(Math.max(0, n - 1) / HZ);
        const strip = this.strips[offset];
        sim.restore(strip.snapshot);
        Object.assign(sim.params, strip.snapshot.tuning);
        onTeleport();
        at = offset * HZ;
      }
      while (at < n) {
        const strip = this.strips[Math.floor(at / HZ)];
        // A snapshot also catches editor changes and non-input events.
        if (at > 0 && at % HZ === 0) {
          sim.restore(strip.snapshot);
          Object.assign(sim.params, strip.snapshot.tuning);
          onTeleport();
        }
        sim.tick(strip.inputs[at % HZ]);
        afterTick();
        at++;
      }
    };
    return { seek };
  }
}
