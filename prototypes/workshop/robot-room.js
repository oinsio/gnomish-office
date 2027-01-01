// Комната цеха роботов: четыре стены, углы, потолок, участки этапов, дорожки и всё, что висит на стенах. Её размер и стены задаёт план, поэтому она годится для цеха любой величины.
import * as THREE from 'three';import {mesh,box} from './robot-props.js';import {HIGH,THICK,BAY,GLASS,GATE,wall,cornerPost} from './robot-walls.js';import {zoneFrames,padPaint,floorName,taskPath,backPath} from './robot-floor.js';import {ceiling,sign,crane} from './robot-ceiling.js';import {clock,shield,scheme,cables} from './robot-wallware.js';import {paint} from './robot-hours.js';import {skyline} from './robot-skyline.js';
const {PI,hypot,max,min}=Math,WARE={utc:()=>clock('utc'),here:()=>clock('here'),shield,scheme,cables:()=>cables(BAY)};
/** Слой, который видит только отражение на полу. Туда уходит стена, которая загораживает цех, и потолок, когда на цех смотрят сверху. */
const MIRROR=1,show=(g,on)=>{const k=on?0:MIRROR;if(g.userData.layer===k)return;g.userData.layer=k;g.traverse(o=>o.layers.set(k))};
// ─── Свет из окон ───
/** Пятна света на полу. Для каждой точки пола проверяем, видно ли из неё солнце сквозь окна этой стены. */
const sunlight=(windows,length)=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{to:{value:new THREE.Vector3(0,1,-1)},tone:{value:new THREE.Color()}},vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform vec3 to,tone;varying vec2 p;float bar(float a,float b,float s){return smoothstep(0.,s,abs(a)-b);}void main(){float t=p.y/max(-to.z,.05),x=p.x+to.x*t,y=to.y*t,s=.03+.022*t,k=0.;${windows.map(c=>`{float u=x-(${c.toFixed(3)});k+=smoothstep(${(BAY/2-GLASS.side).toFixed(2)},${(BAY/2-GLASS.side).toFixed(2)}-s,abs(u))*bar(abs(u)-${((BAY/2-GLASS.side)/3).toFixed(3)},.03,s);}`).join('')}
 k*=smoothstep(${GLASS.low.toFixed(2)},${GLASS.low.toFixed(2)}+s,y)*smoothstep(${GLASS.high.toFixed(2)},${GLASS.high.toFixed(2)}-s,y)*bar(y-1.42,.03,s)*bar(y-3.42,.03,s)*step(.05,-to.z)*exp(-t*.12);gl_FragColor=vec4(tone*k,1.);}`});
/** Куда повёрнута стена и где её середина. */
const SIDES={back:({D})=>[0,-D/2,0],front:({D})=>[0,D/2,PI],left:({W})=>[-W/2,0,PI/2],right:({W})=>[W/2,0,-PI/2]};
/** Собирает комнату по плану: W и D — размеры, walls — буквы кусков каждой стены, ware — что на них висит [стена, место, вещь], zones — участки, task и back — дорожки. */
export const room=plan=>{const {W,D,walls,ware,zones}=plan,g=new THREE.Group(),sides=[],pad=padPaint(),live=[],rays=[];
 for(const [name,letters] of Object.entries(walls)){const [x,z,turn]=SIDES[name](plan),o=wall(letters),q=o.userData;o.position.set(x,0,z);o.rotation.y=turn;g.add(o);sides.push([name,o]);for(const [side,at,kind,y=0] of ware)if(side===name){const t=WARE[kind]();t.position.set(at,y,.055);o.add(t);if(t.userData.live)live.push(t.userData.live)}
  if(q.windows.length){const [len,far]=name==='back'||name==='front'?[W,D]:[D,W],m=sunlight(q.windows,len),spot=new THREE.Mesh(new THREE.PlaneGeometry(len,far).rotateX(-PI/2).translate(0,0,far/2),m);spot.position.set(x,.014,z);spot.rotation.y=turn;spot.renderOrder=1;g.add(spot);rays.push([spot,turn])}}
 const gate=sides.map(([,o])=>o.userData.gate).find(Boolean),corners=[[-1,-1,0,'back','left'],[1,-1,-PI/2,'back','right'],[1,1,PI,'front','right'],[-1,1,PI/2,'front','left']].map(([a,b,turn,...of])=>{const o=cornerPost();o.position.set(a*W/2,0,b*D/2);o.rotation.y=turn;g.add(o);return [o,of]});
 const {g:top,lamps}=ceiling(plan),lift=crane(plan),names=zones.map((z,i)=>{const o=floorName(i+1,z,'#fff');g.add(o);return o}),boards=zones.map((z,i)=>{const o=sign(i+1,z.name);o.position.set(z.x+z.w/2,3.6,z.z+.35);g.add(o);return o});g.add(top,lamps,lift,zoneFrames(zones,pad),taskPath(plan.task));for(const p of plan.back)g.add(backPath(p));
 // Основание цеха: тёмная плита со светящейся кромкой. Она выступает из-под стен.
 const base=mesh(box(W+2*THICK+.3,.3,D+2*THICK+.3,.03,[0,-.165,0]),paint.shell),rim=mesh(box(W+2*THICK+.33,.02,D+2*THICK+.33,.004,[0,-.09,0]),paint.cold);base.castShadow=rim.castShadow=false;const city=skyline();g.add(base,rim,city);
 // Две лампы под потолком освещают стены и верх вещей. Тени от них не считаются.
 const hoods=[-1,1].map(k=>{const o=new THREE.PointLight('#fff',1,0,1.5);o.position.set(k*W*.27,HIGH-.7,.4);g.add(o);return o});
 const door=gate&&gate.localToWorld(new THREE.Vector3());let open=0;
 // Площадка перед воротами снаружи: робот выходит на неё и возвращается.
 if(gate){const o=new THREE.Group();o.add(mesh(box(4.8,.3,4.8,.03,[0,-.165,-THICK-2.3]),paint.shell),mesh(box(4.83,.02,4.83,.004,[0,-.09,-THICK-2.3]),paint.cold));o.position.copy(door);o.rotation.y=gate.parent.rotation.y;g.add(o)}
 g.userData={door,
  /** Ставит тему и время суток. view приходит из robot-hours.js. */
  wear:view=>{city.userData.set(view.now);pad.color.set(view.pad[0]);pad.opacity=view.pad[1];for(const o of names)o.material.color.set(view.ink);for(const o of hoods){o.intensity=view.hood[0];o.color.set(view.hood[1])}const {now}=view,light=now.sunAt.y>.02?now.sunAt:now.moonAt,[tone,k]=now.ray;for(const [o,turn] of rays){const d=light.clone().setY(max(light.y,.34)).applyAxisAngle(new THREE.Vector3(0,1,0),-turn);o.material.uniforms.to.value.copy(d);o.material.uniforms.tone.value.set(tone).multiplyScalar(k*view.ray)}},
  /** Один кадр: walkers — кто ходит по цеху, eye — откуда смотрит человек. */
  live:(t,dt,eye,walkers=[])=>{const inside=eye.y<HIGH;for(const [name,o] of sides){const [x,z,turn]=SIDES[name](plan);show(o,(eye.x-x)*Math.sin(turn)+(eye.z-z)*Math.cos(turn)>-.2)}for(const [o,of] of corners)show(o,of.some(n=>!sides.find(([m])=>m===n)[1].userData.layer));show(top,inside);show(lamps,inside);for(const o of boards)o.visible=inside;
   if(gate){const near=walkers.some(w=>hypot(w.x-door.x,w.z-door.z)<2.6);open+=((near?1:0)-open)*min(1,dt*3.4);gate.userData.live(open)}for(const f of live)f(t);lift.userData.live(t)}};return g};
