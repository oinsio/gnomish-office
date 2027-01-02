// Роботы и робособаки за работой в цехе. Что делать, решает sim.js, а здесь его команды превращаются в движения со страницы роботов.
import * as THREE from 'three';import {Robot} from './robot-live.js';import {Robodog} from './robodog.js';import {MOVES} from './robot-moves.js';import {TRICKS,FAR} from './robodog-moves.js';import {DASH,PACE,clamp,ease as soft} from './robot-pose.js';import {HASTE,ROBOTS} from './robot-crew.js';import {gear,iron} from './robot-gear.js';import {driver,scanner} from './robot-props.js';import {fuse,slim,blend,ease} from './robot-light.js';
const {SPEED,LEAP:{over}}=ROBOTS;
/** Команда цеха: какое движение показать, во сколько раз быстрее, чем на странице роботов, и какую его часть, если нужно не всё. Часть from…to проходит один раз и замирает в конце. steps: он идёт, и ноги переступают в такт тому, как быстро его пропускают. */
const ACTS={idle:{move:'idle'},walk:{move:'walk',rate:SPEED.walk/PACE,steps:true},run:{move:'run',rate:SPEED.run/DASH.pace,steps:true},back:{move:'walk',rate:-SPEED.back/PACE},carry:{move:'carry',rate:SPEED.carry/PACE,steps:true},hoist:{move:'carry',rate:SPEED.hoist/PACE,steps:true},
 grab:{move:'lift',rate:HASTE,from:.05,to:.41},set:{move:'lift',rate:HASTE,from:.54,to:.83},take:{move:'fetch',rate:1.1,from:.01,to:.215},read:{move:'read'},inspect:{move:'scan'},judge:{move:'check'},consult:{move:'rules',rate:1.3},think:{move:'think'},call:{move:'call'},approve:{move:'approve'},refuse:{move:'refuse'},cheer:{move:'cheer'},rest:{move:'charge'},sleep:{move:'charge'}};
/** Робот стоит с кубом в руках. */
const HOLDING={move:'lift',from:.47,to:.47};
/** Сборка куба: сначала отвёртка, потом паяльник, потом плата. Сколько раз подряд повторить каждое движение. */
const CRAFT=[['screw',4],['solder',1],['board',1]].map(([move,times])=>({move,long:MOVES[move].long*times})),SHIFT=CRAFT.reduce((a,q)=>a+q.long,0);
/** Какие предметы робот приносит с собой. Остальные стоят в цехе. */
const CARRIED=['plan','list','rules','joints','board'],TOOLS={driver,scanner,iron};
/** За сколько секунд идущий с кубом считается остановившимся. */
const STILL=.12;
/** Какая доля обычной скорости уже не похожа на ходьбу. */
const HALT=.15;
/** Робособака перелетает ленту. Вперёд её ведёт цех, поэтому из движения убран весь путь, который она пролетает. */
const OVER={long:TRICKS.leap.long,at:u=>{const t=Math.min(u*TRICKS.leap.long,over.ready+over.fly+over.after-.03),p=TRICKS.leap.at(t/TRICKS.leap.long),gone=2*FAR*clamp((t-over.ready)/over.fly),here=([x,y,z])=>[x,y,z-gone];return {...p,spot:[0,0,0],body:here(p.body),feet:Object.fromEntries(Object.entries(p.feet).map(([n,f])=>[n,here(f)]))}}};
const DOG_ACTS={idle:{move:'idle'},walk:{move:'trot',rate:SPEED.cat/PACE,steps:true},run:{move:'trot',rate:SPEED.cat/PACE,steps:true},leap:{move:'over',own:OVER},inspect:{move:'inspect'},approve:{move:'happy'},refuse:{move:'fault'},sleep:{move:'rest'}};
// ─── Лёгкое тело ───
const shapes={};/** Всё тело одной сеткой на том же скелете. Подробное тело видно только вблизи. */
const plain=(kind,{skins,root})=>{const list=Object.values(skins),{geometry,materials}=shapes[kind]??=fuse(list.map(o=>({geometry:slim(o.geometry,.002),material:o.name}))),paint=blend(materials.map(n=>skins[n].material)),o=new THREE.SkinnedMesh(geometry,paint);o.bind(list[0].skeleton,new THREE.Matrix4());o.castShadow=o.receiveShadow=true;o.boundingSphere=list[0].boundingSphere.clone();root.add(o);return o};
/** Общее у робота и робособаки. floor(x, z) говорит, насколько под этим местом приподнято основание капсулы или площадки. */
class Folk{
 root=new THREE.Group();cmd=null;time=0;hung=0;pace=1;
 constructor(p,body,kind,floor){Object.assign(this,{p,body,floor});this.root.add(body.root);this.plain=plain(kind,body.body);this.near(false)}
 /** Показывает подробное тело или лёгкое. */
 near(yes){if(this.close===yes)return;this.close=yes;for(const o of Object.values(this.body.body.skins))o.visible=yes;this.plain.visible=!yes}
 do(cmd){this.cmd=cmd}
 /** Не остановили ли идущего. Доля скорости меняется плавно, чтобы ноги не дёргались. */
 goes(dt){const {p}=this;this.pace+=((p.path.length?p.gait??1:1)-this.pace)*(1-Math.exp(-10*dt));return this.pace>HALT}
 /** Ведёт движение act. На зарядке тело само учитывает высоту основания, а в остальных движениях на него ставит floor. */
 play(act,dt,charging){const {body}=this,{move,from,to,own,steps}=act,rate=(act.rate??1)*(steps?this.pace:1);if(this.act!==act){this.act=act;this.time=0;body.do(move,own);if(from==null)body.t=rate<0?50*body.move.long:0}
  this.time+=dt*rate;const {long}=body.move;if(from!=null)body.t=Math.min(from*long+this.time,to*long)-dt;else body.t+=dt*(rate-1);
  this.hung=clamp(this.hung+(charging?1:-1)*dt/.45);body.root.position.y=this.floor(this.p.x,this.p.z)*(1-soft(this.hung));body.update(dt);if(!this.close)this.plain.material.userData.refresh()}
 carried(){return this.body.carried()}}
export class Worker extends Folk{
 still=0;gears={};
 constructor(p,role,floor){super(p,new Robot({role,finish:'white'}),'robot',floor)}
 update(dt){const {p,cmd,body}=this;this.still=p.carry&&!p.path.length?this.still+dt:0;if(cmd!==this.doing){this.doing=cmd;this.since=0}this.since+=dt;
  let act=ACTS[cmd]??ACTS.idle;const goes=this.goes(dt);if(act.steps&&!goes)act=p.carry?HOLDING:ACTS.idle;if(cmd==='forge'){let t=this.since%SHIFT;act=CRAFT.find(q=>(t-=q.long)<0)??CRAFT[0]}else if(this.still>STILL&&cmd!=='grab'&&cmd!=='set')act=HOLDING;
  const m=MOVES[act.move];if(m.tool&&!body.tools[m.tool])body.give(m.tool,ease(TOOLS[m.tool]()));this.play(act,dt,act.move==='charge');
  const mine=CARRIED.includes(m.gear)&&m.gear;if(mine&&!this.gears[mine])this.root.add(this.gears[mine]=ease(gear(mine)));for(const n in this.gears)this.gears[n].visible=n===mine;if(mine)this.gears[mine].userData.live(body.shown.gear,body.t,body.shown);if(act.move==='scan')body.tools.scanner.userData.beam.material.uniforms.t.value=body.t}
 /** Чем робот подсвечивает куб: плата вспыхивает голубым, а проверенный куб зеленеет. */
 tint(){const {name,t,shown}=this.body,u=t/MOVES.scan.long*2%1;return name==='board'?['#b8f4ff',shown.gear.flash]:name==='scan'?['#4dff9a',clamp((u-.6)*8)*(1-clamp((u-.94)*16))]:['#ffffff',0]}}
export class Helper extends Folk{
 constructor(p,floor){super(p,new Robodog({role:'dog',finish:'white'}),'dog',floor)}
 update(dt){let act=DOG_ACTS[this.cmd]??DOG_ACTS.idle;const goes=this.goes(dt);if(act.steps&&!goes)act=DOG_ACTS.idle;this.play(act,dt,act.move==='rest')}}
