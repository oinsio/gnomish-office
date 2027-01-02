// Улица для посетителя: какой высоты земля у него под ногами и что мешает пройти за стенами цеха, от крыльца до деревни и озера.
import {Shore} from './shore.js';import {GROUND} from './outside.js';import {PORCH} from './room.js';import {BODY} from './ground.js';
/** Клетка, по которой ищут препятствия рядом. */
const CELL=6;
/** Дальше начинаются отвесные горы, и туда не пройти. Расстояние от середины цеха, пока пейзаж не растянут. */
export const LIMIT=160;
/** Насколько круто можно подниматься: 1 — это половина прямого угла. */
const STEEP=1.1;
/** Уровень озера в пейзаже и насколько глубоко посетитель в него заходит: по колено. */
const WATER=-.5,WADE=.45;
const {hypot,floor,max}=Math;
export class Country extends Shore{
 /** Скамеек в долине и в горах нет. */
 seats=[];
 constructor(out,{W,door}){super();this.out=out;const wall=-W/2-.3,{steps,rise,side,flare,rail}=PORCH;
  /** Крыльцо: ступени и перила по бокам. */
  this.porch=[...steps.map((far,k)=>({x0:wall-far,x1:wall,z0:door.z-side-flare*k,z1:door.z+side+flare*k,low:GROUND,top:-.02-rise*k})),...[-1,1].map(s=>({x0:wall-rail.far,x1:wall,z0:door.z+s*rail.side,z1:door.z+s*rail.side,low:GROUND,top:rail.high}))]}
 height(x,z){const {shown,stretch:k,marmots}=this.out,land=shown.at(-x/k,-z/k).y*k,mound=marmots.g.visible?marmots.rise(x,z):0;
  // Без холмика норки земля остаётся как есть: у берега она уходит под воду, ниже двора.
  return GROUND+(mound?max(land,mound):land)}
 /** Препятствия по клеткам. Список собирается заново, когда человек выбрал другие горы или другой зал. */
 get cells(){const {shown,around,stretch:k,marmots}=this.out;if(this.shown===shown&&this.around===around)return this.map;
  Object.assign(this,{shown,around,map:new Map()});const put=({x,z,r,low=-Infinity,top})=>{const o={x,z,r:r+BODY,low:low+GROUND,top:top+GROUND};for(let i=floor((x-o.r)/CELL);i<=(x+o.r)/CELL;i++)for(let j=floor((z-o.r)/CELL);j<=(z+o.r)/CELL;j++){const key=`${i} ${j}`;this.map.has(key)?this.map.get(key).push(o):this.map.set(key,[o])}};
  // Дальний пейзаж повёрнут на пол-оборота и растянут, а двор и сурки нет.
  shown.solids.forEach(({x,z,r,low,top})=>put({x:-x*k,z:-z*k,r:r*k,low:low*k,top:top*k}));around.solids.forEach(put);if(marmots.g.visible)marmots.solids.forEach(put);return this.map}
 touch(x,z){return [...(this.cells.get(`${floor(x/CELL)} ${floor(z/CELL)}`)??[]).filter(o=>hypot(o.x-x,o.z-z)<o.r),...this.porch.filter(o=>hypot(max(0,o.x0-x,x-o.x1),max(0,o.z0-z,z-o.z1))<BODY)]}
 /** Высота воды в озере. */
 get level(){return GROUND+WATER*this.out.stretch}
 /** Не пускает ли сама земля: глубокая вода, крутой подъём или край мира. Вниз по склону можно идти всегда. */
 shut(x,z,y){const k=this.out.stretch,h=this.height(x,z),d=.4;if(hypot(x,z)>LIMIT*k||h<this.level-WADE)return true;
  return h>y+.01&&hypot(this.height(x+d,z)-this.height(x-d,z),this.height(x,z+d)-this.height(x,z-d))>2*d*STEEP}
}
