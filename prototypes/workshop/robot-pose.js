// Из чего складываются движения робота: плавный ход от кадра к кадру, шаг, бег и расчёт локтей и колен.
import * as THREE from 'three';import {V} from './robot-parts.js';
const {PI,sin,cos,min,max,abs,sqrt}=Math,D=PI/180,TAU=2*PI,Q=()=>new THREE.Quaternion();
/** Рабочее место: сторона куба, высота тумбы и сколько от робота до середины куба. side: где стоит тумба, если робот ждёт рядом с ней, то есть вбок и вперёд от него. */
export const DESK={cube:.4,top:.8,reach:.56,side:[.66,.42]};
/** Лента роботов. half: половина ширины, bend: радиус поворота, low и over: высота в ряду и наверху горки, под которой ходят роботы. Ряд чуть ниже стола, чтобы пальцы не задевали борт. free: половина просвета под горкой, flat, foot и soft: форма горки, hover: на сколько куб парит над стеклом. */
export const BELT={half:.34,bend:.66,low:DESK.top-.012,over:2.46,flat:.88,free:.68,foot:.4,soft:.12,hover:.045};
/** Два варианта, которые висят перед арбитром: насколько они отстоят от середины, высота и сколько до них. */
export const CARDS={x:.19,y:1.42,z:.62};
/** С какой скоростью роботы идут, в мерках робота за секунду. По ней едет пол витрины, поэтому стопы не скользят. */
export const PACE=1;
// ─── Время ───
export const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=t=>{t=clamp(t);return t*t*(3-2*t)},wave=(u,n=1,lag=0)=>sin((u*n-lag)*TAU);
/** Среднее между двумя числами, точками или целыми позами. Чего нет во второй позе, остаётся из первой. */
export const mix=(a,b,k)=>typeof a==='number'?a+(b-a)*k:Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*k):Object.fromEntries(Object.entries(a).map(([n,v])=>[n,n in b?mix(v,b[n],k):v]));
/** Значение между кадрами [доля, число, точка или поза]. Последний кадр плавно переходит в первый. */
export const key=(u,...k)=>{let i=k.findLastIndex(q=>q[0]<=u);const a=i<0?[k.at(-1)[0]-1,k.at(-1)[1]]:k[i],b=k[i+1]??[k[0][0]+1,k[0][1]];return mix(a[1],b[1],ease((u-a[0])/max(1e-9,b[0]-a[0])))};
/** То же самое, но ход не замирает в каждом кадре: путь идёт по плавной кривой. from и to задают скорость в начале и в конце. */
export const flow=(u,k,from=0,to=0)=>{let i=0;while(i<k.length-2&&u>k[i+1][0])i++;const way=j=>j<=0?from:j>=k.length-1?to:(k[j+1][1]-k[j-1][1])/(k[j+1][0]-k[j-1][0]),[a,x]=k[i],[b,y]=k[i+1],w=b-a,t=clamp((u-a)/w),q=t*t,c=q*t;return (2*c-3*q+1)*x+(c-2*q+t)*w*way(i)+(3*q-2*c)*y+(c-q)*w*way(i+1)};
/** Поворот [наклон вперёд, поворот влево, крен вправо] в градусах. */
export const spin=([p=0,y=0,r=0])=>Q().setFromEuler(new THREE.Euler(p*D,y*D,r*D,'YXZ'));
export const frame=(x,y)=>Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,x.clone().cross(y)));
/** Сгибает руку или ногу: конец встаёт в точку to, а сустав смотрит в сторону pole. Отдаёт повороты двух костей. front — в какую сторону сустав гнётся: у локтя 1, у колена -1. */
export const bend=(from,to,a,b,pole,front)=>{const v=to.clone().sub(from),d=clamp(v.length(),abs(a-b)+.01,(a+b)*.9995),dir=v.normalize(),x=(a*a-b*b+d*d)/(2*d),h=sqrt(max(0,a*a-x*x)),out=pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize(),mid=dir.clone().multiplyScalar(x).addScaledVector(out,h),one=mid.clone().normalize(),two=dir.clone().multiplyScalar(d).sub(mid).normalize(),axis=dir.clone().cross(out).multiplyScalar(front).normalize();return [frame(axis,one.negate()),frame(axis,two.negate())]};
// ─── Походка ───
/** Стопа в шаге. u — доля круга от касания пяткой, S — на сколько стопа уходит вперёд и назад, lift — высота переноса. Стопа катится с пятки на носок, поэтому не скользит. */
export const ANKLE=.181;const STAND=.6,HEEL=-.085,BALL=.093,TOE=.026;
const roll=(z,pitch,pivot,high=0)=>{const a=pitch*D,y=ANKLE-high,x=-pivot;return [z+pivot+x*cos(a)-y*sin(a),high+x*sin(a)+y*cos(a)]};
const step=(u,S,lift=.07)=>{u=((u%1)+1)%1;
 const land=16,off=-44;if(u<STAND){const z=S-2*S*u/STAND,toe=land*(1-ease(u/.09)),heel=off*ease((u-.33)/(STAND-.33))**1.4,p=toe>0.01?roll(z,toe,HEEL):roll(z,heel,BALL,TOE);return {z:p[0],y:p[1],pitch:toe>0.01?toe:heel,toe:toe>0.01?0:-heel}}
 // В переносе носок остаётся почти ровным, а стопа поднимается настолько, чтобы он не задел пол.
 const t=(u-STAND)/(1-STAND),a=roll(-S,off,BALL,TOE),b=roll(S,land,HEEL),k=t*t*(3-2*t),pitch=key(min(t,.999),[0,off],[.25,off-4],[.72,land*.5],[1,land]),toe=max(0,-pitch)*(1-.45*ease(t/.5)),p=pitch*D,tip=(pitch+toe)*D,ball=BALL*sin(p)-.155*cos(p),low=min(ball-.034,ball+.137*sin(tip)-.034*cos(tip),HEEL*sin(p)-ANKLE*cos(p));
 return {z:a[0]+(b[0]-a[0])*k,y:max(a[1]+(b[1]-a[1])*k+lift*sin(PI*t)**1.3*(1-.35*t),.02*sin(PI*t)-low),pitch,toe}};
export const STEP=.32,CYCLE=2*STEP/STAND/PACE;
export const stroll=(u,{S=STEP,wide=.14,arms=1}={})=>{const L=step(u,S),R=step(u+.5,S),sway=wave(u,1,-.06),bob=cos((u*2-.6)*TAU),foot=(k,s)=>({at:[k*wide,s.y,s.z-.018],turn:[-s.pitch,k*5,0],toe:s.toe}),yaw=cos(u*TAU),arm=(k,c)=>({swing:[c*24*arms+4,17,k*-14],bend:28-c*12*arms,wrist:[0,0,0],curl:.34});
 return {hips:[.022*sway,1.028+.011*bob,0],turn:[3,-7*yaw,2.4*sway],chest:[5,6*yaw,-1.2*sway],head:[2,1.5*yaw,-.5*sway],left:arm(1,-yaw),right:arm(-1,yaw),feet:{l:foot(1,L),r:foot(-1,R)}}};
/** Бег. Стопа касается пола меньше половины круга, поэтому между шагами робот летит. Сзади пятка подлетает почти к бедру. */
export const DASH={pace:2.2,stand:.34,S:.26};DASH.cycle=2*DASH.S/DASH.stand/DASH.pace;
const bound=u=>{u=((u%1)+1)%1;const {S,stand}=DASH,off=-52;if(u<stand){const z=S-2*S*u/stand,heel=off*ease((u-.1)/(stand-.1))**1.5,p=roll(z,heel,BALL,TOE);return {z:p[0],y:p[1],pitch:heel,toe:-heel}}
 const t=(u-stand)/(1-stand),a=roll(-S,off,BALL,TOE),v=-2*S/stand*(1-stand),pitch=flow(t,[[0,off],[.2,-88],[.45,-62],[.75,-6],[.9,8],[1,0]]);return {z:flow(t,[[0,a[0]],[.2,-.5],[.45,-.2],[.72,.24],[.88,.36],[1,S]],v*.6,v),y:flow(t,[[0,a[1]],[.2,.47],[.45,.5],[.72,.36],[.88,.25],[1,ANKLE]],.9,-.3),pitch,toe:max(0,-off*(1-t*5))}};
/** Робот бежит: корпус наклонён, локти согнуты и работают в такт. */
export const dash=u=>{const L=bound(u),R=bound(u+.5),yaw=cos((u-.06)*TAU),bob=-cos((u-DASH.stand/2)*2*TAU),foot=(k,s)=>({at:[k*.115,s.y,s.z-.03],turn:[-s.pitch,k*3,0],toe:s.toe}),arm=(k,c)=>({swing:[c*34-4,27,k*-4],bend:94+c*10,wrist:[0,0,0],curl:1.25,thumb:1.5});
 return {hips:[.012*wave(u,1,-.06),.985+.034*bob,-.02],turn:[9,-11*yaw,2*wave(u,1,-.06)],chest:[16,11*yaw,0],head:[5,1*yaw,0],left:arm(1,-yaw),right:arm(-1,yaw),feet:{l:foot(1,L),r:foot(-1,R)}}};
/** Переступает на месте. hops: [начало, конец, откуда, куда] по ходу вперёд. Отдаёт место стопы и насколько она поднята. */
export const tread=(u,hops)=>{let z=hops[0][2],y=0;for(const [a,b,from,to] of hops)if(u>=a){const t=clamp((u-a)/(b-a));z=from+(to-from)*ease(t);y=.055*sin(PI*t)}return [z,y]};
// ─── Опоры ───
/** Стопы стоят. dz сдвигает каждую вперёд, dy поднимает. */
export const stance=([lz,ly]=[0,0],[rz,ry]=[0,0])=>({l:{at:[.245,ANKLE+ly,lz-.045],turn:[ly*160,16,0]},r:{at:[-.245,ANKLE+ry,rz-.09],turn:[ry*160,-16,0]}});
export const still=(o={})=>({l:{at:[.245,ANKLE,-.045],turn:[0,16,0]},r:{at:[-.245,ANKLE,-.09],turn:[0,-16,0]},...o});
/** Рука свободно висит. */
export const hang=(k,u)=>({swing:[-20+1.2*wave(u,1,.2),29,k*0],bend:44+1.5*wave(u),wrist:[0,k*12,k*-18],curl:.34,thumb:.12});
