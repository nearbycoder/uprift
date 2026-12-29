import { asset as fileURL } from '../engine/storage/asset.ts';
import * as T from 'three/webgpu';
import {
  color,
  dot,
  normalWorld,
  attribute,
  vertexColor,
  normalView,
  positionViewDirection,
  float,
  pow,
  clamp,
  texture,
  uv,
  vec3,
  vec2,
  mix,
  uniform,
  reflector,
  screenUV,
  positionWorld,
  abs,
  sin,
  smoothstep,
} from 'three/tsl';
import type { Body } from '../engine/abi.ts';
import { KIND } from '../engine/abi.ts';

export type Paving = { normal: T.Texture; channels: T.Texture };
export async function loadPaving(): Promise<Paving> {
  const [normal, channels] = await Promise.all(
    ['normal', 'arm'].map(n => new T.TextureLoader().loadAsync(fileURL('models/paving-' + n + '.webp'))),
  );
  for (const t of [normal, channels]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    t.colorSpace = T.NoColorSpace;
  }
  return { normal, channels };
}

// The occlusion, roughness and base tone come from the same offline relief.
export function concrete(albedo: T.Texture, maps: Paving) {
  const deck = new T.MeshStandardNodeMaterial({ metalness: 0.045, roughness: 0.98 });
  deck.normalMap = maps.normal;
  deck.normalScale.setScalar(0.53);
  deck.roughnessMap = maps.channels;
  deck.aoMap = maps.channels;
  deck.aoMapIntensity = 1;
  deck.colorNode = texture(albedo).rgb.mul(texture(maps.channels).b);
  return deck;
}
export function leafMaterial() {
  const mat = new T.MeshSSSNodeMaterial({ roughness: 0.89, vertexColors: true });
  mat.thicknessColorNode = vec3(0.41, 0.64, 0.11);
  mat.thicknessDistortionNode = float(0.36);
  mat.thicknessPowerNode = float(2.3);
  mat.thicknessScaleNode = float(0.83);
  mat.thicknessAttenuationNode = float(0.74);
  return mat;
}

export function sportswear(ghost: boolean) {
  // The joint mesh carries linear dye and three surface channels. Keep
  // fabric matte, brighten the painted safety patches and scatter warm light
  // through skin. Broad bands of cool fill and sunlight break up the folds.
  const mat = new T.MeshSSSNodeMaterial({
    vertexColors: true,
    transparent: ghost,
    opacity: ghost ? 0.46 : 1,
    depthWrite: !ghost,
    metalness: 0.012,
    roughness: 0.76,
  });
  const material = attribute('finish', 'vec3');
  const paint = vertexColor().rgb;
  const skin = float(1).sub(smoothstep(0.05, 0.24, abs(material.g.sub(1))));
  const hair = float(1).sub(smoothstep(0.06, 0.22, abs(material.g.sub(2))));
  const flash = smoothstep(2.62, 2.94, material.g);
  const glint = smoothstep(3.4, 3.99, material.g);
  const tone = dot(normalWorld, vec3(0.46, 0.831, 0.311));
  const fill = smoothstep(-0.31, -0.16, tone).mul(0.17).add(0.77);
  const lit = smoothstep(0.41, 0.54, tone).mul(0.18).add(fill);
  const grazing = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 3.93);
  const edge = smoothstep(0.12, 0.68, grazing).mul(smoothstep(-0.43, 0.72, tone));
  const rim = vec3(0.86, 0.51, 0.235)
    .mul(edge)
    .add(vec3(0.093, 0.17, 0.32).mul(grazing));
  const glimmer = pow(tone.max(0), 7.6)
    .mul(hair)
    .mul(vec3(0.064, 0.069, 0.126));
  mat.thicknessColorNode = skin.mul(paint).mul(vec3(0.26, 0.059, 0.028));
  mat.thicknessDistortionNode = float(0.38);
  mat.thicknessPowerNode = float(3.4);
  mat.thicknessScaleNode = float(0.62);
  mat.thicknessAttenuationNode = float(0.51);
  mat.roughnessNode = material.r;
  mat.colorNode = vec3(lit.add(skin.mul(0.14)));
  const light = vec3(0.1, 0.115, 0.169)
    .add(vec3(0.163, 0.079, 0.026).mul(skin))
    .add(flash.mul(0.47))
    .add(glint.mul(1.14));
  mat.emissiveNode = ghost
    ? vec3(0.22, 1.34, 1.57)
        .mul(grazing)
        .add(vec3(0.01, 0.47, 0.68))
    : rim.add(glimmer).mul(material.b).add(light.mul(paint));
  return mat;
}

// One oblique clipping plane and one shared, reduced-resolution reflection.
// Only the closest pool requires an extra pass. A refracted light pattern is
// evaluated on the stone under the surface in its own world-space basis.
export class Pool {
  private time = uniform(0);
  private mirror = reflector({ resolutionScale: 0.42, bounces: false, samples: 0 });
  mesh: T.Mesh;
  private bed: T.Mesh;
  private pool = new T.Group();
  private wet = uniform(0);
  private last = NaN;
  private candidate?: Body;
  constructor(scene: T.Scene, quality: number) {
    const wave = positionWorld.xz.mul(2.2);
    const t = this.time;
    const a = sin(wave.x.mul(1.61).add(wave.y).add(t.mul(0.92)));
    const b = sin(wave.y.mul(2.43).add(wave.x.mul(0.76)).sub(t.mul(1.3)));
    const c = sin(wave.x.mul(3.41).sub(wave.y.mul(1.81)).add(t.mul(1.86)));
    const perturb = vec2(a.add(c.mul(0.32)), b.add(c.mul(0.27)));
    const beam = abs(
      sin(wave.y.add(a).mul(2.64).sub(t.mul(0.63)))
        .add(b)
        .add(c.mul(0.23)),
    );
    const focus = pow(float(1).sub(smoothstep(0, 0.31, beam)), 2);
    const edge = abs(uv().sub(0.5));
    const puddle = uv()
      .sub(0.5)
      .length()
      .add(sin(wave.x.mul(1.75)).mul(0.064))
      .add(sin(wave.y.mul(2.86)).mul(0.055));
    const outline = smoothstep(0.347, 0.373, puddle);
    const rim = float(1)
      .sub(smoothstep(0.448, 0.499, edge.x.max(edge.y)))
      .mul(mix(float(1).sub(outline), float(1), this.wet));
    const floor = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    floor.colorNode = vec3(0.034, 0.32, 0.37).add(vec3(0.47, 0.88, 0.74).mul(focus));
    floor.opacityNode = rim.mul(this.wet.mul(0.73).add(0.18));
    const liquid = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const light = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 2.33);
    this.mirror.uvNode = screenUV.flipX().add(perturb.mul(0.0055));
    const reflected = quality ? this.mirror.rgb : color('#7ecde2');
    liquid.colorNode = mix(vec3(0.08, 0.49, 0.58), reflected, light.mul(0.61).add(0.33)).add(focus.mul(0.13));
    liquid.opacityNode = rim.mul(light.mul(0.48).add(0.45));
    this.mesh = new T.Mesh(new T.PlaneGeometry(), liquid);
    this.bed = new T.Mesh(this.mesh.geometry, floor);
    this.mesh.renderOrder = 3;
    this.bed.renderOrder = 2;
    this.mesh.position.z = 0.038;
    this.pool.add(this.mesh, this.bed, this.mirror.target);
    this.pool.rotation.x = -Math.PI * 0.5;
    scene.add(this.pool);
    this.pool.visible = false;
  }
  bind(bodies: Body[]) {
    this.candidate = undefined;
    this.last = NaN;
  }
  update(bodies: Body[], region: number, pos: T.Vector3, time: number) {
    this.time.value = time;
    const natural = region === 4 || region === 8,
      wet = natural || region === 6;
    this.wet.value = +natural;
    const key = Math.floor((pos.y + 4) / 4);
    if (this.last !== key) {
      this.last = key;
      let dist = 32;
      this.candidate = undefined;
      for (const b of bodies) {
        if (
          wet
            ? (b.kind !== KIND.BOULDER && b.kind !== KIND.DECK) ||
              b.motion ||
              b.w < 3.3 ||
              (b.route === 6 && b.tag === 5)
            : b.id !== 1 || b.w !== 14
        )
          continue;
        const d = Math.hypot(b.x - pos.x, b.y - pos.y, b.z - pos.z);
        if (b.y <= pos.y && d < dist) {
          dist = d;
          this.candidate = b;
        }
      }
    }
    const tile = this.candidate;
    this.pool.visible = !!tile && pos.y > tile.y + 0.025 && Math.hypot(tile.x - pos.x, tile.z - pos.z) < 29;
    if (!tile || !this.pool.visible) return;
    if (wet) {
      this.pool.position.set(tile.x, tile.y + 0.015, tile.z);
      this.pool.rotation.z = tile.yaw;
      this.pool.scale.set(tile.w * 0.92, tile.d * 0.91, 1);
    } else {
      this.pool.position.set(4.46, tile.y + 0.012, -2.19);
      this.pool.rotation.z = 0;
      this.pool.scale.set(3.56, 4.21, 1);
    }
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
    (this.bed.material as T.Material).dispose();
    this.mirror.dispose();
    this.pool.removeFromParent();
  }
}
