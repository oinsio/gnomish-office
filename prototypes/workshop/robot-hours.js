// Оформление цеха роботов: тёмная и светлая тема и время суток. Тема задаёт цвета стен, пола, столов и ламп, а время суток задаёт небо и свет из окон.
// Небо и путь солнца те же, что у гномов, они описаны в daytime.js. Здесь только то, чем отличается цех роботов.
import * as THREE from 'three';import {outlook,HOURS} from './daytime.js';import {draw} from './robot-props.js';import {skin,light,AMBER,TEAL} from './robot-steel.js';
const P=o=>new THREE.MeshPhysicalMaterial(o),mix=(a,b,k)=>a+(b-a)*k;
export const THEME_NAMES={dark:'Тёмная',light:'Светлая'},HOUR_NAMES={morning:'Утро',day:'День',evening:'Вечер',night:'Ночь'};
/** Жёлто-чёрные полосы: они отмечают край ворот и место, где работает роборука. Рисунок повторяется. */
const stripes=()=>{const t=draw(128,128,(x,w)=>{x.fillStyle='#17181b';x.fillRect(0,0,w,w);x.fillStyle='#eda51a';for(const k of [-1,0,1]){x.beginPath();x.moveTo(k*w,w);x.lineTo(k*w+w/2,w);x.lineTo(k*w+w*1.5,0);x.lineTo(k*w+w,0);x.fill()}});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};
/** Краски комнаты. wall — рёбра стены, panel — гладкие щиты, rib — колонны и балки, trim — ниши и цоколь, mull — переплёт окон, deck — потолок, shell — наружная сторона. */
export const paint={wall:P({metalness:.35,roughness:.5}),panel:P({metalness:.35,roughness:.46}),rib:P({metalness:.45,roughness:.42,clearcoat:.15,clearcoatRoughness:.4}),trim:P({metalness:.3,roughness:.55}),mull:P({metalness:.5,roughness:.4}),pipe:P({metalness:.62,roughness:.36}),deck:P({metalness:.3,roughness:.6}),shell:P({metalness:.3,roughness:.6}),
 yellow:P({color:'#d99a1e',metalness:.25,roughness:.42,clearcoat:.35,clearcoatRoughness:.3}),hazard:P({map:stripes(),metalness:.1,roughness:.5}),cable:P({color:'#14161a',roughness:.65}),pane:P({color:'#bfe4ff',transparent:true,opacity:.07,roughness:.04,depthWrite:false,side:THREE.DoubleSide}),
 amber:light(AMBER,1.9),cold:light('#a9d6ff',1.6),teal:light(TEAL,1.1),frame:light('#35b8ff',1.2),back:light('#d8e6ff',.9)};
// В теме room красит комнату, skin красит столы, стойки и стеллажи, lamps говорит, во сколько раз ярче горят лампы, а sun, air и env усиливают солнце, рассеянный свет и блики на металле.
const LOOKS={
 dark:{room:{wall:'#3b4352',panel:'#4a5263',rib:'#5a6274',trim:'#252b36',mull:'#39404e',pipe:'#7b7f89',deck:'#1c212a',shell:'#2a303b'},skin:{},floor:'#1a212d',shine:1,seam:1,env:.6,sun:.72,air:.42,cold:1.1,warm:.5,lamps:1,glow:{back:'#d8e6ff',cold:'#a9d6ff'},pad:['#05090f',.42],ink:'#cfeaff',ray:.2,hood:[26,'#8cc4ff'],bloom:.22},
 light:{room:{wall:'#b3bbc5',panel:'#ccd2d9',rib:'#d6dbe0',trim:'#7f8996',mull:'#98a2ae',pipe:'#9aa2ac',deck:'#c6ccd3',shell:'#b4bcc6'},skin:{hull:'#b4bac2',iron:'#8d949f',edge:'#8f969f',steel:'#a9adb3',dark:'#3d444e',rubber:'#4c525b'},grit:.22,floor:'#8f98a3',shine:.42,seam:.55,env:.95,sun:1.05,air:.72,cold:.45,warm:.25,lamps:.8,glow:{back:'#1d5c9e',cold:'#e6f1ff'},pad:['#eef3f8',.34],ink:'#16395c',ray:.8,hood:[4,'#ffffff'],bloom:.12}};
const STEEL=Object.fromEntries(Object.entries(skin).filter(([,m])=>m.color).map(([k,m])=>[k,m.color.clone()])),POWER=Object.fromEntries(['amber','cold','teal','frame','back'].map(k=>[k,paint[k].emissiveIntensity]));
/** Возвращает столам и стойкам их обычные краски, когда человек уходит из комнаты. */
export const undress=()=>{for(const k in STEEL)skin[k].color.copy(STEEL[k])};
/** Одевает комнату. time — название времени суток или час. Отдаёт вид для подиума: небо, свет, пол. */
export const dress=(theme,time)=>{const v=LOOKS[theme],now=outlook(HOURS[time]??+time),q=now.lamps,night=now.stars;undress();
 for(const k in v.room)paint[k].color.set(v.room[k]);for(const k in v.skin)skin[k].color.set(v.skin[k]);for(const k in v.glow)paint[k].emissive.set(v.glow[k]);for(const k in POWER)paint[k].emissiveIntensity=POWER[k]*v.lamps*mix(k==='cold'?.55:.8,1,q);
 const [tone,power,from]=now.sun,[up,down,all]=now.air,dim=theme==='light'?mix(1,.5,night):1,C=c=>new THREE.Color(c);
 return {theme,now,ink:v.ink,pad:v.pad,ray:v.ray,hood:[v.hood[0]*mix(.5,1,q),v.hood[1]],back:C(now.haze),base:C(v.floor).multiplyScalar(theme==='light'?mix(1,.42,night):mix(1.25,.9,night)),shine:v.shine,seam:v.seam,grit:v.grit,env:v.env*mix(.9,1,q)*dim,cold:v.cold,warm:v.warm,bloom:v.bloom,fog:[150,260],far:C(now.haze),
  sun:{color:C(tone).lerp(C('#dfeaff'),mix(.85,.35,q)),k:power*v.sun*dim,at:from},air:{up:C(up).lerp(C('#cfe2ff'),.5),down:C(down).lerp(C('#3a4252'),.6),k:all*v.air*dim}}};
/** Свет между двумя видами a и b: k=0 это a, k=1 это b. Когда человек выходит на улицу, глаза привыкают к ней не сразу. */
export const between=(a,b,k)=>{const join=(p,q)=>typeof q==='number'?mix(p,q,k):q?.isColor?p.clone().lerp(q,k):q?.isVector3?p.clone().lerp(q,k):Array.isArray(q)?q.map((v,i)=>join(p[i],v)):q?.constructor===Object?Object.fromEntries(Object.entries(q).map(([n,v])=>[n,join(p[n],v)])):q;return k<=0?a:k>=1?b:{...a,...Object.fromEntries(['cold','warm','env','sun','air'].map(n=>[n,join(a[n],b[n])]))}};
/** Тот же час для взгляда с улицы: цех освещают небо и солнце, а не лампы внутри. */
export const outdoors=view=>{const {now}=view,day=1-now.lamps,low=now.sunAt.y>.02?now.sunAt:now.moonAt,C=c=>new THREE.Color(c);return {...view,cold:.15,warm:0,env:.3+.25*day,sun:{color:C(now.land[0]),k:.7+2.3*day,at:[low.x,Math.max(low.y,.42),low.z]},air:{up:C(now.sky[1]).lerp(C('#ffffff'),.35),down:C(now.land[2]).lerp(C('#ffffff'),.2),k:2+2.2*day}}};
