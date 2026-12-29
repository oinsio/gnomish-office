// Распущенные волосы гномок. Длинные: пробор, редкая чёлка до бровей и прямые пряди до груди. Они расходятся вокруг уха: одни идут перед ним, другие за ним. Каре гладкое: волосы лежат одним полотном от бокового пробора, огибают висок и кончаются ровной линией у подбородка.
import {V,mix,step,clamp,curve} from './sdf.mjs';import {NECK as O} from './figure.mjs';import {STILL} from './strands.mjs';
const {sin,cos,PI,abs,min,max}=Math,D=PI/180;
/** На этой высоте голова шире всего, и ниже пряди уже висят. */
const BROAD=O+.35;
/** Углы считаем от лица к затылку. FACE — где начинаются боковые пряди, EAR — между какими углами торчит ухо, SPLIT — угол, у которого пряди расходятся вокруг него. */
const FACE=53,EAR=[79,124],SPLIT=88;
/** Ширина пряди от корня до кончика: длинная прядь ровная, а к концу сходится клином. */
const long=t=>t<.12?mix(.45,1,sin(t/.12*PI/2)):Math.pow(max(0,1-((max(t,.66)-.66)/.34)**1.9),.85),fine=t=>t<.15?mix(.4,1,t/.15):Math.pow(max(0,1-((t-.15)/.85)**2.4),.9),blunt=t=>mix(.8,1,step(0,.12,t))*mix(1,.4,step(.92,1,t));
/** Как вести прядь по голове. H — середина головы, radius(d) — сколько от неё до кожи в сторону d, part — на сколько пробор сдвинут влево. */
export const scalp=({H,radius,part=0})=>{const on=(d,off)=>V.add(H,V.mul(d,radius(d)+off)),slerp=(a,b,q)=>{const w=Math.acos(clamp(V.dot(a,b),-1,1)),k=sin(w)||1;return V.add(V.mul(a,sin((1-q)*w)/k),V.mul(b,sin(q*w)/k))};
 /** Куда смотрит лицевая сторона: на макушке вверх, а у висящей пряди в сторону. */
 const out=p=>V.unit([p[0],max(0,p[1]-BROAD),p[2]+.05]);
 const root=(s,e)=>V.unit([part+s*.03,sin(e*D),cos(e*D)]),level=(s,q,y=BROAD)=>V.unit([s*sin(q*D),(y-H[1])/.33,cos(q*D)]);
 /** Плавный путь по голове через направления l: он тянется к средним, но не ломается на них. */
 const bend=(l,t)=>l.length>1?bend(l.slice(1).map((d,i)=>slerp(l[i],d,t)),t):l[0];
 return {on,slerp,out,root,level,bend}};
/** Прядь вдоль края волос. Она закрывает корни, поэтому край ровный. line(a) — на какой высоте край под углом a, side — докуда он идёт, drop — на сколько прядь ниже края. */
export const rim=({lock,H,radius,dir},line,side,{drop=.055,w=.02,h=.012,shade=.9}={})=>{const pts=[],N=26;for(let i=0;i<=N;i++){const a=mix(side[0],side[1],i/N),f=line(a);if(f===null)continue;const d=dir(f-drop,a);pts.push(V.add(H,V.mul(d,radius(d)+mix(-.02,.008,step(0,.06,i/N)*step(1,.94,i/N)))))}
 lock(curve(pts),p=>V.unit(V.sub(p,H)),w,h,{n:40,shape:()=>1,root:1,shade,grain:t=>.06+.1*t})};
/** Короткие волосы под распущенными: они лежат прямо на голове возле уха и на затылке. Их видно, когда гномка легла и длинные волосы опали. */
const nape=({lock,r},{on,level})=>{const [ear,back]=EAR;for(const s of [-1,1])for(const [from,to,n] of [[ear-14,ear+6,8],[back-18,180,22]])for(let j=0;j<5;j++)for(let i=0;i<n;i++){const q=mix(from,to,(i+(j%2?.7:.3)+r(-.2,.2))/n),y=O+.05+.075*j+r(-.025,.025),L=r(.22,.3),lean=r(-3,3),pts=[0,.25,.5,.75,1].map(t=>on(level(s,q+lean*t,y+.05-L*t),mix(.02,mix(.045,.037,j/4),step(0,.2,t))));
 lock(curve(pts),p=>V.unit([p[0],0,p[2]+.05]),r(.017,.027),.01,{n:10,shape:long,root:.86,shade:mix(.78,.92,j/4)*r(.9,1.1),grain:t=>.05+.3*t,tail:()=>STILL,fixed:true})}};
/** Длинные распущенные волосы. */
export const mane=({lock,r,H,radius})=>{const PART=.03;
 // Пробор слегка размыт, поэтому линия не выглядит вычерченной.
 const head=scalp({H,radius,part:PART}),{on,slerp,out,root,level}=head;
 /** Длинная прядь. a — угол, под которым она уходит с макушки: 0 у лица, 180 на затылке. off — высота над кожей, L — сколько она свисает ниже BROAD. Прядь над ухом короткая: она прячется за него. */
 const hang=(s,a,off,L,w,h,o)=>{const front=a<SPLIT,over=!front&&a<EAR[1]-6,q=front?mix(FACE,EAR[0]+3,clamp((a-FACE)/(SPLIT-FACE))):over?mix(EAR[0]+4,EAR[1]-6,(a-SPLIT)/(EAR[1]-6-SPLIT)):a,f=front?(q-FACE)/(EAR[0]+3-FACE):clamp((q-EAR[1])/(180-EAR[1])),pts=[],puff=r(.03,.046),b=r(-.014,.014),c=r(-.016,.016),flick=r(-.02,.05);
  const d0=root(s,mix(70,122,step(35,165,a))),d1=level(s,q);
  for(let i=0;i<=9;i++){const t=i/9,d=slerp(d0,d1,t);pts.push(on(d,mix(.016,off,step(0,.25,t))+puff*(t<.5?sin(PI*t)**.6:mix(.5,1,sin(PI*t)))))}
  const Q=pts.at(-1);if(over){for(const t of [.35,.7,1])pts.push([Q[0]-s*.06*t,Q[1]-.1*t,Q[2]]);lock(curve(pts),out,w,h,{n:16,shape:blunt,root:.74,grain:t=>t*.45,...o});return}
  const down=front
   // У лица волосы ложатся на грудь перед плечом, а у уха висят отвесно. Концы подвёрнуты к груди.
   ?[[.014,.0],[.024,.01],[mix(.01,.018,f),mix(.02,.036,f)],[mix(-.022,-.01,f),mix(.03,.07,f)],[mix(-.07,-.05,f),mix(.02,.086,f)]]
   :[[.012,-.01],[.008,-.014],[-.01,.004],[-.026,.018],[-.036,.002]],drop=L-(BROAD-Q[1]);
  down.forEach(([x,z],i)=>{const t=(i+1)/5;pts.push([Q[0]+s*x*(front?1:1-f)+b*sin(PI*t*1.4)+c*t*t+s*flick*t**4*(front?1:1-f*.6),Q[1]-drop*t+max(0,flick)*.5*t**5,Q[2]+z+c*.6*t*t+(front?.5:-1)*flick*t**4])});
  lock(curve(pts),out,w,h,{n:22,shape:long,root:.74,twist:r(-.2,.2),...o})};
 const inside=(n,a,b,e=.5)=>Array.from({length:n},(_,i)=>mix(a,b,(i+.5+r(-e,e)*.5)/n));
 for(const s of [-1,1]){
  // Тёмная подкладка не даёт увидеть сквозь волосы шею и пустоту.
  for(const a of inside(4,FACE+3,SPLIT-3))hang(s,a,.006,r(.5,.56),.054,.02,{shade:.55,n:15});
  for(const a of [...inside(3,SPLIT,SPLIT+12),...inside(9,SPLIT+12,180)])hang(s,a,.006,r(.5,.58),.06,.02,{shade:.52,n:15});
  // Крупные пряди в два ряда.
  for(const a of inside(5,FACE+2,SPLIT-2))hang(s,a,.024,r(.56,.64),r(.044,.056),.034,{shade:r(.74,.9)});
  for(const a of [...inside(3,SPLIT,SPLIT+12),...inside(9,SPLIT+12,180)])hang(s,a,.024,r(.56,.66),r(.05,.064),.034,{shade:r(.72,.88)});
  for(const a of inside(6,FACE,SPLIT-1))hang(s,a,.04,r(.58,.7),r(.032,.05),.034,{shade:r(.92,1.14)});
  for(const a of [...inside(4,SPLIT,SPLIT+12),...inside(11,SPLIT+12,180)])hang(s,a,.042,r(.58,.7),r(.04,.058),.034,{shade:r(.88,1.12)});
  // Тонкие пряди сверху: из них складываются гладкие прямые волосы.
  for(const a of inside(5,FACE-2,SPLIT))hang(s,a,.056,r(.54,.72),r(.01,.018),.016,{shade:r(1.02,1.2),shape:fine});
  for(const a of inside(7,SPLIT,180))hang(s,a,.06,r(.54,.72),r(.011,.02),.017,{shade:r(1,1.18),shape:fine})}
 /** Прядь чёлки: x — где её кончик, y — на какой он высоте. */
 const fringe=(x,y,off,w,h,o)=>{const e=70+r(-3,3),d0=V.unit([PART+x*.35,sin(e*D),cos(e*D)]),z=Math.sqrt(max(.01,.09-x*x)),d1=V.unit(V.sub([x,y,z],H)),bow=r(-.03,.03),puff=r(.044,.058),pts=[];for(let i=0;i<=7;i++){const t=i/7,d=V.unit(V.add(slerp(d0,d1,t),[bow*sin(PI*t),0,0]));pts.push(on(d,mix(.012,off,step(0,.3,t))+puff*sin(PI*min(1,t*1.05))))}lock(curve(pts),out,w,h,{n:14,shape:fine,root:.8,twist:r(-.2,.2),...o})};
 // Чёлка редкая: сквозь неё виден лоб, а у висков она гуще и длиннее.
 for(let i=0;i<11;i++){const u=(i+.5)/11*2-1;fringe(u*.262+r(-.01,.01),O+.44-.045*u*u+r(-.012,.024),.018,r(.028,.038),.02,{shade:r(.76,.92)})}
 for(let i=0;i<13;i++){const u=(i+r(.1,.9))/13*2-1;fringe(u*.27,O+.392-.05*u*u+r(-.012,.032),.03,r(.014,.024),.017,{shade:r(.94,1.14)})}
 for(let i=0;i<14;i++){const u=(i+r(0,1))/14*2-1;fringe(u*.275,O+.376-.05*u*u+r(-.02,.05),.04,r(.006,.01),.009,{shade:r(1.04,1.2)})}
 // Несколько волосков выбиваются из причёски.
 for(let i=0;i<8;i++){const s=i%2?1:-1;hang(s,r(FACE,180),r(.066,.074),r(.4,.66),r(.004,.006),.006,{shade:1.1,shape:fine,n:22})}
 nape({lock,r},head)};
/** Гладкое каре. Возле уха полотно расходится: одна часть висит перед ним, другая за ним. Пробор сдвинут влево, поэтому справа волосы проходят через лоб, а слева сразу уходят к виску. */
export const bob=({lock,r,H,radius})=>{const head=scalp({H,radius,part:.2}),{on,slerp,out,root,level}=head,aim=(x,y)=>V.unit(V.sub([x,O+y,Math.sqrt(max(.01,.1-x*x))],H));
 /** Край волос у лица: через какие точки он идёт от пробора до скулы. */
 const EDGE={[-1]:[[.035,.555],[-.08,.505],[-.18,.44],[-.258,.35]],1:[[.14,.545],[.195,.49],[.243,.42],[.283,.34]]};
 /** Прядь полотна. a — под каким углом она ложится: от FACE у лица до 180 на затылке. off — высота над кожей. Прядь над ухом короткая: она прячется за него. */
 const fall=(s,a,off,w,h,o)=>{const k=clamp((a-FACE)/(EAR[0]-FACE)),front=k<1,ear=step(EAR[0]+3,EAR[0]+5,a)*step(EAR[1]-5,EAR[1]-9,a),d0=root(s*.25,front?mix(27,84,k):mix(84,124,step(EAR[0],165,a))),d1=level(s,a),edge=curve([d0,...EDGE[s].map(([x,y])=>aim(x,y))]),lie=off+r(-.002,.002),pts=[on(d0,mix(-.03,lie,step(0,.14,k)))];
  for(let i=1;i<=6;i++){const t=i/6,free=slerp(d0,d1,t),d=front?V.unit(slerp(V.unit(edge(t)),free,step(0,1,k))):free;pts.push(on(d,lie+.034*sin(PI*min(.8,t))**.7))}
  // Ниже скулы волосы висят отвесно, а концы подвёрнуты внутрь. Спереди они чуть длиннее, чем сзади.
  const Q=pts.at(-1),away=V.unit([Q[0],0,Q[2]+.03]),end=ear>.5?BROAD-.09:O+mix(-.035,.01,step(FACE,150,a))+r(-.007,.007);for(const t of [.3,.6,.85,1]){const b=ear>.5?-.06*t:.02*sin(PI*min(1,t*1.1))-.034*t**3;pts.push([Q[0]+away[0]*b,mix(Q[1],end,t),Q[2]+away[2]*b])}
  lock(curve(pts),out,w,h,{n:20,shape:blunt,root:.86,...o})};
 // Прядь под началом пробора ровняет край у лба.
 lock(curve([[0,.535,-.012],[.035,.549,.008],[.068,.554,.012],[.1,.55,.008],[.135,.536,-.012]].map(([x,y,h])=>on(aim(x,y),h))),out,.026,.01,{n:14,shape:fine,root:.9,shade:.82});
 for(const s of [-1,1]){const row=(n,...a)=>{for(let i=0;i<n;i++)fall(s,mix(FACE+1,180,(i+.5+r(-.12,.12))/n),...a.map(v=>typeof v==='function'?v():v))};
  row(28,.006,.056,.014,{shade:.6});row(34,.018,.044,.015,()=>({shade:r(.84,.94)}));row(38,.028,.032,.014,()=>({shade:r(.94,1.06)}));row(26,.034,()=>r(.008,.013),.008,()=>({shade:r(1.02,1.14)}))}
 nape({lock,r},head)};
