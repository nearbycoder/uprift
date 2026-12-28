import '@fontsource/barlow-condensed/latin-800-italic.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource-variable/manrope';
import './ui/play.css';
import {loadModule,PhysicsClock,Simulation} from '../engine/runtime.ts';
import {defaultKeys,Input} from '../engine/input/controls.ts';
import {View,type Quality} from '../engine/rendering/view.ts';
import {cameraDefaults} from '../engine/rendering/camera.ts';
import {Instruments} from '../engine/rendering/instruments.ts';
import {MOVE} from '../engine/abi.ts';

import {Stream,ascent,yard} from '../worlds/stream.ts';
import {anchor,layer,band,jetstream} from '../worlds/atlas.ts';

const canvas=document.querySelector('canvas')!;
const ui=document.querySelector<HTMLDivElement>('#ui')!;
const query=new URLSearchParams(location.search);
const state={...cameraDefaults};
const style={colors:{}};
const names=Object.keys(MOVE).map(name=>name.replaceAll('_',' '));

async function start(){
  ui.innerHTML='<div class="load">UPRIFT</div>';
  const view=new View(canvas,state,Number(query.get('q')??1) as Quality,query.has('gl'));
  const [sim]=await Promise.all([loadModule(import.meta.env.BASE_URL+'uprift.wasm').then(m=>Simulation.create(m)),view.init(style,n=>ui.dataset.loading=''+n)]);
  const clock=new PhysicsClock();
  const stream=new Stream(sim,query.has('yard')?yard:ascent);
  const goto=(j:number)=>{
    const start=j<0?{x:0,y:0,z:0}:anchor(j);
    stream.load(start.y,true);sim.spawn(start);sim.tick({});
    const next=sim.byId.get((j+1)*100+1);
    view.chase.reset(j<0||!next?0:Math.atan2(next.x-start.x,start.z-next.z));
    view.avatar.reset();
    view.build(sim,band(start.y));
  };
  goto(+(query.get('sector')??-1));
  ui.innerHTML='<header>UPRIFT <small> / &nbsp; SIGNAL YARD</small></header><div id="score"></div><footer>WASD &nbsp; Run　 SHIFT &nbsp; Sprint　 SPACE &nbsp; Jump　 E &nbsp; Parkour　 C &nbsp; Slide　 R &nbsp; Restart</footer><div id="chip"></div>';
  const score=document.getElementById('score')!;
  const chip=document.getElementById('chip')!;
  const instruments=new Instruments(document.body);
  instruments.training=query.has("training");instruments.debug=query.has("debug");
  const input=new Input(canvas,defaultKeys,action=>{
    if(action==='debug') instruments.debug=!instruments.debug;
    if(action==='retry'){sim.spawn({x:0,y:0,z:0});view.chase.reset();view.avatar.reset()}
    if(action==='view')state.firstPerson=!state.firstPerson;
    if(action==='side')state.side*=-1;
  });
  input.enabled=true;
  let last=0,count=0,prev=0;
  function tick(t:number){
    const dt=(t-last)/1000;last=t;
    input.poll(dt);view.chase.rotate(input);input.resetLook();
    let steps=0;const begin=performance.now();
    const version=stream.revision;
    const a=clock.advance(dt,()=>{steps++;sim.tick({...input.sample(view.chase.yaw),...jetstream(band(sim.runner.y),sim.runner.time)});stream.load(sim.runner.y)});
    if(stream.revision!==version||view.region!==band(sim.runner.y))view.build(sim,band(sim.runner.y));
    instruments.meter(dt,performance.now()-begin,steps);
    const r=sim.runner;
    view.frame(sim,a,Math.min(dt,0.1));
    instruments.draw(sim,view.chase.camera,view.renderer,view.backend);
    score.innerText=r.y.toFixed(1)+' M  /  '+r.speed.toFixed(1)+' M/S  /  '+(names[r.event]??'');
    count++;
    if(t-prev>700){chip.innerText=view.backend+' / '+Math.floor(count*1000/(t-prev))+' FPS';prev=t;count=0}
    requestAnimationFrame(tick)
  }
  if(import.meta.env.DEV)Object.assign(window,{lab:{sim,view,input,stream,goto}});
  requestAnimationFrame(tick);
}
start().catch(e=>{console.error(e);ui.innerText='UPRIFT needs WebGPU or WebGL 2 and WebAssembly. '+e.message});
