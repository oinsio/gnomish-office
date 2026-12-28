// Из чего сложен пейзаж: простые формы из плоских граней, у каждой грани своя краска. Их берут земля, дома, деревья и норки сурков.
import * as THREE from 'three';
import {mix} from './soft.js';

/** Красит форму целиком в один цвет или в цвет, который зависит от грани. lit отмечает окна. */
export const tinted=(g,color,lit=0)=>{const q=g.index?g.toNonIndexed():g;q.computeVertexNormals();q.deleteAttribute('uv');const p=q.attributes.position,n=p.count,t=new Float32Array(n*3),l=new Float32Array(n).fill(lit),c=new THREE.Color();for(let i=0;i<n;i+=3){if(typeof color==='function')color(c,(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3,q.attributes.normal.getY(i));else c.set(color);for(let j=0;j<3;j++)c.toArray(t,(i+j)*3)}q.setAttribute('tint',new THREE.BufferAttribute(t,3));q.setAttribute('lit',new THREE.BufferAttribute(l,1));return q};
export const cone=(r,h,n,y=0)=>new THREE.ConeGeometry(r,h,n,1,true).translate(0,y+h/2,0),tube=(a,b,h,n,y=0)=>new THREE.CylinderGeometry(a,b,h,n,1,true).translate(0,y+h/2,0),cube=(w,h,d,x=0,y=0,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z),ball=(r,k=1)=>new THREE.IcosahedronGeometry(r,k);
export const placed=(parts,x,y,z,{turn=0,size=1}={})=>parts.map(g=>g.scale(size,size,size).rotateY(turn).translate(x,y,z));
export const shade=(c,k)=>new THREE.Color(c).multiplyScalar(k);
/** Пучок травы из нескольких травинок. */
export const tuft=(r,c,h,n)=>Array.from({length:n},(_,i)=>tinted(cone(.09,h*mix(.7,1.1,r()),3).rotateX(mix(-.35,.35,r())).rotateZ(mix(-.35,.35,r())).translate((r()-.5)*.5,0,(r()-.5)*.5),shade(c,mix(.85,1.15,r()))));
/** Цветок на стебле. */
export const posy=(h,c)=>[tinted(tube(.02,.02,h,3),'#5f9440'),tinted(new THREE.OctahedronGeometry(.13).scale(1,.62,1).translate(0,h,0),c)];
