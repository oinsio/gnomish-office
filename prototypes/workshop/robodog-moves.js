// Движения робособаки. Каждое описывает позу в долях круга: где туловище, куда смотрят шея и голова и где стоят лапы. Колени находятся сами.
import {V} from './robot-parts.js';import {DESK,PACE,clamp,ease,flow,key,mix,spin,wave} from './robot-pose.js';
const {PI,sin,cos,min,max,abs,hypot,asin,atan2}=Math,D=PI/180;
/** Размеры тела, от которых зависят движения: насколько лапы отстоят от середины, высота бедра, шарниры шеи, середина стекла от верхнего шарнира, опора лапы и высота колена, которое лежит на полу. */
export const SIDE=.142,HIGH=.58,FRONT=.225,REAR=-.255,NECK=[0,.722,.256],NOD=[0,.838,.334],GLASS=[0,.081,.15],BALL=.044,KNEE=.043,LEGS=[['f',FRONT],['b',REAR]];
/** Куда собака подходит с проверкой: сколько от её середины до середины куба. */
export const CHECK=1.06;
/** Лента: высота, половина ширины и сколько от её середины до места, откуда собака прыгает. */
export const BELT={top:DESK.top,half:.34,far:1.16};
/** Площадка зарядки: радиус, высота и докуда от неё отходит собака. */
export const PAD={r:.58,top:.03,far:1.4};
/** То, чего в большинстве движений нет. spot — место и поворот собаки на полу, floor — высота пола под ней, beam — луч из стекла, charge, good и bad — заряжается ли она, довольна ли и нашла ли ошибку. */
export const CALM={spot:[0,0,0],floor:0,beam:{at:[0,1,CHECK-DESK.cube/2],across:[0,0],on:0,ring:0},charge:0,good:0,bad:0};
const foot=(p,q,x=0,y=0,z=0)=>[(q==='l'?1:-1)*(SIDE+.012+x),BALL+y,(p==='f'?FRONT:REAR)+z],four=f=>Object.fromEntries(LEGS.flatMap(([p])=>['l','r'].map(q=>[p+q,f(p,q)])));
// ─── Шаг ───
/** Рысь: лапы переставляются крест-накрест. Опорная лапа едет назад с той же скоростью, что и пол. */
const S=.15,TROT=2*S/.5/PACE,lag=(p,q)=>(p==='f')===(q==='l')?0:.5,trot=(u,lift=.075)=>four((p,q)=>{const t=(u+lag(p,q))%1,k=(t-.5)*2;return t<.5?foot(p,q,-.03,0,S-4*S*t+.01):foot(p,q,-.03,lift*sin(PI*k)**1.2,-S+2*S*ease(k)+.01)});
const upright=(p,q)=>foot(p,q,0,0,p==='f'?.035:-.02),STAND={body:[0,.528,0],turn:[0,0,0],neck:[4,0,0],head:[-2,0,0],feet:four(upright)};
const there=([x,z,a],[px,pz])=>{const s=sin(a*D),c=cos(a*D);return [x+px*c+pz*s,z-px*s+pz*c]},back=([x,z,a],[px,pz])=>there([0,0,-a],[px-x,pz-z]);
/** Собака идёт и поворачивается по пути path: секунда → [x, z, поворот]. Каждая лапа стоит на своём месте, пока тело едет над ней, а потом переступает туда, где тело будет дальше. Когда путь стоит, лапы тоже стоят. ground — высота пола в точке. */
const STEP=.52,walk=(t,path,ground=()=>0)=>{const spot=path(t),feet=four((p,q)=>{const v=t/STEP-lag(p,q),n=Math.floor(v),[x,,z]=upright(p,q),plant=i=>there(path((i+lag(p,q)+.25)*STEP),[x,z]),a=plant(n),b=plant(n+1),k=clamp((v-n-.5)*2),far=hypot(b[0]-a[0],b[1]-a[1]),now=[0,1].map(i=>a[i]+(b[i]-a[i])*ease(k)),at=back(spot,now);return [at[0],BALL+ground(a)+(ground(b)-ground(a))*ease(k*1.6)+.075*min(1,far/.12)*sin(PI*k)**1.2,at[1]]});
 const ahead=path(t+.06),speed=min(1,hypot(ahead[0]-spot[0],ahead[1]-spot[1],(ahead[2]-spot[2])*D*.3)/.06);return {...STAND,spot,body:[0,.528-.008*speed+.01*speed*cos((t/STEP*2-.3)*2*PI),0],turn:[0,0,1.3*speed*wave(t/STEP)],neck:[4+3*speed,0,0],feet}};
// ─── Взгляд ───
const minus=(a,b)=>V(...a.map((v,i)=>v-b[i]));
/** Поворот головы, при котором стекло смотрит в точку to. */
const gaze=({body,turn,neck},to)=>{const B=spin(turn),p=V(...body).add(minus(NECK,[0,HIGH,0]).applyQuaternion(B)).add(minus(NOD,NECK).applyQuaternion(B.clone().multiply(spin(neck)))),v=V(...to).sub(p),flat=hypot(v.x,v.z);return [-(atan2(v.y,flat)-asin(GLASS[1]/hypot(v.y,flat)))/D,atan2(v.x,v.z)/D,0]};
// ─── Лёжа ───
/** Согнутые голени лежат на полу от колена до опоры. Ниже собаку опускать нельзя, иначе шарнир посередине голени уходит в бедро. */
const lying=u=>({body:[0,.19,0],turn:[0,0,0],neck:[44+.6*wave(u),0,0],head:[16,0,0],feet:four((p,q)=>foot(p,q,.012,0,.073))});
const raise=(pose,y)=>({...pose,body:[pose.body[0],pose.body[1]+y,pose.body[2]],feet:Object.fromEntries(Object.entries(pose.feet).map(([n,f])=>[n,[f[0],f[1]+y,f[2]]]))});
// ─── Прыжок через ленту ───
/** Времена прыжка по порядку: присела, оттолкнулась, пролетела, приземлилась, выпрямилась. rise — насколько тело взлетает после толчка. */
const LEAP=(()=>{const down=.45,push=.14,fly=.78,land=.16,up=.42,off=down+push,on=off+fly;return {down,off,on,flat:on+land,done:on+land+up,rise:.74,low:.4,high:.66,pace:2*BELT.far/(fly+(push+land)/2),push,fly,land}})();
/** Поза через t секунд после начала прыжка. Собака летит из точки z = −far в точку z = far. */
const leap=t=>{const {down,off,on,flat,done,rise,low,high,pace,push,fly,land}=LEAP,lift=4*rise/fly,end=2*BELT.far,s=clamp((t-off)/fly);
 const height=t=>t<down?mix(.528,low,ease(t/down)):t<off?flow(t,[[down,low],[off,high]],0,lift):t<on?high+4*rise*s*(1-s):t<flat?flow(t,[[on,high],[flat,low+.02]],-lift,0):mix(low+.02,.528,ease((t-flat)/(done-flat))),along=t<down?0:t<off?flow(t,[[down,0],[off,pace*push/2]],0,pace):t<on?pace*(push/2+t-off):t<flat?flow(t,[[on,end-pace*land/2],[flat,end]],pace,0):end;
 const pitch=flow(t,[[0,0],[down,3],[off,-34],[(off+on)/2,-6],[on,28],[flat,5],[done,0]]),body=[0,height(t),along],turn=[pitch,0,0],nose=flow(t,[[0,-2],[down,-14],[off,-16],[(off+on)/2,8],[on,10],[flat,2],[done,-2]]);
 const feet=four((p,q)=>{const front=p==='f',[x,y,z]=upright(p,q),go=front?off-.07:off,stop=on+(front?.045:.12),hip=V(0,0,front?FRONT:REAR).applyQuaternion(spin(turn)),h=clamp((t-go)/(stop-go)),tuck=front?flow(h,[[0,-.3],[.2,-.185],[.62,-.185],[1,-.44]]):flow(h,[[0,-.42],[.3,-.2],[.84,-.185],[1,-.36]]),out=front?flow(h,[[0,.1],[.2,.06],[.62,.06],[1,.16]]):flow(h,[[0,-.22],[.3,-.06],[.84,.09],[1,.07]]),air=[x,height(t)+hip.y+tuck,along+hip.z+out],a=[x,y,z],b=[x,y,z+end];
  return t<=go?a:t>=stop?b:mix(mix(a,air,ease((t-go)/.22)),b,ease((t-stop+.13)/.13))});
 return {body,turn,neck:[4-pitch*.5,0,0],head:[nose,0,0],feet}};
/** Через сколько секунд собака поворачивается и сколько длится прыжок туда вместе с поворотом. */
const AROUND={from:LEAP.done+.25,to:LEAP.done+1.75,half:LEAP.done+2.1};
/** Дорога к площадке и обратно: [секунда, z, поворот]. Собака приходит мордой к площадке, поворачивается на ней, ложится, а потом уходит вперёд. */
const ROAD=[[0,PAD.far,180],[.4,PAD.far,180],[2.5,0,180],[4.1,0,360],[12.2,0,360],[14.3,PAD.far,360],[15.9,PAD.far,540],[16.4,PAD.far,540]],ROUND=ROAD.at(-1)[0],NAP={down:4.5,lie:5.6,wake:10.7,up:11.8};
const road=t=>{t=clamp(t,0,ROUND);const i=max(0,ROAD.findLastIndex(k=>k[0]<=t)),[a,z,y]=ROAD[i],[b,z2,y2]=ROAD[i+1]??ROAD[i],k=ease((t-a)/max(1e-9,b-a));return [0,z+(z2-z)*k,y+(y2-y)*k]};
/** Высота пола у площадки. Лапу, которая попала на самый край, не различить, поэтому край считается серединой скоса. */
const onPad=([x,z])=>PAD.top*clamp((PAD.r+.02-hypot(x,z))/.05);
const FACE=CHECK-DESK.cube/2,MID=DESK.top+DESK.cube/2;
/** Движения. at даёт позу для доли круга u. cube и gear говорят, какой предмет стоит рядом. Остальное нужно витрине: face поворачивает собаку к зрителю, alone и front сдвигают её, когда она одна и когда стоит с роботами, а wide отодвигает камеру. */
export const TRICKS={
 idle:{name:'Стоит',long:6.5,at:u=>{const look=key(u,[0,[-2,0,0]],[.14,[-2,0,0]],[.2,[-8,34,10]],[.4,[-8,34,10]],[.47,[4,-26,-13]],[.7,[4,-26,-13]],[.78,[-2,0,0]]);return {...STAND,body:[.006*wave(u),.528+.003*wave(u,3),0],turn:[0,look[1]*.05,0],neck:[4-look[0]*.2,look[1]*.35,0],head:look}}},
 trot:{name:'Бежит рысцой',long:TROT,moves:true,at:u=>({body:[0,.522+.012*cos((u*2-.3)*2*PI),0],turn:[1.2*wave(u,2),2*wave(u),1.5*wave(u)],neck:[6+2*wave(u,2,.1),0,0],head:[1.5*wave(u,2,.2),0,0],feet:trot(u)})},
 // Собака приседает, одним прыжком перелетает ленту, разворачивается и прыгает обратно.
 leap:{name:'Перепрыгивает ленту',long:2*AROUND.half,gear:'belt',face:-1,wide:1.5,front:[.5,.9],at:u=>{const t=u*2%1*AROUND.half,{from,to}=AROUND,far=BELT.far,path=t=>[0,far,180*ease((t-from)/(to-from))],pose=t<LEAP.done?{...leap(t),spot:[0,-far,0]}:walk(t,path),[x,z,a]=pose.spot;return u<.5?pose:{...pose,spot:[-x,-z,a+180]}}},
 haul:{name:'Везёт куб',long:TROT,moves:true,cube:'back',at:u=>({body:[0,.505+.007*cos((u*2-.3)*2*PI),0],turn:[.6*wave(u,2),1.2*wave(u),.8*wave(u)],neck:[20,0,0],head:[3+wave(u,2,.2),0,0],feet:trot(u,.055)})},
 // Сначала по кубу сверху вниз проходит лежачая полоса луча, потом слева направо стоячая. Собака ведёт луч головой и чуть-чуть всем телом.
 inspect:{name:'Проверяет куб',long:6.4,cube:'desk',face:-1,wide:1.35,alone:[.45,-.27],front:[.75,.35],at:u=>{const y=key(u,[0,MID+.17],[.1,MID+.17],[.42,MID-.17],[.5,MID],[.86,MID],[.97,MID+.17]),x=key(u,[.42,0],[.5,.17],[.82,-.17],[.92,0]),on=key(u,[.05,0],[.09,1],[.42,1],[.455,0],[.49,0],[.53,1],[.82,1],[.86,0]),s={...STAND,body:[x*.16,.522+(y-MID)*.08,.02],turn:[-5-(y-MID)*26,x*30,-x*14],neck:[-9-(y-MID)*40,x*40,0]},at=[x,y,FACE];return {...s,head:gaze(s,at),beam:{at,across:u<.47?[.17,0]:[0,.17],on,ring:0}}}},
 // Дважды подпрыгивает на всех лапах, а потом встаёт на задние и перебирает передними.
 happy:{name:'Радуется',long:3.8,cube:'desk',face:-1,wide:1.35,alone:[.45,-.27],front:[.75,.35],at:u=>{const hop=(a,b)=>{const s=clamp((u-a)/(b-a));return 4*s*(1-s)},one=hop(.08,.21),two=hop(.29,.42),h=.22*(one+two),tilt=one-two,dip=key(u,[0,0],[.055,1],[.085,0],[.21,0],[.25,1],[.295,0],[.42,0],[.46,1],[.54,.5],[.62,0]),up=key(u,[.5,0],[.63,1],[.86,1],[.97,0]),paw=wave(u,9);
  const low={...STAND,body:[0,.528+h-.1*dip,0],turn:[5*dip-7*(one+two),11*tilt,7*tilt],neck:[4-6*(one+two)+8*dip,8*tilt,0],head:[-6,15*tilt,13*tilt],feet:four((p,q)=>{const [x,y,z]=upright(p,q);return [x,y+h*1.12,z-.03*(one+two)]})},high={body:[.006*paw,.62+.01*wave(u,9,.2),-.2],turn:[-52,3*paw,2*paw],neck:[40,0,0],head:[-7,6*wave(u,4),9*wave(u,4,.2)],feet:four((p,q)=>{const k=q==='l'?1:-1,a=k*paw;return p==='b'?upright(p,q):[k*(SIDE+.02),.66+.07*a,.3+.045*wave(u,9,k*.25)]})};return {...mix(low,high,up),good:1}}},
 // Собака замирает, как охотничья, когда нашла дичь: тянется к месту ошибки и поджимает лапу. Потом качает головой, оглядывается на робота и снова показывает.
 fault:{name:'Нашла ошибку',long:7.5,cube:'desk',face:-1,wide:1.35,alone:[.45,-.27],front:[.75,.35],at:u=>{const at=[.075,MID+.06,FACE],point=key(u,[0,1],[.3,1],[.35,.45],[.5,.45],[.56,0],[.78,0],[.86,1]),turned=key(u,[.5,0],[.57,1],[.77,1],[.84,0]),no=sin(clamp((u-.33)/.18)*2*PI*2)*key(u,[.32,0],[.35,1],[.49,1],[.52,0]),on=key(u,[.31,1],[.34,0],[.84,0],[.87,1]),s={...STAND,body:[-.022,.515-.012*point,.015+.045*point],turn:[3*point,6*turned,2],neck:[6+17*point,26*turned,0]},aim=gaze(s,at),nod=3*wave(u,6)*turned;
  return {...s,head:mix([aim[0],aim[1]+15*no,0],[-15+nod,72,-9],turned),feet:four((p,q)=>p==='f'&&q==='l'?[SIDE+.006,.25+.006*wave(u,5),FRONT+.13]:upright(p,q)),beam:{at,across:[.012,0],on,ring:on*(.8+.2*wave(u,10))},bad:1}}},
 play:{name:'Зовёт играть',long:1.5,at:u=>{const w=wave(u,2);return {body:[.018*w,.43+.012*wave(u,2,.2),-.03],turn:[24,4*w,3*w],neck:[-20,-3*w,0],head:[-10,5*w,9*wave(u)],feet:four((p,q)=>p==='f'?foot(p,q,.02,0,.15):foot(p,q,.01,0,.0))}}},
 sit:{name:'Сидит',long:5,at:u=>{const look=key(u,[0,[-6,0,0]],[.3,[-6,0,0]],[.38,[-14,12,17]],[.72,[-14,12,17]],[.8,[-6,0,0]]);return {body:[0,.38,-.01],turn:[-46,0,0],neck:[1,look[1]*.4,0],head:look,feet:four((p,q)=>p==='f'?foot(p,q,-.01,0,-.03):foot(p,q,.012,0,.145))}}},
 dock:{name:'Ложится на зарядку и встаёт',long:ROUND,gear:'pad',face:-.55,wide:1.3,alone:[.3,-.55],front:[.4,.2],at:u=>{const t=u*ROUND,{down,lie,wake,up}=NAP,low=ease((t-down)/(lie-down))*(1-ease((t-wake)/(up-wake))),s=walk(t,road,onPad),under=PAD.top*ease((.85-abs(s.spot[1]))/.5),pose={...s,body:[s.body[0],s.body[1]+under,s.body[2]]};return {...low?mix(pose,raise(lying(t/5),PAD.top),low):pose,floor:under,charge:ease((low-.85)/.15)}}},
 rest:{name:'Заряжается лёжа',long:5,gear:'pad',at:u=>({...raise(lying(u),PAD.top),floor:PAD.top,charge:1})}};
