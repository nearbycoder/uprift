import type {Settings} from '../progression/profile.ts';
import {keyLabel,type Binding} from '../../engine/input/controls.ts';
import {padNames,type PadAction,type Source} from '../../engine/input/pad.ts';
import {esc,icon,key, type SymbolName} from './dom.ts';

const glyphs=new Map<string,string>();
export function xbox(id:number,press=false){
  const text=padNames[id];
  if(!text)return '';
  const k=text+press;
  if(glyphs.has(k))return glyphs.get(k)!;
  const desc=press&&[10,11].includes(id)?text+' click':text;
  let body=text,cls='face';
  if(id>=4&&id<8)cls=id<6?'bumper':'trigger';
  if(id===8||id===9){cls='system';body=icon(id===8?'Copy':'Menu',13)}
  if(id===10||id===11){cls='analog';if(press)body+='<i></i>'}
  if(id>=12){
    cls='dpad';
    body='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" style="transform:rotate('+[0,180,270,90][id-12]+'deg)" aria-hidden="true"><path d="M8 1h8v7h7v8h-7v7H8v-7H1V8h7z" fill="#111d2a" stroke="#d5deeb" stroke-linejoin="round" stroke-width="1.35"/><path d="M9 2h6v8H9z" fill="#e1ff40"/></svg>';
  }
  const html='<kbd title="'+desc+'" aria-label="'+desc+'" class="xbox '+cls+'" data-key="'+text+'">'+body+'</kbd>';
  glyphs.set(k,html);return html
}
export const touchLabels:Partial<Record<Binding,string>>={sprint:'Run',walk:'Aim slow',align:'Align',grip:'Grab',jump:'Jump',duck:'Slide',trick:'Flip',dive:'Dive',up:'Push up',retry:'Return',anchor:'Anchor',photo:'Photo mode',replay:'Replay',view:'View',side:'Shoulder',guide:'Guide',menu:'Pause'};
export const touchIcons:Partial<Record<Binding,SymbolName>>={sprint:'FastForward',walk:'Crosshair',align:'Navigation',grip:'Grip',jump:'ArrowUp',duck:'ArrowDown',trick:'RotateCcw',dive:'MoveUpRight'};
export const devices:Record<Source,string>={keyboard:'Keyboard & mouse',gamepad:'Xbox controller',touch:'Touch'};
export function prompt(s:Settings,kind:Source,id:Binding){
  if(kind==='gamepad'){
    if(['up','down','left','right'].includes(id))return xbox(10);
    const index=s.padMap[id as PadAction];
    if(index===undefined)return '<small>Menu</small>';
    return xbox(index,true)
  }
  if(kind==='touch'){
    const title=touchLabels[id];
    if(!title)return '<small>Menu</small>';
    const name=touchIcons[id];
    return '<kbd class="glass-key">'+(name?icon(name,14):'')+esc(title)+'</kbd>'
  }
  return key(keyLabel(s.keys[id]))
}
export function movePrompt(s:Settings,kind:Source){
  if(kind==='gamepad')return xbox(10);
  if(kind==='touch')return key('Stick');
  return key(keyLabel(s.keys.up)+keyLabel(s.keys.left)+keyLabel(s.keys.down)+keyLabel(s.keys.right))
}

// Each physical control has an independent locator so the layout reflects
// the real buttons/axes being used, including remapped controls.
export function diagram(){
  return '<div class="pad-art" role="img" aria-label="Live Xbox controller. Left stick moves and right stick looks.">'+
  '<svg class="pad-silhouette" viewBox="0 0 320 162" fill="none"><defs><linearGradient id="cover" x2="0" y2="1"><stop stop-color="#455464"/><stop offset="1" stop-color="#18212f"/></linearGradient></defs>'+
  '<path d="M53 31Q73 21 103 25L121 34H199L217 25Q247 21 267 31L287 53Q303 87 303 133C302 151 291 158 280 153Q267 148 242 118H78Q53 148 40 153C29 158 18 151 17 133Q17 87 33 53Z" fill="url(#cover)" stroke="#788795" stroke-width="1.4"/>'+
  '<path d="M22 138Q38 106 55 89M298 138Q282 106 265 89M130 118L150 126H170L190 118" stroke="#111b27" stroke-width="2"/>'+
  '<circle cx="68" cy="65" r="25" stroke="#718192" fill="#131f2e"/><circle cx="204" cy="99" r="23" stroke="#718192" fill="#131f2e"/>'+
  '<circle cx="115" cy="99" r="22" stroke="#718192" fill="#131f2e"/><path d="M108 82h14v10h10v14h-10v10h-14v-10H98V92h10z" fill="#46566b"/>'+
  '<circle cx="160" cy="47" r="10" stroke="#8ca2ba" fill="#1b2734"/><path d="m155 47 5-4 5 4m-10 4 5-4 5 4" stroke="#ff6b32" stroke-width="2"/></svg>'+
  [[254,88],[277,65],[231,65],[254,42],[99,30],[221,30],[74,11],[246,11],[132,65],[188,65],[68,65],[204,99],[115,86],[115,112],[102,99],[128,99]].map(([x,y],i)=>'<i class="part" data-pad="'+i+'" style="left:'+x/3.2+'%;top:'+y/1.62+'%">'+(i<12?xbox(i):'')+'</i>').join('')+'</div>'
}
