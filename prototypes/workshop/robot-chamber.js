// Испытательная камера: в стеклянном цилиндре парит куб без номера, а два кольца и луч осматривают его. Это украшение, как машина с колбой у гномов.
import * as THREE from 'three';import {turn} from './robot-parts.js';import {mesh,join} from './robot-props.js';import {skin,light,assemble,TEAL,BLUE} from './robot-steel.js';import {pedestal,shell} from './robot-form.js';import {blank} from './robot-cube.js';
const {PI,sin,cos}=Math,TAU=2*PI;
/** Низ и верх стекла, его радиус и середина куба. */
const C={low:.86,high:2.06,r:.47,mid:1.45};
const parts=()=>{const {low,high,r}=C,o=pedestal({base:[.5,.5],waist:[.24,.24],top:[.5,.5],mid:.48,n:2,seams:3,open:24,ribs:0,y1:low-.1}),turned=(...p)=>turn(p,{seg:96,round:.006});
 const more={white:[turned([r-.02,low-.1],[r+.1,low-.1],[r+.13,low-.06],[r+.12,low-.01],[r+.05,low+.02],[r+.02,low+.02]),turned([r+.02,high-.02],[r+.06,high-.02],[r+.12,high+.02],[r+.11,high+.08],[r-.08,high+.17],[r-.16,high+.18])],
  iron:[turned([0,low-.1],[r,low-.1],[r,low],[r-.03,low+.012],[0,low+.012]),turned([0,high],[r,high],[r+.02,high+.03],[r-.12,high+.175],[.16,high+.175],[.15,high+.25],[.1,high+.27],[0,high+.27]),turned([0,high-.1],[.07,high-.1],[.1,high-.06],[.12,high],[0,high])],
  led:[turned([r+.03,low+.014],[r+.045,low+.014],[r+.045,low+.03],[r+.03,low+.03]),turned([r+.03,high-.03],[r+.045,high-.03],[r+.045,high-.014],[r+.03,high-.014]),turned([.17,high+.19],[.185,high+.19],[.185,high+.205],[.17,high+.205])],
  teal:[turned([.2,low+.01],[.225,low+.01],[.225,low+.02],[.2,low+.02]),turned([.3,low+.01],[.308,low+.01],[.308,low+.018],[.3,low+.018]),turned([0,high-.112],[.055,high-.112],[.055,high-.1],[0,high-.1])],
  // Три белых ребра держат крышку. Между ними стекло.
  ribs:[0,1,2].map(i=>shell(v=>({y:low+(high-low)*v,x:r+.035,z:r+.035,n:2}),i*120+26,i*120+34,{thick:.03,rows:1,cols:3}))};
 for(const [m,l] of Object.entries(more))(o[m]??=[]).push(...l);o.white.push(...o.ribs);delete o.ribs;return o};
const GLASS=new THREE.MeshPhysicalMaterial({color:'#bfeaff',transparent:true,opacity:.09,roughness:.05,depthWrite:false,side:THREE.DoubleSide});
/** Плоский веер луча: он падает сверху на куб. */
const fan=()=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(.03,.36,C.high-.1-C.low,48,1,true).translate(0,(C.high-.1+C.low)/2,0),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},color:{value:new THREE.Color(TEAL)}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float t;uniform vec3 color;varying vec2 q;void main(){float a=q.x*6.2832,b=pow(.5+.5*cos(3.*a-t*1.4),6.);gl_FragColor=vec4(color*(.03+.3*b)*(.35+.65*q.y),1.);}'}));o.renderOrder=1;return o};
/** Камера. live(t) крутит куб, водит кольца вверх и вниз и поворачивает луч. */
export const chamber=()=>{const g=new THREE.Group(),led=light(BLUE,1),teal=light(TEAL,1),box=blank(),glass=new THREE.Mesh(new THREE.CylinderGeometry(C.r,C.r,C.high-C.low,96,1,true).translate(0,(C.low+C.high)/2,0),GLASS),beam=fan(),rings=[.4,.355].map((r,i)=>{const o=mesh(join([new THREE.TorusGeometry(r,.0085,10,96).rotateX(PI/2),...[0,1,2].map(k=>new THREE.BoxGeometry(.05,.03,.03).translate(r,0,0).rotateY(k*TAU/3))]),i?light(TEAL,1.3):skin.steel),line=mesh(new THREE.TorusGeometry(r-.012,.0035,8,96).rotateX(PI/2),light(TEAL,1.5));o.add(line);g.add(o);return o});
 glass.renderOrder=3;box.scale.setScalar(.9);g.add(assemble('chamber',parts,{led,teal}),box,glass,beam);g.userData.live=t=>{box.position.y=C.mid+.018*sin(t*1.3);box.rotation.set(.12*sin(t*.5),t*.4,0);rings.forEach((o,i)=>{o.position.y=C.mid+(i?-1:1)*.27*sin(t*.9+i*.6);o.rotation.y=t*(i?-.8:.6)});beam.material.uniforms.t.value=t};g.userData.live(0);return g};
