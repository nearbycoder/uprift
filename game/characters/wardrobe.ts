import type {Outfit} from '../../engine/animation/rig.ts';
import type {Profile,Wardrobe} from '../progression/profile.ts';

export const cast=[
  ['Iri','Post runner','Learned the roof route by delivering breakfast before the streets lifted.','#b56a4e','#231b28',0,0,0,0],
  ['Sol','Rigger','Carries a pocket spirit level. Calls everything a little crooked.','#86513c','#231b24',3,1,3,1],
  ['Nima','Roof gardener','Collects letters that smell of distant places.','#d08768','#34242a',5,0,7,3],
  ['Pax','Sign painter','Left a tiny signature under every arrow in the yard.','#603828','#d3c4a7',2,4,5,2],
  ['Kite','Tower technician','Knows which direction the wind blows by the sound of a cable.','#df9c74','#86351d',1,2,12,0],
  ['Tavi','Night driver','Parked the last train before the city let go. Still has the keys.','#b97053','#170f1d',4,3,1,1],
  ['Edda','Weather reader','Puts a name and a date on every gust that catches her.','#edb992','#f5d1ae',6,0,10,3],
  ['Zen','Archivist','Has never lost a single piece of mail. Lost the building once.','#8b5642','#304157',3,4,13,2],
  ['Rue','Bell tuner','Climbs by ear. Can hear a loose stair from the floor below.','#cf8964','#76352e',5,1,8,1],
  ['Oro','Cartographer','Draws tomorrow’s skyline on the back of yesterday’s receipts.','#4c302a','#ece8d7',7,0,14,3]
].map(([name,job,bio,skin,hair,cut,hat,coat,pack])=>({name:String(name),job:String(job),bio:String(bio),skin:String(skin),hair:String(hair),cut:+cut,hat:+hat,coat:+coat,pack:+pack}));

export const colors=['#ff4a18','#83cde4','#dae932','#027e82','#ebddc0','#d62644','#252a3b','#f9bd22','#a972e4','#41dfa7','#3453e2','#f16584','#ef963a','#42678c','#f5f3ed','#221e27','#ee5bae','#7eac5e'];
const shades=['Flare','Glacier','Citron','Estuary','Oat','Cherry','Ink','Taxi','Orchid','Mint','Relay blue','Blush','Canyon','Steel','Chalk','Obsidian','Fuchsia','Olive'];
const cuts=['Topknot','Crop','Twin buns','Curls','Sweep','Braids','Braid & bun','Halo'];
const hats=['None','Peak cap','Knit hat','Bucket','Headband'];
const bags=['Letter pack','Bottle rack','Map tubes','No pack'];
const poses=['Two hands','Wave','Salute','Skyline'];
const gaits=['Compact','Looser','Sprinter','Wide'];
export const categories:Record<string,{label:string,options:string[]}>={
  cut:{label:'Haircut',options:cuts},hair:{label:'Hair colour',options:shades},
  hat:{label:'Headwear',options:hats},cap:{label:'Hat colour',options:shades},
  shell:{label:'Windbreaker',options:shades},shirt:{label:'Shirt',options:shades},
  cargo:{label:'Trousers',options:shades},shoes:{label:'Shoes',options:shades},
  gloves:{label:'Gloves',options:shades},bag:{label:'Bag',options:bags},
  pack:{label:'Bag colour',options:shades},lens:{label:'Goggles',options:shades},
  stripe:{label:'Stripes',options:shades},badge:{label:'Patches',options:shades},
  trail:{label:'Streamer',options:shades},gait:{label:'Running form',options:gaits},pose:{label:'Victory',options:poses}
};
export const itemCount=Object.values(categories).reduce((total,slot)=>total+slot.options.length,0);
export function rank(profile:Profile){
  return Math.min(12,Math.floor(profile.metrics.freeZone+profile.achievements.length/3+profile.finds.length/4+profile.trials.length/6))
}
export function cost(slot:string,i:number){
  return slot==='gait'||slot==='pose'?i*2:categories[slot]?.options===shades&&i>=9?i-8:0;
}
export function outfit(d:Wardrobe,trail=true):Outfit{
  const person=cast[d.courier]??cast[0],slots=d.items;
  const pick=(name:string,base:string)=>colors[slots[name]]??base;
  const shade=pick('hair',person.hair),coat=pick('shell',colors[person.coat]);
  const cap=pick('cap',d.courier%2?coat:'#2b3549');
  const bag=slots.bag??person.pack;
  const accent=pick('badge','#dcff42'),stripe=pick('stripe','#fff3da');
  const hat=slots.hat??person.hat,cut=slots.cut??person.cut;
  const hide=new Set(['braids','duo','fringe','curls','knot','tie','cap','wool','bucket','band','post','canister']);
  if(cut===0||cut===6){hide.delete('knot');hide.delete('tie')}
  if(cut===2)hide.delete('duo');
  if(cut===3||cut===7)hide.delete('curls');
  if(cut===4||cut===7)hide.delete('fringe');
  if(cut===5||cut===6)hide.delete('braids');
  if(hat>0){
    hide.delete(['','cap','wool','bucket','band'][hat]);
    if(hat<=3)for(const key of ['knot','duo','tie','fringe','curls'])hide.add(key)
  }
  if(bag===1)hide.delete('canister');
  if(bag===2)hide.delete('post');
  if(bag===3)for(const key of ['pack','webbing','badge'])hide.add(key);
  if(!trail)hide.add('streamer');
  const color={
    skin:person.skin,hair:shade,knot:shade,braids:shade,duo:shade,fringe:shade,curls:shade,shell:coat,
    hood:slots.shell!=null||d.courier?coat:'#c7301d',tie:coat,cap,wool:cap,bucket:cap,band:cap,
    shirt:pick('shirt','#eee4cb'),cargo:pick('cargo',d.courier%3===1?'#293e58':'#252b39'),
    shoes:pick('shoes','#f1f2e7'),stripe:stripesOrShell(slots,coat),stripes:stripe,sock:stripe,
    gloves:pick('gloves','#293247'),pack:pick('pack',d.courier%3===2?'#583c43':'#283342'),canister:accent,
    badge:accent,lens:pick('lens',d.courier%2?'#e67248':'#25a5bd'),tag:accent,
  };
  return {colors:color,hide:[...hide],hat:hat!==0,hair:cut,gait:slots.gait??0,pose:slots.pose??0,trail:pick('trail',coat)}
}
function stripesOrShell(slots:Record<string,number>,coat:string){return colors[slots.stripe]??coat}
