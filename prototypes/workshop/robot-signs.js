// Знаки причины в технологичном цехе: вопрос при эскалации, восклицательный знак при сбое и шестерёнка на контрольной точке.
// Знак гранёный, как корпус робота: светящиеся части разделены швом и лежат в стальной оправе. Он парит в луче, который выходит из крышки куба. Начало координат на крышке, знак смотрит вдоль Z.
import * as THREE from 'three';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';import {materials} from './robot-look.js';
const {sin,cos,hypot,PI}=Math;
/** Свет знаков. Голубой темнее, чем свет куба, чтобы знак с ним не сливался. */
export const SIGN_LIGHT={escalation:'#ffa200',infra:'#ff1d12',checkpoint:'#148cff'};
/** Половина высоты знака, высота его середины над кубом, ширина оправы и толщина. Оправа и толщина даны в долях половины высоты. */
const SIZE=.215,UP=.36,RIM=.075,DEEP=.3;
// ─── Контуры ───
// Знак рисуется в квадрате от −1 до 1. Контур это список точек против часовой стрелки.
const turned=p=>p.reduce((s,[x,y],i)=>{const [a,b]=p[(i+1)%p.length];return s+x*b-a*y},0)<0?[...p].reverse():p;
/** Направление вправо от отрезка. У контура против часовой стрелки это наружу. */
const out=([x,y],[a,b])=>{const l=hypot(a-x,b-y);return [(b-y)/l,-(a-x)/l]};
/** Сдвигает точку c так, чтобы обе соседние стороны отошли на e. */
const miter=(c,n,k,e)=>{const d=1+n[0]*k[0]+n[1]*k[1];return [c[0]+(n[0]+k[0])/d*e,c[1]+(n[1]+k[1])/d*e]};
/** Раздвигает контур наружу на e. */
const grow=(points,e)=>{const p=turned(points),n=p.length;return p.map((c,i)=>miter(c,out(p[(i-1+n)%n],c),out(c,p[(i+1)%n]),e))};
/** Полоса ширины w вдоль ломаной. */
const ribbon=(p,w)=>{const side=e=>p.map((c,i)=>{const n=i?out(p[i-1],c):out(c,p[1]);return miter(c,n,i<p.length-1?out(c,p[i+1]):n,e)});return [...side(w/2),...side(-w/2).reverse()]};
/** Точка под знаком: квадрат со срезанными углами. */
const dot=(y=-.84,r=.19,k=.11)=>[[-k,-r],[k,-r],[r,-k],[r,k],[k,r],[-k,r],[-r,k],[-r,-k]].map(([a,b])=>[a,b+y]);
const polar=(r,a)=>[r*sin(a),r*cos(a)],HOOK=[[-.47,.4],[-.47,.66],[-.21,.92],[.21,.92],[.47,.66],[.47,.36]];
const COG={teeth:8,out:.98,foot:.72,hole:.36},STEP=2*PI/COG.teeth,tooth=i=>[[COG.foot,-.31],[COG.out,-.18],[COG.out,.18],[COG.foot,.31]].map(([r,k])=>polar(r,(i+k)*STEP)),hexagon=[0,1,2,3,4,5].map(i=>polar(COG.hole,i*PI/3));
/** Половина шестерёнки. Шов проходит между зубьями наискосок, как у восклицательного знака. */
const half=k=>{const a=STEP/2,edge=COG.hole*cos(PI/6)/cos(PI/6-a),inner=[1,2,3].map(i=>polar(COG.hole,i*PI/3)),seam=.028,p=[polar(edge,a),polar(COG.foot*.99,a),...[1,2,3,4].flatMap(tooth),polar(COG.foot*.99,a+PI),polar(edge,a+PI),...inner.reverse()];return p.map(([x,y])=>[k*(x+seam*cos(a)),k*(y-seam*sin(a))])};
/** face это светящиеся части, shell то, вокруг чего идёт оправа. */
const SHAPES={
 escalation:{face:[ribbon([...HOOK,[.3,.19]],.3),ribbon([[.25,.14],[0,-.11],[0,-.4]],.3),dot()],shell:[ribbon([...HOOK,[0,-.11],[0,-.4]],.3),dot()]},
 infra:{face:[[[-.25,.84],[-.12,.98],[.12,.98],[.25,.84],[.215,.42],[-.23,.18]],[[-.226,.1],[.21,.34],[.15,-.4],[-.15,-.4]],dot()],shell:[[[-.25,.84],[-.12,.98],[.12,.98],[.25,.84],[.15,-.4],[-.15,-.4]],dot()]},
 checkpoint:{face:[half(1),half(-1)],shell:[Array.from({length:COG.teeth},(_,i)=>tooth(i)).flat()],hole:hexagon}};
// ─── Детали ───
const path=p=>p.map(q=>new THREE.Vector2(...q)),solid=(p,hole,depth,bevel)=>{const s=new THREE.Shape(path(p));if(hole)s.holes.push(new THREE.Path(path(hole)));return new THREE.ExtrudeGeometry(s,{depth:depth-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2}).translate(0,0,bevel-depth/2)};
/** Разорванное кольцо света вокруг луча. */
const ring=(r,w,y)=>[0,1,2].map(i=>new THREE.TorusGeometry(r,w,8,24,PI/2).rotateX(PI/2).rotateY(i*2*PI/3+.5).translate(0,y,0));
const beam=color=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{color:{value:new THREE.Color(color)}},vertexShader:'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 color;varying float h;void main(){gl_FragColor=vec4(color*.3*(1.-h),1.);}'});
const seen={},parts=kind=>seen[kind]??=(()=>{const {face,shell,hole}=SHAPES[kind],color=SIGN_LIGHT[kind],top=UP-SIZE*.55;
 return {steel:materials('graphite','#2b4c9f').metal,light:new THREE.MeshStandardMaterial({color:'#000000',emissive:color,emissiveIntensity:1.05,roughness:.35}),beam:beam(color),
  shell:mergeGeometries(shell.map(p=>solid(grow(p,RIM),hole&&grow(hole,-RIM),DEEP,.035))).scale(SIZE,SIZE,SIZE),face:mergeGeometries(face.map(p=>solid(turned(p),null,DEEP+.07,.03))).scale(SIZE,SIZE,SIZE),
  rings:mergeGeometries([...ring(.05,.004,.004),...ring(SIZE*.62,.0028,.075)]),ray:new THREE.CylinderGeometry(SIZE,.035,top,48,1,true).translate(0,top/2,0)}})();
/** Знак причины kind: escalation, infra или checkpoint. userData.live поворачивает его к точке eye и слегка покачивает. */
export const robotSign=kind=>{const p=parts(kind),g=new THREE.Group(),body=new THREE.Group(),at=new THREE.Vector3(),turn=new THREE.Quaternion(),UPWARD=new THREE.Vector3(0,1,0);let t=0;
 body.add(new THREE.Mesh(p.shell,p.steel),new THREE.Mesh(p.face,p.light));body.position.y=UP;g.add(body,new THREE.Mesh(p.rings,p.light),new THREE.Mesh(p.ray,p.beam));
 g.userData.live=(dt,eye)=>{t+=dt;g.worldToLocal(at.copy(eye));body.quaternion.copy(turn.setFromAxisAngle(UPWARD,Math.atan2(at.x,at.z)+.22*sin(t*1.3)));body.position.y=UP+.012*sin(t*1.9)};return g};
