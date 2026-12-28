import * as T from 'three/webgpu';
import { isSolid, v } from './batch.ts';
import { STATE, type Body, type Runner } from '../abi.ts';
import type { Input } from '../input/controls.ts';

const { min, max, abs, cos, sin, exp } = Math;
const { lerp, clamp } = T.MathUtils;
const focus = v(0, 0, 0),
  offset = v(0, 0, 0),
  look = v(0, 0, 0);
import { type CameraSettings } from './settings.ts';
export { cameraDefaults, type CameraSettings } from './settings.ts';

// Ray versus inflated box in each obstacle's own coordinates. Parameter t
// runs from the player's shoulder (0) to the ideal camera location (1).
function boom(origin: T.Vector3, delta: T.Vector3, bodies: Body[]) {
  let nearest = 1;
  for (const b of bodies) {
    if (!isSolid(b) || b.y < origin.y + min(0, delta.y) - 1 || b.y - b.h > origin.y + max(0, delta.y) + 1)
      continue;
    const dx = origin.x - b.x,
      dz = origin.z - b.z,
      c = b.cos_y,
      s = b.sin_y;
    const x = c * dx - s * dz,
      z = s * dx + c * dz,
      y = origin.y - b.y + b.h / 2 - x * b.slope_x - z * b.slope_z;
    const vx = delta.x * c - delta.z * s,
      vz = delta.x * s + delta.z * c,
      vy = delta.y - vx * b.slope_x - vz * b.slope_z;
    let near = 0,
      far = nearest;
    for (let j = 0; j < 3; j++) {
      const a = j === 0 ? x : j === 1 ? y : z,
        h = (j === 0 ? b.w : j === 1 ? b.h : b.d) * 0.5 + 0.14;
      const speed = j === 0 ? vx : j === 1 ? vy : vz;
      if (abs(speed) < 1e-5) {
        if (abs(a) > h) {
          far = -1;
          break;
        }
        continue;
      }
      const t0 = (-h - a) / speed,
        t1 = (h - a) / speed;
      near = max(near, min(t0, t1));
      far = min(far, max(t0, t1));
      if (near > far) break;
    }
    if (near < far && near > 0.005) nearest = near;
  }
  return nearest;
}

export class Chase {
  camera = new T.PerspectiveCamera(64, 1, 0.043, 750);
  yaw = 0;
  pitch = 0.205;
  range = 1;
  base = v(0, 0, 0);
  private first = true;
  private wall = 0;
  private fall = 0;
  private shoulder = 0;
  bookmark() {
    const { yaw, pitch, range, wall, fall, shoulder, first } = this;
    const base = this.base.clone(),
      fov = this.camera.fov;
    return () => {
      Object.assign(this, { yaw, pitch, range, wall, fall, shoulder, first });
      this.base.copy(base);
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    };
  }
  private settings: CameraSettings;
  constructor(settings: CameraSettings) {
    this.settings = settings;
  }
  reset(yaw = 0) {
    this.yaw = yaw;
    this.pitch = 0.205;
    this.first = true;
  }
  rotate(input: Input) {
    const k = (input.device === 'keyboard' ? this.settings.sensitivity : 1) * 0.0025;
    if (input.wheel)
      this.settings.distance = clamp(
        this.settings.distance * Math.exp(clamp(input.wheel, -300, 300) * 0.00084),
        2.5,
        8,
      );
    this.yaw += input.lookX * k;
    this.pitch = clamp(this.pitch + input.lookY * k * (this.settings.invert ? -1 : 1), -1.19, 1.34);
  }
  frame(r: Runner, bodies: Body[], dt: number) {
    const c = this.camera,
      p = this.settings;
    const air = r.mode === STATE.AIR,
      fp = p.firstPerson;
    const follow = 1 - exp(-dt * (air ? 14 : 24));
    const lead = fp ? 0 : min(0.16, r.speed * 0.009);
    const climb = r.mode === STATE.CLIMB || r.mode === STATE.HANG || r.mode === STATE.WALL;
    const dropping = (this.fall = lerp(
      this.fall,
      clamp((-r.vy - 10) / 21, 0, 1),
      this.first ? 1 : 1 - exp(-dt * 8.5),
    ));
    const wall = (this.wall = lerp(this.wall, +climb, this.first ? 1 : 1 - exp(-dt * 13.5)));
    const height = fp ? 1.556 - 0.59 * r.duck : climb ? 1.43 : 1.46 - 0.33 * r.duck;
    focus.set(r.x + r.vx * lead, r.y + height + clamp(r.vy * 0.035, -0.43, 0.37), r.z + r.vz * lead);
    this.base.lerp(focus, this.first || fp ? 1 : follow);
    const pitch = this.pitch + (fp ? 0 : dropping * 0.37 - 0.134 * wall);
    const sa = sin(this.yaw),
      ca = cos(this.yaw),
      cp = cos(pitch);
    look.set(sa * cp, -sin(pitch), -ca * cp);
    const shoulder = (this.shoulder = lerp(
      this.shoulder,
      p.side * (fp ? 0 : p.shoulder + wall * 0.287),
      this.first || fp ? 1 : 1 - exp(-dt * 16),
    ));
    focus.copy(this.base);
    focus.x += ca * shoulder;
    focus.z += sa * shoulder;
    const length = fp ? 0 : p.distance + wall * 0.5 + dropping * 0.82;
    offset.copy(look).multiplyScalar(-length);
    const allowance = fp ? 0 : max(0.104, boom(focus, offset, bodies) - 0.012);
    this.range = this.first ? allowance : min(allowance, lerp(this.range, allowance, 1 - exp(-dt * 11)));
    c.position.copy(focus).addScaledVector(offset, this.range);
    c.lookAt(offset.copy(c.position).add(look));
    if (!p.steady) c.rotateZ(0.02 * r.lean + 0.027 * r.balance);
    const shake = p.shake * min(1, r.impact / 18) * max(0, 1 - 5 * r.land_time);
    c.position.y += shake * 0.055 * sin(72 * r.time);
    c.fov = lerp(
      c.fov,
      p.fov + (p.dynamicFov ? clamp((r.speed - 4) * 1.18, 0, 9) + dropping * 8 : 0),
      this.first ? 1 : 1 - exp(-dt * 5.2),
    );
    c.updateProjectionMatrix();
    this.first = false;
    return !fp && this.range > 0.185;
  }
}
