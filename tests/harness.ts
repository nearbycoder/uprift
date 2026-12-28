import { readFileSync } from 'node:fs';
import { Simulation, type Obstacle } from '../engine/runtime.ts';
import { MOVE, type Controls } from '../engine/abi.ts';
export const module = new WebAssembly.Module(readFileSync(new URL('../public/uprift.wasm', import.meta.url)));
export const floor = { x: 0, y: 0, z: 0, w: 100, d: 100, h: 2 };
export const forward = { z: -1, forward: 1 };
export const sprint = { ...forward, sprint: 1 };
export const eventName = (n: number) => Object.keys(MOVE).find(k => MOVE[k as keyof typeof MOVE] === n);
export async function lab(bodies: Obstacle[] = [floor]) {
  const game = await Simulation.create(module);
  game.replace(bodies);
  game.spawn({ x: 0, y: 0, z: 0 });
  game.tick({});
  return game;
}
export function run(
  s: Simulation,
  n: number,
  input: Partial<Controls> | ((j: number) => Partial<Controls>),
  trace = false,
) {
  const log: number[] = [];
  for (let j = 0; j < n; j++) {
    const e = s.runner.serial;
    const r = s.tick(typeof input === 'function' ? input(j) : input);
    if (r.serial !== e) {
      if (trace)
        console.log(
          j,
          eventName(r.event),
          r.mode,
          '@',
          ...[r.x, r.y, r.z, r.speed, r.vy, r.flow].map(n => n.toFixed(2)),
        );
      log.push(r.event);
    }
  }
  return log;
}
