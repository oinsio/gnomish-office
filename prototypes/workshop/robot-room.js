// Комната цеха роботов: четыре стены, углы, потолок, участки этапов, дорожки и всё, что висит на стенах. Её размер и стены задаёт план, поэтому она годится для цеха любой величины.
import * as THREE from 'three';import {mesh,box} from './robot-props.js';import {HIGH,THICK,BAY,GLASS,wall,cornerPost} from './robot-walls.js';import {zoneFrames,padPaint,floorName,taskPath,backPath} from './robot-floor.js';import {ROOF,SIGN,ceiling,sign} from './robot-ceiling.js';import {clock} from './robot-clocks.js';import {paint} from './robot-hours.js';import {city} from './city.js';import {settle} from './city-site.js';import {TOP,facade,cornerFin,roof,ramp} from './robot-facade.js';
const {PI,abs,hypot,max,min}=Math,WARE={utc:()=>clock('utc'),here:()=>clock('here')};
/** Слой, который видит только отражение на полу. Туда уходит стена, которая загораживает цех, и потолок, когда на цех смотрят сверху. */
const MIRROR=1,show=(g,on)=>{const k=on?0:MIRROR;if(g.userData.layer===k)return;g.userData.layer=k;g.traverse(o=>o.layers.set(k))};
// ─── Свет сквозь стёкла ───
const light=(body)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{to:{value:new THREE.Vector3(0,1,-1)},tone:{value:new THREE.Color()}},vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform vec3 to,tone;varying vec2 p;float between(float x,float a,float b,float s){return smoothstep(a,a+s,x)*smoothstep(b,b-s,x);}void main(){${body}gl_FragColor=vec4(tone*k,1.);}`});
/** Пятна света от стеклянной стены. Для каждой точки пола проверяем, видно ли из неё солнце сквозь стёкла этой стены. Дальше от стены тень стойки мягче. */
const sunlight=windows=>{const half=(BAY/2-GLASS.side).toFixed(3);return light(`float t=p.y/max(-to.z,.05),x=p.x+to.x*t,y=to.y*t,s=.02+.022*t,k=0.;${windows.map(c=>`k+=between(x-(${c.toFixed(3)}),-${half},${half},s);`).join('')}k*=between(y,${GLASS.low.toFixed(2)},${GLASS.high.toFixed(2)},s)*step(.05,-to.z)*exp(-t*.12);`)};
/** Свет от стеклянного потолка. Он мягче, потому что стекло матовое, а на полу видна тень переплёта. */
const skylight=(W,D)=>light(`vec2 q=p+to.xz*${ROOF.toFixed(2)}/max(to.y,.2),e=abs(fract(q/${BAY.toFixed(2)})-.5)*${BAY.toFixed(2)};float k=between(q.x,-${(W/2).toFixed(2)},${(W/2).toFixed(2)},.5)*between(q.y,-${(D/2).toFixed(2)},${(D/2).toFixed(2)},.5)*(.55+.45*smoothstep(0.,.14,${(BAY/2).toFixed(2)}-e.x)*smoothstep(0.,.14,${(BAY/2).toFixed(2)}-e.y))*.45;`);
/** С какого расстояния ворота открываются перед тем, кто идёт, и перед дроном. Дрон быстрее, поэтому перед ним они открываются раньше. Люк замечает дрон и сверху, и снизу. */
const OPENS={walk:2.6,fly:8,above:7};
/** Куда повёрнута стена и где её середина. */
const SIDES={back:({D})=>[0,-D/2,0],front:({D})=>[0,D/2,PI],left:({W})=>[-W/2,0,PI/2],right:({W})=>[W/2,0,-PI/2]};
/** Собирает комнату по плану: W и D — размеры, walls — буквы кусков каждой стены, ware — что на них висит [стена, место, вещь], zones — участки, guides — янтарные линии от ворот, skydoors — люки в крыше, back — дорожки, по которым задачу возвращают. */
export const room=plan=>{const {W,D,walls,ware,zones}=plan,g=new THREE.Group(),sides=[],pad=padPaint(),live=[],rays=[];
 for(const [name,letters] of Object.entries(walls)){const [x,z,turn]=SIDES[name](plan),o=wall(letters),q=o.userData;o.position.set(x,0,z);o.rotation.y=turn;o.add(facade(letters));g.add(o);sides.push([name,o]);for(const [side,at,kind,y=0] of ware)if(side===name){const t=WARE[kind]();t.position.set(at,y,.055);o.add(t);if(t.userData.live)live.push(t.userData.live)}
  if(q.windows.length){const [len,far]=name==='back'||name==='front'?[W,D]:[D,W],m=sunlight(q.windows),spot=new THREE.Mesh(new THREE.PlaneGeometry(len,far).rotateX(-PI/2).translate(0,0,far/2),m);spot.position.set(x,.014,z);spot.rotation.y=turn;spot.renderOrder=1;g.add(spot);rays.push([spot,turn])}}
 const above=new THREE.Mesh(new THREE.PlaneGeometry(W,D).rotateX(-PI/2).translate(0,.013,0),skylight(W,D));above.renderOrder=1;g.add(above);
 const gate=sides.map(([,o])=>o.userData.gate).find(Boolean),door=gate.localToWorld(new THREE.Vector3()),corners=[[-1,-1,0,'back','left'],[1,-1,-PI/2,'back','right'],[1,1,PI,'front','right'],[-1,1,PI/2,'front','left']].map(([a,b,turn,...of])=>{const o=cornerPost();o.add(cornerFin());o.position.set(a*W/2,0,b*D/2);o.rotation.y=turn;g.add(o);return [o,of]});
 const {g:top,lamps,doors}=ceiling(plan),names=zones.map((z,i)=>{const o=floorName(i+1,z,'#fff');g.add(o);return o}),boards=zones.map((z,i)=>{const o=sign(i+1,z.name);o.position.set(z.x+z.w/2,SIGN,z.z+.35);g.add(o);return o});g.add(top,lamps,zoneFrames(zones,pad),...plan.guides.map(p=>taskPath(p)));for(const p of plan.back)g.add(backPath(p));
 // Основание цеха: тёмная плита со светящейся кромкой. Она выступает из-под стен.
 const base=mesh(box(W+2*THICK+.3,.3,D+2*THICK+.3,.03,[0,-.165,0]),paint.shell),rim=mesh(box(W+2*THICK+.33,.02,D+2*THICK+.33,.004,[0,-.09,0]),paint.cold);base.castShadow=rim.castShadow=false;settle(plan,door.z);const town=city();g.add(base,rim,town);
 // Две лампы под потолком освещают стены и верх вещей. Тени от них не считаются.
 const hoods=[-1,1].map(k=>{const o=new THREE.PointLight('#fff',1,0,1.5);o.position.set(k*W*.27,HIGH-.7,.4);g.add(o);return o});
 // Две лампы на улице: одна под козырьком ворот, вторая освещает стену с окнами. Днём и в открытом цехе они погашены.
 const porch=[[-W/2-2.4,3.2,0,'#ffd3a0',16],[0,.9,D/2+3.4,'#a9d6ff',20]].map(([x,y,z,c,k])=>{const o=new THREE.PointLight(c,0,0,1.6);o.position.set(x,y,z);o.userData.k=k;g.add(o);return o});
 porch[0].position.z=door.z;const entry={open:0,live:gate.userData.live},hatches=doors.map((o,i)=>({...plan.skydoors[i],open:0,live:o.userData.live}));
 // Площадка перед воротами снаружи: робот выходит на неё и возвращается.
 {const o=new THREE.Group();o.add(mesh(box(4.8,.3,4.8,.03,[0,-.165,-THICK-2.3]),paint.shell),mesh(box(4.83,.02,4.83,.004,[0,-.09,-THICK-2.3]),paint.cold));const slope=ramp(4.8,-.015,2.2);slope.rotation.y=PI/2;slope.position.set(0,0,-THICK-4.7);o.add(slope);o.position.copy(door);o.rotation.y=gate.parent.rotation.y;g.add(o)}const lid=roof(plan);g.add(lid);
 g.userData={door,
  /** Ворота и люки: насколько каждый открыт, от 0 до 1. У люка есть и место, x и z. */
  entry,hatches,
  /** Вывески этапов как коробки [x0, x1, y0, y1, z0, z1]. */
  signs:boards.map(({position:{x,y,z},userData:{wide,low,high}})=>[x-wide/2,x+wide/2,y+low,y+high,z-.04,z+.04]),solids:town.userData.solids,seats:town.userData.seats,cars:town.userData.cars,things:town.userData.things,
  /** Ставит тему и время суток. view приходит из robot-hours.js. */
  wear:(view,night=0)=>{for(const o of porch)o.intensity=o.userData.k*night;town.userData.set(view.now);pad.color.set(view.pad[0]);pad.opacity=view.pad[1];for(const o of names)o.material.color.set(view.ink);for(const o of hoods){o.intensity=view.hood[0];o.color.set(view.hood[1])}const {now}=view,from=(now.sunAt.y>.02?now.sunAt:now.moonAt).clone(),[tone,k]=now.ray;from.setY(max(from.y,.34));for(const [o,turn] of rays){o.material.uniforms.to.value.copy(from).applyAxisAngle(new THREE.Vector3(0,1,0),-turn);o.material.uniforms.tone.value.set(tone).multiplyScalar(k*view.ray)}
   // Сквозь матовый потолок идёт рассеянный свет неба, поэтому он холоднее солнца.
   above.material.uniforms.to.value.copy(from);above.material.uniforms.tone.value.set(now.land[1]).multiplyScalar(k*view.ray)},
  /** Один кадр: walkers — кто ходит по цеху, eye — откуда смотрит человек. У закрытого цеха (shut) видны все стены и крыша, а открытый показывает, что внутри. */
  live:(t,dt,eye,walkers=[],shut=false)=>{const inside=shut||eye.y<HIGH;lid.visible=shut;for(const [name,o] of sides){const [x,z,turn]=SIDES[name](plan);show(o,shut||(eye.x-x)*Math.sin(turn)+(eye.z-z)*Math.cos(turn)>-.2)}for(const [o,of] of corners)show(o,of.some(n=>!sides.find(([m])=>m===n)[1].userData.layer));show(top,inside);show(lamps,inside);for(const o of boards)o.visible=inside;
   for(const f of live)f(t);
   // Роботы до дороги не доходят, поэтому машинам важен только человек.
   town.userData.live(t,dt,walkers.includes(eye)?[eye]:[])},
  /** Открывает ворота тому, кто к ним подошёл, а дрону ещё и люк. flyer: где летит дрон. Двери слушаются и тогда, когда цех стоит на паузе, поэтому dt здесь настоящее время. */
  doors:(dt,walkers,flyer=null)=>{const near=(p,q,far)=>hypot(p.x-q.x,p.z-q.z)<far,move=(q,on)=>{q.open+=((on?1:0)-q.open)*min(1,dt*3.4);q.live(q.open)};move(entry,walkers.some(w=>near(w,door,OPENS.walk))||!!flyer&&flyer.y<HIGH&&near(flyer,door,OPENS.fly));for(const q of hatches)move(q,!!flyer&&abs(flyer.y-TOP)<OPENS.above&&near(flyer,q,OPENS.above))}};return g};
