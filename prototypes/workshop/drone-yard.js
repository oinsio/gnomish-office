// Дрон у цеха: площадка, сам дрон и его полёт. Кто им управляет, этот файл не знает.
import * as THREE from 'three';import {drone,FEET} from './drone.js';import {pad,PAD} from './drone-pad.js';import {Space} from './drone-space.js';import {Flight} from './drone-flight.js';import {Hall} from './drone-hall.js';import {GROUND} from './city-light.js';
/** plan: план комнаты, room: сама комната вместе с городом, finish: вид корпуса, inside: мебель и роботы цеха. Без него дрон в цех не влетает. */
export const yard=(plan,room,finish,inside)=>{const g=new THREE.Group(),spot=pad(),craft=drone(finish),post=[PAD.x+1.7,PAD.x+2.02,GROUND,GROUND+1.5,PAD.z-.17,PAD.z+.17];let flight=null,t=0;craft.rotation.order='YXZ';craft.position.set(PAD.x,PAD.y+FEET,PAD.z);craft.rotation.y=PAD.yaw;g.add(spot,craft);g.traverse(q=>{q.castShadow=q.receiveShadow=false;q.layers.set(2)});
 g.userData={craft,
  /** Где дрон летит сейчас. */
  get flyer(){return flight?.flying?flight.p:null},
  /** Полёт дрона. Карта препятствий собирается, когда человек в первый раз берётся за управление. */
  flight:()=>flight??=new Flight(new Space(room,post,room.userData.things,new Hall(plan,room.userData,inside)),{...PAD,y:PAD.y+FEET}),
  /** Один кадр. want: чего хочет человек за управлением. */
  live:(dt,want)=>{t+=dt;if(flight){const {p,lean}=flight;flight.update(dt,want);craft.position.copy(p);craft.rotation.set(lean.pitch,flight.yaw,lean.roll)}craft.userData.live(dt,{spin:flight?.spin??0,tilt:craft.userData.tilt??0});spot.userData.live(t,flight?.charge??1,!flight?.flying)}};return g};
