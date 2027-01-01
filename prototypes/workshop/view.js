// Вид на цех: камера, персонажи, кубы, знаки причины и вспышки. Здесь только то, что одинаково у гномов и у роботов. Сам цех строят scene.js и robot-scene.js.
import * as THREE from 'three';import {OrbitControls} from 'three/addons/controls/OrbitControls.js';import {HOURS,named} from './daytime.js';import {stopReason} from './sim.js';

export const COLS=['queue','work','wait','done'];
/** Знак причины: просвет между ним и серединой верха куба, половина высоты самого знака и расстояние, дальше которого знак растёт, но не больше чем в most раз. Иначе из дальнего угла цеха его не разглядеть. */
const SIGN={clear:.34,half:.43,far:24,most:1.8};
/** Насколько низко камера опускается к полу и на сколько после этого поднимает взгляд, в радианах. */
const LOWEST=1.48,LOOK_UP=.36;
/** Освобождает память видеокарты, которую занимал только этот предмет. Если просто убрать предмет со сцены, браузер освободит картинки нескоро, а формы никогда. Форму, сделанную для него одного, помечает own, а материал с картинкой помечает once. Кости у каждого персонажа свои. */
const discard=o=>o.traverse(q=>{q.isInstancedMesh&&q.dispose();q.skeleton?.dispose();q.userData.own&&q.geometry?.dispose();if(q.userData.once){q.material.map?.dispose();q.material.dispose()}});
const HALF_TURN=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
/** Наследник собирает цех (build) и решает, как выглядят персонаж (actor), куб (parcel) и знак (sign), что в цехе движется (enliven), что написано на доске (paint), какой свет в этот час (shine) и как рисуется кадр (show). У него же высота куба (cube). */
export class View{
 mode='all';actors={};parcels={};signs={};fx=[];frame=0;
 constructor(el,renderer){
  this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  this.el=el;const r=this.r=renderer;el.append(r.domElement);const s=this.s=new THREE.Scene();
  // Форма окна нужна сразу: по ней цех при первой сборке решает, как далеко отодвинуть пейзаж.
  this.cam=new THREE.PerspectiveCamera(32,el.clientWidth/el.clientHeight||1,.1,600);
  // Мышь крутит невидимую камеру rig, а настоящая повторяет за ней в aim().
  this.rig=this.cam.clone();this.ctl=new OrbitControls(this.rig,r.domElement);Object.assign(this.ctl,{enableDamping:true,maxPolarAngle:LOWEST+LOOK_UP,minPolarAngle:.15,minDistance:4,screenSpacePanning:false});
  this.ctl.addEventListener('start',()=>{if(this.mode==='walk')return;this.fly=null;this.mode='free';this.onfree?.()});
  this.mark=new THREE.Mesh(new THREE.ConeGeometry(.2,.45,4),new THREE.MeshBasicMaterial({color:'#ff7a2f'}));this.mark.rotation.x=Math.PI;this.mark.visible=false;s.add(this.mark);
  new ResizeObserver(()=>this.size()).observe(el);
 }
 /** Ставит время суток: название из HOURS или час по часам. Небо темнеет и светлеет плавно, а время всегда идёт только вперёд. */
 clock(time,now){const to=HOURS[named(time)]??+time;if(now||this.hour==null||this.calm){this.hour=this.till=to;this.shine();return}this.till=this.hour+((to-this.hour)%24+24)%24;if(this.till-this.hour>23.5)this.till-=24;
  // Солнце стоит на месте, но тема или цвет крыши могли смениться, а это видно только в новом свете.
  if(this.till===this.hour)this.shine()}
 /** Ставит камеру. Ниже LOWEST она не опускается, иначе ушла бы под пол. Если тянуть дальше, она остаётся на месте и поднимает взгляд, поэтому видны вершины гор и небо. */
 aim(){const t=this.ctl.target,see=new THREE.Spherical().setFromVector3(this.rig.position.clone().sub(t)),up=Math.max(0,see.phi-LOWEST);see.phi-=up;this.cam.position.setFromSpherical(see).add(t);this.cam.lookAt(t);this.cam.rotateX(up)}
 size(){const w=this.el.clientWidth,h=this.el.clientHeight;this.r.setSize(w,h);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();if(this.mode==='all')this.overview(true)}
 lens(f){if(this.cam.fov!==f||this.cam.near!==.5){this.cam.fov=f;this.cam.near=.5;this.cam.updateProjectionMatrix()}}
 /** Как далеко отходит камера, чтобы зал поместился в кадр целиком. */
 reach(){const {W,D}=this.L,v=Math.tan(16*Math.PI/180),a=this.cam.aspect;return Math.max((W/2+1)/(v*a)+D*.32,(D*.42+3)/v+4)}
 overview(now){this.mode='all';this.ctl.enabled=true;this.lens(32);const dist=this.ctl.maxDistance=this.reach();this.go(new THREE.Vector3(0,0,this.L.D*.02),dist,new THREE.Vector3(.06,.72,.7).normalize(),now)}
 go(t,dist,dir,now){const p=t.clone().addScaledVector(dir,dist);if(now){this.ctl.target.copy(t);this.rig.position.copy(p);this.ctl.update();this.fly=null}else this.fly={t,p}}
 look(o){this.mode='follow';this.ctl.enabled=true;this.lens(32);this.follow=o}
 /** Убирает предмет, гнома или куб насовсем. */
 drop(o){discard(o);this.s.remove(o)}
 /** Убирает всех персонажей, кубы и знаки: цех построен заново, и его заселят снова. */
 empty(){for(const o of [...Object.values(this.actors).map(a=>a.root),...Object.values(this.parcels),...Object.values(this.signs)])this.drop(o);this.actors={};this.parcels={};this.signs={};if(this.mode==='all'||this.mode==='follow')this.overview(true)}
 /** Насколько персонаж поднят на сиденье и сдвинут к спинке. */
 seated(){return [0,0]}
 sync(sim,dt,real=dt){
  this.frame++;this.people(sim,dt);this.cubes(sim,dt);for(const e of sim.events.splice(0))this.burst(e);
  this.fx=this.fx.filter(f=>{f.t+=dt;const a=f.o.geometry.attributes.position;f.v.forEach((v,i)=>{v[1]-=5*dt;a.setXYZ(i,a.getX(i)+v[0]*dt,Math.max(.1,a.getY(i)+v[1]*dt),a.getZ(i)+v[2]*dt)});a.needsUpdate=true;f.o.material.opacity=1-f.t/1.6;if(f.t>1.6){this.s.remove(f.o);f.o.geometry.dispose();f.o.material.dispose()}return f.t<=1.6});
  this.hang(sim,dt);this.enliven(sim,dt,real);if(sim.dirty){sim.dirty=false;this.paint(sim);this.onchange?.()}
 }
 people(sim,dt){const many=Object.keys(sim.people).length>60;let i=0;
  for(const id in this.actors)if(!sim.people[id]){this.drop(this.actors[id].root);delete this.actors[id]}
  for(const p of Object.values(sim.people)){let a=this.actors[p.id];if(!a){a=this.actors[p.id]=this.actor(p);a.root.rotation.y=p.yaw;a.do(p.cmd,p.low);a.update(.3);a.root.position.set(p.x,p.y,p.z);this.s.add(a.root)}
   a.do(p.cmd,p.low);if(!many)a.update(dt);else{a.lag=(a.lag||0)+dt;if((i+++this.frame)%2){a.update(a.lag);a.lag=0}}
   const k=1-Math.exp(-14*dt);const [up,fwd]=this.seated(p,a);
   // Насколько гном поднят на сиденье и сдвинут к спинке. В прыжке это меняется только в полёте: пока он приседает, он ещё стоит на сиденье или на полу. На курпешку гном садится без прыжка, поэтому там сдвиг плавный.
   a.up??=up;a.fwd??=fwd;if(p.hop){if(a.flight?.hop!==p.hop)a.flight={hop:p.hop,up:a.up,fwd:a.fwd};const t=Math.max(0,p.hop.t),{up:u,fwd:w}=a.flight;a.up=u+(up-u)*t;a.fwd=w+(fwd-w)*t}else{a.up+=(up-a.up)*k;a.fwd+=(fwd-a.fwd)*k}
   a.y=p.hop?p.y:(a.y??p.y)+(p.y-(a.y??p.y))*k;const s=p.seat||a.was;if(p.seat)a.was=p.seat;a.root.position.set(p.x+(s?Math.sin(s.yaw)*a.fwd:0),a.y+a.up,p.z+(s?Math.cos(s.yaw)*a.fwd:0));let d=(p.yaw-a.root.rotation.y)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;a.root.rotation.y+=d*k}}
 cubes(sim,dt){
  for(const t of sim.tasks){let o=this.parcels[t.n];const p=t.who&&sim.people[t.who],show=p?.carry||t.cube;if(!show){if(o){this.drop(o);delete this.parcels[t.n]}continue}
   if(!o){o=this.parcels[t.n]=this.parcel(t);this.s.add(o)}
   const held=!!p?.carry;if(o.userData.pool)o.userData.pool.visible=!held&&!t.cube.size;this.move(o,held?this.inHands(p):t.cube,held?p:t.cube,dt)}}
 /** Знак причины вырастает, когда персонаж поставил куб, и исчезает, когда человек ответил. На паузе время стоит, поэтому знак меняется сразу. */
 hang(sim,dt){for(const t of sim.tasks){const kind=t.cube&&stopReason(t);if(kind&&!this.signs[t.n]){const o=this.signs[t.n]=this.sign(kind);o.userData.k=0;this.s.add(o)}const o=this.signs[t.n];if(!o)continue;const s=o.userData;s.k+=((kind?1:0)-s.k)*(dt?1-Math.exp(-8*dt):1);if(!kind&&s.k<.05){this.s.remove(o);delete this.signs[t.n];continue}s.live(this.calm?0:dt,this.cam.position)}}
 /** Знак смотрит на человека и на экране стоит прямо над кубом, откуда бы ни смотрела камера. К человеку он сдвинут настолько, чтобы висеть над кубом, а не внутри персонажа, который стоит за ним. */
 face(){const cam=this.cam,above=new THREE.Vector3(0,1,0).applyQuaternion(cam.quaternion);for(const n in this.signs){const o=this.signs[n],s=o.userData,at=this.parcels[n].position.clone();at.y+=this.cube;const see=cam.position.clone().sub(at),size=Math.min(Math.max(1,see.length()/SIGN.far),SIGN.most),clear=SIGN.clear+SIGN.half*size;see.normalize();
  o.position.copy(at).addScaledVector(above,clear).addScaledVector(see,Math.min(clear*Math.max(0,see.y)/Math.hypot(see.x,see.z),size));o.quaternion.copy(cam.quaternion);o.scale.setScalar(Math.max(.001,s.k)*size);s.tip=above.clone().multiplyScalar(SIGN.half*size).add(o.position)}}
 /** Где сейчас куб, который персонаж держит в руках: место его дна и поворот. */
 inHands(p){const a=this.actors[p.id],m=a.carried(),at=new THREE.Vector3(),turn=new THREE.Quaternion();if(m){m.decompose(at,turn,new THREE.Vector3());at.add(new THREE.Vector3(0,-this.cube/2,0).applyQuaternion(turn))}else{turn.copy(a.root.quaternion);at.set(0,.5,.6).applyQuaternion(turn).add(a.root.position)}return {x:at.x,y:at.y,z:at.z,turn}}
 /** Ведёт куб к его месту. owner — чьё это место: когда хозяин меняется, куб не прыгает, а плавно переезжает. Если он стоит к новому месту задом, то так и остаётся (half): иначе он крутился бы в руках. */
 move(o,{x,y,z,turn,yaw=0,tilt=0,size=1},owner,dt){const s=o.userData,to=new THREE.Vector3(x,y,z),q=turn?.clone()??new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt,yaw,0));if(s.owner!==owner){s.t=s.owner?0:1;s.from=o.position.clone();s.was=o.quaternion.clone();s.big=o.scale.x;s.owner=owner;s.half=o.quaternion.angleTo(q)>Math.PI/2}if(s.half)q.multiply(HALF_TURN);s.t=Math.min(1,s.t+dt/.35);const soft=v=>{const u=Math.max(0,Math.min(1,v));return u*u*(3-2*u)},k=soft(s.t);o.scale.setScalar(k<1?s.big+(size-s.big)*k:size);if(k<1){const up=to.y>s.from.y,first=soft(s.t/.65),later=soft((s.t-.35)/.65);o.position.lerpVectors(s.from,to,up?later:first);o.position.y=s.from.y+(to.y-s.from.y)*(up?first:later);o.quaternion.slerpQuaternions(s.was,q,k)}else{o.position.copy(to);o.quaternion.copy(q)}}
 burst({type,x,z}){const n=type==='party'?60:20,g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3),v=[],c=new THREE.Color(),pal=type==='bad'?['#ff4d3d']:type==='ok'?['#ffe08a','#fff']:['#ff7a2f','#4fb3bf','#f2c14e','#d95d8b','#fff'];
  for(let i=0;i<n;i++){pos.set([x,1.4,z],i*3);c.set(pal[i%pal.length]).toArray(col,i*3);const a=Math.random()*6.3,r=Math.random()*2.2;v.push([Math.cos(a)*r,2+Math.random()*2,Math.sin(a)*r])}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));const o=new THREE.Points(g,new THREE.PointsMaterial({size:.12,vertexColors:true,transparent:true}));o.frustumCulled=false;this.s.add(o);this.fx.push({o,v,t:0})}
 /** На прогулке камера смотрит глазами посетителя. */
 stroll(walk){walk.place(this.cam)}
 render(dt,walk){
  // Смена времени суток видна как ускоренная съёмка: за две-три секунды солнце садится и встаёт луна.
  if(this.till!==this.hour){const left=this.till-this.hour;this.hour=left<.04?this.till:this.hour+Math.min(left,dt*(1.2+left*1.5));if(this.hour===this.till)this.hour=this.till%=24;this.shine()}
  if(this.mode==='walk'){this.stroll(walk,dt)}else{
   const p=this.mode==='follow'&&this.follow();if(p)this.go(new THREE.Vector3(p.x,1,p.z),this.cam.aspect<.8?15:12.5,new THREE.Vector3(.3,.6,.8).normalize());
   if(this.fly){const k=1-Math.exp(-3.2*dt);this.ctl.target.lerp(this.fly.t,k);this.rig.position.lerp(this.fly.p,k);if(this.mode!=='follow'&&this.rig.position.distanceTo(this.fly.p)<.05)this.fly=null}
   this.ctl.update();
   // Точка, вокруг которой крутится камера, остаётся внутри стен, поэтому цех нельзя потерять из виду.
   const t=this.ctl.target,x=Math.max(-this.L.W/2,Math.min(this.L.W/2,t.x))-t.x,z=Math.max(-this.L.D/2,Math.min(this.L.D/2,t.z))-t.z;t.x+=x;t.z+=z;this.rig.position.x+=x;this.rig.position.z+=z;this.aim()}
  const m=this.marked&&this.parcels[this.marked];this.mark.visible=!!m;const tip=this.signs[this.marked]?.userData.tip;if(m){this.mark.position.copy(tip??m.position);this.mark.position.y+=(tip?.35:.95)+Math.sin(performance.now()/250)*.08}
  this.face();this.show(dt)}
 screen(x,y,z){const v=new THREE.Vector3(x,y,z).project(this.cam);return [(v.x+1)/2*this.el.clientWidth,(1-v.y)/2*this.el.clientHeight,v.z<1]}
 /** Куда смотрит курсор: луч из глаз в глубину сцены. */
 toward(e){const b=this.r.domElement.getBoundingClientRect(),c=new THREE.Raycaster();c.setFromCamera(new THREE.Vector2((e.clientX-b.x)/b.width*2-1,1-(e.clientY-b.y)/b.height*2),this.cam);return c}
 pick(e){const c=this.toward(e);
  const hits=[],ray=c.ray,near=(pos,r,o)=>{const q=ray.distanceToPoint(pos);if(q<r)hits.push({...o,far:pos.distanceTo(this.cam.position)-(o.task?.6:0)})};
  for(const n in this.parcels){const q=this.parcels[n].position.clone();q.y+=.25;near(q,.42,{task:+n})}for(const n in this.signs)near(this.signs[n].position,.42,{task:+n});for(const id in this.actors){const q=this.actors[id].root.position.clone();q.y+=/cat/.test(id)?.35:.9;near(q,/cat/.test(id)?.4:.6,{person:id})}
  for(const q of this.L.safes)near(new THREE.Vector3(q.x,1.2,q.z),.95,{safe:q.role});
  const bd=this.board.parent.visible&&c.intersectObject(this.board)[0];if(bd)hits.push({board:true,far:bd.distance});return hits.sort((a,b)=>a.far-b.far)[0]}
}
