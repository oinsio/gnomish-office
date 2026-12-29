// Волосы, брови, борода и усы. Каждая прядь — изогнутый лист: у корня узкий, посередине широкий, на конце острый.
import {V,mix,step,clamp,noise,random,hit,curve} from './sdf.mjs';import {NECK as O,KINDS,LOOK,tailLine} from './figure.mjs';import {mane} from './mane.mjs';import {comb} from './beards.mjs';import {press} from './goggles.mjs';
const {sin,cos,PI,abs,min,max,sqrt}=Math,D=PI/180;
/** Причёски гномов. Числа говорят, во сколько раз прядь длиннее, шире и пышнее обычного и насколько сильнее отлетает её кончик. lift поднимает кончики вверх, как язычки пламени, side уводит чёлку вбок, root — ширина пряди у корня, tip — насколько прядь остаётся широкой к кончику, wisps — сколько тонких прядок рвут край, nape — на сколько длиннее волосы на затылке. */
const STYLE={boy:{},elder:{old:true},sage:{old:true,long:1.1,puff:.95,flick:.55,wide:1,root:.34,nape:.1},jolly:{long:.84,puff:1.15,flick:.9,rise:.8,lift:.02,side:.27,wide:1.3,curl:1.6,root:.42,wisps:.22,tip:2.5}};
const leaf=t=>t<.38?mix(.5,1,Math.sin(t/.38*PI/2)):Math.pow(max(0,1-((t-.38)/.62)**1.55),.95);
/** Подложка волос: полосы идут от корней вверх, а цвет берётся из той же текстуры, что у прядей, поэтому перекрашивается вместе с ними. */
export const under=(M,m,H,glow=.56)=>{const V0=M.P.length/3;for(let i=0;i<m.P.length/3;i++){const x=m.P[i*3],y=m.P[i*3+1],z=m.P[i*3+2],a=Math.atan2(x,z+.05);M.P.push(x,y,z);M.N.push(m.N[i*3],m.N[i*3+1],m.N[i*3+2]);M.uv.push((1.5+.42*sin(a*11+y*3))/4,.08+.36*clamp((y-H[1]+.2)/.9));M.C.push(glow,glow,glow,1);M.T.push(-1)}for(const f of m.F)M.F.push(V0+f)};
/** Причёска. Пряди, которым мешают очки, лежат в отдельных сетках: имя сетки говорит, при какой посадке очков её показывать (off, eyes, head). */
export const hair=(kind,head,seats)=>{const R=random({boy:11,girl:23,blonde:97,elder:37,sage:53,jolly:71}[kind]),G=KINDS[kind],lady=(G.like??kind)==='girl',{brow}={...LOOK,...G.look},bags={},bag=name=>bags[name]??={P:[],N:[],uv:[],C:[],F:[],T:[]},r=(a,b)=>a+(b-a)*R(),squeeze={eyes:press(seats.eyes,head.skull),head:press(seats.head,head.skull)};
 /** Добавляет прядь: path(t) — ось, normal(p) — куда смотрит лицевая сторона, w и h — полуширина и толщина, white — белая ли она. */
 const lock=(path,normal,w,h,o={})=>{const strip=Math.floor(R()*4),flip=R()<.5,tone=(o.shade??1)*r(.84,1.1),draw=(name,p)=>strand(bag(name),p,normal,w,h,strip,flip,tone,o);if(o.fixed)return draw('',path);
  const moved=k=>{for(let i=0;i<=10;i++){const p=path(i/10),q=squeeze[k](p);if(Math.hypot(...V.sub(p,q))>.004)return true}return false},hit=['eyes','head'].filter(moved),free=['off','eyes','head'].filter(k=>!hit.includes(k));
  draw(hit.length?free.join('-'):'',path);for(const k of hit)draw(k,t=>squeeze[k](path(t)))};
 const strand=(M,path,normal,w,h,strip,flip,tone,{n=11,white=false,root=.5,shape=leaf,twist=0,tail}={})=>{const rows=[],V0=M.P.length/3;
  for(let i=0;i<=n;i++){const t=i/n,p=path(t),T=V.unit(V.sub(path(min(1,t+.02)),path(max(0,t-.02))));let N=normal(p,t);N=V.unit(V.sub(N,V.mul(T,V.dot(N,T))));let W=V.unit(V.cross(T,N));if(twist){const a=twist*t,c=cos(a),s=sin(a);[W,N]=[V.add(V.mul(W,c),V.mul(N,s)),V.sub(V.mul(N,c),V.mul(W,s))]}const k=max(shape(t),.012),a=w*k,b=h*Math.sqrt(k),c=tone*mix(root,1,step(0,.42,t));
   // Верх пряди выпуклый, низ почти плоский и тёмный.
   for(const [u,y] of [[-1,0],[-.55,.78],[0,1],[.55,.78],[1,0]]){const q=V.add(p,V.add(V.mul(W,u*a),V.mul(N,y*b)));M.P.push(...q);const m=V.unit(V.add(V.mul(W,u*1.05*(b/a+.35)),V.mul(N,1-.45*abs(u))));M.N.push(...m);M.uv.push((strip+.03+.94*(flip?1-(u*.5+.5):u*.5+.5))/4,(white?.5:0)+.004+t*.492);M.C.push(c,c,c,1);M.T.push(tail?tail(t):-1)}
   for(const [u,y] of [[1,0],[0,-.4],[-1,0]]){const q=V.add(p,V.add(V.mul(W,u*a),V.mul(N,y*b)));M.P.push(...q);M.N.push(...V.unit(V.add(V.mul(W,u*.5),V.mul(N,-1))));M.uv.push((strip+.1+.8*(u*.5+.5))/4,(white?.5:0)+.004+t*.492);const d=c*.55;M.C.push(d,d,d,1);M.T.push(tail?tail(t):-1)}}
  for(let i=0;i<n;i++){const a=V0+i*8,b=a+8;for(const j of [0,1,2,3,5,6])M.F.push(a+j,a+j+1,b+j+1,a+j,b+j+1,b+j)}};
 const H=[0,O+.36,-.04],out=p=>V.unit(V.sub(p,H)),F=V.unit([0,-.1,1]),U=V.unit([0,1,.1]);
 const dir=(f,s)=>V.unit(V.add(V.mul(F,cos(f)),V.add(V.mul(U,sin(f)*cos(s)),[sin(f)*sin(s),0,0])));
 const radius=d=>{let t=.9;for(let i=0;i<60;i++){const p=V.add(H,V.mul(d,t)),s=head.skull(...p);if(s<.0005)break;t-=s*.8}return t};
 const BACK=V.unit([0,-.03,-1]),slerp=(a,b,q)=>{const w=Math.acos(clamp(V.dot(a,b),-1,1)),k=sin(w)||1;return V.add(V.mul(a,sin((1-q)*w)/k),V.mul(b,sin(q*w)/k))};
 /** Прядь, зачёсанная ото лба назад. d0 — направление на корень, len — длина дуги, puff — пышность у корня, flick — насколько кончик отлетает, curl — куда он загибается вбок. */
 const swept=(d0,len,puff,flick,curl,wave)=>{const L=Math.acos(clamp(V.dot(d0,BACK),-1,1)),W=V.unit(V.cross(d0,BACK));return t=>{const d=slerp(d0,BACK,min(.97,len*t/L)),R0=radius(d);return V.add(V.add(H,V.mul(d,R0+.018+puff*(1-max(0,1-t)**2.2)+flick*t**3.2)),V.add(V.mul(W,curl*t**2.6+wave*sin(PI*min(1,t*1.15))),[0,abs(d[0])*.09*t**3,0]))}};
 const roots=s=>{for(let f=20;f<150;f+=1){const d=dir(f*D,s),p=V.add(H,V.mul(d,radius(d)));if(head.hairline(...p)>0)return f*D}return null};
 const lean=t=>t<.35?mix(.45,1,sin(t/.35*PI/2)):Math.pow(max(0,1-((t-.35)/.65)**1.3),1.1);
 if(G.mane)mane({lock,r,H,radius});
 else if(!G.tail){const {old=false,long=1,puff:lush=1,flick=1,rise:high=1,wide=1,curl:hook=1,lift=0,side:drift=0,root:thin=.78,wisps=.75,tip=1.75,nape=0}=STYLE[kind],rows=[0,9,19,30,42,55,69,84,100],full=t=>t<.2?mix(thin,1,sin(t/.2*PI/2)):Math.pow(max(0,1-((t-.2)/.8)**tip),.95);
  rows.forEach((off,k)=>{const count=[17,17,16,16,15,14,12,10,8][k];for(let i=0;i<count;i++){const s=((i+(k%2?.5:0)+.5*(1-1/count))/count*2-1)*(k<1?108:140)*D+r(-4,4)*D;if(abs(s)>140*D)continue;const f=roots(s);if(f===null)continue;const f0=f+(off+r(-3,3))*D-(k?0:.045);if(f0>150*D)continue;const up=clamp(cos(s)*.8+.25),d0=dir(f0,s),side=Math.sign(s||1);
    // Там, где торчит ухо, прядей нет: на рисунках ухо лежит поверх волос.
    const q0=V.add(H,V.mul(d0,radius(d0)));if(abs(q0[0])>.2&&q0[1]<O+.35&&q0[2]>-.16)continue;
    // Прядь ложится назад волной, а её кончик загибается вверх и в сторону, как язычок пламени.
    const l=r(50,66)*D*mix(.85,1.1,up)*long,puff=mix(.035,.112,up)*r(.85,1.15)*(k>5?.8:1)*lush,fl=mix(.05,.1,up)*r(.4,1.5)*(old?1.25:1)*flick,cu=r(-.05,.1)*side*(old?1.4:1.1)*hook,wv=r(-.05,.05)*(old?1.3:1),rise=r(-.02,.065)*(old?1.3:1)*high+lift,w=r(.05,.068)*mix(.9,1,up)*wide,base=swept(d0,l,puff,fl,cu,wv);
    const p=t=>{const q=base(t);q[0]+=drift*up*t**1.7;q[1]+=rise*t**4;return q},shade=mix(1.04,.82,k/8);lock(p,out,w,.032,{n:10,shade,root:k?.4:.62,twist:r(-.4,.4),shape:full});
    // Тонкие спутники рвут край, поэтому причёска выглядит лохматой, а не слепленной.
    if(R()<wisps){const q=R()<.5?-1:1,t0=r(.15,.4),W=V.unit(V.cross(V.sub(p(.55),p(.45)),out(p(.5)))),e=r(.02,.06),b=r(.95,1.12),c=r(.01,.06);lock(t=>{const T=mix(t0,b,t);return V.add(p(T),V.add(V.mul(W,q*(w*.6+c*t*t)),V.mul(out(p(T)),.004+e*t*t)))},out,w*r(.2,.42),.016,{n:7,shade:shade*r(.95,1.15),root:.72,shape:lean})}}});
  // Виски и затылок.
  for(const s of [-1,1])for(let j=0;j<2;j++)for(let i=0;i<7;i++){const y=O+.38-i*.052-j*.02,z=-.14-i*.03-j*.07,c=[s*(.31-j*.09),y,z],aim=[0,O+.2+(y-O)*.4,-.05],F0=hit(head.skull,V.add(aim,V.mul(V.unit(V.sub(c,aim)),.8)),V.sub(aim,c)),p0=[F0.ox,F0.oy,F0.oz],n=F0.dir(0,0,1),d=V.unit([s*r(.0,.4),mix(-.1,-.9,i/6)+r(-.15,.15)-nape*6,-.75+nape*3]),q=r(.17,.25)+nape,b=r(-.04,.04);lock(t=>V.add(p0,V.add(V.mul(d,q*t),V.add(V.mul(n,.012+j*.012+.09*t*t*(nape?.55:1)),[0,b*sin(PI*t),0]))),()=>n,r(.05,.066),.026,{n:8,shade:.9,root:.6})}
 }else{
  const {B,ax}=head.tie,knot=V.sub(B,V.mul(ax,.035)),Bd=V.unit(V.sub(knot,H)),full=t=>step(-.05,.3,t)*mix(1,.34,step(.55,1,t)),thick=t=>mix(.82,1,step(0,.2,t))*mix(1,.34,step(.55,1,t));
  // Волосы зачёсаны от лба и висков к хвосту: у корня круто поднимаются, а к резинке ложатся.
  // Нижний ряд выходит прямо из кожи: корни утоплены, поэтому кромка у лба плавная, без ступенек. Верхние ряды выходят из-под него.
  for(let k=0;k<3;k++)for(let i=0,n=[52,30,28][k];i<n;i++){const s=((i+.33*k+r(-.1,.1))/n*2-1)*PI*.985,f=roots(s);if(f===null)continue;const d0=dir(f+[-.1,.1,.26][k]+(k?r(-.012,.012):r(-.005,.005)),s),L=Math.acos(clamp(V.dot(d0,Bd),-1,1)),up=clamp(cos(s)*.75+.3),e=r(-.1,.1)*(1+up*.6),W=V.unit(V.cross(d0,Bd)),puff=mix(.016,.088,up**1.3)*r(.88,1.1)*(1-k*.06);
   lock(t=>{const q=min(.985,t),a=sin((1-q)*L)/sin(L),b=sin(q*L)/sin(L),d=V.unit(V.add(V.mul(d0,a),V.add(V.mul(Bd,b),V.mul(W,e*sin(PI*t))))),rise=sin(PI*min(1,t**.62))**.8;return V.add(H,V.mul(d,radius(d)+(k?.012+.004*k:mix(-.034,.012,step(0,.17,t)))+puff*rise))},out,r(.046,.06),.026,{n:k?14:18,shape:k?full:thick,shade:[1,1,1.05][k]*r(.95,1.07),root:k?.95:1,twist:r(-.18,.18)})}
  // Хвост. Поперечные оси идут вдоль его линии без лишнего поворота.
  const N=48,line=[],E1=[];for(let i=0;i<=N;i++){const c=tailLine(i/N),T=V.unit(V.sub(tailLine(min(1,(i+1)/N)),tailLine(max(0,(i-1)/N))));let e=i?E1[i-1]:V.cross(ax,[1,0,.01]);e=V.unit(V.sub(e,V.mul(T,V.dot(e,T))));line.push([c,T]);E1.push(e)}
  const spot=(t,a,ro)=>{const q=clamp(t)*N,i=min(N-1,Math.floor(q)),u=q-i,T=V.unit(V.mix(line[i][1],line[i+1][1],u)),e=V.unit(V.mix(E1[i],E1[i+1],u)),g=V.cross(T,e),c=V.add(V.mix(line[i][0],line[i+1][0],u),V.mul(T,max(0,t-1)*1.15));return [V.add(c,V.mul(V.add(V.mul(e,cos(a)),V.mul(g,sin(a))),ro)),c]};
  const girth=t=>t<.05?.058:t<.45?mix(.058,.215,sin((t-.05)/.4*PI/2)**.85):mix(.215,.13,step(.45,1.05,t)),long=t=>t<.16?mix(.5,1,sin(t/.16*PI/2)):Math.pow(max(0,1-((t-.16)/.84)**2.6),.82),from=c=>p=>V.unit(V.sub(p,c));
  // Каждая прядь идёт вдоль хвоста, а её конец загибается наружу и вверх, как язычок.
  const plume=(count,k,shade,w,[a,b],flick)=>{for(let i=0;i<count;i++){const a0=(i+.5*r(.2,1.8))/count*2*PI,end=r(a,b),turn=r(-.3,.6),fl=flick*r(.35,1.5),cu=r(.35,1.1)*(R()<.5?-1:1),wave=r(.01,.03),ph=r(0,6),at=t=>{const u=t*end,c=max(0,t-.55)/.45;return spot(u-.09*fl/.1*c**3*.5,a0+turn*u+cu*c*c*.55,girth(u)*k+fl*(c*c*1.25)+wave*sin(ph+u*9)*t)};
    lock(t=>at(t)[0],(p,t)=>V.unit(V.sub(p,at(t)[1])),w*r(.8,1.2),.034,{n:20,shade:shade*r(.86,1.1),root:.42,twist:r(-.35,.35),shape:long,tail:t=>clamp(t*end),fixed:true})}};
  plume(13,.32,.6,.07,[.78,.98],.05);plume(20,.68,.84,.066,[.74,1.04],.11);plume(25,1,1.03,.062,[.66,1.1],.15);
  // Короткие пряди выбиваются из хвоста по всей длине, поэтому край у него рваный.
  plume(16,1.02,1.06,.038,[.46,.74],.085);
  const wisp=(p0,d,n,L,c,w,o)=>{const S=V.unit(V.cross(d,n));lock(t=>V.add(p0,V.add(V.mul(d,L*t),V.add(V.mul(n,-c*t*t),V.mul(S,c*.6*sin(PI*1.3*t))))),()=>n,w,w*.7,{n:8,shade:r(.95,1.12),root:.8,shape:t=>Math.pow(1-t,.6),...o})};
  for(let i=0;i<30;i++){const t=r(.12,.98),a=r(0,2*PI),[p0,c]=spot(t,a,girth(t)*.98),n=V.unit(V.sub(p0,c)),T=line[Math.floor(t*N)][1];wisp(p0,V.unit(V.add(V.mul(T,r(.6,1.1)),V.mul(n,r(.4,1)))),n,r(.1,.2),r(.02,.12),r(.005,.012),{tail:()=>t,fixed:true})}
  // Пряди у лица: выходят из-под зачёса у виска, огибают щёку и заканчиваются острыми кончиками.
  const wave=(s,pts,w,h,o)=>lock(curve(pts.map(([x,y,z])=>[s*x,O+y,z])),p=>V.unit(V.sub(p,[0,O+.33,-.06])),w,h,{n:18,root:.62,shape:long,...o}),vary=(pts,e,end)=>{const a=r(-1,1),b=r(-1,1),c=r(-1,1);return pts.map(([x,y,z],i)=>{const t=i/(pts.length-1);return [x+e*a*sin(PI*t*.9)+end*b*t**3,y+end*.8*c*t**4,z+e*.6*b*sin(PI*t)+.006]})};
  const A=[[.13,.605,.185],[.215,.6,.2],[.285,.52,.185],[.322,.4,.15],[.336,.28,.135],[.328,.17,.145],[.306,.07,.165],[.3,.0,.185],[.322,-.055,.2]],C=[[.17,.555,.225],[.25,.515,.205],[.3,.42,.175],[.316,.31,.16],[.308,.21,.172],[.29,.13,.19],[.292,.075,.205]],K=[[.32,.34,.0],[.35,.25,.0],[.345,.13,.015],[.325,.03,.03],[.33,-.06,.04]];
  for(const s of [-1,1]){const more=s>0?1:0;for(let i=0;i<3+more;i++)wave(s,vary(A,.024,.07),r(.018,.032),.022,{shade:.9+.06*i,root:.95,shape:lean});for(let i=0;i<2+more;i++)wave(s,vary(C,.022,.06),r(.014,.024),.016,{shade:.95+.05*i,root:.95,shape:lean});for(let i=0;i<3;i++)wave(s,vary(K,.022,.05),r(.014,.024),.014,{n:12,shade:r(.85,1)});
   for(let i=0;i<8;i++)wave(s,vary([A,C,K][i%3],.045,.1),r(.004,.008),.006,{n:16,shade:1.05,shape:t=>Math.pow(1-t,.45)})}
  // Короткие волоски на шее и вокруг зачёса.
  for(let i=0;i<9;i++){const s=(i/8*2-1)*.5+PI,f=roots(s>PI?s-2*PI:s);if(f===null)continue;const d=dir(f-.02,s),p0=V.add(H,V.mul(d,radius(d)+.012));wisp(p0,V.unit([r(-.35,.35),-1,-.25]),V.unit([d[0],0,d[2]]),r(.08,.15),r(-.02,.05),r(.01,.018))}
  for(let i=0;i<26;i++){const s=r(-2.1,2.1),f=roots(s);if(f===null)continue;const d=dir(f+r(.02,.7),s),p0=V.add(H,V.mul(d,radius(d)+.05)),n=out(p0),T=V.unit(V.sub(Bd,V.mul(n,V.dot(Bd,n))));wisp(p0,V.unit(V.add(T,V.add(V.mul(n,r(.25,.6)),[r(-.4,.4),0,0]))),n,r(.09,.18),r(.03,.1),r(.004,.008))}
 }
 // ─── Брови ───
 {const w=lady?brow.w:kind==='elder'?.036:kind==='sage'?.042:.033,Y=lady?brow.y:.428,on=(x,y)=>{const f=hit(head.face,[x,O+y,.8],[0,0,-1]);return [f.out(0,0,lady?.016:.006),f.dir(0,0,1)]};
  for(const s of [-1,1]){const lift=s>0?.012:-.004,line=t=>[mix(lady?brow.from:.052,lady?brow.to:.245,t),Y+lift*(lady?.5:1)-(lady?0:(kind==='sage'?.05:.03)*max(0,1-t*2.6))+(lady?brow.arch:.038)*sin(PI*min(1,t*.95+(lady?.04:.12)))-(lady?brow.fall:.032)*t],n0=on(s*.14,Y+.02)[1],pt=t=>{const [x,y]=line(t);return on(s*x,y)[0]};
   lock(pt,()=>n0,w,lady?.013:.026,{n:12,fixed:true,root:.9,shade:lady?brow.shade:kind==='sage'?1:.8,shape:t=>t<.1?mix(.6,1,t/.1):Math.pow(max(0,1-((t-.1)/.9)**1.7),.8)});
   if(!lady)for(let i=0;i<16;i++){const t0=r(.02,.8),p0=pt(t0),up=i%4?1:-1,q=line(t0),q2=line(min(1,t0+.1)),al=V.unit([s*(q2[0]-q[0]),q2[1]-q[1],0]),L=(kind==='elder'?.07:.05)*r(.7,1.2)*mix(1,.8,t0),d=V.unit(V.add(al,[0,up*r(.35,.75),-.15*t0])),p=V.add(p0,[0,up*w*.3*(1-t0*.6),.004]);lock(t=>V.add(p,V.add(V.mul(d,L*t),V.mul(n0,.006*sin(PI*t)-.02*t*t*t0))),()=>n0,w*r(.22,.36),.009,{n:6,fixed:true,root:.95,shade:r(.72,.98)*(kind==='sage'?1.15:1),shape:lean})}}}
 if(kind==='elder'){const c=[0,O+.1,.0],surf=(a,y)=>hit(head.beard,[sin(a)*.8,O+y,cos(a)*.8],[-sin(a),0,-cos(a)]);
  /** Книзу борода сужается клином и ложится на грудь: так она проходит между руками. */
  const wedge=([x,y,z])=>{const t=step(O+.12,O-.2,y),wide=mix(.34,.12,clamp((O+.1-y)/.36)),X=x/(1+(x/wide)**4)**.25,front=mix(.23,.34,step(O-.12,O-.36,y))-1.4*X*X;return [X,y,z+t*max(0,front-z)]};
  const row=(n0,from,y,len,w0,sh,down)=>{const n=Math.round(n0*1.7),w=w0*.62;for(let i=0;i<n;i++){const a=((i+.5)/n*2-1)*from+r(-.05,.05),F0=surf(a,y(a)),p=[F0.ox,F0.oy,F0.oz],n0=V.unit([sin(a),.15,cos(a)]),d=V.unit([sin(a)*(abs(a)>1.25?.12:.4)+r(-.12,.12),-down,cos(a)*.34+(abs(a)>1.25?.25:0)]),L=len*mix(1,.5,(a/from)**2)*r(.88,1.15),b=r(-.085,.085);lock(t=>wedge(V.add(p,V.add(V.mul(d,L*t),V.add(V.mul(n0,.016+.04*sin(PI*min(1,t*1.05))+.03*t**3),[b*sin(PI*t*.8)*.5+b*.4*t*t+sin(a)*.05*t*t,0,0])))),()=>n0,w*r(.8,1.2),.026,{white:true,fixed:true,n:7,shade:sh*r(.86,1.06),root:.5,twist:r(-.4,.4),shape:lean})}};
  row(13,1.3,a=>-.1+.1*a*a*.55,.21,.05,.9,1.05);row(15,1.42,a=>-.045+.09*a*a*.6,.215,.048,.95,1);row(16,1.52,a=>.005+.08*a*a*.6,.2,.044,1,.92);row(14,1.55,a=>.055+.065*a*a*.6,.17,.042,1.03,.9);row(12,1.62,a=>.105+.036*a*a,.13,.036,1.05,.95);
  const m=(s,pts,w,h,o)=>lock(curve(pts.map(([x,y,z])=>[s*x,O+y,z])),p=>V.unit(V.sub(p,[0,O+.12,.0])),w,h,{white:true,fixed:true,n:15,root:.92,...o}),fat=t=>t<.3?mix(.62,1,sin(t/.3*PI/2)):Math.pow(max(0,1-((t-.3)/.7)**1.9),.9);
  for(const s of [-1,1]){m(s,[[.004,.103,.37],[.07,.102,.372],[.14,.072,.35],[.21,.05,.31],[.268,.075,.285],[.295,.14,.29]],.052,.045,{shape:fat,shade:1.06});m(s,[[.01,.12,.365],[.07,.13,.36],[.14,.108,.335],[.2,.09,.3],[.24,.1,.28]],.034,.032,{shape:fat,shade:1.1});m(s,[[.012,.085,.372],[.06,.07,.375],[.115,.035,.36],[.165,.01,.335],[.2,.0,.315]],.034,.03,{shape:fat,shade:1});m(s,[[.02,.1,.375],[.09,.095,.375],[.16,.06,.352],[.225,.065,.31],[.262,.105,.29]],.02,.045,{shape:fat,shade:1.12})}
 }
 // Другие бороды описаны в beards.mjs.
 comb[KINDS[kind].chin]?.({lock,r,f:head.beard,skull:head.skull,tache:(s,pts,w,h,o)=>lock(curve(pts.map(([x,y,z])=>[s*x,O+y,z])),p=>V.unit(V.sub(p,[0,O+.12,0])),w,h,{fixed:true,n:15,root:.92,...o})});
 return bags};
/** Краска для прядей: четыре рисунка волос сверху и четыре рисунка белой бороды снизу. Отдаёт цвет и рельеф. */
export const hairPaint=(colors,S=1024,beard=['#65739c','#c2c8d8','#fbfcff'])=>{const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),color=new Uint8Array(S*S*3),normal=new Uint8Array(S*S*3),H=new Float32Array(S*S),sets=[colors.map(hex),beard.map(hex)];
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const k=x*4/S|0,u=x*4/S-k,b=y*2/S|0,v=y*2/S-b,[d,m,l,tip]=sets[b],o=y*S+x,z=k*7.3+b*31,e=min(u,1-u),bend=(u-.5)*(1+.5*v)+.06*sin(v*4+z);
  const fine=noise(bend*34,v*1.7,z),mid=noise(bend*11,v*1.5,z+9),big=noise(bend*4.5,v*1.2,z+20),streak=clamp(.5+mid*.55+fine*.2);let c=m.slice();const to=(q,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(q[i]-c[i])*t};
  to(d,step(.3,.0,v)*.7);to(d,clamp(-mid*1.3-.12)*.62);to(d,clamp(-big*1.2)*.4);const band=Math.exp(-(((v-.42-big*.22-mid*.12)/.17)**2));to(l,band*step(.38,.85,streak)*(b?.75:.62));to(l,clamp(fine*1.1-.35)*.2);to(l,step(.7,1,v)*.22*streak);to(d,step(.13,.0,e)*(b?.7:.8));to(d,clamp(-fine*1.6-.55)*.4);if(tip)to(tip,step(.62,1,v+big*.12)*(b?.62:.46));
  color.set(c,o*3);H[o]=mid*.5+fine*.16+big*.5-step(.06,0,e)*.7}
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const o=y*S+x,a=H[y*S+max(0,x-1)],b=H[y*S+min(S-1,x+1)],n=V.unit([(a-b)*2.6,0,1]);normal.set(n.map(q=>(q*.5+.5)*255),o*3)}
 return {color,normal,S}};
