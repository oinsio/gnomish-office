// Город вокруг цеха роботов: небо, земля, река, дома, площадь и движение. Сам цех о городе не знает, он только ставит ему время суток.
import * as THREE from 'three';import {air,sky,wear} from './city-light.js';import {houses} from './city-houses.js';import {land} from './city-ground.js';import {square} from './city-square.js';import {traffic} from './city-traffic.js';
export const city=()=>{const g=new THREE.Group(),homes=houses(),ground=land(homes.userData.heights),moving=traffic();g.add(sky(),ground,homes,moving);g.traverse(o=>{o.castShadow=o.receiveShadow=false;o.userData.afar=true});const yard=square();yard.traverse(o=>{o.castShadow=o.receiveShadow=false});g.add(yard);for(const q of [ground,yard,moving])q.traverse(o=>o.layers.set(2));
 /** solids: дома и вещи на площади, things: то, что движется. */
 g.userData={set:wear,solids:[...homes.userData.solids,...yard.userData.solids],things:moving.userData.things,live:t=>{air.now.value=t;moving.userData.live(t)}};return g};
