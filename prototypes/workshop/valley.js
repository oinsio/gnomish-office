// Сказочная долина: придуманные горы. Они сложены из шума, за озером низкие, а с остальных сторон высокие.
import * as THREE from 'three';
import {mix,smooth} from './soft.js';
import {bearing,calm,dug,hash,noise,ridge} from './land.js';

const {PI,abs,hypot,floor}=Math;
const height=(x,z)=>{const r=hypot(x,z),a=abs(bearing(x,z)),open=smooth(.3,.85,a),hills=smooth(70,118,r)*calm(x,z)*(2+9*noise(x*.028,z*.028,1))*mix(.32,1,open),peaks=smooth(168,222,r)*mix(.2,1,open)*(4+52*ridge(x*.0145,z*.0145,7)**1.9);return dug(hills+peaks,x,z)};
const meadow=['#86b24e','#79a94a','#93b957','#6f9f4a'].map(c=>new THREE.Color(c)),wood=new THREE.Color('#4c7a42'),rock=['#8d8a96','#777a8c','#9c948f'].map(c=>new THREE.Color(c)),snow=new THREE.Color('#f4f7ff');
const paint=(c,x,y,z,up)=>{const r=hypot(x,z),k=hash(floor(x*3),floor(z*3),8);c.copy(meadow[0]).lerp(meadow[1+floor(noise(x*.05,z*.05,2)*2.99)],.35+.65*noise(x*.09,z*.09,6));if(r<78)c.copy(meadow[0]);c.lerp(wood,smooth(84,130,r)*.7);const stone=smooth(9,16,y+(k-.5)*6);if(stone)c.lerp(rock[floor(k*2.99)],stone);const white=smooth(19,24,y+(k-.5)*6+up*3);if(white&&up>.3)c.lerp(snow,white);c.multiplyScalar(r<78?1:.95+k*.1)};

/** Единица напротив окон у доски задач, ноль в стороне. Там лес немного реже, чтобы он не закрывал горы. */
const ahead=(x,z)=>smooth(1.1,.75,PI-abs(bearing(x,z)));

export const valley={height,paint,
 // Кольца сетки: сколько в кольце клеток и на каком расстоянии от цеха идут кольца.
 rings:[[168,[0,20,40,54,64,72,80,88,96,103,110,117,124,132,141,150,160,170,180,190,200,210,220,231,262]]],
 // Лес: доля ёлок среди деревьев и где лес растёт.
 // Вода: цвет глубины и сила, с которой в ней отражается небо.
 wood:{pines:.76,grows:(x,y,z)=>y<=17&&hash(floor(x),floor(z),31)>.5*ahead(x,z)},water:{deep:[.02,.12,.18],mirror:.8},fish:['goldfish','carp','perch'],
 // На сколько подняты облака и в скольких шагах от цеха летает дирижабль.
 air:{clouds:0,ship:128},
 // Сколько дымки на дальних горах.
 veil:.42};
