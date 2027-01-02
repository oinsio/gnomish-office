// Снасти роботов: углепластиковая удочка со светящимися кольцами, закрытая белая катушка и поплавок с огоньком, который видно и ночью. Как всё это гнётся и летает, решает fishing.js.
import * as THREE from 'three';import {turn,put} from './robot-parts.js';import {JOINTS,LINK,thick} from './fishing.js';import {SKIN} from './city-light.js';
const WHITE='#dfe3e8',CARBON='#1c2027',STEEL='#8d949e',BLUE='#2c62b4',CYAN='#35e0ff';
/** Красит форму для улицы. glow: насколько ярко она светится сама. */
const coat=(g,color,glow=0)=>{const n=g.attributes.position.count,c=new THREE.Color(color),fill=v=>new THREE.Float32BufferAttribute(Array.from({length:n},()=>v).flat(),v.length);g.setAttribute('tint',fill([c.r,c.g,c.b]));g.setAttribute('look',fill([glow?SKIN.light:SKIN.gloss,0,glow,0]));return g};
const ring=(r,y,w,high)=>turn([[r-w,y],[r+w,y],[r+w,y+high],[r-w,y+high]],{seg:20,round:.0006});
/** Каждое третье колено заканчивается светящимся кольцом, остальные стальным. */
const joint=i=>{const a=thick(i),b=thick(i+1),parts=[coat(new THREE.CylinderGeometry(b,a,LINK*1.04,14,1,true).translate(0,LINK*.52,0),CARBON),i%3?coat(ring(a,0,.0016,.012),STEEL):coat(ring(a,0,.0022,.018),CYAN,2.6)];
 if(!i)parts.push(coat(turn([[0,-.3],[.021,-.3],[.0255,-.285],[.0255,-.2],[.022,-.17],[.022,-.02],[.026,.01],[.026,.07],[.02,.085],[0,.085]],{seg:28,round:.004}),WHITE),coat(ring(.0225,-.16,.0015,.1),CARBON),coat(ring(.0255,-.215,.0016,.008),CYAN,2.6));return parts};
const spool=()=>{const axis=(g,z)=>put(g,[0,0,z],[0,0,1]);return [coat(axis(turn([[0,-.03],[.05,-.03],[.062,-.018],[.062,.018],[.05,.03],[0,.03]],{seg:36,round:.005}),0),WHITE),coat(axis(ring(.061,-.005,.003,.01),0),CYAN,2.6),...[-1,1].map(k=>coat(put(turn([[0,0],[.034,0],[.03,.006],[0,.007]],{seg:30}),[0,0,k*.029],[0,0,k]),BLUE)),
 // Ручка катушки: по ней видно, что леску сматывают.
 coat(new THREE.BoxGeometry(.085,.014,.007).translate(.035,0,.04),STEEL),coat(put(turn([[0,0],[.011,0],[.011,.032],[0,.034]],{seg:16}),[.074,0,.042],[0,0,1]),CARBON)]};
const float=()=>[coat(turn([[0,-.1],[.014,-.095],[.055,-.045],[.074,-.006],[.074,.0]],{seg:28,round:.002}),CARBON),coat(turn([[.07,0],[.0775,0],[.0775,.016],[.07,.016]],{seg:28,round:.002}),CYAN,3),coat(turn([[.074,.016],[.066,.05],[.04,.082],[.012,.096],[0,.097]],{seg:28,round:.002}),WHITE),coat(new THREE.CylinderGeometry(.006,.008,.12,10).translate(0,.15,0),STEEL),coat(new THREE.SphereGeometry(.017,14,10).translate(0,.215,0),CYAN,3)];
/** paint превращает форму в деталь. */
export const carbon=paint=>{const group=list=>{const g=new THREE.Group();g.add(...list.map(paint));return g};return {joints:Array.from({length:JOINTS},(_,i)=>group(joint(i))),reel:group(spool()),bob:group(float())}};
