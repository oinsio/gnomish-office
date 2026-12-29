// Распущенные волосы золотистой гномки: пробор, редкая чёлка до бровей и прямые пряди до груди. Они расходятся вокруг уха: одни идут перед ним, другие за ним.
import {V,mix,step,clamp,curve} from './sdf.mjs';import {NECK as O} from './figure.mjs';
const {sin,cos,PI,abs,min,max}=Math,D=PI/180;
/** На этой высоте голова шире всего, и ниже пряди уже висят. */
const BROAD=O+.35;
/** Углы считаем от лица к затылку. FACE — где начинаются боковые пряди, EAR — между какими углами торчит ухо, SPLIT — угол, у которого пряди расходятся вокруг него. */
const FACE=53,EAR=[79,124],SPLIT=88;
/** Ширина пряди от корня до кончика: длинная прядь ровная, а к концу сходится клином. */
const long=t=>t<.12?mix(.45,1,sin(t/.12*PI/2)):Math.pow(max(0,1-((max(t,.66)-.66)/.34)**1.9),.85),fine=t=>t<.15?mix(.4,1,t/.15):Math.pow(max(0,1-((t-.15)/.85)**2.4),.9);
/** H — середина головы, radius(d) — сколько от неё до кожи в сторону d. */
export const mane=({lock,r,H,radius})=>{
 const on=(d,off)=>V.add(H,V.mul(d,radius(d)+off)),slerp=(a,b,q)=>{const w=Math.acos(clamp(V.dot(a,b),-1,1)),k=sin(w)||1;return V.add(V.mul(a,sin((1-q)*w)/k),V.mul(b,sin(q*w)/k))};
 /** Куда смотрит лицевая сторона: на макушке вверх, а у висящей пряди в сторону. */
 const out=p=>V.unit([p[0],max(0,p[1]-BROAD),p[2]+.05]);
 // Пробор чуть левее середины и слегка размыт, поэтому линия не выглядит вычерченной.
 const PART=.03,root=(s,e)=>V.unit([PART+s*.03,sin(e*D),cos(e*D)]),level=(s,q,y=BROAD)=>V.unit([s*sin(q*D),(y-H[1])/.33,cos(q*D)]);
 /** Плавный путь по голове через направления l: он тянется к средним, но не ломается на них. */
 const bend=(l,t)=>l.length>1?bend(l.slice(1).map((d,i)=>slerp(l[i],d,t)),t):l[0];
 /** Длинная прядь. a — угол, под которым она уходит с макушки: 0 у лица, 180 на затылке. off — высота над кожей, L — сколько она свисает ниже BROAD. Прядь над ухом заправлена за него. */
 const hang=(s,a,off,L,w,h,o)=>{const front=a<SPLIT,over=!front&&a<EAR[1]+8,q=front?mix(FACE,EAR[0],clamp((a-FACE)/(SPLIT-FACE))):over?mix(EAR[1]+2,EAR[1]+26,(a-SPLIT)/(EAR[1]+8-SPLIT)):a,f=front?(q-FACE)/(EAR[0]-FACE):(q-EAR[1])/(180-EAR[1]),pts=[],puff=r(.03,.046),b=r(-.014,.014),c=r(-.016,.016),flick=r(-.02,.05);
  const d0=root(s,mix(70,122,step(35,165,a))),d1=over?level(s,q,BROAD-.17):level(s,q),late=over&&clamp((EAR[1]+8-a)/(EAR[1]+8-SPLIT)),dm=over&&level(s,a-9*late,BROAD+mix(.16,-.03,late)),dn=over&&level(s,mix(a,q,.3),BROAD+mix(.05,-.05,late));
  // Заправленная за ухо прядь поворачивает к затылку плавно, ещё на виске.
  for(let i=0;i<=9;i++){const t=i/9,d=over?bend([d0,dm,dm,dn,d1],t):slerp(d0,d1,t);pts.push(on(d,mix(.016,off+(over?.02*t:0),step(0,.25,t))+puff*(t<.5?sin(PI*t)**.6:mix(.5,1,sin(PI*t)))))}
  const Q=pts.at(-1),down=front
   // У лица волосы ложатся на грудь перед плечом, а у уха висят отвесно. Концы подвёрнуты к груди.
   ?[[.014,.0],[.024,.01],[mix(.01,.018,f),mix(.02,.036,f)],[mix(-.022,-.01,f),mix(.03,.07,f)],[mix(-.07,-.05,f),mix(.02,.086,f)]]
   :[[.012,-.01],[.008,-.014],[-.01,.004],[-.026,.018],[-.036,.002]],drop=L-(BROAD-Q[1]);
  down.forEach(([x,z],i)=>{if(over&&!i)return;const t=(i+1)/5;pts.push([Q[0]+s*x*(front?1:1-f)+b*sin(PI*t*1.4)+c*t*t+s*flick*t**4*(front?1:1-f*.6),Q[1]-drop*t+max(0,flick)*.5*t**5,Q[2]+z+c*.6*t*t+(front?.5:-1)*flick*t**4])});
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
 for(let i=0;i<8;i++){const s=i%2?1:-1;hang(s,r(FACE,180),r(.066,.074),r(.4,.66),r(.004,.006),.006,{shade:1.1,shape:fine,n:22})}};
