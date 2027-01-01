// Сцена «Комната»: цех роботов с тремя этапами. Работники заняты делом, роборука перекладывает куб, а один робот ходит с кубом по янтарной дорожке и проходит в ворота.
import * as THREE from 'three';import {Post} from './robot-post.js';import {Robodog} from './robodog.js';import {PACE} from './robot-pose.js';import {rounded} from './robot-parts.js';import {room} from './robot-room.js';import {arm} from './robot-arm.js';import {dress,outdoors} from './robot-hours.js';import {BAY} from './robot-walls.js';import {bulk} from './robot-facade.js';import {GROUND} from './city-light.js';import {drone,FEET} from './drone.js';import {pad,PAD} from './drone-pad.js';import {Space} from './drone-space.js';import {Flight} from './drone-flight.js';
const W=7*BAY,D=5*BAY,{hypot,atan2,PI}=Math;
/** Участки этапов. */
const ZONES=[['Спецификация',-6.35],['Код',-1.55],['Проверка',3.25]].map(([name,x])=>({name,x,z:-2.55,w:4.3,d:4.1}));
const LANE=3.3,mid=z=>z.x+z.w/2;
/** План комнаты. Буквы стен читаются слева направо, если стоять внутри лицом к стене. */
const PLAN={W,D,zones:ZONES,walls:{back:'dwwswwv',left:'Gswv',right:'vwwsd',front:'swwswws'},ware:[['back',-.52,'utc'],['back',.52,'here'],['back',3*BAY,'shield'],['right',BAY,'scheme'],['left',.0,'shield']],
 task:[[-W/2-1.2,LANE],[7.9,LANE],[7.9,-1.2]],back:[[[mid(ZONES[2])-.5,ZONES[2].z+4.2],[mid(ZONES[2])-.5,2.35],[mid(ZONES[1])+.5,2.35],[mid(ZONES[1])+.5,ZONES[1].z+4.2]]]};
/** Кто за каким столом и чем занят. */
const CREW=[['worker','read',0],['worker','solder',1],['judge','scan',2]];
/** Круг, по которому ходит робот с кубом: в ворота, вдоль дорожки и обратно. */
const LOOP=(()=>{const p=rounded([[-W/2-3.4,LANE],[6.6,LANE],[6.6,LANE+1.75],[-W/2-3.4,LANE+1.75]],.87,10),out=[];let s=0;p.forEach((q,i)=>{out.push([...q,s]);const n=p[(i+1)%p.length];s+=hypot(n[0]-q[0],n[1]-q[1])});return {p:out,long:s}})();
const spot=s=>{const {p,long}=LOOP,q=((s%long)+long)%long,i=p.findLastIndex(v=>v[2]<=q),a=p[i],b=p[(i+1)%p.length],l=(b[2]||long)-a[2],k=l?(q-a[2])/l:0;return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]};
/** Ставит идущего на круг: он смотрит туда, где будет через шаг. */
const walk=(place,s)=>{const [x,z]=spot(s),[a,b]=spot(s+.3);place.position.set(x,0,z);place.rotation.y=atan2(a-x,b-z)};
/** Насколько человек далеко от стен цеха. */
export const away=({x,y,z})=>hypot(Math.max(0,Math.abs(x)-W/2),Math.max(0,Math.abs(z)-D/2),Math.max(0,y-5));
/** Дальше этого роботов за столами сквозь окна уже не разглядеть. */
const BLUR=55;
/** Вся сцена. wear меняет тему и время суток и отдаёт вид для подиума. shut закрывает цех крышей и стенами, чтобы смотреть на него с улицы. */
export const hall=(dressed,theme,hour)=>{const g=new THREE.Group(),shop=room(PLAN),posts=CREW.map(([role,work,i],n)=>{const p=new Post(dressed(role),'0'+(n+2));p.do(work,{things:'screens'});p.place.position.set(mid(ZONES[i])-.1,0,-1.45);g.add(p.place);return [p,role]}),carrier=new Post(dressed('worker'),'07'),dog=new Robodog(dressed('dog')),yellow=arm();carrier.do('carry');dog.do('trot');yellow.position.set(6.85,0,-4.05);yellow.rotation.y=-.35;const spot=pad(),craft=drone(dressed('worker'));craft.rotation.order='YXZ';craft.position.set(PAD.x,PAD.y+FEET,PAD.z);craft.rotation.y=PAD.yaw;for(const o of [spot,craft])o.traverse(q=>{q.castShadow=q.receiveShadow=false;q.layers.set(2)});let flight=null;g.add(shop,carrier.place,dog.root,yellow,spot,craft);let t=0,gone=6.5;
 g.userData={wear:(theme,hour,shut=false)=>{const v=dress(theme,hour);g.userData.shut=shut;shop.userData.wear(v,shut?v.now.lights:0);return {...shut?outdoors(v):v,hall:[W/2,D/2]}},dress:dressed=>{for(const [p,role] of posts)p.dress(dressed(role));carrier.dress(dressed('worker'));craft.userData.dress(dressed('worker'));dog.dress(dressed('dog'))},paint:color=>{for(const p of [carrier,...posts.map(([p])=>p)])p.paint(color)},
  craft,
  /** Полёт дрона. Карта препятствий собирается, когда человек в первый раз берётся за управление. */
  flight:()=>flight??=new Flight(new Space(g,[...bulk(PLAN,shop.userData.door),[PAD.x+1.7,PAD.x+2.02,GROUND,GROUND+1.5,PAD.z-.17,PAD.z+.17]],shop.userData.things),{...PAD,y:PAD.y+FEET}),
  live:(dt,eye,want)=>{t+=dt;if(flight){const {p,lean}=flight;flight.update(dt,want);craft.position.copy(p);craft.rotation.set(lean.pitch,flight.yaw,lean.roll)}craft.userData.live(dt,{spin:flight?.spin??0,tilt:craft.userData.tilt??0});spot.userData.live(t,flight?.charge??1,!flight?.flying);gone+=PACE*dt;walk(carrier.place,gone);walk(dog.root,gone-1.7);const seen=away(eye)<BLUR;yellow.visible=seen;for(const [p] of posts){p.place.visible=seen;if(seen)p.update(dt,eye)}carrier.update(dt,eye);dog.update(dt);yellow.userData.live(t);shop.userData.live(t,dt,eye,[carrier.place.position,dog.root.position],g.userData.shut)}};return g};
