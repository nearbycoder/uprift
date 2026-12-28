import * as T from 'three/webgpu';
import type { Simulation } from '../runtime.ts';
import type { Athlete } from '../animation/rig.ts';
import type { Input } from '../input/controls.ts';
import { MOVE } from '../abi.ts';

const { cos, sin, exp, atan2, max, min, PI } = Math;
const { clamp, lerp } = T.MathUtils;
const frame = {
  full: [2.224, 0.909, 0.44, 0.064],
  cut: [0.617, 1.529, 0.81, 0.06],
  specs: [0.523, 1.52, 0.25, 0.024],
  hat: [0.596, 1.535, 0.46, 0.077],
  lens: [0.544, 1.515, 1.115, 0.005],
  shell: [1.216, 1.156, 0.57, 0.04],
  shirt: [0.804, 1.209, 0.26, 0.029],
  kit: [1.592, 1.088, 0.5, 0.012],
  cargo: [1.22, 0.574, -0.777, 0.103],
  shoes: [0.561, 0.186, 1.086, 0.27],
  gloves: [0.87, 1.051, 0.93, 0.05],
  bag: [0.989, 1.21, PI - 0.47, 0.055],
  trail: [1.5, 1.24, PI + 0.95, 0.13],
  gait: [2.123, 0.884, -1.153, 0.054],
  pose: [2.378, 1.027, 0.53, 0.029],
};
type Group = keyof typeof frame;
const alias: Record<string, Group> = {
  cap: 'hat',
  stripe: 'shell',
  pack: 'bag',
  hair: 'cut',
  badge: 'bag',
  pose: 'pose',
};
const background = 0xb8cfde;
function mat() {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 1024;
  const ctx = sheet.getContext('2d')!;
  for (let j = 0; j < 2; j++) {
    const g = ctx.createRadialGradient(512, 512, 0, 512, 512, j === 0 ? 390 : 153);
    g.addColorStop(0, '#1c3459' + (j === 0 ? '52' : '82'));
    g.addColorStop(1, '#1c345900');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
  }
  ctx.translate(512, 512);
  ctx.strokeStyle = '#33485b48';
  for (const radius of [376, 416]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, PI * 2);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (let i = 0; i < 96; i++) {
    ctx.rotate(PI / 48);
    ctx.fillStyle = i % 8 === 0 ? '#fd602f' : '#26314667';
    ctx.fillRect(-1.7, 385, 3.4, i % 8 === 0 ? 22 : 9);
  }
  const texture = new T.CanvasTexture(sheet);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  const field = new T.Mesh(
    new T.PlaneGeometry(1.974, 1.974),
    new T.MeshBasicMaterial({ transparent: true, map: texture, depthWrite: false }),
  );
  field.rotation.x = -PI / 2;
  field.position.y = -0.008;
  return field;
}

// The dressing room borrows the very same skinned mesh, clothing, cloth
// simulation and IK as the run. The saved world and chase camera stay put.
export class Portrait {
  readonly scene = new T.Scene();
  readonly cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.03, 24);
  private key = new T.DirectionalLight(0xffe3bf, 2.29);
  private rim = new T.DirectionalLight(0xe5f5ff, 3.21);
  private target = frame.full.slice();
  private current = frame.full.slice();
  private zoom = 1;
  private age = 0;
  private ground = mat();
  private floor = new T.Mesh(
    new T.PlaneGeometry(40, 40),
    new T.MeshStandardMaterial({ color: background, roughness: 1 }),
  );
  private renderer: T.WebGPURenderer;
  constructor(renderer: T.WebGPURenderer) {
    this.renderer = renderer;
    this.scene.background = new T.Color(background);
    this.scene.fog = new T.Fog(background, 6.7, 9.7);
    const skylight = new T.HemisphereLight(0xe8f5ff, 0xb7c5e2, 1.84);
    this.key.target.position.y = 0.92;
    this.rim.target.position.y = 1.1;
    this.key.castShadow = renderer.shadowMap.enabled;
    Object.assign(this.key.shadow.camera, {
      left: -1.7,
      right: 1.7,
      bottom: -1.7,
      top: 1.7,
      near: 0.25,
      far: 12,
    });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.shadow.mapSize.setScalar(1024);
    this.key.shadow.normalBias = 0.0034;
    this.key.shadow.bias = -0.00037;
    this.key.shadow.radius = 2.71;
    this.floor.rotation.x = -PI / 2;
    this.floor.position.y = -0.009;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor, this.ground, skylight, this.key, this.key.target, this.rim, this.rim.target);
  }
  focus(slot = 'full', cut = false) {
    const shot = alias[slot] ?? (slot as Group);
    const [size, y, yaw, tilt] = frame[shot] ?? frame.full;
    const delta = yaw - this.current[2];
    this.target = [size, y, this.current[2] + atan2(sin(delta), cos(delta)), tilt];
    this.zoom = 1;
    if (cut) {
      this.age = 0;
      this.current = this.target.slice();
    }
  }
  flip() {
    this.target[2] += PI;
  }
  magnify(by: number) {
    this.zoom = clamp(this.zoom * by, 0.362, 1.62);
  }
  draw(sim: Simulation, athlete: Athlete, drawer: HTMLElement, input: Input, slot: string, dt: number) {
    const canvas = this.renderer.domElement as HTMLCanvasElement;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const narrow = w <= 570;
    const left = narrow ? 0 : drawer.offsetWidth,
      bottom = narrow ? drawer.offsetHeight : 0;
    const available = max(1, h - bottom),
      wide = max(1, w - left);
    this.age += dt;
    if (input.wheel) this.magnify(exp(clamp(input.wheel, -290, 290) * 0.0015));
    const aim = this.target;
    aim[2] -= input.lookX * 0.008;
    aim[3] = clamp(aim[3] + input.lookY * 0.0026, -0.414, 0.664);
    const last = this.current;
    for (let i = 0; i < last.length; i++) {
      const base = aim[i] * (i === 0 ? this.zoom : 1);
      last[i] = lerp(last[i], base, 1 - exp(-dt * (i === 2 ? 15 : 10)));
    }
    const [size, y, yaw, tilt] = last;
    const f = max(size, 0.389) * max(1 / available, (slot === 'pose' ? 0.883 : 0.689) / wide);
    const c = this.cam;
    c.left = -(w + left) * 0.5 * f;
    c.right = (w - left) * 0.5 * f;
    c.bottom = -(h + bottom) * 0.5 * f;
    c.top = (h - bottom) * 0.5 * f;
    c.position.set(5.6 * sin(yaw) * cos(tilt), y + 5.6 * sin(tilt), -5.6 * cos(yaw) * cos(tilt));
    c.lookAt(0, y, 0);
    c.updateProjectionMatrix();
    this.key.position.set(4 * sin(yaw + 0.81), 5.12, -4 * cos(yaw + 0.81));
    this.rim.position.set(-4.7 * sin(yaw + 0.9), 3.18, 4.7 * cos(yaw + 0.9));
    const r = sim.runner;
    r.time = this.age;
    r.land_time = 1;
    const running = slot === 'gait';
    r.speed = running ? 8.75 : 0;
    r.vz = -r.speed;
    r.action = running ? MOVE.SPRINT : 0;
    r.stride = running ? this.age * 11.1 : 0;
    const parent = athlete.root.parent;
    this.scene.add(athlete.root);
    athlete.root.visible = true;
    athlete.animate(sim, r, dt, slot === 'pose', true);
    this.renderer.render(this.scene, c);
    if (parent) parent.add(athlete.root);
  }
  dispose() {
    this.ground.material.map?.dispose();
    this.ground.material.dispose();
    this.ground.geometry.dispose();
    this.floor.material.dispose();
    this.floor.geometry.dispose();
    this.key.shadow.dispose();
    this.scene.clear();
  }
}
