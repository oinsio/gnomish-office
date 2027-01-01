// Много одинаковых вещей в цехе: капсулы, столы, тумбы. Каждую часть видеокарта рисует один раз сразу на всех местах, поэтому тридцать столов не тормозят цех.
// Вещь при этом остаётся живой. Образец по очереди принимает позу каждого места, а места запоминают, где в этот миг были его части.
import * as THREE from 'three';import {fuse,slim,blend} from './robot-light.js';
const HIDDEN=new THREE.Matrix4().makeScale(0,0,0);
/** Светится ли краска сама и без рисунка. Такой свет у каждого места свой. */
const isLamp=m=>m.isMeshStandardMaterial&&!m.transparent&&!m.map&&!m.emissiveMap&&m.emissiveIntensity>0&&m.color.getHex()===0;
/** Сплошная ли это краска без рисунка. Такие детали можно склеить в одну. */
const isPaint=m=>m.isMeshStandardMaterial&&!m.transparent&&!m.map&&!m.emissiveMap;
/** Шейдеры вещей не знают, что вещь нарисована во многих местах. Здесь они об этом узнают, а числа берут у прежней краски. */
const spread=new Map,everywhere=m=>{if(!m.isShaderMaterial)return m;let c=spread.get(m);if(!c){c=m.clone();c.uniforms=m.uniforms;c.vertexShader=m.vertexShader.replace(/modelViewMatrix\s*\*/g,'modelViewMatrix*instanceMatrix*');spread.set(m,c)}return c};
/** Все куски вещи: форма, краска и где она стоит. Кусок, который сам повторён много раз, раскладывается на отдельные. */
export const pieces=o=>{const out=[];o.traverse(q=>{if(!q.isMesh)return;const {geometry,material}=q;if(!q.isInstancedMesh){out.push({q,geometry,material,matrix:q.matrixWorld.clone()});return}
 for(let i=0;i<q.count;i++){const m=new THREE.Matrix4();q.getMatrixAt(i,m);out.push({q,geometry,material,matrix:m.premultiply(q.matrixWorld)})}});return out};
export class Copies{
 g=new THREE.Group();parts=[];
 /** make собирает образец, spots говорит, где он стоит. play(образец, состояние) двигает его, а samples это несколько разных состояний: по ним видно, какие части подвижны. */
 constructor(make,spots,play,samples=[]){const o=this.o=make(),moving=new Set,shape=()=>{const seen=new Map;o.updateMatrixWorld(true);o.traverse(q=>seen.set(q,[...q.matrix.elements,+q.visible]));return seen};Object.assign(this,{spots,play,calm:samples[0]});
  if(play)play(o,samples[0]);const first=shape();for(const s of play?samples:[]){play(o,s);for(const [q,now] of shape())if(now.some((v,i)=>Math.abs(v-first.get(q)[i])>1e-6))moving.add(q)}
  const holder=q=>{while(q!==o&&!moving.has(q))q=q.parent;return q},groups=new Map,put=(key,value)=>{if(!groups.has(key))groups.set(key,[]);groups.get(key).push(value)},keys=new Map,key=(...k)=>{const s=k.map(q=>q.uuid??q).join(' ');if(!keys.has(s))keys.set(s,k);return keys.get(s)};
  for(const p of pieces(o)){const node=holder(p.q),m=p.material,lamp=isLamp(m),matrix=node.matrixWorld.clone().invert().multiply(p.matrix);put(key(node,lamp||!isPaint(m)?m:'paint',p.q.renderOrder,+p.q.castShadow),{...p,matrix,node,lamp,plain:lamp||isPaint(m)})}
  for(const [[node,m,order,casts],list] of groups){const {lamp,plain}=list[0],add=(geometry,material)=>{const mesh=new THREE.InstancedMesh(geometry,material,spots.length);Object.assign(mesh,{castShadow:!!casts&&!lamp,receiveShadow:true,frustumCulled:false,renderOrder:order});mesh.userData.own=true;this.g.add(mesh);this.parts.push({node,mesh,lamp:lamp&&m})};
   if(plain){const {geometry,materials}=fuse(list.map(q=>({...q,geometry:slim(q.geometry)})));if(lamp)geometry.deleteAttribute('slot');add(geometry,lamp?new THREE.MeshBasicMaterial():blend(materials))}
   else for(const q of list)add(q.geometry.clone().applyMatrix4(q.matrix),everywhere(m))}
  spots.forEach((_,i)=>this.set(i,samples[0]))}
 /** Ставит место i в состояние state. */
 set(i,state){const {o,spots}=this;if(this.play){this.play(o,state);o.updateMatrixWorld(true)}const at=new THREE.Matrix4(),tone=new THREE.Color;
  for(const {node,mesh,lamp} of this.parts){let q=node,shown=true;while(q){shown&&=q.visible;q=q.parent}mesh.setMatrixAt(i,shown?at.multiplyMatrices(spots[i],node.matrixWorld):HIDDEN);mesh.instanceMatrix.needsUpdate=true;if(lamp){mesh.setColorAt(i,tone.copy(lamp.emissive).multiplyScalar(lamp.emissiveIntensity));mesh.instanceColor.needsUpdate=true}}}
 /** Образец в обычном состоянии. */
 sample(){this.play?.(this.o,this.calm);return this.o}
 /** Переносит место i. */
 move(i,matrix){this.spots[i]=matrix;this.set(i)}
 /** Обновляет краски: у цеха сменилась тема. */
 repaint(){for(const {mesh} of this.parts)mesh.material.userData.refresh?.()}
}
