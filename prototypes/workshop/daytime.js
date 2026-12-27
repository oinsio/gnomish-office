// Время суток: утро, день, вечер и ночь. Оно меняет небо, землю, свет из окон и силу ламп, а стены и пол красит только тема, поэтому годится любое сочетание.
import * as THREE from 'three';

/** Который час показывает цех, если время суток закрепил человек. */
export const HOURS={morning:8,day:13,evening:19,night:.6};
/** Старые названия, которые могли сохраниться в браузере. */
const OLD={'6.4':'morning','13':'day','17.6':'evening','23':'night'};
export const named=time=>OLD[time]??time;

// sky: небо сверху, посередине и у горизонта. glow: сияние вокруг солнца или луны. haze: дымка, в которой тают горы.
// land: свет солнца на земле, свет неба сверху и снизу. cloud: облако на свету и в тени.
// sun: цвет, сила и направление солнца в цехе. air: рассеянный свет сверху, снизу и его сила. ray: пятна света из окон.
// lamps: как ярко горят лампы. lights: горят ли окна в деревне. stars: видны ли звёзды.
const TIMES={
 morning:{sky:['#4f93d6','#a9d3ea','#ffd9ac'],glow:['#ffc27a',.85],haze:'#e6cfc4',land:['#ffd9a4','#9fb6cf','#5c5a55'],cloud:['#fff3e2','#e0b8b4'],sun:['#ffdcb0',2.1,[-.6,1,.45]],air:['#fff0e0','#75668a',1.3],ray:['#ffc680',.6],lamps:.34,lights:.12,stars:0},
 day:{sky:['#2f82d8','#7fc3f3','#d6efff'],glow:['#fff3c8',.55],haze:'#c4dcef',land:['#fff0cf','#a9c4dd','#5f6656'],cloud:['#ffffff','#b9cde4'],sun:['#fff0d8',2.3,[.25,1,.4]],air:['#fff3e4','#75688a',1.45],ray:['#fff2cf',.42],lamps:.12,lights:0,stars:0},
 evening:{sky:['#34437c','#b5647c','#ff9e57'],glow:['#ff8a3c',1],haze:'#c98379',land:['#f0c4c2','#98a4e6','#57547a'],cloud:['#ffb98a','#80577f'],sun:['#ffb27c',2,[.75,.9,.45]],air:['#ffdcc6','#64507c',1.25],ray:['#ff8f45',.72],lamps:.85,lights:.8,stars:.12},
 night:{sky:['#060c22','#11204a','#2c3f73'],glow:['#8fa8e8',.42],haze:'#223058',land:['#7f97d6','#33457a','#141b33'],cloud:['#4a5b8e','#1c2750'],sun:['#aebdff',1.5,[-.3,1,.4]],air:['#c4ccff','#4a4468',1.3],ray:['#9db6ff',.4],lamps:1,lights:1,stars:1}};

/** Когда одно время суток переходит в другое. Середина перехода стоит там же, где граница в приложении: 6, 11, 17 и 22 часа. */
const TURNS=[[5.3,6.7,'night','morning'],[10.3,11.7,'morning','day'],[16.2,17.8,'day','evening'],[21.2,22.8,'evening','night']];
const ease=k=>{const t=Math.max(0,Math.min(1,k));return t*t*(3-2*t)};
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>mix(v,b[i],k)):typeof a==='number'?a+(b-a)*k:typeof a==='string'?new THREE.Color(a).lerp(new THREE.Color(b),k):Object.fromEntries(Object.keys(a).map(q=>[q,mix(a[q],b[q],k)]));
/** Куда смотрит светило: right — вправо от середины дальней стены, up — над горизонтом, в градусах. */
const toward=(right,up)=>{const a=right*Math.PI/180,b=up*Math.PI/180;return new THREE.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b))};
/** Как солнце и луна ходят по небу. at получает долю пути от восхода до заката и возвращает направление вправо от дальней стены и высоту, в градусах.
 * side меняет стороны у света, который падает в цех: он должен идти оттуда же, где солнце. spread говорит, во сколько раз сильнее солнца поворачиваются пятна света из окон. */
export const COURSES={
 // Невысоко за дальней стеной: иначе солнца не видно ни из окон, ни поверх стен.
 ahead:{at:t=>[-32+64*t,-4+11.6*Math.sin(t*Math.PI)**.6],side:1,spread:1.6},
 // По сторонам света, если дальняя стена смотрит на север: восход справа, полдень за спиной, закат слева.
 compass:{at:t=>[95+180*t,-4+28*Math.sin(t*Math.PI)],side:-1,spread:1}};
const path=(course,hour,from,to)=>{const t=(hour-from)/(to-from),[right,up]=course.at(Math.max(0,Math.min(1,t)));return toward(right,t<0||t>1?-8:up)};
/** Как выглядит этот час: краски неба, земли и света и места солнца и луны. */
export const outlook=(hour,course)=>{const h=(hour%24+24)%24,turn=TURNS.find(([a,b])=>h>=a&&h<b),steady=TURNS.findLast(([,b])=>h>=b)?.[3]??'night',[a,b,x,y]=turn??[0,1,steady,steady];
 const look=mix(TIMES[x],TIMES[y],turn?ease((h-a)/(b-a)):0),[color,power,[right,up,back]]=look.sun;
 return {hour:h,...look,sun:[color,power,[right*course.side,up,back]],spread:course.spread,sunAt:path(course,h,5.4,22),moonAt:path(course,h<12?h+24:h,21.4,30.6)}};
