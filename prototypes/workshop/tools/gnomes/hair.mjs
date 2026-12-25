// Волосы, брови, борода и усы. Каждая прядь — изогнутый лист: у корня узкий, посередине широкий, на конце острый.
import {V,mix,step,clamp,noise,fbm,random,hit,Frame} from './sdf.mjs';import {NECK as O} from './sculpt.mjs';
const {sin,cos,PI,abs,min,max,sqrt}=Math,D=PI/180;
/** Гладкая линия через заданные точки. */
const curve=pts=>t=>{const n=pts.length-1,i=min(n-1,Math.floor(t*n)),u=t*n-i,p=k=>pts[clamp(k,0,n)],a=p(i-1),b=p(i),c=p(i+1),d=p(i+2);return [0,1,2].map(e=>.5*(2*b[e]+(c[e]-a[e])*u+(2*a[e]-5*b[e]+4*c[e]-d[e])*u*u+(3*b[e]-a[e]-3*c[e]+d[e])*u*u*u))};
const leaf=t=>t<.38?mix(.5,1,Math.sin(t/.38*PI/2)):Math.pow(max(0,1-((t-.38)/.62)**1.55),.95);
/** Подложка волос: полосы идут от корней вверх, а цвет берётся из той же текстуры, что у прядей, поэтому перекрашивается вместе с ними. */
export const under=(M,m,H)=>{const V0=M.P.length/3;for(let i=0;i<m.P.length/3;i++){const x=m.P[i*3],y=m.P[i*3+1],z=m.P[i*3+2],a=Math.atan2(x,z+.05);M.P.push(x,y,z);M.N.push(m.N[i*3],m.N[i*3+1],m.N[i*3+2]);M.uv.push((1.5+.42*sin(a*11+y*3))/4,.08+.36*clamp((y-H[1]+.2)/.9));M.C.push(.56,.56,.56,1)}for(const f of m.F)M.F.push(V0+f)};
export const hair=(kind,head)=>{const R=random({boy:11,girl:23,elder:37}[kind]),M={P:[],N:[],uv:[],C:[],F:[]},r=(a,b)=>a+(b-a)*R();
 /** Добавляет прядь: path(t) — ось, normal(p) — куда смотрит лицевая сторона, w и h — полуширина и толщина, white — белая ли она. */
 const lock=(path,normal,w,h,{n=11,white=false,shade=1,root=.5,shape=leaf,twist=0}={})=>{const strip=Math.floor(R()*4),flip=R()<.5,tone=shade*r(.84,1.1),rows=[],V0=M.P.length/3;
  for(let i=0;i<=n;i++){const t=i/n,p=path(t),T=V.unit(V.sub(path(min(1,t+.02)),path(max(0,t-.02))));let N=normal(p,t);N=V.unit(V.sub(N,V.mul(T,V.dot(N,T))));let W=V.unit(V.cross(T,N));if(twist){const a=twist*t,c=cos(a),s=sin(a);[W,N]=[V.add(V.mul(W,c),V.mul(N,s)),V.sub(V.mul(N,c),V.mul(W,s))]}const k=max(shape(t),.012),a=w*k,b=h*Math.sqrt(k),c=tone*mix(root,1,step(0,.42,t));
   // Верх пряди выпуклый, низ почти плоский и тёмный.
   for(const [u,y] of [[-1,0],[-.55,.78],[0,1],[.55,.78],[1,0]]){const q=V.add(p,V.add(V.mul(W,u*a),V.mul(N,y*b)));M.P.push(...q);const m=V.unit(V.add(V.mul(W,u*1.05*(b/a+.35)),V.mul(N,1-.45*abs(u))));M.N.push(...m);M.uv.push((strip+.03+.94*(flip?1-(u*.5+.5):u*.5+.5))/4,(white?.5:0)+.004+t*.492);M.C.push(c,c,c,1)}
   for(const [u,y] of [[1,0],[0,-.4],[-1,0]]){const q=V.add(p,V.add(V.mul(W,u*a),V.mul(N,y*b)));M.P.push(...q);M.N.push(...V.unit(V.add(V.mul(W,u*.5),V.mul(N,-1))));M.uv.push((strip+.1+.8*(u*.5+.5))/4,(white?.5:0)+.004+t*.492);const d=c*.55;M.C.push(d,d,d,1)}}
  for(let i=0;i<n;i++){const a=V0+i*8,b=a+8;for(const j of [0,1,2,3,5,6])M.F.push(a+j,a+j+1,b+j+1,a+j,b+j+1,b+j)}};
 const H=[0,O+.36,-.04],out=p=>V.unit(V.sub(p,H)),F=V.unit([0,-.1,1]),U=V.unit([0,1,.1]);
 const dir=(f,s)=>V.unit(V.add(V.mul(F,cos(f)),V.add(V.mul(U,sin(f)*cos(s)),[sin(f)*sin(s),0,0])));
 const radius=d=>{let t=.9;for(let i=0;i<60;i++){const p=V.add(H,V.mul(d,t)),s=head.skull(...p);if(s<.0005)break;t-=s*.8}return t};
 const BACK=V.unit([0,-.03,-1]),slerp=(a,b,q)=>{const w=Math.acos(clamp(V.dot(a,b),-1,1)),k=sin(w)||1;return V.add(V.mul(a,sin((1-q)*w)/k),V.mul(b,sin(q*w)/k))};
 /** Прядь, зачёсанная ото лба назад. d0 — направление на корень, len — длина дуги, puff — пышность у корня, flick — насколько кончик отлетает, curl — куда он загибается вбок. */
 const swept=(d0,len,puff,flick,curl,wave)=>{const L=Math.acos(clamp(V.dot(d0,BACK),-1,1)),W=V.unit(V.cross(d0,BACK));return t=>{const d=slerp(d0,BACK,min(.97,len*t/L)),R0=radius(d);return V.add(V.add(H,V.mul(d,R0+.018+puff*(1-max(0,1-t)**2.2)+flick*t**3.2)),V.add(V.mul(W,curl*t**2.6+wave*sin(PI*min(1,t*1.15))),[0,abs(d[0])*.09*t**3,0]))}};
 const roots=s=>{for(let f=20;f<150;f+=1){const d=dir(f*D,s),p=V.add(H,V.mul(d,radius(d)));if(head.hairline(...p)>0)return f*D}return null};
 const lean=t=>t<.35?mix(.45,1,sin(t/.35*PI/2)):Math.pow(max(0,1-((t-.35)/.65)**1.3),1.1);
 if(kind!=='girl'){const old=kind==='elder',rows=[0,9,19,30,42,55,69,84,100],full=t=>t<.2?mix(.78,1,sin(t/.2*PI/2)):Math.pow(max(0,1-((t-.2)/.8)**1.75),.95);
  rows.forEach((off,k)=>{const count=[17,17,16,16,15,14,12,10,8][k];for(let i=0;i<count;i++){const s=((i+(k%2?.5:0)+.5*(1-1/count))/count*2-1)*(k<1?108:140)*D+r(-4,4)*D;if(abs(s)>140*D)continue;const f=roots(s);if(f===null)continue;const f0=f+(off+r(-3,3))*D-(k?0:.045);if(f0>150*D)continue;const up=clamp(cos(s)*.8+.25),d0=dir(f0,s),side=Math.sign(s||1);
    // Там, где торчит ухо, прядей нет: на рисунках ухо лежит поверх волос.
    const q0=V.add(H,V.mul(d0,radius(d0)));if(abs(q0[0])>.2&&q0[1]<O+.35&&q0[2]>-.16)continue;
    // Прядь ложится назад волной, а её кончик загибается вверх и в сторону, как язычок пламени.
    const l=r(50,66)*D*mix(.85,1.1,up),puff=mix(.035,.112,up)*r(.85,1.15)*(k>5?.8:1),fl=mix(.05,.1,up)*r(.4,1.5)*(old?1.25:1),cu=r(-.05,.1)*side*(old?1.4:1.1),wv=r(-.05,.05)*(old?1.3:1),rise=r(-.02,.065)*(old?1.3:1),w=r(.05,.068)*mix(.9,1,up),base=swept(d0,l,puff,fl,cu,wv);
    const p=t=>{const q=base(t);q[1]+=rise*t**4;return q},shade=mix(1.04,.82,k/8);lock(p,out,w,.032,{n:10,shade,root:k?.4:.62,twist:r(-.4,.4),shape:full});
    // Тонкие спутники рвут край, поэтому причёска выглядит лохматой, а не слепленной.
    if(R()<.75){const q=R()<.5?-1:1,t0=r(.15,.4),W=V.unit(V.cross(V.sub(p(.55),p(.45)),out(p(.5)))),e=r(.02,.06),b=r(.95,1.12),c=r(.01,.06);lock(t=>{const T=mix(t0,b,t);return V.add(p(T),V.add(V.mul(W,q*(w*.6+c*t*t)),V.mul(out(p(T)),.004+e*t*t)))},out,w*r(.2,.42),.016,{n:7,shade:shade*r(.95,1.15),root:.72,shape:lean})}}});
  // Виски и затылок.
  for(const s of [-1,1])for(let j=0;j<2;j++)for(let i=0;i<7;i++){const y=O+.38-i*.052-j*.02,z=-.14-i*.03-j*.07,c=[s*(.31-j*.09),y,z],aim=[0,O+.2+(y-O)*.4,-.05],F0=hit(head.skull,V.add(aim,V.mul(V.unit(V.sub(c,aim)),.8)),V.sub(aim,c)),p0=[F0.ox,F0.oy,F0.oz],n=F0.dir(0,0,1),d=V.unit([s*r(.0,.4),mix(-.1,-.9,i/6)+r(-.15,.15),-.75]),q=r(.17,.25),b=r(-.04,.04);lock(t=>V.add(p0,V.add(V.mul(d,q*t),V.add(V.mul(n,.012+j*.012+.09*t*t),[0,b*sin(PI*t),0]))),()=>n,r(.05,.066),.026,{n:8,shade:.9,root:.6})}
 }else{
  const B=head.bun,ax=head.bunAxis,Bd=V.unit(V.sub(B,H));
  // Волосы, стянутые к пучку.
  for(let k=0;k<3;k++)for(let i=0;i<34;i++){const s=((i+.33*k)/34*2-1)*PI*.985,f=roots(s);if(f===null)continue;const d0=dir(f+k*.1-.075,s),L=Math.acos(clamp(V.dot(d0,Bd),-1,1)),e=r(-.12,.12);const path=t=>{const q=mix(0,.86,t),a=sin((1-q)*L)/sin(L),b=sin(q*L)/sin(L),d=V.unit(V.add(V.mul(d0,a),V.add(V.mul(Bd,b),V.mul(V.unit(V.cross(d0,Bd)),e*sin(PI*t)))));return V.add(H,V.mul(d,radius(d)+.012+.007*k+.026*sin(PI*min(1,t*1.1))))};lock(path,out,r(.032,.046),.02,{n:8,shape:t=>min(1,.16+t*4.2)*mix(.62,1,sin(PI*min(1,t*.9+.12)))*(t>.96?.7:1),shade:[.82,.94,1.04][k]*r(.92,1.06),root:.66})}
  // Пучок: пышный ком, пряди обвивают его в одну сторону, а кончики выбиваются.
  const e1=V.unit(V.cross(ax,[1,0,.01])),e2=V.cross(ax,e1),rx=.225,ry=.185,core=V.add(B,V.mul(ax,.19));
  const ball=(th,b,k=1)=>V.add(core,V.add(V.mul(ax,-cos(th)*ry*k),V.mul(V.add(V.mul(e1,cos(b)),V.mul(e2,sin(b))),sin(th)*rx*k))),off=p=>V.unit(V.sub(p,core));
  const long=t=>t<.25?mix(.5,1,sin(t/.25*PI/2)):Math.pow(max(0,1-((t-.25)/.75)**2.4),.85);
  [[168,18,1,.8],[158,20,1.05,.92],[132,22,1.09,1.02],[104,20,1.12,1.08]].forEach(([top,count,k,shade],layer)=>{for(let i=0;i<count;i++){const b0=(i+.5*(layer%2))/count*2*PI+r(-.12,.12),th1=(top+r(-14,10))*D,tw=r(.75,1.25),lift=r(.0,.035),loose=R()<.3?r(.05,.12):r(0,.03);
   lock(t=>{const p=ball(mix(5*D,th1,t),b0+tw*t*t,k-.05*(1-t)**4+lift*sin(PI*t));return V.add(p,V.add(V.mul(off(p),loose*t**4),[0,-loose*.5*t**5,0]))},off,r(.036,.054),.027,{n:11,shade:shade*r(.88,1.08),root:.42,twist:r(-.25,.25),shape:long})}});
  // Кончики, которые падают из пучка назад и по бокам.
  for(let i=0;i<20;i++){const a=mix(-1.9,1.9,(i+.5)/20)+r(-.1,.1),o=[sin(a),0,-cos(a)],p0=V.add(core,V.add(V.mul(o,.15),[0,r(-.08,.07),0])),L=r(.2,.34)*mix(.72,1,cos(a)*.5+.5),c=r(-.07,.07),k=r(.07,.13),side=V.unit(V.cross([0,1,0],o));
   lock(t=>V.add(p0,V.add(V.mul(o,k*sin(PI*min(1,t*.75))+.05*t**3),V.add([0,.04*sin(PI*t*.6)-L*t**1.5,0],V.mul(side,c*sin(PI*1.5*t))))),p=>V.unit(V.add(o,[0,.45,0])),r(.02,.036),.02,{n:10,shade:r(.72,1.02),root:.6,twist:r(-.6,.6),shape:long})}
  // Тонкие выбившиеся волоски.
  const wisp=(p0,d,n,L,c,w)=>{const S=V.unit(V.cross(d,n));lock(t=>V.add(p0,V.add(V.mul(d,L*t),V.add(V.mul(n,-c*t*t),V.mul(S,c*.5*sin(PI*1.4*t))))),()=>n,w,w*.7,{n:8,shade:r(.95,1.12),root:.8,shape:t=>Math.pow(1-t,.6)})};
  for(let i=0;i<34;i++){const th=r(70,165)*D,b=r(0,2*PI),p0=ball(th,b,1.03),n=off(p0),T=V.unit(V.cross(ax,n));wisp(p0,V.unit(V.add(V.mul(T,r(.5,1)),V.mul(n,r(.35,.9)))),n,r(.1,.2),r(-.02,.12),r(.005,.011))}
  // Чёлка: пряди от пробора расходятся на две стороны, обходят висок и спускаются перед ушами.
  const wave=(s,pts,w,h,o)=>lock(curve(pts.map(([x,y,z])=>[s*x,O+y,z])),p=>V.unit(V.sub(p,[0,O+.33,-.06])),w,h,{n:18,root:.8,shape:long,...o});
  const z0=(x,y,h)=>hit(head.skull,[x,O+y,.9],[0,0,-1]).oz+h;
  const A=[[.015,.645,.07],[.09,.665,.185],[.2,.585,.25],[.288,.455,.23],[.328,.33,.185],[.347,.21,.165],[.336,.125,.178],[.31,.05,.2],[.305,-.01,.215],[.335,-.045,.215]],C=[[.0,.64,.15],[.02,.6],[.075,.55],[.15,.505],[.225,.44],[.283,.355,.23],[.304,.25,.213],[.302,.16,.212],[.29,.09,.222]].map(([x,y,z])=>[x,y,z??z0(x,y,.034)]);
  const vary=(pts,e,end)=>{const a=r(-1,1),b=r(-1,1),c=r(-1,1);return pts.map(([x,y,z],i)=>{const t=i/(pts.length-1);return [x+e*a*sin(PI*t*.9)+end*b*t**3,y+end*.8*c*t**4,z+e*.6*b*sin(PI*t)+.006]})};
  for(const s of [-1,1]){for(let i=0;i<6;i++)wave(s,vary(A,.036,.045),r(.034,.054),.03,{shade:.74+.07*i,shape:lean});for(let i=0;i<5;i++)wave(s,vary(C,.03,.035),r(.028,.044),.022,{shade:.86+.06*i,shape:lean});
   for(let i=0;i<9;i++)wave(s,vary([A,C][i%2],.05,.12),r(.004,.008),.006,{n:20,shade:1.05,shape:t=>Math.pow(1-t,.45)});
   // Над ухом и за ухом.
   for(let i=0;i<5;i++)wave(s,vary([[.29,.2,-.14],[.325,.1,-.14],[.33,.0,-.11],[.305,-.09,-.07],[.315,-.17,-.04]],.035,.09),r(.02,.036),.02,{n:12,shade:r(.75,.95)})}
  // Волоски на макушке.
  for(let i=0;i<16;i++){const f=roots(r(-1.9,1.9))??1,d=dir(f+r(.1,.5),r(-1.9,1.9)),p0=V.add(H,V.mul(d,radius(d)+.035)),n=out(p0),T=V.unit(V.cross(n,[r(-1,1),.3,r(-1,1)]));wisp(p0,V.unit(V.add(T,V.mul(n,.35))),n,r(.09,.17),r(.03,.1),r(.004,.008))}
 }
 // ─── Брови ───
 {const w=kind==='girl'?.0185:kind==='elder'?.036:.033,Y=kind==='girl'?.386:.428,on=(x,y)=>{const f=hit(head.face,[x,O+y,.8],[0,0,-1]);return [f.out(0,0,kind==='girl'?.016:.006),f.dir(0,0,1)]};
  for(const s of [-1,1]){const lift=s>0?.012:-.004,line=t=>[mix(kind==='girl'?.05:.052,kind==='girl'?.25:.245,t),Y+lift*(kind==='girl'?.5:1)-(kind==='girl'?0:.03*max(0,1-t*2.6))+(kind==='girl'?.036:.038)*sin(PI*min(1,t*.95+(kind==='girl'?.04:.12)))-(kind==='girl'?.022:.032)*t],n0=on(s*.14,Y+.02)[1],pt=t=>{const [x,y]=line(t);return on(s*x,y)[0]};
   lock(pt,()=>n0,w,kind==='girl'?.013:.026,{n:12,root:.9,shade:kind==='girl'?.5:.8,shape:t=>t<.1?mix(.6,1,t/.1):Math.pow(max(0,1-((t-.1)/.9)**1.7),.8)});
   if(kind!=='girl')for(let i=0;i<16;i++){const t0=r(.02,.8),p0=pt(t0),up=i%4?1:-1,q=line(t0),q2=line(min(1,t0+.1)),al=V.unit([s*(q2[0]-q[0]),q2[1]-q[1],0]),L=(kind==='elder'?.07:.05)*r(.7,1.2)*mix(1,.8,t0),d=V.unit(V.add(al,[0,up*r(.35,.75),-.15*t0])),p=V.add(p0,[0,up*w*.3*(1-t0*.6),.004]);lock(t=>V.add(p,V.add(V.mul(d,L*t),V.mul(n0,.006*sin(PI*t)-.02*t*t*t0))),()=>n0,w*r(.22,.36),.009,{n:6,root:.95,shade:r(.72,.98),shape:lean})}}}
 if(kind==='elder'){const c=[0,O+.1,.0],surf=(a,y)=>hit(head.beard,[sin(a)*.8,O+y,cos(a)*.8],[-sin(a),0,-cos(a)]);
  const row=(n0,from,y,len,w0,sh,down)=>{const n=Math.round(n0*1.7),w=w0*.62;for(let i=0;i<n;i++){const a=((i+.5)/n*2-1)*from+r(-.05,.05),F0=surf(a,y(a)),p=[F0.ox,F0.oy,F0.oz],n0=V.unit([sin(a),.15,cos(a)]),d=V.unit([sin(a)*(abs(a)>1.25?.12:.4)+r(-.12,.12),-down,cos(a)*.34+(abs(a)>1.25?.25:0)]),L=len*mix(1,.72,(a/from)**2)*r(.88,1.15),b=r(-.085,.085);lock(t=>V.add(p,V.add(V.mul(d,L*t),V.add(V.mul(n0,.016+.04*sin(PI*min(1,t*1.05))+.03*t**3),[b*sin(PI*t*.8)*.5+b*.4*t*t+sin(a)*.05*t*t,0,0]))),()=>n0,w*r(.8,1.2),.026,{white:true,n:7,shade:sh*r(.86,1.06),root:.5,twist:r(-.4,.4),shape:lean})}};
  row(13,1.3,a=>-.1+.1*a*a*.55,.21,.05,.9,1.05);row(15,1.42,a=>-.045+.09*a*a*.6,.215,.048,.95,1);row(16,1.52,a=>.005+.08*a*a*.6,.2,.044,1,.92);row(14,1.55,a=>.055+.065*a*a*.6,.17,.042,1.03,.9);row(12,1.62,a=>.105+.036*a*a,.13,.036,1.05,.95);
  const m=(s,pts,w,h,o)=>lock(curve(pts.map(([x,y,z])=>[s*x,O+y,z])),p=>V.unit(V.sub(p,[0,O+.12,.0])),w,h,{white:true,n:15,root:.92,...o}),fat=t=>t<.3?mix(.62,1,sin(t/.3*PI/2)):Math.pow(max(0,1-((t-.3)/.7)**1.9),.9);
  for(const s of [-1,1]){m(s,[[.004,.103,.37],[.07,.102,.372],[.14,.072,.35],[.21,.05,.31],[.268,.075,.285],[.295,.14,.29]],.052,.045,{shape:fat,shade:1.06});m(s,[[.01,.12,.365],[.07,.13,.36],[.14,.108,.335],[.2,.09,.3],[.24,.1,.28]],.034,.032,{shape:fat,shade:1.1});m(s,[[.012,.085,.372],[.06,.07,.375],[.115,.035,.36],[.165,.01,.335],[.2,.0,.315]],.034,.03,{shape:fat,shade:1});m(s,[[.02,.1,.375],[.09,.095,.375],[.16,.06,.352],[.225,.065,.31],[.262,.105,.29]],.02,.045,{shape:fat,shade:1.12})}
 }
 return M};
/** Краска для прядей: четыре рисунка волос сверху и четыре рисунка белой бороды снизу. Отдаёт цвет и рельеф. */
export const hairPaint=(colors,S=1024)=>{const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),color=new Uint8Array(S*S*3),normal=new Uint8Array(S*S*3),H=new Float32Array(S*S),sets=[colors.map(hex),['#65739c','#c2c8d8','#fbfcff'].map(hex)];
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const k=x*4/S|0,u=x*4/S-k,b=y*2/S|0,v=y*2/S-b,[d,m,l,tip]=sets[b],o=y*S+x,z=k*7.3+b*31,e=min(u,1-u),bend=(u-.5)*(1+.5*v)+.06*sin(v*4+z);
  const fine=noise(bend*34,v*1.7,z),mid=noise(bend*11,v*1.5,z+9),big=noise(bend*4.5,v*1.2,z+20),streak=clamp(.5+mid*.55+fine*.2);let c=m.slice();const to=(q,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(q[i]-c[i])*t};
  to(d,step(.3,.0,v)*.7);to(d,clamp(-mid*1.3-.12)*.62);to(d,clamp(-big*1.2)*.4);const band=Math.exp(-(((v-.42-big*.22-mid*.12)/.17)**2));to(l,band*step(.38,.85,streak)*(b?.75:.62));to(l,clamp(fine*1.1-.35)*.2);to(l,step(.7,1,v)*.22*streak);to(d,step(.13,.0,e)*(b?.7:.8));to(d,clamp(-fine*1.6-.55)*.4);if(tip)to(tip,step(.62,1,v+big*.12)*.62);
  color.set(c,o*3);H[o]=mid*.5+fine*.16+big*.5-step(.06,0,e)*.7}
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const o=y*S+x,a=H[y*S+max(0,x-1)],b=H[y*S+min(S-1,x+1)],n=V.unit([(a-b)*2.6,0,1]);normal.set(n.map(q=>(q*.5+.5)*255),o*3)}
 return {color,normal,S}};
