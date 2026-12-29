import { Skin } from './skin.ts';
import { Streamer } from './streamer.ts';
import { sportswear } from '../../shaders/materials.ts';
import * as T from 'three/webgpu';
import { type Simulation } from '../runtime.ts';
import { Posture, Limb, STATE, KIND, type Runner, type Body } from '../abi.ts';
import { type Library, type Palette } from '../rendering/library.ts';

const V = T.Vector3;
const down = new V(0, -1, 0);
const handPose = new T.Quaternion(),
  handAngles = new T.Euler();
const axes = new V(),
  start = new V(),
  mid = new V(),
  end = new V(),
  temp = new V();
const smooth = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);
const { sin, cos, atan2, PI, abs, min, max } = Math;
const wrap = (a: number) => atan2(sin(a), cos(a));
export type Outfit = {
  colors: Palette;
  hide?: string[];
  hat?: number;
  identity?: number;
  hair?: number;
  gait?: number;
  pose?: number;
  shape?: number;
  build?: number;
  trail?: string;
};
const sides = ['L', 'R'];

const hinge = new V(),
  along = new V(),
  across = new V(),
  basis = new T.Matrix4();
const bend = new T.Quaternion(),
  inverse = new T.Quaternion();
function joint(mesh: T.Object3D, a: T.Vector3, b: T.Vector3, knee = false) {
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(down, axes.subVectors(b, a).normalize());
  if (!knee || hinge.x < 0.07) return;
  // Keep pockets and knee pads facing with the bend of the leg. Fade to
  // the neutral twist where the knee plane becomes poorly conditioned.
  axes.negate();
  along.crossVectors(hinge, axes).normalize();
  across.crossVectors(axes, along);
  bend.setFromRotationMatrix(basis.makeBasis(across, axes, along));
  mesh.quaternion.slerp(bend, min(0.91, (hinge.x - 0.07) * 1.6));
}

function floorUnder(bodies: Body[], x: number, y: number, z: number) {
  let best = -Infinity;
  for (const b of bodies) {
    if (b.off || b.y < y - 1.8 || b.y > y + 1.8 || (b.kind >= 5 && b.kind <= 8) || b.kind === 16) continue;
    const dx = x - b.x,
      dz = z - b.z;
    const u = dx * b.cos_y - dz * b.sin_y,
      v = dz * b.cos_y + dx * b.sin_y;
    if (abs(u) > b.w / 2 || abs(v) > b.d / 2) continue;
    const h = b.y + u * b.slope_x + v * b.slope_z;
    if (h > best && h <= y + 0.3) best = h;
  }
  return best;
}

export class Athlete {
  readonly root = new T.Group();
  readonly frame = new T.Group();
  private spine = new T.Group();
  readonly skin: Skin;
  private mesh: Record<string, T.Bone>;
  private cloth: T.MeshStandardNodeMaterial;
  private scarf: Streamer;
  private posture = { ...Posture };
  private filtered = Array.from({ length: 4 }, () => ({ ...Limb }));
  private yaw = 0;
  private first = true;
  private lastMode = 0;
  private catchOffset = new V();
  private attachAge = 0;
  private outfit: Outfit;

  constructor(library: Library, outfit: Outfit, ghost = false) {
    this.outfit = outfit;

    this.cloth = sportswear(ghost);
    if (ghost) this.cloth.emissive.set(0x009bba);
    this.root.add(this.frame);
    this.frame.add(this.spine);
    this.skin = new Skin(library, this.root, this.frame, this.spine, this.cloth, ghost);
    this.mesh = this.skin.bones;
    this.scarf = new Streamer(this.root, ghost);
    this.dress(outfit);
  }
  dress(outfit: Outfit) {
    this.outfit = outfit;
    const hidden = outfit.hide ?? [];
    this.scarf.mesh.visible = !hidden.includes('streamer');
    this.scarf.tint(outfit.trail || '#ff5714', outfit.colors.shell || '#ff4b17', !hidden.includes('knot'));
    this.skin.dress(outfit);
    const shape = outfit.shape ?? 0;
    this.mesh.head.scale.set(1 + shape * 0.038, 1 - shape * 0.025, 1);
    this.mesh.hat.scale.set(1 + shape * 0.036, 1 - shape * 0.026, 1);
    this.mesh.hips.scale.set(1, 1, 1);
    this.first = true;
  }
  reset() {
    this.first = true;
  }
  animate(sim: Simulation, r: Runner, dt: number, won = false, display = false) {
    const first = this.first;
    const pose = sim.sample(
      r,
      this.outfit.identity,
      this.outfit.gait,
      won ? (this.outfit.pose ?? 0) : -1,
      display,
    );
    const mode = r.mode;
    const grounded = mode === STATE.GROUND;
    const swing = mode === STATE.SWING;
    const caught = swing || mode === STATE.HANG || mode === STATE.CLIMB;
    const ladder = mode === STATE.CLIMB && sim.byId.get(r.grabbed)?.kind === KIND.LADDER;
    const placing = mode === STATE.VAULT || mode === STATE.MANTLE;
    const amount = first ? 1 : smooth(dt, caught || placing ? 38 : grounded ? 33 : 24);
    const h = this.posture;
    for (const prop of Object.keys(h) as (keyof Posture)[]) {
      let delta = pose[prop] - h[prop];
      const angle = prop === 'flip' || prop === 'spin' || prop === 'cart';
      if (angle) delta = wrap(delta);
      h[prop] += delta * (angle ? (first ? 1 : smooth(dt, 45)) : amount);
      if (angle) h[prop] = wrap(h[prop]);
    }
    const target = atan2(-r.fx, -r.fz);
    this.yaw += wrap(target - this.yaw) * (first ? 1 : smooth(dt, caught ? 52 : placing ? 39 : 24));
    // On a grab physics immediately establishes a constraint. Blend out
    // the small separation that remains between the last free pose and
    // the constrained one, without filtering ordinary running or jumps.
    if (first) this.catchOffset.setScalar(0);
    else if (caught && this.lastMode !== mode) this.attachAge = 0;
    if (!first && caught && this.attachAge < 0.05) {
      const residual = temp.copy(this.root.position).sub(this.catchOffset);
      residual.sub(axes.set(r.x, r.y, r.z)).addScaledVector(axes.set(r.vx, r.vy, r.vz), dt);
      if (residual.lengthSq() > 0.05) this.catchOffset.add(residual).clampLength(0, 1.08);
      this.attachAge += dt;
    }
    this.lastMode = mode;
    this.catchOffset.multiplyScalar(Math.exp(-dt * 24));
    this.root.position.set(r.x, r.y, r.z).add(this.catchOffset);
    this.root.rotation.y = this.yaw;
    this.frame.rotation.set(h.flip, h.spin, h.cart, 'YXZ');
    const c = h.pelvis;
    this.frame.position.set(0, c, 0).sub(temp.set(0, c, 0).applyQuaternion(this.frame.quaternion));
    this.mesh.hips.position.set(0, c, 0);
    this.mesh.hips.rotation.set(0, -0.49 * h.twist, h.roll * 0.35);
    this.spine.position.set(0, c, 0);
    this.spine.rotation.set(h.pitch, h.twist, h.roll, 'ZXY');
    this.mesh.head.position.set(0, 0.658, -0.018);
    this.mesh.head.rotation.set(-h.pitch * 0.47 + h.neck, h.look - h.twist * 0.66, -h.roll * 0.4);
    this.mesh.hat.position.copy(this.mesh.head.position);
    this.mesh.hat.rotation.copy(this.mesh.head.rotation);
    const blink = Math.pow(max(0, cos(2.051 * r.time - 3.81)), 490);
    this.mesh.eyes.scale.y = 1 - 0.963 * blink;
    this.mesh.brows.position.y = 0.02 + 0.0011 * sin(r.time * 1.74) + (mode === STATE.AIR ? 0.0032 : 0);
    this.mesh.tail.rotation.set(
      0.032 * sin(r.time * 8.8) + 0.021 * min(r.speed, 10) + 0.009 * r.vy,
      0.081 * sin(r.time * 5.52),
      -0.082 * r.lean,
    );
    const fcos = cos(this.yaw),
      fsin = sin(this.yaw);
    const bar = swing ? sim.byId.get(r.grabbed) : undefined;
    if (bar?.kind === KIND.BAR) inverse.copy(this.frame.quaternion).invert();
    for (let j = 0; j < 4; j++) {
      const arm = j < 2;
      const s = j % 2 ? 1 : -1;
      const limb = sim.limbs[j];
      if (arm) {
        start
          .set(0.194 * s * (this.outfit.build ?? 1), 0.42, 0)
          .applyQuaternion(this.spine.quaternion)
          .add(this.spine.position);
        if (bar?.kind === KIND.BAR) {
          // A bar can be approached diagonally. Place each palm along
          // its actual axis, even when the swing plane is oblique.
          const direction = bar.cos_y * fcos + bar.sin_y * fsin < 0 ? -1 : 1;
          const grip = s * 0.165 * direction;
          const x = r.ax + grip * bar.cos_y - this.root.position.x;
          const z = r.az - grip * bar.sin_y - this.root.position.z;
          temp
            .set(x * fcos - z * fsin, r.ay - 0.059 - this.root.position.y - c, x * fsin + z * fcos)
            .applyQuaternion(inverse);
          limb.x = temp.x;
          limb.y = temp.y + c - 0.083;
          limb.z = temp.z - 0.015;
        } else if (!caught && !placing) limb.x *= 1 + ((this.outfit.build ?? 1) - 1) * 0.62;
      } else {
        start
          .set(0.097 * s, 0, 0)
          .applyQuaternion(this.mesh.hips.quaternion)
          .add(this.mesh.hips.position);
        if (r.ground && mode === STATE.GROUND) {
          const foot = floorUnder(
            sim.bodies,
            r.x + limb.x * fcos + limb.z * fsin,
            r.y,
            r.z + limb.z * fcos - limb.x * fsin,
          );
          if (foot !== -Infinity) limb.y += max(-0.12, foot - r.y);
        }
      }
      const f = this.filtered[j];
      const blend = first
        ? 1
        : ladder || (arm && caught)
          ? 1
          : arm && placing
            ? smooth(dt, 65)
            : grounded
              ? smooth(dt, arm ? 43 : 78)
              : amount;
      for (const prop of ['x', 'y', 'z', 'pitch', 'roll', 'yaw', 'pole_x', 'pole_y', 'pole_z'] as const) {
        f[prop] += (limb[prop] - f[prop]) * blend;
        limb[prop] = f[prop];
      }
      limb.sx = start.x;
      limb.sy = start.y;
      limb.sz = start.z;
    }
    sim.solve();
    for (let j = 0; j < 4; j++) {
      const limb = sim.limbs[j],
        side = sides[j % 2],
        arm = j < 2;
      start.set(limb.sx, limb.sy, limb.sz);
      mid.set(limb.jx, limb.jy, limb.jz);
      end.set(limb.x, limb.y, limb.z);
      if (!arm) hinge.crossVectors(along.subVectors(end, mid), across.subVectors(mid, start)).normalize();
      joint(this.mesh[(arm ? 'arm' : 'thigh') + side], start, mid, !arm);
      joint(this.mesh[(arm ? 'fore' : 'shin') + side], mid, end, !arm);
      const foot = this.mesh[(arm ? 'hand' : 'shoe') + side];
      foot.position.copy(end);
      if (arm) {
        const sign = j === 0 ? -1 : 1;
        foot.quaternion.copy(this.mesh['fore' + side].quaternion);
        const high = mode === STATE.HANG || mode === STATE.SWING || mode === STATE.CLIMB;
        const across = mode === STATE.AIR && r.reach < 0.2;
        if (high || mode === STATE.VAULT || mode === STATE.MANTLE || mode === STATE.WALL) {
          const placed = mode === STATE.VAULT || mode === STATE.MANTLE;
          foot.quaternion.slerp(
            handPose.setFromEuler(handAngles.set(placed ? 1.36 : limb.pitch, sign * 1.31, limb.roll)),
            placed ? 0.79 : 0.7,
          );
        } else if (mode === STATE.STUMBLE) {
          foot.quaternion.slerp(
            handPose.setFromEuler(handAngles.set(1.24, sign * 1.47, 0)),
            min(0.96, max(0, limb.pitch * 0.72)),
          );
        } else if (across) {
          foot.rotateY(sign * 0.17);
          foot.rotateX(-0.094);
        } else if (mode === STATE.GROUND) {
          foot.rotateX(-0.16);
          foot.rotateZ(0.037 * sign);
        }
        const amount = high ? 1.39 : mode === STATE.GROUND ? min(1.21, 0.26 + r.speed * 0.139) : 0.06;
        this.mesh['finger' + side].rotation.z = -sign * amount;
      } else foot.rotation.set(limb.pitch, limb.yaw, limb.roll);
    }
    this.scarf.update(this.mesh.head, this.spine, this.frame, r, dt, first);
    this.first = false;
  }
  dispose() {
    this.skin.dispose();
    this.scarf.dispose();
    this.cloth.dispose();
    this.root.removeFromParent();
  }
}
