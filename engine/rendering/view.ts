import { asset as fileURL } from '../storage/asset.ts';
import { loadPaving, Pool } from '../../shaders/materials.ts';
import { FinishPass } from '../../shaders/finish.ts';
import * as T from 'three/webgpu';
import { PCFShadowFilter } from 'three/tsl';
import { Library } from './library.ts';
import { Surfaces, v } from './batch.ts';
import { Chase, type CameraSettings } from './camera.ts';
import { Athlete, type Outfit } from '../animation/rig.ts';
import { Atmosphere, clear, type LightProfile } from '../../shaders/atmosphere.ts';
import { Landscape } from '../../worlds/landscape.ts';
import { climates } from '../../worlds/climate.ts';
import type { Stream } from '../../worlds/stream.ts';
import type { FrameRig } from './lens.ts';
import { Weather } from './weather.ts';
import type { Simulation } from '../runtime.ts';
import { Runner } from '../abi.ts';

export type Quality = 0 | 1 | 2;
export class View {
  readonly scene = new T.Scene();
  readonly library = new Library();
  readonly renderer: T.WebGPURenderer;
  readonly chase: Chase;
  readonly canvas: HTMLCanvasElement;
  private size = new ResizeObserver(() => this.resize());
  dirty = true;
  private landscape!: Landscape;
  weather!: Weather;
  storm = 0;
  private clouds?: Atmosphere;
  private materials!: Surfaces;
  avatar!: Athlete;
  private interpolated = { ...Runner };
  private ambient = 0;
  private alpha = 1;
  private frozen = false;
  private current?: Simulation;
  quality: Quality;
  finish?: FinishPass;
  pool?: Pool;
  region = 0;
  compose?: FrameRig;
  ghost?: Athlete;
  echo?: Runner;
  private settings: CameraSettings;
  dusk = false;
  private from = v(0, 0, 0);
  private grab?: (file: Blob) => void;
  backend = '';
  light: LightProfile = clear;
  constructor(canvas: HTMLCanvasElement, settings: CameraSettings, quality: Quality, forceGL = false) {
    this.canvas = canvas;
    this.settings = settings;
    this.quality = quality;
    this.chase = new Chase(settings);
    this.renderer = new T.WebGPURenderer({
      canvas,
      antialias: quality > 0,
      alpha: false,
      forceWebGL: forceGL || !('gpu' in navigator),
      powerPreference: 'high-performance',
    });
  }
  async init(outfit: Outfit, loading: (n: number) => void) {
    const renderer = this.renderer;
    let done = 0;
    const next = () => loading(++done);
    const low = this.quality === 0 ? '-low' : '';
    const [atlas, maps] = await Promise.all([
      new T.TextureLoader().loadAsync(fileURL('models/clouds.webp')).then(t => {
        next();
        return t;
      }),
      this.quality > 0 ? loadPaving() : undefined,
      this.library.load('runner' + low).then(next),
      Promise.all([
        this.library.load('yard' + low),
        this.quality ? this.library.load('yard-low', '~') : undefined,
      ]).then(next),
      renderer.init().then(next),
      document.fonts.load('italic 800 32px "Barlow Condensed"'),
    ]);
    this.backend = (renderer.backend as unknown as { isWebGPUBackend: boolean }).isWebGPUBackend
      ? 'WebGPU'
      : 'WebGL 2';
    this.renderer.shadowMap.enabled = this.quality > 0;
    // WebGL implementations can treat a filtered depth comparison as a
    // nearest sample. Request nearest explicitly there and use the disk of
    // comparison taps for soft shadows on both backends.
    const gl = this.backend === 'WebGL 2';
    this.renderer.shadowMap.type = gl ? T.BasicShadowMap : T.PCFShadowMap;
    this.materials = new Surfaces(this.library, maps);
    this.landscape = new Landscape(this.materials, this.quality);
    this.scene.add(this.landscape.root);
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.09;
    this.pool = new Pool(this.scene, this.quality);
    if (this.quality > 0 && maps)
      this.finish = new FinishPass(this.renderer, this.scene, this.chase.camera, maps.channels, this.quality);
    this.weather = new Weather(this.scene, this.quality);
    this.clouds = new Atmosphere(this.scene, atlas, this.quality);
    if (gl && this.quality) Object.assign(this.clouds.sun.shadow, { filterNode: PCFShadowFilter });
    this.avatar = new Athlete(this.library, outfit);
    this.scene.add(this.avatar.root);
    this.size.observe(this.canvas);
    this.resize();
  }
  resize() {
    this.dirty = true;
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight);
    const c = this.chase.camera;
    c.aspect = w / h;
    c.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [0.77, 1.23, 1.8][this.quality]));
    this.renderer.setSize(w, h, false);
  }
  build(sim: Simulation, region = 0, stream?: Stream) {
    this.dirty = true;
    this.light = climates[(this.region = region)].sky;
    this.pool?.bind(sim.bodies);
    this.landscape.load(sim, region, stream);
  }
  private draw(sim: Simulation, r: Runner, dt: number, won: boolean) {
    this.landscape.update(r, this.alpha);
    if (this.compose) {
      this.avatar.root.visible = true;
      this.compose(this.chase.camera, r);
    } else this.avatar.root.visible = this.chase.frame(r, sim.bodies, dt);
    if (this.ghost) {
      this.ghost.root.visible = !!this.echo;
      if (!this.frozen && this.echo) this.ghost.animate(sim, this.echo, dt);
    }
    if (!this.frozen) this.avatar.animate(sim, r, dt, won);
    const flash = this.weather.update(r, sim.bodies, this.chase.camera, this.region, this.storm);
    this.clouds?.update(
      this.storm < 0 ? clear : this.storm > 0 ? climates[6].sky : this.dusk ? climates[5].sky : this.light,
      this.chase.camera.position,
      r.time,
      1 - Math.exp(-dt * 1.7),
      flash,
    );
    const camera = this.chase.camera;
    camera.updateMatrixWorld();
    this.pool?.update(sim.bodies, this.region, camera.position, r.time);
    if (this.finish && this.clouds) {
      this.finish.blur.value =
        this.settings.motionBlur && !this.compose
          ? T.MathUtils.clamp((r.speed + Math.abs(r.vy) * 0.28 - 7.4) * 0.009, 0, 0.068)
          : 0;
      this.finish.render(
        camera,
        r.time,
        this.clouds.fog.color,
        this.from.copy(this.clouds.sun.position).sub(this.clouds.sun.target.position),
        this.clouds.fog.density,
      );
    } else this.renderer.render(this.scene, camera);
    if (this.grab) {
      const done = this.grab;
      this.grab = undefined;
      const snapshot = document.createElement('canvas');
      snapshot.width = this.canvas.width;
      snapshot.height = this.canvas.height;
      const ctx = snapshot.getContext('2d')!;
      ctx.filter = this.canvas.style.filter || 'none';
      ctx.drawImage(this.canvas, 0, 0);
      snapshot.toBlob(image => {
        if (image) done(image);
      }, 'image/png');
    }
  }
  shoot(done: (file: Blob) => void) {
    this.grab = done;
  }
  rival(dress?: Outfit) {
    this.ghost?.dispose();
    this.ghost = undefined;
    this.echo = undefined;
    if (dress) {
      this.ghost = new Athlete(this.library, dress, true);
      this.scene.add(this.ghost.root);
    }
  }
  frame(sim: Simulation, alpha: number, dt: number, won = false, idling = false, photo = false) {
    this.dirty = false;
    this.frozen = photo && this.current === sim;
    if (!this.frozen) {
      if (this.current !== sim) this.ambient = 0;
      this.current = sim;
      this.alpha = alpha;
      const r = sim.interpolate(this.interpolated, alpha);
      // A breathing pose, wind and a victory gesture should still move
      // while the stopwatch is waiting for input or has stopped.
      if (idling || won) this.ambient += dt;
      r.time += this.ambient;
      if (won) {
        r.speed = 0;
        r.vx = r.vy = r.vz = 0;
        r.land_time += this.ambient;
      }
    }
    this.draw(sim, this.interpolated, dt, won);
  }
  dispose() {
    this.ghost?.dispose();
    this.size.disconnect();
    this.avatar.dispose();
    this.landscape.dispose();
    this.weather?.dispose();
    this.finish?.dispose();
    this.pool?.dispose();
    this.materials.dispose();
    this.renderer.dispose();
  }
}
