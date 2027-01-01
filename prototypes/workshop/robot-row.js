// Рабочие места: четыре стола в ряд в том порядке, в котором идут этапы. За каждым столом робот занят своим делом.
import * as THREE from 'three';import {Post} from './robot-post.js';
/** Кто где стоит: роль, работа, место в ряду и куда он повёрнут. */
const ROW=[['worker','read',-3.55,.3],['worker','solder',-1.2,.1],['judge','scan',1.15,-.1],['worker','lift',3.4,-.3]];
/** Ряд рабочих мест. dress переодевает роботов, paint красит кубы, equip меняет вещи на столах, live показывает один кадр. dressed говорит, как одета роль. */
export const row=(dressed,things)=>{const g=new THREE.Group(),posts=ROW.map(([role,work,x,turn],i)=>{const p=new Post(dressed(role),'0'+(i+1));p.place.position.set(x,0,-.5-.12*Math.abs(x));p.place.rotation.y=turn;g.add(p.place);return [p,work,role]});
 const equip=things=>{for(const [p,work] of posts)p.do(work,{things})};equip(things);
 g.userData={equip,dress:dressed=>{for(const [p,,role] of posts)p.dress(dressed(role))},paint:color=>{for(const [p] of posts)p.paint(color)},live:(dt,eye)=>{for(const [p] of posts)p.update(dt,eye)}};return g};
