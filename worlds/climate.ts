import {clear,type LightProfile} from '../shaders/atmosphere.ts';
import {yard,type Finish} from './architecture.ts';

type Climate={sky:LightProfile,kit:Finish};
function palette(sky:Partial<LightProfile>,kit:Partial<Finish>):Climate{
  return {sky:{...clear,...sky},kit:{...yard,...kit}}
}
export const climates:Climate[]=[
  palette({},{}),
  palette({zenith:'#1b5893',sky:'#78b3e1',haze:'#ffe4bc',cloud:'#fff4da',shade:'#a6a8b9',vector:[-0.87,0.64,-0.67],sun:'#ffcc87',ambient:1.89,intensity:3.9,fog:0.0081},
    {concrete:'#dfd0b9',primary:'#e94711',rail:'#ffa926',shade:'#2f3844',wall:'#4f7c83'}),
  palette({zenith:'#0e3f8f',sky:'#4884d0',haze:'#edc1bc',cloud:'#ffeecb',shade:'#777ea9',vector:[-0.23,0.37,-0.8],sun:'#ffa671',ambient:1.66,intensity:3.68,fog:0.0063},
    {concrete:'#e7c9ba',primary:'#f34731',rail:'#80d9cb',wall:'#3776ae',fascia:'#6e6f97'}),
  palette({zenith:'#161b39',sky:'#414565',haze:'#c58c7c',cloud:'#fa965d',shade:'#625266',sun:'#ff9765',vector:[0.66,0.62,-0.83],ambient:1.83,intensity:3.34,fog:0.0098},
    {concrete:'#9fadb9',primary:'#ec400e',rail:'#faaf2f',wall:'#59637d',shade:'#222332',fascia:'#182e45'}),
  palette({zenith:'#1186be',sky:'#51c2e7',haze:'#dbefdb',cloud:'#fff8e3',shade:'#79c3b9',sun:'#ffe3b9',vector:[0.37,0.96,-0.62],ambient:1.87,intensity:3.3,fog:0.0092},
    {concrete:'#dae1c8',primary:'#ff7839',rail:'#ffd856',wall:'#367e69',fascia:'#436b61',shade:'#134543'}),
  palette({zenith:'#162d62',sky:'#954f91',haze:'#ffac81',cloud:'#ffd495',shade:'#715479',sun:'#ffad7c',vector:[0.61,0.34,0.77],ambient:1.49,intensity:3.63,fog:0.0067},
    {concrete:'#e9e1cc',primary:'#ffac2f',rail:'#40bace',wall:'#34638c',fascia:'#663e6b'}),
  palette({zenith:'#101932',sky:'#263b65',haze:'#6e90ad',cloud:'#b8bbcc',shade:'#3d4965',sun:'#b6cefa',vector:[0.26,0.63,-0.46],ambient:1.99,intensity:2.04,fog:0.0242},
    {concrete:'#9aa9b8',primary:'#f75a39',rail:'#faed50',wall:'#47658b',fascia:'#3e455b',shade:'#252d46'}),
  palette({zenith:'#111443',sky:'#2651aa',haze:'#99bde6',cloud:'#e5cfec',shade:'#5f79b0',vector:[-0.64,0.83,0.76],ambient:1.7,sun:'#eddbfb',intensity:2.94,fog:0.0063},
    {concrete:'#c4d4e6',primary:'#6adaff',rail:'#f08b52',wall:'#323f8c',shade:'#1c2651',fascia:'#1a2d46'}),
  palette({zenith:'#6e53be',sky:'#b288ec',haze:'#ffd5db',cloud:'#ffe3d1',shade:'#be84ca',sun:'#ffe2b5',vector:[0.57,0.57,-0.55],ambient:1.95,intensity:2.89,fog:0.0072},
    {concrete:'#e8dccf',primary:'#f34273',rail:'#dfa55d',wall:'#ab4ca5',fascia:'#724f81',shade:'#543676'}),
  palette({zenith:'#0758b0',sky:'#30a6ec',haze:'#fff1cf',cloud:'#fff4e7',shade:'#88b1da',vector:[-0.56,0.34,-0.96],sun:'#ffcf8d',ambient:2.04,intensity:3.72,fog:0.0052},
    {concrete:'#fff6d6',primary:'#eda02e',rail:'#ff7732',wall:'#426ba7',fascia:'#517292',shade:'#243c64'}),
];
