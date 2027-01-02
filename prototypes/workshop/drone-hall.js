// Цех глазами дрона: стены с проёмом ворот, крыша с люками, мебель и дорога наружу. Мерки здесь точные, а не по кубикам, как в городе, потому что в цехе тесно.
import {BAY,GATE,HIGH,THICK} from './robot-walls.js';import {TOP,shell} from './robot-facade.js';import {SKYDOOR} from './robot-skydoor.js';
const {abs,hypot,max,min}=Math;
/** Дрон плоский: вверх и вниз от середины он занимает меньше места, чем в стороны. */
const TALL=.4;
/** Насколько створки ворот или люка должны разъехаться, чтобы дрон прошёл. */
const AJAR=.8;
/** Дорога домой: высота, на которой внутри свободно над всей мебелью, высота пролёта сквозь ворота, где дрон снижается перед ними и где он уже снаружи, за козырьком. above: насколько он поднимается над люком, прежде чем лететь в сторону, lined: ближе этого к середине проёма он летит прямо в него. */
const ROUTE={over:5,gate:1.6,before:2.2,after:THICK+3.4,above:.8,lined:.5};
/** Робот и робособака для дрона: столбик такой высоты и толщины. */
const BODIES={cat:{high:.9,r:.4}},ROBOT={high:2.1,r:.42};
/** Задевает ли коробку [x0, x1, y0, y1, z0, z1] дрон или камера радиуса r. */
const meets=([x0,x1,y0,y1,z0,z1],x,y,z,r)=>hypot(max(x0-x,0,x-x1)/r,max(y0-y,0,y-y1)/min(r,TALL),max(z0-z,0,z-z1)/r)<1;
/** Вырезает из коробок квадратный люк и отдаёт то, что осталось вокруг него. */
const pierce=(boxes,{x,z})=>{const h=SKYDOOR.half,[a,b,c,d]=[x-h,x+h,z-h,z+h];return boxes.flatMap(([x0,x1,y0,y1,z0,z1])=>{const l=max(x0,a),r=min(x1,b);return [[x0,min(a,x1),y0,y1,z0,z1],[max(b,x0),x1,y0,y1,z0,z1],[l,r,y0,y1,z0,min(c,z1)],[l,r,y0,y1,max(d,z0),z1]].filter(q=>q[1]>q[0]&&q[5]>q[4])})};
/** Створки люка: закрытые лежат над проёмом, открытые по обе стороны от него. */
const lids=({x,z})=>{const box=(from,to)=>[x-BAY,x+BAY,TOP,TOP+SKYDOOR.high,z+from,z+to];return {shut:box(-BAY,BAY),aside:[box(-2*BAY,-BAY),box(BAY,2*BAY)]}};
export class Hall{
 /** Из room нужны door: середина ворот, signs: вывески этапов, entry и hatches: насколько открыты ворота и люки. inside: мебель и роботы, а если его нет, цех для дрона закрыт. */
 constructor(plan,room,inside){const {W,D}=plan,{door,signs,entry,hatches}=room,[roof,...walls]=shell(plan,door);this.roof=roof;
  /** Двери цеха: чем каждая закрыта и насколько она открыта сейчас. */
  this.doors=[{way:entry,leaves:[door.x-THICK,door.x,0,GATE.high,door.z-GATE.half,door.z+GATE.half]},...hatches.map(way=>({way,leaves:lids(way).shut}))];
  Object.assign(this,{W,D,door,hatches,inside});this.walls=[...hatches.reduce(pierce,[roof]),...hatches.flatMap(q=>lids(q).aside),...walls,...signs]}
 /** Внутри ли цеха эта точка. Дрон над крышей уже снаружи. */
 within({x,y,z}){return y<HIGH&&abs(x)<this.W/2+THICK&&abs(z)<this.D/2+THICK}
 /** Выше этого камера за дроном в цехе не поднимается: там потолок. */
 lid(p){return this.within(p)?HIGH-.5:Infinity}
 /** Приподнят ли здесь пол: в цехе и на плите перед воротами он выше улицы. */
 raised(x,z){const {door}=this;return this.within({x,y:0,z})||x<door.x&&x>door.x-THICK-5.5&&abs(z-door.z)<2.6}
 blocked(x,y,z,r){const hits=box=>meets(box,x,y,z,r);return this.walls.some(hits)||this.doors.some(({way,leaves})=>(!this.inside||way.open<AJAR)&&hits(leaves))||this.crowded(x,y,z,r)}
 /** Задевает ли дрон мебель, ленту, арку или куб. */
 crowded(x,y,z,r){const tall=min(r,TALL);return !!this.inside&&this.within({x,y,z})&&this.inside.touch(x,z,r).some(q=>q.low<y+tall&&q.top>y-tall)}
 /** Роботы и робособаки рядом с точкой p: [x, y, z, радиус]. */
 movers(p){return this.inside&&this.within(p)?this.inside.folk().map(({x,z,kind})=>{const {high,r}=BODIES[kind]??ROBOT;return [x,max(r,min(high-r,p.y)),z,r]}):[]}
 /** Выходы из цеха. from: откуда дрон летит прямо в проём, to: куда, entered: он уже в проёме, left: он уже снаружи. */
 exits({x,y,z}){const {door}=this,{over,gate,before,after,above,lined}=ROUTE,inner=door.x+before,outer=door.x-after;return [
  {from:{x:inner,y:gate,z:door.z},to:{x:outer,y:gate,z:door.z},entered:abs(z-door.z)<lined&&y<gate+.8&&x<inner+.8,left:x<=outer+.5},
  ...this.hatches.map(q=>({from:{x:q.x,y:over,z:q.z},to:{x:q.x,y:TOP+2*above,z:q.z},entered:hypot(x-q.x,z-q.z)<lined&&y>over-.8,left:y>TOP+above}))]}
 /** Куда лететь из цеха на улицу прямо сейчас. Сначала вверх, над мебелью к ближайшему выходу, там вровень с проёмом и наружу. На улице ответа нет. */
 out(p){const exits=this.exits(p),far=({from})=>hypot(p.x-from.x,p.z-from.z),open=exits.find(q=>q.entered&&!q.left);if(open)return open.to;if(!this.within(p))return null;
  const best=exits.reduce((a,b)=>far(b)<far(a)?b:a),{from}=best;return far(best)<ROUTE.lined?from:{...from,y:ROUTE.over}}
}
