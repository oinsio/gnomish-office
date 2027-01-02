// Робот на своём месте: он сам, его куб, стол, предметы для работы, знак причины и карточки с вариантами.
import * as THREE from 'three';import {Robot} from './robot-live.js';import {MOVES} from './robot-moves.js';import {DESK} from './robot-pose.js';import {gear,iron} from './robot-gear.js';import {POD_LIGHT} from './robot-pod.js';import {desk as pillar,driver,scanner,cards} from './robot-props.js';import {cube,blank} from './robot-cube.js';import {robotSign} from './robot-signs.js';import {workplace} from './robot-desk.js';
/** Почему робот зовёт человека. */
export const SIGNS={escalation:'Эскалация',infra:'Сбой',checkpoint:'Контрольная точка'};
/** Где стоит куб: на столе перед роботом, на тумбе сбоку или нигде. */
export const seatOf=m=>m.table??(m.cube==='desk'||m.cube==='side'?m.cube:null);
/** За каким столом идёт работа. У каждой работы свой стол, но человек может выбрать другой. Пресс помещается только на столе для кода. */
export const deskOf=(m,chosen='auto')=>!m.desk?null:chosen==='auto'||m.gear==='press'?m.desk:chosen;
const local=new THREE.Matrix4(),one=new THREE.Vector3(),up=DESK.top+DESK.cube/2;
export class Post{
 constructor(look,number){this.look=look;this.place=new THREE.Group();this.a=new Robot(look);this.box=cube(number);this.box.userData.off=blank();this.box.add(this.box.userData.off);this.table=pillar();this.table.position.set(DESK.side[0],0,DESK.side[1]);this.ask=new THREE.Group();for(const kind in SIGNS){const sign=robotSign(kind);sign.name=kind;this.ask.add(sign)}this.options=cards();this.gear={};this.desks={};this.a.give('driver',driver());this.a.give('scanner',scanner());this.a.give('iron',iron());this.place.add(this.a.root,this.table,this.box,this.ask,this.options)}
 dress(look){this.look=look;this.a.dress(look)}
 /** Красит куб. Погасший куб без номера лежит внутри обычного и заменяет его. */
 paint(color){const off=color==='off';for(const o of this.box.children)o.visible=(o===this.box.userData.off)===off;if(!off)this.box.userData.paint(color)}
 /** Ставит робота за работу name. desk — за какой стол, things — какие на нём вещи, sign — какой знак висит над кубом. */
 do(name,{desk,things,sign}={}){const m=MOVES[name],{gear:kit,box}=this,at=seatOf(m),[x,z]=at==='side'?DESK.side:[0,DESK.reach],kind=deskOf(m,desk),key=kind&&`${kind} ${things}`;this.a.desk=kind;this.a.do(name);
  if(m.gear&&!kit[m.gear])this.place.add(kit[m.gear]=gear(m.gear,POD_LIGHT[this.look.role]));for(const n in kit)kit[n].visible=n===m.gear;
  if(key&&!this.desks[key])this.place.add(this.desks[key]=workplace(kind,things));for(const n in this.desks)this.desks[n].visible=n===key;this.desk=this.desks[key];this.desk?.userData.ready({cube:!!m.cube,press:m.gear==='press',iron:m.tool==='iron',scan:name==='scan'});
  this.table.visible=this.ask.visible=at==='side';this.options.visible=!!m.cards;box.visible=!!m.cube;box.scale.setScalar(1);for(const o of this.ask.children)o.visible=o.name===sign;if(at){box.position.set(x,up,z);box.quaternion.identity()}this.ask.position.set(x,DESK.top+DESK.cube,z);box.userData.tint('#ffffff',0)}
 /** Один кадр. eye — откуда смотрит человек: знак поворачивается к нему. */
 update(dt,eye){const {a,box}=this,m=a.move;a.update(dt);this.place.updateMatrixWorld(true);const now=a.shown;
  if(m.cube==='hands'||m.cube==='hold'){local.copy(this.place.matrixWorld).invert().multiply(a.carried());local.decompose(box.position,box.quaternion,one);box.scale.setScalar(Math.max(.001,now.hold.size??1))}
  if(m.gear){this.gear[m.gear].userData.live(now.gear,a.t,now);if(a.name==='board')box.userData.tint('#b8f4ff',now.gear.flash)}
  this.desk?.userData.live(a.t,a.t/m.long%1);if(this.ask.visible)for(const sign of this.ask.children)sign.userData.live(dt,eye);if(this.options.visible)this.options.userData.pick(now.picked??0,a.t);
  // Пока луч идёт по кубу, куб зеленеет, а потом свет возвращается.
  if(a.name==='scan'){const u=a.t/m.long*2%1;a.tools.scanner.userData.beam.material.uniforms.t.value=a.t;box.userData.tint('#4dff9a',Math.max(0,Math.min(1,(u-.6)*8))*(1-Math.max(0,(u-.94)*16)))}}}
