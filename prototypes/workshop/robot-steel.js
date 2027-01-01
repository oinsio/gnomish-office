// Из чего сделаны вещи технологичного цеха: краски стали, светящиеся полосы и сборка детали из частей.
import * as THREE from 'three';import {mesh,join,draw} from './robot-props.js';
const P=o=>new THREE.MeshPhysicalMaterial(o);
/** Янтарный свет ламп и меток, бирюзовый свет зарядки и голубой свет чертежей. */
export const AMBER='#ff9a24',TEAL='#00d9c6',BLUE='#2fb4ff';
/** Сталь: hull — обшивка, steel — светлые детали, edge — кромки, white — белые панели, glass — тёмное стекло, dark — прорези и ниши, iron — тёмные шкафы, rubber — резина, blue — синяя эмаль. */
export const skin={hull:P({color:'#70727a',metalness:.42,roughness:.47,clearcoat:.15,clearcoatRoughness:.4}),steel:P({color:'#85858a',metalness:.72,roughness:.38}),edge:P({color:'#5d5e64',metalness:.68,roughness:.38}),iron:P({color:'#3b3e47',metalness:.35,roughness:.5,specularIntensity:.5}),dark:P({color:'#15171b',metalness:.2,roughness:.7}),rubber:P({color:'#26282c',roughness:.7}),pole:P({color:'#96979b',metalness:.45,roughness:.42}),shaft:P({color:'#6c6d73',metalness:.45,roughness:.45}),white:P({color:'#dcd9da',roughness:.42,clearcoat:.4,clearcoatRoughness:.3}),glass:P({color:'#05080d',roughness:.3,specularIntensity:.22}),blue:P({color:'#274a9c',metalness:.35,roughness:.4,clearcoat:.3,clearcoatRoughness:.3}),amber:P({color:'#d8901c',roughness:.5,emissive:'#d8901c',emissiveIntensity:.18})};
export const light=(c,k)=>new THREE.MeshStandardMaterial({color:'#000000',emissive:c,emissiveIntensity:k,roughness:.4});
/** Собирает вещь из частей: make отдаёт списки деталей по краскам. Форма вещи с именем считается один раз, а свои краски, например свет, у каждой вещи могут быть отдельные. */
const shapes={},joined=make=>Object.fromEntries(Object.entries(make()).filter(([,l])=>l.length).map(([m,l])=>[m,join(l)]));export const assemble=(name,make,own={})=>{const parts=name?shapes[name]??=joined(make):joined(make),g=new THREE.Group();for(const [m,q] of Object.entries(parts))g.add(mesh(q,own[m]??skin[m]));return g};
/** Мягкое пятно света: отсвет на полу под опорой или под парящим кубом. */
export const halo=(w,d,x,z,color)=>{const o=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.3,map:glow}));o.position.set(x,.004,z);o.renderOrder=1;return o};
const glow=draw(128,128,(x,w)=>{x.fillStyle='#000';x.fillRect(0,0,w,w);const g=x.createRadialGradient(w/2,w/2,w*.12,w/2,w/2,w/2);g.addColorStop(0,'#ffffff');g.addColorStop(.4,'#4a4a4a');g.addColorStop(1,'#000000');x.fillStyle=g;x.fillRect(0,0,w,w)});
/** Ставит одну и ту же вещь во многих местах сразу. spots: матрицы мест. */
export const repeat=(name,make,spots,own)=>{const g=new THREE.Group();for(const o of assemble(name,make,own).children){const q=new THREE.InstancedMesh(o.geometry,o.material,spots.length);spots.forEach((m,i)=>q.setMatrixAt(i,m));q.castShadow=q.receiveShadow=true;g.add(q)}return g};
