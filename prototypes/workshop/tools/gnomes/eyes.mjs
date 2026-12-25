// Глаза и стёкла очков.
import {Frame,V,clamp,mix,step,noise} from './sdf.mjs';
const {sin,cos,PI,sqrt,atan2,exp,abs}=Math,hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
/** Выпуклый кружок внутри оправы. */
export const lens=(frame,z,r,bulge,look=[0,0])=>{const M={P:[],N:[],uv:[],F:[]},rings=6,n=28;for(const s of [1,-1])for(let i=0;i<=rings;i++)for(let j=0;j<=n;j++){const q=i/rings,a=j/n*PI*2,u=cos(a)*q,v=sin(a)*q,p=frame.out(u*r,v*r,z+bulge*(1-q*q)),m=V.unit(frame.dir(u*2*bulge/r,v*2*bulge/r,1));M.P.push(s*p[0],p[1],p[2]);M.N.push(s*m[0],m[1],m[2]);
  // Рисунок не отражаем, чтобы блики на обоих глазах были с одной стороны.
  M.uv.push(.5+s*u*.47+look[0]-s*look[1]*.0,.5-v*.47)}
 const w=n+1;for(let k=0;k<2;k++)for(let i=0;i<rings;i++)for(let j=0;j<n;j++){const a=k*(rings+1)*w+i*w+j,b=a+w;k?M.F.push(a,b+1,b,a,a+1,b+1):M.F.push(a,b,b+1,a,b+1,a+1)}return M};
/** Глаз за стеклом очков: крупная радужка, глубокая тень от оправы и яркий блик. Век не видно, их скрывает оправа, но у гномки за зеленоватым стеклом заметны верхнее веко и ресницы. */
export const eyePaint=({iris,seen=iris,lid},S=512)=>{const [d,m,l]=seen.map(hex),out=new Uint8Array(S*S*3),R=.295;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S-.5,v=.5-(y+.5)/S,iy=v+.02,q=sqrt(u*u+iy*iy),a=atan2(iy,u),b=sqrt(u*u+v*v),e=q/R;let c=lid?[176,208,186]:[150,192,214];const to=(k,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(k[i]-c[i])*t};
  to(lid?[92,128,92]:[48,104,150],step(.25,.44,q)*.85);to([24,52,84],step(1.5,1,e)*.5);
  if(e<1.1){const f=noise(a*7,e*1.6,3)*.55+noise(a*19,e*2,8)*.35;let i=[0,1,2].map(k=>mix(m[k],l[k],clamp(step(.3,-.9,iy/R)*.95+f*.35)));i=i.map((k,j)=>mix(k,d[j],clamp(step(.66,1,e)*.95+step(-.05,.9,iy/R)*.8+step(.64,.44,e)*.5)));to(i,step(1.07,.97,e));to([3,6,12],step(.53,.47,e))}
  if(lid){const edge=.175-.9*u*u+.12*u,over=v-edge;to(hex(lid),step(-.006,.008,over));to([70,28,22],step(.05,.0,over)*step(-.004,.01,over)*.6);to([14,8,12],step(.02,.008,abs(over+.002))*step(.42,.3,abs(u)))}
  // Оправа затеняет глаз: сильнее сверху, слабее снизу.
  to([4,10,22],step(-.02,.4,v)*(lid?.45:.72));to([4,9,18],step(.3,.47,b)*.94);to(lid?[120,190,130]:[70,170,220],Math.exp(-(((b-.375)/.035)**2))*step(.05,-.35,v)*.5);
  to([255,255,255],step(1,.75,sqrt(((u-.085)/.066)**2+((v-.125)/.072)**2)));to([190,235,255],step(1,.45,sqrt(((u+.12)/.04)**2+((v+.13)/.036)**2))*.75);out.set(c,(y*S+x)*3)}return {color:out,S}};
export const glassPaint=(S=256)=>{const o=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S*2-1,v=1-(y+.5)/S*2,r=sqrt(u*u+v*v)/.94,a=atan2(v,u);let t=.05,w=.75;const arc=(c,wa,ra,wr,k)=>{let d=a-c;d=atan2(sin(d),cos(d));return k*step(1,.55,Math.abs(d)/wa)*step(1,.35,Math.abs(r-ra)/wr)};const h=Math.max(arc(2.2,.62,.76,.11,.75),arc(-.8,.5,.82,.07,.42));t=mix(t,.5,step(.8,1,r));w=mix(w,.12,step(.78,1,r));t=Math.max(t,h);w=Math.max(w,h*1.4);w=clamp(w);o.set([clamp(w*.86)*255,clamp(w*.96)*255,255*clamp(w+.06),t*255],(y*S+x)*4)}return {color:o,S}};

/** Глазные яблоки за веками. Рисунок центрован по взгляду, а тень от верхнего века лежит в цвете вершин. */
export const balls=({E,r,yaw,top,bottom,w})=>{const M={P:[],N:[],uv:[],C:[],F:[]},rings=16,n=40,A=1.25,gu=-r*sin(yaw)*.8,gv=-.003;for(const s of [1,-1])for(let i=0;i<=rings;i++)for(let j=0;j<=n;j++){const t=A*i/rings,a=j/n*PI*2,u=r*sin(t)*cos(a),v=r*sin(t)*sin(a),q=r*cos(t),p=E.out(u,v,q),m=V.unit(E.dir(u,v,q));M.P.push(s*p[0],p[1],p[2]);M.N.push(s*m[0],m[1],m[2]);M.uv.push(clamp(.5+s*(u-gu)/(1.5*r)),clamp(.5-(v-gv)/(1.5*r)));
  const over=mix(.2,1,step(-.004,.034,top(u)-v)),low=mix(.55,1,step(-.004,.016,v-bottom(u))),side=mix(.6,1,step(w*1.02,w*.6,Math.abs(u))),k=over*low*side;M.C.push(mix(k,1,.06),k*mix(.9,1,k),k*mix(.86,1,k),1)}
 const c=n+1;for(let k=0;k<2;k++)for(let i=0;i<rings;i++)for(let j=0;j<n;j++){const a=k*(rings+1)*c+i*c+j,b=a+c;k?M.F.push(a,b+1,b,a,a+1,b+1):M.F.push(a,b,b+1,a,b+1,a+1)}return M};
/** Рисунок открытого глаза: белок, радужка, зрачок и блики. */
export const irisPaint=(iris,S=512)=>{const [d,m,l]=iris.map(hex),out=new Uint8Array(S*S*3),R=.272;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S-.5,v=.5-(y+.5)/S,q=sqrt(u*u+v*v),a=atan2(v,u),e=q/R;let c=[236,228,220];const to=(k,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(k[i]-c[i])*t};
  to([206,160,146],step(.3,.62,q)*.6);to([176,170,176],step(1.5,1,e)*.35);
  if(e<1.1){const f=noise(a*9,e*1.6,3)*.55+noise(a*23,e*2,8)*.4;let i=[0,1,2].map(k=>mix(m[k],l[k],clamp(step(.35,-.85,v/R)*.95+f*.35-.08)));i=i.map((k,j)=>mix(k,d[j],clamp(step(.68,1,e)*.95+step(.0,.95,v/R)*.6+step(.66,.46,e)*.45)));to(i,step(1.07,.97,e));to([6,4,5],step(.6,.54,e))}
  to([255,253,246],step(1,.7,sqrt(((u-.075)/.062)**2+((v-.105)/.066)**2)));to([255,236,205],step(1,.4,sqrt(((u+.1)/.034)**2+((v+.11)/.03)**2))*.6);out.set(c,(y*S+x)*3)}return {color:out,S}};
/** Тёмные линзы очков, поднятых на лоб: синеватое стекло, светлый край и два блика. */
export const darkLens=(S=256)=>{const o=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=(x+.5)/S*2-1,v=1-(y+.5)/S*2,r=sqrt(u*u+v*v)/.94;let c=[10,20,34];const to=(k,t)=>{t=clamp(t);for(let i=0;i<3;i++)c[i]+=(k[i]-c[i])*t},spot=(a,b,p,q)=>sqrt(((u-a)/p)**2+((v-b)/q)**2);
  to([34,92,124],step(.95,.1,spot(.12,-.42,.75,.5))*.85);to([52,120,150],step(1,.3,spot(-.1,-.62,.55,.2))*.6);to([22,40,66],step(1,.2,spot(-.35,.45,.6,.4))*.8);to([4,7,12],step(.78,1,r)*.9);to([235,248,255],step(1,.6,spot(.3,.42,.15,.17)));to([170,225,245],step(1,.4,spot(-.32,-.36,.11,.1))*.9);to([120,170,200],step(1,.2,spot(.12,.62,.3,.06))*.5);o.set([...c,255],(y*S+x)*4)}return {color:o,S}};
