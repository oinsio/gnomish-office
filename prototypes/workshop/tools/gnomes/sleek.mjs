// Гладкие причёски гномок: прямой пробор, волосы уходят над ушами назад к узлам и ложатся на грудь. Из одного узла выходит хвост, перекинутый через левое плечо, из двух выходят косы.
import {V,mix,step,clamp,curve} from './sdf.mjs';import {NECK as O} from './figure.mjs';import {scalp,rim} from './mane.mjs';
const {abs,sin,cos,PI,min,max,floor}=Math;
/** Ширина пряди на голове: у пробора и у узла она узкая, потому что там волосы сходятся. */
const drawn=t=>mix(.6,1,step(0,.2,t))*mix(1,.4,step(.62,1,t)),fine=t=>mix(.4,1,step(0,.15,t))*mix(1,.3,step(.7,1,t));
/** Прядь, которая начинается у края волос острым кончиком: тупые концы лежали бы ступеньками. */
export const tuft=t=>mix(.1,1,step(0,.24,t))*mix(1,.4,step(.62,1,t));
/** Ширина пряди хвоста: ровная, а к концу сходится клином. */
const long=t=>t<.1?mix(.6,1,t/.1):Math.pow(max(0,1-((max(t,.6)-.6)/.4)**1.8),.85),plump=t=>t<.35?mix(.5,1,sin(t/.35*PI/2)):mix(1,.35,step(.45,1,t));
/** Ось хвоста или косы: at(t, a, ro) отдаёт точку на расстоянии ro от неё в сторону a и саму ось. */
const spine=line=>{const N=40,axis=[];for(let i=0;i<=N;i++){const T=V.unit(V.sub(line(min(1,(i+1)/N)),line(max(0,(i-1)/N))));let e=i?axis[i-1].e:[0,1,0];e=V.unit(V.sub(e,V.mul(T,V.dot(e,T))));axis.push({c:line(i/N),T,e})}
 return (t,a,ro)=>{const q=clamp(t)*N,i=min(N-1,floor(q)),u=q-i,A=axis[i],B=axis[i+1],T=V.unit(V.mix(A.T,B.T,u)),e=V.unit(V.mix(A.e,B.e,u)),g=V.cross(T,e),c=V.add(V.mix(A.c,B.c,u),V.mul(T,max(0,t-1)*1.1));return [V.add(c,V.mul(V.add(V.mul(e,cos(a)),V.mul(g,sin(a))),ro)),c]}};
/** Зачёсывает волосы от лица и пробора к узлам. ends — направления на узлы: на левый и на правый. roots(a) — где в стороне a начинаются волосы, dir — направление по двум углам. */
const parted=({lock,r,H,radius,roots,dir,hairline},ends)=>{const {on,out,level,root,bend}=scalp({H,radius}),D=PI/180,brink=a=>{const f=roots(a);return f===null?null:f-.13*Math.exp(-((a/.27)**2))};
 // Корни идут одной линией: от виска по краю волос до пробора и дальше по пробору к макушке. Посередине лба край опущен, чтобы лоб был округлым, а не треугольным. Прядь от виска ложится на ухо, а прядь с макушки проходит выше всех.
 const strand=(s,u,off,w,h,o)=>{const edge=u<.5,a=s*(1-2*u)*104*D,a0=s*max(abs(a),.02),f=edge&&brink(a0),v=max(0,2*u-1),e=min(1,2*u),side=step(0,1,abs(a0)),d0=edge?dir(f+mix(.075,-(o.start??.09),side),a0):root(s*.25,mix(17,176,v)),knot=ends[s>0?0:1],end=V.unit(V.sub(knot,H)),reach=V.len(V.sub(knot,H)),lift=r(.014,.022)*(1+.4*sin(PI*u)),pts=[];
  const over=level(s,mix(84,94,e)+78*v,O+mix(.37,.485,e)-.155*v+.12*sin(PI*v)),low=level(s,mix(122,140,e)+36*v,O+mix(.33,.36,e)-.11*v+.03*sin(PI*v));
  for(let i=0;i<=12;i++){const t=i/12,d=bend([d0,over,over,low,end],t);pts.push(V.add(H,V.mul(d,mix(radius(d)+mix(edge?-.05:mix(-.03,.028,step(0,.2,v)),edge?off:off+.012*step(0,.2,v),step(0,.07,t))+lift*sin(PI*min(1,t*1.15+.05)),reach-.012+off*.5,step(.74,1,t)))))}
  lock(curve(pts),out,w,h,{n:16,shape:drawn,root:.92,twist:r(-.1,.1),...o})},inside=n=>Array.from({length:n},(_,i)=>clamp((i+.5+r(-.3,.3))/n));
 for(const s of [-1,1]){rim({lock,H,radius,dir},brink,[s*2*D,s*112*D]);
  // Под пробором лежат пряди вдоль него до самого затылка, иначе между левыми и правыми волосами видна гладкая основа.
  for(const x of [.3])lock(t=>{const d=root(s*x,mix(40,172,t));return V.add(H,V.mul(d,radius(d)+mix(-.02,.03,step(0,.08,t)*step(1,.92,t))))},out,.016,.008,{n:20,shape:()=>1,root:1,shade:.8,grain:t=>.06+.12*t});
  for(const [x,w,e] of [[.35,.028,18],[1.1,.032,18.5],[2,.034,20.5],[3,.034,23]])lock(t=>{const d=root(s*x*mix(1,.6,t),mix(e,74,t));return V.add(H,V.mul(d,radius(d)+mix(-.02,.011,step(0,.1,t))))},out,w,.009,{n:12,shape:drawn,root:.9,shade:.84,grain:t=>.06+.1*t});
  for(const u of inside(44))strand(s,u,.012,.036,.014,{shade:.82});
  for(const u of inside(54))strand(s,u,.021,r(.024,.032),.018,{shade:r(.9,1.05),start:.07,shape:u<.5?tuft:drawn});
  for(const u of inside(44))strand(s,u,.029,r(.015,.023),.018,{shade:r(.96,1.14),start:r(.05,.075),shape:u<.5?tuft:drawn});
  for(const u of inside(24))strand(s,u,.035,r(.006,.011),.009,{shade:r(1.05,1.22),shape:tuft,start:r(.03,.07)});
  }
 // Висок перед ухом. Пряди начинаются вдоль всего края волос, веером сходятся над ухом и прячутся под волосы, зачёсанные ото лба. Поэтому перед ухом нет ни просвета, ни обрубленных концов.
 const verge=(s,q)=>{let y=O+.06;while(y<O+.5&&hairline(...on(level(s,q,y),0))<0)y+=.004;return y};
 for(const s of [-1,1]){for(const [n,off,w,shade] of [[15,.034,.03,.8],[19,.041,.021,.94],[17,.047,.013,1.06],[9,.05,.006,1.18]])for(const u of inside(n)){const q=mix(49,92,u),d0=level(s,q-1,verge(s,q)-.008),d2=level(s,mix(90,99,u),O+mix(.445,.385,u)),d1=level(s,mix(q,mix(90,99,u),.62),mix(verge(s,q),O+.4,mix(.3,.42,u)));
   lock(t=>{const d=bend([d0,d1,d2],t);return on(d,mix(-.02,off,step(0,.16,t))*mix(1,.3,step(.335,.38,on(d,0)[1]-O)))},out,w*r(.85,1.15),.013,{n:12,shape:tuft,root:.92,shade:shade*r(.94,1.06),grain:t=>.05+t*.25})}
  // Короткий пушок перед ухом сходит на нет вниз.
  for(let i=0;i<5;i++){const q=mix(76,85,(i+r(.2,.8))/5),y=verge(s,q)+.012,L=r(.035,.075),b=r(-.01,.01),p0=on(level(s,q,y),.02),p1=on(level(s,q+4,y-L),.006);lock(t=>V.add(V.mix(p0,p1,t),[0,0,b*sin(PI*t)]),out,r(.004,.008),.005,{n:6,shape:fine,root:.95,shade:r(.9,1.05),grain:t=>.05+t*.2})}}
 // На затылке волосы поднимаются от шеи к узлу.
 for(let i=0;i<22;i++){const a=((i+.5)/22*2-1)*62*D+PI,s=a>PI?-1:1,f=roots(a>PI?a-2*PI:a);if(f===null)continue;const d0=dir(f-.05,a),knot=ends[s>0?0:1],end=V.unit(V.sub(knot,H)),reach=V.len(V.sub(knot,H)),pts=[];for(let j=0;j<=6;j++){const t=j/6,d=bend([d0,end],t);pts.push(V.add(H,V.mul(d,mix(radius(d)+mix(-.02,.016,step(0,.3,t)),reach-.01,step(.5,1,t)))))}lock(curve(pts),out,r(.034,.046),.022,{n:10,shape:drawn,root:.9,shade:r(.82,.98)})}
 // Несколько волосков выбиваются у виска и на шее.
 for(let i=0;i<4;i++)strand(i%2?1:-1,r(.52,.95),.043,r(.003,.005),.005,{shade:1.12,shape:fine})};
/** Гладкий хвост через плечо. knot — узел: где стянуты волосы и как идёт хвост. */
export const sleek=(kit,knot)=>{const {lock,r}=kit,spot=spine(knot.line);parted(kit,[knot.at,knot.at]);
 const girth=t=>t<.06?.034:t<.4?mix(.034,.066,step(.06,.4,t)):mix(.066,.04,step(.55,1.05,t));
 const plume=(count,k,shade,w,[a,b],loose)=>{for(let i=0;i<count;i++){const a0=(i+r(.1,.9))/count*2*PI,far=r(a,b),turn=r(-.25,.25),ph=r(0,6),at=t=>{const u=t*far;return spot(u,a0+turn*u,girth(u)*k+loose*max(0,t-.5)**2+.004*sin(ph+u*7)*t)};
  lock(t=>at(t)[0],(p,t)=>V.unit(V.sub(p,at(t)[1])),w*r(.85,1.15),.02,{n:18,shade:shade*r(.92,1.08),root:.75,twist:r(-.2,.2),shape:long,tail:t=>t*far,fixed:true})}};
 plume(7,.3,.6,.042,[.85,.98],.01);plume(11,.72,.85,.036,[.86,1.02],.03);plume(16,1,1.02,.03,[.84,1.06],.05);plume(16,1.08,1.14,.009,[.7,1.08],.09)};
/** Две косы. line — ось левой косы, tie — в какой доле длины стоит кольцо, а ниже висит кисточка. */
export const braids=(kit,{at,line,tie})=>{const {lock,r}=kit;parted(kit,[at,[-at[0],at[1],at[2]]]);const MANY=15,wide=t=>mix(.046,.03,t/tie)*step(-.06,.08,t);
 for(const s of [-1,1]){const axis=t=>{const [x,y,z]=line(clamp(t));return [s*x,y,z]},along=t=>V.unit(V.sub(axis(min(1,t+.02)),axis(max(0,t-.02)))),face=(p,T)=>{const n=[p[0],.05,p[2]+.04];return V.unit(V.sub(n,V.mul(T,V.dot(n,T))))},spot=spine(axis);
  // Сердцевина: она закрывает просветы между звеньями.
  for(let i=0;i<7;i++){const a=i/7*2*PI;lock(t=>spot(t*tie,a,wide(t*tie)*.42)[0],(p,t)=>V.unit(V.sub(p,axis(t*tie))),.022,.012,{n:16,shape:()=>1,root:1,shade:.55,grain:t=>.1+.5*t,tail:t=>t*tie,fixed:true})}
  // Каждое звено косы идёт от края вниз к середине и прячется под следующее звено с другой стороны.
  for(const back of [1,0])for(let i=-1;i<MANY;i++){const e=i%2?1:-1,t0=i/MANY*tie,span=2.5/MANY*tie,link=(aside,up)=>t=>{const u=clamp(t0+span*t,0,tie),p=axis(u),T=along(u),n=V.mul(face(p,T),back?-1:1),W=V.cross(T,face(p,T)),w=wide(u);return V.add(p,V.add(V.mul(W,e*w*(mix(.82,-.42,step(0,1,t))+aside)),V.mul(n,w*(mix(-.2,.3,step(0,.3,t))+.55*sin(PI*min(1,t*1.1))+up)))) },tail=t=>clamp(t0+span*t,0,tie),normal=p=>{const T=along(t0+span*.5);return V.mul(face(p,T),back?-1:1)};
   lock(link(0,0),normal,wide(t0+span*.4)*.78,.03,{n:8,shape:plump,root:.62,shade:r(.82,.98)*(back?.85:1),grain:t=>.06+.8*(t0+span*t),tail,fixed:true});if(!back)for(const q of [-.22,.2])lock(link(q+r(-.05,.05),.16),normal,wide(t0+span*.4)*r(.16,.26),.012,{n:8,shape:plump,root:.7,shade:r(1,1.2),grain:t=>.06+.8*(t0+span*t),tail,fixed:true})}
  for(const [n,k,shade] of [[8,.45,.75],[13,1,1.04]])for(let i=0;i<n;i++){const a0=(i+r(.1,.9))/n*2*PI,far=r(.93,1.09),at=t=>{const u=mix(tie-.02,far,t);return spot(u,a0,k*mix(.022,.034,sin(PI*min(1,t*1.2))))};lock(t=>at(t)[0],(p,t)=>V.unit(V.sub(p,at(t)[1])),r(.013,.02),.014,{n:9,shape:long,root:.7,shade:shade*r(.92,1.1),grain:t=>.7+.3*t,tail:t=>mix(tie-.02,far,t),fixed:true})}}};
