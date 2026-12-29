// Улица для посетителя: какой высоты земля у него под ногами и что мешает пройти за стенами цеха, от крыльца до деревни и озера.
import {mix} from './soft.js';import {GROUND} from './outside.js';import {PORCH} from './room.js';
/** Радиус посетителя. */
export const BODY=.3;
/** Клетка, по которой ищут препятствия рядом. */
const CELL=6;
/** Дальше начинаются отвесные горы, и туда не пройти. Расстояние от середины цеха, пока пейзаж не растянут. */
const LIMIT=160;
/** Насколько круто можно подниматься: 1 — это половина прямого угла. */
const STEEP=1.1;
/** Уровень озера в пейзаже и насколько глубоко посетитель в него заходит: по колено. */
const WATER=-.5,WADE=.45;
/** Заброс удочки. near и far: на каком расстоянии от посетителя может упасть поплавок, handy: ближе он сам не бросает, past: насколько дальше края глубины он целится, deep: какая глубина нужна рыбе, step: через сколько метров проверяют дорогу до воды. */
const CAST={near:4,handy:6,far:30,past:2.5,deep:.5,step:.75};
const {hypot,floor,max,min,abs,sin,cos}=Math;
export class Country{
 constructor(out,{W,door}){this.out=out;const wall=-W/2-.3,{steps,rise,side,flare,rail}=PORCH;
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
 /** Достаточно ли здесь глубоко для рыбы. */
 deep(x,z){return this.height(x,z)<this.level-CAST.deep}
 /** На какие расстояния поплавок долетит в эту сторону: там глубоко, а леску по дороге не задевают ни земля, ни деревья. eye: посетитель и высота его глаз. */
 casts({x,y,z},yaw){const water=this.level,road=[],out=[];for(let far=1;far<=CAST.far;far+=CAST.step){const ax=x+sin(yaw)*far,az=z+cos(yaw)*far,line=d=>mix(y,water,d/far);
   if(far>=CAST.near&&this.deep(ax,az)&&!road.some(({d,land,posts})=>land>line(d)||posts.some(q=>line(d)>q.low&&line(d)<q.top)))out.push(far);
   road.push({d:far,land:this.height(ax,az),posts:this.touch(ax,az)})}return out}
 /** Место на воде, куда посетитель забросит удочку. wish: на какое расстояние он показал; без просьбы поплавок летит чуть дальше края глубины. */
 pool(eye,yaw,wish){const casts=this.casts(eye,yaw);if(!casts.length)return null;const aim=min(CAST.far,wish??max(CAST.handy,casts[0]+CAST.past)),best=casts.reduce((a,b)=>abs(b-aim)<abs(a-aim)?b:a),far=abs(best-aim)<CAST.step?aim:best;return {x:eye.x+sin(yaw)*far,y:this.level,z:eye.z+cos(yaw)*far,far}}
 /** Не пускает ли сама земля: глубокая вода, крутой подъём или край мира. Вниз по склону можно идти всегда. */
 shut(x,z,y){const k=this.out.stretch,h=this.height(x,z),d=.4;if(hypot(x,z)>LIMIT*k||h<this.level-WADE)return true;
  return h>y+.01&&hypot(this.height(x+d,z)-this.height(x-d,z),this.height(x,z+d)-this.height(x,z-d))>2*d*STEEP}
}
