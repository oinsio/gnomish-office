// Прибор, который показывает, насколько заведена пружина дрона. Такой стоит и на самом дроне, и на столбе у площадки.
import * as THREE from 'three';
import {gauge,reading} from './gauge.js';
import {picture} from './metal.js';
import {roomItem} from './room.js';
const {cos,sin,PI}=Math;
/** Шкала: деления от пустой пружины до полной и рисунок пружины. Красного края нет, потому что полный завод не опасен. */
const scale=picture(256,256,x=>{x.translate(128,128);x.fillStyle='#efe2c0';x.beginPath();x.arc(0,0,127,0,7);x.fill();const g=x.createRadialGradient(0,0,70,0,0,127);g.addColorStop(0,'#7a4a1c00');g.addColorStop(1,'#7a4a1c88');x.fillStyle=g;x.fill();x.strokeStyle='#33211a';
 // Дуга становится толще к полной пружине.
 for(let i=0;i<40;i++){x.lineWidth=3+i*.38;x.beginPath();x.arc(0,0,88,reading(i/40)-PI/2,reading((i+1.2)/40)-PI/2);x.stroke()}
 for(let i=0;i<=10;i++){x.save();x.rotate(reading(i/10));x.lineWidth=i%5?4:9;x.beginPath();x.moveTo(0,-112);x.lineTo(0,i%5?-98:-80);x.stroke();x.restore()}
 x.lineWidth=5;x.beginPath();for(let a=0;a<5.5*PI;a+=.2){const r=4+a*1.5;x.lineTo(cos(a)*r,58+sin(a)*r)}x.stroke()});
/** Прибор лицом к Z. r: радиус шкалы. userData.show(k) ставит стрелку: 0 пружина пустая, 1 заведена до конца. */
export const meter=r=>{const all=()=>gauge(r,.5),isNeedle=([name])=>name==='red',g=new THREE.Group(),needle=roomItem(()=>all().filter(isNeedle))();g.add(roomItem(()=>all().filter(p=>!isNeedle(p)),null,{dial:scale})(),needle);g.userData.show=k=>needle.rotation.z=-reading(k);return g};
