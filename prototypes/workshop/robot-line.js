// Лента в работе: два ряда, горка между ними и кольцо сканера. Кубы едут друг за другом, роботы снимают их и ставят обратно, под горкой ходит робот, а робособака прыгает через ленту.
// Всё повторяется с одним и тем же шагом, пока длится движение «Берёт и ставит куб», поэтому кубы, роботы и собака никогда не расходятся.
import * as THREE from 'three';import {track} from './track.js';import {beltway,gate,stand} from './robot-belt.js';import {BELT,DESK,PACE,clamp,ease,mix} from './robot-pose.js';import {MOVES} from './robot-moves.js';import {TRICKS} from './robodog-moves.js';import {Robot} from './robot-live.js';import {Robodog} from './robodog.js';import {cube,blank,CUBE_LIGHT} from './robot-cube.js';import {halo} from './robot-steel.js';
const {PI,min,abs,sin,cos}=Math,UP=new THREE.Vector3(0,1,0),EDGE=3.3;
/** Куб едет от задней стены вперёд: слева направо по дальнему ряду, через горку и справа налево по ближнему. */
const WAY=track([{z:-5.2,from:-4.1,to:EDGE},{z:2.1,from:EDGE,to:-4.1}],BELT);
/** Где стоит робот, где кольцо и где прыгает собака: место по X и номер ряда. */
const STOPS=[[.1,0],[-2.2,1]],GATE=[.35,1],LEAP=[1.75,1],at=([x,r])=>WAY.along(x,r);
// ─── Расписание ───
/** Скорость ленты и разгон, мерки в секунду. */
const SPEED=1.15,RUSH=1.5,BEAT=MOVES.lift.long;
/** Когда куб стоит у робота, в долях его движения: робот уже тянется к нему и ещё не убрал руки. HELD: пока куб в руках. */
const STAY=[.1,.81],HELD=[.26,.68];
const lasts=d=>d/SPEED+SPEED/RUSH,passed=(t,d)=>{const up=SPEED/RUSH,all=lasts(d);t=clamp(t,0,all);return t<up?RUSH*t*t/2:t>all-up?d-RUSH*(all-t)**2/2:SPEED*(t-up/2)};
/** Отрезки пути с остановками: когда куб трогается и сколько ему ехать. */
const RIDES=(()=>{const s=[.1,...STOPS.map(at),WAY.length-.1];let t=0;return s.slice(1).map((to,i)=>{const from=s[i],ride={from,to,start:t,end:t+lasts(to-from)};t=ride.end+(STAY[1]-STAY[0])*BEAT;return ride})})(),LIFE=RIDES.at(-1).end,COUNT=Math.ceil(LIFE/BEAT);
/** Где куб через t секунд после появления. stop: у какого робота он стоит, u: доля движения этого робота, calm: насколько куб опустился, чтобы робот его взял. */
const where=t=>{const i=RIDES.findLastIndex(r=>t>=r.start),{from,to,start,end}=RIDES[i];return {s:from+passed(t-start,to-from),stop:t>end&&i<STOPS.length?i:null,u:(t-end)/BEAT+STAY[0],calm:t>end?min(1,(t-end)/.35):i?1-min(1,(t-start)/.35):0}};
/** Куда смотрит верх куба: наклон считается по ленте чуть впереди и чуть позади него, поэтому на горке куб наклоняется плавно. */
const lean=s=>{const a=WAY.at(s-.3),b=WAY.at(s+.3),z=b.z-a.z,y=b.y-a.y;return new THREE.Vector3(0,abs(z)+1e-6,-y*Math.sign(z)).normalize()};
/** Когда куб проезжает место s. */
const when=s=>{let lo=0,hi=LIFE;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(where(m).s<s)lo=m;else hi=m}return lo};
// ─── Кто ходит под горкой ───
/** Овал по проходу: два прямых отрезка и два полукруга. Под горкой робот идёт по середине, чтобы не задеть опоры плечами. */
const HILL=WAY.bridges[0],OVAL={x0:-2.9,x1:4.9,r:.42,z:(HILL.from+HILL.to)/2},lane=(x,k)=>OVAL.z+k*(OVAL.r-.36*ease(1.5-abs(x-HILL.x)/.9)),stroll=d=>{const {x0,x1,r,z}=OVAL,l=x1-x0,turn=PI*r,q=d%(2*(l+turn));if(q<l)return [x0+q,lane(x0+q,1)];if(q<l+turn){const a=(q-l)/r;return [x1+r*sin(a),z+r*cos(a)]}if(q<2*l+turn){const x=x1-(q-l-turn);return [x,lane(x,-1)]}const a=(q-2*l-turn)/r;return [x0-r*sin(a),z-r*cos(a)]};
/** Вся сцена. dress переодевает роботов, paint красит кубы, live показывает один кадр. */
export const line=dressed=>{const g=new THREE.Group(),belt=beltway(WAY,[at(GATE)]),ring=stand(gate(),WAY,at(GATE)),CAST=['worker','judge'],crew=CAST.map((role,i)=>{const robot=new Robot(dressed(role)),[x,r]=STOPS[i];robot.do('lift');robot.root.position.set(x,0,WAY.rows[r].z-DESK.reach);return robot}),walker=new Robot(dressed('arbiter')),dog=new Robodog(dressed('dog')),yard=new THREE.Group();
 walker.do('walk');dog.do('leap');yard.add(dog.body.root);yard.position.set(LEAP[0],0,WAY.rows[LEAP[1]].z);g.add(belt,ring,...crew.map(r=>r.root),walker.root,yard);
 const boxes=Array.from({length:COUNT},(_,i)=>{const box=cube('0'+(i+1)),spot=halo(.62,.62,0,0,'#ffffff');box.userData.off=blank();box.add(box.userData.off);g.add(box,spot);return {box,spot}});
 let t=BEAT*COUNT,tint='#ffffff',lit=true;const pass=at(GATE),jump=when(at(LEAP)),local=new THREE.Matrix4(),one=new THREE.Vector3(),up=new THREE.Vector3();
 /** Ставит движение на нужный миг, а не прибавляет время: так оно не отстаёт от кубов. */
 const keep=(who,time,dt)=>{who.t=time-dt;who.update(dt)};
 g.userData={dress:dressed=>{crew.forEach((r,i)=>r.dress(dressed(CAST[i])));walker.dress(dressed('arbiter'));dog.dress(dressed('dog'))},
  paint:color=>{lit=color!=='off';for(const {box,spot} of boxes){for(const o of box.children)o.visible=(o===box.userData.off)!==lit;if(lit){tint=CUBE_LIGHT[color];box.userData.paint(color);spot.material.color.set(tint)}}},
  live:dt=>{t+=dt;crew.forEach((robot,i)=>keep(robot,t-RIDES[i].end+STAY[0]*BEAT,dt));keep(dog,t-jump+TRICKS.leap.long*.37,dt);walker.update(dt);{const d=t*PACE,[x,z]=stroll(d),[x2,z2]=stroll(d+.12);walker.root.position.set(x,0,z);walker.root.rotation.y=Math.atan2(x2-x,z2-z)}g.updateMatrixWorld(true);
   const glow=[];let scan=0,ok=0;boxes.forEach(({box,spot},i)=>{const life=(t-i*BEAT)%(COUNT*BEAT),{s,stop,u,calm}=where(life),held=stop!==null&&u>HELD[0]&&u<HELD[1],here=life<LIFE,q=WAY.at(s),size=ease(min(s,WAY.length-s)/.35),d=s-pass,green=ease((d-.1)/.25)*(1-ease((d-1.5)/.8));box.visible=here;spot.visible=here&&!held&&lit;if(!here)return;
    if(held){local.copy(crew[stop].carried());local.decompose(box.position,box.quaternion,one)}
    else{const y=DESK.cube/2+mix(BELT.hover,DESK.top-BELT.low,ease(calm));up.copy(lean(s));box.quaternion.setFromUnitVectors(UP,up);box.position.set(q.x,q.y,q.z).addScaledVector(up,y);spot.position.set(q.x,q.y,q.z).addScaledVector(up,.002);spot.quaternion.copy(box.quaternion)}
    box.scale.setScalar(.001+.999*size);spot.scale.setScalar(.001+size);box.userData.tint('#3dff7c',lit?green:0);if(lit&&!held)glow.push([s,size]);scan+=ease((d+1)/.35)*(1-ease((d-.25)/.3));ok+=green});
   belt.userData.live(glow,tint);ring.userData.live(min(1,scan),min(1,ok),dt)}};return g};
