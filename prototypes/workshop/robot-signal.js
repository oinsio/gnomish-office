// Сигнальная стойка и место ожидания рядом с ней. Они заменяют колокол и коврик: сюда роботы приходят ждать человека.
// Когда приходит робот с вопросом, стойка один раз подаёт сигнал, а потом ровно горит оранжевым, пока кто-то ждёт. Если никто не ждёт, она едва светит бирюзовым.
import * as THREE from 'three';import {turn,put} from './robot-parts.js';import {mesh,join} from './robot-props.js';import {light,assemble,halo,AMBER,TEAL} from './robot-steel.js';import {pedestal,sheet,inset,shell} from './robot-form.js';import {clamp,ease} from './robot-pose.js';
const {PI,sin,cos}=Math,TAU=2*PI,CALL='#ff6d00';
/** Высота: верх опоры, низ и верх фонаря, верх крышки. */
const T={foot:1.02,low:1.72,high:2.3,top:2.46},R=.15;
const parts=()=>{const o=pedestal({base:[.36,.36],waist:[.07,.07],top:[.1,.1],mid:.62,n:2,seams:3,open:26,ribs:0,y1:T.foot});
 const mast=v=>({y:T.foot-.02+(T.low-T.foot-.06)*v,x:.078+.05*v**3,z:.078+.05*v**3,n:2});
 const more={white:[0,1,2].map(i=>shell(mast,i*120+34,i*120+146,{v0:.03,v1:.97,rows:14,cols:14})),iron:[shell(mast,0,360,{out:-.012,thick:.01,rows:12,cols:48}),turn([[0,T.low-.09],[.13,T.low-.09],[R+.05,T.low-.05],[R+.055,T.low-.02],[R+.03,T.low],[0,T.low]],{seg:72,round:.008}),turn([[0,T.high],[R+.03,T.high],[R+.045,T.high+.02],[R+.03,T.high+.045],[0,T.high+.05]],{seg:72,round:.006}),...[0,1,2].map(i=>turn([[R+.004,0],[R+.02,0],[R+.02,.02],[R+.004,.02]],{seg:72,round:.003}).translate(0,T.low+.14+i*.14,0))],
  led:[turn([[.083,T.foot-.012],[.092,T.foot-.012],[.092,T.foot+.004],[.083,T.foot+.004]],{seg:60,round:.001}),...[0,1,2].map(i=>shell(mast,i*120+86,i*120+94,{v0:.08,v1:.9,out:.004,thick:.01,rows:14,cols:1}))],
  hull:[turn([[0,T.high+.05],[.11,T.high+.05],[.1,T.high+.1],[.05,T.top],[0,T.top+.004]],{seg:60,round:.012})]};
 for(const [m,l] of Object.entries(more))(o[m]??=[]).push(...l);return o};
/** Белые лепестки вокруг фонаря. Пока стойка молчит, они прикрывают свет, а на сигнал раскрываются. */
const petal=()=>{const f=v=>{const k=sin(PI*(.16+.72*v));return {y:(T.high-T.low+.14)*v,x:R+.02+.05*k,z:R+.02+.05*k,n:2}};return {white:[shell(f,64,116,{v0:.02,v1:.98,thick:.026,rows:22,cols:14})]}};
const ripple=new THREE.RingGeometry(.94,1,96).rotateX(-PI/2);/** Кольцо света, которое расходится по полу. */
export const wave=color=>{const o=new THREE.Mesh(ripple,new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));o.position.y=.006;o.renderOrder=1;return o};
/** Сколько секунд длится сигнал. */
export const RING=3.2;
/** Стойка. live(t, calling, since): calling от 0 до 1 говорит, ждёт ли кто-то человека, since — сколько секунд назад пришёл последний. */
export const beacon=()=>{const g=new THREE.Group(),led=light(TEAL,.9),lamp=light(TEAL,.5),pool=halo(2.6,2.6,0,0,CALL),core=mesh(turn([[0,T.low],[R-.03,T.low],[R-.03,T.high],[0,T.high]],{seg:48}),lamp),petals=[0,1,2].map(i=>{const hinge=new THREE.Group(),leaf=assemble('petal',petal);hinge.rotation.y=i*TAU/3+PI/3;hinge.position.y=T.low-.06;hinge.add(leaf);g.add(hinge);return leaf}),waves=[wave(CALL),wave(CALL),wave(CALL)];
 const rest=new THREE.Color(TEAL),warm=new THREE.Color(CALL),glow=new THREE.PointLight(CALL,0,5,1.6);glow.position.y=(T.low+T.high)/2;core.castShadow=false;g.add(assemble('beacon',parts,{led}),core,pool,glow,...waves);
 g.userData.live=(t,calling,since=99)=>{const ring=calling*clamp(1-since/RING),beat=ring>0?.5+.5*cos(since*TAU*1.25):0;for(const m of [led,lamp])m.emissive.copy(rest).lerp(warm,calling);lamp.emissiveIntensity=.35+calling*(.75+.8*ring*beat);led.emissiveIntensity=.7+.5*calling;pool.material.opacity=.04+.3*calling+.25*ring*beat;glow.intensity=2.2*calling*(1+ring*beat);
  const open=ease(calling)*.2+ease(ring*2)*.1;for(const p of petals){p.rotation.x=open;p.position.z=.03*ease(calling)}
  waves.forEach((w,i)=>{const k=clamp((since-i*.75)/1.5);w.visible=calling>0&&k>0&&k<1;w.scale.setScalar(.4+2.4*k);w.material.opacity=.7*(1-k)**1.5})};g.userData.live(0,0);return g};
// ─── Место ожидания ───
/** Как далеко друг от друга стоят тумбы, какой глубины площадка и сколько у неё запаса по краям, чтобы крайний робот стоял на ней целиком. */
export const WAITING={gap:1.9,deep:1.5,side:.22};
/** Низкая площадка со светящимся краем. У каждого места свой круг. В его середине стоит тумба, и круг загорается, когда её занял робот. */
export const waiting=(places=2)=>{const g=new THREE.Group(),{gap,deep,side}=WAITING,w=gap*places/2+side,d=deep/2,o=[[-w+.22,-d],[w-.22,-d],[w,-d+.22],[w,d-.22],[w-.22,d],[-w+.22,d],[-w,d-.22],[-w,-d+.22]],edge=light(AMBER,.9);
 g.add(assemble('waiting '+places,()=>({glass:[sheet(inset(o,.03),.012,.017,{r:.05,bevel:.002})],hull:[sheet(o,.02,.02,{r:.06,bevel:.006,hole:inset(o,.03)})],edge:[sheet(inset(o,.028),.006,.0205,{r:.05,bevel:.001,hole:inset(o,.04)})]}),{edge}));
 const spots=Array.from({length:places},(_,i)=>{const m=light(AMBER,.3),x=(i-(places-1)/2)*gap,ring=mesh(join([0,1,2].map(k=>new THREE.RingGeometry(.5,.525,48,1,k*TAU/3+.12,TAU/3-.24).rotateX(-PI/2)).concat([0,1,2].map(k=>put(new THREE.PlaneGeometry(.05,.1).rotateX(-PI/2).translate(0,0,.44),[0,0,0],[0,1,0],k*TAU/3+PI/6+.5)))),m);ring.castShadow=false;ring.position.set(x,.0185,0);g.add(ring);return m});
 /** busy: какие места заняты. */
 g.userData={at:i=>(i-(places-1)/2)*gap,live:(t,busy=[])=>{edge.emissiveIntensity=busy.some(Boolean)?.95:.4;spots.forEach((m,i)=>{m.emissiveIntensity+=((busy[i]?1.25:.25)-m.emissiveIntensity)*.08})}};return g};
