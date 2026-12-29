// Очки. Оправа, ремень и пряжки вылеплены один раз, а посадка решает, где они сидят: на глазах или на лбу.
import {clamp,mix,step,cut,sphere,box,disc,tube,grad,hit,Frame,V} from './sdf.mjs';import {brass,leather,over,stitch,thread,DARK} from './paint.mjs';import {NECK as O,KINDS} from './figure.mjs';
const {abs,min,max,sin,cos,sqrt,atan2,hypot,PI,floor}=Math;
const STRAP=.95;
/** Прямая лента, согнутая потом вокруг головы. Обычная сборка упростила бы её до двух треугольников, и она бы не согнулась. */
const ribbon=()=>{const ring=[[.034,0],[.031,.0085],[0,.0092],[-.031,.0085],[-.034,0],[-.031,-.0085],[.031,-.0085]],n=ring.length,P=[],F=[],len=52;for(let i=0;i<=len;i++)for(const [y,z] of ring)P.push(STRAP*i/len,y,z);for(let i=0;i<len;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;F.push(a,b,b+n,a,b+n,a+n)}return {P:Float64Array.from(P),F:Int32Array.from(F)}};
/** Полоса вокруг головы от виска до затылка. level(z) задаёт её высоту, off(p) — отступ от черепа. */
const around=(skull,level,off,from)=>{const n=80,C=[],S=[0];for(let i=0;i<=n;i++){const a=mix(from,PI+.02,i/n);let t=.9,p;for(let k=0;k<80;k++){const z=-.03+cos(a)*t;p=[sin(a)*t,level(z),z];const s=skull(...p)-off(p);if(abs(s)<.0004)break;t-=s*.8}C.push(p);if(i)S.push(S[i-1]+hypot(...V.sub(p,C[i-1])))}
 const at=u=>{const s=clamp(u)*S[n];let i=0;while(i<n-1&&S[i+1]<s)i++;const k=(s-S[i])/(S[i+1]-S[i]),p=V.mix(C[i],C[i+1],k),T=V.unit(V.sub(C[min(n,i+2)],C[max(0,i-1)])),g=grad(skull,...p,.004),N=V.unit(V.sub(g,V.mul(T,V.dot(g,T)))),U=V.cross(N,T);return {p,T,U,N}};
 return {at,C,size:S[n],place:(q,s=clamp(q[0]/STRAP))=>{const {p,U,N}=at(s);return V.add(p,V.add(V.mul(U,q[1]),V.mul(N,q[2])))},pin:s=>{const {p,T,U,N}=at(s);return q=>V.add(p,V.add(V.mul(T,q[0]),V.add(V.mul(U,q[1]),V.mul(N,q[2]+.0085))))}}};
/** Две посадки очков на голову гнома. У гномки к ним есть третья, loose: очки на глазах, а ремень идёт поверх распущенных волос. */
export const seats=(kind,{skull,face,hairline,ear})=>{const {like}=KINDS[kind],girl=(like??kind)==='girl',k=girl?.89:1,top=(x,y,n,h)=>{n=V.unit(n);const s=hit(skull,V.add([x,O+y,.15],V.mul(n,.6)),V.mul(n,-1));return new Frame(V.add([s.ox,s.oy,s.oz],V.mul(n,h)),n)};
 const make=(frame,level,off)=>{const rim=frame.out(.1*k,0,.004),strap=around(skull,level,off,atan2(rim[0],rim[2]+.03)),in0=frame.out(-.124*k,0,.034),n=V.unit([0,...frame.dir(0,0,1).slice(1)]);let bulge=.006;while(face(...V.add([0,in0[1],in0[2]],V.mul(n,bulge)))<.013)bulge+=.002;
  // Перемычка: короткая дуга между оправами, которая обходит переносицу.
  const bridge=q=>{const u=q[0]/.045,p=V.add([in0[0]*u,in0[1],in0[2]],V.mul(n,bulge*(1-u*u)+q[2]));return V.add(p,V.mul(V.cross(n,[1,0,0]),q[1]*k))};
  return {frame,k,strap,bridge,eye:q=>frame.out(q[0]*k,q[1]*k,q[2]*k)}};
 /** Ремень поднимается от оправы к виску ровно настолько, чтобы пройти над ухом, и дальше идёт на той же высоте. */
 const over=(frame,off)=>{for(let up=.05;;up+=.005){const level=z=>O+.262+up*step(.23,.02,z),s=around(skull,level,off,.9);if(up>.2||s.C.every((p,i)=>i%2||p[2]>.16||p[2]<-.3||[-.036,0,.036].every(v=>{const {p:q,U,N}=s.at(i/80);return [0,.02].every(w=>ear(...V.add(q,V.add(V.mul(U,v),V.mul(N,w))))>.006)})))return level}};
 const onHair=p=>mix(.015,.058,step(-.05,.06,hairline(...p))),onLoose=p=>mix(.015,.058,step(.24,.17,p[2])),onSkin=()=>.016,low=girl?new Frame([.146,O+.247,.262],[.25,-.02,1]):new Frame([.158,O+.25,.27],[.24,-.03,1]);
 const put=(frame,off)=>make(frame,over(frame,off),off);
 return {eyes:put(low,girl?onHair:onSkin),...girl&&{loose:put(low,onLoose)},
  head:girl?make(top(.143,.555,[.27,.44,.86],.062),z=>O+.55+.42*(z-.2),()=>.058):make(top(.158,.585,[.25,.42,.88],.066),z=>O+.575+.5*(z-.17),()=>.05)}};
/** Куски очков. heads — головы всех гномов: для каждой нужны свои изгиб ремня и наклон. */
export const goggles=heads=>{const P=[],all=part=>Object.entries(heads).flatMap(([kind,{eyes,head}])=>[['eyes',eyes],['head',head]].map(([pose,q])=>({node:`Goggles-${pose}-${kind}`,map:part(q)}))),
  // Ремень очков, надетых на глаза, у гномки бывает двух видов: под собранные волосы и под распущенные.
  belt=part=>all(part).flatMap(p=>{const [,pose,kind]=p.node.split('-'),{loose}=heads[kind];return loose&&pose==='eyes'?[{...p,node:p.node+'-tied'},{node:p.node+'-loose',map:part(loose)}]:[p]}),add=(name,o)=>P.push({name,set:'goggles',local:true,k:1,h:.01,limit:.6,...o});
 const metal=(x,y,z,c,o)=>brass(o,x,y,z,c),INK=[.022,.018,.02],inside=(paint,r,top)=>(u,v,w,c,o)=>{paint(u,v,w,c,o);const k=step(r+.004,r-.002,hypot(u,v))*step(top+.006,top-.004,w);over(o,INK,k*.94);o.metal*=1-k;o.rough=mix(o.rough,.9,k)},hide=(x,y,z,c,o)=>leather(o,x,y,z,c,DARK);
 add('чашка очков',{mirror:true,put:all(q=>q.eye),f:(x,y,z)=>tube(x,y,z,0,0,-.005,.112,.017,.062,.008),min:[-.15,-.15,-.08],max:[.15,.15,.07],h:.0075,tris:420,k:1.1,mat:inside(hide,.106,.09)});
 add('оправа',{mirror:true,put:all(q=>q.eye),f:(u,v,w)=>{const r=sqrt(u*u+v*v),a=atan2(v,u);let d=tube(u,v,w,0,0,.058,.118,.016,.022,.004);d=min(d,tube(u,v,w,0,0,.083,.116,.0215,.0125,.006));d=min(d,tube(u,v,w,0,0,.03,.12,.02,.008,.004));d=cut(d,disc(u,v,w,0,0,.108,.106,.018,.002),.008);
  const n=16,s=PI*2/n,k=(a/s-floor(a/s+.5))*s;d=min(d,sphere(r*cos(k),r*sin(k),w,.134,0,.056,.0075));const m=8,s2=PI*2/m,k2=((a+.2)/s2-floor((a+.2)/s2+.5))*s2;return cut(d,box(r*cos(k2),r*sin(k2),w,.138,0,.084,.006,.0045,.02,.001),.003)},min:[-.16,-.16,.01],max:[.16,.16,.12],h:.0046,tris:1900,k:1.9,e:.0008,mat:inside(metal,.1045,.072)});
 add('перемычка',{put:all(q=>q.bridge),f:(x,y,z)=>box(x,y,z,0,0,0,.05,.021,.0095,.006),min:[-.06,-.04,-.03],max:[.06,.04,.03],h:.0045,tris:260,k:1.4,mat:hide});
 add('зажимы',{put:all(q=>q.bridge),f:(x,y,z)=>{const a=abs(x);return min(box(a,y,z,.025,0,.001,.0085,.027,.014,.004),sphere(a,abs(y),z,.025,.013,.015,.005))},min:[-.05,-.04,-.03],max:[.05,.04,.035],h:.004,tris:380,k:1.6,mat:metal});
 const band=(x,y,z)=>box(x,y,z,STRAP/2,0,0,STRAP/2+.03,.034,.0088,.004);add('ремень очков',{mirror:true,mesh:ribbon(),put:belt(q=>q.strap.place),f:band,k:.8,mat:(x,y,z,c,o)=>{leather(o,x,y,z,c,DARK);if(z>0)over(o,thread,stitch(abs(y)-.0385,x)*.5)}});
 add('шлёвка очков',{mirror:true,put:belt(q=>q.strap.pin(.115)),f:(x,y,z)=>min(box(x,y,z,0,0,.002,.03,.037,.011,.004),box(x,y,z,0,0,.014,.012,.02,.008,.003)),min:[-.04,-.05,-.02],max:[.04,.05,.035],h:.0045,tris:300,k:1.4,mat:metal});
 add('пряжка очков',{mirror:true,put:belt(q=>q.strap.pin(.255)),f:(x,y,z)=>min(cut(box(x,y,z,0,0,.003,.031,.044,.009,.004),box(x,y,z,0,0,.01,.018,.029,.014,.002),.003),box(x,y,z,-.004,0,.009,.021,.005,.005,.002)),min:[-.04,-.055,-.02],max:[.04,.055,.03],h:.0045,tris:420,k:1.4,mat:metal});
 return P};
/** Прижимает волосы там, где сидят очки: под оправой и ремнём они лежат плотно, а рядом снова поднимаются. */
export const press=(seat,skull)=>{const {frame,k,strap}=seat,line=[...strap.C.filter((_,i)=>i%4===0),...[0,.02,.045].map(x=>seat.bridge([x,0,0]))];return p=>{const a=abs(p[0]),L=frame.at(a,p[1],p[2]),front=L.Z>-.2?max(0,hypot(L.X,L.Y)-.128*k):9;let side=9;for(const c of line)side=min(side,hypot(a-c[0],p[1]-c[1],p[2]-c[2]));const e=min(front,max(0,side-.055)),room=.03+e*1.15,d=skull(...p);if(d<room)return p;const n=grad(skull,...p,.006);return V.sub(p,V.mul(n,(d-room)*step(.5,.1,e)))}};
