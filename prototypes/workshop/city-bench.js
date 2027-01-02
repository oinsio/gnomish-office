// Скамейка в стиле роботов: три белых сиденья с тёмными накладками, боковины с шарнирами и две ножки, как у экрана задач. Между сиденьями идут линии света.
import * as THREE from 'three';import {put as place,turn as lathe,rounded} from './robot-parts.js';import {front} from './robot-form.js';import {box} from './robot-props.js';import {SKIN,GROUND} from './city-light.js';
const {PI,hypot}=Math,BOTH=[1,-1],SHELL={color:'#e3e8ec'},DARK={color:'#2b333d'},PAD={color:'#4a5663'},STEEL={color:'#98a3ad'},BLUE={color:'#4f7fc9'},LED={color:'#7fdcff',style:SKIN.light,glow:.9};
/** Сколько места скамейка занимает на земле и на какой высоте сиденье. */
export const BENCH={w:2.4,d:.66,top:.47};
/** Изгиб скамейки, если смотреть на неё сбоку: [вперёд, вверх]. Сиденье чуть наклонено назад и опускается к переднему краю, спинка поддерживает поясницу и отклоняется у плеч. */
const CURVE=new THREE.SplineCurve([[.33,.405],[.24,.445],[.08,.45],[-.08,.435],[-.2,.44],[-.275,.52],[-.3,.66],[-.335,.8],[-.395,.95]].map(q=>new THREE.Vector2(...q)));
/** Часть изгиба от доли a до доли b: n отрезков. Каждая точка сдвинута наружу на up, то есть к человеку. */
const along=(a,b,n,up=0)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n,p=CURVE.getPointAt(t),d=CURVE.getTangentAt(t);return [p.x+d.y*up,p.y-d.x*up]});
/** Лента толщиной t вдоль точек. Ширина её вдоль скамейки — w, середина стоит на x. */
const ribbon=(points,t,w,x)=>{const edge=s=>points.map(([y,z],i)=>{const [a,b]=points[Math.max(0,i-1)],[c,d]=points[Math.min(points.length-1,i+1)],l=hypot(c-a,d-b);return [y-(d-b)/l*t/2*s,z+(c-a)/l*t/2*s]}),shape=new THREE.Shape([...edge(1),...edge(-1).reverse()].map(q=>new THREE.Vector2(...q)));return new THREE.ExtrudeGeometry(shape,{depth:w,bevelEnabled:false}).translate(0,0,-w/2).rotateY(-PI/2).translate(x,0,0)};
/** Лист толщиной t, вырезанный по виду сбоку. */
const side=(points,t,x,bevel=.006)=>front(points,t,-t/2,{bevel,soft:1}).rotateY(-PI/2).translate(x,0,0);
/** Сиденья: середины и ширина. Накладки лежат на них полосами: [начало, конец] в долях изгиба. */
const SEATS=[-.76,0,.76],WIDE=.72,PADS=[[.05,.155],[.175,.285],[.305,.405],[.52,.645],[.665,.79]],BADGE=[.83,.88];
/** Боковина: охватывает сиденье снизу и переходит в низкий подлокотник и край спинки. */
const CHEEK=rounded([[.35,.33,.05],[.365,.5,.05],[.27,.6,.06],[-.16,.61,.06],[-.25,.72,.1],[-.325,.975,.03],[-.425,.975,.03],[-.375,.62,.1],[-.3,.36,.08]],.05,4);
/** Ножка сужается к середине, как у экрана задач. */
const LEG=rounded([[-.26,.03,.01],[.26,.03,.01],[.07,.2,.1],[.2,.4,.02],[-.2,.4,.02],[-.07,.2,.1]],.02,4);
const disc=(r,x0,x1,y,z)=>place(lathe([[0,0],[r,0],[r,x1-x0],[0,x1-x0]],{seg:20}),[x0,y,z],[1,0,0]);
/** Из чего сделана скамейка: [деталь, цвет]. Ноль стоит на земле под серединой, вперёд значит вдоль Z. */
const parts=()=>[
 ...SEATS.flatMap(x=>[[ribbon(along(0,1,16,-.03),.05,WIDE,x),SHELL],...PADS.map(([a,b])=>[ribbon(along(a,b,2,.002),.02,WIDE-.12,x),PAD]),[ribbon(along(...BADGE,1,.001),.014,WIDE-.12,x),BLUE],[ribbon(along(.56,.9,5,-.057),.012,WIDE-.16,x),PAD],[ribbon(along(.7,.73,1,-.064),.012,WIDE-.3,x),LED]]),
 ...[-.38,.38].flatMap(x=>[[ribbon(along(0,1,16,-.045),.03,.05,x),DARK],[ribbon(along(.02,.98,16,-.022),.012,.014,x),LED]]),
 ...BOTH.flatMap(k=>{const x=k*1.165,at=(a,b)=>k>0?[x+a,x+b]:[x-b,x-a];return [[side(CHEEK,.066,x),SHELL],[disc(.098,...at(.03,.041),.49,-.235),DARK],[disc(.078,...at(.04,.05),.49,-.235),BLUE],[disc(.052,...at(.049,.06),.49,-.235),STEEL],[box(.008,.028,.34,.003,[x+k*.034,.52,.08]),DARK]]}),
 ...BOTH.flatMap(k=>[[side(LEG,.16,k*.7),SHELL],[box(.3,.03,.58,.01,[k*.7,.015,0]),DARK],...BOTH.map(s=>[box(.012,.2,.05,.004,[k*.7+s*.081,.21,0]),LED])]),
 [box(2.1,.05,.24,.012,[0,.395,0]),DARK],[box(2.1,.018,.02,.005,[0,.372,.27]),LED]];
/** Кладёт скамейку в кучу k. turn поворачивает её вокруг середины. */
export const bench=(k,x,z,turn=0)=>{const at=new THREE.Matrix4().makeRotationY(turn).setPosition(x,GROUND,z);for(const [g,look] of parts())k.add(g,look,at)};
