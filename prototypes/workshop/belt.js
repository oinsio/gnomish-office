// Лента между этапами, арки на ней и дорожки возврата на полу. Лента кожаная и гладкая, она лежит в латунной раме, а под ней трубки и колбы. Полос и роликов на ней нет нарочно: издалека они рябят и отвлекают от кубов.
// Путь ленты считает track.js. Здесь он только одевается в металл, поэтому лента любой длины и формы получается сама.
import * as THREE from 'three';
import {block,bolt,collar,face,gear,hose,item,link,pipe,put,sheet,solid,turn,turned} from './metal.js';
import {BOTH,DARK,ENAMEL,beamPaint,lens,plate,side} from './landmarks.js';
import {haloPaint,paints,roomItem} from './room.js';
import {BELT,PLACE} from './moves.js';

const {half}=BELT,TOP=PLACE.top,V=(...a)=>new THREE.Vector3(...a);
/** Направления в точке пути: t вперёд, u вверх от ленты, r вправо по ходу. */
const frame=t=>{const r=V(-t.z,0,t.x).normalize();return {t,r,u:r.clone().cross(t)}};
/** Тянет сечение вдоль пути. Каждая полоса сечения задана двумя точками [вбок, вверх] и яркостью. */
const swept=(paint,stops,edges)=>[[paint,solid(stops.slice(1).flatMap((b,i)=>{const a=stops[i],at=(q,[x,y])=>q.p.clone().addScaledVector(q.r,x).addScaledVector(q.u,y);return edges.map(([p,q,tone=1])=>[[at(a,p),at(b,p),at(b,q),at(a,q)],tone])}))]];
/** Брусок сечением от [x0, y0] до [x1, y1], который тянется вдоль ленты. Верхнее ребро светлее, как у остальных деталей. */
const bar=(x0,y0,x1,y1,tone=1)=>[[[x1,y1],[x0,y1],tone*1.5],[[x0,y1],[x0,y0],tone],[[x0,y0],[x1,y0],tone*.5],[[x1,y0],[x1,y1],tone]];

// ─── Детали, которые повторяются ───
/** Кожа ленты: матовая и ровная. Вдоль краёв идут две светлые полосы, поперёк нет ничего, иначе лента снова зарябит. */
const hide=()=>new THREE.MeshStandardMaterial({color:'#5f4333',vertexColors:true,roughness:.92,metalness:0});
const cap=item(()=>BOTH.flatMap(s=>face([...collar('steel',.066,.03,{n:12}),...put(turned('brass',[[.05,0],[.045,.022],[.02,.03],[0,.03]],{n:12}),0,.012,0)],s>0?'z':'-z',[0,-.056,s*(half+.012)])));
/** Светящийся уголок на боку рамы показывает, куда едет лента. */
const chevron=roomItem(()=>BOTH.flatMap(s=>put(turn(sheet('trail',[[-.05,-.06],[.02,-.06],[.08,0],[.02,.06],[-.05,.06],[.01,0]],.012),s*Math.PI/2),0,-.105,s*(half+.012))),null,paints('trail'));
const leg=item(()=>[...BOTH.flatMap(s=>[...put(turned('brass',[[.15,0],[.16,.015],[.16,.05],[.1,.13],[.075,.15],[0,.15]],{n:16}),0,-TOP,s*(half-.08)),...put(collar('steel',.055,TOP-.36,{n:12}),0,-TOP/2-.06,s*(half-.08)),...put(collar('brass',.075,.05,{n:14}),0,-.5,s*(half-.08)),...block('brass',[.2,.14,.13],[0,-.25,s*(half-.05)],{bevel:.014}),...bolt('steel',.028,[0,-.25,s*(half+.016)],s>0?'z':'-z')]),...link('steel',[0,-.5,-half+.08],[0,-.5,half-.08],.03)],(x,y)=>DARK(x,y+TOP));
const flask=item(()=>BOTH.flatMap(s=>[...put(side(collar('cyan',.05,.36,{n:14,edge:1})),0,-.36,s*(half-.1)),...BOTH.flatMap(e=>[...put(side(collar('brass',.075,.07,{n:16})),e*.21,-.36,s*(half-.1)),...hose([[e*.24,-.36,s*(half-.1)],[e*.42,-.4,s*(half-.1)],[e*.62,-.34,s*(half-.1)],[e*.72,-.22,s*(half-.1)]],{r:.032,rib:.036})])]));
const cog=item(()=>BOTH.flatMap(s=>[...put(gear('brass',.2,{teeth:12,depth:.05}),0,-.36,s*(half+.05)),...link('steel',[0,-.36,s*(half-.1)],[0,-.36,s*(half+.05)],.03),...block('brass',[.13,.24,.06],[0,-.3,s*(half-.05)],{bevel:.012})]));
/** Рисует предмет во многих местах сразу. */
const many=(make,spots)=>{const g=new THREE.Group();make().traverse(m=>{if(!m.isMesh)return;const o=new THREE.InstancedMesh(m.geometry,m.material,spots.length);spots.forEach((x,i)=>o.setMatrixAt(i,x));o.receiveShadow=true;o.userData.casts=m.castShadow;g.add(o)});return g};

/** Собирает ленту по её пути. Сама она неподвижна: движение видно по кубам. */
export const beltway=belt=>{
 const {dots,step,rows,bridges}=belt,g=new THREE.Group(),p=dots.map(d=>V(...d)),dirs=p.map((q,i)=>(p[i+1]??q).clone().sub(p[i-1]??q).normalize()),spot=i=>({p:p[i],...frame(dirs[i])});
 // На прямой хватает двух сечений, а на повороте и на горке нужны все.
 const bends=p.map((q,i)=>i===0||i===p.length-1||dirs[i-1].angleTo(dirs[i])>1e-3||dirs[i].angleTo(dirs[i+1])>1e-3),stops=p.flatMap((_,i)=>bends[i]?[spot(i)]:[]),matrix=i=>{const {t,u,r}=spot(i);return new THREE.Matrix4().makeBasis(t,u,r).setPosition(p[i])},every=(gap,from=0,ok=()=>true)=>Array.from({length:Math.floor(((p.length-1)*step-from)/gap)+1},(_,k)=>Math.round((from+k*gap)/step)).filter(i=>i<p.length&&ok(i)).map(matrix);
 const level=i=>Math.abs(p[i].y-TOP)<.005&&rows.some(r=>Math.abs(r.z-p[i].z)<.005);
 const rails=()=>[...BOTH.flatMap(s=>{const b=(x0,y0,x1,y1,k)=>s>0?bar(x0,y0,x1,y1,k):bar(-x1,y0,-x0,y1,k);return [...swept('steel',stops,b(half-.05,-.2,half,.0)),...swept('brass',stops,b(half-.065,0,half+.015,.04)),...swept('brass',stops,b(half-.06,-.24,half+.012,-.19))]}),...swept('steel',stops,bar(-half+.05,-.17,half-.05,-.13,.45)),...swept('hide',stops,bar(-half+.06,-.05,half-.06,0,.67)),...BOTH.flatMap(s=>swept('hide',stops,bar(s*(half-.13)-.022,-.01,s*(half-.13)+.022,.004,.95))),
  // Заглушки на концах: у начала латунная, а в конце красный упор.
  ...[0,p.length-1].flatMap(i=>{const {t}=spot(i),e=i?1:-1;return [...block('brass',[.06,.3,half*2+.08],[p[i].x+t.x*e*.02,TOP-.1,p[i].z],{bevel:.014}),...(i?block('red',[.05,.12,half*1.5],[p[i].x+t.x*.03,TOP+.1,p[i].z],{bevel:.014}):[])]}),
  // Опоры горки: четыре стойки у прохода и подкосы к ним.
  ...bridges.flatMap(b=>{const m=(b.from+b.to)/2,y=BELT.over-.24;return BOTH.flatMap(q=>{const z=m+q*(b.free+.12);return [...BOTH.flatMap(s=>{const x=b.x+s*(half+.02);return [...block('steel',[.13,y-.1,.13],[x,y/2,z],{bevel:.014}),...block('brass',[.26,.16,.26],[x,.08,z],{bevel:.02,flare:.16}),...bolt('steel',.034,[x+s*.135,.08,z],s>0?'x':'-x'),...block('brass',[.19,.14,.2],[x,y-.05,z],{bevel:.016}),...link('brass',[x,1.1,z],[x,1.62,z+q*.5],.028)]}),...link('steel',[b.x-half,1.15,z],[b.x+half,1.15,z],.028),
   // Полосы, чтобы никто не стукнулся лбом.
   ...block('brass',[half*2+.1,.16,.05],[b.x,y-.02,z-q*.12],{bevel:.01}),...[-2,-1,0,1,2].flatMap(k=>put(plate('soot',[[-.05,-.075],[.03,-.075],[.08,.075],[0,.075]],.056),b.x+k*.17,y-.02,z-q*.12))]})})];
 g.add(item(rails,null,{...ENAMEL,soot:sooty,hide})());
 g.add(many(cap,every(.6,.1)),many(chevron,every(1.2,.4,i=>!belt.gates.some(q=>Math.abs(q.s-i*step)<.5))),many(leg,every(2.4,.5,level)),many(flask,every(4.8,1.7,level)),many(cog,every(4.8,4.1,level)));
 return g};
const sooty=()=>new THREE.MeshStandardMaterial({color:'#1c1618',vertexColors:true,roughness:.9,metalness:.1});

// ─── Арка ───
/** Куб проезжает сквозь кольцо вдоль X. По бокам стоят тумбы с зелёными лампами, сверху голова сканера. */
const RING={y:1.24,r:.62},POST=.98;
const gate=()=>[...put(side(turned('brass',[[.62,-.1],[.65,-.12],[.77,-.12],[.8,-.09],[.8,.09],[.77,.12],[.65,.12],[.62,.1],[.62,-.1]],{n:40})),0,RING.y,0),...put(side(turned('cyan',[[.6,-.035],[.622,-.035],[.622,.035],[.6,.035],[.6,-.035]],{n:40,edge:1})),0,RING.y,0),
 ...Array.from({length:12},(_,i)=>{const a=(i+.5)/12*2*Math.PI;return BOTH.flatMap(s=>bolt('steel',.022,[s*.12,RING.y+Math.sin(a)*.71,Math.cos(a)*.71],s>0?'x':'-x'))}).flat(),
 // Голова сканера с линзами на обе стороны.
 ...put(turned('steel',[[.13,0],[.14,.012],[.14,.1],[.1,.13],[0,.13]],{n:20}),0,RING.y+.5,0),...put(turned('brass',[[.09,0],[.16,.02],[.16,.1],[.12,.12],[.12,.2],[.17,.22],[.17,.42],[.14,.46],[.08,.5],[.05,.52],[.05,.58],[0,.6]],{n:24}),0,RING.y+.76,0),...BOTH.flatMap(s=>s>0?lens(.075,[0,RING.y+1.08,.155]):turn(lens(.075,[0,RING.y+1.08,.155]),0,Math.PI)),
 ...BOTH.flatMap(s=>[
  // Тумба: стальная нога, латунный ящик с лампой и чёрными полосами.
  ...block('brass',[.5,.16,.42],[0,.08,s*POST],{bevel:.022,flare:.14}),...block('steel',[.32,.86,.24],[0,.56,s*POST],{bevel:.014}),...block('brass',[.5,.78,.32],[0,1.36,s*POST],{bevel:.026}),...block('steel',[.42,.05,.26],[0,1.78,s*POST],{bevel:.012}),...BOTH.flatMap(e=>[1.04,1.68].flatMap(y=>bolt('steel',.026,[e*.2,y,s*(POST+.16)],s>0?'z':'-z'))),
  ...put(turn([-1.5,-.5,.5,1.5].flatMap(k=>put(plate('soot',[[-.045,-.1],[.02,-.1],[.09,.1],[.025,.1]],.02),k*.1-.02,0,0)),0,s>0?0:Math.PI),0,1.16,s*(POST+.158)),
  ...face(turned('steel',[[.15,0],[.16,.012],[.15,.05],[.12,.05]],{n:26}),s>0?'z':'-z',[0,1.5,s*(POST+.15)]),
  // Связь тумбы с кольцом, трубка и шестерёнка внизу.
  ...block('brass',[.2,.2,.24],[0,1.36,s*.84],{bevel:.02}),...hose([[0,RING.y+1.0,s*.14],[0,RING.y+1.08,s*.45],[0,RING.y+.95,s*.85],[0,1.8,s*POST]],{r:.038,rib:.04,glow:s>0?[.5,.72]:null}),...put(gear('brass',.2,{teeth:12,depth:.05}),0,.56,s*(POST+.16)),...link('steel',[0,.56,s*POST],[0,.56,s*(POST+.16)],.034),...put(collar('cyan',.03,.3,{n:12,edge:1}),.21,.52,s*(POST+.06)),...[.36,.68].flatMap(y=>put(collar('brass',.045,.04,{n:14}),.21,y,s*(POST+.06)))])];
/** Лампы и луч. Пока кубов рядом нет, арка не светит. Куб подъезжает, и загорается голубой луч. Куб проехал, и луч зеленеет и гаснет, а лампы мягко загораются зелёным. scan: насколько включён луч. */
const glowing=()=>{const o=new THREE.Group(),lamp=new THREE.MeshStandardMaterial({color:'#0a3a20',roughness:.15,metalness:.05,emissive:'#25ff6a'}),halo=haloPaint(),ray=new THREE.Mesh(new THREE.CylinderGeometry(.07,.36,.62,32,1,true),beamPaint()),dome=new THREE.SphereGeometry(.12,20,10,0,Math.PI*2,0,Math.PI/2),blue=ray.material.color.clone(),green=new THREE.Color('#35ff7a');halo.uniforms.tone.value.copy(green);ray.position.y=RING.y+.19;o.add(ray);
 for(const s of BOTH){const q=new THREE.Mesh(dome,lamp),h=new THREE.Mesh(new THREE.SphereGeometry(.6,20,14),halo);q.rotation.x=s*Math.PI/2;q.scale.y=.55;q.position.set(0,1.5,s*(POST+.17));h.position.copy(q.position);h.castShadow=false;o.add(q,h)}
 for(const q of o.children)q.userData.once=true;
 o.userData.live=(k,dt,calm,scan)=>{lamp.emissiveIntensity=.02+.95*k;halo.uniforms.power.value=.55*k;ray.visible=scan>.01;ray.material.color.copy(blue).lerp(green,k);ray.material.opacity=.5*scan};return o};
export const GATE=item(gate,DARK,{...ENAMEL,soot:sooty}),GATE_LIVE=glowing;

// ─── Дорожка возврата ───
const WIDE=.36,LIFT=.03;
/** Узкая стальная дорожка в полу с латунными уголками. По ней задачу несут назад. Она скромнее ленты, потому что это не главный путь. */
export const returnTrail=returns=>roomItem(()=>returns.flatMap(({path})=>path.slice(1).flatMap((b,i)=>{const a=path[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx),n=Math.max(1,Math.round(l/.62)),last=i===path.length-2;
 return put(turn([...block('steel',[l+(last?0:WIDE),.012,WIDE],[l/2,LIFT-.006,0],{bevel:.003,tone:1.1}),...BOTH.flatMap(s=>block('brass',[l-WIDE,.016,.03],[l/2,LIFT-.004,s*WIDE/2],{bevel:.004})),...Array.from({length:n},(_,k)=>put(sheet('brass',[[-.11,-.1],[-.02,-.1],[.08,0],[-.02,.1],[-.11,.1],[-.01,0]],.012),(k+.5)*l/n,LIFT,0)).flat()],0,yaw),a[0],0,a[1])})),null)();
