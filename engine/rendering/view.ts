import {loadPaving,Pool} from '../../shaders/materials.ts';
import {FinishPass} from '../../shaders/finish.ts';
import * as T from 'three/webgpu';
import {Library} from './library.ts';
import {Batch,Surfaces,v} from './batch.ts';
import {Chase,type CameraSettings} from './camera.ts';
import {Athlete,type Outfit} from '../animation/rig.ts';
import {Atmosphere,clear,type LightProfile} from '../../shaders/atmosphere.ts';
import {course,skyline,yard,type Finish} from '../../worlds/architecture.ts';
import type {Simulation} from '../runtime.ts';
import {Runner} from '../abi.ts';

export type Quality=0|1|2;
export class View {
  readonly scene=new T.Scene();
  readonly library=new Library();
  readonly renderer:T.WebGPURenderer;
  readonly chase:Chase;
  readonly canvas:HTMLCanvasElement;
  private size=new ResizeObserver(()=>this.resize());
  private yard?:Batch;
  private city?:Batch;
  private clouds?:Atmosphere;
  private materials!:Surfaces;
  avatar!:Athlete;
  private interpolated={...Runner};
  quality:Quality;
  finish?:FinishPass;
  pool?:Pool;
  region=0;
  backend='';
  light:LightProfile=clear;
  constructor(canvas:HTMLCanvasElement,settings:CameraSettings,quality:Quality,forceGL=false) {
    this.canvas=canvas;
    this.quality=quality;
    this.chase=new Chase(settings);
    this.renderer=new T.WebGPURenderer({canvas,antialias:quality>0,alpha:false,forceWebGL:forceGL||!('gpu' in navigator),powerPreference:'high-performance'});
  }
  async init(outfit:Outfit,loading:(n:number)=>void){
    const renderer=this.renderer;
    let done=0;
    const next=()=>loading(++done);
    const low=this.quality===0?'-low':'';
    const [atlas,maps]=await Promise.all([
      
      new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'models/clouds.webp').then(t=>{next();return t}),
      this.quality>0?loadPaving():undefined,
      this.library.load('runner'+low).then(next),
      this.library.load('yard'+low).then(next),
      renderer.init().then(next),document.fonts.load('italic 800 32px "Barlow Condensed"')
    ]);
    this.backend=(renderer.backend as unknown as {isWebGPUBackend:boolean}).isWebGPUBackend?'WebGPU':'WebGL 2';
    this.renderer.shadowMap.enabled=this.quality>0;
    this.renderer.shadowMap.type=T.PCFShadowMap;
    this.materials=new Surfaces(this.library,maps);
    this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.09;
    this.pool=new Pool(this.scene,this.quality);
    if(this.quality>0&&maps)this.finish=new FinishPass(this.renderer,this.scene,this.chase.camera,maps.channels,this.quality);
    this.clouds=new Atmosphere(this.scene,atlas,this.quality);
    this.avatar=new Athlete(this.library,outfit);
    this.scene.add(this.avatar.root);
    this.size.observe(this.canvas);
    this.resize();
  }
  resize(){
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
    const c=this.chase.camera;c.aspect=w/h;c.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,[0.77,1.23,1.8][this.quality]));
    this.renderer.setSize(w,h,false);
  }
  build(sim:Simulation,style:Finish=yard,base=0){
    this.yard?.dispose();
    this.pool?.bind(sim.bodies);
    this.yard=course(this.materials,sim.bodies,style);
    this.city?.dispose();
    this.city=skyline(this.materials,471,base);
    this.scene.add(this.yard.root,this.city.root);
  }
  private draw(sim:Simulation,r:Runner,dt:number,won:boolean){
    this.yard?.update();
    this.avatar.root.visible=this.chase.frame(r,sim.bodies,dt);
    this.avatar.animate(sim,r,dt,won);
    this.clouds?.update(this.light,this.chase.camera.position,r.time,1-Math.exp(-dt*1.7));
    const camera=this.chase.camera;
    camera.updateMatrixWorld();
    this.pool?.update(sim.bodies,this.region,camera.position,r.time);
    if(this.finish && this.clouds)this.finish.render(camera,r.time,this.clouds.fog.color,this.clouds.sun.position.clone().sub(this.clouds.sun.target.position),this.clouds.fog.density);
    else this.renderer.render(this.scene,camera);
  }
  frame(sim:Simulation,alpha:number,dt:number,won=false){
    const r=Object.assign(this.interpolated,sim.runner);
    for(const k of ['x','y','z'] as const)r[k]=T.MathUtils.lerp(sim.previous[k],r[k],alpha);
    this.draw(sim,r,dt,won);
  }
  dispose(){
    this.size.disconnect();this.avatar.dispose();this.city?.dispose();this.yard?.dispose();
    this.finish?.dispose();this.pool?.dispose();this.materials.dispose();this.renderer.dispose();
  }
}
