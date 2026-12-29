// Живые волосы: косы, хвосты и распущенные пряди. Каждая прядь — цепочка, которая висит на голове под своим весом, лежит на груди или спине и обходит руки.
// Движение считается прямо на странице, а не записано в модели. Поэтому волосы не вздрагивают, когда одно движение сменяет другое, и чувствуют, что гном пошёл, повернулся или прыгнул.
import * as THREE from 'three';
const {abs,min,max,ceil,sqrt,exp}=Math,{lerp,clamp,smoothstep}=THREE.MathUtils,V=(...p)=>new THREE.Vector3(...p),UP=V(0,1,0);

/** Как ведут себя пряди причёски. hold — насколько крепко прядь держит свою форму у корня и у кончика, calm — насколько быстро она успокаивается (1 — без единого лишнего качания), lies — с какой до какой доли длины она перестаёт идти за головой и ложится на тело, thick — половина толщины, back — прядь лежит на спине, а не на груди, asleep — во сколько раз сильнее прядь тянет вниз, когда гном лёг, sinks — прядь короткая и вминается в подушку, а не ложится на неё. */
const PLAIT={hold:[80,34],calm:1,lies:[.2,.6],thick:.05},LOCK={hold:[340,40],calm:1,lies:[.55,1.6],thick:.055,asleep:3},SHORT={hold:[190,120],calm:.8,lies:[9,10],thick:.03,asleep:4,sinks:true};
export const HAIR={high:{tail:{hold:[120,32],calm:.9,lies:[9,10],thick:.08,asleep:8,back:true}},low:{low:{...PLAIT,thick:.06}},braids:{plaitl:PLAIT,plaitr:PLAIT},
 loose:{lockfl:LOCK,lockfr:LOCK,lockbl:{...LOCK,back:true},lockbr:{...LOCK,back:true}},bob:{lockfl:SHORT,lockfr:SHORT,lockbl:{...SHORT,back:true},lockbr:{...SHORT,back:true}}};
/** Тело гнома, об которое волосы не проходят: от какой точки до какой и какой толщины. Мерки даны для гнома, который стоит, раскинув руки. Парные части описаны слева. */
const side=([a,p,b,q,r,arm])=>[[a+'l',p,b+'l',q,r,arm],[a+'r',[-p[0],p[1],p[2]],b+'r',[-q[0],q[1],q[2]],r,-arm]];
const BODY=[['hips',[.045,.9,0],'chest',[.045,1.14,0],.185],['hips',[-.045,.9,0],'chest',[-.045,1.14,0],.185],['chest',[.1,1.155,.08],'chest',[.1,1.155,.08],.135],['chest',[-.1,1.155,.08],'chest',[-.1,1.155,.08],.135],
 ['chest',[-.14,1.235,-.015],'chest',[.14,1.235,-.015],.105],['chest',[0,1.25,-.02],'head',[0,1.42,-.02],.09],['head',[0,1.76,-.03],'head',[0,1.76,-.03],.35],
 ...side(['upperarm',[.24,1.287,0],'lowerarm',[.454,1.286,-.014],.1,1]),...side(['lowerarm',[.454,1.286,-.014],'wrist',[.76,1.286,0],.088,1]),...side(['hand',[.8,1.28,0],'hand',[.93,1.26,0],.085,1])];
/** Тяжесть. Гном ростом меньше двух единиц, и мерка подобрана так, чтобы коса висела, а не парила. STEP — самый длинный шаг расчёта в секундах, FLOOR — на какой высоте над полом волосы ложатся, PILLOW — насколько ниже середины головы лежит подушка, FAR — с такой скоростью гномы не ходят: если голова сдвинулась быстрее, значит, гнома просто переставили. */
const WEIGHT=14,STEP=1/120,FLOOR=.05,PILLOW=.34,FAR=8;
/** Насколько волосы отстают от рывков тела вбок и вверх. MOVE и BACK — как быстро прядь отходит от руки и как медленно возвращается, а DOWN — как быстро она снова ложится на грудь, когда руку убрали. Поэтому коса, которую рука отодвинула, не прыгает при каждом ударе молотка. HANG — какая часть этого сдвига достаётся следующему звену, потому что низ косы свисает с её верха, WIDE — дальше этого прядь не отодвинуть. FAST — быстрее этого волосы не летят. EASE сглаживает то, что видно на экране. */
const LAG=.5,LIFT=.12,MOVE=7,BACK=.5,DOWN=3,HANG=.92,WIDE=.3,FAST=3.5,EASE=24;

/** Что сейчас висит на гноме: own — его собственный скелет, strands — цепочки причёски, skeleton — скелет, к которому она привязана. */
const HUNG=new WeakMap();
/** Вешает на голову гнома цепочки причёски hairdo и отдаёт скелет, к которому её привязать. Прежние цепочки снимает и освобождает их память. */
export const hung=(body,own,shelf,hairdo)=>{const head=own.getBoneByName('head'),old=HUNG.get(body);old?.strands.forEach(b=>b.removeFromParent());old?.skeleton.dispose();
 const strands=Object.keys(HAIR[hairdo]??{}).map(id=>shelf.getBoneByName(id+'0').clone()),mine={};for(const b of strands){head.add(b);b.traverse(q=>mine[q.name]=q)}
 const skeleton=new THREE.Skeleton(shelf.bones.map(b=>mine[b.name]??head),shelf.boneInverses);HUNG.set(body,{own,strands,skeleton});return skeleton};

export class Hair{
 constructor(body,hairdo){const {own}=HUNG.get(body);this.body=body;this.root=own.bones[0];const bone=n=>own.getBoneByName(n),frame=n=>({bone:bone(n),bind:own.boneInverses[own.bones.indexOf(bone(n))],m:new THREE.Matrix4()});
  this.frames=Object.fromEntries([...new Set(BODY.flatMap(([a,,b])=>[a,b]))].map(n=>[n,frame(n)]));
  this.solid=BODY.map(([a,p,b,q,r,arm=0])=>({a:this.frames[a],b:this.frames[b],p:V(...p),q:V(...q),r,arm,upper:/^upper/.test(a),hand:/^hand/.test(a),A:V(),B:V(),A0:V(),B0:V(),A1:V(),B1:V()}));
  this.chains=Object.entries(HAIR[hairdo]).map(([id,o])=>{const bones=[];for(let b=bone('head').children.find(c=>c.name===id+'0');b;b=b.children[0])bones.push(b);
   // Последняя кость ничего не ведёт, она только отмечает кончик.
   const at=V().setFromMatrixPosition(this.frames.head.bind.clone().invert()),n=bones.length-1,nodes=bones.map((b,i)=>{at.add(b.position);const t=i/n,k=lerp(...o.hold,t);return {rest:at.clone(),lies:smoothstep(t,...o.lies),k,drag:2*o.calm*sqrt(k),long:i?b.position.length():0,p:V(),v:V(),goal:V(),from:V(),to:V(),pace:V(),heavy:V(),aside:V(),shown:V()}});return {...o,bones:bones.slice(0,-1),nodes}})}
 /** Куда прядь хочет лечь и где сейчас тело. */
 look(dt=0){const {frames}=this;this.root.updateWorldMatrix(true,true);for(const f of Object.values(frames))f.m.multiplyMatrices(f.bone.matrixWorld,f.bind);const {head,chest}=frames,size=this.size=head.m.getMaxScaleOnAxis(),d=V(),fore=V(0,0,1).transformDirection(chest.m),aside=V(1,0,0).transformDirection(chest.m),up=[head,chest].map(f=>UP.clone().transformDirection(f.m)),turn=new THREE.Quaternion().setFromRotationMatrix(LEVEL.extractRotation(chest.m)),home=turn.clone().invert(),held=smoothstep(up[0].y,.2,.6);
  for(const s of this.solid){s.A1.copy(s.p).applyMatrix4(s.a.m);s.B1.copy(s.q).applyMatrix4(s.b.m)}
  for(const c of this.chains){const hang=V();for(const [i,n] of c.nodes.entries()){PLACE.copy(n.rest).applyMatrix4(head.m).lerp(d.copy(n.rest).applyMatrix4(chest.m),n.lies);n.heavy.copy(up[0]).lerp(up[1],n.lies).sub(UP).clampLength(0,.6).multiplyScalar(WEIGHT*size*lerp(c.asleep??0,1,held));if(!i){n.to.copy(PLACE);continue}
   // Пока гном спит, руки не считаются, потому что волосы лежат на подушке, а не на груди. Если место пряди занято рукой, она ложится рядом: на груди ближе к середине или поверх руки, если та поднята или согнута поперёк груди, а на спине позади руки. Низ пряди свисает с её верха, поэтому сдвигается вместе с ним.
   n.to.copy(PLACE).add(hang);for(let e=0;e<3;e++)if(up[1].y>.5)for(const s of this.solid){if(!s.arm)continue;AXIS.copy(s.B1).sub(s.A1).normalize();const over=s.upper?max(0,AXIS.y):s.hand?0:smoothstep(abs(AXIS.dot(aside)),.25,.45);d.copy(fore).multiplyScalar(c.back?-1:s.upper?.4+over:over);if(!c.back)d.addScaledVector(aside,-s.arm*(1-over));press(n.to,s.A1,s.B1,(s.r+c.thick)*size,d.normalize(),1.2,true)}
   d.copy(n.to).sub(PLACE).setY(0).clampLength(0,WIDE*size);hang.copy(d).multiplyScalar(HANG);
   // Отодвигается прядь быстро, а возвращается медленно. Сдвиг помним в осях груди, чтобы он поворачивался вместе с гномом.
   d.divideScalar(size).applyQuaternion(home);const far=d.length()>n.aside.length(),go=q=>dt?1-exp(-q*dt):1;n.aside.x=lerp(n.aside.x,d.x,go(far?MOVE:BACK));n.aside.z=lerp(n.aside.z,d.z,go(far?MOVE:DOWN));n.to.copy(PLACE).add(d.copy(n.aside).applyQuaternion(turn).multiplyScalar(size));
   for(const s of this.solid)if(!s.arm)press(n.to,s.A1,s.B1,(s.r+c.thick)*size,d.copy(fore).multiplyScalar(c.back?-1:1),1);
   // Звенья не растягиваются, поэтому прядь, которая обходит руку, внизу становится чуть короче.
   const top=c.nodes[i-1].to;d.copy(n.to).sub(top);n.to.copy(top).addScaledVector(d.normalize(),n.long*size);
   // Вес не сжимает прядь вдоль неё самой. Иначе у того, кто лежит, кончик складывается пополам.
   n.heavy.addScaledVector(d,max(0,-n.heavy.dot(d)))}}
  this.turned=this.fore?.dot(fore)<.8;this.fore=fore;this.floor=this.body.getWorldPosition(d).y+FLOOR*size;this.pillow=held<1?max(this.floor,d.set(0,1.76,-.03).applyMatrix4(head.m).y-PILLOW*size):this.floor}
 update(dt){dt=min(dt,.1);if(!(dt>0))return;this.look(dt);const {chains,solid,size}=this,jump=chains[0].nodes[0],fresh=!this.ready||this.turned||jump.to.distanceTo(jump.from)>max(.2,FAR*dt)*size;
  if(fresh){this.ready=true;for(const s of solid){s.A0.copy(s.A1);s.B0.copy(s.B1)}for(const c of chains)for(const n of c.nodes){n.from.copy(n.to);n.p.copy(n.to);n.v.set(0,0,0)}}
  const steps=fresh?150:ceil(dt/STEP),h=fresh?STEP:dt/steps;for(const c of chains)for(const n of c.nodes){PULL.copy(n.to).sub(n.from).divideScalar(dt);if(!fresh){OFF.copy(PULL).sub(n.pace);n.v.sub(OFF.set(OFF.x*LAG,OFF.y*LIFT,OFF.z*LAG).clampLength(0,2*size))}n.pace.copy(PULL)}
  for(let i=1;i<=steps;i++){const u=i/steps;for(const s of solid){s.A.copy(s.A0).lerp(s.A1,u);s.B.copy(s.B0).lerp(s.B1,u)}for(const c of chains)this.step(c,u,h,dt)}
  for(const s of solid){s.A0.copy(s.A1);s.B0.copy(s.B1)}for(const c of chains){for(const n of c.nodes){n.from.copy(n.to);if(fresh)n.shown.copy(n.p);else n.shown.addScaledVector(n.pace,dt).lerp(n.p,1-exp(-EASE*dt))}c.nodes[0].shown.copy(c.nodes[0].p);this.bend(c)}}
 step({nodes,thick,sinks},u,h,dt){const {solid,size}=this,floor=sinks?this.floor:this.pillow;nodes[0].p.copy(nodes[0].from).lerp(nodes[0].to,u);
  for(let i=1;i<nodes.length;i++){const n=nodes[i],up=nodes[i-1].p,long=n.long*size;n.goal.copy(n.from).lerp(n.to,u);
   // Прядь движется вместе с телом, а от его рывков немного отстаёт. Её тянет к своему месту, а когда гном наклоняется, то и вниз.
   PULL.copy(n.goal).sub(n.p).multiplyScalar(n.k).add(n.heavy);n.v.addScaledVector(PULL,h).divideScalar(1+h*n.drag);WAS.copy(n.p);n.p.addScaledVector(n.v,h).addScaledVector(n.pace,h);let rub=null,where=0;
   // Руки здесь не считаются: место пряди уже выбрано так, чтобы их обойти, и поэтому взмах руки не подбрасывает волосы.
   for(let e=0;e<2;e++){for(const s of solid){if(s.arm)continue;const t=press(n.p,s.A,s.B,(s.r+thick)*size,TO.copy(n.goal).sub(n.p).normalize(),.5);if(t>=0){rub=s;where=t}}if(n.p.y<floor)n.p.y=floor;OFF.copy(n.p).sub(up);n.p.copy(up).addScaledVector(OFF,long/(OFF.length()||1))}
   n.v.copy(n.p).sub(WAS).divideScalar(h).sub(n.pace).clampLength(0,FAST*size);
   // Там, где прядь касается тела, она не скользит, а едет вместе с ним.
   if(rub){PULL.copy(rub.A1).sub(rub.A0).lerp(OFF.copy(rub.B1).sub(rub.B0),where).divideScalar(dt).sub(n.pace);n.v.lerp(PULL,1-exp(-12*h))}}}
 /** Поворачивает кости вдоль цепочки. */
 bend({bones,nodes}){const R=this.frames.head.bone.getWorldQuaternion(new THREE.Quaternion()),q=new THREE.Quaternion(),back=new THREE.Quaternion();bones.forEach((b,i)=>{const now=PULL.copy(nodes[i+1].shown).sub(nodes[i].shown).normalize(),rest=OFF.copy(b.children[0].position).normalize().applyQuaternion(R);back.copy(R).invert();q.setFromUnitVectors(rest,now).multiply(R);b.quaternion.copy(back).multiply(q);R.copy(q)})}
}
const LEVEL=new THREE.Matrix4(),PLACE=V(),PULL=V(),WAS=V(),OFF=V(),TO=V(),NEAR=V(),AXIS=V(),AWAY=V();
/** Выталкивает точку p из округлой части тела от A до B толщиной r. Отдаёт место касания от 0 до 1 или -1, если точка снаружи. way подсказывает, в какую сторону выходить, level запрещает подниматься. Чем мельче точка ушла внутрь, тем меньше сдвиг, поэтому прядь не прыгает. */
const press=(p,A,B,r,way,share,level)=>{AXIS.copy(B).sub(A);const t=clamp(AWAY.copy(p).sub(A).dot(AXIS)/(AXIS.lengthSq()||1),0,1);NEAR.copy(A).addScaledVector(AXIS,t);AWAY.copy(p).sub(NEAR);const far=AWAY.length();if(far>=r)return -1;
 AWAY.divideScalar(far||1);AXIS.copy(AWAY);if(way){AWAY.addScaledVector(way,share);if(level)AWAY.y=0;AWAY.normalize()}p.addScaledVector(AWAY,min((r-far)/max(.35,AWAY.dot(AXIS)),r));return t};
