import {ui} from './i18n.js';import {look} from './themes.js';import {STEP} from './ground.js';
// Прогулка по цеху и вокруг него от первого лица: шаги, прыжки, взгляд, «сесть» и «подойти и посмотреть». На что можно встать и что мешает пройти, знает ground.js.
const STEPS={KeyW:[0,1],ArrowUp:[0,1],KeyS:[0,-1],ArrowDown:[0,-1],KeyQ:[-1,0],KeyE:[1,0]},TURNS={KeyA:1,ArrowLeft:1,KeyD:-1,ArrowRight:-1};
/** Прыжок: скорость вверх и притяжение. Он поднимает на 1.2, поэтому с пола можно попасть и на ленту, и на верстак, и на куб. */
const SPRING=5.4,FALL=12,REACH=SPRING**2/2/FALL+STEP;
/** Скорость обычная и быстрая. Быстрой она становится, пока держат Shift или пока она включена клавишей Z. */
const PACE={walk:4,run:7.5};
/** Высота глаз сидя и там, где просвет самый низкий. Стоя она у каждого цеха своя, под рост его жителей. */
const EYE={sit:1.25,low:.25};
/** На что посетитель может сесть и как ему это предложить. В капсулу для зарядки он не садится. */
const SEATS={couch:'walk.sitCouch',seat:'walk.sitSeat',bench:'walk.sitBench'};
/** Левая и правая кнопки мыши вместе. */
const BOTH=3;
const {hypot,min,max,sin,cos,exp}=Math;
export class Walk{
 x=0;z=0;yaw=0;pitch=-.08;keys=new Set();stick=[0,0];seat=null;bob=0;
 /** y: высота ног, rise: скорость вверх, firm: стоит ли он на чём-нибудь, mount: куб, который его везёт, caught: зажат ли он предметом, lid: высота потолка над ним. */
 y=0;rise=0;firm=true;mount=null;caught=false;lid=Infinity;
 /** Идти вперёд просят две кнопки мыши, пока их держат, и колёсико, пока его не выключат. */
 pushed=false;cruise=false;
 /** tall: высота глаз стоя. */
 constructor(tall){this.tall=this.eye=tall}
 enter(L){this.L=L;this.stand();[this.x,this.z]=[L.door.x+1,L.door.z];this.yaw=Math.PI*.68;this.pitch=-.1;this.land();this.halt()}
 stand(){if(!this.seat)return;const s=this.seat;this.seat=null;s.taken=null;[this.x,this.z]=[s.front.x,s.front.z]}
 sit(s){this.seat=s;s.taken='you';this.x=s.x;this.z=s.z;this.yaw=s.yaw;this.pitch=-.05;this.land(s.y);this.halt()}
 /** Ставит ногами на пол, а на улице на землю, до которой от пола y. */
 land(y=0){this.y=y;this.rise=0;this.firm=true;this.mount=null}
 /** Останавливает всё, что ведёт посетителя вперёд. */
 halt(){this.keys.clear();this.pushed=this.cruise=false}
 /** «Вперёд» и «назад» выключают движение от колёсика, а поворачивать и шагать боком можно на ходу. Повтор от клавиши, которую держат давно, не считается. */
 press(code,again){if(!again&&STEPS[code]?.[1])this.cruise=false;this.keys.add(code)}
 /** Какие кнопки мыши сейчас нажаты. Две кнопки сильнее колёсика: отпустил их, и движение остановилось. */
 mouse(buttons){this.pushed=(buttons&BOTH)===BOTH;if(this.pushed)this.cruise=false}
 wheel(){this.cruise=!this.cruise}
 jump(){if(this.seat)this.stand();else if(this.firm){this.rise=SPRING;this.firm=false}}
 turn(dx,dy){this.yaw-=dx*.0042;this.pitch=max(-1.2,min(1.1,this.pitch-dy*.0042))}
 update(dt,ground){
  let [right,ahead]=this.stick;if(this.pushed||this.cruise)ahead++;for(const k of this.keys){const [r,f]=STEPS[k]??[0,0];right+=r;ahead+=f;this.yaw+=2.2*dt*(TURNS[k]??0)}
  const push=hypot(right,ahead),going=push>.1;if(going&&this.seat)this.stand();
  if(!this.seat){this.free(ground);this.ride(dt,ground,going);
   if(going){const v=(look.run||this.keys.has('ShiftLeft')?PACE.run:PACE.walk)*dt/max(1,push),s=sin(this.yaw),c=cos(this.yaw);this.shift((s*ahead-c*right)*v,(c*ahead+s*right)*v,ground);if(this.firm)this.bob+=dt*9}
   this.fall(dt,ground)}
  // Под аркой, под горкой, под веткой и под потолком посетитель пригибается.
  this.lid=ground.lid(this.x,this.z);  const h=this.seat?EYE.sit:max(EYE.low,min(this.tall+(going&&this.firm?sin(this.bob)*.03:0),ground.roof(this.x,this.z,this.y)-.12-this.y));this.eye+=(h-this.eye)*min(1,dt*(h<this.eye?14:9))}
 /** Если куб наехал на посетителя или мебель сменилась под ним, он оказывается сверху. Если туда не достать, ему просто не мешают выйти. */
 free(ground){const stops=()=>ground.stops(this.x,this.z,this.y),top=max(this.y,...stops().map(q=>q.top));if(top>this.y&&top<this.y+REACH)this.rest(top);this.caught=stops().length>0}
 shift(dx,dz,ground){const shut=(x,z)=>this.caught?ground.wall(x,z,this.y):ground.blocked(x,z,this.y);if(!shut(this.x+dx,this.z))this.x+=dx;if(!shut(this.x,this.z+dz))this.z+=dz}
 /** Куб везёт посетителя с собой, даже пока тот подпрыгнул. Если он стоит и никуда не идёт, его тянет к середине куба, чтобы не задеть арку. */
 ride(dt,ground,going){const m=this.mount,cube=m?.task.cube;if(!cube)return;this.shift(cube.x-m.x,cube.z-m.z,ground);const k=this.firm&&!going?1-exp(-4*dt):0;this.shift((cube.x-this.x)*k,(cube.z-this.z)*k,ground);m.x=cube.x;m.z=cube.z}
 /** Ставит на высоту top. Взгляд догоняет плавно, поэтому на ступеньке камера не дёргается. */
 rest(top){this.eye+=this.y-top;this.y=top;this.rise=max(0,this.rise);this.firm=!this.rise}
 fall(dt,ground){const from=this.y,held=this.firm,to=from+this.rise*dt-FALL*dt*dt/2;
  if(!held){if(this.rise>0&&ground.blocked(this.x,this.z,to)&&!this.caught)this.rise=0;else this.y=to;this.rise-=FALL*dt}
  const q=ground.under(this.x,this.z,max(from,this.y)),stays=held?q.top>=from-STEP:this.y<=q.top;
  if(stays)this.rest(q.top);else this.firm=false;
  if(this.firm)this.mount=q.task?{task:q.task,x:q.task.cube.x,z:q.task.cube.z}:null}
 place(cam){if(cam.fov!==64){cam.fov=64;cam.near=.1;cam.updateProjectionMatrix()}const c=cos(this.pitch),y=min(this.y+this.eye,this.lid-.05);cam.position.set(this.x,y,this.z);cam.lookAt(this.x+sin(this.yaw)*c,y+sin(this.pitch),this.z+cos(this.yaw)*c)}
 /** Есть ли между посетителем и этой точкой стена цеха: один из них на улице, а другой внутри. */
 apart(x,z){const out=(x,z)=>Math.abs(x)>this.L.W/2||Math.abs(z)>this.L.D/2;return out(x,z)!==out(this.x,this.z)}
 /** Что перед посетителем: задача, персонаж, доска или свободное место для отдыха. benches: скамейки на улице. */
 near(sim,benches){if(this.seat)return {text:ui('walk.stand'),act:'stand'};let best=null,bs=1e9;const s=Math.sin(this.yaw),c=Math.cos(this.yaw),look=(x,z,r,o)=>{const dx=x-this.x,dz=z-this.z,d=Math.hypot(dx,dz);if(d>r||this.apart(x,z))return;const a=(dx*s+dz*c)/(d||1);if(a<.75)return;const k=d*(2.2-a);if(k<bs){bs=k;best=o}};
  for(const t of sim.tasks)if(t.desk&&!t.moving&&t.status==='work')look(t.desk.x,t.desk.z,3,{text:ui('walk.task',{n:t.n}),task:t});
  for(const t of sim.shown)if(t.cube)look(t.cube.x,t.cube.z,2.2,{text:ui('walk.task',{n:t.n}),task:t});
  for(const p of Object.values(sim.people))if(p.waiting)look(p.x,p.z,3.2,{text:ui('walk.answer',{name:p.name}),task:p.task});else if(!p.task)look(p.x,p.z,2.4,{text:ui('walk.meet',{name:p.name}),person:p.id});
  for(const h of [...sim.L.rest,...benches])if(!h.taken&&SEATS[h.role])look(h.x,h.z,2.6,{text:ui(SEATS[h.role]),seat:h});
  for(const q of sim.L.safes)look(q.x,q.z,3.4,{text:ui('walk.safe'),safe:q.role});
  if(Math.abs(this.x)<5.5&&this.z<sim.L.board.z+6&&c<-.6)look(this.x+s,this.z+c,9,{text:ui('walk.board'),board:true});return best}
}
