// Движения робота. Каждое движение описывает позу в долях круга: где таз, куда смотрят корпус и голова, где стоят стопы и что делают руки. Колени и локти находятся сами.
import * as THREE from 'three';import {V,embody} from './robot-parts.js';import {robot,BIG} from './robot-body.js';import {materials,ROLES,WARM,EYE} from './robot-look.js';
const {PI,sin,cos,min,max,abs,sqrt,acos}=Math,D=PI/180,TAU=2*PI,Q=()=>new THREE.Quaternion();
/** Рабочее место: сторона куба, высота тумбы и сколько от робота до середины куба. */
export const DESK={cube:.4,top:.8,reach:.56};
/** Два варианта, которые висят перед арбитром: насколько они отстоят от середины, высота и сколько до них. */
export const CARDS={x:.19,y:1.42,z:.62};
/** С какой скоростью роботы идут, в мерках робота за секунду. По ней едет пол витрины, поэтому стопы не скользят. */
export const PACE=1;
// ─── Время ───
export const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=t=>{t=clamp(t);return t*t*(3-2*t)},wave=(u,n=1,lag=0)=>sin((u*n-lag)*TAU);
/** Значение между кадрами [доля, число или точка]. Последний кадр плавно переходит в первый. */
export const key=(u,...k)=>{let i=k.findLastIndex(q=>q[0]<=u);const a=i<0?[k.at(-1)[0]-1,k.at(-1)[1]]:k[i],b=k[i+1]??[k[0][0]+1,k[0][1]],t=ease((u-a[0])/max(1e-9,b[0]-a[0]));return a[1].map?a[1].map((v,e)=>v+(b[1][e]-v)*t):a[1]+(b[1]-a[1])*t};
/** Поворот [наклон вперёд, поворот влево, крен вправо] в градусах. */
export const spin=([p=0,y=0,r=0])=>Q().setFromEuler(new THREE.Euler(p*D,y*D,r*D,'YXZ'));
const frame=(x,y)=>Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,x.clone().cross(y)));
/** Сгибает руку или ногу: конец встаёт в точку to, а сустав смотрит в сторону pole. Отдаёт повороты двух костей. front — в какую сторону сустав гнётся: у локтя 1, у колена -1. */
export const bend=(from,to,a,b,pole,front)=>{const v=to.clone().sub(from),d=clamp(v.length(),abs(a-b)+.01,(a+b)*.9995),dir=v.normalize(),x=(a*a-b*b+d*d)/(2*d),h=sqrt(max(0,a*a-x*x)),out=pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize(),mid=dir.clone().multiplyScalar(x).addScaledVector(out,h),one=mid.clone().normalize(),two=dir.clone().multiplyScalar(d).sub(mid).normalize(),axis=dir.clone().cross(out).multiplyScalar(front).normalize();return [frame(axis,one.negate()),frame(axis,two.negate())]};
// ─── Походка ───
/** Стопа в шаге. u — доля круга от касания пяткой, S — на сколько стопа уходит вперёд и назад, lift — высота переноса. Стопа катится с пятки на носок, поэтому не скользит. */
const STAND=.6,ANKLE=.181,HEEL=-.085,BALL=.093,TOE=.026;
const step=(u,S,lift=.07)=>{u=((u%1)+1)%1;const roll=(z,pitch,pivot,high=0)=>{const a=pitch*D,y=ANKLE-high,x=-pivot;return [z+pivot+x*cos(a)-y*sin(a),high+x*sin(a)+y*cos(a)]};
 const land=16,off=-44;if(u<STAND){const z=S-2*S*u/STAND,toe=land*(1-ease(u/.09)),heel=off*ease((u-.33)/(STAND-.33))**1.4,p=toe>0.01?roll(z,toe,HEEL):roll(z,heel,BALL,TOE);return {z:p[0],y:p[1],pitch:toe>0.01?toe:heel,toe:toe>0.01?0:-heel}}
 // В переносе носок остаётся почти ровным, а стопа поднимается настолько, чтобы он не задел пол.
 const t=(u-STAND)/(1-STAND),a=roll(-S,off,BALL,TOE),b=roll(S,land,HEEL),k=t*t*(3-2*t),pitch=key(min(t,.999),[0,off],[.25,off-4],[.72,land*.5],[1,land]),toe=max(0,-pitch)*(1-.45*ease(t/.5)),p=pitch*D,tip=(pitch+toe)*D,ball=BALL*sin(p)-.155*cos(p),low=min(ball-.034,ball+.137*sin(tip)-.034*cos(tip),HEEL*sin(p)-ANKLE*cos(p));
 return {z:a[0]+(b[0]-a[0])*k,y:max(a[1]+(b[1]-a[1])*k+lift*sin(PI*t)**1.3*(1-.35*t),.02*sin(PI*t)-low),pitch,toe}};
const STEP=.32,CYCLE=2*STEP/STAND/PACE;
const stroll=(u,{S=STEP,wide=.14,arms=1}={})=>{const L=step(u,S),R=step(u+.5,S),sway=wave(u,1,-.06),bob=cos((u*2-.6)*TAU),foot=(k,s)=>({at:[k*wide,s.y,s.z-.018],turn:[-s.pitch,k*5,0],toe:s.toe}),yaw=cos(u*TAU),arm=(k,c)=>({swing:[c*24*arms+4,17,k*-14],bend:28-c*12*arms,wrist:[0,0,0],curl:.34});
 return {hips:[.022*sway,1.028+.011*bob,0],turn:[3,-7*yaw,2.4*sway],chest:[5,6*yaw,-1.2*sway],head:[2,1.5*yaw,-.5*sway],left:arm(1,-yaw),right:arm(-1,yaw),feet:{l:foot(1,L),r:foot(-1,R)}}};
// ─── Движения ───
const still=(o={})=>({l:{at:[.245,ANKLE,-.045],turn:[0,16,0]},r:{at:[-.245,ANKLE,-.09],turn:[0,-16,0]},...o});
const hang=(k,u)=>({swing:[-20+1.2*wave(u,1,.2),29,k*0],bend:44+1.5*wave(u),wrist:[0,k*12,k*-18],curl:.34,thumb:.12});
const HALF=DESK.cube/2,MID=DESK.top+HALF;
export const MOVES={
 idle:{name:'Стоит',long:7,at:u=>{const look=key(u,[0,[2,0,0]],[.18,[2,0,0]],[.24,[4,26,5]],[.42,[4,26,5]],[.48,[-3,-20,-4]],[.68,[-3,-20,-4]],[.75,[2,0,0]]),b=wave(u,2);return {hips:[.012*wave(u,1),1.012+.0025*b,.0],turn:[1,2*wave(u,1,.1),.8*wave(u,1)],chest:[1+.6*b,look[1]*.16,0],head:look,left:hang(1,u),right:hang(-1,u),feet:still()}}},
 walk:{name:'Идёт',long:CYCLE,moves:true,at:u=>stroll(u)},
 carry:{name:'Несёт куб',long:CYCLE*.94,moves:true,cube:'hands',at:u=>{const s=stroll(u,{S:STEP*.94,arms:0}),b=.006*wave(u,2,.1),grip=k=>({to:[k*(HALF+.044),.985+b,.25],pole:[k*.7,-.3,-1],fingers:[-k*.16,-.12,1],palm:[-k,.12,0],curl:.14,thumb:-.5});return {...s,turn:[0,s.turn[1]*.6,s.turn[2]],chest:[-5,s.chest[1]*.35,s.chest[2]],head:[4,0,0],hold:{at:[0,1.125+b,.36],turn:[-3,0,.8*wave(u)]},left:grip(1),right:grip(-1)}}},
 // Отвёртка стоит вертикально над углом куба, кисть крутит её вокруг своей оси и перехватывает.
 screw:{name:'Крутит отвёрткой',long:1.7,cube:'desk',tool:'driver',at:u=>{const t=key(u,[0,-34],[.4,42],[.52,42],[.92,-34]),up=key(u,[0,0],[.42,0],[.52,.012],[.88,.012],[.95,0]),x=-.115,z=DESK.reach-.12,y=DESK.top+DESK.cube+.235+up,a=(t-28)*D,f=[sin(a)*.9+.35,-.12,cos(a)];return {hips:[-.02,1.0,-.02],turn:[7,-4,0],chest:[15,-6-t*.05,-2],head:[31,-5,-6],right:{grip:[x,y,z],pole:[-1,-.7,-.3],fingers:f,palm:[f[2],0,-f[0]],curl:1},left:{to:[HALF-.02,DESK.top+DESK.cube+.09,DESK.reach-.17],pole:[1,-.35,-.5],fingers:[-.35,-.32,1],palm:[0,-1,-.3],curl:.14,thumb:-.5},feet:still({l:{at:[.225,ANKLE,.09],turn:[0,16,0]},r:{at:[-.215,ANKLE,-.1],turn:[0,-18,0]}})}}},
 // Луч проходит по кубу слева направо, и куб загорается зелёным.
 scan:{name:'Проверяет сканером',long:4.4,cube:'desk',tool:'scanner',at:u=>{const x=key(u,[0,-.12],[.38,.12],[.5,.12],[.88,-.12]),nod=key(u,[.4,0],[.44,1],[.49,0],[.9,0],[.94,1],[.99,0]),aim=V(x*.55+.12,-.93,.42).normalize(),grip=[-.2+x*.6,DESK.top+DESK.cube+.3,DESK.reach-.17];return {hips:[-.015,1.02,-.03],turn:[2,-3,0],chest:[8,x*60,-2],head:[28+nod*7,x*75-4,-4],right:{grip,pole:[-1,-.75,-.3],fingers:aim.toArray(),palm:[1,.1,-.2],curl:.96},left:{to:[.27,DESK.top+.082,.36],pole:[1,-.1,-.8],fingers:[-.3,-.35,1],palm:[0,-1,-.3],curl:.14,thumb:-.5},feet:still(),beam:1}}},
 // Перед роботом висят два варианта. Он смотрит на один, потом на другой и касается того, который выбрал.
 choose:{name:'Выбирает вариант',long:6,cards:true,at:u=>{const side=u<.5?1:-1,v=u*2%1,look=key(v,[0,0],[.1,-side],[.3,-side],[.4,side],[1,side]),tap=key(v,[0,0],[.5,0],[.62,1],[.7,1],[.84,0]),near=[-.3,1.12,.3],far=[side*CARDS.x-(side>0?.02:.05),CARDS.y-.1,CARDS.z-.2],to=near.map((a,i)=>a+(far[i]-a)*tap);
  return {hips:[0,1.033,0],turn:[1,look*3,0],chest:[2+4*tap,look*9*(1-tap*.3)+side*tap*9,0],head:[3,look*17,look*-3],right:{to,pole:[-1,-.8,-.3],fingers:[side*.12*tap,.35+.1*tap,1],palm:[.75,-.6,.1],curl:.18+.3*tap,thumb:.3},left:hang(1,u),feet:still(),picked:tap>.9||(v>.6&&v<.96)?side:0}}},
 call:{name:'Зовёт человека',long:1.6,cube:'side',ring:'#ffab45',at:u=>{const w=wave(u);return {hips:[.02,1.033,0],turn:[0,6,1.5],chest:[-2,8,2+1.2*w],head:[-3,10,-7+2*w],right:{to:[-.46-.075*w,1.7,.12],pole:[-.6,-1,-.3],fingers:[-.35*w,1,.05],palm:[0,.05,1],curl:.08,thumb:-.5},left:{to:[.4,1.13,.36],pole:[.7,-.8,-.6],fingers:[.75,.05,.8],palm:[-.1,1,.15],curl:.2,thumb:-.4},feet:still()}}},
 approve:{name:'Одобряет',long:1.8,ring:'#5dff9a',at:u=>{const n=max(0,wave(u,2,.05)),p=key(u,[0,0],[.15,1],[.32,.2],[.5,.5],[.65,1],[.82,.2]);return {hips:[0,1.032-.006*n,0],turn:[1,6,0],chest:[2+2*n,8,0],head:[2+13*n,4,-5],right:{to:[-.27,1.27+.035*p,.36+.02*p],pole:[-.7,-1,-.3],fingers:[.75,.12,.7],palm:[.7,0,-.75],curl:1,thumb:-1},left:hang(1,u),feet:still()}}}};
// ─── Живой робот ───
let shape;/** Где в кулаке лежит рукоять, если считать от запястья: насколько внутрь ладони и насколько ниже. */
const FIST=[.036*BIG,.09*BIG],FINGERS=[[12,80,84],[12,82,86]];
export class Robot{
 constructor(look){this.root=new THREE.Group();this.tools={};this.t=Math.random()*3;this.dress(look);this.do('idle')}
 /** Меняет роль и отделку. look: {role, finish, color, beacon}. */
 dress(look){this.look=look;const {role,finish='white',color=ROLES[role].color,beacon=false}=look,old=this.body;this.skin=materials(finish,color);this.body=embody(shape??=robot(),this.skin);if(old){this.root.remove(old.root);for(const m of ['glow','lamp','eye','line','beacon'])old.skins[m]?.material.dispose();Object.values(old.skins)[0].skeleton.dispose();for(const [n,b] of Object.entries(this.body.bones)){b.quaternion.copy(old.bones[n].quaternion);b.position.copy(old.bones[n].position)}for(const t of Object.values(this.tools))this.body.bones['hand.r'].add(t)}
  this.root.add(this.body.root);for(const n of ['beacon','beaconBase'])this.body.skins[n].visible=beacon}
 do(name){if(this.name===name)return;this.name=name;this.move=MOVES[name];this.t=0;this.was=Object.fromEntries(Object.entries(this.body.bones).map(([n,b])=>[n,[b.quaternion.clone(),b.position.clone()]]));this.since=this.posed?0:9;for(const [n,t] of Object.entries(this.tools))t.visible=n===this.move.tool}
 /** Даёт в правую руку инструмент. Он лежит в кулаке, поэтому движется вместе с кистью. */
 give(name,tool){this.tools[name]=tool;tool.position.set(FIST[0],-FIST[1],0);tool.scale.set(BIG,BIG,name==='driver'?1:BIG);tool.visible=this.move.tool===name;this.body.bones['hand.r'].add(tool)}
 update(dt){this.t+=dt;this.since+=dt;const s=this.move.at(this.t/this.move.long%1);this.pose(s);this.shown=s;this.posed=true;const k=ease(this.since/.45);if(k<1)for(const [n,b] of Object.entries(this.body.bones)){const [q,p]=this.was[n];b.quaternion.slerpQuaternions(q.clone(),b.quaternion.clone(),k);b.position.lerpVectors(p,b.position.clone(),k)}
  const m=this.skin,blink=this.move.ring&&this.name==='call'?.55+.45*sin(this.t*7):1;m.glow.emissive.lerp(new THREE.Color(this.move.ring??WARM),min(1,dt*6));m.glow.emissiveIntensity=2.3*blink;m.beacon.emissiveIntensity=this.name==='call'?.3+3.4*max(0,sin(this.t*7)):1.1;
  // Глаза моргают коротко и редко.
  const c=this.t%4.3;m.eye.emissiveIntensity=c<.11?.02:EYE}
 /** Поворот, который делает кость отвесной. */
 plumb(a,b){const {home}=this.body;return (this.plumbs??={})[a]??=Q().setFromUnitVectors(home[b].clone().sub(home[a]).normalize(),V(0,-1,0))}
 /** Ставит кости по описанию позы. */
 pose(s){const {bones,home}=this.body,W={},P={},vec=a=>V(...a).normalize();
  const set=(n,q,from)=>{const b=bones[n];if(from){P[n]=home[n].clone().sub(home[from]).applyQuaternion(W[from]).add(P[from]);b.quaternion.copy(W[from]).invert().multiply(q)}else b.quaternion.copy(q);W[n]=q.clone()};
  P.hips=V(...s.hips);bones.hips.position.copy(P.hips);const hip=spin(s.turn),chest=spin(s.chest),head=spin(s.head);set('hips',hip);set('spine',Q().slerpQuaternions(hip,chest,.5),'hips');set('chest',chest,'spine');set('neck',Q().slerpQuaternions(chest,head,.4),'chest');set('head',head,'neck');
  if(s.hold){bones.hold.position.set(...s.hold.at);bones.hold.quaternion.copy(spin(s.hold.turn))}
  for(const [q,k] of [['l',1],['r',-1]]){const a=s[q==='l'?'left':'right'],up='upperarm.'+q,fore='forearm.'+q,hand='hand.'+q,S=home[up].clone().sub(home.chest).applyQuaternion(W.chest).add(P.chest),A=home[up].distanceTo(home[fore]),B=home[fore].distanceTo(home[hand]);let one,two,three;
   if(a.swing){const [f,out,tw]=a.swing;one=chest.clone().multiply(Q().setFromEuler(new THREE.Euler(-f*D,tw*D,k*out*D,'ZXY')));two=one.clone().multiply(spin([-a.bend,0,0]));three=two.clone().multiply(spin(a.wrist))}
   else{const f=vec(a.fingers).negate(),p=vec(a.palm),x=p.addScaledVector(f,-p.dot(f)).normalize().multiplyScalar(-k);three=frame(x,f);
    // grip говорит, где держать инструмент, а запястье находится по повороту кисти.
    const to=a.to?V(...a.to):V(...a.grip).sub(V(-k*FIST[0],-FIST[1],0).applyQuaternion(three));[one,two]=bend(S,to,A,B,vec(a.pole),1)}
   set(up,one,'chest');set(fore,two,up);set(hand,three,fore);// Наплечник остаётся на месте, пока рука опущена, и поднимается вслед за ней, когда она идёт вверх.
   const lift=2*acos(min(1,abs(bones[up].quaternion.w)))/D;bones['pad.'+q].quaternion.slerpQuaternions(Q(),bones[up].quaternion,.05+.4*ease((lift-35)/55));
   const c=a.curl??.3,th=a.thumb??c;FINGERS.forEach((l,i)=>l.forEach((g,j)=>bones[`f${i}${j}.${q}`].quaternion.copy(spin([j||c>.6?0:(i-.5)*-9,0,-k*g*c]))));// Большой палец сходится с остальными. Меньше нуля он уходит вбок, а при -1 ещё и выпрямляется: так показывают «отлично».
   const flat=clamp(-th*2),line=clamp(-th*2-1);[[-24,-36],[-4,-29],[12,-25]].forEach(([open,straight],j)=>bones[`t${j}.${q}`].quaternion.copy(spin([0,j?0:k*90*flat,k*(th<0?straight*line:open*(1-th)+[0,4,34][j]*th)])));
   const f=s.feet[q],thigh='thigh.'+q,shin='shin.'+q,foot='foot.'+q,H=home[thigh].clone().sub(home.hips).applyQuaternion(W.hips).add(P.hips),yaw=f.turn[1]*D;const [t1,t2]=bend(H,V(...f.at),home[thigh].distanceTo(home[shin]),home[shin].distanceTo(home[foot]),V(sin(yaw),0,cos(yaw)),-1);// Кости ноги в исходной позе чуть наклонены, а расчёт считает их отвесными. Без этой поправки стопа вставала бы мимо места.
   t1.multiply(this.plumb(thigh,shin));t2.multiply(this.plumb(shin,foot));set(thigh,t1,'hips');set(shin,t2,thigh);set(foot,spin(f.turn),shin);bones['toe.'+q].quaternion.copy(spin([-(f.toe||0),0,0]))}}
 carried(){this.body.bones.hold.updateWorldMatrix(true,false);return this.body.bones.hold.matrixWorld}}
