// Simulation times in 120 Hz ticks. Camera keys are side, height, trailing
// distance, horizontal lookahead, aim height and vertical field of view.
export const shots=[
  {id:'yard',path:'yard',start:0,end:54,frames:62,from:[.99,.56,2.5,-.24,1.37,48],to:[-.25,1.63,4.44,3.53,1.72,55]},
  {id:'vault',path:'yard',start:54,end:213,frames:69,from:[3.54,1.35,2.4,.66,.87,41],to:[4.03,1.18,-1.97,.36,.89,41]},
  {id:'swing',path:'yard',start:808,end:975,frames:78,from:[-1.51,1.32,3.28,.88,1.09,48],to:[-1.71,1.93,3.26,1.56,1.16,49],photo:32,dir:[1,0]},
  {id:'mantle',path:'yard',start:1011,end:1219,frames:79,from:[-3.6,1.93,2.48,.74,1.05,44],to:[-4.5,2.31,2.36,.65,1,44],dir:[0,1]},
  {id:'balance',path:'yard',start:1196,end:1406,frames:60,from:[1.63,4.8,3.72,.44,.79,48],to:[-.51,7.68,1.9,.37,.6,46],dir:[0,1]},
  {id:'slide',path:'slide',start:10,end:194,frames:72,from:[2.5,.98,-3.17,.57,.82,38],to:[3.24,1.1,.81,.32,.82,46]},
  {id:'wall',path:'wall',start:39,end:210,frames:72,from:[-3.75,1.6,2.79,1.07,1.05,38],to:[-3.73,1.17,-1.84,.74,.84,44]},
  {id:'twist',path:'twist',start:32,end:180,frames:86,from:[3.08,.97,1.4,.36,.95,44],to:[3.23,1.67,-2.29,.31,.9,39]},
  {id:'roll',path:'roll',start:0,end:158,frames:69,from:[4.41,1.99,-2.8,.8,.92,51],to:[3.61,1.34,.68,.55,.74,42]},
  {id:'drop',path:'drop',zone:97,start:128,end:379,frames:75,from:[1.73,2.89,2.62,.01,.9,65],to:[.24,4.47,-.69,.01,.99,70]},
  {id:'skyward',path:'vista',zone:108,start:1,end:226,frames:72,from:[1.87,.62,1.1,.11,1.39,37],to:[3.07,2.15,3.36,1.77,1.87,49]},
  {id:'switchback',photo:11,path:'challenge',courier:4,start:47,end:258,frames:99,from:[-1.97,3.5,5.65,2.9,1.42,50],to:[-4.8,2.43,3.43,1.18,1.22,46],dir:[.4,-.917]},
  {id:'turntable',photo:56,path:'challenge',courier:7,start:325,end:610,frames:99,from:[-2.56,3.74,6.66,1.6,1.54,50],to:[3.23,2.48,4.45,2.2,1.63,52],dir:[1,0],dusk:true},
  {id:'shards',photo:17,path:'challenge',courier:0,start:38,end:334,frames:99,from:[3.85,2.1,3.5,1.62,1.78,50],to:[-2.32,3.1,4.3,1.72,1.54,50]},
  ...Array.from({length:10},(_,i)=>({
    id:'region-'+i,path:'ascent',zone:i*12+[1,2,0,0,1,2,2,1,2,1][i],
    start:6,end:245,frames:65,photo:[33,22,58,59,59,59,46,30,23,32][i],
    from:[i%2?2.57:-2.45,1.91,4.34,1.35,1.07,46],
    to:[i%2?3.77:-3.62,1.21,1.91,1.02,1.04,47]
  }))
]
