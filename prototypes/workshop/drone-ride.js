// Забава на улице у роботов: человек подходит к площадке и садится за управление дроном. Такое же место у гномов занимает рыбалка из fishing.js.
import {pilot} from './drone-pilot.js';import {PAD} from './drone-pad.js';import {ui} from './i18n.js';
/** С какого расстояния от площадки можно взяться за дрон. */
const NEAR=3.4;
export class Ride{
 /** away: человек смотрит глазами дрона, а не своими. offer: что ему предложить. Остальное нужно только рыбалке. */
 away=false;offer=null;busy=false;note=null;
 constructor(cam,canvas){this.pilot=pilot({cam,canvas,ctl:{},leave:()=>this.stop(),say:(key,params)=>ui('drone.'+key,params)})}
 /** Новый цех: дрон теперь стоит у него. */
 at(court){this.stop();this.court=court}
 update(dt,walk){this.offer=!this.away&&Math.hypot(walk.x-PAD.x,walk.z-PAD.z)<NEAR?'drone.start':null;this.walk=walk}
 /** Сажает человека за управление, и дрон сразу взлетает. */
 act(){if(!this.offer)return;const {craft,flight}=this.court.userData,f=flight();this.away=true;this.offer=null;this.walk.halt();this.pilot.on(f,craft);if(!f.flying)f.toggle()}
 /** Человек снова идёт сам, а дрон возвращается на площадку. */
 stop(){if(!this.away)return;this.away=false;this.pilot.off()}
 live(dt){this.court.userData.live(dt,this.away?this.pilot.want():undefined)}
 follow(dt){this.pilot.follow(dt)}
 under(){return null}
 toss(){}
}
