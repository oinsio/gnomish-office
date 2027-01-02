// Деревня гномов: где стоят дома, как между ними идут улицы и куда смотрит каждая дверь. Главная улица продолжает дорожку от цеха, поэтому гном доходит по ней до любого дома.
import * as THREE from 'three';
import {dice,mix} from './soft.js';import {VILLAGE} from './land.js';import {cone,cube,shade,tinted,tube} from './facets.js';

const {PI,sin,cos,abs,atan2,hypot,floor}=Math,TURN=2*PI,MANY=13,STEP=.5;
/** Во сколько раз крыша шире стен. */
const EAVES=1.42;
const ROOFS=['#b5452f','#c26a2c','#2f7d7a','#7a4f9a','#a8622a'],WALLS=['#f0e0bf','#e8d2a8','#f3e8d2'];
/** Линия через точки пейзажа [x, z] и её точки через каждые step. */
export const lineOf=(points,y=0)=>new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,y,z)));
export const spaced=(line,step)=>line.getSpacedPoints(Math.ceil(line.getLength()/step));
/** Улицы между домами. Первая главная: к её началу приходит дорожка от цеха. Вторая ведёт к домам на дальнем краю, третья к дому за большим домом. Точки отсчитаны от середины деревни. */
export const STREETS=[[[-22,-26],[-14,-12.5],[-11.5,-5],[-7,-.6],[0,.3],[7,.6],[12.3,1]],[[-11.8,-6],[-15,-.5],[-15.3,5],[-13,10.5],[-8,12.3],[-2,12.6]],[[1,.3],[1.8,-5],[1.8,-11.5]]].map(s=>s.map(([x,z])=>[VILLAGE.x+x,VILLAGE.z+z]));
const near=(list,x,z)=>list.reduce((a,p)=>hypot(p.x-x,p.z-z)<hypot(a.x-x,a.z-z)?p:a),cobbles=STREETS.flatMap(s=>spaced(lineOf(s),STEP));
/** Дома. Середина деревни свободна, потому что по ней идёт главная улица. Дверь смотрит на ближайшую улицу. Первый дом больше остальных. */
export const HOMES=(()=>{const r=dice(5),spots=[];while(spots.length<MANY){const a=r()*TURN,d=r()**.6*VILLAGE.r*.86,x=VILLAGE.x+cos(a)*d,z=VILLAGE.z+sin(a)*d;if(spots.every(([p,q])=>hypot(p-x,q-z)>8.2)&&abs(z-VILLAGE.z)>3.4)spots.push([x,z])}
 return spots.map(([x,z],i)=>{const big=i?1:1.5,w=mix(1.9,2.7,r())*big,h=mix(2,2.9,r())*big,roof=ROOFS[floor(r()*5)],wall=WALLS[floor(r()*3)],street=near(cobbles,x,z);return {x,z,big,w,h,roof,wall,turn:atan2(street.x-x,street.z-z)+mix(-.2,.2,r())}})})();
/** Тропинки от улицы к каждой двери. */
export const TRAILS=HOMES.map(({x,z,w,turn})=>{const door=[x+sin(turn)*w,z+cos(turn)*w],street=near(cobbles,...door);return [[street.x,street.z],door]});
const trodden=[...cobbles,...TRAILS.flatMap(t=>spaced(lineOf(t),STEP))];
/** Свободно ли место: до домов и улиц не меньше gap. */
export const vacant=(x,z,gap)=>HOMES.every(h=>hypot(h.x-x,h.z-z)>h.w*EAVES+gap)&&trodden.every(p=>hypot(p.x-x,p.z-z)>gap);
/** Домик гномов: круглые стены, высокая шапка крыши, труба и окна, которые вечером светятся. Дверь смотрит вдоль z. */
export const house=({w,h,big,roof,wall})=>{const n=10,out=[tinted(tube(w*.94,w,h,n),wall),tinted(tube(w*1.02,w*1.06,h*.16,n),'#8f7f78'),tinted(cone(w*EAVES,w*1.75,n,h*.93),roof),tinted(cone(w*.62,w*.95,n,h*.93+w*.98),shade(roof,1.18)),tinted(tube(.2*big,.24*big,w*1.2,6).translate(w*.72,h+w*.35,0),'#6b5a58'),tinted(cube(.9*big,1.5*big,.3,0,0,w*1.08-.15),'#7a4a2a')];
 for(let i=1;i<5;i++)out.push(tinted(cube(.62*big,.72*big,.2,0,h*.4,w*.95).rotateY(i*TURN/5),'#6f5a3c',1));return out};
