// Улица города роботов для посетителя: какой высоты земля у него под ногами и что мешает пройти, от ворот цеха до дальних кварталов.
import {GROUND} from './city-light.js';import {BODY} from './ground.js';import {river} from './city-site.js';import {beyond} from './drone-space.js';import {THICK} from './robot-walls.js';
const {abs,hypot,min,max}=Math;
/** Помост перед воротами: половина ширины, насколько он выступает, его верх и длина спуска на площадь. */
const PORCH={half:2.4,far:4.7,top:-.015,slope:2.2};
/** Высота машины и глубина, на которую человек не доходит до края набережной. */
const CAR=1.75,BANK=.7;
/** Сколько не дойти до границы, за которой дрон поворачивает назад. */
const EDGE=3;
export class Street{
 /** solids: неподвижное, коробками {x, z, w, d, turn, top} и столбами {x, z, r, top}. movers: отдаёт то, что едет и летит рядом с точкой, шарами [x, y, z, радиус]. */
 constructor({W,door},solids,movers){Object.assign(this,{wall:-W/2-THICK,door,solids,movers,near:river().near})}
 height(x,z){const far=this.wall-x-PORCH.far;if(abs(z-this.door.z)>PORCH.half||far>PORCH.slope||x>this.wall)return GROUND;return far<=0?PORCH.top:PORCH.top+(GROUND-PORCH.top)*far/PORCH.slope}
 touch(x,z){const out=[];for(const q of this.solids){const dx=x-q.x,dz=z-q.z;if(q.r!=null){if(hypot(dx,dz)<q.r+BODY)out.push({low:GROUND,top:q.top});continue}const c=Math.cos(q.turn??0),s=Math.sin(q.turn??0),u=abs(dx*c-dz*s)-q.w/2,v=abs(dx*s+dz*c)-q.d/2;if(hypot(max(0,u),max(0,v))<BODY)out.push({low:GROUND,top:q.top})}
  for(const [a,y,b,r] of this.movers({x,y:GROUND+1,z}))if(y-GROUND<r+.5&&hypot(a-x,b-z)<r+BODY)out.push({low:GROUND,top:GROUND+CAR});return out}
 /** Не пускает ли сама улица: край набережной или конец города. */
 shut(x,z){return z<this.near+BANK||beyond(x,z)>-EDGE}}
