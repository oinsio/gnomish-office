// Дрон роботов: собирает вместе площадку, квадрокоптер и город, в котором он летает.
import {drone,FEET} from './drone.js';import {pad,PAD} from './drone-pad.js';import {City} from './drone-city.js';import {RobotHall} from './robot-hull.js';import {yard} from './drone-yard.js';import {GROUND} from './city-light.js';
/** plan: план комнаты, room: сама комната вместе с городом, finish: вид корпуса, inside: мебель и роботы цеха. Без него дрон в цех не влетает. */
export const airfield=(plan,room,finish,inside)=>{const {x,y,z,yaw}=PAD,post=[x+1.7,x+2.02,GROUND,GROUND+1.5,z-.17,z+.17],g=yard({spot:pad(),craft:drone(finish),berth:{x,y:y+FEET,z,yaw},space:()=>new City(room,post,room.userData.things,new RobotHall(plan,room.userData,inside))});
 // Улицу роботов освещает свет второго слоя.
 g.traverse(q=>{q.castShadow=q.receiveShadow=false;q.layers.set(2)});return g};
