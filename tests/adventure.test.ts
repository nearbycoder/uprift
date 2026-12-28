import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {pilot} from '../editor/pilot.ts'
import {Simulation} from '../engine/runtime.ts'
import {Run} from '../game/session.ts'
import {blank} from '../game/progression/profile.ts'
import {defaults} from '../game/modes/catalog.ts'
import {yardLine} from '../game/movement/yard-line.ts'
import {HEIGHT,regions} from '../worlds/atlas.ts'
import {Trace} from '../engine/replay/trace.ts'

const m=await WebAssembly.compile(readFileSync('public/uprift.wasm'));

test('a single Adventure session streams the entire world and records a complete finish',async t=>{
 const sim=await Simulation.create(m),p=blank();
 let finished=0;
 const run=new Run(sim,p,defaults,{saved(){},notify(){},finish(){finished++}});
 const r=sim.runner;
 const drive=yardLine(sim);
 for(let i=0;i<3000&&r.ground!==19;i++)run.step(drive()!);
 assert.equal(r.ground,19);
 assert.equal(run.done,false);
 assert.equal(p.resume?.point.y,14);
 for(let j=0;j<120;j++){
   for(let i=0;i<32;i++)run.step({});
   assert.equal(run.sector,j+1);
   let wait=0;
   for(let next=1;next<=20;next++){
     const id=100*(j+1)+next;
     for(let age=0;age<470&&r.ground!==id;age++){
       const target=sim.byId.get(id);
       assert.ok(target,'Missing the landing on '+j+' / '+next);
       run.step(pilot(sim,target,wait--));
     }
     assert.equal(r.ground,id,'Failed to land on '+j+' / '+next+' at '+r.y+' m');
     wait=2;
   }
   assert.equal(run.done,j===119);
   assert.equal(run.resets,1);
 }
 assert.equal(run.zone,regions.length-1);assert.equal(finished,1);
 assert.deepEqual(p.story,Array.from({length:10},(_,k)=>k));
 assert.equal(p.metrics.finishes,1);assert.equal(p.resume,null);
 assert.ok(run.clean);assert.ok(run.best);assert.equal(p.records.length,1);
 const ghost=Trace.parse(run.trace.binary());
 assert.equal(ghost.sample(0)?.y,0);assert.equal(ghost.sample(run.elapsed+0.1)?.y,HEIGHT);
 t.diagnostic('Finished in '+run.elapsed.toFixed(2)+' s without resets, '+p.trials.length+' trials and '+p.moves.length+' unique actions');
})
