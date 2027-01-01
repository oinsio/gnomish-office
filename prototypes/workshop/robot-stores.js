// Сейфы и стеллажи: испытательная камера, маленький и большой сейф, стеллажи с кассетами и ящиками.
// Сейф выбирают по тому, где фабрика хранит секреты. Здесь стоят оба, чтобы их можно было сравнить.
import * as THREE from 'three';import {safe,vault} from './robot-safe.js';import {cassettes,crates} from './robot-racks.js';import {chamber} from './robot-chamber.js';import {Robot} from './robot-live.js';import {Robodog} from './robodog.js';import {clamp} from './robot-pose.js';
/** За сколько секунд открывается сейф и сколько ключей лежит внутри. */
const OPENING=3.4,KEYS={small:7,big:14};
const put=(o,x,z,turn=0)=>{o.position.set(x,0,z);o.rotation.y=turn;return o};
/** Вся сцена. open открывает и закрывает оба сейфа, dress переодевает робота и собаку, live показывает один кадр. */
export const stores=(dressed,opened)=>{const g=new THREE.Group(),small=put(safe(),1.85,-.95,-.05),big=put(vault(),5,-1.1,-.42),glass=put(chamber(),-.35,-1),robot=new Robot(dressed('judge')),dog=new Robodog(dressed('dog'));
 robot.do('think');dog.do('sit');small.userData.fill(KEYS.small);big.userData.fill(KEYS.big);g.add(small,big,glass,put(cassettes(),-2.75,-1.5,.18),put(crates(),-5.1,-.75,.5),put(robot.root,-1.3,.15,2.35),put(dog.root,.75,.9,-2.5));
 let t=0,goal=0,k=0;const open=yes=>{goal=yes?1:0};open(opened);
 g.userData={open,dress:dressed=>{robot.dress(dressed('judge'));dog.dress(dressed('dog'))},live:dt=>{t+=dt;k=clamp(k+Math.sign(goal-k)*Math.min(dt/OPENING,Math.abs(goal-k)));small.userData.live(k);big.userData.live(k);glass.userData.live(t);robot.update(dt);dog.update(dt)}};return g};
