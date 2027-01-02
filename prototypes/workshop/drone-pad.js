// Взлётная площадка дрона: низкий круглый помост со светящимися кольцами и стойка, которая показывает заряд.
import * as THREE from 'three';import {turn,rounded,pill} from './robot-parts.js';import {front} from './robot-form.js';import {box,mesh} from './robot-props.js';import {assemble,light,TEAL} from './robot-steel.js';import {paint} from './robot-hours.js';import {GROUND,shadow} from './city-light.js';import {site} from './city-site.js';
const {PI,sin,cos,min,floor}=Math,HIGH=.2,CELLS=6;
/** Где стоит площадка и куда смотрит дрон, когда садится: рядом с воротами, у угла цеха, носом к стене. y — её верх. */
export const PAD={get x(){return -15-site.x},get z(){return 11+site.door},y:GROUND+HIGH,yaw:PI/2,r:1.5};
/** Стойка за площадкой, если смотреть от ворот: её место, радиус и верх. */
export const POST={get x(){return PAD.x},get z(){return PAD.z+1.86},r:.17,top:GROUND+1.5};
const flat=(points,y,h=.006)=>front(points,h,0,{bevel:.0015}).rotateX(-PI/2).translate(0,y,0),ringAt=(r,w,y)=>turn([[r-w/2,y],[r+w/2,y],[r+w/2,y+.006],[r-w/2,y+.006]],{seg:96,round:.001});
/** Стрелка к середине площадки. */
const arrow=a=>flat([[-.13,.98],[0,.85],[.13,.98],[.13,1.06],[0,.93],[-.13,1.06]],HIGH).rotateY(a);
export const pad=()=>{const g=new THREE.Group(),teal=light(TEAL,1.1),cells=Array.from({length:CELLS},()=>light(TEAL,.1));
 const base=assemble('drone pad',()=>({shell:[turn([[0,0],[1.5,0],[1.5,.06],[1.36,HIGH-.02],[1.3,HIGH],[0,HIGH]],{seg:96,round:.012})],trim:[turn([[0,HIGH],[1.12,HIGH],[1.12,HIGH+.004],[0,HIGH+.004]],{seg:96,round:.001})],cold:[ringAt(1.2,.03,HIGH),turn([[1.5,.012],[1.512,.012],[1.512,.034],[1.5,.034]],{seg:96,round:.001}),...[0,1,2,3].map(i=>arrow(i*PI/2))],rib:[box(.34,.07,.2,.02,[1.62,.035,0]),box(.3,.05,.34,.02,[1.86,.025,0])],
  wall:[front(rounded([[-.13,.04],[.13,.04],[.105,1.32],[-.105,1.32]],.03),.12,-.06,{bevel:.014}).rotateY(PI/2).translate(1.86,0,0)],panel:[front(rounded([[-.16,1.22],[.16,1.22],[.16,1.5],[-.16,1.5]],.035),.1,-.05,{bevel:.014}).rotateY(PI/2).translate(1.86,0,0)]}),paint);
 const touch=assemble('drone pad charge',()=>({teal:[ringAt(.3,.022,HIGH+.004),...[1,-1].flatMap(a=>[1,-1].map(b=>flat(pill(a*.43,b*.41,.13,.06,a*b*45),HIGH+.004)))]}),{teal});g.add(base,touch);
 // Деления заряда смотрят и на площадку, и на человека, который подходит к ней.
 cells.forEach((m,i)=>{for(const s of [1,-1]){const o=mesh(box(.012,.09,.13,.004,[1.86+s*.064,.3+i*.135,0]),m);g.add(o)}});const bolt=[[.03,.13],[-.05,-.015],[-.005,-.015],[-.03,-.13],[.05,.02],[.005,.02]].map(([x,y])=>[x*.85,y*.85+1.36]);for(const s of [1,-1])g.add(mesh(front(s>0?bolt:bolt,.006,0,{bevel:.001}).rotateY(s*PI/2).translate(1.86+s*.051,0,0),teal));
 const dark=new THREE.Mesh(turn([[0,0],[1.5,0],[1.5,.06],[1.3,HIGH],[0,HIGH]],{seg:48}),shadow),post=new THREE.Mesh(box(.12,1.46,.24,.01,[1.86,.75,0]),shadow);for(const o of [dark,post]){o.renderOrder=-1;o.frustumCulled=false;g.add(o)}
 // Площадка собрана для дрона, который смотрит против оси z.
 g.position.set(PAD.x,GROUND,PAD.z);g.rotation.y=PAD.yaw-PI;g.userData.solid=true;
 /** charge: сколько заряжено от 0 до 1, home: стоит ли дрон на площадке. Пока он заряжается, верхнее деление медленно разгорается. */
 g.userData.live=(t,charge,home)=>{const full=charge*CELLS;cells.forEach((m,i)=>{const on=i<floor(full+.001),next=home&&i===floor(full+.001);m.emissiveIntensity=on?1.1:next?.2+.7*(.5-.5*cos(t*1.6)):.07});teal.emissiveIntensity=home?.9+.35*sin(t*1.6):.35};return g};
