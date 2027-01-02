// Полёт дрона: разгон, остановка, наклон, препятствия, край мира и возвращение на площадку. О камере, клавишах и внешнем виде этот файл не знает.
const {sin,cos,min,max,hypot,atan2,exp,abs,sqrt,PI}=Math;
/** r: радиус, которым дрон касается домов, low: ниже этого над землёй он не опускается. Скорости в мерах за секунду. indoors: во сколько раз он медленнее в цехе. */
export const CRAFT={r:.72,low:.55,speed:9,fast:17,indoors:.55,climb:5,turn:1.7,home:15,hover:2.6};
/** Что дрон делает: стоит, взлетает, слушается человека, возвращается сам или садится. */
export const PHASE={parked:'parked',rising:'rising',free:'free',home:'home',landing:'landing'};
const wrap=a=>atan2(sin(a),cos(a)),ease=(k,dt)=>1-exp(-k*dt),AXES=['x','y','z'];
/** Насколько вперёд дрон смотрит, в секундах пути, и какую долю скорости оставляет, если там стена. */
const AHEAD=[[.06,0],[.13,.15],[.2,.35],[.3,.6],[.42,.85]],OUT=[[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0]];
/** На сколько вперёд дрон проверяет дорогу из цеха и на какие углы пробует отвернуть. */
const SCOUT=2,ASIDE=[0,.35,-.35,.7,-.7,1.1,-1.1,1.5,-1.5];
/** Ничего не нажато. */
export const STILL={ahead:0,side:0,up:0,turn:0,fast:false};
export class Flight{
 phase=PHASE.parked;v={x:0,y:0,z:0};rate=0;spin=0;lean={pitch:0,roll:0};charge=1;back=false;time=0;escape=null;
 /** pad: место, где дрон стоит: x, y, z середины корпуса и yaw. */
 constructor(space,pad){Object.assign(this,{space,pad});this.p={x:pad.x,y:pad.y,z:pad.z};this.yaw=pad.yaw}
 get flying(){return this.phase!==PHASE.parked}
 get speed(){return hypot(this.v.x,this.v.y,this.v.z)}
 /** Высота над площадью. */
 get height(){return max(0,this.p.y-this.pad.y)}
 /** Одна клавиша и для взлёта, и для возвращения. Если нажать её на обратном пути, дрон снова слушается человека. */
 toggle(){this.phase={parked:PHASE.rising,rising:PHASE.home,free:PHASE.home,home:PHASE.free,landing:PHASE.free}[this.phase];this.back=false;this.escape=null}
 recall(){if(this.phase===PHASE.rising||this.phase===PHASE.free)this.toggle()}
 update(dt,want=STILL){this.time+=dt;const was={...this.v};this[this.phase](dt,want);this.tip(dt,was)}
 parked(dt){this.spin=max(0,this.spin-dt*.55);this.charge=min(1,this.charge+dt*.02);this.halt();const k=ease(5,dt);for(const a of AXES)this.p[a]+=(this.pad[a]-this.p[a])*k;this.yaw+=wrap(this.pad.yaw-this.yaw)*k}
 /** Сначала раскручиваются винты, потом дрон поднимается. Если человек уже просит вверх, управление сразу у него. */
 rising(dt,want){this.spin=min(1,this.spin+dt*.95);if(this.spin<.9)return;const to=this.pad.y+CRAFT.hover;this.seek(dt,{x:0,y:min(2.2,max(.25,(to-this.p.y)*1.8)),z:0},3);this.p.y+=this.v.y*dt;if(to-this.p.y<.12||this.p.y-this.pad.y>1.1&&(want.up||want.ahead||want.side))this.phase=PHASE.free}
 free(dt,want){const out=this.space.beyond(this.p.x,this.p.z);if(out>0)this.back=true;else if(out<-9)this.back=false;if(this.back)want=this.homeward();
  const pace=(want.fast?CRAFT.fast:CRAFT.speed)*(this.space.hall.within(this.p)?CRAFT.indoors:1),l=max(1,hypot(want.ahead,want.side)),s=sin(this.yaw),c=cos(this.yaw),a=want.ahead/l*pace,b=want.side/l*pace;this.rate+=((want.turn??0)*CRAFT.turn-this.rate)*ease(6,dt);this.yaw+=this.rate*dt;
  const moving=want.ahead||want.side;this.seek(dt,{x:s*a-c*b,y:want.up*(want.fast?CRAFT.climb*1.6:CRAFT.climb),z:c*a+s*b},moving?1.9:1.5);this.drain(dt);this.glide(dt);
  // Человек сам опустил дрон на площадку.
  if(want.up<0&&this.overPad(.5)&&this.p.y-this.pad.y<.75)this.phase=PHASE.landing}
 /** У края мира дрон сам разворачивается к середине и летит обратно. */
 homeward(){const {x,z}=this.space.mid,a=wrap(atan2(x-this.p.x,z-this.p.z)-this.yaw);return {...STILL,turn:max(-1,min(1,a*1.6)),ahead:max(.12,cos(a))}}
 /** Дорога домой: подняться выше крыш, долететь по прямой и встать над площадкой. */
 home(dt){const way=this.space.hall.out(this.p);if(way)return this.leave(dt,way);const {p,pad,space}=this,dx=pad.x-p.x,dz=pad.z-p.z,d=hypot(dx,dz);if(d<.12&&hypot(this.v.x,this.v.z)<.6){this.phase=PHASE.landing;return}
  const lid=this.covered();if(lid){this.escape??=this.exit();const {x,z}=this.escape,l=hypot(x-p.x,z-p.z)||1,k=min(5,l*2)/l;if(l<.3)this.escape=null;this.face(dt,x-p.x,z-p.z);this.seek(dt,{x:(x-p.x)*k,y:0,z:(z-p.z)*k},3);return this.glide(dt)}this.escape=null;
  let high=pad.y+4;if(d>1)for(let s=0;s<=d;s+=.8)high=max(high,space.roof(p.x+dx*s/d,p.z+dz*s/d,1.6)+2.2);high=min(high,space.top);
  // Вблизи площадки он снижается по дуге, а вдали держит высоту.
  const clear=p.y>high-.8,pace=clear?min(CRAFT.home,sqrt(7*d),d*1.4):0;if(d>1.5)this.face(dt,dx,dz);else this.face(dt,sin(pad.yaw),cos(pad.yaw));
  this.seek(dt,{x:dx/(d||1)*pace,y:max(-4,min(7,(high-p.y)*1.1)),z:dz/(d||1)*pace},2.4);this.drain(dt);this.glide(dt)}
 /** Дорога из цеха. Пока дрон не поднялся над мебелью, в сторону он почти не движется. */
 leave(dt,to){const {p}=this,dx=to.x-p.x,dz=to.z-p.z,d=hypot(dx,dz),pace=min(5,d*1.8)*max(.2,1-max(0,to.y-p.y)),[x,z]=d>.6?this.dodge(dx/d,dz/d,d):[dx,dz];if(d>.6)this.face(dt,x,z);this.seek(dt,{x:x*pace,y:max(-3,min(3,(to.y-p.y)*2)),z:z*pace},3);this.glide(dt)}
 /** Если впереди столбик или цепь, берёт в сторону ровно настолько, чтобы их обойти. x и z: направление, d: сколько осталось. */
 dodge(x,z,d){const {p,space}=this,far=min(d,SCOUT);for(const a of ASIDE){const s=sin(a),c=cos(a),u=x*c+z*s,w=z*c-x*s;if(space.open(p,{x:p.x+u*far,y:p.y,z:p.z+w*far},CRAFT.r))return [u,w]}return [x,z]}
 landing(dt){const {p,pad}=this,h=p.y-pad.y,a=wrap(pad.yaw-this.yaw);this.rate=0;this.yaw+=max(-1.4*dt,min(1.4*dt,a*ease(3,dt)));const level=abs(a)<.12&&hypot(pad.x-p.x,pad.z-p.z)<.2;this.seek(dt,{x:(pad.x-p.x)*2,y:-min(3.2,max(.16,(h-(level?0:.7))*(level||h>.75?.9:0))),z:(pad.z-p.z)*2},4);for(const k of AXES)p[k]+=this.v[k]*dt;if(p.y<=pad.y+.004){p.y=pad.y;this.phase=PHASE.parked}}
 // ─── Из чего складывается движение ───
 halt(){for(const a of AXES)this.v[a]=0;this.rate=0}
 drain(dt){this.charge=max(.12,this.charge-dt/420)}
 overPad(r){return hypot(this.p.x-this.pad.x,this.p.z-this.pad.z)<r}
 /** Скорость плавно догоняет нужную, поэтому дрон разгоняется и останавливается без рывка. Вверх и вниз он отзывается быстрее, иначе трудно выбрать высоту. */
 seek(dt,to,k){for(const a of AXES)this.v[a]+=(to[a]-this.v[a])*ease(a==='y'?max(k,3.4):k,dt)}
 face(dt,x,z){const a=wrap(atan2(x,z)-this.yaw);this.rate+=(max(-2,min(2,a*2.2))-this.rate)*ease(5,dt);this.yaw+=this.rate*dt}
 /** Нет ли над дроном крыши, моста или ветки. */
 covered(){return this.space.roof(this.p.x,this.p.z,CRAFT.r)>this.p.y+.3}
 /** Ближайшее место сбоку, откуда можно подняться. */
 exit(){const {p,space}=this;for(let d=2;d<40;d+=1)for(let i=0;i<20;i++){const a=i*PI/10,to={x:p.x+sin(a)*d,y:p.y,z:p.z+cos(a)*d};if(space.roof(to.x,to.z,CRAFT.r+.4)<p.y&&space.open(p,to,CRAFT.r))return to}return {x:p.x+(this.pad.x-p.x)*.1,z:p.z+(this.pad.z-p.z)*.1}}
 /** Двигает дрон и не пускает его в стены. Перед препятствием он заранее тормозит, а вдоль стены скользит. */
 glide(dt){const {p,v,space}=this,r=CRAFT.r;if(space.blocked(p.x,p.y,p.z,r))return this.unstick(dt);
  let met=false;const ahead=(axes,far)=>{for(const [t,k] of AHEAD){const q={...p};for(const a of axes)q[a]+=v[a]*t;if(space.blocked(q.x,q.y,q.z,r)){for(const a of axes)v[a]+=v[a]*(k-1)*ease(far,dt);return true}}return false};for(const a of AXES)if(abs(v[a])>.05&&ahead([a],15))met=true;if(!met)ahead(AXES,8);
  const n=max(1,Math.ceil(this.speed*dt/.2));for(let i=0;i<n;i++)for(const a of AXES){const q={...p};q[a]+=v[a]*dt/n;if(space.blocked(q.x,q.y,q.z,r)&&!this.around(q,a)){v[a]=0;continue}Object.assign(p,q)}
  const low=this.overPad(1.5)?this.pad.y+.05:space.ground(p.x,p.z,1.6)+CRAFT.low;if(v.y<0)v.y=max(v.y,-max(0,p.y-low)*2.6);if(p.y<low){const y=p.y+(low-p.y)*ease(8,dt);if(!space.blocked(p.x,y,p.z,r))p.y=y}
  if(p.y>space.top-6&&v.y>0)v.y*=max(0,(space.top-p.y)/6);
  // Машины, поезда и грузовые дроны не стоят на месте, поэтому они мягко отталкивают дрон.
  for(const [x,y,z,R] of space.movers(p)){const d=hypot(p.x-x,p.y-y,p.z-z),gap=R+r-d;if(gap>0&&d>.01){const q={x:p.x+(p.x-x)/d*gap,y:p.y+(p.y-y)/d*gap,z:p.z+(p.z-z)/d*gap};if(!space.blocked(q.x,q.y,q.z,r*.8))Object.assign(p,q);else p.y+=gap}}}
 /** Задев угол только краем, дрон чуть отходит вбок или вверх и летит дальше. */
 around(q,a){for(const d of [.06,.14,.26])for(const b of AXES)if(b!==a)for(const s of b==='y'?[1]:[1,-1]){const w={...q,[b]:q[b]+s*d};if(!this.space.blocked(w.x,w.y,w.z,CRAFT.r)){q[b]=w[b];return true}}return false}
 /** Если дрон всё же вдавило в препятствие, он выходит туда, где ближе всего свободно. */
 unstick(dt){const {p,space}=this;this.halt();for(let d=.2;d<4;d+=.2)for(const [x,y,z] of OUT)if(!space.blocked(p.x+x*d,p.y+y*d,p.z+z*d,CRAFT.r)){const k=min(1,4*dt/d);p.x+=x*d*k;p.y+=y*d*k;p.z+=z*d*k;return}p.y+=4*dt}
 /** Наклон: на ходу нос ниже, при торможении выше, в повороте дрон ложится на бок. */
 tip(dt,was){const s=sin(this.yaw),c=cos(this.yaw),part=(x,z)=>[s*x+c*z,s*z-c*x],[f,b]=part(this.v.x,this.v.z),[af,ab]=part((this.v.x-was.x)/dt,(this.v.z-was.z)/dt),fly=this.flying&&this.spin>.5,lim=q=>max(-.5,min(.5,q)),sway=fly?.012:0,k=ease(5,dt);
  this.lean.pitch+=((fly?lim(f*.014+af*.022):0)+sway*sin(this.time*1.3)-this.lean.pitch)*k;this.lean.roll+=((fly?lim(b*.014+ab*.022-this.rate*min(1,abs(f)/8)*.2):0)+sway*sin(this.time*1.7+1)-this.lean.roll)*k}}
