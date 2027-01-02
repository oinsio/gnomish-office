// Цех роботов: комната, мебель, лента и всё, что в нём движется. План и роли предметов приходят из layout.js, как и у гномов.
import * as THREE from 'three';import {View} from './view.js';import {picture} from './robot-view.js';import {look,shade} from './themes.js';import {ui} from './i18n.js';
import {room} from './robot-room.js';import {plan} from './robot-plan.js';import {between,dress,outdoors} from './robot-hours.js';import {GATE,HIGH,THICK} from './robot-walls.js';
import {Ground} from './ground.js';import {Street} from './city-walk.js';import {airfield} from './robot-airfield.js';import {PAD as DRONE_PAD} from './drone-pad.js';import {GROUND,air} from './city-light.js';import {Pastime} from './pastime.js';import {riverside} from './robot-fishing.js';import {Pace} from './robot-pace.js';
import {DESK,BELT,clamp,ease as soft} from './robot-pose.js';import {ROLES} from './robot-look.js';import {Worker,Helper} from './robot-actors.js';import {Copies,pieces} from './robot-copies.js';import {slim,fuse,blend,ease} from './robot-light.js';import {halo} from './robot-steel.js';
import {workplace} from './robot-desk.js';import {desk as pillar} from './robot-props.js';import {pod,POD_LIGHT} from './robot-pod.js';import {POD,NICHE} from './robot-work.js';import {dogGear} from './robodog-gear.js';import {PAD} from './robodog-moves.js';import {rack} from './robot-corner.js';
import {showcase,cassettes,crates} from './robot-racks.js';import {chamber} from './robot-chamber.js';import {safe,vault} from './robot-safe.js';import {screen} from './robot-screen.js';import {dispenser} from './robot-dispenser.js';import {beacon,waiting,wave} from './robot-signal.js';import {hatch,HATCH_TIME} from './robot-hatch.js';import {robotSign,SIGN_LIGHT} from './robot-signs.js';import {cube} from './robot-cube.js';import {beltway,gate,stand,OK} from './robot-belt.js';import {CUBE_LIGHT} from './robot-cube.js';
const {hypot,max,min,abs,exp}=Math,UP=new THREE.Vector3(0,1,0),HALF=DESK.cube/2;
/** Сколько роботов рядом с человеком показаны подробно и с какого расстояния: в полной картинке и в простой. */
const CLOSE={full:{count:3,far:5.5},simple:{count:1,far:2.5}};
/** Знак висит над серединой верха куба: высота середины знака и насколько он крупнее, чем на странице роботов. */
const SIGN={up:.36,far:20,most:1.9};
/** Сколько тумб может понадобиться роботам, которым не хватило стола. */
const SPARE=16;
/** Волна света на полу: сколько секунд она бежит, на сколько отстаёт следующая, цвет, докуда доходит и когда начинается первая. Роботу, который сдал задачу, она вторит в миг, когда он приземляется. */
const WAVE={long:1.1,gap:.17,party:{color:'#5dff9a',far:2.1,after:1.25,count:3},ok:{color:'#5dff9a',far:1.5,after:0,count:1},bad:{color:'#ff4d3d',far:1.5,after:0,count:1}};
/** Мерки цеха для посетителя, который по нему ходит. Что значит каждая, сказано в ground.js. */
const UNDERFOOT={belt:{half:BELT.half,thick:.17},cube:DESK.cube,table:DESK.top,gate:{y:1.03,r:.5,head:1.53,deep:.25,side:.6,ahead:1.3},wall:{in:.2,out:THICK+.35},door:{half:GATE.half,high:GATE.high,leaf:-.3},lid:HIGH-.9,posts:{beacon:.35},spare:.31};
/** Ближе этого дымки над городом нет. */
const CLEAR=50;
/** За сколько секунд глаза привыкают к свету, когда человек выходит на улицу. */
const USED_TO=.8;
const place=({x,z,y=0,yaw=0})=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(UP,yaw),new THREE.Vector3(1,1,1));
/** Приближает число к цели. rate: во сколько раз за секунду. */
const near=(was,to,rate,dt)=>was==null?to:was+(to-was)*(1-exp(-rate*dt));
// ─── Вещи ───
const desk=kind=>({make:()=>workplace(kind,'screens'),play:(o,{ready,t=0,u=0})=>{o.userData.ready(ready);o.userData.live(t,u)},samples:[{ready:{}},{ready:{cube:true},t:1.3,u:.1},{ready:{cube:true,scan:true},t:2.1,u:.15},{ready:{cube:true,iron:true},t:3,u:.4}]});
const charger=color=>({make:()=>pod(color),play:(o,{t=0,...s})=>o.userData.live(s,t),samples:[{},{grab:1,up:1},{grab:1,up:1,door:1,moon:1,t:1}]});
/** Вещи, которых в цехе много. Их рисует Copies. Ключ: роль из плана, а у капсулы ещё и чья она. */
const MANY={spec:desk('spec'),code:desk('code'),check:desk('check'),ship:desk('ship'),pillar:{make:pillar},cassettes:{make:cassettes},crates:{make:crates},batteries:{make:rack},'pod worker':charger(POD_LIGHT.worker),'pod judge':charger(POD_LIGHT.judge),'pod arbiter':charger(POD_LIGHT.arbiter),pad:{make:()=>dogGear('pad'),play:(o,{charge=0,t=0})=>o.userData.live({charge},t)}};
/** Вещи, которые стоят по одной или по две. */
const FEW={showcase,screen,dispenser,vault,safe,beacon,chamber,waiting:()=>waiting(3)};
let steel;/** Куб задачи: рама склеена в одну форму на всех, а стекло и номер у каждого свои. */
const box=(number,color)=>{const o=cube(String(number).padStart(2,'0'),color),frame=o.children.filter(q=>q.material.isMeshPhysicalMaterial&&!q.material.emissiveMap);steel??=(({geometry,materials})=>({geometry,paint:blend(materials)}))(fuse(frame.map(q=>({geometry:slim(q.geometry,.0006),material:q.material}))));
 for(const q of frame)o.remove(q);const body=new THREE.Mesh(steel.geometry,steel.paint);body.castShadow=body.receiveShadow=true;o.add(body);for(const q of o.children)if(q!==body){q.userData.once=true;if(q.material.map)q.castShadow=false;if(q.material.emissiveMap&&q.material.map){q.material.emissiveMap.dispose();q.material.emissiveMap=q.material.map}}return o};
export class RobotScene extends View{
 cube=DESK.cube;t=0;waves=[];
 constructor(el){const r=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});r.setPixelRatio(min(devicePixelRatio,2));r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;super(el,r);this.view=picture(this);this.fun=new Pastime(this.cam,r.domElement,riverside());this.s.add(this.fun.fishing.g);this.pace=new Pace(simple=>{this.view.simple(simple);if(this.el.clientWidth)this.size();if(this.room)this.adapt()})}
 size(){const {clientWidth:w,clientHeight:h}=this.el;this.view?.size(w,h);if(this.mode==='all'&&this.L)this.overview(true)}
 /** Свет в цехе и город за окном в этот час. */
 shine(){if(!this.room)return;const v=this.indoors=dress(shade(),this.hour);this.street=outdoors(v);this.adapt();for(const q of Object.values(this.many))q.copies.repaint()}
 /** Свет, к которому привыкли глаза: в цехе его дают лампы, а на улице небо. */
 adapt(){const {W,D}=this.L,k=soft(this.open);this.room.userData.wear(this.indoors,k*this.indoors.now.lights);this.view.wear({...between(this.indoors,this.street,k),hall:[W/2,D/2]})}
 build(sim){
  this.sim=sim;if(this.hallway)this.drop(this.hallway);const L=this.L=sim.L,g=this.hallway=new THREE.Group();this.s.add(g);const scheme=plan(L,sim.stages.map(s=>s.name));this.room=room(scheme);g.add(this.room);
  const court=airfield(scheme,this.room,{role:'worker',finish:'white',color:ROLES.worker.color},{touch:(x,z,r)=>this.ground().furniture(x,z,r),folk:()=>Object.values(sim.people)});g.add(court);this.fun.at(court);let ground;this.ground=()=>ground??=this.underfoot();
  // Каждая вещь стоит по своей роли. Одинаковые рисуются разом.
  const sets={},few=this.few=[],owner=new Map([['worker',L.rest],['judge',L.judges],['arbiter',L.arbiters]].flatMap(([who,list])=>list.map(h=>[h,who]))),seats=new Map([...owner.keys(),...L.cats].map(h=>[h.x+' '+h.z,h])),desks=new Map(L.zones.flatMap(z=>z.desks.map(d=>[d.gnome.x+' '+d.gnome.z,d])));
  for(const i of L.items){const at=i.x+' '+i.z,seat=seats.get(at),item={...i,seat,desk:desks.get(at)};if(FEW[i.role]){const o=ease(FEW[i.role]());o.applyMatrix4(place(i));g.add(o);few.push({...item,o})}else if(i.role!=='gate')(sets[i.role==='pod'?'pod '+owner.get(seat):i.role]??=[]).push(item)}
  this.many=Object.fromEntries(Object.entries(sets).map(([role,items])=>{const {make,play,samples}=MANY[role],copies=new Copies(make,items.map(place),play,samples??[{}]);g.add(copies.g);return [role,{items,copies}]}));
  // Запасные тумбы ждут под полом.
  this.hatch={items:[],lids:Array.from({length:SPARE},hatch),copies:new Copies(pillar,Array.from({length:SPARE},()=>place({x:0,y:-9,z:0})))};g.add(this.hatch.copies.g,...this.hatch.lids);
  this.board=few.find(q=>q.role==='screen').o.children.at(-1);this.belt=null;this.gates=[];
  if(L.belt){this.belt=beltway(L.belt,L.belt.gates.map(q=>q.s));g.add(this.belt);this.gates=L.belt.gates.map(({i,s})=>{const o=stand(ease(gate()),L.belt,s);g.add(o);return {i,s,o,scan:0,ok:0}})}
  this.showSecrets(sim.factory);this.cam.far=600;this.cam.updateProjectionMatrix();this.open=0;this.empty();if(this.hour!=null)this.shine()}
 showSecrets({secrets}){for(const q of this.few)if(q.role==='safe'||q.role==='vault')q.o.userData.fill(secrets.keys.length)}
  /** На что посетитель может встать и что ему мешает, в цехе и на улице. Высоту вещей даёт образец, который стоит свободным. */
 underfoot(){const kit=role=>{const q=this.many[role]??Object.entries(this.many).find(([n])=>n.startsWith(role+' '))?.[1],o=q?q.copies.sample():this.few.find(q=>q.role===role).o;o.updateMatrixWorld(true);const back=o.matrixWorld.clone().invert();return pieces(o).map(({geometry,matrix})=>({geometry,matrixWorld:matrix.premultiply(back)}))},
  {solids,cars,seats}=this.room.userData,{x,z,r,y}=DRONE_PAD;return new Ground(this.sim,kit,new Street(this.L,[...solids,{x,z,r,top:y},{x:x+1.86,z,r:.15,top:GROUND+1.5},...cars],seats),UNDERFOOT,()=>this.room.userData.entry.open)}
 /** Насколько приподнят пол в этом месте: основание капсулы и площадка робособаки выше пола. */
 step(x,z){const {rest,judges,arbiters,cats}=this.L,rise=(list,r,h)=>list.reduce((a,s)=>max(a,h*soft((r-hypot(s.x-x,s.z-z))/.16)),0);return max(rise(rest,POD.r+.06,POD.floor),rise(judges,POD.r+.06,POD.floor),rise(arbiters,POD.r+.06,POD.floor),rise(cats,PAD.r,PAD.top))}
 actor(p){const step=(x,z)=>this.step(x,z);return p.kind==='cat'?new Helper(p,step):new Worker(p,p.kind,step)}
 parcel(t){const o=new THREE.Group(),b=box(t.n,t.color),spot=halo(.62,.62,0,0,CUBE_LIGHT[t.color]);b.position.y=HALF;spot.visible=false;spot.userData.once=true;o.add(b,spot);o.userData={box:b,spot};return o}
 sign(kind){const o=robotSign(kind);return o}
 people(sim,dt){super.people(sim,dt);
  // Подробное тело видно только у тех, кто рядом с человеком.
  const {count,far:near}=CLOSE[this.pace.simple?'simple':'full'],eye=this.cam.position,list=Object.values(this.actors).map(a=>[a,a.root.position.distanceTo(eye)]).sort((a,b)=>a[1]-b[1]);list.forEach(([a,far],i)=>a.near(i<count&&far<near))}
 cubes(sim,dt){super.cubes(sim,dt);const {belt}=this.L;for(const t of sim.tasks){const o=this.parcels[t.n];if(!o)continue;const ride=t.cube&&t.cube===t.ride?t.ride:null,s=o.userData,who=t.who&&this.actors[t.who],[color,k]=!ride&&t.desk&&who?.p.task===t?who.tint?.()??['',0]:[OK,ride?this.passed(ride.s):0];s.box.userData.tint(color,k);s.spot.visible=!!ride}}
 /** Насколько зелен куб, который только что проехал кольцо сканера. */
 passed(s){return this.L.belt.gates.reduce((a,g)=>max(a,soft((s-g.s-.1)/.25)*(1-soft((s-g.s-1.5)/.8))),0)}
 /** На ленте куб парит над стеклом и наклоняется на горке вместе с ним, а у робота опускается к самой кромке. */
 move(o,at,owner,dt){if(owner?.to==null)return super.move(o,at,owner,dt);const {belt}=this.L,{s,to}=owner,a=belt.at(s-.3),b=belt.at(s+.3),run=hypot(b.x-a.x,b.z-a.z),lean=new THREE.Vector3(-(b.x-a.x)*(b.y-a.y),run*run+1e-6,-(b.z-a.z)*(b.y-a.y)).normalize(),u=o.userData;
  u.high=near(u.high,s<to-.02?BELT.hover:DESK.top-BELT.low,9,dt);const p=new THREE.Vector3(at.x,at.y,at.z).addScaledVector(lean,u.high);u.spot.position.y=.002-u.high;super.move(o,{x:p.x,y:p.y,z:p.z,turn:new THREE.Quaternion().setFromUnitVectors(UP,lean)},owner,dt)}
 /** Знак стоит над кубом, а луч под ним светит из куба вверх. Сам знак повёрнут к человеку, откуда бы тот ни смотрел. */
 face(){const {position:eye,quaternion}=this.cam;for(const n in this.signs){const o=this.signs[n],s=o.userData;o.position.copy(this.parcels[n].position);o.position.y+=this.cube;const size=min(max(1,eye.distanceTo(o.position)/SIGN.far),SIGN.most);o.scale.setScalar(max(.001,s.k)*size);o.children[0].quaternion.copy(quaternion);s.tip=o.position.clone().setY(o.position.y+(SIGN.up+.3)*size)}}
 enliven(sim,dt,real){const t=this.t+=dt,{L}=this,folk=Object.values(sim.people),eye=this.cam.position,at=(q,far)=>folk.some(p=>hypot(p.x-q.x,p.z-q.z)<far);
  const walkers=this.mode==='walk'&&!this.fun.away?[...folk,eye]:folk;this.room.userData.live(t,dt,eye,walkers,this.open>0);this.room.userData.doors(real,walkers,this.fun.flyer);this.fun.live(real);
  // Капсула держит робота, пока он заряжается, и закрывается, когда он спит.
  for(const [role,{items,copies}] of Object.entries(this.many)){if(/^pod|^pad/.test(role))items.forEach((q,i)=>{const p=sim.people[q.seat.taken],home=p?.seat===q.seat,hangs=home&&(p.cmd==='rest'||p.cmd==='sleep'),asleep=home&&p.cmd==='sleep',s=q.state??={};s.grab=near(s.grab,+hangs,5,dt);s.up=near(s.up,+hangs,5,dt);s.door=near(s.door,+asleep,asleep?1.6:4,dt);s.moon=near(s.moon,+(asleep&&s.door>.8),6,dt);s.charge=s.grab;copies.set(i,{...s,t})});
   else if(items[0].desk){items.forEach((q,i)=>{const d=q.desk,a=d.t&&this.actors[d.t.who],mine=a&&a.p.task===d.t&&hypot(a.p.x-d.work.x,a.p.z-d.work.z)<.6,move=mine&&a.body.move,name=mine&&a.body.name;copies.set(i,{ready:{cube:d.t?.cube===d.cube,iron:move?.tool==='iron',scan:name==='scan'},t:mine?a.body.t:t,u:mine?a.body.t/move.long%1:0})});
    // Рисунок на стёклах у всех столов общий, поэтому он идёт по часам цеха.
    copies.play(copies.o,{ready:{},t,u:0})}}
  this.hatches(sim,dt);this.spread(dt);
  for(const q of this.few){const live=q.o.userData.live;if(q.role==='beacon'){q.k=near(q.k,+folk.some(p=>p.waiting),4,dt);live(t,q.k,sim.now-sim.rang)}
   else if(q.role==='waiting')live(t,[0,1,2].map(i=>L.wait.some(({taken,cube})=>taken&&abs(cube.z-q.z)<.5&&abs(cube.x-q.x-q.o.userData.at(i))<.5)));
   else if(q.role==='safe'||q.role==='vault'){const goal=this.opened===q.role?1:0;q.k=clamp((q.k??0)+Math.sign(goal-(q.k??0))*min(real/3.4,abs(goal-(q.k??0))));live(q.k)}
   else if(q.role==='dispenser'){const f=L.chest.fronts.find(f=>hypot(f.x-q.x,f.z-q.z)<.3),p=f?.taken&&sim.people[f.taken.who],open=p&&hypot(p.x-f.x,p.z-f.z)<1.6;q.k=clamp((q.k??0)+(open?1:-1)*dt*1.8);live({door:soft(q.k*2),lit:!!f?.taken},t,{hold:{at:[0,0,NICHE.in[2]+(NICHE.out[2]-NICHE.in[2])*soft(q.k*2-1)]},gear:{next:0}})}
   else live?.(t)}
  if(this.belt){this.belt.userData.live(sim.riding.filter(q=>q.cube===q.ride).map(q=>[q.ride.s,1,CUBE_LIGHT[q.color]]));for(const q of this.gates){q.scan=near(q.scan,+sim.scans(q.i),sim.scans(q.i)?8:4,dt);q.ok=near(q.ok,+(sim.now-sim.passed[q.i]<1.1),6,dt);q.o.userData.live(q.scan,q.ok,dt)}}}
 /** Тумба выезжает из люка в полу, когда роботу не хватило стола, и уходит обратно, когда она больше не нужна. Те, что стоят с самого начала, уже наверху. */
 hatches(sim,dt){const {items,lids,copies,ready}=this.hatch,all=this.L.zones.flatMap(z=>z.floor);this.hatch.ready=true;for(const d of all)if(d.t&&!items.some(q=>q?.d===d)){const free=lids.findIndex((_,i)=>!items[i]);if(free>=0)items[free]={d,k:ready?0:1}}
  items.forEach((q,i)=>{if(!q)return;const {x,z}=q.d.cube,lid=lids[i];q.k=clamp(q.k+(q.d.t?dt/HATCH_TIME.up:-dt/HATCH_TIME.down));lid.position.set(x,lid.position.y,z);const down=lid.userData.live(q.k);copies.move(i,place({x,z,y:q.k?-down:-9}));if(!q.k&&!q.d.t)items[i]=null})}
 /** Вместо искр и конфетти по полу расходится волна света. */
 burst({type,x,z}){const {color,far,after,count}=WAVE[type];for(let i=0;i<count;i++){const o=wave(color);o.position.set(x,o.position.y,z);o.visible=false;this.s.add(o);this.waves.push({o,far,t:-after-i*WAVE.gap})}}
 spread(dt){this.waves=this.waves.filter(q=>{const k=clamp((q.t+=dt)/WAVE.long);q.o.visible=k>0;q.o.scale.setScalar(.25+(q.far-.25)*(1-(1-k)**2));q.o.material.opacity=.8*(1-k)**1.4;if(k<1)return true;this.s.remove(q.o);q.o.material.dispose();return false})}
 hue(kind){return SIGN_LIGHT[kind]}
 crown(p){return p.kind==='cat'?1.35:p.cmd==='rest'||p.cmd==='sleep'?3.3:p.cmd==='call'?2.75:2.45}
 /** Сколько от человека до стен цеха. */
 away(){const {x,y,z}=this.cam.position,{W,D}=this.L;return hypot(max(0,abs(x)-W/2),max(0,abs(z)-D/2),max(0,y-HIGH))}
 stroll(walk,dt){if(this.fun.away)return this.fun.follow(dt);super.stroll(walk);this.fun.pose(this.cam)}
 /** Дымка начинается дальше того места, на которое человек смотрит сверху. Иначе на узком экране, где камера отходит дальше, в ней тонет весь цех. */
 haze(far){const [from,to]=this.indoors.fog,more=max(0,far*1.5-from);this.s.fog.near=from+more;this.s.fog.far=to+more;air.clear.value=max(CLEAR,far)}
 show(dt){const walk=this.mode==='walk',was=this.open;this.open=clamp(was+(walk&&this.away()>THICK/2?1:walk?-1:-9)*dt/USED_TO);if(this.open!==was)this.adapt();const far=walk?0:this.cam.position.distanceTo(this.ctl.target);this.haze(far);if(walk)this.view.calm(this.away());else this.view.calm(0,far);this.view.draw();this.pace.frame()}
 /** Экран с задачами. Кубик на карточке того же цвета, что и куб задачи. */
 paint({tasks,stages}){const list=[...tasks.filter(t=>t.status!=='done'),...tasks.filter(t=>t.status==='done').reverse()];this.few.find(q=>q.role==='screen').o.userData.paint({tasks:list.map(t=>({n:t.n,title:t.title,status:t.status,color:t.color,stage:t.status==='work'?t.stage:0,stages:stages.length})),names:['queue','work','wait','done'].map(k=>ui('board.'+k))})}
}
