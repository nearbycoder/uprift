import {KIND,MOVE,STATE,type Body} from '../../engine/abi.ts';
import {keyLabel,type Input,type Binding} from '../../engine/input/controls.ts';
import {band,regions} from '../../worlds/atlas.ts';
import type {Run,Notice} from '../session.ts';
import {trialText} from '../session.ts';
import {modeName} from '../modes/catalog.ts';
import {el,esc,icon,key,label,mark,render,show,time,tool,two} from './dom.ts';
import type {PerspectiveCamera} from 'three/webgpu';
import {Vector3} from 'three/webgpu';

export const moves=Object.keys(MOVE).map(label);

const project=new Vector3();
const tutorials:Record<number,[Binding,string]>={
  1:['grip','Vault the orange crates'],3:['jump','Hold to leap across the gap'],4:['grip','Reach for the edge in midair'],6:['align','Turn toward the next roof'],8:['grip','Catch the bar, then jump off'],10:['grip','Climb the ladder'],13:['walk','Hold for a precise landing'],14:['jump','Jump from the suspended load'],15:['align','Face the next marker'],16:['jump','Wait for the rising platform'],19:['align','Find the next street'],43:['grip','Climb a yellow ladder or return to the relay']
};
export function nextRoof(run:Run):Body|undefined{
  const s=run.sim,r=s.runner;
  if(run.custom)return s.bodies.find(b=>b.kind===KIND.GOAL);
  const parent=s.byId.get(r.ground||r.grabbed);
  if(parent&&parent.tag>0&&parent.route===0)return run.stream.next(parent);
  let best=Infinity,goal;
  for(const b of s.bodies){
    if(b.off||b.route!==0||b.tag<=0||b.y<r.y-0.74||b.id===r.ground)continue;
    const score=Math.hypot(b.x-r.x,(b.y-r.y)*2,b.z-r.z)+(b.y<=r.y?1.35:0);
    if(score<best){best=score;goal=b}
  }
  return goal
}

export class Hud{
  private root:HTMLElement;
  private input:Input;
  private ids:Record<string,HTMLElement>={};
  private note?:Notice;
  private stack:Notice[]=[];
  private expire=0;
  private last=-1;
  private old=-1;
  private eventUntil=0;
  private current='';
  private aim?:Body;
  private updateAim=0;
  private travel=0;
  private on=0;
  mute=false;
  touch=matchMedia('(pointer:coarse)').matches;
  constructor(hud:HTMLElement,input:Input){
    this.input=input;this.root=hud;
    hud.innerHTML=`
    <div id="upper"><div class="sign">${mark}<div><small id="mode"></small><strong id="area"></strong></div></div><div id="timer"></div>
    <div id="tools">${tool('moves','Controls and moves','Gamepad2')}${tool('photo','Photo mode','Camera')}${tool('full','Fullscreen','Maximize')}${tool('pause','Pause menu','Pause')}</div></div>
    <div id="event"><span id="event-title"></span><small id="event-text"></small></div>
    <div id="stats"></div><div id="objective"></div><div id="aside"></div><div id="hint"></div>
    <div id="alt"><div id="number"><em id="metres">0</em><span> M</span></div><small id="high"></small></div>
    <div id="flow"><div id="call"></div><div class="pace"><span><em id="speed">0</em> M/S</span><span id="chain"></span></div>
    <div class="gauge"><div id="energy"></div></div><div class="line"><span>${icon('Zap',13)} FLOW</span><span id="percent"></span></div></div>
    <div id="compass">${icon('Navigation',19)}</div><div id="waypoint"></div><div id="startkeys"></div>
    <div id="hot"></div><div id="touch"></div>
    `;
    hud.querySelectorAll<HTMLElement>('[id]').forEach(n=>this.ids[n.id]=n);
    this.enableTouch();
  }
  reset(){
    this.aim=undefined;this.updateAim=0;this.note=undefined;this.stack=[];this.expire=0;this.old=-1;this.eventUntil=0;this.travel=0;this.mute=false;
    this.ids['startkeys'].replaceChildren();delete this.ids['startkeys'].dataset.render;
  }
  private enableTouch(){
    const t=this.ids.touch;
    t.innerHTML='<div id="stick"><i></i></div>'+(['jump','grip','duck','sprint','align','trick'] as Binding[]).map((k,i)=>'<button data-touch="'+k+'" aria-label="'+k+'">'+icon((['ArrowUp','Grip','ArrowDown','FastForward','Navigation','RotateCcw'] as const)[i],22)+'<b>'+['Jump','Grab','Slide','Run','Aim','Flip'][i]+'</b></button>').join('');
    t.querySelectorAll<HTMLElement>('[data-touch]').forEach(b=>{
      const k=b.dataset.touch as Binding;
      b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.input.setTouch(k,true);b.classList.add('down')};
      b.onlostpointercapture=()=>{this.input.setTouch(k,false);b.classList.remove('down')};
    });
    const joystick=el('#stick',t),nub=el('i',joystick);
    const move=(e:PointerEvent)=>{
      if(!joystick.hasPointerCapture(e.pointerId))return;
      const b=joystick.getBoundingClientRect();
      const x=(e.clientX-b.left-b.width/2)/(b.width*0.37),y=(e.clientY-b.top-b.height/2)/(b.height*0.37),n=Math.max(1,Math.hypot(x,y));
      this.input.joystick={x:x/n,y:y/n};nub.style.transform='translate('+x/n*b.width*0.36+'px,'+y/n*b.width*0.36+'px)';
    };
    joystick.onpointerdown=e=>{joystick.setPointerCapture(e.pointerId);move(e)};
    joystick.onpointermove=move;
    joystick.onlostpointercapture=()=>{this.input.joystick={x:0,y:0};nub.style.transform='none'};
  }
  announce(note:Notice){
    if(this.note?.label===note.label||this.stack.some(n=>n.label===note.label))return;
    if(this.stack.length>3)this.stack.shift();
    this.stack.push(note)
  }
  draw(run:Run,camera:PerspectiveCamera,yaw:number,frameTime:number,performanceText:string,extra=''){
    const h=this.ids,r=run.sim.runner,s=run.profile.settings,o=run.options;
    show(this.root,!this.mute);
    if(this.mute)return;
    const t=frameTime;
    if(t>this.expire){
      this.note=this.stack.shift();
      if(this.note){
        this.expire=t+(this.note.message.length>70?6:2.52);
        h['event-title'].textContent=this.note.label;
        h['event-text'].textContent=this.note.message;
      }
    }
    const minimal=s.minimal;
    this.root.classList.toggle('minimal',minimal);this.root.classList.toggle('contrast',s.contrast);
    this.root.classList.toggle('touch',this.touch);
    show(h.touch,this.touch);show(h.event,!!this.note&&s.captions);
    const area=run.zone;
    h.mode.textContent=modeName(o.mode)+'  /  '+o.difficulty;
    h.area.textContent=run.custom?'Custom route':area===0&&r.y<14?'Signal Yard':regions[area].name;
    show(h.timer,s.timer||run.competitive||o.mode==='style');
    render(h.timer,icon('Timer',16)+'<span>'+time(run.time)+'</span>');
    show(h.stats,s.stats&&!minimal);
    render(h.stats,icon('ArrowDown',14)+r.falls+' falls <i></i> '+Math.floor(r.lost)+' m lost');
    show(h.aside,!!performanceText||!!extra);
    h.aside.textContent=[performanceText,extra].filter(x=>x).join('  ·  ');
    show(h.alt,s.altitude);
    const metres=Math.max(-99,Math.floor(r.y+0.01));h.metres.textContent=metres.toLocaleString('en-US');
    h.high.textContent='BEST  '+Math.floor(Math.max(run.profile.metrics.high,r.high)).toLocaleString('en-US')+' M';
    h.speed.textContent=r.speed.toFixed(1);h.chain.textContent=o.mode==='style'?Math.floor(r.style)+' PTS':r.chain>1?'×'+r.chain+' CHAIN':'';
    const percent=Math.floor(r.flow*100);
    h.percent.textContent=percent+'%';h.energy.style.width=percent+'%';
    this.root.classList.toggle('bright',percent>=70);
    if(r.serial!==this.old){
      this.old=r.serial;
      if(r.event>=MOVE.SLIDE&&r.event!==MOVE.SOFT_LAND&&r.event!==MOVE.REACH&&r.event!==MOVE.RUNNING_LAND){
        this.current=moves[r.event];this.eventUntil=t+1.27;
      }
    }
    show(h.call,t<this.eventUntil);h.call.textContent=this.current;
    const falling=r.vy< -13;
    const iron=o.mode==='iron';
    show(h.hot,falling||iron||!!run.ghost||o.mode==='style');
    h.hot.textContent=falling?'−'+Math.floor(r.drop)+' M   /   '+Math.floor(-r.vy)+' M/S':iron?'FLOOR  '+(run.peak-o.threshold).toFixed(1)+' M':run.ghost?'GHOST  '+time(run.ghost.meta.seconds):Math.floor(r.style)+' PTS';
    h.hot.classList.toggle('risk',falling||iron&&run.risk>o.threshold*0.75);
    const trial=run.sim.trial;
    show(h.objective,!!run.sector&&!minimal&&s.markers);
    if(run.sector)render(h.objective,'<small>'+icon('Flag',13)+' '+esc(run.trialName)+'</small>'+esc(trialText(trial)));
    const keys=this.input.mapping;
    const k=(id:Binding)=>key(this.input.pad?({jump:'A',grip:'X',sprint:'RT',duck:'B',align:'L3',walk:'LT',trick:'Y'} as Partial<Record<Binding,string>>)[id]||keyLabel(keys[id]):keyLabel(keys[id]));
    if(t>this.updateAim||this.last!==r.ground){
      this.last=r.ground;
      if(r.ground||!this.aim)this.aim=nextRoof(run);this.updateAim=t+0.35;
    }
    if(this.aim&&r.ground&&s.markers&&!minimal){
      const a=Math.atan2(this.aim.x-r.x,r.z-this.aim.z)-yaw;
      this.travel=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
      h.compass.style.setProperty('--dir',(a-Math.PI/4)+'rad');
      show(h.compass,this.travel>0.75);
      project.set(this.aim.x,this.aim.y+0.51,this.aim.z).project(camera);
      const visible=project.z>-1&&project.z<1&&Math.abs(project.x)<0.93&&Math.abs(project.y)<0.8&&Math.hypot(r.x-this.aim.x,r.z-this.aim.z)>2.4;
      show(h.waypoint,visible);
      h.waypoint.style.left=50*(1+project.x)+'%';h.waypoint.style.top=50*(1-project.y)+'%';
    }else{show(h.compass,false);show(h.waypoint,false)}
    let msg='';
    const cue=r.cue;
    if(r.ground===43)msg=k('retry')+' Return to relay or find a ladder';
    else if(cue&&cue!==MOVE.KONG&&cue!==MOVE.SAFETY_VAULT){
      const action=cue===MOVE.SWING_LAUNCH||cue===MOVE.POLE_JUMP||cue===MOVE.WALL_JUMP?'jump':cue===MOVE.UNDERBAR||cue===MOVE.LANDING_ROLL?'duck':'grip';
      msg=k(action)+' '+moves[cue];
    }else if(this.travel>0.85&&r.ground)msg=k('align')+' Face the next roof';
    else if(!run.custom&&r.ground&&tutorials[r.ground]){const [action,text]=tutorials[r.ground];msg=k(action)+' '+text}
    else if(falling)msg=k('grip')+' Reach for a ledge';
    else if(r.ground&&run.sim.byId.get(r.ground)?.kind===KIND.FAN)msg=k('jump')+' Jump into the current';
    if(this.touch)msg=msg.replace(/<kbd>.*?<\/kbd>/,'');
    show(h.hint,!!msg&&s.markers&&!minimal&&run.started);
    if(msg)render(h.hint,msg);
    show(h.startkeys,!this.touch&&!minimal&&(!run.started||r.path<2.3));
    if(!run.started||r.path<2.3){
      const walk=this.input.pad?key('LS'):keyLabel(keys.up)+keyLabel(keys.left)+keyLabel(keys.down)+keyLabel(keys.right);
      const rows=[[this.input.pad?walk:key(walk),'Move'],[k('sprint'),'Sprint'],[k('jump'),'Jump'],[k('grip'),'Parkour'],[k('duck'),'Slide'],[this.input.pad?key('RS'):icon('Mouse',16),'Look']];
      render(h.startkeys,rows.map(([a,b])=>'<span>'+a+b+'</span>').join(''))
    }
  }
}
