// Цех гномов глазами дрона: стены с дверью, скаты с люками, балки, лампы, вывески этапов и выходы.
import {Hall,TALL} from './drone-hall.js';
import {DOORWAY,HIGH,PORCH} from './room.js';
import {CROWN,PENDANT,PITCH,RAIL,TIE,pendants,trussOf} from './attic.js';
import {HATCH} from './gnome-hatch.js';
import {SIGN} from './wallware.js';
import {GROUND} from './outside.js';
const {abs,hypot,min}=Math,BOTH=[-1,1];
/** Насколько стена со столбами толста в обе стороны от границы зала и высота дверного проёма, где он ещё не сужается. */
const WALL={in:.45,out:.35},LINTEL=2.75;
/** Дорога домой: высота над вывесками и под балками, высота пролёта сквозь дверь, где дрон снижается перед ней и где он уже снаружи, за свесом крыши, и насколько он поднимается над люком. */
const ROUTE={over:4.75,door:1.6,before:2.2,after:3.8,above:2};
/** Ближе этого к балке дрон мимо неё не опустится. Выше beams он уже между балками. */
const GAP={aside:1.15,beams:TIE.y-TIE.h/2-TALL-.1};
/** Отодвигает число v от ближайшего числа из list. */
const apart=(v,list)=>{const b=list.reduce((a,c)=>abs(c-v)<abs(a-v)?c:a),d=v-b;return abs(d)<GAP.aside?b+(d<0?-1:1)*GAP.aside:v};
/** Из скольких коробок складывается наклонный брус. */
const PIECES=7;
const around=(x,y,z,[w,h,d])=>[x-w,x+w,y-h,y+h,z-d,z+d];
/** Стены: три глухие и одна с дверью. */
const walls=({W,D,low},door)=>{const x0=-W/2-WALL.out,x1=-W/2+WALL.in,z0=-D/2-WALL.out,z1=D/2+WALL.out,a=door.z-DOORWAY.w,b=door.z+DOORWAY.w,wall=(x0,x1,z0,z1,from=GROUND)=>[x0,x1,from,low,z0,z1];
 return [wall(-x1,-x0,z0,z1),...BOTH.map(s=>s<0?wall(x0,-x0,z0,-D/2+WALL.in):wall(x0,-x0,D/2-WALL.in,z1)),wall(x0,x1,z0,a),wall(x0,x1,b,z1),wall(x0,x1,a,b,LINTEL),
  // Открытые створки стоят по бокам крыльца, а ниже идут перила.
  ...[a-.2,b].map(z=>[x0-DOORWAY.w,x0,0,LINTEL,z,z+.2]),...BOTH.map(s=>[x0-PORCH.rail.far,x0,GROUND,PORCH.rail.high,...[-.08,.08].map(k=>door.z+s*PORCH.rail.side+k)])]};
/** Затяжки со стропильными рамами и прогоны. */
const beams=plan=>{const {W,D,ties,rails}=plan;return [...ties.flatMap(x=>{const {foot,peak,joint,reach,rise}=trussOf(plan,x);return [around(x,TIE.y,0,[TIE.w/2,TIE.h/2,D/2]),[x-.16,x+.16,foot,peak,-.16,.16],...BOTH.flatMap(s=>Array.from({length:PIECES},(_,i)=>{const k=(i+.5)/PIECES;return around(x,joint+(rise-joint)*k,s*reach*k,[.12,(rise-joint)/PIECES/2+.12,reach/PIECES/2])}))]}),...rails.map(z=>around(0,RAIL.y,z,[W/2,RAIL.h/2,RAIL.w/2]))]};
/** Вывески на цепях: сама табличка и две цепи до прогона. */
const signs=zones=>zones.flatMap(z=>{const x=z.x+z.w/2,at=z.z+.15;return [around(x,SIGN.y,at,[SIGN.w/2+.3,SIGN.h/2+.1,.08]),...BOTH.map(s=>[x+s*1.05-.04,x+s*1.05+.04,SIGN.y,RAIL.y,at-.04,at+.04])]});
export class GnomeHall extends Hall{
 /** plan: план крыши, L: план цеха, entry и hatches: насколько открыты дверь и люки. */
 constructor(plan,{door,zones},{entry,hatches},inside){super(inside,ROUTE.over);const {W,D,a,b,low,high,ends,stacks}=plan;Object.assign(this,{plan,hatches,door:{x:-W/2,z:door.z}});
  /** Для дороги поверху крыша считается плоской на высоте конька. */
  this.roof=[-a,a,low,high,-b,b];
  this.doors=[{way:entry,leaves:[-W/2-.25,-W/2+.25,0,LINTEL,door.z-DOORWAY.w,door.z+DOORWAY.w]},...hatches.map(q=>({way:q,leaves:around(q.x,q.y+HATCH.high/2,q.z,[HATCH.half,HATCH.half*PITCH+HATCH.high/2,HATCH.half])}))];
  this.walls=[...walls(plan,door),...beams(plan),...signs(zones),...pendants(plan).map(({x,z})=>[x-PENDANT.r,x+PENDANT.r,HIGH-PENDANT.low,HIGH+.2,z-PENDANT.r,z+PENDANT.r]),...stacks.map(({x,y,z,h})=>[x-.5,x+.5,y,y+h+.65,z-.5,z+.5]),...ends.map(([x,y,z])=>around(x,y+1,z,[.5,1,.5])),
   // Распахнутые створки люков стоят над крышей по обе стороны от проёма.
   ...hatches.flatMap(q=>BOTH.map(s=>[...[HATCH.half,HATCH.half+.65].map(k=>q.x+s*k).sort((u,v)=>u-v),q.y-HATCH.half*PITCH,q.y+HATCH.half+.4,q.z-HATCH.half,q.z+HATCH.half]))]}
 /** Внутри ли цеха эта точка. Дрон над скатом уже снаружи. */
 within({x,y,z}){const {W,D,top}=this.plan;return abs(x)<W/2&&abs(z)<D/2&&y<top(x,z)}
 /** Выше этого камера за дроном в цехе не поднимается: там доски и стропила. */
 lid(p){return this.within(p)?this.plan.top(p.x,p.z)-CROWN-.45:Infinity}
 /** Приподнят ли здесь пол: в цехе и на крыльце он выше двора. */
 raised(x,z){const {door}=this;return this.within({x,y:0,z})||x<door.x&&x>door.x-PORCH.steps.at(-1)-.3&&abs(z-door.z)<PORCH.side}
 blocked(x,y,z,r){return super.blocked(x,y,z,r)||this.slope(x,y,z,r)}
 /** Задевает ли дрон скат. Он плоский, а скат наклонный, поэтому раньше всего его касается край винтов. В проёме люка ската нет. */
 slope(x,y,z,r){const {a,b,top}=this.plan;if(abs(x)>a+r||abs(z)>b+r)return false;const reach=min(r,TALL)+r*PITCH,tiles=top(x,z);if(y>tiles+reach||y<tiles-CROWN-reach)return false;return !this.hatches.some(q=>abs(x-q.x)<HATCH.half-r&&abs(z-q.z)<HATCH.half-r)}
 /** Под стропилами дрон сначала отходит от балок и опускается, если он не прямо под люком. */
 out(p){const {ties,rails}=this.plan;if(!this.within(p)||p.y<GAP.beams||this.hatches.some(q=>abs(p.x-q.x)<HATCH.half&&abs(p.z-q.z)<HATCH.half))return super.out(p);
  const x=apart(p.x,ties),z=apart(p.z,rails);return {x,y:hypot(x-p.x,z-p.z)<.15?this.over:p.y,z}}
 /** Выходы из цеха: дверь и люки. */
 exits(p){const {door}=this,{door:y,before,after,above}=ROUTE;return [this.through(p,door,{inner:door.x+before,outer:door.x-after,y}),...this.hatches.map(q=>this.upward(p,q,q.y,above))]}
}
