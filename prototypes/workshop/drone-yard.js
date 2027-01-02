// Дрон у цеха: площадка, сам дрон и его полёт. Кто им управляет, этот файл не знает. Как выглядят дрон и площадка и что вокруг твёрдое, решает сам цех.
import * as THREE from 'three';import {Flight} from './drone-flight.js';
/** spot: площадка, craft: дрон, berth: где он стоит, x, y, z середины корпуса и yaw, space: собирает карту препятствий. */
export const yard=({spot,craft,berth,space})=>{const g=new THREE.Group();let flight=null,t=0;craft.rotation.order='YXZ';craft.position.set(berth.x,berth.y,berth.z);craft.rotation.set(0,berth.yaw,0);g.add(spot,craft);
 g.userData={craft,berth,
  /** Где дрон летит сейчас. На площадке ответа нет. */
  get flyer(){return flight?.flying?flight.p:null},
  /** Полёт дрона. Карта препятствий собирается, когда человек в первый раз берётся за управление. */
  flight:()=>flight??=new Flight(space(),berth),
  /** Один кадр. want: чего хочет человек за управлением. */
  live:(dt,want)=>{t+=dt;if(flight){const {p,lean}=flight;flight.update(dt,want);craft.position.copy(p);craft.rotation.set(lean.pitch,flight.yaw,lean.roll)}const charge=flight?.charge??1;craft.userData.live(dt,{spin:flight?.spin??0,tilt:craft.userData.tilt??0,charge});spot.userData.live(t,charge,!flight?.flying)}};return g};
