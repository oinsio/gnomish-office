// Куб задачи в технологичном цехе: стальная рама со срезанными углами, стекло и светящийся ромб. Ещё здесь погасший куб, в котором задачи пока нет.
import * as THREE from 'three';import {ConvexGeometry} from 'three/addons/geometries/ConvexGeometry.js';import {put} from './robot-parts.js';import {bolt} from './robot-body.js';import {mesh,join,draw} from './robot-props.js';import {DESK} from './robot-pose.js';import {CUBE_COLORS} from './moves.js';
/** Свет куба. Порядок и смысл цветов такие же, как у гномов, а сами оттенки ярче, потому что здесь вокруг темно. */
const LIGHTS=[['Голубой','#12dcff'],['Розовый','#ff3f9e'],['Зелёный','#35e85a'],['Синий','#3f74ff'],['Золотой','#ffb81f'],['Фиолетовый','#a04dff']];
/** Названия цветов куба по цвету задачи. */
export const CUBE_NAMES=Object.fromEntries(CUBE_COLORS.map((c,i)=>[c,LIGHTS[i][0]]));
/** Цвет света куба. */
export const CUBE_LIGHT=Object.fromEntries(CUBE_COLORS.map((c,i)=>[c,LIGHTS[i][1]]));
/** Сторона куба, толщина рамы, длина стального уголка и насколько срезаны рёбра. */
const A=DESK.cube,BAR=A*.115,ARM=A*.235,CUT=.007;/** Сила света. Если сделать больше, цвет выгорает в белый. */
const SHINE=.95;/** Сторона картинки с номером на верхней грани. */
const TOP_LABEL=A*.6;
// ─── Рама ───
/** Брусок со срезанными рёбрами. Отсчёт идёт от середины. */
const beam=(w,h,d,e=CUT)=>{const P=[],S=[1,-1];for(const x of S)for(const y of S)for(const z of S)P.push([x*w/2,y*(h/2-e),z*(d/2-e)],[x*(w/2-e),y*h/2,z*(d/2-e)],[x*(w/2-e),y*(h/2-e),z*d/2]);const g=new ConvexGeometry(P.map(p=>new THREE.Vector3(...p)));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));return g};
/** Косынка: треугольник, который срезает угол стекла. */
const gusset=()=>{const s=new THREE.Shape([[BAR-.002,BAR-.002],[ARM,BAR-.002],[BAR-.002,ARM]].map(p=>new THREE.Vector2(...p)));return new THREE.ExtrudeGeometry(s,{depth:BAR-.014,bevelEnabled:false})};
/** Уголок для вершины (+,+,+): три плеча вдоль рёбер, три косынки и по болту на каждой стороне. */
const corner=()=>{const h=A/2+.0035,w=BAR+.005,near=h-w/2,far=h-ARM/2,turns=[new THREE.Matrix4(),new THREE.Matrix4().makeBasis(new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0)),new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0))],steel=[],bolts=[];
 steel.push(beam(ARM,w,w).translate(far,near,near),beam(w,ARM,w).translate(near,far,near),beam(w,w,ARM).translate(near,near,far));
 for(const m of turns){steel.push(gusset().scale(-1,-1,1).translate(h,h,h-BAR+.002).applyMatrix4(m));bolts.push(put(bolt(.0105),[h-ARM*.44,h-ARM*.44,h-.001],[0,0,1]).applyMatrix4(m))}
 return {steel:join(steel),bolts:join(bolts)}};
/** Отражает уголок в другую вершину. Порядок точек в гранях при этом меняем, иначе они смотрят внутрь. */
const mirrored=(g,x,y,z)=>{const o=g.clone().applyMatrix4(new THREE.Matrix4().makeScale(x,y,z));if(x*y*z<0){for(const t of Object.values(o.attributes)){const k=t.itemSize,d=t.array;for(let i=0;i<t.count;i+=3)for(let j=0;j<k;j++){const a=(i+1)*k+j,b=(i+2)*k+j;[d[a],d[b]]=[d[b],d[a]]}}}return o};
let shape;const frame=()=>shape??=(()=>{const S=[1,-1],e=A/2-BAR/2,l=A-ARM*2+.02,{steel,bolts}=corner(),signs=S.flatMap(x=>S.flatMap(y=>S.map(z=>[x,y,z]))),plates=S.map(k=>beam(l,BAR,BAR).translate(0,-e,k*e));
 return {bars:join([...S.flatMap(y=>S.flatMap(z=>y>0?[beam(l,BAR,BAR).translate(0,e,z*e)]:[])),...S.flatMap(x=>S.flatMap(z=>[beam(BAR,l,BAR).translate(x*e,0,z*e)])),...S.flatMap(x=>S.map(y=>beam(BAR,BAR,l).translate(x*e,y*e,0)))]),plates:join(plates),corners:join(signs.map(q=>mirrored(steel,...q))),bolts:join(signs.map(q=>mirrored(bolts,...q))),glass:new THREE.BoxGeometry(A-BAR*.9,A-BAR*.9,A-BAR*.9)}})();
// ─── Стекло ───
const SIZE=512,OCTAGON=(x,a,c)=>{const l=SIZE/2-a,r=SIZE/2+a;x.beginPath();for(const [p,q] of [[l+c,l],[r-c,l],[r,l+c],[r,r-c],[r-c,r],[l+c,r],[l,r-c],[l,l+c]])x.lineTo(p,q);x.closePath()},GEM=(x,a)=>{x.beginPath();for(const [p,q] of [[0,-a],[a,0],[0,a],[-a,0]])x.lineTo(SIZE/2+p,SIZE/2+q);x.closePath()};
const rays=(x,a)=>{x.beginPath();x.moveTo(SIZE/2,SIZE/2-a);x.lineTo(SIZE/2,SIZE/2+a);x.moveTo(SIZE/2-a,SIZE/2);x.lineTo(SIZE/2+a,SIZE/2);x.stroke()},GEMS=132,EDGE=196;
/** Свет грани: ромб с белыми рёбрами, тонкая рамка и мягкое сияние вокруг ромба. */
const facets={},facet=color=>facets[color]??=draw(SIZE,SIZE,(x,w)=>{const dim=new THREE.Color(color).multiplyScalar(.045);x.fillStyle='#'+dim.getHexString();x.fillRect(0,0,w,w);const g=x.createRadialGradient(w/2,w/2,40,w/2,w/2,270);g.addColorStop(0,color+'88');g.addColorStop(.55,color+'2c');g.addColorStop(1,color+'08');x.fillStyle=g;x.fillRect(0,0,w,w);
 x.strokeStyle=color;x.lineJoin='round';x.globalAlpha=.5;x.lineWidth=4;OCTAGON(x,EDGE,46);x.stroke();x.globalAlpha=1;x.lineWidth=6;for(const [a,b] of [[1,1],[-1,1],[1,-1],[-1,-1]]){x.beginPath();x.moveTo(w/2+a*(EDGE-46),w/2+b*EDGE);x.lineTo(w/2+a*EDGE,w/2+b*(EDGE-46));x.stroke()}
 x.shadowColor=color;x.shadowBlur=60;x.fillStyle='#'+new THREE.Color(color).multiplyScalar(.74).getHexString();GEM(x,GEMS);x.fill();x.fill();x.shadowBlur=0;x.strokeStyle='#ffffffd8';x.lineWidth=6;x.stroke();x.lineWidth=5;rays(x,GEMS)});
/** Погасшая грань: тёмное стекло, на котором ромб только прорезан. */
let off;const dark=()=>off??=draw(SIZE,SIZE,(x,w)=>{x.fillStyle='#0d1218';x.fillRect(0,0,w,w);x.strokeStyle='#4c5a68';x.lineWidth=4;OCTAGON(x,EDGE,46);x.stroke();x.fillStyle='#151d26';GEM(x,GEMS);x.fill();x.strokeStyle='#5d6c7b';x.lineWidth=5;x.stroke();x.lineWidth=3;rays(x,GEMS)});
const write=(x,text,px,w,h)=>{x.font=`800 ${px}px system-ui,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(text,w/2,h/2+px*.055,w*.86)},plateOf=number=>draw(256,64,(x,w,h)=>{x.fillStyle='#14171c';x.fillRect(0,0,w,h);x.fillStyle='#eef4f8';write(x,number,54,w,h)});
/** Номер на верхней грани, как у кубов в цехе гномов. Он светится цветом куба в тёмном круге, поэтому его видно и сверху, и в прогулке. */
const topOf=(number,color)=>draw(320,320,(x,w)=>{x.beginPath();x.arc(w/2,w/2,w/2-6,0,7);x.fillStyle='#070b10ee';x.fill();x.strokeStyle=color;x.lineWidth=8;x.stroke();x.fillStyle='#ffffff';x.shadowColor=color;x.shadowBlur=26;write(x,number,148,w,w);write(x,number,148,w,w)});
const steel={metal:new THREE.MeshPhysicalMaterial({color:'#8a8a8b',metalness:.55,roughness:.48}),rail:new THREE.MeshPhysicalMaterial({color:'#a2a2a3',metalness:.55,roughness:.46}),plate:new THREE.MeshPhysicalMaterial({color:'#1b1f26',metalness:.4,roughness:.5}),bolt:new THREE.MeshPhysicalMaterial({color:'#a9a8a4',metalness:.7,roughness:.36})};
const boxed=face=>{const f=frame(),g=new THREE.Group();g.add(mesh(f.glass,face),mesh(f.bars,steel.metal),mesh(f.plates,steel.plate),mesh(f.corners,steel.rail),mesh(f.bolts,steel.bolt));return g};
/** Куб задачи. Начало отсчёта в середине. tint на время меняет цвет его света: так видно, что проверка пройдена. paint красит куб насовсем. */
export const cube=(number='07',color=CUBE_COLORS[0])=>{const face=new THREE.MeshPhysicalMaterial({color:'#05090d',emissive:'#ffffff',emissiveIntensity:SHINE,roughness:.42,specularIntensity:.5}),g=boxed(face),tag=new THREE.MeshStandardMaterial({map:plateOf(number),roughness:.5,emissive:'#ffffff',emissiveMap:plateOf(number),emissiveIntensity:.35});
 for(const k of [0,1]){const p=mesh(new THREE.PlaneGeometry(BAR*3.4,BAR*.85),tag);p.position.set(0,-A/2+BAR/2,(k?-1:1)*(A/2+.0006));p.rotation.y=k*Math.PI;g.add(p)}
 const top=new THREE.MeshBasicMaterial({transparent:true}),lid=new THREE.Mesh(new THREE.PlaneGeometry(TOP_LABEL,TOP_LABEL).rotateX(-Math.PI/2),top);lid.position.y=A/2-BAR*.45+.0012;g.add(lid);
 let own;g.userData.paint=c=>{own=CUBE_LIGHT[c];face.emissiveMap=facet(own);top.map?.dispose();top.map=topOf(number,own)};g.userData.tint=(c,k)=>{face.emissiveMap=facet(k>.5?c:own);face.emissiveIntensity=SHINE*(.45+.55*Math.abs(2*k-1))};g.userData.paint(color);return g};
/** Погасший куб: задачи в нём ещё нет, поэтому он не светится и номера на нём нет. */
export const blank=()=>boxed(new THREE.MeshPhysicalMaterial({map:dark(),roughness:.38,specularIntensity:.6}));
