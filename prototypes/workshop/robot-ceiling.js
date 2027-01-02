// Верх цеха: стеклянный потолок в стальном переплёте, фермы под ним, длинные холодные лампы и вывески этапов.
import * as THREE from 'three';import {put,turn} from './robot-parts.js';import {box,mesh} from './robot-props.js';import {repeat,assemble} from './robot-steel.js';import {paint} from './robot-hours.js';import {BAY,HIGH,run} from './robot-walls.js';import {label} from './robot-floor.js';import {skydoor,SKYDOOR} from './robot-skydoor.js';import {flatGlass} from './robot-glass.js';
const {PI,hypot,abs}=Math,BOTH=[1,-1];
/** Низ стекла над фермами. */
export const ROOF=HIGH+.78;const at=(x,y,z,t=0)=>new THREE.Matrix4().makeRotationY(t).setPosition(x,y,z);
/** Прут между двумя точками на плоскости YZ. */
const strut=(a,b,r=.022)=>put(turn([[0,0],[r,0],[r,hypot(b[0]-a[0],b[1]-a[1])],[0,hypot(b[0]-a[0],b[1]-a[1])]],{seg:8}),[0,a[1],a[0]],[0,b[1]-a[1],b[0]-a[0]]);
/** Ферма длиной d поперёк цеха: два пояса и косые прутья. */
const truss=d=>()=>{const n=Math.round(d/1.3),s=d/n,z=i=>-d/2+i*s,lo=HIGH+.1,hi=ROOF-.06;return {rib:[box(.16,.08,d,.01,[0,lo,0]),box(.16,.08,d,.01,[0,hi,0])],mull:Array.from({length:n},(_,i)=>i%2?strut([z(i),hi],[z(i+1),lo]):strut([z(i),lo],[z(i+1),hi])),steel:Array.from({length:n-1},(_,i)=>box(.19,.16,.2,.01,[0,i%2?lo+.03:hi-.03,z(i+1)]))}};
/** Длинная лампа висит под фермами на двух тросах. */
const lamp=()=>({hull:[box(2.1,.05,.24,.014,[0,HIGH-.02,0])],cold:[box(2.02,.014,.17,.005,[0,HIGH-.05,0])],cable:BOTH.map(k=>box(.012,.5,.012,.003,[k*.8,HIGH+.24,0]))});
/** Полоса от a до b с разрывами: gaps это [начало, конец] каждого. Отдаёт куски [середина, длина]. */
const broken=(a,b,gaps)=>[...gaps,[b]].reduce(([out,from],[u,v])=>[[...out,[(from+u)/2,u-from]],v],[[],a])[0];
/** Потолок, лампы и люки doors. У группы lamps свои лампы: их видно в отражении на полу, даже когда самого потолка нет. */
export const ceiling=({W,D,skydoors})=>{const {size}=SKYDOOR,near=(u,v)=>abs(u-v)<size-.01,holes=(at,line,cross)=>skydoors.filter(q=>near(q[line],at)).map(q=>[q[cross]-size,q[cross]+size]).sort((a,b)=>a[0]-b[0]),g=new THREE.Group(),lamps=new THREE.Group(),nx=Math.round(W/BAY),nz=Math.round(D/BAY),inner=n=>Array.from({length:n-1},(_,i)=>(i+1-n/2)*BAY);
 // Ферма стоит через одну полосу стекла, иначе за ними не видно неба.
 g.add(repeat(null,truss(D),inner(nx).filter((_,i)=>i%2).map(x=>at(x,0,0)),paint),assemble(null,()=>({mull:[...inner(nx).flatMap(x=>broken(-D/2,D/2,holes(x,'x','z')).map(([z,l])=>box(.06,.09,l,.01,[x,ROOF+.03,z]))),...inner(nz).flatMap(z=>broken(-W/2,W/2,holes(z,'z','x')).map(([x,l])=>box(l,.07,.05,.01,[x,ROOF+.03,z])))]}),paint));
 g.add(flatGlass(W,D,ROOF+.07,false,skydoors.map(({x,z})=>[x,z,size])));
 const doors=skydoors.map(({x,z})=>{const o=skydoor();o.position.set(x,0,z);g.add(o);return o});
 // Стена поднимается до стекла, чтобы над карнизом не было щели.
 for(const [w,x,z,t] of [[W,0,-D/2,0],[W,0,D/2,PI],[D,-W/2,0,PI/2],[D,W/2,0,-PI/2]]){const o=mesh(run([[-.02,HIGH-.02],[-.02,ROOF+.1]],-w/2-.1,w/2+.1),paint.trim);o.position.set(x,0,z);o.rotation.y=t;g.add(o)}
 const rows=Math.max(2,nz-2),spots=Array.from({length:nx},(_,i)=>Array.from({length:rows},(_,j)=>at((i+.5)*BAY-W/2,0,((j+.5)/rows-.5)*(D-1.4))).filter(m=>{const [x,,z]=m.elements.slice(12);return !skydoors.some(q=>abs(q.x-x)<size&&abs(q.z-z)<size+.2)})).flat();lamps.add(repeat('ceiling lamp',lamp,spots,paint));lamps.traverse(o=>o.castShadow=false);g.traverse(o=>o.castShadow=false);return {g,lamps,doors}};
/** На какой высоте висят вывески этапов: выше голов, но так, чтобы их было легко прочитать. */
export const SIGN=3.6;
/** Вывеска этапа для прогулки: тёмное стекло на двух тросах, на нём светится номер и название. */
export const sign=(n,name)=>{const w=Math.min(3.4,1.3+name.length*.19),h=.46,rope=HIGH+.1-SIGN-h/2,g=assemble(null,()=>({hull:[box(w+.14,.05,.07,.014,[0,h/2+.035,0]),box(w+.14,.035,.06,.01,[0,-h/2-.02,0])],glass:[box(w+.08,h,.035,.008,[0,0,0])],amber:[box(w*.34,.01,.03,.003,[0,-h/2-.042,0])],cable:BOTH.map(k=>box(.014,rope,.014,.003,[k*w*.36,(h+rope)/2,0]))}),paint),map=label(n,name,w-.1,h*.72);for(const k of BOTH){const o=new THREE.Mesh(new THREE.PlaneGeometry(w-.1,h*.72),new THREE.MeshBasicMaterial({map,transparent:true,color:new THREE.Color('#9fdcff').multiplyScalar(1.25)}));o.position.z=k*.021;o.rotation.y=k>0?0:PI;g.add(o)}g.traverse(o=>o.castShadow=false);g.userData={wide:w+.14,low:-h/2-.05,high:h/2+.06};return g};
