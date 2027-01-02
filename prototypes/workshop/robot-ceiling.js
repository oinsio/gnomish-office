// Верх цеха: стеклянный потолок в стальном переплёте, фермы под ним, длинные холодные лампы и вывески этапов.
import * as THREE from 'three';import {put,turn} from './robot-parts.js';import {box,mesh} from './robot-props.js';import {repeat,assemble} from './robot-steel.js';import {paint} from './robot-hours.js';import {BAY,HIGH,run} from './robot-walls.js';import {label} from './robot-floor.js';import {air} from './city-light.js';
const {PI,hypot}=Math,BOTH=[1,-1];
/** Низ стекла над фермами. */
export const ROOF=HIGH+.78;const at=(x,y,z,t=0)=>new THREE.Matrix4().makeRotationY(t).setPosition(x,y,z);
/** Прут между двумя точками на плоскости YZ. */
const strut=(a,b,r=.022)=>put(turn([[0,0],[r,0],[r,hypot(b[0]-a[0],b[1]-a[1])],[0,hypot(b[0]-a[0],b[1]-a[1])]],{seg:8}),[0,a[1],a[0]],[0,b[1]-a[1],b[0]-a[0]]);
/** Ферма длиной d поперёк цеха: два пояса и косые прутья. */
const truss=d=>()=>{const n=Math.round(d/1.3),s=d/n,z=i=>-d/2+i*s,lo=HIGH+.1,hi=ROOF-.06;return {rib:[box(.16,.08,d,.01,[0,lo,0]),box(.16,.08,d,.01,[0,hi,0])],mull:Array.from({length:n},(_,i)=>i%2?strut([z(i),hi],[z(i+1),lo]):strut([z(i),lo],[z(i+1),hi])),steel:Array.from({length:n-1},(_,i)=>box(.19,.16,.2,.01,[0,i%2?lo+.03:hi-.03,z(i+1)]))}};
/** Длинная лампа висит под фермами на двух тросах. */
const lamp=()=>({hull:[box(2.1,.05,.24,.014,[0,HIGH-.02,0])],cold:[box(2.02,.014,.17,.005,[0,HIGH-.05,0])],cable:BOTH.map(k=>box(.012,.5,.012,.003,[k*.8,HIGH+.24,0]))});
/** Стекло потолка изнутри: оно чуть матовое, поэтому днём светлеет вместе с небом, а ночью сквозь него видно звёзды. */
const MILK=new THREE.ShaderMaterial({uniforms:air,transparent:true,depthWrite:false,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 above;void main(){gl_FragColor=vec4(above*1.5,.3);}'});
/** Потолок и лампы. У группы lamps свои лампы: их видно в отражении на полу, даже когда самого потолка нет. */
export const ceiling=({W,D})=>{const g=new THREE.Group(),lamps=new THREE.Group(),nx=Math.round(W/BAY),nz=Math.round(D/BAY),inner=n=>Array.from({length:n-1},(_,i)=>(i+1-n/2)*BAY);
 // Ферма стоит через одну полосу стекла, иначе за ними не видно неба.
 g.add(repeat(null,truss(D),inner(nx).filter((_,i)=>i%2).map(x=>at(x,0,0)),paint),repeat(null,()=>({mull:[box(.06,.09,D,.01,[0,ROOF+.03,0])]}),inner(nx).map(x=>at(x,0,0)),paint),repeat(null,()=>({mull:[box(W,.07,.05,.01,[0,ROOF+.03,0])]}),inner(nz).map(z=>at(0,0,z)),paint));
 const pane=new THREE.Mesh(new THREE.PlaneGeometry(W,D).rotateX(PI/2).translate(0,ROOF+.07,0),MILK);pane.renderOrder=2;g.add(pane);
 // Стена поднимается до стекла, чтобы над карнизом не было щели.
 for(const [w,x,z,t] of [[W,0,-D/2,0],[W,0,D/2,PI],[D,-W/2,0,PI/2],[D,W/2,0,-PI/2]]){const o=mesh(run([[-.02,HIGH-.02],[-.02,ROOF+.1]],-w/2-.1,w/2+.1),paint.trim);o.position.set(x,0,z);o.rotation.y=t;g.add(o)}
 const rows=Math.max(2,nz-2),spots=Array.from({length:nx},(_,i)=>Array.from({length:rows},(_,j)=>at((i+.5)*BAY-W/2,0,((j+.5)/rows-.5)*(D-1.4)))).flat();lamps.add(repeat('ceiling lamp',lamp,spots,paint));lamps.traverse(o=>o.castShadow=false);g.traverse(o=>o.castShadow=false);return {g,lamps}};
/** Вывеска этапа для прогулки: тёмное стекло под потолком, на нём светится номер и название. */
export const sign=(n,name)=>{const w=Math.min(3.4,1.3+name.length*.19),h=.46,g=assemble(null,()=>({hull:[box(w+.14,.05,.07,.014,[0,h/2+.035,0]),box(w+.14,.035,.06,.01,[0,-h/2-.02,0])],glass:[box(w+.08,h,.035,.008,[0,0,0])],amber:[box(w*.34,.01,.03,.003,[0,-h/2-.042,0])],cable:BOTH.map(k=>box(.014,1.5,.014,.003,[k*w*.36,h/2+.8,0]))}),paint),map=label(n,name,w-.1,h*.72);for(const k of BOTH){const o=new THREE.Mesh(new THREE.PlaneGeometry(w-.1,h*.72),new THREE.MeshBasicMaterial({map,transparent:true,color:new THREE.Color('#9fdcff').multiplyScalar(1.25)}));o.position.z=k*.021;o.rotation.y=k>0?0:PI;g.add(o)}g.traverse(o=>o.castShadow=false);g.userData={wide:w+.14,low:-h/2-.05,high:h/2+.06};return g};
