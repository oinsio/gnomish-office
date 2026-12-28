// Скальный склон, вылепленный как барельеф: из осыпи выступают башни и зубья с отвесными стенами, трещинами и полками. Файл гор даёт сам склон и контуры скал, а здесь из них получается одна поверхность.
import * as THREE from 'three';
import {mix,smooth} from './soft.js';import {along,hash,noise} from './land.js';import {tinted} from './facets.js';

const {abs,max,min,round}=Math;
/** Где контур пересекает высоту up, если идти от подножия к макушке. */
const reach=(side,up)=>{for(let i=1;i<side.length;i++){const [a,b]=side[i-1],[c,d]=side[i];if(d>=up)return b>=up?a:mix(a,c,(up-b)/(d-b))}return side.at(-1)[0]};
/** Насколько скала выступает к зрителю: единица на передней грани, меньше к краям. k идёт от -1 у левого края до 1 у правого, edge — место передней грани. Один бок скалы поэтому светлый, а другой в тени. */
const bulge=(k,edge)=>{const d=k<edge?(edge-k)/(edge+1):(k-edge)/(1-edge);return 1-.62*d-.38*d**6};

/** Одна скала. line — её контур, как на фотографии: азимут и угол от левого подножия через макушку к правому. deep — насколько она выступает в метрах сцены, edge — место передней грани, torn — насколько рваный верх. Возвращает верх скалы на азимуте и её стену в любой точке: расстояние до неё и трещину. */
const rock=({line,deep=5,edge=0,torn=.5},seed,slope)=>{const peak=line.reduce((m,p,i)=>p[1]>line[m][1]?i:m,0),left=line.slice(0,peak+1),right=line.slice(peak).reverse(),low=max(line[0][1],line.at(-1)[1]),from=line[0][0],to=line.at(-1)[0],toe=slope((from+to)/2,low+1)-deep*.2;
 // Трещины идут отвесно и немного виляют. Между ними стоят столбы: каждый выступает по-своему и кончается на своей высоте, поэтому верх скалы рваный.
 const pillar=(at,up)=>noise(at*1.7+seed*7.3+(noise(up*.8,seed,61)-.5)*.5,seed*3.1+up*.2,62)-.5,gap=(at,up)=>smooth(.16,0,abs(noise(at*2.2+seed*5.1,seed+up*.12,63)-.5));
 const roof=at=>at<from||at>to?-9:along(line,at)-max(0,.18-pillar(at,line[peak][1]))*torn*2;
 return {roof,wall:(at,up)=>{if(up<low||up>roof(at)+1e-6)return null;const L=reach(left,up),R=reach(right,up),k=R-L<.05?edge:max(-1,min(1,(at-L)/(R-L)*2-1)),p=pillar(at,up),g=gap(at,up),shelf=noise(up*1.9,seed+at*.25,64)-.5;
  return {r:toe+(up-low)*.32+deep*(1-bulge(k,edge))-min(3,deep*.42)*p+deep*.14*g-min(1.4,deep*.22)*shelf,crack:g+max(0,-p)*.9,side:smooth(edge-.14,edge+.14,k)-.5,tone:noise(at*1.1+seed*3,up*.55,66),high:(up-low)/(line[peak][1]-low)}}}};

/** Клетка сетки в градусах. Она такая же, как у соседних гор, иначе скалы кажутся вылепленными из другого материала. */
const WIDE=.52,TALL=1;
/** Склон со скалами от азимута from до азимута to. low — нижний угол, skyline(азимут) — верх осыпи, slope(азимут, угол) — расстояние, на котором осыпь поднимается до этого угла, spot(азимут, угол, расстояние) — точка на земле. paint красит грань. Он получает скалу, в которую грань попала, или null, если это осыпь, и ещё sun: единица на боку, повёрнутом вправо, к солнцу, и ноль на теневом. */
export const cliffs=({from,to,low,skyline,slope,rocks,spot},paint)=>{const list=rocks.map((one,i)=>({...rock(one,i+1,slope),main:one.main})),cols=round((to-from)/WIDE),rows=round((max(...rocks.flatMap(o=>o.line.map(p=>p[1])))-low)/TALL),pts=[],at=[],hits=[];
 const top=a=>max(skyline(a),...list.map(o=>o.roof(a)));
 /** Что видно на этом азимуте под этим углом: ближайшая скала или осыпь. */
 const seen=(a,up)=>{let r=slope(a,min(up,skyline(a))),hit=null,first=up>skyline(a);for(const o of list){const w=o.wall(a,up);if(w&&(first||w.r<r)){r=w.r;hit={...w,main:o.main};first=false}}return {r,hit}};
 // Точки сетки стоят чуть вразнобой. Точка, которая оказалась бы у самого гребня или выше него, встаёт на гребень туда же, где последняя точка её столбца. Поэтому вдоль гребня не остаётся узких полосок.
 const across=(i,j)=>from+(i+(i&&i<cols?(hash(i,j,71)-.5)*.5:0))*WIDE;
 const place=(i,j)=>{const a=across(i,j),up=low+(j+(j?(hash(i,j,72)-.5)*.6:0))*TALL;return j<rows&&up<top(a)-TALL*.3?[a,up,j]:[across(i,rows),top(across(i,rows)),rows]};
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const [a,up,row]=place(i,j),{r,hit}=seen(a,up);
  // Свет считается по самой лепке, а не по отдельным граням, поэтому крупные бока скал светлые или тёмные целиком. По краям участок уходит под соседний склон, чтобы шва не было видно.
  const turned=seen(min(to,a+WIDE),up).r-seen(max(from,a-WIDE),up).r,rim=min(i,cols-i)*WIDE;pts.push({p:spot(a,up,r+(hash(i,row,73)-.5)*.5+3*smooth(.8,0,rim)),hit,a,up,sun:smooth(-2.6,2.6,turned+(hit?hit.side*3.4:0))})}
 // За гребнем склон круто уходит вниз, чтобы сверху не было видно пустоты.
 for(let i=0;i<=cols;i++){const {p:[x,y,z],...rest}=pts[rows*(cols+1)+i];pts.push({...rest,p:[x*1.05,y*.55,z*1.05]})}
 const mean=(c,f)=>c.reduce((m,q)=>m+f(q),0)/c.length,put=(...n)=>{const c=n.map(q=>pts[q]),[a,b,d]=c.map(q=>q.p.join());if(a===b||b===d||a===d)return;at.push(...c.flatMap(q=>q.p));const h=c.map(q=>q.hit).filter(Boolean);hits.push({hit:h.length>1?{...h[0],crack:mean(h,q=>q.crack)}:null,at:mean(c,q=>q.a),up:mean(c,q=>q.up),sun:mean(c,q=>q.sun)})};
 for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;if((i+j)%2)put(a,b,d),put(a,d,c);else put(a,b,c),put(b,d,c)}
 let n=0;return tinted(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)),(c,x,y,z,tilt)=>{const f=hits[n++];paint(c,{...f,x,z,tilt,k:hash(n,3,65)})})};
