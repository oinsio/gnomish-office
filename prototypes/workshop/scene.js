// Сцена: цех, стены, свет, камера, доска. Знает роли предметов и персонажей, но не знает моделей.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {performer} from './performers.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {make} from './shapes.js';
import {WORKERS,CATS} from './catalog.js';import {PLACE} from './moves.js';import {cubeLamps} from './cube.js';import {ui} from './i18n.js';import {setBench} from './brass.js';import {Outside} from './outside.js';

export const COLS=['queue','work','wait','done'];
const FONT='"Yanone Kaffeesatz",sans-serif',texture=cv=>{const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
export class Scene{
 mode='all';actors={};parcels={};fx=[];frame=0;
 constructor(el,model){
  this.el=el;this.model=model;const r=this.r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;el.append(r.domElement);
  const s=this.s=new THREE.Scene();s.background=new THREE.Color('#2b1f3d');this.air=new THREE.HemisphereLight('#fff1de','#6a5a78',1.35);this.out=new Outside();s.add(this.air,this.out.g);
  const d=this.sun=new THREE.DirectionalLight('#ffe2b8',2.7);d.castShadow=true;d.shadow.mapSize.set(4096,4096);d.shadow.bias=-.0006;d.shadow.normalBias=.03;s.add(d,d.target);
  const pm=new THREE.PMREMGenerator(r);s.environment=pm.fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.35;
  this.lamps=[0,1,2,3].map(()=>{const l=new THREE.PointLight('#ffa25c',9,9,1.7);s.add(l);return l});this.glow=cubeLamps(s,4);
  this.cam=new THREE.PerspectiveCamera(32,1,.1,600);this.ctl=new OrbitControls(this.cam,r.domElement);Object.assign(this.ctl,{enableDamping:true,maxPolarAngle:1.4,minPolarAngle:.15,minDistance:5,maxDistance:320});
  this.ctl.addEventListener('start',()=>{if(this.mode==='walk')return;this.fly=null;this.mode='free';this.onfree?.()});
  const cv=this.cv=document.createElement('canvas');cv.width=1536;cv.height=560;this.tex=texture(cv);
  this.board=new THREE.Mesh(new THREE.PlaneGeometry(9.2,3.35),new THREE.MeshBasicMaterial({map:this.tex,toneMapped:false}));
  this.mark=new THREE.Mesh(new THREE.ConeGeometry(.2,.45,4),new THREE.MeshBasicMaterial({color:'#ff7a2f'}));this.mark.rotation.x=Math.PI;this.mark.visible=false;s.add(this.mark);
  new ResizeObserver(()=>this.size()).observe(el);
 }
 /** Свет в цехе и вид за окном по времени суток. */
 clock(hour){const {day,dawn}=this.out.set(hour),c=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t);this.sun.color.copy(c('#a9b8ff','#ffe9c8',day).lerp(new THREE.Color('#ff9a5a'),dawn*.5));const q=this.theme.light,at=([a,b])=>a+(b-a)*day;this.sun.intensity=at(q.sun);this.air.color.copy(c('#b9c2ff','#fff1de',day));this.air.intensity=at(q.air);this.s.environmentIntensity=.2+.17*day;this.lamps.forEach(l=>{l.intensity=(22-14*day)*q.lamp;l.distance=16-6*day})}
 size(){const w=this.el.clientWidth,h=this.el.clientHeight;this.r.setSize(w,h);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();if(this.mode==='all')this.overview(true)}
 lens(f){if(this.cam.fov!==f||this.cam.near!==2){this.cam.fov=f;this.cam.near=2;this.cam.updateProjectionMatrix()}}
 overview(now){this.mode='all';this.ctl.enabled=true;this.lens(32);const {W,D}=this.L,v=Math.tan(16*Math.PI/180),a=this.cam.aspect,dist=Math.max((W/2+1)/(v*a)+D*.32,(D*.42+3)/v+4);this.go(new THREE.Vector3(0,0,D*.02),dist,new THREE.Vector3(.06,.72,.7).normalize(),now)}
 go(t,dist,dir,now){const p=t.clone().addScaledVector(dir,dist);if(now){this.ctl.target.copy(t);this.cam.position.copy(p);this.ctl.update();this.fly=null}else this.fly={t,p}}
 look(o){this.mode='follow';this.ctl.enabled=true;this.lens(32);this.follow=o}
 /** Собирает цех по плану из выбранного набора моделей. Одинаковые предметы рисуются разом, поэтому сотня верстаков не тормозит. */
 build(set,sim,theme){
  this.theme=theme;setBench(theme.bench);
  if(this.room){this.room.traverse(o=>o.isInstancedMesh&&o.dispose());this.s.remove(this.room)}
  const room=this.room=new THREE.Group(),L=this.L=sim.L,{W,D}=L;this.s.add(room);this.set=set;this.s.background.set(theme.background);
  const kits={},kit=role=>kits[role]??=(()=>{const one=(p,into)=>{const o=p.parts?new THREE.Group():p.make?p.make():this.model('props').scene.getObjectByName('prop_'+p.model).clone();if(p.parts)p.parts.forEach(q=>one(q,o));const tint=p.model&&theme.tint[role]||p.tint;if(tint||p.paint)o.traverse(m=>{if(m.isMesh){m.material=m.material.clone();if(p.paint){m.material.map=null;m.material.color.set(theme[p.paint]).multiplyScalar(.75)}else Array.isArray(tint)?m.material.color.setRGB(...tint):m.material.color.set(tint)}});const w=new THREE.Group();w.add(o);w.scale.setScalar(p.scale??1);w.rotation.y=p.yaw??0;w.position.set(...(p.at??[0,0,0]));if(p.model&&/book/.test(p.model))w.position.y+=.25*(p.scale??1);into.add(w)};
   const g=new THREE.Group();one(set.props[role],g);g.updateMatrixWorld(true);const list=[];g.traverse(m=>m.isMesh&&list.push(m));return list})();
  const place=(into,items)=>{const batch=new Map(),at=new THREE.Object3D();for(const i of items){at.position.set(i.x,i.y||0,i.z);at.rotation.y=i.yaw||0;at.updateMatrix();for(const m of kit(i.role)){const k=m.uuid;if(!batch.has(k))batch.set(k,{m,role:i.role,list:[]});batch.get(k).list.push(at.matrix.clone().multiply(m.matrixWorld))}}
   for(const {m,role,list} of batch.values()){const o=new THREE.InstancedMesh(m.geometry,m.material,list.length);list.forEach((x,k)=>o.setMatrixAt(k,x));o.castShadow=role!=='floor';o.receiveShadow=true;into.add(o)}};
  const nx=W/4,nz=D/4,floor=[];for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)floor.push({role:'floor',x:-W/2+2+i*4,z:-D/2+2+j*4});place(room,[...floor,...L.items]);
  const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.9}),wood=mat('#6b4328'),base=new THREE.Mesh(new THREE.BoxGeometry(W+.6,.7,D+.6),mat(theme.base));base.position.y=-.46;base.receiveShadow=true;room.add(base);
  // Четыре стены. Та, что загораживает обзор снаружи, прячется; изнутри видны все.
  this.walls=[['back',0,-1,nx,0],['front',0,1,nx,Math.PI],['left',-1,0,nz,Math.PI/2],['right',1,0,nz,-Math.PI/2]].map(([side,sx,sz,n,yaw])=>{const g=new THREE.Group(),it=[];room.add(g);
   for(let i=0;i<n;i++){const u=(i-(n-1)/2)*4,x=sx?sx*(W/2-.2):u,z=sz?sz*(D/2-.2):u,door=side==='left'&&Math.abs(z-L.door.z)<2,free=side!=='back'||Math.abs(x)>6.5;it.push({role:door?'doorway':i%3===1&&free?'window':'wall',x,z,yaw});
    const e=i%3===1?null:i%2?'torch':'banner';if(e&&free&&!door)it.push({role:e,x:x-sx*(e==='torch'?.5:0),z:z-sz*(e==='torch'?.5:0),yaw,y:e==='torch'?2.5:0})}
   if(side==='back'){const fr=new THREE.Mesh(new THREE.BoxGeometry(9.6,3.65,.2),wood);fr.position.set(0,2.75,-D/2+.95);this.board.position.set(0,2.75,-D/2+1.12);g.add(fr,this.board)}
   place(g,it);return {g,sx,sz}});
  const roof=this.roof=new THREE.Group();room.add(roof);const lid=new THREE.Mesh(new THREE.PlaneGeometry(W,D),new THREE.MeshStandardMaterial({color:theme.ceiling[0],emissive:theme.ceiling[1]}));lid.rotation.x=Math.PI/2;lid.position.y=4.02;roof.add(lid);for(let i=1;i<nx;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.3,.35,D),new THREE.MeshStandardMaterial({color:theme.beam[0],emissive:theme.beam[1]}));b.position.set(-W/2+i*4,3.86,0);roof.add(b)}
  // Каждый этап стоит на своём полу и подписан вывеской.
  sim.stages.forEach((s,i)=>{const z=L.zones[i],m=new THREE.Mesh(new THREE.PlaneGeometry(z.w,z.d),new THREE.MeshStandardMaterial({color:theme.zone[i%2],transparent:true,opacity:theme.zone[2],depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(z.x+z.w/2,.07,z.z+z.d/2);m.receiveShadow=true;room.add(m);
   const cv=document.createElement('canvas');cv.width=512;cv.height=112;const c=cv.getContext('2d');c.fillStyle='#4e3222';c.fillRect(0,0,512,112);c.fillStyle='#fff4dc';c.font='700 72px '+FONT;c.textAlign='center';c.fillText(`${i+1}. ${s.name}`,256,80,490);const face=new THREE.MeshBasicMaterial({map:texture(cv),toneMapped:false}),sign=new THREE.Mesh(new THREE.BoxGeometry(2.7,.59,.08),[wood,wood,wood,wood,face,face]);sign.position.set(z.x+z.w/2,3.15,z.z+.15);roof.add(sign)});
  // Стрелки показывают, куда задача идёт дальше.
  const arrows=[],tri=new THREE.CircleGeometry(.24,3);for(let i=1;i<L.zones.length;i++){const a=L.zones[i-1],b=L.zones[i],same=Math.abs(a.z-b.z)<1,x=same?(a.x<b.x?b.x-.4:a.x-.4):Math.max(b.x,a.x)+Math.min(a.w,b.w)/2,z=same?a.z+a.d*.5:b.z-.5;arrows.push([x,z,same?(a.x<b.x?0:Math.PI):-Math.PI/2])}
  for(const [x,z,r] of arrows){const m=new THREE.Mesh(tri,new THREE.MeshStandardMaterial({color:theme.arrow}));m.position.set(x,.1,z);m.rotation.set(-Math.PI/2,0,r);m.scale.setScalar(1.4);room.add(m)}
  this.gears=[];if(L.gears){const {x,z}=L.gears,post=new THREE.Mesh(new THREE.BoxGeometry(.16,2.6,.16),wood);post.position.set(x,1.3,z-.25);room.add(post);this.gears=[[-.3,2,0,.55,'#c98b3c'],[.5,2.5,0,.42,'#a9b0bd'],[.28,1.45,-.12,.34,'#d9653b']].map(([a,y,b,r,col],k)=>{const w=make.gear(r,col);w.position.set(x+a,y,z+b);w.userData.v=(k%2?-1:1)*.9/r;room.add(w);return w})}
  const R=Math.hypot(W,D)/2+2;this.sun.position.set(W*.22,40,D*.4);Object.assign(this.sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,far:110});this.sun.shadow.camera.updateProjectionMatrix();
  this.lamps.forEach((l,i)=>l.position.set((i<2?-1:1)*(i%2?6.8:W/2-4),3,-D/2+2));
  for(const o of [...Object.values(this.actors).map(a=>a.root),...Object.values(this.parcels)])this.s.remove(o);this.actors={};this.parcels={};if(this.mode==='all'||this.mode==='follow')this.overview(true);
 }
 sync(sim,dt){
  this.frame++;const many=Object.keys(sim.people).length>60;let i=0;
  for(const id in this.actors)if(!sim.people[id]){this.s.remove(this.actors[id].root);delete this.actors[id]}
  for(const p of Object.values(sim.people)){let a=this.actors[p.id];if(!a){a=this.actors[p.id]=performer(this.set.actors[p.kind==='worker'?WORKERS[p.look%WORKERS.length]:p.kind==='cat'?CATS[p.look%CATS.length]:p.kind],this.model);a.root.rotation.y=p.yaw;a.do(p.cmd,p.low);a.update(.3);a.root.position.set(p.x,p.y,p.z);this.s.add(a.root)}
   a.do(p.cmd,p.low);if(!many)a.update(dt);else{a.lag=(a.lag||0)+dt;if((i+++this.frame)%2){a.update(a.lag);a.lag=0}}
   const k=1-Math.exp(-14*dt);const on=p.seat&&this.set.props[p.seat.role],f=on&&a.fit(p.kind==='cat'?'sleep':'rest'),up=on?on.top-f.low:0,fwd=on?(on.back!=null?on.back-f.back:-f.mid):0;a.up=(a.up??up)+(up-(a.up??up))*k;a.fwd=(a.fwd??fwd)+(fwd-(a.fwd??fwd))*k;a.y=p.hop?p.y:(a.y??p.y)+(p.y-(a.y??p.y))*k;const s=p.seat||a.was;if(p.seat)a.was=p.seat;a.root.position.set(p.x+(s?Math.sin(s.yaw)*a.fwd:0),a.y+a.up,p.z+(s?Math.cos(s.yaw)*a.fwd:0));let d=(p.yaw-a.root.rotation.y)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;a.root.rotation.y+=d*k}
  for(const t of sim.tasks){let o=this.parcels[t.n];const p=t.who&&sim.people[t.who],show=p&&(p.carry||t.cube);if(!show){if(o){this.s.remove(o);delete this.parcels[t.n]}continue}
   if(!o){o=this.parcels[t.n]=(this.set.parcel||make.parcel)(t.color,t.n);this.s.add(o)}
   if(o.userData.pool)o.userData.pool.visible=!p.carry;this.move(o,p.carry?this.inHands(p):t.cube,p.carry?p:t.cube,dt)}
  this.glow(Object.values(this.parcels).filter(o=>o.userData.glow),this.mode==='walk'?this.cam.position:this.ctl.target,dt);
  for(const e of sim.events.splice(0))this.burst(e);
  this.fx=this.fx.filter(f=>{f.t+=dt;const a=f.o.geometry.attributes.position;f.v.forEach((v,i)=>{v[1]-=5*dt;a.setXYZ(i,a.getX(i)+v[0]*dt,Math.max(.1,a.getY(i)+v[1]*dt),a.getZ(i)+v[2]*dt)});a.needsUpdate=true;f.o.material.opacity=1-f.t/1.6;if(f.t>1.6){this.s.remove(f.o);f.o.geometry.dispose();f.o.material.dispose()}return f.t<=1.6});
  this.gears.forEach(k=>k.rotation.z+=k.userData.v*dt);if(sim.dirty){sim.dirty=false;this.paint(sim);this.onchange?.()}
 }
 /** Где сейчас куб, который гном держит в руках: место его дна и поворот. */
 inHands(p){const a=this.actors[p.id],m=a.carried(),at=new THREE.Vector3(),turn=new THREE.Quaternion();if(m){m.decompose(at,turn,new THREE.Vector3());at.add(new THREE.Vector3(0,-PLACE.cube/2,0).applyQuaternion(turn))}else{turn.copy(a.root.quaternion);at.set(0,.5,.6).applyQuaternion(turn).add(a.root.position)}return {x:at.x,y:at.y,z:at.z,turn}}
 /** Ведёт куб к его месту. owner — чьё это место: когда хозяин меняется, куб не прыгает, а переезжает за четверть секунды. */
 move(o,{x,y,z,turn,yaw=0},owner,dt){const s=o.userData,to=new THREE.Vector3(x,y,z),q=turn??new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);if(s.owner!==owner){s.t=s.owner?0:1;s.from=o.position.clone();s.was=o.quaternion.clone();s.owner=owner}s.t=Math.min(1,s.t+dt/.25);const k=s.t*s.t*(3-2*s.t);if(k<1){o.position.lerpVectors(s.from,to,k);o.quaternion.slerpQuaternions(s.was,q,k)}else{o.position.copy(to);o.quaternion.copy(q)}}
 burst({type,x,z}){const n=type==='party'?60:20,g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),col=new Float32Array(n*3),v=[],c=new THREE.Color(),pal=type==='bad'?['#ff4d3d']:type==='ok'?['#ffe08a','#fff']:['#ff7a2f','#4fb3bf','#f2c14e','#d95d8b','#fff'];
  for(let i=0;i<n;i++){pos.set([x,1.4,z],i*3);c.set(pal[i%pal.length]).toArray(col,i*3);const a=Math.random()*6.3,r=Math.random()*2.2;v.push([Math.cos(a)*r,2+Math.random()*2,Math.sin(a)*r])}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));const o=new THREE.Points(g,new THREE.PointsMaterial({size:.12,vertexColors:true,transparent:true}));o.frustumCulled=false;this.s.add(o);this.fx.push({o,v,t:0})}
 render(dt,walk){
  if(this.mode==='walk')walk.place(this.cam);else{
   const p=this.mode==='follow'&&this.follow();if(p)this.go(new THREE.Vector3(p.x,1,p.z),this.cam.aspect<.8?15:12.5,new THREE.Vector3(.3,.6,.8).normalize());
   if(this.fly){const k=1-Math.exp(-3.2*dt);this.ctl.target.lerp(this.fly.t,k);this.cam.position.lerp(this.fly.p,k);if(this.mode!=='follow'&&this.cam.position.distanceTo(this.fly.p)<.05)this.fly=null}
   this.ctl.update()}
  const c=this.cam.position,{W,D}=this.L;for(const w of this.walls)w.g.visible=this.mode==='walk'||(w.sx?c.x*w.sx<W/2-.8:c.z*w.sz<D/2-.8);this.roof.visible=this.out.g.visible=this.mode==='walk';
  const m=this.marked&&this.parcels[this.marked];this.mark.visible=!!m;if(m){this.mark.position.copy(m.position);this.mark.position.y+=.95+Math.sin(performance.now()/250)*.08}
  this.r.render(this.s,this.cam)}
 screen(x,y,z){const v=new THREE.Vector3(x,y,z).project(this.cam);return [(v.x+1)/2*this.el.clientWidth,(1-v.y)/2*this.el.clientHeight,v.z<1]}
 pick(e){const b=this.r.domElement.getBoundingClientRect(),c=new THREE.Raycaster();c.setFromCamera(new THREE.Vector2((e.clientX-b.x)/b.width*2-1,1-(e.clientY-b.y)/b.height*2),this.cam);
  const hits=[],ray=c.ray,near=(pos,r,o)=>{const q=ray.distanceToPoint(pos);if(q<r)hits.push({...o,far:pos.distanceTo(this.cam.position)-(o.task?.6:0)})};
  for(const n in this.parcels){const q=this.parcels[n].position.clone();q.y+=.25;near(q,.42,{task:+n})}for(const id in this.actors){const q=this.actors[id].root.position.clone();q.y+=/cat/.test(id)?.35:.9;near(q,/cat/.test(id)?.4:.6,{person:id})}
  const bd=this.board.parent.visible&&c.intersectObject(this.board)[0];if(bd)hits.push({board:true,far:bd.distance});return hits.sort((a,b)=>a.far-b.far)[0]}
 paint({tasks,stages}){const c=this.cv.getContext('2d'),W=1536,H=560,w=W/4;c.fillStyle='#3a5a4c';c.fillRect(0,0,W,H);
  COLS.forEach((st,i)=>{const name=ui('board.'+st);const list=tasks.filter(t=>t.status===st),x=i*w;if(st==='done')list.reverse();c.fillStyle='#fff4dc';c.font='700 44px '+FONT;c.fillText(`${name}: ${list.length}`,x+24,54);if(i){c.fillStyle='#ffffff30';c.fillRect(x,18,3,H-36)}
   const max=8;list.slice(0,max).forEach((t,k)=>{const y=70+k*56;c.fillStyle=t.color;c.fillRect(x+16,y,w-32,50);c.fillStyle='#241832';c.font='700 30px '+FONT;c.fillText(t.n,x+26,y+35);c.font='400 29px '+FONT;c.fillText(t.title,x+76,y+35,w-102)});
   if(list.length>max){c.fillStyle='#fff4dc';c.font='400 28px '+FONT;c.fillText(ui('board.more',{n:list.length-max}),x+24,H-14)}});this.tex.needsUpdate=true}
}
