// Долина и горы для дрона: лес, деревня, мельница, земля, озеро, дирижабль и край мира. Какой пейзаж за окном, тот и твёрдый.
import * as THREE from 'three';
import {Space} from './drone-space.js';
import {LIMIT} from './country.js';
import {GROUND} from './outside.js';
import {PAD} from './gnome-pad.js';
const {max,hypot,sin,cos,PI}=Math;
/** Выше дрон не поднимается. Глубже dig земли на карте нет. */
const TOP=62,DIG=-9.13;
/** Крылья мельницы: круг такого радиуса и толщины. Дирижабль: где вдоль него стоят шары, которыми он отталкивает дрон, и их радиус. */
const SAILS={r:3.9,deep:.3},SHIP={at:[[-4.2,0],[0,0],[4.2,0],[0,-3.4]],r:2.5};
/** Насколько земля может подойти к середине дрона и сколько точек вокруг него проверяются. */
const CLEAR=.3,LOOKS=8;
const centre=new THREE.Vector3(),axis=new THREE.Vector3(),from=new THREE.Vector3();
export class Vale extends Space{
 mid={x:0,z:0};top=TOP;
 /** out: улица, country: земля под ногами посетителя. */
 constructor(out,country,hall){const far=LIMIT*out.stretch+2.13;super({x:[-far,far],y:[DIG,TOP+5],z:[-far,far]},hall);Object.assign(this,{out,country,edge:LIMIT*out.stretch});
  const {mesh,bare}=out.shown;mesh.updateWorldMatrix(true,false);this.faces(mesh,bare);
  // У двора и сурков для карты хватает столбиков, которые обходит посетитель: трава и цветы дрону не мешают.
  const standsUp=({top})=>top>PAD.high;for(const {x,z,r,top} of [...out.around.solids,...out.marmots.g.visible?out.marmots.solids:[]].filter(standsUp))this.block([x-r,x+r,GROUND,GROUND+top,z-r,z+r])}
 beyond(x,z){return hypot(x,z)-this.edge}
 /** Самая высокая точка земли, воды или пола в круге радиуса r. */
 ground(x,z,r=0){if(this.hall.raised(x,z))return 0;const {country}=this;let high=max(country.level,country.height(x,z));if(r)for(let i=0;i<LOOKS;i++){const a=i/LOOKS*2*PI;high=max(high,country.height(x+sin(a)*r,z+cos(a)*r))}return high}
 roof(x,z,r=0){return max(super.roof(x,z,r),this.country.height(x,z))}
 blocked(x,y,z,r){return super.blocked(x,y,z,r)||!this.hall.raised(x,z)&&this.country.height(x,z)>y-CLEAR||this.milled(x,y,z,r)}
 /** Задевает ли дрон круг, в котором крутятся крылья мельницы. */
 milled(x,y,z,r){const {sails,stretch:k}=this.out;sails.getWorldPosition(centre);sails.getWorldDirection(axis);from.set(x,y,z).sub(centre);const off=from.dot(axis);return Math.abs(off)<SAILS.deep*k+r&&from.addScaledVector(axis,-off).length()<SAILS.r*k+r}
 /** Дирижабль и жители цеха. */
 movers(p){const {ship,stretch:k}=this.out;return [...SHIP.at.map(([x,y])=>[...ship.localToWorld(centre.set(x,y,0)),SHIP.r*k]),...this.hall.movers(p)]}
}
