// Лёгкие копии: те же вещи и роботы, но из меньшего числа треугольников. Их видно издалека, а вблизи стоят подробные.
import * as THREE from 'three';import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js';
await simplifier.ready;
/** Склеивает вершины с одинаковым местом и почти одинаковым направлением: без этого упрощать нечего. Возвращает номера вершин, которые остались, и треугольники из них. */
const weld=g=>{const p=g.attributes.position,n=g.attributes.normal,count=p.count,size=2**Math.ceil(Math.log2(count*2)),table=new Int32Array(size).fill(-1),to=new Uint32Array(count),keep=[],P=i=>[Math.round(p.getX(i)*2e4),Math.round(p.getY(i)*2e4),Math.round(p.getZ(i)*2e4),Math.round(n.getX(i)*6),Math.round(n.getY(i)*6),Math.round(n.getZ(i)*6)],keys=[];
 for(let i=0;i<count;i++){const k=P(i);let h=0;for(const v of k)h=Math.imul(h^v,0x9e3779b1)>>>0,h^=h>>>15;h&=size-1;for(;;){const j=table[h];if(j<0){table[h]=keep.length;to[i]=keep.length;keep.push(i);keys.push(k);break}const q=keys[j];if(q[0]===k[0]&&q[1]===k[1]&&q[2]===k[2]&&q[3]===k[3]&&q[4]===k[4]&&q[5]===k[5]){to[i]=j;break}h=h+1&size-1}}
 const index=g.index?Uint32Array.from(g.index.array,i=>to[i]):to;return {keep,index}};
/** Оставляет от каждого атрибута только названные вершины. */
const pick=(a,keep)=>{const k=a.itemSize,out=new a.array.constructor(keep.length*k);for(let i=0;i<keep.length;i++)for(let j=0;j<k;j++)out[i*k+j]=a.array[keep[i]*k+j];return new THREE.BufferAttribute(out,k,a.normalized)};
/** Упрощает форму. error: насколько она может отойти от прежней, в мерах цеха, share: какую долю треугольников хочется оставить. */
export const thin=(g,error,share=.02)=>{const {keep,index}=weld(g),p=pick(g.attributes.position,keep),n=pick(g.attributes.normal,keep),[short]=simplifier.simplifyWithAttributes(index,p.array,3,n.array,3,[.5,.5,.5].map(v=>v*error*8),null,Math.ceil(index.length/3*share)*3,error,['ErrorAbsolute','Permissive','Prune']);
 const used=new Map,last=[],order=Uint32Array.from(short,i=>{let k=used.get(i);if(k===undefined){k=last.length;used.set(i,k);last.push(keep[i])}return k}),out=new THREE.BufferGeometry();for(const [name,a] of Object.entries(g.attributes))out.setAttribute(name,pick(a,last));return out.setIndex(new THREE.BufferAttribute(last.length<65536?Uint16Array.from(order):order,1))};
// ─── Одна форма вместо многих ───
/** Насколько лёгкая форма может отойти от подробной и сколько треугольников упрощать незачем. */
const ERROR=.0015,FEW=300;
const slimmed=new Map;/** Лёгкая форма вещи. Каждая считается один раз. */
export const slim=(g,error=ERROR)=>{const key=g.uuid+error;if(!slimmed.has(key))slimmed.set(key,(g.index?.count??g.attributes.position.count)<FEW*3?g.index?g:g.clone().setIndex([...Array(g.attributes.position.count).keys()]):thin(g,error));return slimmed.get(key)};
/** Склеивает детали в одну форму. У каждой вершины остаётся номер краски (slot), поэтому всё вместе рисуется одним вызовом. list: форма, краска и место детали. */
export const fuse=list=>{const materials=[...new Set(list.map(q=>q.material))],out={position:[],normal:[],slot:[]},bones=['skinIndex','skinWeight'].filter(n=>list[0].geometry.attributes[n]),index=[],v=new THREE.Vector3,turn=new THREE.Matrix3;for(const n of bones)out[n]=[];let base=0;
 for(const {geometry:g,material,matrix} of list){const {position:p,normal:n}=g.attributes,slot=materials.indexOf(material),flip=matrix?.determinant()<0;if(matrix)turn.getNormalMatrix(matrix);
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);if(matrix)v.applyMatrix4(matrix);out.position.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i);if(matrix)v.applyMatrix3(turn).normalize();out.normal.push(v.x,v.y,v.z);out.slot.push(slot);for(const k of bones)for(let j=0;j<4;j++)out[k].push(g.attributes[k].array[i*4+j])}
  const q=g.index.array;for(let i=0;i<q.length;i+=3)index.push(base+q[i],base+q[i+(flip?2:1)],base+q[i+(flip?1:2)]);base+=p.count}
 const geometry=new THREE.BufferGeometry();for(const [n,a] of Object.entries(out))geometry.setAttribute(n,n==='skinIndex'?new THREE.Uint16BufferAttribute(a,4):new THREE.Float32BufferAttribute(a,{slot:1,skinWeight:4}[n]??3));return {geometry:geometry.setIndex(index),materials}};
// ─── Краска для склеенной формы ───
/** Сколько красок помещается в одной форме. */
const SLOTS=24;
const means=new Map;/** Средний цвет рисунка. Мелкий рисунок вроде карбона на лёгкой форме не виден, а его общий цвет остаётся. */
const mean=map=>{if(!means.has(map)){const c=document.createElement('canvas'),n=c.width=c.height=8,x=c.getContext('2d');x.drawImage(map.image,0,0,n,n);const d=x.getImageData(0,0,n,n).data,sum=[0,0,0];for(let i=0;i<d.length;i+=4)for(let j=0;j<3;j++)sum[j]+=d[i+j]/255/n/n;means.set(map,new THREE.Color().setRGB(...sum,THREE.SRGBColorSpace))}return means.get(map)};
/** Одна краска вместо списка красок materials: цвет, блеск и свет каждой вершина берёт по номеру. userData.refresh перечитывает их, если они изменились. */
export const blend=materials=>{if(materials.length>SLOTS)throw new Error('слишком много красок: '+materials.length);const row=make=>({value:Array.from({length:SLOTS},make)}),u={tone:row(()=>new THREE.Color),gloss:row(()=>new THREE.Vector2(0,1)),shine:row(()=>new THREE.Color(0))},m=new THREE.MeshStandardMaterial();
 m.userData.refresh=()=>materials.forEach((q,i)=>{const t=u.tone.value[i].copy(q.color),e=u.shine.value[i];if(q.map)t.multiply(mean(q.map));u.gloss.value[i].set(q.metalness??0,q.roughness??1);if(!q.emissive)return;e.copy(q.emissive).multiplyScalar(q.emissiveIntensity);if(q.emissiveMap)e.multiply(mean(q.emissiveMap))});m.userData.refresh();
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=`attribute float slot;uniform vec3 tone[${SLOTS}];uniform vec2 gloss[${SLOTS}];uniform vec3 shine[${SLOTS}];varying vec3 vTone;varying vec2 vGloss;varying vec3 vShine;\n`+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nint k=int(slot+.5);vTone=tone[k];vGloss=gloss[k];vShine=shine[k];');
  s.fragmentShader='varying vec3 vTone;varying vec2 vGloss;varying vec3 vShine;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=vTone;').replace('#include <roughnessmap_fragment>','float roughnessFactor=vGloss.y;').replace('#include <metalnessmap_fragment>','float metalnessFactor=vGloss.x;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vShine;')};m.customProgramCacheKey=()=>'blend';return m};
/** Делает легче все формы готовой вещи. Детали с рисунком не трогает, иначе рисунок поплывёт. */
export const ease=o=>{o.traverse(q=>{if(q.isMesh&&!q.material.map&&!q.material.emissiveMap&&!q.material.isShaderMaterial)q.geometry=slim(q.geometry)});return o};
