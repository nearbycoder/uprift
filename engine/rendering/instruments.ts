import * as T from 'three/webgpu';
import type { Simulation } from '../runtime.ts';
import { type Body, STATE, MOVE } from '../abi.ts';

const point = new T.Vector3();
const labels = (record: object) => Object.keys(record).map(k => k.replaceAll('_', ' '));
const stateLabel = labels(STATE),
  moveLabel = labels(MOVE);
const corners = [
  [-1, 0, -1],
  [1, 0, -1],
  [1, 0, 1],
  [-1, 0, 1],
  [-1, -1, -1],
  [1, -1, -1],
  [1, -1, 1],
  [-1, -1, 1],
];
const edges = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 0],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 4],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
];
const fmt = (n: number) => n.toFixed(2);
export class Instruments {
  private overlay = document.createElement('canvas');
  private brush = this.overlay.getContext('2d')!;
  private line = new Float64Array(0);
  private at = -1;
  private camera!: T.Camera;
  private w = 1;
  private h = 1;
  private frames = 0;
  private sum = 0;
  private simTime = 0;
  private ticks = 0;
  fps = 0;
  cost = 0;
  debug = false;
  training = false;
  constructor(parent: HTMLElement) {
    this.overlay.id = 'instruments';
    parent.append(this.overlay);
  }
  meter(dt: number, cost: number, ticks: number) {
    this.sum += dt;
    this.frames++;
    this.simTime += cost;
    this.ticks += ticks;
    if (this.sum > 0.55) {
      this.fps = Math.round(this.frames / this.sum);
      this.cost = this.simTime / Math.max(1, this.ticks);
      this.frames = this.sum = this.simTime = this.ticks = 0;
    }
  }
  private project(x: number, y: number, z: number) {
    point.set(x, y, z).project(this.camera);
    if (point.z >= 1 || point.z <= -1 || Math.abs(point.x) > 4 || Math.abs(point.y) > 4) return;
    return { x: (point.x + 1) * this.w * 0.5, y: (1 - point.y) * this.h * 0.5 };
  }
  private box(b: Body, color: string) {
    const c = this.brush;
    const verts = corners.map(([u, j, v]) => {
      const x = u * b.w * 0.5,
        z = v * b.d * 0.5;
      return this.project(
        b.x + x * b.cos_y + z * b.sin_y,
        b.y + j * b.h + b.slope_x * x + b.slope_z * z,
        b.z + z * b.cos_y - x * b.sin_y,
      );
    });
    c.strokeStyle = color;
    c.beginPath();
    for (const [a, z] of edges) {
      const p = verts[a],
        q = verts[z];
      if (!p || !q) continue;
      c.moveTo(p.x, p.y);
      c.lineTo(q.x, q.y);
    }
    c.stroke();
  }
  draw(sim: Simulation, camera: T.Camera, renderer: T.WebGPURenderer, backend: string) {
    const canvas = this.overlay,
      c = this.brush;
    canvas.hidden = !this.debug && (!this.training || (!!sim.runner.ground && sim.runner.speed < 0.2));
    if (canvas.hidden) this.at = -1;
    if (canvas.hidden) return;
    this.camera = camera;
    this.w = canvas.clientWidth;
    this.h = canvas.clientHeight;
    if (canvas.width !== this.w || canvas.height !== this.h) {
      canvas.width = this.w;
      canvas.height = this.h;
    }
    const w = this.w,
      h = this.h,
      r = sim.runner;
    c.clearRect(0, 0, w, h);
    if (this.at > r.time || r.time - this.at > 0.082) {
      this.line = new Float64Array(sim.predict());
      this.at = r.time;
    }
    const landed = this.line.at(-1);
    if (this.debug) {
      c.lineWidth = 1.1;
      for (const b of sim.bodies) {
        if (Math.hypot(b.x - r.x, b.y - r.y, b.z - r.z) > 21 || b.off) continue;
        this.box(
          b,
          b.id === r.target
            ? '#ff9814'
            : b.id === landed
              ? '#e2fe52'
              : b.id === r.ground
                ? '#2effb7'
                : '#60d9ff98',
        );
      }
      c.lineWidth = 1.7;
      this.box(
        {
          ...sim.bodies[0],
          x: r.x,
          y: r.y + r.height,
          z: r.z,
          h: r.height,
          w: sim.params.radius * 2,
          d: sim.params.radius * 2,
          cos_y: 1,
          sin_y: 0,
          slope_x: 0,
          slope_z: 0,
        },
        '#ff5f57',
      );
      const rows = [
        backend + '   ' + this.fps + ' fps   ' + fmt(this.cost) + ' ms/tick',
        renderer.info.render.drawCalls +
          ' draws   ' +
          renderer.info.render.triangles.toLocaleString('en-US') +
          ' tris',
        sim.bodies.length + ' bodies   ' + fmt(r.time) + ' s',
        'State    ' + stateLabel[r.mode] + '   ' + fmt(r.age) + ' s',
        'Move     ' + moveLabel[r.event],
        'Eligible ' + (r.cue ? moveLabel[r.cue] : '—') + '   #' + r.target,
        'Contact  ' + r.ground + ' / ' + r.grabbed + '   gap ' + fmt(r.feet),
        'XYZ      ' + [r.x, r.y, r.z].map(fmt).join(' '),
        'Velocity ' + [r.vx, r.vy, r.vz].map(fmt).join(' '),
        'Coyote   ' + fmt(r.grace) + '  buffer ' + fmt(r.buffer),
        'Flow     ' + fmt(r.flow) + '  chain ' + r.chain,
        'Forecast ' + (landed ? '#' + landed : 'open air'),
      ];
      c.fillStyle = '#0b1926df';
      c.fillRect(16, h * 0.22, 286, rows.length * 18 + 22);
      c.font = '12px monospace';
      rows.forEach((row, index) => {
        c.fillStyle = index === 5 ? '#ffd36d' : '#ecf6ff';
        c.fillText(row, 30, h * 0.22 + 22 + index * 18);
      });
    }
    const cue = landed ? '#ebff3e' : '#ff9047';
    c.lineWidth = 1.15;
    for (let k = 0; k < this.line.length; k += 4) {
      const a = this.project(this.line[k], this.line[k + 1] + 0.095, this.line[k + 2]);
      if (!a) continue;
      const last = k + 4 === this.line.length;
      if (!last && !this.debug && (k % 8 !== 0 || k === 0)) continue;
      const radius = last ? 5.5 : this.debug ? 3 : 2;
      c.globalAlpha = last || this.debug ? 1 : 0.8;
      c.beginPath();
      c.arc(a.x, a.y, radius, 0, Math.PI * 2);
      c.fillStyle = cue;
      c.strokeStyle = '#112b40d0';
      c.fill();
      c.stroke();
      if (last) {
        c.beginPath();
        c.arc(a.x, a.y, 10, 0, Math.PI * 2);
        c.strokeStyle = cue;
        c.stroke();
      }
      c.globalAlpha = 1;
    }
  }
}
