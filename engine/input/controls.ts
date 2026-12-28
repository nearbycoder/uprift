import type { Controls } from '../abi.ts';
export const defaultKeys={
  up:'KeyW',left:'KeyA',down:'KeyS',right:'KeyD',jump:'Space',grip:'KeyE',sprint:'ShiftLeft',
  duck:'KeyC',walk:'KeyQ',trick:'KeyF',dive:'KeyX',retry:'KeyR',anchor:'KeyT',replay:'KeyL',
  align:'KeyZ',photo:'KeyP',view:'KeyV',side:'KeyB',guide:'Tab',debug:'Backquote',fullscreen:'F11',hud:'KeyH',menu:'Escape'
};
export type Binding=keyof typeof defaultKeys;
export type Keymap=Record<Binding,string>;
export const keyLabel=(key:string)=>key.replace(/^Key|^Digit/,'').replace('ShiftLeft','Shift').replace('ControlLeft','Ctrl').replace('Backquote','`').replace('Escape','Esc').replace('Arrow','');
const axis=(n:number)=>Math.sign(n)*Math.max(0,(Math.abs(n)-0.16)/0.84);
const pads:Partial<Record<Binding,number>>={jump:0,grip:2,sprint:7,duck:1,walk:6,trick:3,dive:5,retry:12,anchor:13,photo:8,side:4,menu:9,view:11,align:10,guide:14,replay:15};
export class Input {
  private abort=new AbortController();
  private keys=new Set<string>();
  private pressed=new Set<Binding>();
  private last=new Set<Binding>();
  private gamepad=new Set<Binding>();
  private drag:number|null=null;
  private tab:HTMLCanvasElement;
  private hook:(action:Binding)=>void;
  enabled=false;
  capture=true;
  mapping:Keymap;
  touch=new Set<Binding>();
  joystick={x:0,y:0};stick={x:0,y:0};
  lookX=0;lookY=0;wheel=0;
  pad=false;
  constructor(tab:HTMLCanvasElement,keys:Keymap,hook:(action:Binding)=>void) {
    this.tab=tab;this.mapping=keys;this.hook=hook;
    const opts={signal:this.abort.signal};
    window.addEventListener('keydown',e=>{
      if(e.metaKey || e.altKey || e.ctrlKey&&e.code!=='ControlLeft' || e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;
      const key=this.match(e.code);
      if(!key&& !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;
      if(!this.enabled&&key!=='menu')return;
      if(key!=='menu')e.preventDefault();
      if(e.repeat)return;
      this.keys.add(e.code);
      if(key)this.push(key);
    },opts);
    window.addEventListener('keyup',e=>this.keys.delete(e.code),opts);
    window.addEventListener('blur',()=>this.clear(),opts);
    tab.addEventListener('pointerdown',e=>{
      if(!this.enabled)return;
      if(e.button===2){this.setTouch('grip',true);return}
      this.drag=e.pointerId;
      if(this.capture&&e.pointerType==='mouse' && !document.pointerLockElement)this.lock();
      if(!document.pointerLockElement)try{tab.setPointerCapture(e.pointerId)}catch{}
    },opts);
    window.addEventListener('pointerup',e=>{
      if(this.drag===e.pointerId)this.drag=null;
      if(e.button===2)this.setTouch('grip',false);
    },opts);
    window.addEventListener('pointermove',e=>{
      if(!this.enabled||document.pointerLockElement!==tab&&e.pointerId!==this.drag)return;
      if(Math.abs(e.movementX)>430||Math.abs(e.movementY)>430)return;
      this.lookX+=e.movementX;this.lookY+=e.movementY;
    },opts);
    tab.addEventListener('wheel',e=>{if(this.enabled){this.wheel+=e.deltaY;e.preventDefault()}},{...opts,passive:false});
    tab.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  }
  lock(){try{this.tab.requestPointerLock?.()?.catch(()=>{})}catch{}}
  match(code:string):Binding|undefined{
    if(code==='ShiftRight'&&this.mapping.sprint==='ShiftLeft')return 'sprint';
    if((code==='ControlLeft'||code==='ControlRight')&&this.mapping.duck==='KeyC'&&!Object.values(this.mapping).includes(code))return 'duck';
    return (Object.keys(this.mapping) as Binding[]).find(k=>this.mapping[k]===code)
  }
  push(k:Binding){
    this.pressed.add(k);
    if(!(k in {jump:1,grip:1,duck:1,sprint:1,trick:1,dive:1,walk:1,up:1,down:1,left:1,right:1})) this.hook(k);
  }
  setTouch(k:Binding,active:boolean){if(active){this.touch.add(k);this.push(k)}else this.touch.delete(k)}
  held(k:Binding){
    return this.keys.has(this.mapping[k])||this.touch.has(k)||this.gamepad.has(k)||k==='duck'&&this.mapping.duck==='KeyC'&&this.keys.has('ControlLeft')&&this.match('ControlLeft')==='duck'||k==='sprint'&&this.mapping.sprint==='ShiftLeft'&&this.keys.has('ShiftRight');
  }
  poll(dt:number){
    const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected);
    this.pad=!!pad;
    this.gamepad.clear();this.stick.x=this.stick.y=0;
    const look=dt*800;
    if(pad) {
      this.stick.x=axis(pad.axes[0]??0);this.stick.y=axis(pad.axes[1]??0);
      this.lookX+=axis(pad.axes[2]??0)*look;
      this.lookY+=axis(pad.axes[3]??0)*look;
      for(const key of Object.keys(pads) as Binding[]){
        if(pad.buttons[pads[key]!]?.pressed){
          this.gamepad.add(key);
          if(!this.last.has(key)&&(this.enabled||key==='menu'))this.push(key);
        }
      }
    }
    this.last.clear();this.gamepad.forEach(key=>this.last.add(key));
    this.lookX+=look*(+this.keys.has('ArrowRight')- +this.keys.has('ArrowLeft'));
    this.lookY+=look*(+this.keys.has('ArrowDown')- +this.keys.has('ArrowUp'));
  }
  sample(yaw:number,assist=true,autoRun=false):Partial<Controls>{
    const side=+this.held('right')- +this.held('left')+this.joystick.x+this.stick.x;
    const forward=+this.held('up')- +this.held('down')-this.joystick.y-this.stick.y;
    const n=Math.max(1,Math.hypot(side,forward)),x=Math.sin(yaw),z=-Math.cos(yaw);
    const input={x:(forward*x-side*z)/n,z:(side*x+forward*z)/n,forward:forward/n,side:side/n,
      aim_x:x,aim_z:z,jump:+this.pressed.has('jump'),held:+this.held('jump'),grip:+this.held('grip'),
      sprint:+(this.held('sprint')!==autoRun),duck:+this.held('duck'),press:+this.pressed.has('duck'),
      walk:+this.held('walk'),trick:+this.pressed.has('trick'),dive:+this.pressed.has('dive'),assist:+assist};
    this.pressed.clear();
    return input;
  }
  resetLook(){this.lookX=this.lookY=this.wheel=0}
  clear(){this.keys.clear();this.pressed.clear();this.touch.clear();this.joystick.x=this.joystick.y=0;this.resetLook();this.drag=null}
  dispose(){this.abort.abort()}
}
