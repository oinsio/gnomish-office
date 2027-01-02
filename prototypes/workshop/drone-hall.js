// Цех глазами дрона: стены с проёмом ворот, крыша, мебель и дорога наружу. Мерки здесь точные, а не по кубикам, как в городе, потому что в цехе тесно.
import {GATE,HIGH,THICK} from './robot-walls.js';import {shell} from './robot-facade.js';
const {abs,hypot,max,min}=Math;
/** Дрон плоский: вверх и вниз от середины он занимает меньше места, чем в стороны. */
const TALL=.4;
/** Насколько створки ворот должны разъехаться, чтобы дрон прошёл. */
const AJAR=.8;
/** Дорога домой: высота, на которой внутри свободно над всей мебелью, высота пролёта сквозь ворота, где дрон снижается перед ними и где он уже снаружи, за козырьком. */
const ROUTE={over:4.5,gate:1.6,before:2.2,after:THICK+3.4};
/** Робот и робособака для дрона: столбик такой высоты и толщины. */
const BODIES={cat:{high:.9,r:.4}},ROBOT={high:2.1,r:.42};
/** Задевает ли коробку [x0, x1, y0, y1, z0, z1] дрон или камера радиуса r. */
const meets=([x0,x1,y0,y1,z0,z1],x,y,z,r)=>hypot(max(x0-x,0,x-x1)/r,max(y0-y,0,y-y1)/min(r,TALL),max(z0-z,0,z-z1)/r)<1;
export class Hall{
 /** door: середина ворот, signs: вывески этапов, ajar: насколько ворота открыты, от 0 до 1. inside: мебель и роботы, а если его нет, цех для дрона закрыт. */
 constructor(plan,room,inside){const {W,D}=plan,{door,signs}=room;Object.assign(this,{W,D,door,room,inside});this.walls=[...shell(plan,door),...signs];this.leaves=[door.x-THICK,door.x,0,GATE.high,door.z-GATE.half,door.z+GATE.half];this.roof=this.walls[0]}
 get shut(){return !this.inside||this.room.ajar<AJAR}
 /** Внутри ли цеха эта точка. Дрон над крышей уже снаружи. */
 within({x,y,z}){return y<HIGH&&abs(x)<this.W/2+THICK&&abs(z)<this.D/2+THICK}
 /** Выше этого камера за дроном в цехе не поднимается: там потолок. */
 lid(p){return this.within(p)?HIGH-.5:Infinity}
 /** Приподнят ли здесь пол: в цехе и на плите перед воротами он выше улицы. */
 raised(x,z){const {door}=this;return this.within({x,y:0,z})||x<door.x&&x>door.x-THICK-5.5&&abs(z-door.z)<2.6}
 blocked(x,y,z,r){return this.walls.some(b=>meets(b,x,y,z,r))||this.shut&&meets(this.leaves,x,y,z,r)||this.crowded(x,y,z,r)}
 /** Задевает ли дрон мебель, ленту, арку или куб. */
 crowded(x,y,z,r){const tall=min(r,TALL);return !!this.inside&&this.within({x,y,z})&&this.inside.touch(x,z,r).some(q=>q.low<y+tall&&q.top>y-tall)}
 /** Роботы и робособаки рядом с точкой p: [x, y, z, радиус]. */
 movers(p){return this.inside&&this.within(p)?this.inside.folk().map(({x,z,kind})=>{const {high,r}=BODIES[kind]??ROBOT;return [x,max(r,min(high-r,p.y)),z,r]}):[]}
 /** Куда лететь из цеха на улицу прямо сейчас. Сначала вверх, над мебелью к воротам, там вниз и наружу. На улице ответа нет. */
 out(p){const {door}=this,inner=door.x+ROUTE.before,outer=door.x-ROUTE.after,lined=abs(p.z-door.z)<.5&&p.y<ROUTE.gate+.8&&p.x<inner+.8;if(!this.within(p)&&!(lined&&p.x>outer+.5))return null;
  if(lined)return {x:outer,y:ROUTE.gate,z:door.z};return {x:inner,y:hypot(p.x-inner,p.z-door.z)<.5?ROUTE.gate:ROUTE.over,z:door.z}}
}
