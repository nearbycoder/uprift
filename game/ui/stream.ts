import type {Input} from '../../engine/input/controls.ts';

export class PadMenu{
  private pressed=new Set<number>();
  private until=0;
  tick(input:Input,root:HTMLElement,time:number,back:()=>void,longPress:boolean){
    if(!input.pad)return;
    const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>p?.connected);
    if(!pad)return;
    const down=(i:number)=>pad.buttons[i]?.pressed??false;
    const edge=(i:number)=>down(i)&&!this.pressed.has(i);
    let step=(+edge(13)- +edge(12));
    if(time>this.until&&Math.abs(input.stick.y)>0.48){step=Math.sign(input.stick.y);this.until=time+0.22}
    const offset= +edge(15)- +edge(14);
    const choice=root.querySelectorAll<HTMLElement>('button:enabled,input:enabled,select:enabled,a[href]');
    if(choice.length){
      const current=document.activeElement as HTMLElement;
      const i=Array.from(choice).indexOf(current);
      if(step){const e=choice[(i+step+choice.length)%choice.length];e.focus();e.scrollIntoView({block:'nearest'})}
      else if(offset&&current instanceof HTMLSelectElement){
        current.selectedIndex=Math.max(0,Math.min(current.length-1,current.selectedIndex+offset));current.dispatchEvent(new Event('change',{bubbles:true}))
      }else if(offset&&current instanceof HTMLInputElement&&current.type==='range'){
        if(offset<0)current.stepDown(2);else current.stepUp(2);
        current.dispatchEvent(new Event('input',{bubbles:true}))
      }else if(offset&&i!==-1){choice[(i+offset+choice.length)%choice.length].focus()}
      if(edge(0)&&!longPress){if(i===-1)choice[0].focus();else current.click()}
      if(edge(1))back();
    }
    this.pressed.clear();pad.buttons.forEach((b,j)=>{if(b.pressed)this.pressed.add(j)})
  }
}
