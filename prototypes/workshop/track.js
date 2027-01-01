// Путь ленты по цеху. Ни моделей, ни Three.js здесь нет: только где лежит лента и где на ней стоит куб.
import {BELT,PLACE} from './moves.js';
const STEP=.1;
/** Размеры ленты у гномов. half: половина ширины, bend: радиус поворота, low и over: высота ленты в ряду и наверху горки, flat: половина ровного места наверху, free: половина просвета, в котором проходят, foot: запас у подножия, soft: насколько плавно горка начинается и заканчивается. */
const GNOMES={half:BELT.half,bend:BELT.bend,low:PLACE.top,over:BELT.over,flat:.7,free:1,foot:.1,soft:.07};
/** Высота ленты между двумя рядами: она поднимается, идёт ровно над проходом и спускается. Углы сглажены. */
const hill=(z,from,to,{low,over,flat,foot,soft})=>{const m=(from+to)/2,run=(to-from)/2-flat-foot,at=q=>Math.max(0,Math.min(1,((to-from)/2-foot-Math.abs(q-m))/run));let sum=0;for(let i=-3;i<=3;i++)sum+=at(z+i*soft);return low+(over-low)*sum/7};

/** Строит путь. size: размеры ленты. rows: ряды по порядку, у каждого z и места начала и конца, from и to. Конец ряда и начало следующего стоят друг под другом, между ними лента переходит по горке. */
export function track(rows,size=GNOMES){
 const {half,bend,low,free}=size;
 const raw=[],bridges=[],line=(a,b)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/STEP));for(let i=raw.length?1:0;i<=n;i++)raw.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n])};
 /** Четверть круга вокруг угла q: приходит по направлению u, уходит по направлению v. */
 const corner=([x,z],u,v)=>{for(let i=1;i<=12;i++){const t=i/24*Math.PI,a=bend*(1-Math.sin(t)),b=bend*(1-Math.cos(t));raw.push([x-u[0]*a+v[0]*b,z-u[1]*a+v[1]*b])}};
 rows.forEach((r,i)=>{const dir=Math.sign(r.to-r.from),next=rows[i+1];line([r.from+(i?dir*bend:0),r.z],[r.to-(next?dir*bend:0),r.z]);if(!next)return;
  corner([r.to,r.z],[dir,0],[0,1]);line([r.to,r.z+bend],[r.to,next.z-bend]);corner([r.to,next.z],[0,1],[Math.sign(next.to-next.from),0]);bridges.push({x:r.to,from:r.z+bend,to:next.z-bend})});
 const high=([x,z])=>{const b=bridges.find(b=>Math.abs(b.x-x)<1e-6&&z>b.from&&z<b.to);return b?hill(z,b.from,b.to,size):low};
 // Точки стоят через равные отрезки пути, поэтому место куба находится сразу.
 const dots=[];let left=0,s=0;raw.forEach(([x,z],i)=>{const q=[x,high([x,z]),z];if(!i){dots.push(q);return}const p=[raw[i-1][0],high(raw[i-1]),raw[i-1][1]],l=Math.hypot(...q.map((v,k)=>v-p[k]));for(let d=STEP-left;d<=l;d+=STEP)dots.push(q.map((v,k)=>p[k]+(v-p[k])*d/l));s+=l;left=s%STEP});
 const length=(dots.length-1)*STEP;
 /** Место на ленте через s от начала. tilt наклоняет куб на горке. */
 const at=s=>{const f=Math.max(0,Math.min(dots.length-1.001,s/STEP)),i=f|0,k=f-i,[a,b]=[dots[i],dots[i+1]],mix=j=>a[j]+(b[j]-a[j])*k;return {x:mix(0),y:mix(1),z:mix(2),tilt:-Math.atan2(b[1]-a[1],Math.hypot(b[0]-a[0],b[2]-a[2]))}};
 /** Сколько от начала до места x в ряду r. */
 const along=(x,r)=>{let best=0,bd=1e9;dots.forEach(([a,,c],i)=>{if(Math.abs(c-rows[r].z)>.01)return;const d=Math.abs(a-x);if(d<bd){bd=d;best=i}});return best*STEP};
 // Под горкой можно пройти там, где она достаточно высоко. Остальное для всех стена, но котята умеют через ленту перепрыгивать.
 const wide=half+.05,solids=rows.map(r=>[Math.min(r.from,r.to)-(r===rows[0]?0:wide),r.z-wide,Math.max(r.from,r.to)+wide,r.z+wide]);
 for(const b of bridges){const m=(b.from+b.to)/2;b.free=free;solids.push([b.x-wide,b.from-bend,b.x+wide,m-free],[b.x-wide,m+free,b.x+wide,b.to+bend])}
 return {dots,step:STEP,length,at,along,bridges,rows,solids}}
