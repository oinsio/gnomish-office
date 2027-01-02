// Как роботы и робособаки расходятся, чтобы не проходить друг сквозь друга. Дорогу ищет layout.js, а здесь идущий немного отступает от неё, пропускает встречного или ждёт. Ни моделей, ни Three.js здесь нет.
const {PI,abs,atan2,cos,hypot,max,min,sin}=Math;
/** За сколько секунд до столкновения идущий начинает обходить и дальше какого расстояния соседей не замечает. */
const AHEAD=1.3,SIGHT=3;
/** На сколько можно отвернуть от дороги, в радианах, и с какой долей скорости идти. Первыми проверяются самые удобные варианты. */
const TURNS=[0,-.35,.35,-.7,.7,-1.1,1.1,-1.5,1.5],PACES=[1,.55,0];
/** Насколько неудобно отвернуть, замедлиться и пойти навстречу столкновению. Вправо отворачивают охотнее, поэтому двое встречных не мешают друг другу. */
const COST={turn:1,left:.12,slow:1.1,wait:1.9,hit:3.2};
/** Сколько секунд идущий терпит, если его не пропускают, и сколько потом идёт напрямик. Без этого двое в узком месте стояли бы вечно. */
const PATIENCE=2.6,PUSH=1.6;
/** Как часто идущий проверяет, не закрыл ли кто-нибудь его дорогу, в секундах. */
const LOOK=.4;
/** Сколько не дойти до поворота дороги, чтобы считать его пройденным. */
const CORNER=.4;
const angle=a=>{a%=2*PI;return a>PI?a-2*PI:a<-PI?a+2*PI:a};
/** Через сколько секунд точка, которая удалена на (x, z) и движется со скоростью (u, v), подойдёт ближе r. */
const meeting=(x,z,u,v,r)=>{const c=x*x+z*z-r*r,b=x*u+z*v,a=u*u+v*v;if(c<0)return b<0?0:Infinity;if(a<1e-6||b>=0)return Infinity;const d=b*b-a*c;return d<0?Infinity:(-b-Math.sqrt(d))/a};
/** Половина ширины тумбы. */
const STAND=.2;
export class Crowd{
 /** wide: сколько места занимает каждый, TURN: как быстро поворачивается. free говорит, открыто ли место, где стены нет в плане, например проём ворот. stands: тумбы, которые сейчас подняты из пола. */
 constructor(nav,{WIDE,TURN},free,stands){Object.assign(this,{nav,WIDE,TURN,free,stands})}
 wall(x,z){return this.nav.hit(x,z)&&!this.free(x,z)}
 /** Те, кого нужно обойти. Кто сидит на своём месте или летит над лентой, дороге не мешает. */
 near(p,people){return people.filter(q=>q!==p&&!q.seat&&!q.leap&&abs(q.x-p.x)<SIGHT&&abs(q.z-p.z)<SIGHT)}
 /** Те, кто стоит на месте, и тумбы. Дорогу сразу прокладывают в обход них. */
 standing(p,people){const wide=this.WIDE[p.kind];return [...people.filter(q=>q!==p&&!q.seat&&!q.path.length).map(q=>({x:q.x,z:q.z,r:wide+this.WIDE[q.kind]})),...this.stands().map(({cube:{x,z}})=>({x,z,r:wide+STAND}))]}
 /** Один шаг идущего: way — сколько он пройдёт по прямой за dt секунд. Отдаёт true, когда дорога закончилась. */
 move(p,way,dt,people){const speed=way/dt,around=p.pushing>0?[]:this.near(p,people);p.pushing=max(0,(p.pushing??0)-dt);this.corner(p,around,p.pushing?[]:this.standing(p,people));
  const [x,z]=p.path[0],far=hypot(x-p.x,z-p.z),straight=atan2(x-p.x,z-p.z);if(far<=way&&p.path.length===1&&abs(angle(straight-p.yaw))<1.2||far<.02){p.x=x;p.z=z;p.gait=1;p.vx=p.vz=0;p.path.shift();return !p.path.length}
  const {turn,pace}=this.choose(p,straight,speed,far,around),heading=straight+turn;
  // Сначала поворот, потом шаг: робот не пятится и не скользит боком.
  const off=angle(heading-p.yaw);p.yaw=angle(p.yaw+max(-this.TURN*dt,min(this.TURN*dt,off)));const left=abs(angle(heading-p.yaw)),go=min(way*pace*max(0,cos(min(left*1.25,PI/2))),far);
  p.x+=sin(heading)*go;p.z+=cos(heading)*go;p.vx=sin(heading)*go/dt;p.vz=cos(heading)*go/dt;p.gait=pace===0&&left<.1?0:max(go/way,left>.1?.6:0);
  const was=p.stuck??0,progress=cos(turn)*go/way;p.stuck=progress<.25&&left<.3?was+dt:max(0,was-dt);if(p.stuck>PATIENCE){p.stuck=0;p.pushing=PUSH}
  // Кто-то встал на дороге, или идущий отступил от неё так, что теперь мешает мебель. Тогда он ищет дорогу заново.
  p.look=(p.look??0)+dt;if(p.route&&p.look>LOOK&&!p.pushing){p.look=0;if(!this.opens(p,x,z,people))p.path=p.route(p)}return false}
 /** Свободна ли дорога до ближайшего поворота. Последние шаги к рабочему месту идут вплотную к мебели, и это не помеха. */
 opens(p,x,z,people){const here=[p.x,p.z],crowd=this.standing(p,people),[a,b]=p.path.at(-1),passing=hypot(x-a,z-b)>CORNER;if(passing&&crowd.some(q=>hypot(q.x-x,q.z-z)<q.r-.05))return false;return this.nav.hit(x,z)?this.nav.apart(here,[x,z],crowd):this.nav.clear(here,[x,z],crowd)}
 /** Срезает поворот дороги, если он уже рядом или на нём кто-то стоит, а дальше путь открыт. */
 corner(p,around,standing){for(;;){const [a,b]=p.path;if(!b||a[2]!=null||b[2]!=null)return;const taken=around.some(q=>!q.path.length&&hypot(q.x-a[0],q.z-a[1])<this.WIDE[q.kind]+this.WIDE[p.kind]);if(!(taken||hypot(a[0]-p.x,a[1]-p.z)<CORNER)||!this.nav.clear([p.x,p.z],b,standing))return;p.path.shift()}}
 /** Двое уже слишком близко. Неудобны те шаги, от которых они не расходятся. */
 squeezed(p,q,u,v){const x=q.x-p.x,z=q.z-p.z,d=hypot(x,z),r=this.WIDE[p.kind]+this.WIDE[q.kind];return d<r&&(x*((q.vx??0)-u)+z*((q.vz??0)-v))/(d+.01)<.15?COST.hit*(1-d/r):0}
 /** Выбирает, куда и как быстро шагнуть. */
 choose(p,straight,speed,far,around){let best={turn:0,pace:1},least=Infinity;for(const pace of PACES)for(const turn of pace?TURNS:[0]){const a=straight+turn,u=sin(a)*speed*pace,v=cos(a)*speed*pace,reach=min(.4,far);if(turn&&this.wall(p.x+sin(a)*reach,p.z+cos(a)*reach))continue;
   let cost=abs(turn)*COST.turn+(turn>0?COST.left:0)+(pace===1?0:pace?COST.slow:COST.wait);const arrive=pace?far/(speed*pace):Infinity;
   for(const q of around){const t=meeting(q.x-p.x,q.z-p.z,(q.vx??0)-u,(q.vz??0)-v,this.WIDE[p.kind]+this.WIDE[q.kind]);if(t<AHEAD&&t<arrive)cost+=COST.hit*(1.2-t/AHEAD);else cost+=this.squeezed(p,q,u,v)}
   if(cost<least){least=cost;best={turn,pace}}}return best}}
