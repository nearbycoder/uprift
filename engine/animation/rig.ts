import {sportswear} from '../../shaders/materials.ts';
import * as T from 'three/webgpu';
import {type Simulation} from '../runtime.ts';
import {Posture, Limb, STATE, type Runner, type Body} from '../abi.ts';
import {type Library,type Palette} from '../rendering/library.ts';

const V=T.Vector3;
const down=new V(0,-1,0);
const axes=new V(),start=new V(),mid=new V(),end=new V(),temp=new V();
const smooth=(dt:number,rate:number)=>1-Math.exp(-dt*rate);
const {sin,cos,atan2,PI,abs,min,max}=Math;
const wrap=(a:number)=>atan2(sin(a),cos(a));
export type Outfit={colors:Palette; hide?:string[]; hat?:boolean; hair?:number; gait?:number; pose?:number; trail?:string};
const sides=['L','R'];
const nodes=['hips','chest','head','hat',...['arm','fore','hand','thigh','shin','shoe'].flatMap(n=>sides.map(s=>n+s))];

function joint(mesh:T.Object3D,a:T.Vector3,b:T.Vector3) {
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(down,axes.subVectors(b,a).normalize());
}

function floorUnder(bodies:Body[],x:number,y:number,z:number) {
  let best=-Infinity;
  for(const b of bodies){
    if(b.off||b.y<y-1.8||b.y>y+1.8 || b.kind>=5&&b.kind<=8||b.kind===16)continue;
    const dx=x-b.x,dz=z-b.z;
    const u=dx*b.cos_y-dz*b.sin_y,v=dz*b.cos_y+dx*b.sin_y;
    if(abs(u)>b.w/2 || abs(v)>b.d/2)continue;
    const h=b.y+u*b.slope_x+v*b.slope_z;
    if(h>best&&h<=y+0.3)best=h;
  }
  return best;
}

export class Athlete {
  readonly root=new T.Group();
  readonly frame=new T.Group();
  private spine=new T.Group();
  private library:Library;
  private mesh: Record<string,T.Mesh>={};
  private cloth:T.MeshStandardNodeMaterial;
  private trim:T.MeshBasicMaterial;
  private scarf:T.Mesh;
  private posture={...Posture};
  private filtered=Array.from({length:4},()=>({...Limb}));
  private yaw=0;
  private first=true;
  private outfit:Outfit;
  private history=Array.from({length:8},()=>new V());
  constructor(library:Library,outfit:Outfit,ghost=false) {
    this.outfit=outfit;
    this.library=library;
    this.cloth=sportswear(ghost);
    if(ghost) this.cloth.emissive.set(0x009bba);
    this.trim=new T.MeshBasicMaterial({color:0xff531a,side:T.DoubleSide,transparent:ghost,opacity:ghost?0.46:1});
    this.root.add(this.frame);
    this.frame.add(this.spine);
    for(const n of nodes){
      const m=this.mesh[n]=new T.Mesh(undefined,this.cloth);
      m.name=n;m.castShadow=!ghost;m.receiveShadow=!ghost;
      (['head','chest','hat'].includes(n)?this.spine:this.frame).add(m);
    }
    const geo=new T.BufferGeometry();
    const index:number[]=[];
    for(let k=0;k<7;k++){
      const a=k*2;
      index.push(a,a+1,a+2,a+2,a+1,a+3);
    }
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(48),3));
    geo.setIndex(index);
    this.scarf=new T.Mesh(geo,this.trim);this.scarf.frustumCulled=false;
    this.root.add(this.scarf);
    this.dress(outfit);
  }
  dress(outfit:Outfit){
    this.outfit=outfit;
    this.trim.color.set(outfit.trail||outfit.colors.shell||'#ff480d');
    const hidden=outfit.hide??[];
    this.scarf.visible=!hidden.includes('streamer');
    for(const n of nodes) {
      const m=this.mesh[n];
      m.geometry.dispose();
      m.geometry=this.library.paint(n,outfit.colors,hidden);
      m.visible=n!=='hat'||!!outfit.hat;
    }
    this.mesh.head.scale.set(1,1+(outfit.hair??0)*0.014,1);
    this.mesh.hat.scale.setScalar(1.03);
  }
  reset(){this.first=true}
  animate(sim:Simulation,r:Runner,dt:number,won=false){
    const first=this.first;
    const pose=sim.sample(r);
    const mode=r.mode;
    const amount=first?1:smooth(dt,(mode===STATE.HANG||mode===STATE.VAULT||mode===STATE.SWING)?32:19);
    const h=this.posture;
    for(const prop of Object.keys(h) as (keyof Posture)[]){
      let delta=pose[prop]-h[prop];
      const angle=prop==='flip'||prop==='spin'||prop==='cart';
      if(angle) delta=wrap(delta);
      h[prop]+=delta*(angle?first?1:smooth(dt,45):amount);
      if(angle) h[prop]=wrap(h[prop]);
    }
    const target=atan2(-r.fx,-r.fz);
    this.yaw+=wrap(target-this.yaw)*(first?1:smooth(dt,mode===STATE.HANG?52:20));
    this.root.position.set(r.x,r.y,r.z);
    this.root.rotation.y=this.yaw;
    this.frame.rotation.set(h.flip,h.spin,h.cart,'YXZ');
    const c=h.pelvis;
    this.frame.position.set(0,c,0).sub(temp.set(0,c,0).applyQuaternion(this.frame.quaternion));
    this.mesh.hips.position.set(0,c,0);
    this.mesh.hips.rotation.set(0,-0.49*h.twist,h.roll*0.35);
    this.spine.position.set(0,c,0);
    this.spine.rotation.set(h.pitch,h.twist,h.roll,'ZXY');
    this.mesh.head.position.set(0,0.658,-0.018);
    this.mesh.head.rotation.set(-h.pitch*0.47+h.neck,h.look-h.twist*0.66,-h.roll*0.4);
    this.mesh.hat.position.copy(this.mesh.head.position);
    this.mesh.hat.rotation.copy(this.mesh.head.rotation);
    const fcos=cos(this.yaw), fsin=sin(this.yaw);
    for(let j=0;j<4;j++){
      const arm=j<2;
      const s=j%2?1:-1;
      const limb=sim.limbs[j];
      if(arm){
        start.set(0.207*s,0.42,0).applyQuaternion(this.spine.quaternion).add(this.spine.position);
        if(won){
          const pose=this.outfit.pose??0;
          limb.x=s*(pose%2?0.66:0.42);
          limb.y=pose%3===1&&j===0?1.18:1.77+0.08*sin(r.time*4);
          limb.z=-0.15;limb.pitch=2.74;
        } else if(this.outfit.gait && r.action===3)limb.x*=1+this.outfit.gait*0.035;
      } else {
        start.set(0.098*s,0,0).applyQuaternion(this.mesh.hips.quaternion).add(this.mesh.hips.position);
        if(r.ground && mode===STATE.GROUND){
          const foot=floorUnder(sim.bodies,r.x+limb.x*fcos+limb.z*fsin,r.y,r.z+limb.z*fcos-limb.x*fsin);
          if(foot!==-Infinity)limb.y+=max(-0.12,foot-r.y);
        }
      }
      const f=this.filtered[j];
      for(const prop of ['x','y','z','pitch','roll','yaw','pole_x','pole_y','pole_z'] as const){
        f[prop]+=(limb[prop]-f[prop])*(arm&&mode===STATE.HANG?1:amount);
        limb[prop]=f[prop];
      }
      limb.sx=start.x;limb.sy=start.y;limb.sz=start.z;
    }
    sim.solve();
    for(let j=0;j<4;j++){
      const limb=sim.limbs[j], side=sides[j%2], arm=j<2;
      start.set(limb.sx,limb.sy,limb.sz);mid.set(limb.jx,limb.jy,limb.jz);end.set(limb.x,limb.y,limb.z);
      joint(this.mesh[(arm?'arm':'thigh')+side],start,mid);
      joint(this.mesh[(arm?'fore':'shin')+side],mid,end);
      const foot=this.mesh[(arm?'hand':'shoe')+side];
      foot.position.copy(end);foot.rotation.set(limb.pitch,limb.yaw,limb.roll);
    }
    this.ribbon(r,dt);
    this.first=false;
  }
  private ribbon(r:Runner,dt:number){
    const pos=this.scarf.geometry.getAttribute('position');
    const o=start.set(-0.09,0.49,0.125).applyQuaternion(this.spine.quaternion).add(this.spine.position).applyQuaternion(this.frame.quaternion).add(this.frame.position);
    const strength=min(1,0.18+r.speed/11+abs(r.vy)*0.023);
    const wind=sin(r.time*8);
    for(let j=0;j<8;j++){
      const k=j/7;
      const point=this.history[j];
      const x=o.x-k*(0.2+0.063*sin(k*7-r.time*9)+wind*0.083);
      const y=o.y-k*(0.61-0.54*strength)+0.048*k*sin(k*9-r.time*11)-0.014*r.vy*k;
      const z=o.z+k*(0.164+strength*0.75)+0.063*sin(k*3.1416);
      point.lerp(temp.set(x,y,z),this.first?1:smooth(dt,31-j*2.7));
      const w=(1-0.57*k)*0.05;
      pos.setXYZ(j*2,point.x-w,point.y+0.026,point.z);
      pos.setXYZ(j*2+1,point.x+w,point.y-0.026,point.z+(j===7?0.08:0));
    }
    pos.needsUpdate=true;
  }
  dispose(){
    for(const m of Object.values(this.mesh))m.geometry.dispose();
    this.scarf.geometry.dispose();this.trim.dispose();this.cloth.dispose();
    this.root.removeFromParent();
  }
}
