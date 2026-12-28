import * as T from 'three/webgpu';
import {
  uniform,
  positionLocal,
  normalize,
  mix,
  smoothstep,
  texture,
  vec2,
  uv,
  clamp,
  float,
  dot,
  pow,
  max,
  vec3,
} from 'three/tsl';

export interface LightProfile {
  zenith: string;
  sky: string;
  haze: string;
  cloud: string;
  shade: string;
  sun: string;
  vector: [number, number, number];
  intensity: number;
  ambient: number;
  fog: number;
}
export const clear: LightProfile = {
  zenith: '#1149b6',
  sky: '#238dff',
  haze: '#a8d7f2',
  cloud: '#fff6e6',
  shade: '#79aed4',
  sun: '#ffe0bb',
  vector: [0.65, 0.8, 0.48],
  intensity: 3.31,
  ambient: 1.76,
  fog: 0.0077,
};

// Artist-controlled atmospheric scattering. The same node graph is lowered
// to WGSL and GLSL. Only a single lookup samples the baked volume per pixel.
export class Atmosphere {
  readonly mesh: T.Mesh;
  readonly sun = new T.DirectionalLight();
  readonly ambient = new T.HemisphereLight();
  readonly fog = new T.FogExp2(clear.haze, clear.fog);
  private azimuth = uniform(new T.Vector3());
  private clock = uniform(0);
  private top = uniform(new T.Color());
  private mid = uniform(new T.Color());
  private low = uniform(new T.Color());
  private shadow = uniform(new T.Color());
  private silver = uniform(new T.Color());
  private tint = uniform(new T.Color());
  private flash = uniform(0);
  private swap = new T.Color();
  private target = new T.Vector3();
  constructor(scene: T.Scene, atlas: T.Texture, quality: number) {
    atlas.wrapS = T.RepeatWrapping;
    const m = new T.MeshBasicNodeMaterial();
    m.side = T.BackSide;
    m.depthWrite = false;
    m.fog = false;
    const dir = normalize(positionLocal);
    const altitude = dir.y.max(0);
    const dusk = clamp(altitude.mul(1.41), 0, 1);
    const upper = mix(this.mid, this.top, dusk);
    const sky = mix(this.low, upper, smoothstep(-0.12, 0.28, dir.y));
    const sun = max(0, dot(dir, this.azimuth));
    const glow = pow(sun, 13).mul(0.39).add(pow(sun, 152).mul(0.57));
    const amount = texture(atlas, vec2(uv().x.add(this.clock), uv().y));
    const light = smoothstep(0.28, 0.99, amount.g);
    const clouds = mix(this.shadow, this.silver, light);
    const body = mix(sky, clouds, smoothstep(0.056, 0.94, amount.r));
    const cirrus = mix(body, this.silver, amount.b.mul(0.19));
    const lightDisk = smoothstep(0.99955, 0.99976, sun).mul(3.2);
    const sunlit = cirrus.add(this.tint.mul(glow.add(lightDisk)).mul(float(1).sub(amount.r.mul(0.79))));
    m.colorNode = mix(sunlit, vec3(1), this.flash);
    this.mesh = new T.Mesh(new T.SphereGeometry(510, 56, 28), m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -100;
    this.sun.castShadow = quality > 0;
    const radius = quality === 2 ? 28 : 22;
    Object.assign(this.sun.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: 0.5,
      far: 156,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.mapSize.setScalar(quality === 2 ? 2048 : 1024);
    this.sun.shadow.normalBias = 0.024;
    this.sun.shadow.bias = -0.00034;
    this.sun.shadow.radius = 1.8;
    this.ambient.groundColor.set('#b6becf');
    scene.add(this.mesh, this.ambient, this.sun, this.sun.target);
    scene.fog = this.fog;
    this.update(clear, this.mesh.position, 0, 1);
  }
  update(b: LightProfile, position: T.Vector3, time: number, blend: number, flash = 0) {
    const swap = this.swap;
    this.mesh.position.copy(position);
    this.clock.value = time * 0.00063;
    this.flash.value = flash;
    this.azimuth.value.lerp(this.target.fromArray(b.vector).normalize(), blend).normalize();
    this.top.value.lerp(swap.set(b.zenith), blend);
    this.mid.value.lerp(swap.set(b.sky), blend);
    this.low.value.lerp(swap.set(b.haze), blend);
    this.silver.value.lerp(swap.set(b.cloud), blend);
    this.shadow.value.lerp(swap.set(b.shade), blend);
    this.tint.value.lerp(swap.set(b.sun), blend);
    this.ambient.color.copy(this.low.value);
    this.ambient.intensity = T.MathUtils.lerp(this.ambient.intensity, b.ambient + flash * 3, blend);
    this.sun.color.copy(this.tint.value);
    this.sun.intensity = T.MathUtils.lerp(this.sun.intensity, b.intensity, blend);
    this.fog.density = T.MathUtils.lerp(this.fog.density, b.fog, blend);
    this.fog.color.copy(this.low.value);
    this.sun.target.position.copy(position);
    this.sun.target.position.y -= 2;
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.azimuth.value, 70);
  }
}
