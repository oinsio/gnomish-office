// Полосы движения и повадки машин. Машина держит промежуток до той, что впереди, и пропускает человека: ждёт, пока он не уйдёт с дороги.
import {rounded} from './robot-parts.js';import {GROUND} from './city-light.js';import {site,streets,LANE} from './city-site.js';
const {abs,atan2,hypot,max,min,sqrt}=Math,BOTH=[1,-1];
/** Полоса, которая замыкается, по точкам [x, z]. at(s) отдаёт место на расстоянии s от начала. near(x, z) говорит обратное: на каком расстоянии от начала лежит ближайшее место полосы и сколько до него вбок. */
const loop=points=>{const all=[];let long=0;points.forEach((p,i)=>{const q=points[(i+1)%points.length],l=hypot(q[0]-p[0],q[1]-p[1]);if(l>1e-6){all.push([p,q,long,l]);long+=l}});
 return {long,at:s=>{const u=((s%long)+long)%long;let a=0,b=all.length-1;while(a<b){const m=(a+b+1)>>1;if(all[m][2]<=u)a=m;else b=m-1}const [p,q,from,l]=all[a],k=(u-from)/l;return [p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k]},
  near:(x,z)=>{let best=[0,Infinity];for(const [[a,b],[c,d],from,l] of all){const k=max(0,min(1,((x-a)*(c-a)+(z-b)*(d-b))/l**2)),off=hypot(a+(c-a)*k-x,b+(d-b)*k-z);if(off<best[1])best=[from+k*l,off]}return best}}};
/** Прямая полоса вдоль Z. За её концом машина начинает сначала, в дымке этого не видно. */
const straight=(x,from,to)=>{const long=to-from;return {long,at:s=>[x,from+((s%long)+long)%long],near:(a,b)=>[b-from,abs(a-x)]}};
/** По кольцу вокруг площади машины едут в обе стороны, по вторым улицам через мосты за реку. Машин мало, чтобы они не мельтешили. n: сколько их на полосе, way: в какую сторону они едут. */
const lanes=()=>{const {x:[A,B],z:[F],quay}=streets(),side=LANE/2,ring=e=>loop(rounded([[-A-e,quay-e],[A+e,quay-e],[A+e,F+e],[-A-e,F+e]],7+e,12));
 return [{...ring(side),n:3,way:-1,speed:4.2},{...ring(-side),n:2,way:1,speed:4.2},...BOTH.flatMap(s=>BOTH.map(w=>({...straight(s*B+w*side,-420,370),n:4,way:-w,speed:4.6})))]};
/** Повадки машины. car и person: сколько места она оставляет до другой машины и до человека. start и brake: как плавно она набирает ход и тормозит. hard: как резко тормозит, если человек вышел прямо перед ней. */
const HABIT={car:1.8,person:2.2,start:1.4,brake:1.8,hard:9};
/** Кого машины пропускают. curb: человек ещё стоит у бордюра, но уже собирается переходить. body: сколько места он занимает. high: кто летит выше, тот дороге не мешает. */
const WALKER={curb:.6,body:.3,high:GROUND+3};
/** Высота, на которую человек не заберётся без прыжка на крышу. */
const ROOF=1.75;
/** Машины города. sizes: длина и ширина каждой, по ним считаются промежутки. Машины сами служат препятствиями {x, z, w, d, turn, top}, сквозь которые человек не пройдёт. */
export class Cars{
 constructor(rand,sizes){this.lanes=lanes();let k=0;this.list=this.lanes.flatMap(lane=>{const own=Array.from({length:lane.n},(_,i)=>{const {long,half}=sizes[k++%sizes.length];return {lane,s:(i+.55*rand())*lane.long/lane.n,speed:lane.speed,x:0,z:0,w:long,d:2*half,turn:0,top:GROUND+ROOF}});own.forEach((c,i)=>{c.next=own[(i+lane.way+lane.n)%lane.n]});return own});this.list.forEach(place)}
 drive(dt,walkers){const road=LANE/2+WALKER.curb,people=walkers.filter(p=>(p.y??0)<WALKER.high&&this.lanes.some(l=>l.near(p.x,p.z)[1]<road));for(const c of this.list){const ahead=obstacles(c,people),limit=min(c.lane.speed,...ahead.map(([far,keep])=>sqrt(2*HABIT.brake*max(0,far-keep))));
   c.speed=max(min(limit,c.speed+HABIT.start*dt),c.speed-HABIT.hard*dt);const room=min(...ahead.map(([far])=>max(0,far))),step=min(c.speed*dt,room);if(!room)c.speed=0;c.s+=c.lane.way*step;place(c)}}}
/** Ставит машину на её место полосы и поворачивает по ходу. */
const place=c=>{const {at,way}=c.lane,[x,z]=at(c.s),[a,b]=at(c.s+way*.9),[p,q]=at(c.s-way*.9),jump=hypot(a-p,b-q)>9;Object.assign(c,{x,z,turn:jump?c.turn:atan2(q-b,a-p)})};
/** Что впереди: сколько до него осталось от бампера и сколько места надо оставить. Человек сбоку от машины тоже держит её на месте, пока не отойдёт. */
const obstacles=(c,people)=>{const {lane:{near,way,long}}=c,ahead=s=>((((s-c.s)*way)%long)+long)%long,out=[[ahead(c.next.s)-(c.w+c.next.w)/2,HABIT.car]];for(const p of people){const [s,off]=near(p.x,p.z);if(off>1.5*LANE+WALKER.curb)continue;const far=ahead(s),half=c.w/2+WALKER.body;out.push([far>long-half?0:far-half,HABIT.person])}return out};
