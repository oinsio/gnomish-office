// Глаза и стёкла очков.
import {Frame,V,clamp,mix,step,noise} from './sdf.mjs';
const {sin,cos,PI,sqrt,atan2,abs,max}=Math,hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
/** Краски стёкол: глубина у оправы, толща и свечение, а в конце плотность. */
const GLASS={clear:['#0c2733','#5f9fb4','#b4f0ff',.62],blue:['#031a26','#0f7896','#22e4fa',1],green:['#061d08','#27802c','#86f24e',1],violet:['#120830','#5238aa','#a07cff',1],yellow:['#2c1602','#b87410','#ffd23c',1],red:['#2a0504','#a82a1c','#ff6e46',1]};
/** Краски радужек: тёмный край, середина и светлый низ. Имена те же, что в dress.js. */
const IRIS={teal:['#03242e','#0c6a70','#4fd6c0'],blue:['#041048','#1146c4','#62aaff'],violet:['#1c0640','#5a22a8','#b98cff'],green:['#08240a','#2c7a24','#9ade5a'],hazel:['#160d03','#4c360f','#94722c'],amber:['#3a1602','#a8560c','#ffc04a'],grey:['#141c26','#4e6070','#b4c6d2'],brown:['#140804','#4a2412','#96582a'],mist:['#171d18','#5d6c5c','#bccab2']};
/** Выпуклый кружок внутри оправы. shade(u,v) даёт тень для точки кружка. */
export const lens=(frame,z,r,bulge,shade)=>{const M={P:[],N:[],uv:[],F:[],...shade&&{C:[]}},rings=shade?16:6,n=shade?48:28;for(const s of [1,-1])for(let i=0;i<=rings;i++)for(let j=0;j<=n;j++){const q=i/rings,a=j/n*PI*2,u=cos(a)*q,v=sin(a)*q,p=frame.out(u*r,v*r,z+bulge*(1-q*q)),m=V.unit(frame.dir(u*2*bulge/r,v*2*bulge/r,1));M.P.push(s*p[0],p[1],p[2]);M.N.push(s*m[0],m[1],m[2]);if(shade)M.C.push(...shade(s*u,v),1);
  // Рисунок не отражаем, чтобы блики на обоих глазах были с одной стороны.
  M.uv.push(.5+s*u*.47,.5-v*.47)}
 const w=n+1;for(let k=0;k<2;k++)for(let i=0;i<rings;i++)for(let j=0;j<n;j++){const a=k*(rings+1)*w+i*w+j,b=a+w;k?M.F.push(a,b+1,b,a,a+1,b+1):M.F.push(a,b,b+1,a,b+1,a+1)}return M};
/** Глубина очков: круглый глаз лежит на дне тёмной трубки, а оправа затеняет его сверху. Век за стеклом не видно, как и на рисунках. */
export const depth=(u,v)=>{const q=sqrt(u*u+(v+.02)**2),ball=step(.83,.75,q),round=1-.72*step(.38,.84,q),top=mix(1,.12,step(.05,.66,v+.14*u*u)),k=mix(.004,top*round,ball);return [k*.92,k*.98,k]};
/** Стекло на глазах: по краю почти чёрное, в середине густое, слева снизу светится, а слева сверху белый блик с ореолом. Глаз проступает сквозь него тёмным. */
const worn=(name,S)=>{const [D,M,B]=GLASS[name].slice(0,3).map(hex),k0=GLASS[name][3],o=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S*2-1,v=1-(y+.5)/S*2,r=sqrt(u*u+v*v)/.94,a=atan2(v,u),spot=(cx,cy,p,q,t=0)=>{const X=u-cx,Y=v-cy,c=cos(t),s=sin(t);return sqrt(((X*c+Y*s)/p)**2+((Y*c-X*s)/q)**2)},arc=(c,wa,ra,wr)=>{const d=atan2(sin(a-c),cos(a-c))/wa;return step(1,0,sqrt(d*d+((r-ra)/wr)**2))};
  let c=M,t=.24*k0;const to=(q,k,to_)=>{k=clamp(k);c=c.map((v,i)=>v+(q[i]-v)*k);t+=(max(t,to_)-t)*k},W=[255,255,255],pale=B.map(v=>v+(255-v)*.55);
  to(D,step(-.1,.9,v*.75+u*.45)*.8,.66);to(D,step(.46,.9,r)*.75,.8);to(B,step(1,.05,spot(-.3,-.46,.62,.36,-.45))*.95,.82*mix(.8,1,k0));to(pale,arc(-.62,.75,.74,.05)*.75,.62);
  to(pale,step(1,.1,spot(-.33,.35,.4,.33,.7))*.62,.7);to(W,step(1,.62,spot(-.34,.37,.17,.125,.7)),.97);to(W,step(1,.4,spot(-.08,.56,.05,.04))*.8,.8);to([3,4,6],step(.83,.95,r)*.95,.95);o.set([...c,clamp(t)*255],(y*S+x)*4)}return o};
/** Стекло поднятых очков: за ним темно, поэтому видны только отражения. */
const raised=(name,S)=>{const [D,M,B]=GLASS[name].slice(0,3).map(hex),o=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S*2-1,v=1-(y+.5)/S*2,r=sqrt(u*u+v*v)/.94;let c=D.map(v=>v*.8);const to=(q,k)=>{k=clamp(k);c=c.map((v,i)=>v+(q[i]-v)*k)},spot=(a,b,p,q)=>sqrt(((u-a)/p)**2+((v-b)/q)**2),W=[255,255,255];
  to(M,step(.95,.1,spot(.12,-.42,.75,.5))*.85);to(B,step(1,.3,spot(-.1,-.62,.55,.2))*.45);to(M.map(v=>v*.55),step(1,.2,spot(-.35,.45,.6,.4))*.8);to([3,4,6],step(.78,1,r)*.9);to(W,step(1,.6,spot(.3,.42,.15,.17)));to(B.map(v=>v+(255-v)*.5),step(1,.4,spot(-.32,-.36,.11,.1))*.9);to(B,step(1,.2,spot(.12,.62,.3,.06))*.4);o.set([...c,255],(y*S+x)*4)}return o};

/** Глазные яблоки за веками. Рисунок центрован по взгляду, а тень от верхнего века лежит в цвете вершин. */
export const balls=({E,r,yaw,top,bottom,w})=>{const M={P:[],N:[],uv:[],C:[],F:[]},rings=16,n=40,A=1.25,gu=-r*sin(yaw)*.8,gv=-.003;for(const s of [1,-1])for(let i=0;i<=rings;i++)for(let j=0;j<=n;j++){const t=A*i/rings,a=j/n*PI*2,u=r*sin(t)*cos(a),v=r*sin(t)*sin(a),q=r*cos(t),p=E.out(u,v,q),m=V.unit(E.dir(u,v,q));M.P.push(s*p[0],p[1],p[2]);M.N.push(s*m[0],m[1],m[2]);M.uv.push(clamp(.5+s*(u-gu)/(1.66*r)),clamp(.5-(v-gv)/(1.66*r)));
  const over=mix(.2,1,step(-.004,.034,top(u)-v)),low=mix(.55,1,step(-.004,.016,v-bottom(u))),side=mix(.6,1,step(w*1.02,w*.6,Math.abs(u))),k=over*low*side;M.C.push(mix(k,1,.06),k*mix(.9,1,k),k*mix(.86,1,k),1)}
 const c=n+1;for(let k=0;k<2;k++)for(let i=0;i<rings;i++)for(let j=0;j<n;j++){const a=k*(rings+1)*c+i*c+j,b=a+c;k?M.F.push(a,b+1,b,a,a+1,b+1):M.F.push(a,b,b+1,a,b+1,a+1)}return M};
/** Рисунок открытого глаза: белок, радужка, зрачок и блики. */
const irisPaint=(iris,S)=>{const [d,m,l]=iris.map(hex),out=new Uint8Array(S*S*3),R=.245;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S-.5,v=.5-(y+.5)/S,q=sqrt(u*u+v*v),a=atan2(v,u),e=q/R;let c=[236,228,220];const to=(k,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(k[i]-c[i])*t};
  to([206,160,146],step(.3,.62,q)*.6);to([176,170,176],step(1.5,1,e)*.35);
  if(e<1.1){const f=noise(a*9,e*1.6,3)*.55+noise(a*23,e*2,8)*.4;let i=[0,1,2].map(k=>mix(m[k],l[k],clamp(step(.35,-.85,v/R)*.95+f*.35-.08)));i=i.map((k,j)=>mix(k,d[j],clamp(step(.68,1,e)*.95+step(.0,.95,v/R)*.6+step(.66,.46,e)*.45)));to(i,step(1.07,.97,e));to([6,4,5],step(.6,.54,e))}
  to([255,253,246],step(1,.7,sqrt(((u-.075)/.062)**2+((v-.105)/.066)**2)));to([255,236,205],step(1,.4,sqrt(((u+.1)/.034)**2+((v+.11)/.03)**2))*.6);out.set(c,(y*S+x)*3)}return out};
/** Рисунок закрытого глаза за стеклом: веко, складка над ним и тёмная дуга с ресницами. */
const shutPaint=S=>{const out=new Uint8Array(S*S*3),arc=u=>-.12+1.05*u*u,lash=[-.3,-.19,-.07,.07,.19,.3];for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S-.5,v=.5-(y+.5)/S,d=v-arc(u),wide=step(.42,.34,abs(u));let c=[222,146,100];const to=(k,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(k[i]-c[i])*t};
  to([250,190,142],step(.2,.04,sqrt((u*.7)**2+(v-.06)**2)));to([150,70,42],step(-.01,-.16,d)*.55);to([128,52,32],step(.03,.004,abs(v-.21+.5*u*u))*wide*.3);
  let k=step(.027,.017,abs(d))*wide;for(const u0 of lash){const t=(arc(u0)-v)/.075;if(t>-.1&&t<1)k=max(k,step(.013,.007,abs(u-u0-u0*t*.32)*(1+t*.8)))}to([26,10,12],k);out.set(c,(y*S+x)*3)}return out};
/** Складывает рисунки на одну картинку: n — сколько каналов, cells — рисунки по порядку. */
const sheet=({cols,rows},cells,S,n)=>{const out=new Uint8Array(S*S*cols*rows*n);cells.forEach((c,i)=>{const X=i%cols*S,Y=Math.floor(i/cols)*S;for(let y=0;y<S;y++)out.set(c.subarray(y*S*n,(y+1)*S*n),((Y+y)*S*cols+X)*n)});return {color:out,w:S*cols,h:S*rows}};
/** Все цвета глаз, закрытый глаз и все стёкла. Порядок задают EYE_SHEET и GLASS_SHEET в dress.js. */
export const eyeSheet=(at,S)=>sheet(at,at.cells.map(c=>c==='shut'?shutPaint(S):irisPaint(IRIS[c],S)),S,3);
export const glassSheet=(at,S)=>sheet(at,at.cells.map(c=>{const [pose,name]=c.split(' ');return (pose==='eyes'?worn:raised)(name,S)}),S,4);
/** Краски кошачьих глаз: тёмный верх, середина и светлый низ. Имена те же, что в coat.js. */
const KITTEN={green:['#06301c','#1f8a4c','#a6f08a'],amber:['#4a1c02','#d07a0e','#ffe07a'],blue:['#06235c','#2f7fd6','#a8e6ff'],copper:['#3c0f04','#b0481a','#ffb066'],lime:['#26340a','#8aa51e','#eaf58a'],grey:['#16303a','#5a8c94','#cdeee4'],yellow:['#4d3c05','#d8b81f','#fff08a'],olive:['#2c3512','#8c9d4c','#dfe8a2']};
/** Глаз котёнка: радужка занимает его почти целиком, а зрачок большой и немного вытянут вверх. */
const kittenPaint=(paint,S)=>{const [d,m,l]=paint.map(hex),out=new Uint8Array(S*S*3),R=.47;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S-.5,v=.5-(y+.5)/S,q=sqrt(u*u+v*v),a=atan2(v,u),e=q/R,f=noise(a*8,e*1.4,3)*.55+noise(a*21,e*2,8)*.45;let c=m.slice();const to=(k,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(k[i]-c[i])*t};
  to(l,step(.12,-.42,v)*.95+f*.3);to(d,step(-.02,.42,v)*.9);to(d,step(.74,1,e)*.85);to(l.map(v=>v+(255-v)*.35),step(.16,.02,abs(sqrt((u/.24)**2+(v/.3)**2)-1.12))*step(.1,-.2,v)*.45);to([8,5,8],step(1.06,.94,sqrt((u/.225)**2+(v/.285)**2)));to([10,6,8],step(.9,1.02,e));
  to([255,253,246],step(1,.75,sqrt(((u-.13)/.105)**2+((v-.17)/.115)**2)));to([255,250,240],step(1,.5,sqrt(((u+.13)/.052)**2+((v+.2)/.046)**2))*.85);to([255,250,240],step(1,.4,sqrt(((u-.05)/.03)**2+((v+.27)/.026)**2))*.6);out.set(c,(y*S+x)*3)}return out};
export const kittenEyes=(at,S)=>sheet(at,at.cells.map(c=>kittenPaint(KITTEN[c],S)),S,3);
