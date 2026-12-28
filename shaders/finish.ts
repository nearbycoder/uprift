import * as T from 'three/webgpu';
import {
  pass,
  screenUV,
  vec4,
  vec3,
  uniform,
  float,
  mix,
  clamp,
  texture,
  dot,
  smoothstep,
  normalize,
  pow,
  exp,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';

export class FinishPass {
  private inv = uniform(new T.Matrix4());
  private axes = uniform(new T.Matrix4());
  private pos = uniform(new T.Vector3());
  private sun = uniform(new T.Vector3());
  private tint = uniform(new T.Color());
  private t = uniform(0);
  private density = uniform(0.0032);
  readonly blur = uniform(0);
  readonly focus = uniform(5.6);
  readonly aperture = uniform(0);
  private pipe: T.RenderPipeline;
  private source: ReturnType<typeof pass>;
  private glow?: ReturnType<typeof bloom>;
  private ambient?: ReturnType<typeof ao>;
  private photo?: ReturnType<typeof dof>;
  private standard: T.Node<'vec4'>;
  private defocused?: T.Node<'vec4'>;
  private lens = false;
  constructor(
    renderer: T.WebGPURenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    mists: T.Texture,
    quality: number,
  ) {
    this.pipe = new T.RenderPipeline(renderer);
    this.source = pass(scene, camera);
    const pixels = this.source.getTextureNode('output');
    const viewZ = this.source.getViewZNode();
    const radial = screenUV.sub(0.5).mul(this.blur);
    const radialA = pixels.sample(screenUV.sub(radial.mul(0.48))).rgb;
    const radialB = pixels.sample(screenUV.sub(radial)).rgb;
    let base = pixels.rgb.mul(0.52).add(radialA.mul(0.31)).add(radialB.mul(0.17));
    if (quality > 1) {
      // Reconstruct view normals from the depth field to keep MRT bandwidth down.
      this.ambient = ao(this.source.getTextureNode('depth'), null!, camera);
      this.ambient.samples.value = 10;
      this.ambient.resolutionScale = 0.5;
      this.ambient.radius.value = 0.83;
      this.ambient.thickness.value = 0.55;
      base = base.mul(this.ambient.getTextureNode().r.mul(0.77).add(0.23));
    }
    // Integrate directional in-scattering through advected density slices.
    // The opaque depth buffer clips the ray, keeping the athlete legible.
    const ndc = screenUV.flipY().mul(2).sub(1);
    const near = this.inv.mul(vec4(ndc, 1, 1));
    const view = near.xyz.div(near.z.abs());
    const dir = this.axes.mul(vec4(view, 0)).xyz;
    const depth = clamp(viewZ.negate(), 0.01, 132);
    const march = dir.mul(depth);
    const steps = quality > 1 ? 7 : 4;
    let column: T.Node<'float'> = float(0);
    for (let k = 0; k < steps; k++) {
      const p = this.pos.add(march.mul((k + 0.41) / steps));
      const pattern = texture(mists, p.xz.mul(0.0042).add(p.y.mul(0.0027)).add(this.t.mul(0.0016))).g;
      const strand = smoothstep(0.385, 0.76, pattern).mul(1.69).add(0.18);
      column = column.add(strand);
    }
    const optical = column.mul(depth).mul(this.density).div(steps);
    const hollow = smoothstep(1.7, 17, depth).mul(float(1).sub(smoothstep(121, 132, depth)));
    const scatter = float(1).sub(exp(optical.negate())).mul(hollow);
    const rays = pow(clamp(dot(normalize(dir), this.sun), 0, 1), 8);
    const shafts = this.tint.mul(rays.mul(0.56).add(0.91));
    const haze = mix(base, shafts, scatter);
    this.glow = bloom(pixels, quality === 2 ? 0.26 : 0.2, 0.5, 1.31);
    const flare = this.glow.rgb;
    this.standard = vec4(haze.add(flare), 1);
    this.pipe.outputNode = this.standard;
  }
  render(camera: T.PerspectiveCamera, t: number, haze: T.Color, sun: T.Vector3, density: number) {
    this.pos.value.copy(camera.position);
    this.inv.value.copy(camera.projectionMatrixInverse);
    this.axes.value.copy(camera.matrixWorld);
    this.tint.value.copy(haze);
    this.sun.value.copy(sun).normalize();
    this.t.value = t;
    this.density.value = density * 0.177;
    if (this.aperture.value > 0 !== this.lens) {
      this.lens = !this.lens;
      if (this.lens && !this.defocused) {
        this.photo = dof(
          this.source.getTextureNode('output'),
          this.source.getViewZNode(),
          this.focus,
          float(1.38),
          this.aperture,
        );
        this.defocused = vec4((this.photo as unknown as T.Node<'vec4'>).rgb.add(this.glow!.rgb), 1);
      }
      this.pipe.outputNode = this.lens ? this.defocused! : this.standard;
      this.pipe.needsUpdate = true;
    }
    this.pipe.render();
  }
  dispose() {
    this.glow?.dispose();
    this.ambient?.dispose();
    this.photo?.dispose();
    this.source.dispose();
    this.pipe.dispose();
  }
}
