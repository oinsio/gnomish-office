// Логика макета: кто где стоит, что делает и что говорит. Ни Three.js, ни имён моделей, ни готовых фраз здесь нет: фразы заданы ключами, их переводит i18n.js.
import {layout} from './layout.js';import {SHIFT,STAY,CUBE_COLORS} from './moves.js';
import {titles} from './factories.js';import {Crowd} from './crowd.js';
const NAMES=24;
const KIND={worker:{home:'rest'},cat:{home:'cats',name:['who.cat']},judge:{home:'judges',name:['who.judge']},arbiter:{home:'arbiters',name:['who.arbiter']}};

/** Поворот, при котором персонаж смотрит на точку. */
const toward=(p,to)=>Math.atan2(to.x-p.x,to.z-p.z);
/** Почему задача ждёт человека: escalation, checkpoint или infra. Если не ждёт, то null. */
export const stopReason=t=>t.status==='wait'&&!t.ask.answer?t.ask.kind??'escalation':null;
const short=s=>typeof s==='string'&&s.length>60?s.slice(0,59).replace(/\s+\S*$/,'')+'…':s;
export class Sim{
 now=0;waits=[];people={};tasks=[];events=[];shown=[];num=136;stored=0;riding=[];passed=[];rang=0;made={worker:0,cat:0,judge:0,arbiter:0};nextStart=0;seed=7;
 /** belted: кубы едут по ленте, и на каждом этапе работает свой гном. Иначе один гном ведёт задачу от начала до конца и носит куб в руках.
     crew: кто здесь работает, гномы или роботы. Здесь лежат мерки цеха и скорости. Имена в этом файле гномьи, но роботы живут по тем же правилам. */
 constructor(f,belted,crew){
  this.crew=crew;this.factory=f;this.stages=f.stages;this.cap=f.cap;this.backs=f.stages.flatMap((s,i)=>s.back==null?[]:[i]);const L=this.L=layout(f.stages,f.cap,belted,crew);this.crowd=crew.WIDE&&new Crowd(L.nav,crew,(x,z)=>x<L.door.x&&Math.abs(z-L.door.z)<crew.porch.half,()=>L.zones.flatMap(z=>z.floor).filter(d=>d.t));this.more=titles();
  for(const k of ['cat','judge','arbiter'])for(const h of L[KIND[k].home])this.settle(this.spawn(k,h),h);
  if(f.stopped){f.tasks.forEach(t=>this.add(t.title,t.body,{...t}));this.fill();return}
  // К началу показа фабрика уже кое-что сдала.
  for(let i=0;i<4;i++)this.add(...this.more()).status='done';
  // Начинаем с середины смены: задачи уже разошлись по этапам.
  const sum=f.stages.reduce((a,s)=>a+s.sec,0),pick=()=>{let r=this.rnd()*sum;return f.stages.findIndex(s=>(r-=s.sec)<0)};let left=this.wanted();
  for(const {at,...o} of f.tasks){const t=this.add(o.title,o.body,{...o,ask:o.ask&&{...o.ask},fork:o.fork&&{...o.fork}});
   if(t.status==='wait'){t.status='work';t.stage=at;const p=this.spawn('worker',L.door);this.run(t,p,at,0,true);[p.x,p.z]=[p.spot.x,p.spot.z]}else if(at!=null&&left>0){left--;this.start(t,at)}}
  while(left-->0)this.start(this.fresh(),pick());
  this.fill();if(this.wanted()===this.cap)for(let i=0;i<Math.max(3,f.cap/5);i++)this.fresh();
  // Каждый третий из отдыхающих уже спит.
  for(let i=0,sit=0,lie=0;i<this.spare();i++){const h=i%3===2&&L.mats[lie]?L.mats[lie++]:L.rest[sit++];if(h)this.settle(this.spawn('worker',h),h)}
 }
 rnd(){this.seed=(this.seed*16807)%2147483647;return this.seed/2147483647}
 start(t,i){t.stage=i;const p=this.spawn('worker',this.L.door),d=this.claim(i,t);p.trade=i;Object.assign(p,d.work);this.run(t,p,i,this.stages[i].sec*(.15+this.rnd()*.85))}
 spawn(kind,at){const n=this.made[kind]++,id=kind+n,base=KIND[kind].name;let look=n;if(kind==='cat'){const used=new Set(Object.values(this.people).filter(p=>p.kind==='cat').map(p=>p.look));look=0;while(used.has(look))look++}
  const p={id,kind,look,num:n+1,name:base||(n<NAMES?['gnome.'+n]:['who.numbered',{name:['gnome.'+n%NAMES],n:1+n/NAMES|0}]),x:at.x,z:at.z,y:0,yaw:at.yaw||0,cmd:'idle',say:null,path:[],task:null,carry:false,low:false,job:0};return this.people[id]=p}
 settle(p,h){p.home=h;h.taken=p.id;p.x=h.x;p.z=h.z;p.free=true;if(h.front)p.seat=h;this.relax(p,h)}
 /** Персонаж занял своё место и отдыхает. Гном, который просидит без работы слишком долго, захочет спать. */
 relax(p,h){p.yaw=h.yaw;p.low=false;p.cmd=h.pose;p.sleepAt=p.kind==='worker'&&h.pose==='rest'?this.now+this.crew.NAP.after+this.rnd()*this.crew.NAP.spread:Infinity;this.dirty=true}
 add(title,body='',o={}){const n=++this.num;const t={comments:[],status:'queue',stage:0,attempt:1,fail:{},phase:'',checks:[],...o,n,title,body,color:CUBE_COLORS[n%CUBE_COLORS.length]};this.tasks.push(t);this.dirty=true;return t}
 /** Выставляет задачи, которые готовы с самого начала. */
 fill(){for(const t of this.tasks)if(t.status==='done')this.show(t,this.niche())}
 /** Место на стеллаже для следующей готовой задачи. */
 niche(){const {shelf}=this.L;return shelf[this.stored++%shelf.length]}
 /** Ставит куб на стеллаж. Мест мало, поэтому он занимает место самого старого. */
 show(t,at){const old=this.shown.find(q=>q.cube===at);if(old)old.cube=null;this.shown=[...this.shown.filter(q=>q!==old),t];t.cube=at}
 fresh(){const t=this.add(...this.more());if(this.rnd()<.45){const {backs}=this,i=backs.length&&this.rnd()<.4?backs[this.rnd()*backs.length|0]:this.rnd()*this.stages.length|0,s=this.stages[i];t.fail={[i]:this.rnd()*(s.checks.length+(s.judge?1:0))|0}}
  const r=this.rnd(),at=this.rnd()*this.stages.length|0;if(r<.1)t.fork={at,q:'Доделать старый способ или сделать новый?',options:['Доделать старый','Сделать новый'],choice:r<.06?'Доделать старый':null,why:r<.06?'Так просит замысел: менять как можно меньше.':'В замысле об этом ничего не сказано.'};return t}
 wait(s){return new Promise(r=>this.waits.push({t:this.now+s,r}))}
 tick(dt){
  const {SPEED}=this.crew;this.now+=dt;if(this.waits.some(w=>w.t<=this.now)){const due=this.waits.filter(w=>w.t<=this.now);this.waits=this.waits.filter(w=>w.t>this.now);due.forEach(w=>w.r())}
  for(const p of Object.values(this.people)){if(p.sleepAt<=this.now)this.nap(p);const o=p.hop;if(o){o.t=Math.min(1,o.t+dt/o.fly);const t=Math.max(0,o.t);p.x=o.x0+(o.x-o.x0)*t;p.z=o.z0+(o.z-o.z0)*t;p.y=o.y0+(o.y-o.y0)*t+Math.sin(t*Math.PI)*o.rise;if(t===1){p.y=o.y;p.hop=null;if(o.then)p.cmd=o.then}else continue}if(p.leap)continue;
   let left=(p.kind==='cat'?SPEED.cat:SPEED[p.cmd]??SPEED.walk)*dt;
   if(this.crowd&&p.path.length&&p.cmd!=='back'&&p.path[0][2]==null){if(this.crowd.move(p,left,dt,Object.values(this.people)))this.arrived(p)}
   else while(p.path.length&&left>0){const [x,z,over]=p.path[0];if(over!=null){this.cross(p,x,z,over);break}const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d>.01&&p.cmd!=='back')p.yaw=Math.atan2(dx,dz);
    if(d<=left){p.x=x;p.z=z;left-=d;p.path.shift();if(!p.path.length)this.arrived(p)}else{p.x+=dx/d*left;p.z+=dz/d*left;left=0}}
   if(p.carry&&p.path.length)this.heave(p);
   // Земля ниже пола цеха, поэтому за воротами персонаж спускается.
   const out=-this.L.W/2-p.x;if(out>.9)p.y=this.crew.porch.height(out)}
  if(this.riding.length)this.roll(dt);
  if(!this.factory.stopped){this.feed();this.shift()}
 }
 /** Персонаж дошёл до конца своей дороги. */
 arrived(p){const f=p.arrive;p.arrive=null;f?.()}
 /** Лента везёт кубы друг за другом. Куб, который ещё не сняли, задерживает тех, кто едет за ним. */
 roll(dt){const {belt}=this.L,{BELT}=this.crew;let ahead=Infinity;for(const {ride} of this.riding.sort((a,b)=>b.ride.s-a.ride.s)){const was=ride.s,s=ride.s=Math.max(was,Math.min(was+BELT.speed*dt,ride.to,ahead-BELT.gap));Object.assign(ride,belt.at(s));ahead=s;
  for(const g of belt.gates)if(was<g.s&&s>=g.s)this.passed[g.i]=this.now;
  if(s>=ride.to&&ride.here){const come=ride.here;ride.here=null;come()}}}
/** Котёнок перед лентой: ждёт, пока рядом нет куба, и одним прыжком перелетает на другую сторону. */
 cross(p,x,z,s){if(!this.clear(s)){p.yaw=toward(p,{x,z});p.cmd='idle';return}
  p.leap=(async()=>{await this.hop(p,x,z,0,'leap');p.cmd=p.pace;p.path[0]=[x,z];p.leap=null})()}
 /** Не заденет ли котёнка куб, пока он перебирается через ленту в месте s. Куб, который гном ещё только ставит, может поехать в любую секунду. */
 clear(s){const {BELT,LEAP}=this.crew,far=BELT.speed*(LEAP.over.ready+LEAP.over.fly+.1);return !this.riding.some(({ride,cube})=>s>ride.s-LEAP.cube&&s<(cube===ride&&ride.to>ride.s?Math.min(ride.to,ride.s+far):ride.s+far)+LEAP.cube)}
 /** Подъезжает ли куб к арке i или стоит под ней. */
 scans(i){const {SCAN}=this.crew,{s}=this.L.belt.gates[i];return this.riding.some(({cube,ride})=>cube===ride&&ride.s>s-SCAN.before&&ride.s<s+SCAN.after)}
 walk(p,to,cmd='walk'){p.arrive?.();return new Promise(r=>{p.arrive=r;if(p.leap){p.leap.then(()=>{if(p.arrive===r)this.setOff(p,to,cmd)});return}if(p.cmd!=='sleep'||p.kind==='cat')return this.setOff(p,to,cmd);p.cmd='idle';p.low=true;p.path=[];this.wait(this.crew.NAP.wake).then(()=>{if(p.arrive===r)this.setOff(p,to,cmd)})})}
 /** Встаёт с места и отправляется в путь. С дивана спрыгивает, а с места, на которое входят (enter), просто сходит. */
 setOff(p,to,cmd){const go=p.carry?p.high>this.now?'hoist':'carry':cmd,seat=p.seat,from=seat?seat.front:p;p.seat=null;p.low=false;p.pace=go;if(seat&&!seat.enter){this.hop(p,from.x,from.z,0);p.hop.then=go}else{p.y=0;p.cmd=go;p.path=seat?[[from.x,from.z]]:[]}
  p.route=from=>{const out=this.L.nav.path(from,to.front||to,p.kind==='cat',this.crowd?.standing(p,Object.values(this.people)))||[];if(to.front)out.push([to.front.x,to.front.z]);else if(!out.length)out.push([to.x,to.z]);if(to.enter)out.push([to.x,to.z]);return out};
  p.path.push(...p.route(from))}
 /** Прыжок по дуге: на верстак, на лежанку, на диван и обратно, а у котёнка ещё и через ленту (leap). Перед прыжком приседают. */
 hop(p,x,z,y,cmd='jump'){const {LEAP,JUMP}=this.crew,{ready,fly,rise,after=.05}=cmd==='leap'?LEAP.over:p.kind==='cat'?LEAP.up:JUMP;p.cmd=cmd;p.yaw=toward(p,{x,z});p.hop={x0:p.x,z0:p.z,y0:p.y,x,z,y,rise,fly,t:-ready/fly};return this.wait(ready+fly+after)}
 say(p,text,tone='work'){p.say=text?{text,tone}:null}
 /** Свободный персонаж ближе всего к месту. Гнома на курпешке будят последним. Если все заняты, в дверь входит ещё один. trade: дело гнома, то есть номер его этапа. Гнома с тем же делом зовут первым, а чужого последним. */
 call(kind,at,trade){let best,bd=1e9;for(const p of Object.values(this.people))if(p.kind===kind&&p.free){const other=trade==null||p.trade===trade?0:p.trade==null?500:1e3,d=Math.hypot(p.x-at.x,p.z-at.z)+other+(p.home?.flat?1e4:0);if(d<bd){bd=d;best=p}}
  const p=best||this.spawn(kind,this.L.door.out);if(trade!=null)p.trade=trade;p.free=p.leaving=false;p.sleepAt=Infinity;p.job++;if(p.home){p.home.taken=null;p.home=null}return p}
 leave(p){this.say(p,null);p.task=null;p.free=true;p.cmd='idle';const h=this.spot(p);return h?this.occupy(p,h,++p.job):this.out(p)}
 /** Место, где персонажу можно отдохнуть. Гномов отдыхает столько, сколько у фабрики свободных мест, а остальные уходят. Уходит и котёнок, чей двойник уже отдыхает. */
 spot(p){const h=this.L[KIND[p.kind].home].find(h=>!h.taken);if(p.kind==='worker')return this.resting().length<this.spare()?h:null;
  return p.kind==='cat'&&Object.values(this.people).some(q=>q!==p&&q.kind==='cat'&&q.home&&q.look%this.crew.COATS===p.look%this.crew.COATS)?null:h}
 /** Сколько мест фабрики свободно: сколько ещё задач она может взять прямо сейчас. Правило взято из приложения, оно описано в спецификации workshop/staff. */
 spare(){return Math.max(0,this.cap-this.tasks.filter(t=>t.status==='work').length)}
 /** Гномы, которые отдыхают или идут отдыхать. */
 resting(){return Object.values(this.people).filter(p=>p.kind==='worker'&&p.home)}
 /** Следит, чтобы отдыхало столько гномов, сколько мест свободно. Лишний уходит домой, а если свободных гномов мало, входит новый или возвращается тот, кто шёл к двери. Гном, который ждёт куб у верстака, тоже свободен, поэтому замену ему не зовут. */
 shift(){const rest=this.resting(),spare=this.spare(),idle=Object.values(this.people).filter(p=>p.kind==='worker'&&p.free&&!p.leaving).length,need=rest.length>spare?-1:idle<spare?1:0;if(need!==this.need){this.need=need;this.shiftAt=this.now+SHIFT.after}if(!need||this.now<this.shiftAt||need>0&&this.L.rest.every(h=>h.taken))return;this.shiftAt=this.now+SHIFT.next;
  if(need>0)return this.leave(Object.values(this.people).find(p=>p.kind==='worker'&&p.leaving)??this.spawn('worker',this.L.door.out));
  const p=rest.find(p=>!p.home.flat)??rest[0];p.home.taken=null;p.home=null;this.out(p)}
 async out(p){const job=++p.job;p.leaving=true;p.sleepAt=Infinity;await this.walk(p,this.L.door);if(p.job!==job)return;
  // За дверью крыльцо и дорожка: гном уходит по ней домой.
  p.route=null;p.path=[[this.L.door.out.x,this.L.door.out.z]];p.cmd='walk';await new Promise(r=>p.arrive=r);if(p.job===job)delete this.people[p.id]}
 /** Идёт на своё место и отдыхает там. На диван гном запрыгивает, а на курпешку садится и потом ложится. Туда, куда входят, он просто приходит и поворачивается. */
 async occupy(p,h,job){p.leaving=false;p.home=h;h.taken=p.id;await this.walk(p,h);if(p.job!==job)return;
  if(h.front){p.seat=h;let ready;if(h.enter){p.cmd='idle';p.low=true;ready=this.wait(this.crew.NAP.lie)}else ready=this.hop(p,h.x,h.z,0);if(p.kind!=='cat')p.yaw=h.yaw;await ready;if(p.job!==job)return}this.relax(p,h)}
 /** Скоро ли этапу i понадобится гном: на прошлом этапе куб уже проверяют, а для первого этапа его несут к ленте. */
 expects(i){return this.tasks.some(t=>t.status==='work'&&(i===0?t.stage===0&&!t.desk:t.stage===i-1&&t.checks.some(c=>c.state!=='todo')))}
 /** Гном своего этапа ждёт следующий куб на месте. Если куба не видно или его долго нет, гном уходит. */
 async stay(p,at){if(!this.expects(p.trade))return this.leave(p);this.say(p,null);p.task=null;p.free=true;p.low=false;const job=++p.job;await this.walk(p,at);if(p.job!==job)return;p.yaw=0;p.cmd='idle';await this.wait(STAY);if(p.job===job)this.leave(p)}
 /** Гном давно сидит без работы, поэтому идёт спать на курпешку. Если все заняты, он посидит ещё. Робот засыпает там же, где заряжается. */
 nap(p){if(p.home.naps){p.sleepAt=Infinity;p.cmd='sleep';return}const mat=this.L.mats.find(h=>!h.taken);if(!mat){p.sleepAt=this.now+this.crew.NAP.after;return}p.sleepAt=Infinity;p.home.taken=null;this.occupy(p,mat,++p.job)}
 claim(i,t){const z=this.L.zones[i],d=z.desks.find(d=>!d.t)??this.stand(z)??this.borrow(z);d.t=t;t.desk=d;return d}
 /** Тумба у ближайшего соседнего этапа, если у своего мест не осталось. */
 borrow(z){const far=q=>Math.hypot(q.x+q.w/2-z.x-z.w/2,q.z-z.z);for(const q of this.L.zones.filter(q=>q!==z).sort((a,b)=>far(a)-far(b))){const d=this.stand(q);if(d)return d}}
 /** Свободная тумба у этапа z. Если её ещё не было, она появляется. Когда места для новой нет, ответа нет. */
 stand(z){const free=z.floor.find(d=>!d.t);if(free)return free;const d=this.crew.spill(z,z.floor.length);if(d){Object.assign(d,z.stop?.(d.cube.x));z.floor.push(d)}return d}
 async check(t,p,d){const c=this.call('cat',d),st=t.checks,bad=t.attempt===1?t.fail[t.stage]:null;t.phase=['phase.catRuns'];this.near(p,d.watch,'back');
  await this.walk(c,d.cat,'run');c.task=t;if(d.perch)await this.hop(c,d.perch.x,d.perch.z,d.perch.y);c.yaw=toward(c,d.cube);let ok=true;const n=st.filter(q=>q.by==='cat').length;
  for(let i=0;i<n&&ok;i++){const q=st[i];q.state='run';t.phase=q.name;c.cmd='inspect';this.say(c,short(q.name),'check');this.touch(t);await this.wait(1.7);ok=bad!==i;q.state=ok?'ok':'bad'}
  const q=st.find(q=>q.state==='bad');this.say(c,ok?['say.passed']:['say.failed',{name:short(q.name)}],ok?'ok':'bad');c.cmd=ok?'approve':'refuse';this.events.push({type:ok?'ok':'bad',x:d.x,z:d.z});this.touch(t);await this.wait(1.6);
  if(d.perch)await this.hop(c,d.cat.x,d.cat.z,0);this.leave(c);return ok}
 async trial(t,d){const q=t.checks.at(-1),j=this.call('judge',d);t.phase=['phase.judgeComes'];await this.walk(j,d.guest);j.task=t;j.yaw=-.3;j.cmd='judge';q.state='run';t.phase=q.name;this.say(j,q.name,'judge');this.touch(t);await this.wait(8);
  const ok=t.attempt>1||t.fail[t.stage]!==t.checks.length-1;q.state=ok?'ok':'bad';this.say(j,ok?['say.accepted']:['say.failed',{name:short(q.name)}],ok?'ok':'bad');j.cmd=ok?'approve':'refuse';this.events.push({type:ok?'ok':'bad',x:d.x,z:d.z});this.touch(t);await this.wait(ok?1.6:2.6);this.leave(j);return ok}
 // Развилка: арбитр выбирает один из вариантов гнома до продолжения работы. Не смог выбрать, значит решает человек.
 async consult(t,p,d,st){const f=t.fork;p.cmd='call';t.phase=['phase.fork'];this.say(p,['say.fork'],'fork');this.touch(t);
  const a=this.call('arbiter',d);await this.walk(a,d.guest);a.task=t;a.yaw=-.3;a.cmd='consult';p.cmd='think';t.phase=['phase.arbiter'];this.say(a,['say.compare'],'fork');this.touch(t);await this.wait(6);
  f.done=true;a.cmd=f.choice?'approve':'refuse';this.say(a,f.choice?['say.choice',{choice:f.choice}]:['say.noChoice'],f.choice?'fork':'bad');this.touch(t);await this.wait(3);this.leave(a);
  t.comments.push({who:['who.arbiter'],text:f.choice?['say.chose',{choice:f.choice,why:f.why}]:['say.didNotChoose',{why:f.why}]});if(!f.choice)t.ask={at:t.stage,q:f.q,options:f.options,why:f.why};else{this.work(t,p,st);await this.wait(st.sec*.6)}}
 work(t,p,st){this.put(t,p,t.desk.cube);p.yaw=0;p.low=t.desk.floor;p.cmd=st.cmd;t.phase=['action.'+st.cmd];this.say(p,t.phase);this.touch(t)}
 /** Несёт куб выше, если скоро поставит его на верстак или на ленту или если впереди мебель: иначе куб прошёл бы сквозь край. */
 heave(p){let left=0,from=[p.x,p.z];for(const q of p.path){left+=Math.hypot(q[0]-from[0],q[1]-from[1]);from=q}
  if(p.toTable&&left<1.6||this.L.nav.hit(p.x+Math.sin(p.yaw)*.6,p.z+Math.cos(p.yaw)*.6,.25))p.high=this.now+.35;p.cmd=p.high>this.now?'hoist':'carry'}
 /** Несёт куб к верстаку или к ленте. */
 async carryTo(p,to){p.toTable=true;await this.walk(p,to);p.toTable=false}
 /** Делает шаг, не разыскивая дорогу. */
 step(p,to,cmd){p.route=null;p.path=[[to.x,to.z]];p.cmd=cmd;return new Promise(r=>p.arrive=r)}
 /** Делает шаг к месту to, если стоит не на нём. */
 async near(p,to,cmd){if(Math.hypot(p.x-to.x,p.z-to.z)<.01)return;await this.step(p,to,cmd);p.cmd='idle'}
 /** Берёт куб со стола или с ленты: подходит, тянется и поднимает его выше края. С пола и из сундука берёт сразу. */
 async grab(t,p){const c=t.cube,{PLACE}=this.crew;p.low=false;if(!c||c.y<PLACE.top)return this.lift(t,p);const far=Math.hypot(p.x-c.x,p.z-c.z),near=PLACE.reach/far;if(far>PLACE.reach+.1)await this.step(p,{x:c.x+(p.x-c.x)*near,z:c.z+(p.z-c.z)*near},'walk');p.yaw=toward(p,c);
  const [before,after]=this.crew.SET.grab;p.cmd='grab';await this.wait(before);this.lift(t,p);await this.wait(after);p.high=this.now+.35}
 /** Ставит куб на стол или на ленту: тянется вперёд, опускает и убирает руки. На пол ставит сразу. */
 async set(t,p,at){if(at.y<this.crew.PLACE.top)return this.put(t,p,at);const [before,after]=this.crew.SET.set;p.cmd='set';await this.wait(before);this.put(t,p,at);await this.wait(after)}
 /** Ставит принесённый куб на своё рабочее место и отступает настолько, чтобы было удобно работать. */
 async unload(t,p){const d=t.desk;p.yaw=0;await this.set(t,p,d.cube);await this.near(p,d.work,'back')}
 /** Куб в руках. Если он из выдачи, она свободна для следующего. */
 lift(t,p){const from=this.L.chest.fronts.find(f=>f.taken===t);if(from)from.taken=null;p.carry=true;t.cube=null}
 /** Ставит куб на место: на верстак или на пол. */
 put(t,p,at){p.carry=false;t.cube=at}
 touch(t){t.v=(t.v||0)+1;this.dirty=true}
 /** Ведёт задачу по этапам. first: сколько секунд осталось работать на первом этапе, если задача уже стоит на верстаке. */
 async run(t,p,from=0,first,parked){
  p.task=t;t.who=p.id;t.status='work';
  for(let i=from,source=null;i<this.stages.length;){
   if(t.stage!==i){t.stage=i;t.attempt=1}this.plan(t);
   if(first==null&&!parked)p=await this.bring(t,p,i,source);
   const back=await this.stage(t,p,i,first,parked);first=null;parked=false;source=back==null?null:i;i=back??i+1}
  const last=t.desk;p.low=false;this.say(p,null);await this.grab(t,p);if(last){last.t=null;t.desk=null}t.moving=true;t.phase=['phase.store'];this.touch(t);const at=this.niche();await this.walk(p,at.front);p.yaw=Math.PI;p.cmd='idle';p.carry=false;this.show(t,at);t.moving=false;await this.wait(.6);
  p.yaw=0;p.cmd='cheer';t.status='done';t.doneAt=this.now;t.phase=['phase.done'];this.say(p,['say.done'],'ok');this.events.push({type:'party',x:p.x,z:p.z});this.touch(t);await this.wait(3);
  t.who=null;if(this.L.belt&&last)this.stay(p,last.work);else this.leave(p)}
 /** Список проверок этапа, пока ни одна не началась. */
 plan(t){const st=this.stages[t.stage];t.checks=[...st.checks.map(c=>({...c,by:'cat',state:'todo'})),...(st.judge?[{...st.judge,by:'judge',state:'todo'}]:[])]}
 /** Задача попадает на этап i. source: этап, который вернул её назад. Возвращает гнома, который теперь её ведёт. */
 async bring(t,p,i,source){this.say(p,null);if(this.L.belt&&source==null)return this.ride(t,p,i);
  const from=t.desk;await this.grab(t,p);const d=this.claim(i,t);if(from)from.t=null;t.moving=true;t.phase=source==null?['phase.carry']:['phase.giveBack',{stage:this.stages[i].name}];this.touch(t);
  if(source!=null)for(const [x,z] of this.L.returns.find(q=>q.from===source).path)await this.walk(p,{x,z});
  if(!this.L.belt){await this.carryTo(p,d.gnome);t.moving=false;return p}
  // С лентой гном отдаёт задачу хозяину этапа, а сам идёт обратно к своему верстаку.
  const next=this.meet(t,i,d.guest,d.cube);await this.carryTo(p,d.gnome);await this.unload(t,p);this.stay(p,from.work);t.who=next.id;await next.there;await this.walk(next,d.work);t.moving=false;return next}
 /** Зовёт гнома этапа i в место at. Он идёт не спеша, а куб, если приедет раньше, его подождёт. Дойдя, он останавливается лицом к месту look, где будет куб. there исполнится, когда он дойдёт. */
 meet(t,i,at,look){const p=this.call('worker',at,i);p.task=t;p.there=this.walk(p,at).then(()=>{p.yaw=toward(p,look);p.cmd='idle'});return p}
 /** Гном ставит куб на ленту, она везёт его к следующему этапу, а там куб снимает другой гном. */
 async ride(t,p,i){const {belt,zones}=this.L,{BELT}=this.crew,from=t.desk,was=zones[i-1],start=from??(was?was.stop(was.x+was.w/2):belt.load),d=this.claim(i,t);
  while(this.riding.some(q=>Math.abs(q.ride.s-start.s)<BELT.gap))await this.wait(.2);
  // Место на ленте занято с той минуты, как гном взял куб, поэтому чужой куб на него не наедет.
  const ride=t.ride={s:start.s,to:start.s};this.riding.push(t);
  // Следующего гнома зовут заранее: пока куб едет, он успеет дойти. Если он встал с дивана, туда сядет этот гном.
  const next=this.meet(t,i,d.pick,belt.at(d.s));await this.grab(t,p);t.moving=true;t.phase=['phase.rides'];this.touch(t);
  await this.carryTo(p,start.pick);p.yaw=Math.PI;await this.set(t,p,Object.assign(ride,belt.at(ride.s)));const come=new Promise(r=>ride.here=r);ride.to=d.s;if(from)from.t=null;t.who=next.id;this.stay(p,from?.work??start.pick);await next.there;await come;await this.wait(.15);
  await this.grab(t,next);this.riding=this.riding.filter(q=>q!==t);await this.carryTo(next,d.gnome);t.moving=false;return next}
 /** Работа и проверки на одном этапе. Если задачу нужно вернуть, отвечает номером прошлого этапа. */
 async stage(t,p,i,first,parked){const st=this.stages[i],due=()=>t.ask?.at===i&&!t.ask.answer,
  // На контрольной точке человек смотрит готовый этап, поэтому работа над ним уже не повторяется.
  atCheckpoint=()=>t.ask?.kind==='checkpoint';if(parked&&atCheckpoint())t.checks.forEach(c=>c.state='ok');
  for(;;){
   if(!parked){this.plan(t);if(p.carry)await this.unload(t,p);await this.near(p,t.desk.work,'walk');p.yaw=0;this.work(t,p,st);await this.wait(first??st.sec*(.7+this.rnd()*.6));first=null}
   if(!parked&&t.fork?.at===i&&!t.fork.done)await this.consult(t,p,t.desk,st);
   if(parked||due()&&!atCheckpoint()){await this.park(t,p,parked);parked=false;if(atCheckpoint())return null;continue}
   p.cmd='idle';this.say(p,null);
   if(await this.check(t,p,t.desk)&&(!st.judge||await this.trial(t,t.desk))){if(due())await this.park(t,p);return null}
   if(st.back==null){t.attempt++;continue}
   // Ошибка сделана раньше, поэтому переделывают не этот этап, а прошлый.
   const stage=this.stages[st.back].name;delete t.fail[i];t.comments.push({who:p.name,text:['say.gaveBack',{stage}]});this.say(p,['say.giveBack',{stage}],'bad');this.touch(t);await this.wait(1.4);return st.back}}
 // Задача с вопросом отложена и не занимает место в работе: вместо неё фабрика берёт следующую.
 async park(t,p,already){
  if(already)this.lift(t,p);else await this.grab(t,p);
  const s=p.spot=this.L.wait.find(s=>!s.taken)||this.L.wait.at(-1);s.taken=p.id;if(t.desk){t.desk.t=null;t.desk=null}p.waiting=true;t.status='wait';const kind=stopReason(t);t.phase=['phase.'+kind];if(!t.asked){t.asked=true;t.comments.push({who:p.name,text:t.ask.q})}this.say(p,['say.'+kind],'ask');this.touch(t);
  if(already)this.put(t,p,s.cube);else await this.leaveAside(t,p,s);p.yaw=s.yaw;p.cmd='call';this.rang=this.now;
  if(!t.ask.answer)await new Promise(r=>t.answered=r);
  t.status='queue';t.phase=['phase.answered'];p.waiting=false;p.cmd='approve';this.say(p,['say.thanks'],'ok');this.touch(t);await this.wait(1.6);p.cmd='idle';this.say(p,null);
  await new Promise(r=>t.resume=r);t.resume=null;s.taken=null;t.status='work';if(kind==='checkpoint')return;t.phase=['phase.back'];const d=this.claim(t.stage,t);t.moving=true;this.touch(t);await this.grab(t,p);await this.carryTo(p,d.gnome);t.moving=false}
 /** Приносит куб на место ожидания s. Гном кладёт его рядом с собой на пол, а робот сначала подходит к тумбе (drop), ставит куб и отступает. */
 async leaveAside(t,p,s){await this.walk(p,s.drop??s);if(s.drop){p.yaw=toward(p,s.cube);await this.set(t,p,s.cube);await this.near(p,s,'back')}else this.put(t,p,s.cube)}
 answer(t,text){if(t.status!=='wait'||t.ask.answer)return;t.ask.answer=text;t.comments.push({who:['who.you'],text});t.answered?.()}
 /** Сколько мест фабрика сейчас займёт задачами. Доли из load сменяют друг друга раз в минуту, поэтому видно, как гномы уходят отдыхать и возвращаются. */
 wanted(){const {load=[1]}=this.factory;return Math.max(1,Math.round(this.cap*load[(this.now/60|0)%load.length]))}
 feed(){if(this.now<this.nextStart)return;let busy=0,queue=[];for(const t of this.tasks)if(t.status==='work')busy++;else if(t.status==='queue')queue.push(t);
  // Очередь растёт, только когда заняты все места: свободная фабрика берёт задачу сразу.
  const want=this.wanted();if(want===this.cap?queue.length<3:!queue.length&&busy<want)this.fresh();if(busy>=this.cap)return;this.nextStart=this.now+.8;const back=queue.find(t=>t.resume);if(back){back.status='work';back.resume();return}
  const {fronts,cubes,one}=this.L.chest,t=queue.find(t=>!t.ask?.answer),n=one?fronts.findIndex(f=>!f.taken):t?.n%fronts.length;if(!t||!(n>=0))return;const front=fronts[n];front.taken=t;t.status='work';t.phase=['phase.takes'];const b={x:this.L.board.x+(t.n%7-3)*this.L.board.step,z:this.L.board.z},p=this.call('worker',b,this.L.belt?'new':null);p.task=t;t.who=p.id;this.touch(t);
  this.walk(p,b).then(async()=>{p.yaw=Math.PI;p.cmd='take';this.say(p,['say.takes']);await this.wait(1.7);
   // Куб для новой задачи лежит в сундуке. В руках у гнома он загорается и получает номер.
   this.say(p,null);t.phase=['phase.cube'];this.touch(t);await this.walk(p,front);p.yaw=Math.PI;p.cmd='idle';t.cube=cubes[n];await this.wait(.7);this.run(t,p)})}
}
