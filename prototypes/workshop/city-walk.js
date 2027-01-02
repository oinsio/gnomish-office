// Улица города роботов для посетителя: какой высоты земля у него под ногами, что мешает пройти, от ворот цеха до дальних кварталов, и где можно порыбачить.
import {Shore} from './shore.js';import {GROUND} from './city-light.js';import {BODY} from './ground.js';import {river,bridges} from './city-site.js';import {beyond} from './drone-space.js';import {THICK,PORCH} from './robot-crew.js';
const {abs,hypot,max}=Math;
/** Сколько человек не доходит до края набережной. */
const BANK=.7;
/** Насколько дно реки ниже воды. */
const DEPTH=2;
/** Сколько не дойти до границы, за которой дрон поворачивает назад. */
const EDGE=3;
export class Street extends Shore{
 /** solids: дома, вещи и машины, коробками {x, z, w, d, turn, top} и столбами {x, z, r, top}. seats: скамейки, на которые можно сесть. */
 constructor({W,door},solids,seats){super();Object.assign(this,{wall:-W/2-THICK,door,solids,seats,water:river(),bridge:bridges()})}
 get level(){return this.water.level}
 /** Открыта ли здесь вода. Под мостом она есть, но сверху её закрывает дорога. */
 river(x,z){const {water:{near,far},bridge}=this;return z<near&&z>far&&abs(abs(x)-bridge.x)>bridge.half}
 height(x,z){if(this.river(x,z))return this.level-DEPTH;return abs(z-this.door.z)>PORCH.half||x>this.wall?GROUND:PORCH.height(this.wall+THICK-x)}
 touch(x,z){const out=[];for(const q of this.solids){const dx=x-q.x,dz=z-q.z;if(q.r!=null){if(hypot(dx,dz)<q.r+BODY)out.push({low:GROUND,top:q.top});continue}const c=Math.cos(q.turn??0),s=Math.sin(q.turn??0),u=abs(dx*c-dz*s)-q.w/2,v=abs(dx*s+dz*c)-q.d/2;if(hypot(max(0,u),max(0,v))<BODY)out.push({low:GROUND,top:q.top})}return out}
 /** Не пускает ли сама улица: край набережной, перила моста или конец города. Через реку переходят только по мостам. */
 shut(x,z){const {water:{near,far},bridge}=this,banks=z>near+BANK||z<far-BANK;return !banks&&abs(abs(x)-bridge.x)>bridge.rail-BODY||beyond(x,z)>-EDGE}}
