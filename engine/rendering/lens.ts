import * as T from 'three/webgpu';
import type {Runner} from '../abi.ts';
import type {Input} from '../input/controls.ts';
import type {Chase} from './camera.ts';
import {v} from './batch.ts';
const {sin,cos,PI}=Math;
export const clamp=T.MathUtils.clamp;
export type FrameRig=(camera:T.PerspectiveCamera,r:Runner)=>void;
const offset=v(0,0,0),front=v(0,0,0),right=v(0,0,0);

export class Lens{
  yaw=0;
  pitch=0;
  roll=0;
  range=6;
  fov=58;
  focus=5.3;
  aperture=0;
  filter='None';
  at=v(0,0,0);
  constructor(chase:Chase,r:Runner){
    this.reset(chase,r)
  }
  reset(chase:Chase,r:Runner){
    this.at.set(r.x,r.y+1.07,r.z);
    this.yaw=chase.yaw;this.pitch=chase.pitch;
    this.range=clamp(chase.camera.position.distanceTo(this.at),1,20);
    this.fov=chase.camera.fov;this.roll=0;this.focus=this.range;
    this.aperture=0;this.filter='None'
  }
  move(input:Input,dt:number){
    this.yaw+=input.lookX*0.003;
    this.pitch=clamp(this.pitch+input.lookY*0.003,-PI*0.49,PI*0.49);
    this.range=clamp(this.range*Math.exp(clamp(input.wheel,-300,300)*0.0012),0.33,100);
    const rate=dt*(input.held('sprint')?17:4.5);
    const x=+input.held('right')- +input.held('left')+input.stick.x;
    const z=+input.held('up')- +input.held('down')-input.stick.y;
    front.set(sin(this.yaw),0,-cos(this.yaw));
    right.set(cos(this.yaw),0,sin(this.yaw));
    this.at.addScaledVector(front,z*rate).addScaledVector(right,x*rate);
    this.at.y+=rate*(+input.held('grip')- +input.held('walk'));
  }
  apply:FrameRig=(c)=>{
    const r=this.range*cos(this.pitch);
    offset.set(-sin(this.yaw)*r,sin(this.pitch)*this.range,cos(this.yaw)*r);
    c.position.copy(this.at).add(offset);
    c.lookAt(this.at);
    if(this.roll)c.rotateZ(this.roll);
    c.fov=this.fov;c.updateProjectionMatrix();
  };
}
export function portrait(c:T.PerspectiveCamera,r:Runner,angle:number){
  const aim=offset.set(r.x,r.y+0.95,r.z),d=c.aspect<0.86?3.62:3.2;
  const k=Math.atan2(r.fx,-r.fz)+angle;
  c.position.set(r.x+d*sin(k),r.y+1.11,r.z-d*cos(k));
  c.lookAt(aim);
  if(c.aspect>1)c.translateX(-0.59*c.aspect);
  else c.translateY(-0.77);
  c.fov=c.aspect>1?44:56;c.updateProjectionMatrix()
}
