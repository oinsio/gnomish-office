// Шерсть котёнка. Как и волосы гномов, она сложена из острых прядей: каждая растёт из кожи и ложится на соседние, как черепица. На мордочке, лапах и ушах шерсть короткая, там её заменяет краска.
import {V,clamp,mix,step,grad,noise,random,smin} from './sdf.mjs';import {flow,marks,tailAt,TAIL,HEAD,EAR,eye} from './kitten.mjs';
const {sin,cos,PI,abs,min,max,sqrt,acos,hypot}=Math;
/** Какая прядь растёт в точке p: полуширина w, длина long, насколько отстаёт кончик lift, как густо растут соседи gap. Ничего не отдаёт там, где шерсть короткая. */
const tuft=(part,[x,y,z],n,head)=>{const a=abs(x);
 if(part==='голова'){if(head.ear(a,y,z)<.016)return null;const d=V.unit(V.sub([x,y,z],HEAD)),far=acos(clamp(V.dot(d,V.unit([0,-.02,1])),-1,1)),slit=eye.E.at(a,y,z);if(z>.05&&hypot(slit.X,slit.Y)<.125)return null;
  const cheek=step(.7,.6,y)*step(.4,.48,y)*step(.15,.22,a)*step(-.04,.08,z),crown=step(.79,.85,y)*step(.13,.04,a)*step(-.02,.08,z),edge=mix(1.14,1.02,cheek)+.1*noise(x*17,y*17,z*17);if(d[1]<-.72)return null;
  // Перед краем густой шерсти растут редкие короткие волоски, поэтому мордочка не похожа на маску.
  if(far<edge)return far<edge-.42||y<.5?null:{w:.0027,long:mix(.035,.06,step(edge-.42,edge,far)),lift:0,gap:mix(.034,.0165,step(edge-.42,edge,far)),soft:.3,flat:true};const k=step(edge,edge+.55,far);
  return {w:mix(.01,.0185,k)+.004*cheek*k,long:mix(.075,.12,k)+.05*cheek*mix(.4,1,k)+.03*crown,lift:mix(.001,.011,k)+.034*cheek*k+.024*crown,gap:mix(.0145,.0225,k),drop:.55*cheek,soft:1-k}}
  // Загривок у стоящего котёнка спрятан в голове, а у спящего открыт и растянут, поэтому шерсть там гуще и длиннее.
 const under=head.f(x,y,z);if(under<-.004)return z>.17||under<-.15?null:{w:.021,long:.11,lift:.004,gap:.015};const q=tailAt(x,y,z);
 if(q.t>.05&&q.d<.075){const k=sin(PI*clamp(q.t*.9+.06))**.7;return {w:.0185,long:mix(.09,.14,k)*mix(.7,1,step(.05,.2,q.t)),lift:mix(.012,.034,k)*step(.03,.2,q.t),gap:.0235}}
 const leg=step(.24,.19,y);if(leg>.35)return null;const bib=step(.13,.19,z)*step(.2,.27,y)*step(.15,.1,a);
 if(n[1]<-.75)return null;return {w:mix(.0195,.0175,bib),long:mix(mix(.13,.095,leg),.14,bib),lift:mix(.009,.026,bib),gap:mix(.026,.0215,bib),soft:.7*step(.05,.35,leg)}};
/** Рисует пряди и копит их в сетке M. В поле on лежит место на коже под каждой точкой: по нему прядь держится за кости, и пышный кончик не отстаёт от тела.
    Прядь одноцветная, поэтому край пятна рваный. Только рисунок живых кошек на туловище идёт поперёк прядей: пятно меньше пряди и иначе рассыпалось бы. */
const brush=(R,head,body)=>{const M={P:[],N:[],uv:[],C:[],F:[],K:[],who:[],on:[]},both=(x,y,z)=>min(head.f(x,y,z),body(x,y,z));
 /** Насколько точка в тени соседних частей тела. */
 const shade=(p,n,hid)=>{const near=hid?body:both;let s=0;for(const e of [.03,.07,.14])s+=clamp((e-near(p[0]+n[0]*e,p[1]+n[1]*e,p[2]+n[2]*e))/e,0,1);return 1-s/3*.62};
 const strand=(part,path,normal,w,h,{n=4,tone=1,root=.66,tip=1,stem=.55,mark,skin=path,round=1.7,lean=.75}={})=>{const strip=R()*4|0,flip=R()<.5,V0=M.P.length/3,own=mark??marks(part,...path(.12)),spots=!mark&&part==='туловище',hid=spots&&head.f(...path(0))<-.004;
  for(let i=0;i<=n;i++){const t=i/n,p=path(t),local=spots?[...own.slice(0,6),...marks(part,...path(max(0,t-.12))).slice(6)]:own,T=V.unit(V.sub(path(min(1,t+.05)),path(max(0,t-.05))));let N=normal(p);N=V.unit(V.sub(N,V.mul(T,V.dot(N,T))));const W=V.unit(V.cross(T,N)),k=max(t<.3?mix(stem,1,sin(t/.3*PI/2)):(1-((t-.3)/.7)**round),.02),c=tone*mix(root,tip,step(0,.75,t))*shade(p,N,hid);
   for(const [u,q] of [[-1,0],[0,1],[1,0]]){M.P.push(...V.add(p,V.add(V.mul(W,u*w*k),V.mul(N,q*h*sqrt(k)))));M.N.push(...V.unit(V.add(V.mul(W,u*lean),N)));M.uv.push((strip+.04+.92*(flip?1-(u*.5+.5):u*.5+.5))/4,.01+t*.48);M.C.push(c,c,c,1);M.K.push(...local);M.who.push(part);M.on.push(...skin(t))}}
  for(let i=0;i<n;i++){const a=V0+i*3,b=a+3;for(const j of [0,1])M.F.push(a+j,a+j+1,b+j+1,a+j,b+j+1,b+j)}};
 return {M,strand}};
/** Выращивает пряди на готовых сетках. parts — [имя куска, сетка, его форма]. */
export const pelt=(parts,head,body)=>{const R=random(71),r=(a,b)=>a+(b-a)*R(),{M,strand}=brush(R,head,body);
 for(const [part,{P,F},f] of parts){const seen=[],cell=new Map,key=(p,g)=>p.map(v=>Math.floor(v/g)).join(),spots=[],area=[];let sum=0;for(let t=0;t<F.length;t+=3){const [a,b,c]=[0,1,2].map(e=>[...P.slice(F[t+e]*3,F[t+e]*3+3)]);sum+=V.len(V.cross(V.sub(b,a),V.sub(c,a)));area.push(sum);spots.push([a,b,c])}
  const G=.035;for(let i=0;i<60000;i++){const at=R()*sum;let lo=0,hi=area.length-1;while(lo<hi){const m=lo+hi>>1;area[m]<at?lo=m+1:hi=m}const [a,b,c]=spots[lo];let u=R(),v=R();if(u+v>1){u=1-u;v=1-v}const p=V.add(a,V.add(V.mul(V.sub(b,a),u),V.mul(V.sub(c,a),v))),n=grad(f,...p,.004),o=tuft(part,p,n,head);if(!o)continue;
   const k=p.map(v=>Math.floor(v/G));let free=true;for(let X=-1;X<2&&free;X++)for(let Y=-1;Y<2&&free;Y++)for(let Z=-1;Z<2&&free;Z++)for(const q of cell.get([k[0]+X,k[1]+Y,k[2]+Z].join())||[])if(V.len(V.sub(q,p))<o.gap){free=false;break}if(!free)continue;const id=k.join();cell.has(id)?cell.get(id).push(p):cell.set(id,[p]);seen.push([p,n,o])}
  for(const [p,n,o] of seen){const long=o.long*r(.82,1.18),bend=r(-.55,.55),steps=6,line=[],under=[],up=o.lift*r(.6,1.5),soft=o.soft??0;let q=V.sub(p,V.mul(n,o.flat?.002:mix(.006,.011,soft))),m=n;line.push(q);under.push(q);
   for(let i=1;i<=steps;i++){const t=i/steps;let d=flow(part,...q);if(o.drop)d=V.unit(V.add(d,[0,-o.drop,0]));const side=V.cross(m,d);d=V.add(d,V.mul(side,bend*t));d=V.unit(V.sub(d,V.mul(m,V.dot(d,m)*(1-t*.6))));q=V.add(q,V.mul(d,long/steps));const g=grad(f,...q,.004),want=o.flat?-.002+.0035*min(1,t*4):mix(-.004,-.009,soft)+mix(.01,.013,soft)*min(1,t*mix(2.2,1.5,soft))+up*t*t,off=f(...q);under.push(V.sub(q,V.mul(g,off)));if(off<want)q=V.add(q,V.mul(g,want-off));m=V.unit(V.mix(m,g,.6));line.push(q)}
   const along=l=>t=>{const x=clamp(t)*steps,i=min(steps-1,Math.floor(x));return V.mix(l[i],l[i+1],x-i)},path=along(line);const w=o.w*r(.7,1.3);strand(part,path,()=>n,w,o.flat?.001:w*mix(.5,.25,soft),{skin:along(under),...o.flat?{n:3,tone:r(.93,1.03),root:1,stem:.2,lean:.2}:{tone:r(.88,1.04),root:mix(.66,.96,soft),stem:mix(.55,.25,soft)}})}}
 return M};
/** Пучки внутри ушей: светлые волоски растут от внутреннего края и прикрывают раковину. У кёрла вместо них свои кисточки, поэтому это отдельная сетка. */
export const tufts=(head,body)=>{const R=random(17),r=(a,b)=>a+(b-a)*R(),{M,strand}=brush(R,head,body);
 for(const s of [1,-1])for(let i=0;i<20;i++){const e=EAR.F,u0=mix(-.066,-.034,i/19)+r(-.006,.006),v0=-.01+i*.007,p0=e.out(u0,v0,.012+4.2*u0*u0),d=V.unit(e.dir(r(.35,.7),r(.7,1.1),.25)),n=e.dir(-.2,0,1),L=r(.075,.115)*mix(1,.6,i/19),m=v=>[s*v[0],v[1],v[2]];strand('голова',t=>m(V.add(p0,V.add(V.mul(d,L*t),V.mul(n,.012*sin(PI*t*.8))))),()=>m(n),r(.0045,.0075),.003,{tone:r(.95,1.1),root:.8,mark:[0,.62,0,0,0,0,0,0,0,0,0,0]})}
 return M};
/** Шерсть, которая растёт только у кошечки породы кёрл: пушистый хвост и длинные светлые кисточки в ушах.
    У пряди хвоста две формы. На лежащем хвосте она идёт вдоль него, а на поднятом отгибается вбок, как лист пальмы. Разница между формами лежит в полях dP и dN, а хвост раскрывает curl.js. */
export const plume=(head,body)=>{const R=random(23),r=(a,b)=>a+(b-a)*R(),rest=brush(R,head,body),palm=brush(random(5),head,body),X=[1,0,0],LENGTH=.755,along=t=>V.unit(V.sub(TAIL(min(1,t+.03)),TAIL(max(0,t-.03)))),on=t=>t<1?TAIL(t):V.add(TAIL(1),V.mul(along(1),(t-1)*LENGTH));
 for(let i=0;i<230;i++){const t=.1+.9*((i+R())/230)**.8,T=along(t),B=V.cross(T,X),a=r(0,2*PI),round=V.add(V.mul(X,cos(a)),V.mul(B,sin(a))),aside=V.unit(V.add(V.mul(X,(cos(a)<0?-1:1)*(.45+.55*abs(cos(a)))),V.mul(B,sin(a)*.7))),long=mix(.15,.3,step(.1,.7,t))*r(.85,1.15),flat=min(long*.75,(1.12-t)*LENGTH),w=r(.012,.019),tone=r(.86,1.06),n=5,mark=marks('туловище',...V.add(TAIL(t),V.mul(round,.04)));
  const line=[V.add(TAIL(t),V.mul(aside,.018))];for(let k=1;k<=8;k++){const u=k/8;line.push(V.add(line[k-1],V.mul(V.unit(V.add(V.add(V.mul(T,1.05-u*.9),V.mul(aside,.45+u*.8)),[0,-1.25*u**1.6,0])),long/8)))}
  const leaf=u=>{const x=clamp(u)*8,k=min(7,Math.floor(x));return V.mix(line[k],line[k+1],x-k)},o={n,tone,mark,root:.74,stem:.4,round:2.2};
  rest.strand('туловище',u=>V.add(on(t+u*flat/LENGTH),V.mul(round,.02+.03*sin(PI*min(1,u*.75+.1)))),()=>round,w,w*.4,{...o,skin:u=>on(t+u*flat/LENGTH)});palm.strand('туловище',leaf,()=>V.unit(V.add(V.mul(B,.75),[0,.6,0])),w*1.15,w*.4,o)}
 const {M}=rest,dP=palm.M.P.map((v,i)=>v-M.P[i]),dN=palm.M.N.map((v,i)=>v-M.N[i]);
 for(const s of [1,-1])for(let i=0;i<24;i++){const e=EAR.F,u0=r(-.05,.055),p0=e.out(u0,r(-.01,.05),.01+4.2*u0*u0),d=V.unit(e.dir(r(.65,1),r(.05,.6),r(.05,.35))),long=r(.13,.23),m=v=>[s*v[0],v[1],v[2]];rest.strand('голова',t=>m(V.add(p0,V.add(V.mul(d,long*t),[0,-.05*t*t,-.03*t*t]))),()=>m(e.dir(0,.4,1)),r(.0035,.006),.002,{tone:r(.95,1.1),root:.85,mark:[0,0,0,0,0,0,0,0,0,0,1,0],skin:()=>m(p0)})}
 for(const d of [dP,dN])while(d.length<M.P.length)d.push(0);return {...M,dP,dN}};
/** Усы и длинные волоски над глазами: тонкие белые иголки, которые немного провисают. */
export const whiskers=()=>{const R=random(9),r=(a,b)=>a+(b-a)*R(),M={P:[],N:[],uv:[],F:[]},hair=(p0,d,L,sag,w)=>{const V0=M.P.length/3,n=7;for(let i=0;i<=n;i++){const t=i/n,p=V.add(p0,V.add(V.mul(d,L*t),[0,-sag*t*t+.012*sin(PI*t),-.05*t*t*L/.2])),T=V.unit([d[0],d[1]-2*sag*t,d[2]]),A=V.unit(V.cross(T,[0,1,0])),B=V.cross(T,A);for(let j=0;j<3;j++){const a=j/3*2*PI,q=V.add(V.mul(A,cos(a)),V.mul(B,sin(a)));M.P.push(...V.add(p,V.mul(q,w*(1-t*.93))));M.N.push(...q);M.uv.push(.5,.5)}}for(let i=0;i<n;i++)for(let j=0;j<3;j++){const a=V0+i*3+j,b=V0+i*3+(j+1)%3;M.F.push(a,b,b+3,a,b+3,a+3)}};
 for(const s of [1,-1]){for(const [u,v,up,L] of [[.052,.541,.2,.2],[.068,.535,.1,.23],[.059,.527,0,.22],[.076,.521,-.1,.2],[.05,.52,-.2,.17]])hair([s*u,v,.425-(u-.05)*.7],V.unit([s,up,.12]),L*r(.92,1.06),.03*r(.6,1.4),.0021);
  for(const [u,v,out,L] of [[.1,.742,.25,.1],[.122,.748,.45,.12],[.142,.745,.6,.1]])hair([s*u,v,.335],V.unit([s*out,.8,.5]),L,.004,.0014)}return M};
