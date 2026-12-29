// Сцена: цех, стены, свет, камера, доска. Знает роли предметов и персонажей, но не знает моделей.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {performer} from './performers.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {make} from './shapes.js';
import {CAST,CLOCK_PAIR,DECOR} from './catalog.js';import {PLACE} from './moves.js';import {cubeLamps} from './cube.js';import {ui} from './i18n.js';import {setBench} from './brass.js';import {Outside} from './outside.js';import {HOURS,named,outlook} from './daytime.js';import {BAY,DOORWAY,arrowPlate,ceiling,cornerBlock,cornerCover,doorLeaf,foundation,setLamps,setRays,roofing,setOutdoors,setRoom,windowRays,zoneFloor} from './room.js';import {BOARD,boardFrame,floorSign,stageSign} from './wallware.js';import {beltway,returnTrail} from './belt.js';import {stopSign} from './signs.js';import {stopReason} from './sim.js';import {Ground} from './ground.js';

export const COLS=['queue','work','wait','done'];
const FONT='"Yanone Kaffeesatz",sans-serif',texture=cv=>{const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
/** Знак причины: просвет между ним и серединой верха куба, половина высоты самого знака и расстояние, дальше которого знак растёт, но не больше чем в most раз. Иначе из дальнего угла цеха его не разглядеть. */
const SIGN={clear:.34,half:.43,far:24,most:1.8};
/** Глубина полосы с названием этапа на полу. */
const NAME={h:1.05};
/** Насколько низко камера опускается к полу и на сколько после этого поднимает взгляд, в радианах. */
const LOWEST=1.48,LOOK_UP=.36;
/** Освобождает память видеокарты, которую занимал только этот предмет. Если просто убрать предмет со сцены, браузер освободит картинки нескоро, а формы никогда. Форму, сделанную для него одного, помечает own, а материал с картинкой помечает once. Кости у каждого гнома свои. */
const discard=o=>o.traverse(q=>{q.isInstancedMesh&&q.dispose();q.skeleton?.dispose();q.userData.own&&q.geometry?.dispose();if(q.userData.once){q.material.map?.dispose();q.material.dispose()}});
const HALF_TURN=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
export class Scene{
 mode='all';actors={};parcels={};signs={};fx=[];frame=0;
 constructor(el,model){
  this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  this.el=el;this.model=model;const r=this.r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;el.append(r.domElement);
  const s=this.s=new THREE.Scene();this.air=new THREE.HemisphereLight('#fff1de','#6a5a78',1.35);this.out=new Outside();s.add(this.air,this.out.g);
  const d=this.sun=new THREE.DirectionalLight('#ffe2b8',2.7);d.castShadow=true;d.shadow.mapSize.set(4096,4096);d.shadow.bias=-.0006;d.shadow.normalBias=.03;s.add(d,d.target);
  const pm=new THREE.PMREMGenerator(r);s.environment=pm.fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.35;
  this.lamps=[0,1,2,3].map(()=>{const l=new THREE.PointLight('#ffa25c',9,9,1.7);s.add(l);return l});this.glow=cubeLamps(s,4);
  // Форма окна нужна сразу: по ней цех при первой сборке решает, как далеко отодвинуть пейзаж.
  this.cam=new THREE.PerspectiveCamera(32,el.clientWidth/el.clientHeight||1,.1,600);
  // Мышь крутит невидимую камеру rig, а настоящая повторяет за ней в aim().
  this.rig=this.cam.clone();this.ctl=new OrbitControls(this.rig,r.domElement);Object.assign(this.ctl,{enableDamping:true,maxPolarAngle:LOWEST+LOOK_UP,minPolarAngle:.15,minDistance:4,screenSpacePanning:false});
  this.ctl.addEventListener('start',()=>{if(this.mode==='walk')return;this.fly=null;this.mode='free';this.onfree?.()});
  const cv=this.cv=document.createElement('canvas');cv.width=1840;cv.height=590;this.tex=texture(cv);
  this.board=new THREE.Mesh(new THREE.PlaneGeometry(BOARD.w,BOARD.h),new THREE.MeshBasicMaterial({map:this.tex,toneMapped:false}));
  this.mark=new THREE.Mesh(new THREE.ConeGeometry(.2,.45,4),new THREE.MeshBasicMaterial({color:'#ff7a2f'}));this.mark.rotation.x=Math.PI;this.mark.visible=false;s.add(this.mark);
  new ResizeObserver(()=>this.size()).observe(el);
 }
 /** Ставит время суток: название из HOURS или час по часам. Небо темнеет и светлеет плавно, а время всегда идёт только вперёд. */
 clock(time,now){const to=HOURS[named(time)]??+time;if(now||this.hour==null||this.calm){this.hour=this.till=to;this.shine();return}this.till=this.hour+((to-this.hour)%24+24)%24;if(this.till-this.hour>23.5)this.till-=24;
  // Солнце стоит на месте, но тема или цвет крыши могли смениться, а наружные стены красит только свет.
  if(this.till===this.hour)this.shine()}
 /** Ставит камеру. Ниже LOWEST она не опускается, иначе ушла бы под пол. Если тянуть дальше, она остаётся на месте и поднимает взгляд, поэтому видны вершины гор и небо. */
 aim(){const t=this.ctl.target,see=new THREE.Spherical().setFromVector3(this.rig.position.clone().sub(t)),up=Math.max(0,see.phi-LOWEST);see.phi-=up;this.cam.position.setFromSpherical(see).add(t);this.cam.lookAt(t);this.cam.rotateX(up)}
 /** Показывает за окном выбранные горы. */
 view(mountains){this.out.show(mountains);if(this.theme)this.shine()}
 /** Свет в цехе и вид за окном в этот час. */
 shine(){const o=outlook(this.hour),q=this.theme.light,[c,p,at]=o.sun,[up,down,air]=o.air;this.out.set(o);this.sun.color.copy(c);this.sun.intensity=p*q.sun;this.sun.position.set(...at).setLength(this.far);this.air.color.copy(up);this.air.groundColor.copy(down);this.air.intensity=air*q.air;this.s.environmentIntensity=q.shine;this.lamps.forEach(l=>l.intensity=26*o.lamps*q.lamp);setLamps(o.lamps,q.lamp);setOutdoors(o);setRays(o.sunAt.y>-.08?o.sunAt:o.moonAt,o.ray[0],o.ray[1]*q.ray)}
 size(){const w=this.el.clientWidth,h=this.el.clientHeight;this.r.setSize(w,h);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();if(this.mode==='all')this.overview(true)}
 lens(f){if(this.cam.fov!==f||this.cam.near!==.5){this.cam.fov=f;this.cam.near=.5;this.cam.updateProjectionMatrix()}}
 /** Как далеко отходит камера, чтобы зал поместился в кадр целиком. */
 reach(){const {W,D}=this.L,v=Math.tan(16*Math.PI/180),a=this.cam.aspect;return Math.max((W/2+1)/(v*a)+D*.32,(D*.42+3)/v+4)}
 overview(now){this.mode='all';this.ctl.enabled=true;this.lens(32);const dist=this.ctl.maxDistance=this.reach();this.go(new THREE.Vector3(0,0,this.L.D*.02),dist,new THREE.Vector3(.06,.72,.7).normalize(),now)}
 go(t,dist,dir,now){const p=t.clone().addScaledVector(dir,dist);if(now){this.ctl.target.copy(t);this.rig.position.copy(p);this.ctl.update();this.fly=null}else this.fly={t,p}}
 look(o){this.mode='follow';this.ctl.enabled=true;this.lens(32);this.follow=o}
 /** Убирает предмет, гнома или куб насовсем. */
 drop(o){discard(o);this.s.remove(o)}
 /** Собирает цех по плану из выбранного набора моделей. Одинаковые предметы рисуются разом, поэтому сотня верстаков не тормозит. */
 build(set,sim,theme){
  this.theme=theme;setBench(theme.bench);setRoom(theme.room,theme.accent);
  if(this.room)this.drop(this.room);
  const room=this.room=new THREE.Group(),L=this.L=sim.L,{W,D}=L,lift=set.lift??0,add=(o,into=room)=>{o.traverse(q=>{q.castShadow=false;q.userData.own=true});into.add(o);return o};this.s.add(room);this.set=set;
  const kits={},kit=role=>kits[role]??=(()=>{const one=(p,into)=>{const o=p.parts?new THREE.Group():p.make?p.make():this.model('props').scene.getObjectByName('prop_'+p.model).clone();if(p.parts)p.parts.forEach(q=>one(q,o));const tint=p.model&&theme.tint[role]||p.tint;if(tint||p.paint)o.traverse(m=>{if(m.isMesh){m.material=m.material.clone();if(p.paint){m.material.map=null;m.material.color.set(theme[p.paint]).multiplyScalar(.75)}else Array.isArray(tint)?m.material.color.setRGB(...tint):m.material.color.set(tint)}});const w=new THREE.Group();w.add(o);w.scale.setScalar(p.scale??1);w.rotation.y=p.yaw??0;w.position.set(...(p.at??[0,0,0]));if(p.model&&/book/.test(p.model))w.position.y+=.25*(p.scale??1);into.add(w)};
   const g=new THREE.Group();one(set.props[role],g);g.updateMatrixWorld(true);const list=[];g.traverse(m=>m.isMesh&&list.push(m));return list})();
  // На что можно встать на прогулке. Высоты снимаются с моделей один раз, когда человек вышел погулять.
  let ground;this.ground=()=>ground??=new Ground(sim,kit,this.out);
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
  if(set.own)add(windowRays(windows,L,lift+.022));
  const roof=this.roof=add(ceiling(L));add(roofing(L),roof);
  // Каждый этап стоит на своём полу. Его название написано на полу перед верстаками, а для прогулки ещё и на вывеске под потолком.
  add(zoneFloor(L.zones)).position.y=lift;sim.stages.forEach((s,i)=>{const z=L.zones[i],o=add(stageSign(i+1,s.name),roof);o.traverse(q=>q.userData.once=q.isMesh&&!!q.material.emissiveMap);o.position.set(z.x+z.w/2,.42,z.z+.15)});
  this.names=sim.stages.map((s,i)=>{const z=L.zones[i],o=add(floorSign(i+1,s.name,z.w-.5,NAME.h,theme.letters));o.traverse(q=>q.userData.once=q.isMesh);o.position.set(z.x+z.w/2,lift+.03,z.z+z.d-NAME.h/2-.15);return o});
  // Куда задача идёт дальше, показывает лента, а без неё стрелки в полу. Узкая дорожка ведёт назад, к этапу, где переделывают.
  this.belt=L.belt&&add(beltway(L.belt));this.belt?.traverse(o=>o.castShadow=!!o.userData.casts||o.isMesh&&!o.isInstancedMesh);if(L.returns.length)add(returnTrail(L.returns)).position.y=lift;
  if(!L.belt)for(let i=1;i<L.zones.length;i++){const a=L.zones[i-1],b=L.zones[i],same=Math.abs(a.z-b.z)<1,m=add(arrowPlate());m.position.set(same?(a.x<b.x?b.x-.4:a.x-.4):Math.max(b.x,a.x)+Math.min(a.w,b.w)/2,lift+.002,same?a.z+a.d*.5:b.z-.65);m.rotation.y=same?(a.x<b.x?0:Math.PI):-Math.PI/2}
  const R=Math.hypot(W,D)/2+3;this.far=2*R;Object.assign(this.sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,far:4*R});this.sun.shadow.camera.updateProjectionMatrix();
  this.lamps.forEach((l,i)=>{l.position.set((i<2?-1:1)*(W/2-4.5),3.2,i%2?L.door.z:-D*.2);l.distance=15});
  // Если посетитель гуляет, а зал прежний, пейзаж не трогаем, иначе озеро и деревня сдвинутся у него из-под ног.
  if(this.mode!=='walk'||this.hall!==L){this.hall=L;this.cam.far=this.out.fit(L,this.reach());this.cam.updateProjectionMatrix()}
  for(const o of [...Object.values(this.actors).map(a=>a.root),...Object.values(this.parcels),...Object.values(this.signs)])this.drop(o);this.actors={};this.parcels={};this.signs={};if(this.mode==='all'||this.mode==='follow')this.overview(true);
 }
 /** Вешает в сейфах столько ключей, сколько их у фабрики. Где она хранит секреты и как называются ключи, видно только в карточке. */
 showSecrets({secrets}){for(const q of this.alive)q.o.userData.fill?.(secrets.keys.length)}
 sync(sim,dt,real=dt){
  this.frame++;this.out.marmots.guest=this.mode==='walk'?this.cam.position:null;this.out.live(dt);const many=Object.keys(sim.people).length>60;let i=0;
  for(const id in this.actors)if(!sim.people[id]){this.drop(this.actors[id].root);delete this.actors[id]}
  for(const p of Object.values(sim.people)){let a=this.actors[p.id];if(!a){a=this.actors[p.id]=performer(this.set.actors[CAST[p.kind][p.look%CAST[p.kind].length]],this.model);a.root.rotation.y=p.yaw;a.do(p.cmd,p.low);a.update(.3);a.root.position.set(p.x,p.y,p.z);this.s.add(a.root)}
   a.do(p.cmd,p.low);if(!many)a.update(dt);else{a.lag=(a.lag||0)+dt;if((i+++this.frame)%2){a.update(a.lag);a.lag=0}}
   const k=1-Math.exp(-14*dt);const on=p.seat&&this.set.props[p.seat.role],f=on&&a.fit(p.seat.pose),up=on?on.top-f.low:0,fwd=on?(on.back!=null?on.back-f.back:-f.mid):0;
   // Насколько гном поднят на сиденье и сдвинут к спинке. В прыжке это меняется только в полёте: пока он приседает, он ещё стоит на сиденье или на полу. На курпешку гном садится без прыжка, поэтому там сдвиг плавный.
   a.up??=up;a.fwd??=fwd;if(p.hop){if(a.flight?.hop!==p.hop)a.flight={hop:p.hop,up:a.up,fwd:a.fwd};const t=Math.max(0,p.hop.t),{up:u,fwd:w}=a.flight;a.up=u+(up-u)*t;a.fwd=w+(fwd-w)*t}else{a.up+=(up-a.up)*k;a.fwd+=(fwd-a.fwd)*k}
   a.y=p.hop?p.y:(a.y??p.y)+(p.y-(a.y??p.y))*k;const s=p.seat||a.was;if(p.seat)a.was=p.seat;a.root.position.set(p.x+(s?Math.sin(s.yaw)*a.fwd:0),a.y+a.up,p.z+(s?Math.cos(s.yaw)*a.fwd:0));let d=(p.yaw-a.root.rotation.y)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;a.root.rotation.y+=d*k}
  for(const t of sim.tasks){let o=this.parcels[t.n];const p=t.who&&sim.people[t.who],show=p?.carry||t.cube;if(!show){if(o){this.drop(o);delete this.parcels[t.n]}continue}
   if(!o){o=this.parcels[t.n]=(this.set.parcel||make.parcel)(t.color,t.n);this.s.add(o)}
   const held=!!p?.carry;if(o.userData.pool)o.userData.pool.visible=!held&&!t.cube.size;this.move(o,held?this.inHands(p):t.cube,held?p:t.cube,dt)}
  this.glow(Object.values(this.parcels).filter(o=>o.userData.glow),this.mode==='walk'?this.cam.position:this.ctl.target,dt);
  for(const e of sim.events.splice(0))this.burst(e);
  this.fx=this.fx.filter(f=>{f.t+=dt;const a=f.o.geometry.attributes.position;f.v.forEach((v,i)=>{v[1]-=5*dt;a.setXYZ(i,a.getX(i)+v[0]*dt,Math.max(.1,a.getY(i)+v[1]*dt),a.getZ(i)+v[2]*dt)});a.needsUpdate=true;f.o.material.opacity=1-f.t/1.6;if(f.t>1.6){this.s.remove(f.o);f.o.geometry.dispose();f.o.material.dispose()}return f.t<=1.6});
  this.hang(sim,dt);this.enliven(sim,dt,real);this.openDoor(sim,dt);if(sim.dirty){sim.dirty=false;this.paint(sim);this.onchange?.()}
 }
 /** Знак причины вырастает, когда гном поставил куб, и исчезает, когда человек ответил. На паузе время стоит, поэтому знак меняется сразу. */
 hang(sim,dt){for(const t of sim.tasks){const kind=t.cube&&stopReason(t);if(kind&&!this.signs[t.n]){const o=this.signs[t.n]=stopSign(kind);o.userData.k=0;this.s.add(o)}const o=this.signs[t.n];if(!o)continue;const s=o.userData;s.k+=((kind?1:0)-s.k)*(dt?1-Math.exp(-8*dt):1);if(!kind&&s.k<.05){this.s.remove(o);delete this.signs[t.n];continue}s.live(this.calm?0:dt)}}
 /** Знак смотрит на человека и на экране стоит прямо над кубом, откуда бы ни смотрела камера. К человеку он сдвинут настолько, чтобы висеть над кубом, а не внутри гнома, который стоит за ним. */
 face(){const cam=this.cam,above=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion);for(const n in this.signs){const o=this.signs[n],s=o.userData,at=this.parcels[n].position.clone();at.y+=PLACE.cube;const see=cam.position.clone().sub(at),size=Math.min(Math.max(1,see.length()/SIGN.far),SIGN.most),clear=SIGN.clear+SIGN.half*size;see.normalize();
  o.position.copy(at).addScaledVector(above,clear).addScaledVector(see,Math.min(clear*Math.max(0,see.y)/Math.hypot(see.x,see.z),size));o.quaternion.copy(cam.quaternion);o.scale.setScalar(Math.max(.001,s.k)*size);s.tip=above.clone().multiplyScalar(SIGN.half*size).add(o.position)}}
 /** Названия на полу поворачиваются к человеку, когда он смотрит на цех с другой стороны. На прогулке они лежат неподвижно. */
 turnNames(){const side=this.mode==='walk'?1:this.cam.position.z-this.ctl.target.z;if(Math.abs(side)>.5)for(const o of this.names)o.rotation.y=side<0?Math.PI:0}
 /** Маяк колокола горит, пока кто-то ждёт ответа, а звонит колокол, когда ждущих стало больше. Часы идут всегда, даже на паузе, потому что время на них настоящее. Сейф тоже открывается на паузе, потому что его открывает человек. */
 enliven(sim,dt,real){const folk=Object.values(sim.people),busy={bell:folk.some(p=>p.waiting),machine:true,[this.opened]:true};
  const ease=(was,to,rate,dt)=>was==null?to:was+(to-was)*(1-Math.exp(-rate*dt));
  for(const q of this.alive){const gate=q.gate!=null,passed=sim.now-sim.passed[q.gate]<1.1;q.k=ease(q.k,busy[q.role]||passed?1:0,2.5,q.o.userData.fill?real:dt);
   // Луч арки загорается быстро, чтобы успеть до куба, а гаснет плавно.
   if(gate){const on=sim.scans(q.gate);q.scan=ease(q.scan,on?1:0,on?7:3,dt)}
   q.o.userData.live(q.k,this.calm?0:dt,this.calm,gate?q.scan:sim.now-sim.rang)}}
 /** Дверь ждёт гостя: открывается, когда к ней подходят, и закрывается следом. */
 openDoor(sim,dt){if(!this.leaves.length)return;const {W}=this.L,z=this.L.door.z,near=(x,q,far)=>Math.hypot(x+W/2,q-z)<far,open=Object.values(sim.people).some(p=>near(p.x,p.z,2.7))||this.mode==='walk'&&near(this.cam.position.x,this.cam.position.z,4);this.ajar+=((open?1:0)-this.ajar)*(1-Math.exp(-5*dt));this.leaves.forEach(o=>o.userData.turn(this.ajar*1.75))}
 /** Где сейчас куб, который гном держит в руках: место его дна и поворот. */
 inHands(p){const a=this.actors[p.id],m=a.carried(),at=new THREE.Vector3(),turn=new THREE.Quaternion();if(m){m.decompose(at,turn,new THREE.Vector3());at.add(new THREE.Vector3(0,-PLACE.cube/2,0).applyQuaternion(turn))}else{turn.copy(a.root.quaternion);at.set(0,.5,.6).applyQuaternion(turn).add(a.root.position)}return {x:at.x,y:at.y,z:at.z,turn}}
 /** Ведёт куб к его месту. owner — чьё это место: когда хозяин меняется, куб не прыгает, а плавно переезжает. Если он стоит к новому месту задом, то так и остаётся (half): иначе он крутился бы в руках. */
 move(o,{x,y,z,turn,yaw=0,tilt=0,size=1},owner,dt){const s=o.userData,to=new THREE.Vector3(x,y,z),q=turn?.clone()??new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,yaw,0));if(s.owner!==owner){s.t=s.owner?0:1;s.from=o.position.clone();s.was=o.quaternion.clone();s.big=o.scale.x;s.owner=owner;s.half=o.quaternion.angleTo(q)>Math.PI/2}if(s.half)q.multiply(HALF_TURN);s.t=Math.min(1,s.t+dt/.35);const soft=v=>{const u=Math.max(0,Math.min(1,v));return u*u*(3-2*u)},k=soft(s.t);o.scale.setScalar(k<1?s.big+(size-s.big)*k:size);if(k<1){const up=to.y>s.from.y,first=soft(s.t/.65),later=soft((s.t-.35)/.65);o.position.lerpVectors(s.from,to,up?later:first);o.position.y=s.from.y+(to.y-s.from.y)*(up?first:later);o.quaternion.slerpQuaternions(s.was,q,k)}else{o.position.copy(to);o.quaternion.copy(q)}}
 burst({type,x,z}){const n=type==='party'?60:20,g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3),v=[],c=new THREE.Color(),pal=type==='bad'?['#ff4d3d']:type==='ok'?['#ffe08a','#fff']:['#ff7a2f','#4fb3bf','#f2c14e','#d95d8b','#fff'];
  for(let i=0;i<n;i++){pos.set([x,1.4,z],i*3);c.set(pal[i%pal.length]).toArray(col,i*3);const a=Math.random()*6.3,r=Math.random()*2.2;v.push([Math.cos(a)*r,2+Math.random()*2,Math.sin(a)*r])}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));const o=new THREE.Points(g,new THREE.PointsMaterial({size:.12,vertexColors:true,transparent:true}));o.frustumCulled=false;this.s.add(o);this.fx.push({o,v,t:0})}
 render(dt,walk){
  // Смена времени суток видна как ускоренная съёмка: за две-три секунды солнце садится и встаёт луна.
  if(this.till!==this.hour){const left=this.till-this.hour;this.hour=left<.04?this.till:this.hour+Math.min(left,dt*(1.2+left*1.5));if(this.hour===this.till)this.hour=this.till%=24;this.shine()}
  if(this.mode==='walk'){walk.place(this.cam);this.out.fishing.pose(this.cam)}else{
   const p=this.mode==='follow'&&this.follow();if(p)this.go(new THREE.Vector3(p.x,1,p.z),this.cam.aspect<.8?15:12.5,new THREE.Vector3(.3,.6,.8).normalize());
   if(this.fly){const k=1-Math.exp(-3.2*dt);this.ctl.target.lerp(this.fly.t,k);this.rig.position.lerp(this.fly.p,k);if(this.mode!=='follow'&&this.rig.position.distanceTo(this.fly.p)<.05)this.fly=null}
   this.ctl.update();
   // Точка, вокруг которой крутится камера, остаётся внутри стен, поэтому цех нельзя потерять из виду.
   const t=this.ctl.target,x=Math.max(-this.L.W/2,Math.min(this.L.W/2,t.x))-t.x,z=Math.max(-this.L.D/2,Math.min(this.L.D/2,t.z))-t.z;t.x+=x;t.z+=z;this.rig.position.x+=x;this.rig.position.z+=z;this.aim()}
  const c=this.cam.position,{W,D}=this.L;for(const w of this.walls)w.g.visible=this.mode==='walk'||(w.sx?c.x*w.sx<W/2-.8:c.z*w.sz<D/2-.8);for(const {o,a,b} of this.corners)o.visible=this.walls.some(w=>w.g.visible&&(w.sx?w.sx===a:w.sz===b));this.roof.visible=this.mode==='walk';this.out.follow(this.cam,this.r.getPixelRatio());
  const m=this.marked&&this.parcels[this.marked];this.mark.visible=!!m;const tip=this.signs[this.marked]?.userData.tip;if(m){this.mark.position.copy(tip??m.position);this.mark.position.y+=(tip?.35:.95)+Math.sin(performance.now()/250)*.08}
  this.face();this.turnNames();this.r.render(this.s,this.cam)}
 screen(x,y,z){const v=new THREE.Vector3(x,y,z).project(this.cam);return [(v.x+1)/2*this.el.clientWidth,(1-v.y)/2*this.el.clientHeight,v.z<1]}
 /** Куда смотрит курсор: луч из глаз в глубину сцены. */
 toward(e){const b=this.r.domElement.getBoundingClientRect(),c=new THREE.Raycaster();c.setFromCamera(new THREE.Vector2((e.clientX-b.x)/b.width*2-1,1-(e.clientY-b.y)/b.height*2),this.cam);return c}
 pick(e){const c=this.toward(e);
  const hits=[],ray=c.ray,near=(pos,r,o)=>{const q=ray.distanceToPoint(pos);if(q<r)hits.push({...o,far:pos.distanceTo(this.cam.position)-(o.task?.6:0)})};
  for(const n in this.parcels){const q=this.parcels[n].position.clone();q.y+=.25;near(q,.42,{task:+n})}for(const n in this.signs)near(this.signs[n].position,.42,{task:+n});for(const id in this.actors){const q=this.actors[id].root.position.clone();q.y+=/cat/.test(id)?.35:.9;near(q,/cat/.test(id)?.4:.6,{person:id})}
  for(const q of this.L.safes)near(new THREE.Vector3(q.x,1.2,q.z),.95,{safe:q.role});
  const bd=this.board.parent.visible&&c.intersectObject(this.board)[0];if(bd)hits.push({board:true,far:bd.distance});return hits.sort((a,b)=>a.far-b.far)[0]}
 /** Доска задач: грифель в клетку, у колонки латунная табличка, под ней карточки в цветах кубов. */
 paint({tasks}){const c=this.cv.getContext('2d'),W=1840,H=590,w=W/4,plate=(x,y,a,b,r)=>{c.beginPath();c.roundRect(x,y,a,b,r);c.fill()};c.fillStyle='#24424a';c.fillRect(0,0,W,H);c.fillStyle='#ffffff0c';for(let i=23;i<W;i+=46)c.fillRect(i,0,2,H);for(let i=23;i<H;i+=46)c.fillRect(0,i,W,2);
  COLS.forEach((st,i)=>{const list=tasks.filter(t=>t.status===st),x=i*w;if(st==='done')list.reverse();const g=c.createLinearGradient(0,10,0,62);g.addColorStop(0,'#f6d488');g.addColorStop(1,'#c98f36');c.fillStyle=g;plate(x+14,10,w-28,52,8);c.fillStyle='#5a3a14';for(const q of [x+28,x+w-28]){c.beginPath();c.arc(q,36,5,0,7);c.fill()}
   c.fillStyle='#2a1a10';c.font='700 42px '+FONT;c.textAlign='center';c.fillText(`${ui('board.'+st)}: ${list.length}`,x+w/2,50,w-80);c.textAlign='left';if(i){c.fillStyle='#d9a24a80';c.fillRect(x-1,72,3,H-84)}
   const max=8;list.slice(0,max).forEach((t,k)=>{const y=74+k*56;c.fillStyle='#00000050';plate(x+19,y+4,w-34,50,7);c.fillStyle=t.color;plate(x+16,y,w-34,50,7);c.fillStyle='#ffffff40';plate(x+16,y,62,50,7);c.fillStyle='#241832';c.font='700 30px '+FONT;c.fillText(t.n,x+25,y+35);c.font='400 29px '+FONT;c.fillText(t.title,x+88,y+35,w-116)});
   if(list.length>max){c.fillStyle='#fff4dc';c.font='400 28px '+FONT;c.fillText(ui('board.more',{n:list.length-max}),x+24,H-20)}});this.tex.needsUpdate=true}
}
