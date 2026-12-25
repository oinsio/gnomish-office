// Мерки гномов: рост, цвета и формы, на которые надевают одежду.
// Оси: X — влево от гнома, Y — вверх, Z — вперёд. Кости стоят там же, где в rig.mjs.
import {clamp,mix,smin,ellipsoid,capsule,shell,curve} from './sdf.mjs';
const {abs,min,sqrt}=Math;
/** Высота шейного сустава. От неё отсчитаны все части головы. */
export const NECK=1.4;
/** Ось хвоста гномки: от резинки вверх и назад, потом вниз вдоль правого плеча. Поэтому хвост видно и спереди. */
const TAIL=[[-.02,.645,-.235],[-.075,.815,-.315],[-.165,.915,-.41],[-.28,.88,-.5],[-.365,.71,-.555],[-.41,.49,-.57],[-.47,.265,-.585]].map(([x,y,z])=>[x,NECK+y,z]);
export const tailLine=curve(TAIL);
export const KINDS={
 boy:{name:'Зелёный гном',shirt:'#d6cab4',cuff:'#ddd2bd',trousers:'#3d4766',hair:['#183a02','#4f8c02','#b2dc12','#2fc48c'],iris:['#03242e','#0c6a70','#4fd6c0'],belly:0,jaw:.24,nose:.051,shoulder:.15,waist:.222,skin:'#d98a5e'},
 girl:{name:'Розовая гномиха',shirt:'#d8ccb6',cuff:'#ddd5c6',trousers:'#5f5742',hair:['#46052c','#bb1160','#f24fa0','#b43ae6'],iris:['#160d03','#4c360f','#94722c'],seen:['#0f1a0c','#4a5f24','#a9ba5c'],lid:'#b9764f',belly:0,jaw:.222,nose:.041,shoulder:.135,waist:.2,skin:'#dc875b',tail:[0,.25,.5,.75,1].map(tailLine)},
 elder:{name:'Синий гном с бородой',shirt:'#2f7f8f',cuff:'#ddd3c0',trousers:'#38405a',hair:['#031250','#0640d6','#3a92ff','#30bcff'],iris:['#041048','#1146c4','#62aaff'],belly:.06,jaw:.272,nose:.072,shoulder:.165,waist:.24,skin:'#cf7e55'}};
/** Туловище в рубашке без складок. */
export const torso=G=>(x,y,z)=>{const Z=z*1.2,r=G.waist;let d=capsule(x,y,Z,0,.86,0,0,1.16,0,r,r*.95);if(G.belly)d=smin(d,ellipsoid(x,y,z,0,1.0,.045,.262,.2,.235),.1);d=smin(d,capsule(abs(x),y,z,0,1.235,-.015,G.shoulder,1.232,-.015,.094),.11);return smin(d,capsule(x,y,z,0,1.2,-.02,0,NECK-.07,-.02,.105,.1),.07)};
export const BELT=.935;
/** Пояс: полоса вокруг таза. */
export const belt=G=>{const body=torso(G),hip=(x,y,z)=>min(body(x,y,z),ellipsoid(x,y,z,0,.86,0,G.waist*.98,.13,G.waist*.84));return (x,y,z)=>shell(hip(x,mix(BELT,y,.25),z),.034,.011,abs(y-BELT-z*.05)-.037,.006)};
/** Подол: расширяется книзу и обходит живот. */
export const flare=G=>(x,y,z)=>{const t=clamp((.94-y)/.38,-.2,1.2),rx=G.waist+.026+.075*t,rz=G.waist*.84+.05+(G.belly?.03:.018)+.06*t,k=sqrt((x/rx)**2+(z/rz)**2);return (k-1)*min(rx,rz)*.96};
