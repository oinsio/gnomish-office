// План комнаты для цеха, который построил layout.js: какие куски стоят в стенах, что на них висит и где на полу идут дорожки.
import {BAY} from './robot-walls.js';
const {round,abs,min,max}=Math;
/** Рисунок стены от середины к углам. Буквы те же, что в robot-walls.js: w окно, s глухой кусок, v с решёткой, d с трубами. */
const BACK='wwvwwdwwsww',FRONT='wwswwvww',SIDE='vsdsvsds';
const spread=(n,pattern,mid=0)=>Array.from({length:n},(_,i)=>{const far=abs(i-(n-1)/2)-mid;return far<0?'s':pattern[floorOf(far)%pattern.length]}).join(''),floorOf=x=>Math.floor(x+.01);
/** L: план из layout.js, names: названия этапов. */
export const plan=(L,names)=>{const {W,D,door,belt,zones,returns}=L,across=round(W/BAY),deep=round(D/BAY),side=spread(deep,SIDE),gate=round((D/2-door.z)/BAY)-1;
 // Ворота занимают два куска левой стены. Ближние к передней стене куски идут первыми.
 const left=side.slice(0,gate)+'G'+side.slice(gate+2),end=zones.reduce((a,z)=>max(a,z.x+z.w),-W/2);
 return {W,D,zones:zones.map((z,i)=>({x:z.x,z:z.z,w:z.w,d:z.d,name:names[i]})),walls:{back:spread(across,BACK,1.6),left,right:side,front:spread(across,FRONT)},
  ware:[['back',-.52,'utc',1.45],['back',.52,'here',1.45],['back',-BAY*min(4,(across-3)/2),'shield'],['back',BAY*min(4,(across-3)/2),'scheme'],['left',D/2-2.5*BAY,'scheme'],['right',0,'shield']],
  task:belt?[[-W/2-1.2,door.z],[max(-W/2+7,min(end,W/2-9)),door.z]]:through(L),back:returns.map(r=>r.path)}};
/** Без ленты янтарная дорожка ведёт от ворот через все этапы по порядку. */
const through=({W,door,zones})=>{const out=[[-W/2-1.2,door.z],[-W/2+2.6,door.z]];for(const z of zones){const at=[z.x+z.w/2,z.z+z.d+.45],[x,y]=out.at(-1);if(abs(y-at[1])>.01)out.push([x,at[1]]);out.push(at)}return out};
