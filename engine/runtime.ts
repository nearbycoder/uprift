import { Body, Controls, Runner, Tuning, Posture, Limb, Trial } from './abi.ts';

export const HZ = 120;
export const STEP = 1 / HZ;
export type Obstacle = Pick<Body, 'x' | 'y' | 'z'> & Partial<Body>;
export type Point = { x: number; y: number; z: number };
export const body = (item: Obstacle, index: number): Body => ({
  ...Body,
  id: index + 1,
  ox: item.x,
  oy: item.y,
  oz: item.z,
  angle: item.yaw || 0,
  sin_y: Math.sin(item.yaw || 0),
  cos_y: Math.cos(item.yaw || 0),
  ...item,
});

interface Exports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?(): void;
  blood_alloc(size: number, align: number): number;
  up_forecast(
    player: number,
    controls: number,
    params: number,
    world: number,
    n: number,
    out: number,
    count: number,
  ): number;
  up_yard(world: number, n: number): number;
  up_chart(index: number, biome: number, seed: number, world: number, n: number): number;
  up_pose(runner: number, out: number, bones: number, n: number, world: number, count: number): void;
  up_style(
    runner: number,
    out: number,
    bones: number,
    n: number,
    identity: number,
    form: number,
    victory: number,
    display: number,
  ): void;
  up_ik(bones: number, n: number): void;
  up_contract(trial: number, zone: number, seed: number): void;
  up_measure(trial: number, runner: number, world: number, n: number): void;
  up_tick(runner: number, controls: number, tuning: number, world: number, n: number): void;
}

// Named, zero-copy access to the generated @repr(C) layouts. Initial allocation
// is one block, before any views are formed. The tick function never allocates.
type Layout = Record<string, number>;
type Slot<T> = { ptr: number; data: Float64Array; value: T };
function bind<T extends Layout>(layout: T) {
  const keys = Object.keys(layout);
  const stride = keys.length * 8;
  const descriptors: PropertyDescriptorMap = {};
  for (const [index, key] of keys.entries())
    descriptors[key] = {
      enumerable: true,
      get(this: { values: Float64Array }) {
        return this.values[index];
      },
      set(this: { values: Float64Array }, n: number) {
        this.values[index] = n;
      },
    };
  function at(buffer: ArrayBufferLike, ptr: number): Slot<T> {
    const data = new Float64Array(buffer, ptr, keys.length);
    const value = Object.defineProperties(
      Object.defineProperty({}, 'values', { value: data }),
      descriptors,
    ) as T;
    return { ptr, data, value };
  }
  return { keys, stride, at };
}

const trialLayout = bind(Trial),
  poseLayout = bind(Posture),
  limbLayout = bind(Limb);
const playerLayout = bind(Runner),
  inputLayout = bind(Controls),
  tuningLayout = bind(Tuning),
  bodyLayout = bind(Body);

const channels = [
  'x',
  'y',
  'z',
  'vx',
  'vy',
  'vz',
  'fx',
  'fz',
  'age',
  'time',
  'stride',
  'theta',
  'lean',
  'duck',
  'land_time',
  'speed',
  'balance',
  'trick_t',
  'reach',
] as const;
export class Simulation {
  private wasm: Exports;
  private points: Float64Array;
  private staging: Slot<Runner>;
  private task: Slot<Trial>;
  readonly trial: Trial;
  private pose: Slot<Posture>;
  private arms: Slot<Limb>[] = [];
  readonly limbs: Limb[] = [];
  private player: Slot<Runner>;
  private controls: Slot<Controls>;
  private tuning: Slot<Tuning>;
  private buffer: ArrayBufferLike;
  private start: number;
  private store: Slot<Body>[] = [];
  readonly runner: Runner;
  readonly input: Controls;
  readonly params: Tuning;
  readonly bodies: Body[] = [];
  readonly capacity: number;
  readonly previous: Runner = { ...Runner };
  readonly byId = new Map<number, Body>();
  private constructor(wasm: Exports, capacity: number) {
    this.wasm = wasm;
    this.capacity = capacity;
    wasm.__wasm_call_ctors?.();
    let ptr = wasm.blood_alloc(
      2048 +
        trialLayout.stride +
        2 * playerLayout.stride +
        poseLayout.stride +
        limbLayout.stride * 4 +
        inputLayout.stride +
        tuningLayout.stride +
        bodyLayout.stride * (capacity + 128),
      16,
    );
    if (!ptr) throw Error('Could not reserve simulation memory');
    this.buffer = wasm.memory.buffer;
    this.task = trialLayout.at(this.buffer, ptr);
    ptr += trialLayout.stride;
    this.trial = Object.assign(this.task.value, Trial);
    this.player = playerLayout.at(this.buffer, ptr);
    ptr += playerLayout.stride;
    this.controls = inputLayout.at(this.buffer, ptr);
    ptr += inputLayout.stride;
    this.tuning = tuningLayout.at(this.buffer, ptr);
    ptr += tuningLayout.stride;
    this.staging = playerLayout.at(this.buffer, ptr);
    ptr += playerLayout.stride;
    this.pose = poseLayout.at(this.buffer, ptr);
    ptr += poseLayout.stride;
    for (let j = 0; j < 4; j++) {
      const limb = limbLayout.at(this.buffer, ptr);
      ptr += limbLayout.stride;
      this.arms.push(limb);
      this.limbs.push(limb.value);
    }
    this.points = new Float64Array(this.buffer, ptr, 256);
    ptr += 2048;
    this.start = ptr;
    this.runner = Object.assign(this.player.value, Runner);
    this.input = Object.assign(this.controls.value, Controls);
    this.params = Object.assign(this.tuning.value, Tuning);
  }
  static async create(module: WebAssembly.Module, capacity = 1400) {
    const instance = await WebAssembly.instantiate(module, {});
    return new Simulation(instance.exports as unknown as Exports, capacity);
  }
  private slot(j: number): Slot<Body> {
    return (this.store[j] ??= bodyLayout.at(this.buffer, this.start + j * bodyLayout.stride));
  }
  contract(zone: number, seed: number) {
    this.wasm.up_contract(this.task.ptr, zone, seed);
  }
  measure() {
    this.wasm.up_measure(this.task.ptr, this.player.ptr, this.start, this.bodies.length);
  }
  sample(r: Runner, identity = 0, gait = 0, victory = -1, display = false) {
    if (r !== this.runner) Object.assign(this.staging.value, r);
    this.wasm.up_pose(
      r === this.runner ? this.player.ptr : this.staging.ptr,
      this.pose.ptr,
      this.arms[0].ptr,
      4,
      this.start,
      this.bodies.length,
    );
    this.wasm.up_style(
      r === this.runner ? this.player.ptr : this.staging.ptr,
      this.pose.ptr,
      this.arms[0].ptr,
      4,
      identity,
      gait,
      victory,
      +display,
    );
    return this.pose.value;
  }
  solve() {
    this.wasm.up_ik(this.arms[0].ptr, 4);
  }
  predict() {
    const n = this.wasm.up_forecast(
      this.player.ptr,
      this.controls.ptr,
      this.tuning.ptr,
      this.start,
      this.bodies.length,
      this.points.byteOffset,
      this.points.length,
    );
    return this.points.subarray(0, n * 4);
  }
  private authored(emit: (address: number) => number): Body[] {
    const start = this.start + this.capacity * bodyLayout.stride;
    const count = emit(start);
    if (count > 128) throw Error('Course generator exceeded its budget');
    return Array.from({ length: count }, (_, j) => ({ ...this.slot(this.capacity + j).value }));
  }
  courtyard() {
    return this.authored(ptr => this.wasm.up_yard(ptr, 128));
  }
  yard() {
    this.replace(this.courtyard());
  }
  chart(index: number, biome: number, seed: number) {
    return this.authored(ptr => this.wasm.up_chart(index, biome, seed, ptr, 128));
  }
  replace(items: Obstacle[]) {
    if (items.length > this.capacity) throw Error('Too many active obstacles');
    const copies = items.map(body);
    this.byId.clear();
    this.bodies.length = 0;
    for (const [j, ob] of copies.entries()) {
      if (ob.id <= 0 || this.byId.has(ob.id)) throw Error('Invalid obstacle id ' + ob.id);
      const value = Object.assign(this.slot(j).value, ob);
      this.bodies.push(value);
      this.byId.set(ob.id, value);
    }
  }
  spawn(point: Point, extra: Partial<Runner> = {}) {
    Object.assign(
      this.runner,
      Runner,
      { x: point.x, y: point.y, z: point.z, apex: point.y, high: point.y },
      extra,
    );
    Object.assign(this.previous, this.runner);
    Object.assign(this.input, Controls);
  }
  tick(input?: Partial<Controls>) {
    if (input) Object.assign(this.input, Controls, input);
    const prev = this.previous,
      r = this.runner;
    for (const key of channels) prev[key] = r[key];
    prev.mode = r.mode;
    prev.trick = r.trick;
    this.wasm.up_tick(this.player.ptr, this.controls.ptr, this.tuning.ptr, this.start, this.bodies.length);
    return r;
  }
  // Rendering between fixed ticks must interpolate the phase of the gait
  // with the centre of mass, including when a display runs above 120 Hz.
  interpolate(out: Runner, alpha: number) {
    const prev = this.previous,
      r = this.runner;
    Object.assign(out, r);
    if (alpha >= 1) return out;
    for (const key of channels) {
      if (prev.mode !== r.mode && key !== 'x' && key !== 'y' && key !== 'z' && key !== 'time') continue;
      if (
        (key === 'trick_t' && prev.trick !== r.trick) ||
        (key === 'land_time' && prev.land_time > r.land_time)
      )
        continue;
      out[key] = prev[key] + (r[key] - prev[key]) * alpha;
    }
    return out;
  }
  snapshot() {
    return { runner: { ...this.runner }, bodies: this.bodies.map(b => ({ ...b })) };
  }
  restore(data: ReturnType<Simulation['snapshot']>) {
    this.replace(data.bodies);
    this.spawn(data.runner, data.runner);
  }
}

export async function loadModule(url: string) {
  if (typeof WebAssembly === 'undefined') throw Error('This browser needs WebAssembly to run UPRIFT.');
  const response = await fetch(url);
  if (!response.ok) throw Error('Movement engine download failed. Check your connection and retry.');
  // Compile while downloading on hosts serving the WASM MIME type.
  if (
    WebAssembly.compileStreaming &&
    /^application\/wasm(?:;|$)/i.test(response.headers.get('content-type') || '')
  ) {
    return WebAssembly.compileStreaming(response);
  }
  return WebAssembly.compile(await response.arrayBuffer());
}

export class PhysicsClock {
  elapsed = 0;
  dropped = 0;
  advance(dt: number, step: () => void) {
    const bounded = Math.max(0, Math.min(dt, 0.125));
    this.dropped += Math.max(0, dt - bounded);
    this.elapsed += bounded;
    while (this.elapsed + 1e-10 >= STEP) {
      this.elapsed -= STEP;
      step();
    }
    return Math.max(0, this.elapsed / STEP);
  }
}
