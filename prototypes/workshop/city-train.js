// Поезд на эстакаде: шесть вагонов с общим гладким кузовом, длинные носы с обоих концов, окна сплошной лентой. Он едет вдоль X, носом вперёд.
import {heap,skin} from './city-heap.js';import {SKIN} from './city-light.js';import {box} from './robot-props.js';
const {abs,asin,cos,sign,min,max,sqrt}=Math,BOTH=[1,-1];
/** Сколько вагонов, длина вагона и носа, половина ширины, высота низа и крыши над брусом. */
const CARS=6,LONG=13,NOSE=8.5,HALF=1.45,LOW=.14,HIGH=3.05,TOTAL=CARS*LONG,ROUND=3.2;
export const TRAIN={long:TOTAL,high:HIGH};
const clamp=v=>min(1,max(0,v)),soft=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
/** Как сужен кузов в этом месте: 0 на самом кончике носа, 1 там, где нос кончился. */
const nose=x=>clamp(min(x,TOTAL-x)/NOSE);
/** Точка борта s: x вдоль поезда, f — доля высоты кузова, out — насколько поднять над бортом. */
const side=(s,x,f,out=0)=>{const k=nose(x),full=1-(1-k)**2.5,tip=sqrt(clamp(k/.035)),top=LOW+(.72+(HIGH-LOW-.72)*(1-(1-k)**2.1))*tip,low=LOW+.34*(1-tip),half=(.3+(HALF-.3)*full)*tip,q=clamp(f)*2-1,a=asin(sign(q)*abs(q)**(ROUND/2));return [x-TOTAL/2,low+(max(low,top)-low)*clamp(f)+out*max(0,q),s*(half*abs(cos(a))**(2/ROUND)+out)]};
/** Полоса борта между высотами f0 и f1. Высота может меняться вдоль поезда. */
const band=(k,xs,f0,f1,o,{rows=3,out=0}={})=>{const n=xs.length-1,at=f=>typeof f==='function'?f:()=>f,lo=at(f0),hi=at(f1);for(const s of BOTH)k.add(skin((u,v)=>{const x=xs[Math.round((s>0?u:1-u)*n)],a=lo(x),b=hi(x);return side(s,x,a+(b-a)*v,out)},n,rows,o.cells),{...o,mapped:!!o.cells})};
/** Окна: в носу лента стекла поднимается на крышу и становится лобовым стеклом, а ближе к кончику сходит на нет. */
const opens=x=>soft(.2,.38,nose(x)),screen=x=>soft(.35,.42,nose(x))*(1-soft(.66,.74,nose(x))),GLASS=[x=>.6-.14*opens(x),x=>.6+.17*opens(x)+.235*screen(x)];
const WHITE={color:'#eef1f4',style:SKIN.gloss},BLUE={color:'#2c62b4',style:SKIN.gloss},DARK={color:'#2a323b'};
/** Двери: где они стоят в долях вагона и половина их ширины. Створок две, в каждой своё окно той же высоты, что и окна вагона. */
const DOORS={at:[.23,.77],half:.68},PANE={wide:1.25,style:{style:SKIN.cabin,color:'#1f2831',glow:.75}};
/** Где резать кузов: в носу часто, дальше он прямой. */
const cuts=(x0,x1)=>{const list=new Set([x0,x1]);for(const q of [0,.04,.1,.2,.35,.6,1,1.5,2.1,2.5,2.97,3.15,3.3,3.45,3.57,4.1,4.8,5.5,5.7,5.9,6.1,6.3,7,7.8,NOSE])for(const x of [q,TOTAL-q])if(x>x0&&x<x1)list.add(x);return [...list].sort((a,b)=>a-b)};
export const train=()=>{const k=heap();
 for(let c=0;c<CARS;c++){const x0=c?c*LONG+.2:0,x1=c<CARS-1?(c+1)*LONG-.2:TOTAL,all=cuts(x0,x1),from=max(x0,NOSE),to=min(x1,TOTAL-NOSE);
  band(k,all,0,.13,DARK);band(k,all,.13,.2,BLUE,{rows:1});band(k,all,.2,GLASS[0],WHITE);band(k,all,GLASS[1],1,WHITE,{rows:6});
  for(const part of [all.filter(x=>x<=from),all.filter(x=>x>=to)])if(part.length>1)band(k,part,...GLASS,{style:SKIN.curtain,seed:.31,glow:.25,color:'#1b232c',cells:[1,1]},{rows:4});
  // Окна идут лентой от двери до двери, поэтому дверь ни одного окна не перерезает.
  const doors=DOORS.at.map(t=>x0+(x1-x0)*t).filter(x=>nose(x)===1),ends=[from,...doors.flatMap(x=>[x-DOORS.half,x+DOORS.half]),to];
  for(let i=0;i<ends.length;i+=2)band(k,[ends[i],ends[i+1]],...GLASS,{...PANE.style,cells:[max(1,Math.round((ends[i+1]-ends[i])/PANE.wide)),1]},{rows:2});
  // Двери стоят заподлицо: видны их швы, окна и светящаяся полоска над ними.
  for(const x of doors){const {half}=DOORS;band(k,[x-half,x+half],.2,.8,{color:'#d3dae1',style:SKIN.gloss},{rows:6,out:.012});for(const q of [-half,0,half])band(k,[x+q-.014,x+q+.014],.2,.8,DARK,{rows:6,out:.018});for(const s of BOTH)band(k,[x+s*half/2-.26,x+s*half/2+.26],...GLASS,{...PANE.style,cells:[1,1]},{rows:6,out:.03});band(k,[x-.6,x+.6],.812,.824,{color:'#7fdcff',style:SKIN.light,glow:.9},{rows:1,out:.01})}
  // Тележки обхватывают брус с двух сторон, поэтому видно, на чём держится вагон.
  const mid=(max(x0,3)+min(x1,TOTAL-3))/2,wide=min(x1,TOTAL-3)-max(x0,3);for(const s of BOTH){k.add(box(wide-.6,.62,.16,.03,[mid-TOTAL/2,-.12,s*.56]),{color:'#39434f'});for(const q of [-.3,.3])k.add(box(1.7,.3,.1,.03,[mid-TOTAL/2+q*wide,-.2,s*.67]),{color:'#7b8690'})}
  if(c&&c<CARS-1)for(const q of [-.24,.24])k.add(box(3.1,.16,1.2,.05,[mid-TOTAL/2+q*wide,HIGH+.03,0]),{color:'#c9d1d8',style:SKIN.gloss});
  if(c<CARS-1){const x=(c+1)*LONG;for(const s of BOTH)k.add(skin((u,v)=>{const [a,y,z]=side(s,x+(s>0?u-.5:.5-u)*.5,.03+.97*v);return [a,LOW+(y-LOW)*.975,z*.955]},1,14),DARK)}}
 // Спереди белые фары, сзади красные огни.
 for(const [end,color,glow] of [[1,'#f2f7ff',1.4],[-1,'#d8323c',.8]])for(const [a,b,f] of [[.5,2.3,.42]]){const xs=[a,(a*2+b)/3,(a+2*b)/3,b].map(x=>end>0?TOTAL-x:x).sort((p,q)=>p-q);band(k,xs,f,f+.07,{color,style:SKIN.light,glow},{rows:1,out:.014})}
 return k.done()};
