// Угол зарядки: три капсулы у ребристой стены, трубы над ними, месяц, янтарная дорожка на полу, площадка робособаки и стеллаж с аккумуляторами.
// Закрытая капсула с месяцем: робот спит. Открытая с роботом: робот свободен. Пустая: робот сейчас работает.
import * as THREE from 'three';import {V,turn,put,slab,rounded,pill} from './robot-parts.js';import {bolt} from './robot-body.js';import {mesh,box,join,draw} from './robot-props.js';import {pod,skin,light,crescent,AMBER,POD_LIGHT} from './robot-pod.js';import {dogGear} from './robodog-gear.js';import {Robot} from './robot-live.js';import {Robodog} from './robodog.js';import {POD} from './robot-work.js';
const {PI,sin,cos,atan2}=Math,BOTH=[1,-1],P=o=>new THREE.MeshPhysicalMaterial(o);
// ─── Аккумулятор ───
/** Длина и радиус аккумулятора. Он лежит вдоль X, начало отсчёта в середине. */
const CELL={long:1.06,r:.145};
const cellForms=()=>{const {long,r}=CELL,h=long/2,lie=g=>g.rotateZ(-PI/2),cap=k=>{const at=(a,b)=>k>0?[a,b]:[-b,-a],ring=(R,a,b,e=.004)=>{const [x,y]=at(a,b);return lie(turn([[0,x],[R,x],[R,y],[0,y]],{seg:56,round:e}))};return {steel:[ring(r,h-.2,h-.055,.008),ring(r+.01,h-.185,h-.165),ring(r+.01,h-.095,h-.075)],blue:[ring(r-.004,h-.056,h-.012,.012)],dark:[ring(r-.045,h-.014,h-.006)],
  led:[lie(turn(k>0?[[r-.06,h-.007],[r-.048,h-.007],[r-.048,h-.001],[r-.06,h-.001]]:[[r-.06,-h+.001],[r-.048,-h+.001],[r-.048,-h+.007],[r-.06,-h+.007]],{seg:56,round:.001}))],amber:[box(.045,.012,.045,.005,[k*(h-.13),0,0]).translate(0,r+.004,0).rotateX(.75)]}};
 const o={steel:[],blue:[],dark:[lie(turn([[0,-h+.15],[.02,-h+.15],[.02,h-.15],[0,h-.15]],{seg:16}))],led:[],amber:[],coil:[]};for(const k of BOTH)for(const [m,l] of Object.entries(cap(k)))o[m].push(...l);
 // Пять светящихся катушек, в каждой по четыре витка.
 for(let i=-2;i<=2;i++)for(let j=0;j<4;j++)o.coil.push(new THREE.TorusGeometry(.066+.012*sin((j+.5)/4*PI),.0105,10,40).rotateY(PI/2).translate(i*.118+(j-1.5)*.021,0,0));
 // Три тонкие стяжки держат стекло.
 o.steel.push(...[.5,2.6,4.7].map(a=>box(long-.36,.008,.008,.002,[0,(r-.012)*cos(a),(r-.012)*sin(a)])));return Object.fromEntries(Object.entries(o).map(([m,l])=>[m,join(l)]))};
let cells;const SEE=P({color:'#bff6ff',transparent:true,opacity:.14,roughness:.08,metalness:0,depthWrite:false,side:THREE.DoubleSide}),BLUE=P({color:'#274a9c',metalness:.35,roughness:.4});
/** Аккумулятор: прозрачный цилиндр со стальными торцами и светящимися катушками. */
export const battery=(led,amber)=>{const g=new THREE.Group(),kit={...skin,blue:BLUE,led,coil:led,amber};cells??=cellForms();for(const [m,q] of Object.entries(cells))g.add(mesh(q,kit[m]));const glass=new THREE.Mesh(turn([[CELL.r-.012,-CELL.long/2+.18],[CELL.r-.006,-CELL.long/2+.18],[CELL.r-.006,CELL.long/2-.18],[CELL.r-.012,CELL.long/2-.18]],{seg:56,round:.001}).rotateZ(-PI/2),SEE);g.add(glass);return g};
/** Стеллаж: тёмная рама со срезанным углом и три ниши. В двух лежат аккумуляторы, третья пуста, и у неё светится край. */
const RACK={w:1.72,h:2.2,d:.52,niche:[1.66,1.1,.54],nw:1.36,nh:.45};
export const rack=()=>{const g=new THREE.Group(),{w,h,d,niche,nw,nh}=RACK,led=light(POD_LIGHT.worker,1),amber=light(AMBER,1.3),hole=(y,x=nw/2,k=nh/2,c=.09)=>[[-x+c,y-k],[x-c,y-k],[x,y-k+c],[x,y+k-c],[x-c,y+k],[-x+c,y+k],[-x,y+k-c],[-x,y-k+c]],face=(o,t,z,holes,e=.008)=>slab(o,t,{bevel:e,holes}).rotateY(-PI/2).translate(0,0,z);
 const outline=rounded([[-w/2,.0],[w/2,0],[w/2,h],[-w/2+.2,h],[-w/2,h-.2]],.02),inner=rounded([[-w/2+.1,.3],[w/2-.1,.3],[w/2-.1,h-.1],[-w/2+.24,h-.1],[-w/2+.1,h-.24]],.02);
 // Рисунок плоской детали лежит в осях [z, y], поэтому после поворота он смотрит вперёд.
 const parts={hull:[face(outline,.07,-.035,[inner])],edge:[face(inner,.05,-.045,niche.map(y=>hole(y))),...niche.map(y=>face(hole(y,nw/2+.022,nh/2+.022,.1),.03,-.012,[hole(y)],.006)),box(w-.24,.17,.03,.008,[0,.16,.0])],dark:[box(w-.06,h-.24,.03,.004,[.01,h/2-.06,-d+.02]),...BOTH.map(k=>box(.03,h-(k<0?.22:.04),d-.06,.004,[k*(w/2-.03),(h-(k<0?.22:.04))/2,-d/2-.03])),box(w-.3,.03,d-.06,.004,[.08,h-.03,-d/2-.03]),...[...niche.map(y=>y-nh/2-.016),h-.27].map(y=>box(nw+.1,.03,d-.08,.004,[0,y,-d/2-.02])),...[0,1,2,3].map(i=>box(.26,.014,.012,.003,[.5,.115+i*.028,.018]))],
  steel:[...BOTH.flatMap(k=>[.08,.28].map(y=>put(bolt(.014),[k*(w/2-.05),y,.0],[0,0,1]))),put(bolt(.014),[w/2-.05,h-.06,0],[0,0,1]),...niche.slice(0,2).flatMap(y=>BOTH.map(k=>box(.09,.1,.24,.01,[k*.33,y-CELL.r-.032,-.2])))],
  amber:[box(.46,.022,.012,.005,[-.02,.165,.018]),box(.44,.024,.012,.005,[.12,h-.05,.004]),...niche.flatMap(y=>BOTH.map(k=>box(.026,.2,.012,.006,[k*(nw/2+.062),y,-.012])))],
  led:[face(hole(niche[2],nw/2-.05,nh/2-.05,.08),.012,-.3,[hole(niche[2],nw/2-.064,nh/2-.064,.075)],.002)]};
 const kit={...skin,led,amber};for(const [m,l] of Object.entries(parts))g.add(mesh(join(l),kit[m]));for(const [i,y] of niche.slice(0,2).entries()){const b=battery(led,amber);b.position.set(0,y,-.2);b.rotation.x=i*.3;g.add(b)}
 g.userData.live=t=>{led.emissiveIntensity=.95+.25*sin(t*1.3)};return g};
// ─── Стена, трубы и стойки ───
/** Где стоит стена, на какой высоте идёт труба и где стоят капсулы: [место, что в ней]. */
const WALL=-1.3,PIPE=3.42,HIGH=4.9,LEFT=-4.25,RIGHT=4.95,PODS=[[-2.55,'sleep'],[0,'free'],[2.85,'away']];
const wall=()=>{const g=new THREE.Group(),parts={deep:[],rib:[],hull:[],steel:[],amber:[],dark:[]},amber=light(AMBER,1.3),W=RIGHT-LEFT+9,mid=(LEFT+RIGHT)/2;
 parts.deep.push(box(W,HIGH,.1,.005,[mid,HIGH/2,WALL-.1]));for(let x=mid-W/2+.1;x<mid+W/2;x+=.17)parts.rib.push(box(.075,HIGH-.02,.09,.012,[x,HIGH/2,WALL-.03]));
 // Цоколь и решётки внизу стены, потолочная балка наверху.
 parts.hull.push(box(W,.3,.16,.015,[mid,.15,WALL+.02]),box(W,.34,.5,.02,[mid,HIGH,WALL+.1]));for(const x of [-3.95,-1.25,1.42,4.55]){parts.hull.push(box(.66,.66,.1,.02,[x,.58,WALL+.05]));for(let i=0;i<7;i++)parts.dark.push(box(.46,.024,.02,.006,[x,.4+i*.06,WALL+.1]))}
 // Две трубы над капсулами уходят по краям вниз.
 const run=(y,z,r,l,q)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[l,y-1.05,z],[l,y-.32,z],[l+.05,y-.1,z],[l+.24,y,z],...Array.from({length:7},(_,i)=>[l+.5+(q-l-1)*i/6,y,z]),[q-.24,y,z],[q-.05,y-.1,z],[q,y-.32,z],[q,y-1.05,z]].map(p=>V(...p)),false,'centripetal'),220,r,14),x0=-1.55,x1=4.4;
 parts.hull.push(run(PIPE,WALL+.2,.06,x0,x1),run(PIPE-.15,WALL+.18,.045,x0+.14,x1-.14));for(const x of [-1.05,.0,1.45,2.85,3.95])parts.steel.push(box(.12,.4,.2,.02,[x,PIPE-.07,WALL+.17]));for(const x of [-.5,2.15,3.4])parts.amber.push(box(.34,.024,.02,.006,[x,PIPE+.012,WALL+.262]));
 for(const x of [0,2.85])parts.steel.push(put(turn([[0,0],[.05,0],[.05,.52],[0,.52]],{seg:20}),[x,PIPE-.6,WALL+.19]));
 const kit={...skin,deep:P({color:'#12151b',roughness:.75,metalness:.3,specularIntensity:.3}),rib:P({color:'#323843',roughness:.6,metalness:.4,specularIntensity:.4}),amber};for(const [m,l] of Object.entries(parts))g.add(mesh(join(l),kit[m]));
 const moon=mesh(crescent().scale(3.6,3.6,2).translate(0,0,0),light('#ffa52a',1.25));moon.position.set(1.3,4.12,WALL+.06);g.add(moon);return g};
/** Стойка на краю угла: косой упор под потолком, янтарные лампы и предупреждающие полосы. k — в какую сторону смотрит упор. */
const column=k=>{const g=new THREE.Group(),amber=light(AMBER,1.3),z=.0,arm=slab(rounded([[-.2,0],[.2,0],[.2,2.05],[.2,3.3],[k*.2+k*.95,HIGH],[k*.2+k*.45,HIGH],[-.2,3.45]].map(([x,y])=>[k>0?x:-x*-1,y]),.03),.42,{bevel:.02}).rotateY(-PI/2);
 const parts={hull:[box(.44,3.5,.46,.03,[0,1.75,z])],edge:[box(.6,.5,.62,.04,[0,.25,z]),box(.54,.12,.56,.03,[0,2.02,z]),box(.34,1.9,.38,.03,[0,0,0]).rotateZ(-k*.62).translate(k*.46,4.1,z)],amber:[box(.04,1.05,.02,.008,[0,1.2,z+.235]),box(.04,.75,.02,.008,[0,2.95,z+.235])],stripe:[0,1].map(i=>slab([[-.19,0],[.19,.2],[.19,.34],[-.19,.14]].map(([x,y])=>[x,y+2.14+i*.26-.03]),.012,{bevel:.002}).rotateY(-PI/2).translate(0,0,z+.234))};
 const kit={...skin,amber,stripe:P({color:'#e0951f',roughness:.5,emissive:'#e0951f',emissiveIntensity:.25})};for(const [m,l] of Object.entries(parts))g.add(mesh(join(l),kit[m]));return g};
/** Янтарная дорожка: светящийся пунктир, который ведёт вдоль капсул и поворачивает в цех. */
const path=()=>{const c=new THREE.CatmullRomCurve3([[-4.2,.5],[-3.4,1.05],[-1.6,1.3],[.4,1.34],[2.4,1.38],[3.5,1.75],[3.75,2.5],[3.1,3.4],[2.2,4.6],[1.3,6]].map(([x,z])=>V(x,.006,z)),false,'centripetal'),n=Math.round(c.getLength()/.5),o=[];for(let i=0;i<n;i++){const u=(i+.5)/n,p=c.getPointAt(u),d=c.getTangentAt(u);o.push(box(.05,.006,.28,.002,[0,0,0]).rotateY(atan2(d.x,d.z)).translate(p.x,p.y,p.z))}return mesh(join(o),light(AMBER,1.5))};
/** Лёгкий туман у основания капсул. Он медленно плывёт. */
const mist=color=>{const g=new THREE.Group(),map=draw(128,128,(x,w)=>{for(const [a,b,r,k] of [[.38,.58,.34,'50'],[.62,.52,.36,'48'],[.5,.42,.28,'38']]){const q=x.createRadialGradient(a*w,b*w,0,a*w,b*w,r*w);q.addColorStop(0,'#ffffff'+k);q.addColorStop(1,'#ffffff00');x.fillStyle=q;x.fillRect(0,0,w,w)}}),m=new THREE.SpriteMaterial({map,color,transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending});for(let i=0;i<4;i++){const s=new THREE.Sprite(m);s.userData.at=[(i%2?1:-1)*(1.02+.12*i),.3,i<2?-.3:.25];s.renderOrder=2;g.add(s)}
 g.userData.live=t=>g.children.forEach((s,i)=>{const [x,y,z]=s.userData.at,a=t*.22+i*1.9;s.position.set(x+.1*sin(a),y+.05*sin(a*1.3),z);s.scale.set(1.15+.15*sin(a*.8),.62+.08*cos(a),1)});return g};
// ─── Сборка ───
/** Угол зарядки целиком. live двигает его, dress переодевает робота и собаку. Середина угла лежит в точке AIM. */
export const AIM=[.3,1.72,0];
export const corner=look=>{const g=new THREE.Group(),home=new THREE.Group(),robot=new Robot({...look,role:'worker'}),dog=new Robodog({...look,role:'dog'}),pad=dogGear('pad'),shelf=rack(),clouds=[];g.add(wall(),path());
 const pods=PODS.map(([x,state])=>{const p=pod(),fog=mist(POD_LIGHT.worker);p.position.x=fog.position.x=x;g.add(p,fog);clouds.push(fog);return [p,state]});
 robot.do('charge');home.add(robot.root);home.position.x=PODS[1][0];dog.do('rest');const nest=new THREE.Group();nest.add(pad,dog.root);nest.position.set(-2.5,0,2.35);nest.rotation.y=.45;shelf.position.set(5.05,0,.95);shelf.rotation.y=-.85;
 const a=column(1),b=column(-1);a.position.set(LEFT-.1,0,-.5);b.position.set(RIGHT+.75,0,-.5);g.add(home,nest,shelf,a,b);let t=0;
 g.userData.live=dt=>{t+=dt;robot.update(dt);dog.update(dt);pad.userData.live(dog.now,dog.t);shelf.userData.live(t);for(const c of clouds)c.userData.live(t);for(const [p,state] of pods)p.userData.live(state==='sleep'?{grab:1,up:1,door:1,moon:1}:state==='free'?robot.shown.gear:{},state==='free'?robot.t:t)};
 g.userData.dress=look=>{robot.dress({...look,role:'worker'});dog.dress({...look,role:'dog'})};return g};
