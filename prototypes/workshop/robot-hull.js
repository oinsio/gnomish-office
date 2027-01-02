// Цех роботов глазами дрона: стены с проёмом ворот, плоская крыша с люками и выходы.
import {Hall} from './drone-hall.js';import {BAY,GATE,HIGH,THICK} from './robot-walls.js';import {TOP,shell} from './robot-facade.js';import {SKYDOOR} from './robot-skydoor.js';
const {abs,max,min}=Math;
/** Дорога домой: высота над мебелью, высота пролёта сквозь ворота, где дрон снижается перед ними и где он уже снаружи, за козырьком, и насколько он поднимается над люком. */
const ROUTE={over:5,gate:1.6,before:2.2,after:THICK+3.4,above:.8};
/** Вырезает из коробок квадратный люк и отдаёт то, что осталось вокруг него. */
const pierce=(boxes,{x,z})=>{const h=SKYDOOR.half,[a,b,c,d]=[x-h,x+h,z-h,z+h];return boxes.flatMap(([x0,x1,y0,y1,z0,z1])=>{const l=max(x0,a),r=min(x1,b);return [[x0,min(a,x1),y0,y1,z0,z1],[max(b,x0),x1,y0,y1,z0,z1],[l,r,y0,y1,z0,min(c,z1)],[l,r,y0,y1,max(d,z0),z1]].filter(q=>q[1]>q[0]&&q[5]>q[4])})};
/** Створки люка: закрытые лежат над проёмом, открытые по обе стороны от него. */
const lids=({x,z})=>{const box=(from,to)=>[x-BAY,x+BAY,TOP,TOP+SKYDOOR.high,z+from,z+to];return {shut:box(-BAY,BAY),aside:[box(-2*BAY,-BAY),box(BAY,2*BAY)]}};
export class RobotHall extends Hall{
 /** Из room нужны door: середина ворот, signs: вывески этапов, entry и hatches: насколько открыты ворота и люки. */
 constructor(plan,room,inside){super(inside,ROUTE.over);const {W,D}=plan,{door,signs,entry,hatches}=room,[roof,...walls]=shell(plan,door);this.roof=roof;
  /** Двери цеха: чем каждая закрыта и насколько она открыта сейчас. */
  this.doors=[{way:entry,leaves:[door.x-THICK,door.x,0,GATE.high,door.z-GATE.half,door.z+GATE.half]},...hatches.map(way=>({way,leaves:lids(way).shut}))];
  Object.assign(this,{W,D,door,hatches});this.walls=[...hatches.reduce(pierce,[roof]),...hatches.flatMap(q=>lids(q).aside),...walls,...signs]}
 /** Внутри ли цеха эта точка. Дрон над крышей уже снаружи. */
 within({x,y,z}){return y<HIGH&&abs(x)<this.W/2+THICK&&abs(z)<this.D/2+THICK}
 /** Выше этого камера за дроном в цехе не поднимается: там потолок. */
 lid(p){return this.within(p)?HIGH-.5:Infinity}
 /** Приподнят ли здесь пол: в цехе и на плите перед воротами он выше улицы. */
 raised(x,z){const {door}=this;return this.within({x,y:0,z})||x<door.x&&x>door.x-THICK-5.5&&abs(z-door.z)<2.6}
 /** Выходы из цеха. from: откуда дрон летит прямо в проём, to: куда, entered: он уже в проёме, left: он уже снаружи. */
 exits(p){const {door}=this,{gate,before,after,above}=ROUTE;return [this.through(p,door,{inner:door.x+before,outer:door.x-after,y:gate}),...this.hatches.map(q=>this.upward(p,q,TOP,above))]}
}
