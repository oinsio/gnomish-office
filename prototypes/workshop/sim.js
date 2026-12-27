// Логика макета: кто где стоит, что делает и что говорит. Ни Three.js, ни имён моделей, ни готовых фраз здесь нет: фразы заданы ключами, их переводит i18n.js.
import {layout,workplace} from './layout.js';import {JUMP,NAP,SPEED,CUBE_COLORS} from './moves.js';
import {titles} from './factories.js';
const TABLE=.85;
const NAMES=24;
const KIND={worker:{home:'rest'},cat:{home:'cats',name:['who.cat']},judge:{home:'judges',name:['who.judge']},arbiter:{home:'arbiters',name:['who.arbiter']}};

// Сколько есть окрасов котят. Новый котёнок получает свободный окрас, а двойник отдыхающего уходит в дверь.
const COATS=15;
/** Поворот, при котором персонаж смотрит на точку. */
const toward=(p,to)=>Math.atan2(to.x-p.x,to.z-p.z);
/** Почему задача ждёт человека: escalation, checkpoint или infra. Если не ждёт, то null. */
export const stopReason=t=>t.status==='wait'&&!t.ask.answer?t.ask.kind??'escalation':null;
const short=s=>typeof s==='string'&&s.length>60?s.slice(0,59).replace(/\s+\S*$/,'')+'…':s;
export class Sim{
 now=0;waits=[];people={};tasks=[];events=[];shown=[];num=136;shelf=0;made={worker:0,cat:0,judge:0,arbiter:0};nextStart=0;seed=7;
 constructor(f){
  this.factory=f;this.stages=f.stages;this.cap=f.cap;const L=this.L=layout(f.stages,f.cap);this.more=titles();
  for(const k of ['cat','judge','arbiter'])for(const h of L[KIND[k].home])this.settle(this.spawn(k,h),h);
  if(f.stopped){f.tasks.forEach(t=>this.add(t.title,t.body,{...t}));this.fill();return}
  // К началу показа фабрика уже кое-что сдала.
  for(let i=0;i<4;i++)this.add(...this.more()).status='done';
  // Начинаем с середины смены: задачи уже разошлись по этапам.
  const sum=f.stages.reduce((a,s)=>a+s.sec,0),pick=()=>{let r=this.rnd()*sum;return f.stages.findIndex(s=>(r-=s.sec)<0)};let left=f.cap;
  for(const {at,...o} of f.tasks){const t=this.add(o.title,o.body,{...o,ask:o.ask&&{...o.ask},fork:o.fork&&{...o.fork}});
   if(t.status==='wait'){t.status='work';t.stage=at;const p=this.spawn('worker',L.door);this.run(t,p,at,0,true);[p.x,p.z]=[p.spot.x,p.spot.z]}else if(at!=null&&left>0){left--;this.start(t,at)}}
  while(left-->0)this.start(this.fresh(),pick());
  this.fill();for(let i=0;i<Math.max(3,f.cap/5);i++)this.fresh();
  for(const spots of [L.rest,L.mats])spots.slice(0,Math.ceil(spots.length/3)).forEach(h=>this.settle(this.spawn('worker',h),h));
 }
 rnd(){this.seed=(this.seed*16807)%2147483647;return this.seed/2147483647}
 start(t,i){t.stage=i;const p=this.spawn('worker',this.L.door),d=this.claim(i,t);Object.assign(p,d.gnome);this.run(t,p,i,this.stages[i].sec*(.15+this.rnd()*.85))}
 spawn(kind,at){const n=this.made[kind]++,id=kind+n,base=KIND[kind].name;let look=n;if(kind==='cat'){const used=new Set(Object.values(this.people).filter(p=>p.kind==='cat').map(p=>p.look));look=0;while(used.has(look))look++}
  const p={id,kind,look,num:n+1,name:base||(n<NAMES?['gnome.'+n]:['who.numbered',{name:['gnome.'+n%NAMES],n:1+n/NAMES|0}]),x:at.x,z:at.z,y:0,yaw:at.yaw||0,cmd:'idle',say:null,path:[],task:null,carry:false,low:false,job:0};return this.people[id]=p}
 settle(p,h){p.home=h;h.taken=p.id;p.x=h.x;p.z=h.z;p.free=true;if(h.front)p.seat=h;this.relax(p,h)}
 /** Персонаж занял своё место и отдыхает. Гном, который просидит без работы слишком долго, захочет спать. */
 relax(p,h){p.yaw=h.yaw;p.low=false;p.cmd=h.pose;p.sleepAt=p.kind==='worker'&&h.pose==='rest'?this.now+NAP.after+this.rnd()*NAP.spread:Infinity;this.dirty=true}
 add(title,body='',o={}){const n=++this.num;const t={comments:[],status:'queue',stage:0,attempt:1,fail:{},phase:'',checks:[],...o,n,title,body,color:CUBE_COLORS[n%CUBE_COLORS.length]};this.tasks.push(t);this.dirty=true;return t}
 /** Выставляет задачи, которые готовы с самого начала. */
 fill(){for(const t of this.tasks)if(t.status==='done')this.show(t,this.niche())}
 /** Место в витрине для следующей готовой задачи. */
 niche(){const {vitrine}=this.L;return vitrine[this.shelf++%vitrine.length]}
 /** Ставит куб в витрину. Мест мало, поэтому он занимает место самого старого. */
 show(t,at){const old=this.shown.find(q=>q.cube===at);if(old)old.cube=null;this.shown=[...this.shown.filter(q=>q!==old),t];t.cube=at}
 fresh(){const t=this.add(...this.more());if(this.rnd()<.45){const i=this.rnd()*this.stages.length|0,s=this.stages[i];t.fail={[i]:this.rnd()*(s.checks.length+(s.judge?1:0))|0}}
  const r=this.rnd(),at=this.rnd()*this.stages.length|0;if(r<.1)t.fork={at,q:'Доделать старый способ или сделать новый?',options:['Доделать старый','Сделать новый'],choice:r<.06?'Доделать старый':null,why:r<.06?'Так просит замысел: менять как можно меньше.':'В замысле об этом ничего не сказано.'};return t}
 wait(s){return new Promise(r=>this.waits.push({t:this.now+s,r}))}
 tick(dt){
  this.now+=dt;if(this.waits.some(w=>w.t<=this.now)){const due=this.waits.filter(w=>w.t<=this.now);this.waits=this.waits.filter(w=>w.t>this.now);due.forEach(w=>w.r())}
  for(const p of Object.values(this.people)){if(p.sleepAt<=this.now)this.nap(p);const o=p.hop;if(o){o.t=Math.min(1,o.t+dt/JUMP.fly);const t=Math.max(0,o.t);p.x=o.x0+(o.x-o.x0)*t;p.z=o.z0+(o.z-o.z0)*t;p.y=o.y0+(o.y-o.y0)*t+Math.sin(t*Math.PI)*.55;if(t===1){p.y=o.y;p.hop=null;if(o.then)p.cmd=o.then}else continue}
   let left=(p.kind==='cat'?5:SPEED[p.cmd]??SPEED.walk)*dt;
   while(p.path.length&&left>0){const [x,z]=p.path[0],dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d>.01)p.yaw=Math.atan2(dx,dz);
    if(d<=left){p.x=x;p.z=z;left-=d;p.path.shift();if(!p.path.length){const f=p.arrive;p.arrive=null;f?.()}}else{p.x+=dx/d*left;p.z+=dz/d*left;left=0}}
   // Земля ниже пола цеха, поэтому за крыльцом персонаж спускается по ступеням.
   const down=-this.L.W/2-1.2-p.x;if(down>-.3)p.y=-.9*Math.max(0,Math.min(1,down/1.3))}
  if(!this.factory.stopped)this.feed();
 }
 walk(p,to,cmd='walk'){p.arrive?.();return new Promise(r=>{p.arrive=r;if(p.cmd!=='sleep'||p.kind==='cat')return this.setOff(p,to,cmd);p.cmd='idle';p.low=true;p.path=[];this.wait(NAP.wake).then(()=>{if(p.arrive===r)this.setOff(p,to,cmd)})})}
 /** Встаёт с места и отправляется в путь. С дивана спрыгивает, с курпешки просто сходит. */
 setOff(p,to,cmd){const go=p.carry?'carry':cmd,seat=p.seat,from=seat?seat.front:p,out=[];p.seat=null;p.low=false;if(seat&&!seat.flat){this.hop(p,from.x,from.z,0);p.hop.then=go}else{p.y=0;p.cmd=go;if(seat)out.push([from.x,from.z])}
  out.push(...this.L.nav.path(from,to.front||to)||[]);if(to.front)out.push([to.front.x,to.front.z]);else if(!out.length)out.push([to.x,to.z]);if(to.flat)out.push([to.x,to.z]);p.path=out}
 /** Прыжок по дуге: на верстак, на лежанку, на диван и обратно. Гном сначала приседает. */
 hop(p,x,z,y){const ready=p.kind==='cat'?0:JUMP.ready;p.cmd='jump';p.yaw=toward(p,{x,z});p.hop={x0:p.x,z0:p.z,y0:p.y,x,z,y,t:-ready/JUMP.fly};return this.wait(ready+JUMP.fly+.05)}
 say(p,text,tone='work'){p.say=text?{text,tone}:null}
 /** Свободный персонаж ближе всего к месту. Гнома на курпешке будят последним. Если все заняты, в дверь входит ещё один. */
 call(kind,at){let best,bd=1e9;for(const p of Object.values(this.people))if(p.kind===kind&&p.free){const d=Math.hypot(p.x-at.x,p.z-at.z)+(p.home?.flat?1e4:0);if(d<bd){bd=d;best=p}}
  const p=best||this.spawn(kind,this.L.door.out);p.free=false;p.sleepAt=Infinity;p.job++;if(p.home){p.home.taken=null;p.home=null}return p}
 async leave(p){this.say(p,null);p.task=null;p.free=true;p.cmd='idle';const job=++p.job,twin=p.kind==='cat'&&Object.values(this.people).some(q=>q!==p&&q.kind==='cat'&&q.home&&q.look%COATS===p.look%COATS),h=!twin&&this.L[KIND[p.kind].home].find(h=>!h.taken);
  if(h)return this.occupy(p,h,job);await this.walk(p,this.L.door);if(p.job!==job)return;
  // За дверью крыльцо и дорожка: гном уходит по ней домой.
  p.path=[[this.L.door.out.x,this.L.door.out.z]];p.cmd='walk';await new Promise(r=>p.arrive=r);if(p.job===job)delete this.people[p.id]}
 /** Идёт на своё место и отдыхает там. На диван гном запрыгивает, а на курпешку садится и потом ложится. */
 async occupy(p,h,job){p.home=h;h.taken=p.id;await this.walk(p,h);if(p.job!==job)return;
  if(h.front){p.seat=h;let ready;if(h.flat){p.cmd='idle';p.low=true;ready=this.wait(NAP.lie)}else ready=this.hop(p,h.x,h.z,0);if(p.kind!=='cat')p.yaw=h.yaw;await ready;if(p.job!==job)return}this.relax(p,h)}
 /** Гном давно сидит без работы, поэтому идёт спать на курпешку. Если все заняты, он посидит ещё. */
 nap(p){const mat=this.L.mats.find(h=>!h.taken);if(!mat){p.sleepAt=this.now+NAP.after;return}p.sleepAt=Infinity;p.home.taken=null;this.occupy(p,mat,++p.job)}
 claim(i,t){const z=this.L.zones[i];let d=z.desks.find(d=>!d.t);if(!d){z.floor??=[];d=z.floor.find(d=>!d.t);if(!d){const k=z.floor.length;d=workplace(z.x+.9+k*1.5%Math.max(1.5,z.w-1),z.z+z.d+.35,true);z.floor.push(d)}}d.t=t;t.desk=d;return d}
 async check(t,d,k){const c=this.call('cat',d),st=t.checks,bad=t.attempt===1?t.fail[t.stage]:null;t.phase=['phase.catRuns'];
  await this.walk(c,d.cat,'run');c.task=t;if(!d.floor)await this.hop(c,d.x+.5,d.z-.1,TABLE);c.yaw=toward(c,d.cube);let ok=true;const n=st.filter(q=>q.by==='cat').length;
  for(let i=0;i<n&&ok;i++){const q=st[i];q.state='run';t.phase=q.name;c.cmd='inspect';this.say(c,short(q.name),'check');this.touch(t);await this.wait(1.7);ok=bad!==i;q.state=ok?'ok':'bad'}
  const q=st.find(q=>q.state==='bad');this.say(c,ok?['say.passed']:['say.failed',{name:short(q.name)}],ok?'ok':'bad');c.cmd=ok?'approve':'refuse';this.events.push({type:ok?'ok':'bad',x:d.x,z:d.z});this.touch(t);await this.wait(1.6);
  if(!d.floor)await this.hop(c,d.cat.x,d.cat.z,0);this.leave(c);return ok}
 async trial(t,d){const q=t.checks.at(-1),j=this.call('judge',d);t.phase=['phase.judgeComes'];await this.walk(j,d.guest);j.task=t;j.yaw=-.3;j.cmd='judge';q.state='run';t.phase=q.name;this.say(j,q.name,'judge');this.touch(t);await this.wait(8);
  const ok=t.attempt>1||t.fail[t.stage]!==t.checks.length-1;q.state=ok?'ok':'bad';this.say(j,ok?['say.accepted']:['say.failed',{name:short(q.name)}],ok?'ok':'bad');j.cmd=ok?'approve':'refuse';this.events.push({type:ok?'ok':'bad',x:d.x,z:d.z});this.touch(t);await this.wait(ok?1.6:2.6);this.leave(j);return ok}
 // Развилка: арбитр выбирает один из вариантов гнома до продолжения работы. Не смог выбрать, значит решает человек.
 async consult(t,p,d,st){const f=t.fork;p.cmd='call';t.phase=['phase.fork'];this.say(p,['say.fork'],'fork');this.touch(t);
  const a=this.call('arbiter',d);await this.walk(a,d.guest,'run');a.task=t;a.yaw=-.3;a.cmd='consult';p.cmd='think';t.phase=['phase.arbiter'];this.say(a,['say.compare'],'fork');this.touch(t);await this.wait(6);
  f.done=true;a.cmd=f.choice?'approve':'refuse';this.say(a,f.choice?['say.choice',{choice:f.choice}]:['say.noChoice'],f.choice?'fork':'bad');this.touch(t);await this.wait(3);this.leave(a);
  t.comments.push({who:['who.arbiter'],text:f.choice?['say.chose',{choice:f.choice,why:f.why}]:['say.didNotChoose',{why:f.why}]});if(!f.choice)t.ask={at:t.stage,q:f.q,options:f.options,why:f.why};else{this.work(t,p,st);await this.wait(st.sec*.6)}}
 work(t,p,st){this.put(t,p,t.desk.cube);p.yaw=0;p.low=t.desk.floor;p.cmd=st.cmd;t.phase=['action.'+st.cmd];this.say(p,t.phase);this.touch(t)}
 /** Берёт куб в руки. */
 lift(t,p){p.carry=true;t.cube=null}
 /** Ставит куб на место: на верстак или на пол. */
 put(t,p,at){p.carry=false;t.cube=at}
 touch(t){t.v=(t.v||0)+1;this.dirty=true}
 async run(t,p,from=0,first,parked){
  p.task=t;t.who=p.id;t.status='work';
  // На контрольной точке человек смотрит готовый этап, поэтому работа над ним уже не повторяется.
  const atCheckpoint=()=>t.ask?.kind==='checkpoint';
  for(let i=from;i<this.stages.length;i++){const st=this.stages[i],due=()=>t.ask?.at===i&&!t.ask.answer,names=()=>t.checks=[...st.checks.map(c=>({...c,by:'cat',state:'todo'})),...(st.judge?[{...st.judge,by:'judge',state:'todo'}]:[])];
   if(t.stage!==i){t.stage=i;t.attempt=1}names();if(parked&&atCheckpoint())t.checks.forEach(c=>c.state='ok');let start=i===from&&first!=null;
   if(!parked&&!start){if(t.desk)t.desk.t=null;const d=this.claim(i,t);this.lift(t,p);t.moving=true;t.phase=['phase.carry'];this.touch(t);this.say(p,null);await this.walk(p,d.gnome);t.moving=false}
   for(;;){
    if(!parked){names();this.work(t,p,st);await this.wait(start?first:st.sec*(.7+this.rnd()*.6));start=false}
    if(!parked&&t.fork?.at===i&&!t.fork.done)await this.consult(t,p,t.desk,st);
    if(parked||due()&&!atCheckpoint()){await this.park(t,p,parked);parked=false;if(atCheckpoint())break;continue}
    p.cmd='idle';this.say(p,null);
    if(await this.check(t,t.desk)&&(!st.judge||await this.trial(t,t.desk))){if(due())await this.park(t,p);break}
    t.attempt++}}
  if(t.desk){t.desk.t=null;t.desk=null}p.low=false;this.say(p,null);this.lift(t,p);t.moving=true;t.phase=['phase.store'];this.touch(t);const at=this.niche();await this.walk(p,at.front);p.yaw=Math.PI;p.cmd='idle';p.carry=false;this.show(t,at);t.moving=false;await this.wait(.6);
  p.yaw=0;p.cmd='cheer';t.status='done';t.doneAt=this.now;t.phase=['phase.done'];this.say(p,['say.done'],'ok');this.events.push({type:'party',x:p.x,z:p.z});this.touch(t);await this.wait(3);
  t.who=null;this.leave(p)}
 // Задача с вопросом отложена и не занимает место в работе: вместо неё фабрика берёт следующую.
 async park(t,p,already){
  const s=p.spot=this.L.wait.find(s=>!s.taken)||this.L.wait.at(-1);s.taken=p.id;if(t.desk){t.desk.t=null;t.desk=null}p.waiting=true;this.lift(t,p);t.status='wait';const kind=stopReason(t);t.phase=['phase.'+kind];if(!t.asked){t.asked=true;t.comments.push({who:p.name,text:t.ask.q})}this.say(p,['say.'+kind],'ask');this.touch(t);
  if(!already)await this.walk(p,s);p.yaw=s.yaw;this.put(t,p,{...s.cube,y:.03});p.cmd='call';
  if(!t.ask.answer)await new Promise(r=>t.answered=r);
  t.status='queue';t.phase=['phase.answered'];p.waiting=false;p.cmd='approve';this.say(p,['say.thanks'],'ok');this.touch(t);await this.wait(1.6);p.cmd='idle';this.say(p,null);
  await new Promise(r=>t.resume=r);t.resume=null;s.taken=null;t.status='work';if(kind==='checkpoint')return;t.phase=['phase.back'];const d=this.claim(t.stage,t);t.moving=true;this.lift(t,p);this.touch(t);await this.walk(p,d.gnome);t.moving=false}
 answer(t,text){if(t.status!=='wait'||t.ask.answer)return;t.ask.answer=text;t.comments.push({who:['who.you'],text});t.answered?.()}
 feed(){if(this.now<this.nextStart)return;let busy=0,queue=[];for(const t of this.tasks)if(t.status==='work')busy++;else if(t.status==='queue')queue.push(t);
  if(queue.length<3)this.fresh();if(busy>=this.cap)return;this.nextStart=this.now+.8;const back=queue.find(t=>t.resume);if(back){back.status='work';back.resume();return}
  const t=queue.find(t=>!t.ask?.answer);if(!t)return;t.status='work';t.phase=['phase.takes'];const b={x:this.L.board.x+(t.n%7-3)*1.2,z:this.L.board.z},p=this.call('worker',b);p.task=t;t.who=p.id;this.touch(t);
  this.walk(p,b).then(async()=>{p.yaw=Math.PI;p.cmd='take';this.say(p,['say.takes']);await this.wait(1.7);
   // Куб для новой задачи лежит в сундуке у доски. В руках у гнома он загорается и получает номер.
   const {front,cube}=this.L.chest;this.say(p,null);t.phase=['phase.cube'];this.touch(t);await this.walk(p,{x:front.x+(t.n%3-1)*.55,z:front.z});p.yaw=Math.PI;p.cmd='idle';t.cube=cube;await this.wait(.7);this.run(t,p)})}
}
