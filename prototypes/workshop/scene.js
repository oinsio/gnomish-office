// Сцена: цех, стены, свет, камера, доска. Знает роли предметов и персонажей, но не знает моделей.
import * as THREE from 'three';
import {View,COLS} from './view.js';import {performer} from './performers.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {make} from './shapes.js';
import {CAST,CLOCK_PAIR,DECOR,SETS} from './catalog.js';import {look,theme as shades} from './themes.js';import {BELT,PLACE} from './moves.js';import {cubeLamps} from './cube.js';import {ui} from './i18n.js';import {setBench} from './brass.js';import {Outside} from './outside.js';import {outlook} from './daytime.js';import {BAY,DOORWAY,HIGH,arrowPlate,cornerBlock,cornerCover,doorLeaf,foundation,setLamps,setRays,setOutdoors,setRoom,windowRays,yardLight,zoneFloor} from './room.js';import {TILT,attic,roofPlan,roofing,upperWalls} from './attic.js';import {roofHatch} from './gnome-hatch.js';import {airfield} from './gnome-airfield.js';import {Pastime} from './pastime.js';import {BOARD,boardFrame,floorSign,stageSign} from './wallware.js';import {beltway,returnTrail} from './belt.js';import {SIGN_COLORS,stopSign} from './signs.js';import {Ground} from './ground.js';import {Country} from './country.js';

const FONT='"Yanone Kaffeesatz",sans-serif',texture=cv=>{const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
/** На какой угол распахиваются створки двери. */
const SWING=1.75;
/** Мерки цеха для посетителя, который по нему ходит. Что значит каждая, сказано в ground.js. */
const UNDERFOOT={belt:{half:BELT.half,thick:.24},cube:PLACE.cube,table:PLACE.top,gate:{y:1.24,r:.6,head:1.74,deep:.25,side:1.2,ahead:1.3},wall:{in:.55,out:.3},door:{half:DOORWAY.w,high:2.7,leaf:.2},lid:HIGH-.1,posts:{plant:.6,scrolls:.45}};
/** Глубина полосы с названием этапа на полу. */
const NAME={h:1.05};
/** Ниже этой высоты дрон пугает сурков. */
const LOW=7;
/** С какого расстояния дверь и люки открываются перед дроном. Он летит быстро, поэтому начинают они заранее. above: на столько выше и ниже люка. */
const OPENS={door:8,hatch:6,above:7};
export class Scene extends View{
 cube=PLACE.cube;indoors=0;
 constructor(el,model){
  const r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;super(el,r);
  const {s}=this;this.model=model;this.air=new THREE.HemisphereLight('#fff1de','#6a5a78',1.35);this.out=new Outside();this.fun=new Pastime(this.cam,r.domElement,this.out.fishing);s.add(this.air,this.out.g);
  const d=this.sun=new THREE.DirectionalLight('#ffe2b8',2.7);d.castShadow=true;d.shadow.mapSize.set(4096,4096);d.shadow.bias=-.0006;d.shadow.normalBias=.03;s.add(d,d.target);
  const pm=new THREE.PMREMGenerator(r);s.environment=pm.fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.35;
  this.lamps=[0,1,2,3].map(()=>{const l=new THREE.PointLight('#ffa25c',9,9,1.7);s.add(l);return l});this.glow=cubeLamps(s,4);
  const cv=this.cv=document.createElement('canvas');cv.width=1840;cv.height=590;this.tex=texture(cv);
  this.board=new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w,BOARD.h),new THREE.MeshBasicMaterial({map:this.tex,toneMapped:false}));
 }
 /** Показывает за окном выбранные горы. */
 view(mountains){this.out.show(mountains);if(this.theme)this.shine()}
 /** Свет в цехе и вид за окном в этот час. */
 shine(){const o=outlook(this.hour),q=this.theme.light,[c,p,at]=o.sun,[up,down,air]=o.air;this.out.set(o);this.sun.color.copy(c);this.sun.intensity=p*q.sun;this.sun.position.set(...at).setLength(this.far);this.air.color.copy(up);this.air.groundColor.copy(down);this.air.intensity=air*q.air;this.s.environmentIntensity=q.shine;this.lamps.forEach(l=>l.intensity=26*o.lamps*q.lamp);setLamps(o.lamps,q.lamp);setOutdoors(o);setRays(o.sunAt.y>-.08?o.sunAt:o.moonAt,o.ray[0],o.ray[1]*q.ray)}
 /** Собирает цех по плану из выбранного набора моделей. Одинаковые предметы рисуются разом, поэтому сотня верстаков не тормозит. */
 build(sim){
  const set=SETS[look.set]||SETS.brass,theme=this.theme=shades();setBench(theme.bench);setRoom(theme.room,theme.accent);
  if(this.room)this.drop(this.room);
  const room=this.room=new THREE.Group(),L=this.L=sim.L,{W,D}=L,lift=set.lift??0,add=(o,into=room)=>{o.traverse(q=>{q.castShadow=false;q.userData.own=true});into.add(o);return o};this.s.add(room);this.set=set;
  const kits={},kit=role=>kits[role]??=(()=>{const one=(p,into)=>{const o=p.parts?new THREE.Group():p.make?p.make():this.model('props').scene.getObjectByName('prop_'+p.model).clone();if(p.parts)p.parts.forEach(q=>one(q,o));const tint=p.model&&theme.tint[role]||p.tint;if(tint||p.paint)o.traverse(m=>{if(m.isMesh){m.material=m.material.clone();if(p.paint){m.material.map=null;m.material.color.set(theme[p.paint]).multiplyScalar(.75)}else Array.isArray(tint)?m.material.color.setRGB(...tint):m.material.color.set(tint)}});const w=new THREE.Group();w.add(o);w.scale.setScalar(p.scale??1);w.rotation.y=p.yaw??0;w.position.set(...(p.at??[0,0,0]));if(p.model&&/book/.test(p.model))w.position.y+=.25*(p.scale??1);into.add(w)};
   const g=new THREE.Group();one(set.props[role],g);g.updateMatrixWorld(true);const list=[];g.traverse(m=>m.isMesh&&list.push(m));return list})();
  // На что можно встать на прогулке. Высоты снимаются с моделей один раз, когда человек вышел погулять.
  let ground;this.ground=()=>ground??=new Ground(sim,kit,new Country(this.out,sim.L),UNDERFOOT,()=>this.entry.open);
  const place=(into,items,casts=true)=>{const batch=new Map(),at=new THREE.Object3D();for(const i of items){at.position.set(i.x,i.y||0,i.z);at.rotation.y=i.yaw||0;at.updateMatrix();for(const m of kit(i.role)){const k=m.uuid;if(!batch.has(k))batch.set(k,{m,role:i.role,list:[]});batch.get(k).list.push(at.matrix.clone().multiply(m.matrixWorld))}}
   for(const {m,role,list} of batch.values()){const o=new THREE.InstancedMesh(m.geometry,m.material,list.length);list.forEach((x,k)=>o.setMatrixAt(k,x));o.castShadow=casts&&role!=='floor';o.receiveShadow=true;o.userData.own=m.userData.own;into.add(o)}};
  const nx=W/4,nz=D/4,floor=[];for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)floor.push({role:'floor',x:-W/2+2+i*4,z:-D/2+2+j*4});place(room,[...floor,...L.items]);
  // Подвижные части колокола, машины и часов.
  this.alive=[];const placeLive=(items,into,casts)=>{for(const i of items){const {live}=set.props[i.role];if(!live)continue;const o=add(live(),into);o.traverse(q=>q.castShadow=casts&&q.isMesh&&!q.material.transparent);o.position.set(i.x,i.y||0,i.z);o.rotation.y=i.yaw||0;this.alive.push({o,...i})}};placeLive(L.items,room,true);
  this.showSecrets(sim.factory);add(foundation(L));
  // Четыре стены. Та, что загораживает обзор снаружи, прячется; изнутри видны все. Тени стены не бросают, иначе свет в цехе менялся бы от поворота камеры.
  const windows=[];this.walls=[['back',0,-1,nx,0],['front',0,1,nx,Math.PI],['left',-1,0,nz,Math.PI/2],['right',1,0,nz,-Math.PI/2]].map(([side,sx,sz,n,yaw])=>{const g=new THREE.Group(),it=[],blind=[];room.add(g);
   for(let i=0;i<n;i++){const u=(i-(n-1)/2)*BAY,x=sx?sx*(W/2-.2):u,z=sz?sz*(D/2-.2):u,door=side==='left'&&Math.abs(z-L.door.z)<2,free=side!=='back'||Math.abs(x)>6.5,glass=free&&!door&&Math.min(i,n-1-i)%2===1,at={x,z,yaw};
    it.push({role:door?'doorway':glass?'window':'wall',...at});if(glass){windows.push([x,z,yaw]);if((i+(side==='back'))%3===1)it.push({role:'pots',...at})}else if(free&&!door)blind.push(at);
    // Лампа висит на каждом столбе между кусками стены, кроме углов и места под доской.
    const px=x-Math.cos(yaw)*BAY/2,pz=z+Math.sin(yaw)*BAY/2;if(Math.abs(sx?pz:px)<(sx?D:W)/2-1&&(side!=='back'||Math.abs(px)>5.2))it.push({role:'sconce',x:px,z:pz,yaw})}
   // Украшения идут от середины стены к углам, чтобы самые заметные висели рядом с доской. Ближе всех к ней висят часы, и других часов в цехе нет.
   const near=side==='back'?CLOCK_PAIR:[];blind.sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)).forEach((at,k)=>it.push({role:near[k]??DECOR[side][(k-near.length)%DECOR[side].length],...at}));placeLive(it,g,false);
   if(side==='back'){const f=add(boardFrame(),g);f.position.z=-D/2+.2;this.board.position.set(0,BOARD.y,-D/2+.2+BOARD.z+.012);g.add(this.board)}
   place(g,it,false);return {g,sx,sz}});
  this.corners=set.own?[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>{const o=add(cornerBlock());o.position.set(a*(W/2-.2),0,b*(D/2-.2));add(cornerCover(),o).rotation.y=a>0?(b>0?0:Math.PI/2):b>0?-Math.PI/2:Math.PI;return {o,a,b}}):[];
  // Створки двери открываются наружу, когда к ней кто-нибудь подходит.
  this.leaves=set.own?[1,-1].map(s=>{const o=add(doorLeaf(),this.walls[2].g);o.position.set(-W/2+.2,0,L.door.z+s*DOORWAY.w);o.userData.turn=k=>o.rotation.y=Math.PI/2+(s>0?k:Math.PI-k);o.userData.turn(0);return o}):[];this.ajar=0;
  /** Какая доля проёма двери свободна. В чужих наборах створок нет, и проход всегда открыт. */
  const {leaves}=this,ajar=()=>this.ajar;this.entry={get open(){return leaves.length?1-Math.cos(ajar()*SWING):1}};
  if(set.own)add(windowRays(windows,L,lift+.022));
  const plan=this.gable=roofPlan(L),roof=this.roof=add(attic(plan));add(roofing(plan),roof);if(!set.own)add(upperWalls(L),roof);
  this.hatches=plan.hatches.map(({x,y,z})=>{const o=add(roofHatch(),roof);o.position.set(x,y,z);o.rotation.order='YXZ';o.rotation.set(TILT,z>0?0:Math.PI,0);return {x,y,z,o,open:0}});
  const drone=airfield(L,plan,{entry:this.entry,hatches:this.hatches},()=>({out:this.out,country:this.ground().country}),{touch:(x,z,r)=>this.ground().furniture(x,z,r),folk:()=>Object.values(sim.people)});room.add(drone);this.fun.at(drone);
  // Каждый этап стоит на своём полу. Его название написано на полу перед верстаками, а для прогулки ещё и на вывеске под потолком.
  add(zoneFloor(L.zones)).position.y=lift;sim.stages.forEach((s,i)=>{const z=L.zones[i],o=add(stageSign(i+1,s.name),roof);o.traverse(q=>q.userData.once=q.isMesh&&!!q.material.emissiveMap);o.position.set(z.x+z.w/2,0,z.z+.15)});
  this.names=sim.stages.map((s,i)=>{const z=L.zones[i],o=add(floorSign(i+1,s.name,z.w-.5,NAME.h,theme.letters));o.traverse(q=>q.userData.once=q.isMesh);o.position.set(z.x+z.w/2,lift+.03,z.z+z.d-NAME.h/2-.15);return o});
  // Куда задача идёт дальше, показывает лента, а без неё стрелки в полу. Узкая дорожка ведёт назад, к этапу, где переделывают.
  this.belt=L.belt&&add(beltway(L.belt));this.belt?.traverse(o=>o.castShadow=!!o.userData.casts||o.isMesh&&!o.isInstancedMesh);if(L.returns.length)add(returnTrail(L.returns)).position.y=lift;
  if(!L.belt)for(let i=1;i<L.zones.length;i++){const a=L.zones[i-1],b=L.zones[i],same=Math.abs(a.z-b.z)<1,m=add(arrowPlate());m.position.set(same?(a.x<b.x?b.x-.4:a.x-.4):Math.max(b.x,a.x)+Math.min(a.w,b.w)/2,lift+.002,same?a.z+a.d*.5:b.z-.65);m.rotation.y=same?(a.x<b.x?0:Math.PI):-Math.PI/2}
  const R=Math.hypot(W,D)/2+3;this.far=2*R;Object.assign(this.sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,far:4*R});this.sun.shadow.camera.updateProjectionMatrix();
  this.lamps.forEach((l,i)=>{l.position.set((i<2?-1:1)*(W/2-4.5),3.2,i%2?L.door.z:-D*.2);l.distance=15});
  // Если посетитель гуляет, а зал прежний, пейзаж не трогаем, иначе озеро и деревня сдвинутся у него из-под ног.
  if(this.mode!=='walk'||this.hall!==L){this.hall=L;this.cam.far=this.out.fit(L,this.reach());this.cam.updateProjectionMatrix()}
  this.empty();
 }
 /** Вешает в сейфах столько ключей, сколько их у фабрики. Где она хранит секреты и как называются ключи, видно только в карточке. */
 showSecrets({secrets}){for(const q of this.alive)q.o.userData.fill?.(secrets.keys.length)}
 actor(p){const {length}=CAST[p.kind];return performer(this.set.actors[CAST[p.kind][p.look%length]],this.model)}
 parcel(t){return (this.set.parcel||make.parcel)(t.color,t.n)}
 sign(kind){return stopSign(kind)}
 seated(p,a){const on=p.seat&&this.set.props[p.seat.role];if(!on)return [0,0];const f=a.fit(p.seat.pose);return [on.top-f.low,on.back!=null?on.back-f.back:-f.mid]}
 /** Кого видят сурки: человека, а пока он летает, сам дрон, если тот летит низко. */
 guest(){const {away,flyer}=this.fun;return !away?this.cam.position:flyer?.y<LOW?flyer:null}
 people(sim,dt){this.out.marmots.guest=this.mode==='walk'?this.guest():null;this.out.live(dt);super.people(sim,dt)}
 cubes(sim,dt){super.cubes(sim,dt);this.glow(Object.values(this.parcels).filter(o=>o.userData.glow),this.mode==='walk'?this.cam.position:this.ctl.target,dt)}
 /** Названия на полу поворачиваются к человеку, когда он смотрит на цех с другой стороны. На прогулке они лежат неподвижно. */
 turnNames(){const side=this.mode==='walk'?1:this.cam.position.z-this.ctl.target.z;if(Math.abs(side)>.5)for(const o of this.names)o.rotation.y=side<0?Math.PI:0}
 /** Маяк колокола горит, пока кто-то ждёт ответа, а звонит колокол, когда ждущих стало больше. Часы идут всегда, даже на паузе, потому что время на них настоящее. Сейф тоже открывается на паузе, потому что его открывает человек. */
 enliven(sim,dt,real){const folk=Object.values(sim.people),busy={bell:folk.some(p=>p.waiting),machine:true,[this.opened]:true};
  const ease=(was,to,rate,dt)=>was==null?to:was+(to-was)*(1-Math.exp(-rate*dt));
  for(const q of this.alive){const gate=q.gate!=null,passed=sim.now-sim.passed[q.gate]<1.1;q.k=ease(q.k,busy[q.role]||passed?1:0,2.5,q.o.userData.fill?real:dt);
   // Луч арки загорается быстро, чтобы успеть до куба, а гаснет плавно.
   if(gate){const on=sim.scans(q.gate);q.scan=ease(q.scan,on?1:0,on?7:3,dt)}
   q.o.userData.live(q.k,this.calm?0:dt,this.calm,gate?q.scan:sim.now-sim.rang)}
  this.openDoor(sim,real);this.openHatches(real);this.fun.live(real);this.fun.ride.court.userData.craft.userData.shade(this.droneLight(real))}
 /** Дверь ждёт гостя: открывается, когда к ней подходят, и закрывается следом. Она слушается и на паузе, поэтому dt здесь настоящее время. */
 openDoor(sim,dt){if(!this.leaves.length)return;const {W}=this.L,z=this.L.door.z,near=(x,q,far)=>Math.hypot(x+W/2,q-z)<far,{away,flyer}=this.fun,open=Object.values(sim.people).some(p=>near(p.x,p.z,2.7))||this.mode==='walk'&&!away&&near(this.cam.position.x,this.cam.position.z,4)||!!flyer&&flyer.y<HIGH&&near(flyer.x,flyer.z,OPENS.door);this.ajar+=((open?1:0)-this.ajar)*(1-Math.exp(-5*dt));this.leaves.forEach(o=>o.userData.turn(this.ajar*SWING))}
 /** Люки распахиваются только перед дроном, и на паузе тоже. */
 openHatches(dt){const {flyer}=this.fun;for(const q of this.hatches){const near=!!flyer&&Math.abs(flyer.y-q.y)<OPENS.above&&Math.hypot(flyer.x-q.x,flyer.z-q.z)<OPENS.hatch;q.open+=((near?1:0)-q.open)*(1-Math.exp(-4*dt));q.o.userData.live(q.open)}}
 /** Свет на дроне: в цехе его освещают лампы, на улице небо. Когда он влетает и вылетает, одно плавно сменяет другое. */
 droneLight(dt){const {W,D}=this.L,{x,z}=this.fun.ride.court.userData.craft.position,inside=Math.abs(x)<W/2&&Math.abs(z)<D/2;this.indoors+=((inside?1:0)-this.indoors)*(1-Math.exp(-3*dt));return yardLight.map(v=>v+(1-v)*this.indoors)}
 /** Цвет подписи над тем, кто ждёт человека. */
 hue(kind){return SIGN_COLORS[kind].glow}
 /** На какой высоте над полом висит подпись. */
 crown(p){return p.kind==='cat'?1.75:p.kind==='worker'?(p.low||p.cmd==='rest'?2:2.3):2.15}
 stroll(walk,dt){if(this.fun.away)return this.fun.follow(dt);super.stroll(walk);this.fun.pose(this.cam)}
 show(){
  const c=this.cam.position,{W,D}=this.L;for(const w of this.walls)w.g.visible=this.mode==='walk'||(w.sx?c.x*w.sx<W/2-.8:c.z*w.sz<D/2-.8);for(const {o,a,b} of this.corners)o.visible=this.walls.some(w=>w.g.visible&&(w.sx?w.sx===a:w.sz===b));this.roof.visible=this.mode==='walk';this.out.follow(this.cam,this.r.getPixelRatio());
  this.turnNames();this.r.render(this.s,this.cam)}
 /** Доска задач: грифель в клетку, у колонки латунная табличка, под ней карточки в цветах кубов. */
 paint({tasks}){const c=this.cv.getContext('2d'),W=1840,H=590,w=W/4,plate=(x,y,a,b,r)=>{c.beginPath();c.roundRect(x,y,a,b,r);c.fill()};c.fillStyle='#24424a';c.fillRect(0,0,W,H);c.fillStyle='#ffffff0c';for(let i=23;i<W;i+=46)c.fillRect(i,0,2,H);for(let i=23;i<H;i+=46)c.fillRect(0,i,W,2);
  COLS.forEach((st,i)=>{const list=tasks.filter(t=>t.status===st),x=i*w;if(st==='done')list.reverse();const g=c.createLinearGradient(0,10,0,62);g.addColorStop(0,'#f6d488');g.addColorStop(1,'#c98f36');c.fillStyle=g;plate(x+14,10,w-28,52,8);c.fillStyle='#5a3a14';for(const q of [x+28,x+w-28]){c.beginPath();c.arc(q,36,5,0,7);c.fill()}
   c.fillStyle='#2a1a10';c.font='700 42px '+FONT;c.textAlign='center';c.fillText(`${ui('board.'+st)}: ${list.length}`,x+w/2,50,w-80);c.textAlign='left';if(i){c.fillStyle='#d9a24a80';c.fillRect(x-1,72,3,H-84)}
   const max=8;list.slice(0,max).forEach((t,k)=>{const y=74+k*56;c.fillStyle='#00000050';plate(x+19,y+4,w-34,50,7);c.fillStyle=t.color;plate(x+16,y,w-34,50,7);c.fillStyle='#ffffff40';plate(x+16,y,62,50,7);c.fillStyle='#241832';c.font='700 30px '+FONT;c.fillText(t.n,x+25,y+35);c.font='400 29px '+FONT;c.fillText(t.title,x+88,y+35,w-116)});
   if(list.length>max){c.fillStyle='#fff4dc';c.font='400 28px '+FONT;c.fillText(ui('board.more',{n:list.length-max}),x+24,H-20)}});this.tex.needsUpdate=true}
}
