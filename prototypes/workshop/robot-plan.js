// План комнаты для цеха, который построил layout.js: какие куски стоят в стенах, что на них висит и где на полу идут дорожки.
import {BAY} from './robot-walls.js';
const {round,min}=Math;
/** Янтарные линии: насколько от левой стены отходит проход к экрану задач, насколько линия не доходит до экрана и до круга ожидания. */
const GUIDE={aisle:5,screen:{turn:3.3,stop:2.3},wait:1.7};
/** Две линии от ворот к местам, где человек нужен больше всего: прямо к задачам, которые его ждут, и вдоль левой стены к экрану со всеми задачами. */
const guides=({W,D,door,wait,board})=>{const turn=-W/2+GUIDE.aisle,back=-D/2+GUIDE.screen.turn;return [[[-W/2-1.2,door.z],[min(...wait.map(s=>s.cube.x))-GUIDE.wait,door.z]],[[turn,door.z-.6],[turn,back],[board.x,back],[board.x,-D/2+GUIDE.screen.stop]]]};
/** Стены стеклянные. Глухие только те куски, где что-то висит или стоит вплотную: за экраном задач и в углу у сейфов. Буквы те же, что в robot-walls.js. */
const glass=n=>'w'.repeat(n),SCREEN=4,SAFES=2;
/** Два люка в крыше: ближе к воротам и на дальнем конце цеха. Середина люка стоит там, где нет фермы, а фермы стоят через один кусок от левой стены. */
const skydoors=(across,deep)=>{const n=2*round((across*.28-1)/2)+1;return [n,across-n].map(i=>({x:(i-across/2)*BAY,z:deep%2*BAY/2}))};
/** L: план из layout.js, names: названия этапов. */
export const plan=(L,names)=>{const {W,D,door,returns}=L,across=round(W/BAY),deep=round(D/BAY),gate=round((D/2-door.z)/BAY)-1;
 // Ворота занимают два куска левой стены. Ближние к передней стене куски идут первыми.
 const left=glass(gate)+'G'+glass(deep-gate-2-SAFES)+'s'.repeat(SAFES),beside=glass((across-SCREEN)/2);
 return {W,D,zones:L.zones.map((z,i)=>({x:z.x,z:z.z,w:z.w,d:z.d,name:names[i]})),walls:{back:beside+'s'.repeat(SCREEN)+beside,left,right:glass(deep),front:glass(across)},
  // Часы висят по обе стороны от экрана, чтобы он не закрывал табличку со временем. У каждых свой кусок стены, поэтому на стойку между кусками они не попадают.
  ware:[['back',-1.5*BAY,'utc',.98],['back',1.5*BAY,'here',.98]],
  guides:guides(L),skydoors:skydoors(across,deep),back:returns.map(r=>r.path)}};
