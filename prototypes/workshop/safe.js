// Сейф, где фабрика хранит секреты. Моделей две: отдельный сейф с навесным замком и хранилище с большой дверью и лотком для бумаг.
// Неподвижное собрано в SAFES, а дверца, замок и ключи в SAFE_LIVE. Сцена говорит, насколько сейф открыт, от 0 до 1, и сколько в нём ключей.
// Ни секретов, ни названий ключей на сейфах нет: названия показывает карточка на странице, когда сейф открывают.
import * as THREE from 'three';
import {block,bolt,collar,face,gear,hose,item,link,pipe,put,turn,turned,wheel} from './metal.js';
import {gauge} from './gauge.js';
import {BOTH,DARK,ENAMEL,four,lens,plate,round,side} from './landmarks.js';
import {smooth} from './soft.js';
import {roomItem} from './room.js';

const {PI}=Math;
/** Копоть: чёрная краска для скважин, решёток и нутра сейфа. */
const PAINTS={...ENAMEL,soot:()=>new THREE.MeshStandardMaterial({color:'#1c1618',vertexColors:true,roughness:.9,metalness:.1})};
/** Ключ с кольцом и бородкой висит на крючке. Начало координат в середине кольца. */
const key=(paint='brass')=>[...face(turned(paint,[[.03,-.01],[.05,-.01],[.05,.01],[.03,.01],[.03,-.01]],{n:14}),'z'),...link(paint,[0,-.045,0],[0,-.19,0],.011),...block(paint,[.05,.022,.014],[.022,-.175,0],{bevel:.003}),...block(paint,[.036,.022,.014],[.017,-.14,0],{bevel:.003})];
/** Навесной замок лицом к Z: корпус с фаской, скважина в накладке и болты по углам. Дужка отдельно, потому что она поднимается. */
const lockBody=s=>{const w=s,h=s*.86,c=s*.16,oct=k=>[[-w/2+c,-h/2],[w/2-c,-h/2],[w/2,-h/2+c],[w/2,h/2],[-w/2,h/2],[-w/2,-h/2+c]].map(([x,y])=>[x*k,y*k]);return [...plate('brass',oct(1),s*.34),...plate('bronze',oct(.8),s*.37),...plate('brass',[[-.13,-.2],[.13,-.2],[.17,0],[.13,.2],[-.13,.2],[-.17,0]].map(([x,y])=>[x*s,y*s]),s*.41),
 ...face(turned('soot',[[s*.055,0],[s*.055,.003],[0,.003]],{n:16,edge:1}),'z',[0,s*.05,s*.206]),...plate('soot',[[-.02,.03],[.02,.03],[.045,-.12],[-.045,-.12]].map(([x,y])=>[x*s,y*s]),s*.418),...[-1,1].flatMap(a=>[-1,1].flatMap(b=>bolt('steel',s*.05,[a*s*.36,b*s*.29,s*.185],'z')))]};
const shackle=s=>pipe('brass',[[-s*.27,s*.3,0],[-s*.27,s*.86,0],[s*.27,s*.86,0],[s*.27,s*.3,0]],{r:s*.075,bend:s*.26,n:12,rings:null});
/** Изнанка дверцы: рамка, рёбра и засовы, которые входят в косяк. */
const inner=(w,h)=>put([...BOTH.flatMap(s=>[...block('brass',[.06,h-.3,.03],[s*(w/2-.16),0,0],{bevel:.008}),...block('brass',[w-.26,.06,.03],[0,s*(h/2-.16),0],{bevel:.008})]),...[-.25,.25].flatMap(k=>[...block('steel',[w-.4,.09,.04],[0,k*h,-.01],{bevel:.01,tone:1.5}),...link('iron',[-w/2+.06,k*h,-.045],[-w/2+.42,k*h,-.045],.028),...block('brass',[.12,.1,.06],[-w/2+.4,k*h,-.04],{bevel:.012})]),...face(wheel('brass',.13),'-z',[0,0,-.07]),...link('steel',[0,0,0],[0,0,-.08],.03)],0,0,-.045);
/** Петля на правом краю дверцы. */
const hinge=(x,y,z)=>[...put(collar('brass',.045,.2,{n:16}),x,y,z),...BOTH.flatMap(s=>put(collar('steel',.05,.025,{n:16}),x,y+s*.112,z)),...block('brass',[.17,.13,.035],[x-.1,y,z-.005],{bevel:.01}),...BOTH.flatMap(s=>bolt('steel',.018,[x-.13,y+s*.035,z+.013],'z'))];
/** Пустой корпус из стенок: задняя, две боковые, верх и низ. Внутри темнее, чем снаружи. */
const shell=(w,y0,y1,d,z=0)=>{const h=y1-y0,m=(y0+y1)/2;return [...block('steel',[w,h,.06],[0,m,z-d/2+.03],{bevel:.01}),...BOTH.flatMap(s=>block('steel',[.06,h,d],[s*(w/2-.03),m,z],{bevel:.01})),...block('steel',[w,.06,d],[0,y1-.03,z],{bevel:.01}),...block('steel',[w,.06,d],[0,y0+.03,z],{bevel:.01}),
 ...block('soot',[w-.13,h-.13,.02],[0,m,z-d/2+.075],{edge:1}),...BOTH.flatMap(s=>block('soot',[.02,h-.13,d-.1],[s*(w/2-.075),m,z],{edge:1})),...block('soot',[w-.13,.02,d-.1],[0,y0+.07,z],{edge:1})]};
/** Рама из латунных брусьев по всем рёбрам корпуса, на углах кубики с болтами. */
const cage=(w,y0,y1,d,t=.13,z=0)=>[...four(w/2-t*.3,d/2-t*.3,(x,q)=>[...block('brass',[t,y1-y0-t,t],[x,(y0+y1)/2,q+z],{bevel:.016}),...[y0+t*.4,y1-t*.4].flatMap(y=>[...block('brass',[t*1.5,t*1.4,t*1.5],[x,y,q+z],{bevel:.02}),...bolt('steel',t*.27,[x,y,q+z+Math.sign(q)*t*.75],q>0?'z':'-z'),...bolt('steel',t*.27,[x+Math.sign(x)*t*.75,y,q+z],x>0?'x':'-x')])]),
 ...[y0+t*.4,y1-t*.4].flatMap(y=>[...BOTH.flatMap(s=>block('brass',[w-t*2,t*.9,t*.8],[0,y,z+s*(d/2-t*.3)],{bevel:.014})),...BOTH.flatMap(s=>block('brass',[t*.8,t*.9,d-t*2],[s*(w/2-t*.3),y,z],{bevel:.014}))])];
/** Крючки с полкой под ними внутри сейфа. */
const inside=(w,y,z,hooks)=>[...block('wood',[w,.1,.03],[0,y,z],{bevel:.008}),...hooks.flatMap(x=>link('brass',[x,y,z],[x,y+.012,z+.05],.009)),...block('wood',[w,.035,.34],[0,y-.62,z+.15],{bevel:.008}),...put(side(collar('cyan',.018,w-.1,{n:8,edge:1})),0,y+.14,z+.02)];
/** Стопка бумаг на полке. */
const bundle=(x,y,z)=>[0,1,2].flatMap(i=>put(turn(block('paper',[.26,.035,.2],[0,0,0],{bevel:.004,edge:1.2}),0,.12*(i-1)),x,y+.02+i*.036,z));

// ─── Отдельный сейф ───
const S={w:1.36,y0:.24,y1:1.94,d:1.02,dw:1.02,dh:1.34,dy:1.09},SF=S.d/2,SMALL=[.36,.12,-.12,-.36];
const small=()=>[...shell(S.w,S.y0,S.y1,S.d),...cage(S.w,S.y0,S.y1,S.d),...four(S.w/2-.06,S.d/2-.06,(x,z)=>[...block('brass',[.27,.22,.27],[x,.11,z],{bevel:.022,flare:.22}),...put(collar('steel',.085,.06,{n:16}),x,.235,z)]),
 // Порог вокруг дверцы.
 ...BOTH.flatMap(s=>[...block('steel',[.1,S.dh+.08,.06],[s*(S.dw/2+.05),S.dy,SF-.03],{bevel:.01}),...block('steel',[S.dw+.1,.08,.06],[0,S.dy+s*(S.dh/2+.05),SF-.03],{bevel:.01})]),
 // Купол с линзой и два шланга от него к углам.
 ...put(turned('brass',[[.42,0],[.44,.012],[.44,.05],[.4,.07],[.36,.09],[.35,.17],[.31,.27],[.23,.36],[.13,.41],[.13,.44],[.15,.455],[.15,.5],[.1,.52],[.07,.56],[0,.57]],{n:32}),0,S.y1,-.08),...put(round(()=>bolt('steel',.022,[0,.07,.41]),10),0,S.y1,-.08),...lens(.085,[0,S.y1+.2,.25]),
 ...BOTH.flatMap(s=>[...hose([[s*.3,S.y1+.24,-.1],[s*.5,S.y1+.3,-.1],[s*.62,S.y1+.2,-.1],[s*.62,S.y1+.02,-.1]],{r:.045,rib:.045}),...put(collar('brass',.075,.07,{n:16}),s*.62,S.y1+.03,-.1),...put(side(collar('brass',.07,.06,{n:16})),s*.34,S.y1+.25,-.1)]),
 // Справа голубая колба со шлангом и решётка.
 ...put(collar('cyan',.055,.5,{n:16,edge:1}),S.w/2+.13,1.2,.12),...[.92,1.48].flatMap(y=>[...put(turned('brass',[[.07,-.06],[.09,-.045],[.09,.045],[.07,.06],[0,.06]],{n:18}),S.w/2+.13,y,.12),...link('brass',[S.w/2,y,.12],[S.w/2+.13,y,.12],.035)]),...pipe('steel',[[S.w/2+.13,1.5,.12],[S.w/2+.13,1.8,.12],[S.w/2-.02,1.8,.12]],{r:.035,bend:.07,n:10}),...hose([[S.w/2+.13,.88,.12],[S.w/2+.18,.72,.1],[S.w/2+.2,.58,-.04],[S.w/2+.02,.52,-.14]],{r:.042,rib:.044}),
 ...block('brass',[.02,.34,.34],[S.w/2+.005,.6,.2],{bevel:.006}),...[0,1,2,3,4].flatMap(i=>block('soot',[.02,.026,.24],[S.w/2+.012,.49+i*.055,.2],{edge:1})),
 // Слева ось маховика.
 ...face(collar('brass',.1,.07,{n:18}),'-x',[-S.w/2-.02,1.08,.16]),...face(collar('steel',.04,.2,{n:14}),'-x',[-S.w/2-.1,1.08,.16]),
 ...inside(1.1,1.52,-.38,SMALL),...bundle(-.3,.95,-.22),...bundle(.24,.95,-.2),...put(collar('copper',.09,.2,{n:16}),.36,.42,-.1),...bundle(-.2,.34,-.1)];
const smallDoor=roomItem(()=>put([...inner(S.dw,S.dh),...block('steel',[S.dw,S.dh,.07],[0,0,0],{bevel:.012,tone:1.1}),...BOTH.flatMap(s=>[...block('brass',[.075,S.dh-.02,.05],[s*(S.dw/2-.045),0,.035],{bevel:.012}),...block('brass',[S.dw-.16,.075,.05],[0,s*(S.dh/2-.045),.035],{bevel:.012}),...[-.36,0,.36].flatMap(y=>bolt('steel',.02,[s*(S.dw/2-.045),y+.1,.062],'z'))]),
 // Три голубых огня и прибор.
 ...block('brass',[.5,.21,.05],[-.17,.46,.045],{bevel:.014}),...block('soot',[.42,.14,.02],[-.17,.46,.068],{edge:1}),...[-.13,0,.13].flatMap(x=>face(turned('cyan',[[.05,0],[.045,.022],[.025,.036],[0,.04]],{n:16,edge:1}),'z',[-.17+x,.46,.076])),...gauge(.095,.62,[.29,.46,.04]),
 // Засов, на котором висит замок, и шестерёнка.
 ...put(side(collar('steel',.036,.84,{n:14})),0,.19,.1),...BOTH.flatMap(s=>[...block('brass',[.13,.15,.12],[s*.36,.19,.08],{bevel:.016}),...bolt('steel',.028,[s*.36,.19,.14],'z')]),...put(gear('brass',.17,{teeth:12,depth:.05}),.26,-.4,.075),...link('steel',[.26,-.4,0],[.26,-.4,.07],.035),
 ...[.42,-.42].flatMap(y=>hinge(S.dw/2+.02,y,.045)),...block('brass',[.2,.12,.05],[-.3,-.5,.045],{bevel:.012}),...BOTH.flatMap(s=>bolt('steel',.018,[-.3+s*.06,-.5,.07],'z'))],-S.dw/2-.02,0,0),null,PAINTS);

/** Стопка исписанных листов в лотке: листы легли неровно, на верхнем видны строки, а буквы не разобрать. */
const sheaf=(n,x,y,z,yaw)=>{const skew=i=>.045*((i*5)%7-3),lines=[1,.8,.92,.6,.86,.45].flatMap((k,i)=>block('soot',[.42*k,.002,.012],[-.21*(1-k),n*.017+.001,-.14+i*.052],{edge:1}));
 return put(turn([...Array.from({length:n},(_,i)=>turn(block('paper',[.54,.016,.4],[0,.008+i*.017,0],{bevel:.003,edge:1.2}),0,skew(i))).flat(),...turn(lines,0,skew(n-1))],0,yaw),x,y,z)};

// ─── Хранилище с большой дверью ───
const V={w:1.96,y0:.2,y1:2.46,d:1.2,z:-.1,dw:1.5,dh:1.44,dy:1.6},VF=V.z+V.d/2,BIG=[-.5,-.3,-.1,.1,.3,.5],TRAY={w:1.42,d:.6,y:.5,z:VF+.36};
const octagon=(w,h,c)=>[[-w/2+c,-h/2],[w/2-c,-h/2],[w/2,-h/2+c],[w/2,h/2-c],[w/2-c,h/2],[-w/2+c,h/2],[-w/2,h/2-c],[-w/2,-h/2+c]];
/** Половина шестерёнки: она как будто выглядывает из крыши. */
const halfGear=r=>{const n=9,step=PI/n;return [[r*.8,0],...Array.from({length:n},(_,i)=>[[.15,.8],[.28,1],[.72,1],[.85,.8]].map(([f,k])=>[Math.cos((i+f)*step)*r*k,Math.sin((i+f)*step)*r*k])).flat(),[-r*.8,0]]};
const vault=()=>[...put([...shell(V.w,V.y0,V.y1,V.d),...cage(V.w,V.y0,V.y1,V.d,.17)],0,0,V.z),...four(V.w/2-.08,V.d/2-.08,(x,z)=>[...block('brass',[.36,.2,.36],[x,.1,z+V.z],{bevel:.024,flare:.16}),...bolt('steel',.04,[x,.1,z+V.z+Math.sign(z)*.185],z>0?'z':'-z')]),
 // Перед корпуса: рама вокруг двери и броня под ней.
 ...BOTH.flatMap(s=>block('steel',[.24,V.dh+.2,.08],[s*(V.dw/2+.09),V.dy,VF-.03],{bevel:.012})),...block('steel',[V.w-.2,.14,.08],[0,V.dy+V.dh/2+.07,VF-.03],{bevel:.012}),...block('steel',[V.w-.2,.66,.08],[0,.56,VF-.03],{bevel:.012}),...BOTH.flatMap(s=>[...block('brass',[.06,.5,.03],[s*.62,.55,VF+.02],{bevel:.008}),...[.38,.72].flatMap(y=>bolt('steel',.026,[s*.76,y,VF+.01],'z'))]),
 // Боковые стены стянуты поясами, поэтому видно, какой сейф глубокий.
 ...BOTH.flatMap(s=>[...[.95,1.75].flatMap(y=>block('brass',[.05,.1,V.d-.3],[s*(V.w/2+.005),y,V.z],{bevel:.012})),...[-.35,0,.35].flatMap(z=>[.95,1.75].flatMap(y=>bolt('steel',.026,[s*(V.w/2+.03),y,V.z+z],s>0?'x':'-x'))),...block('steel',[.04,.6,.5],[s*(V.w/2+.002),1.35,V.z],{bevel:.01,tone:1.2})]),...[.95,1.75].flatMap(y=>block('brass',[V.w-.4,.1,.05],[0,y,V.z-V.d/2-.005],{bevel:.012})),
 // Наверху половина колеса, камни и толстая медная труба вправо.
 ...put([...plate('steel',halfGear(.36),.1),...block('brass',[.9,.07,.24],[0,.03,0],{bevel:.014}),...bolt('steel',.05,[0,.14,.05],'z')],-.2,V.y1,V.z+.1),...put(turned('brass',[[.2,0],[.21,.012],[.21,.08],[.15,.1],[.15,.2],[.18,.22],[.18,.28],[.1,.32],[0,.33]],{n:24}),.42,V.y1,V.z+.1),...put(turned('brass',[[.16,0],[.17,.012],[.17,.07],[.1,.09],[.1,.17],[0,.18]],{n:22}),-.72,V.y1,V.z+.2),...lens(.075,[-.72,V.y1+.07,V.z+.37]),
 ...pipe('copper',[[.42,V.y1+.3,V.z+.1],[.42,V.y1+.5,V.z+.1],[1.2,V.y1+.5,V.z+.1],[1.2,2.3,V.z+.1]],{r:.09,bend:.17,n:16}),
 // Слева труба с линзой и узлами.
 ...put(collar('steel',.055,2.1,{n:16}),-1.17,1.25,.16),...[.35,1.05,1.62,2.2].flatMap(y=>[...put(turned('brass',[[.075,-.05],[.1,-.035],[.1,.035],[.075,.05],[0,.05]],{n:18}),-1.17,y,.16),...link('brass',[-V.w/2,y,.16],[-1.17,y,.16],.035)]),...put(turned('brass',[[.06,0],[.11,.02],[.11,.1],[.07,.13],[.07,.18],[0,.2]],{n:18}),-1.17,2.28,.16),...lens(.085,[-1.17,1.86,.22]),...put(collar('cyan',.05,.2,{n:14,edge:1}),-1.17,1.34,.16),...put(turned('brass',[[.17,0],[.18,.012],[.18,.07],[.1,.1],[.08,.16],[0,.16]],{n:22}),-1.17,0,.16),
 // Справа колба с фиолетовым кристаллом, вентиль и баллон.
 ...put([...turned('glass',[[.135,0],[.135,.56]],{n:22}),...put(turned('violet',[[0,0],[.075,.14],[.075,.3],[0,.44]],{n:6,edge:1}),0,.06,0),...[0,.56].flatMap(y=>put(turned('brass',[[.13,-.06],[.17,-.045],[.17,.045],[.13,.06],[0,.06]],{n:24}),0,y,0)),...round(()=>link('brass',[0,0,.155],[0,.56,.155],.014),4,.5)],1.2,1.68,V.z+.1),
 ...put(collar('brass',.09,.5,{n:18}),1.2,1.36,V.z+.1),...block('brass',[.24,.24,.24],[1.2,1.3,V.z+.12],{bevel:.024}),...face(wheel('red',.16),'z',[1.2,1.3,V.z+.34]),...link('steel',[1.2,1.3,V.z+.2],[1.2,1.3,V.z+.36],.03),
 ...put(turned('copper',[[.2,0],[.23,.02],[.23,.55],[.19,.66],[.1,.73],[.07,.74],[.07,.9],[0,.9]],{n:28}),1.2,.1,.18),...[.2,.56].flatMap(y=>put(turned('brass',[[.23,-.03],[.247,-.02],[.247,.02],[.23,.03],[0,.03]],{n:28}),1.2,y,.18)),...put(turned('brass',[[.25,0],[.26,.012],[.26,.08],[.2,.1],[0,.1]],{n:28}),1.2,0,.18),...lens(.06,[1.2,.4,.41]),...link('brass',[V.w/2,.45,.1],[1.05,.45,.1],.05),
 // Лоток стоит на медных трубах. Рядом с ним фонарик.
 ...block('steel',[TRAY.w-.06,.04,TRAY.d-.06],[0,TRAY.y,TRAY.z],{bevel:.008,tone:.8}),...BOTH.flatMap(s=>[...block('brass',[TRAY.w-.12,s>0?.13:.2,.05],[0,TRAY.y+(s>0?.05:.085),TRAY.z+s*(TRAY.d/2-.02)],{bevel:.012}),...block('brass',[.05,.13,TRAY.d-.12],[s*(TRAY.w/2-.02),TRAY.y+.05,TRAY.z],{bevel:.012}),...BOTH.flatMap(q=>[...block('brass',[.14,.19,.14],[s*(TRAY.w/2-.03),TRAY.y+.05,TRAY.z+q*(TRAY.d/2-.03)],{bevel:.018}),...bolt('steel',.028,[s*(TRAY.w/2-.03),TRAY.y+.05,TRAY.z+q*(TRAY.d/2+.04)],q>0?'z':'-z')]),
  ...pipe('copper',[[s*.5,TRAY.y-.02,TRAY.z+.12],[s*.5,.14,TRAY.z+.12],[s*.5,.14,VF]],{r:.05,bend:.09,n:12}),...hose([[s*.2,TRAY.y-.03,TRAY.z-.05],[s*.22,.26,TRAY.z-.02],[s*.3,.22,VF+.1],[s*.34,.3,VF]],{r:.035,rib:.04,glow:[.3,.55]})]),...put(gear('brass',.15,{teeth:11,depth:.05}),0,TRAY.y-.17,TRAY.z+.16),...link('steel',[0,TRAY.y-.17,TRAY.z],[0,TRAY.y-.17,TRAY.z+.16],.03),...link('steel',[0,TRAY.y,TRAY.z],[0,TRAY.y-.17,TRAY.z],.03),
 ...put([...collar('cyan',.05,.15,{n:14,edge:1}),...BOTH.flatMap(s=>put(turned('brass',[[.055,-.03],[.085,-.02],[.085,.02],[.055,.03],[0,.03]],{n:18}),0,s*.09,0)),...put(turned('brass',[[.05,0],[.03,.04],[0,.06]],{n:14}),0,.12,0)],TRAY.w/2+.13,TRAY.y+.1,TRAY.z+.05),...put(collar('steel',.03,TRAY.y,{n:12}),TRAY.w/2+.13,TRAY.y/2,TRAY.z+.05),...put(turned('brass',[[.1,0],[.11,.01],[.1,.04],[.04,.07],[0,.07]],{n:18}),TRAY.w/2+.13,0,TRAY.z+.05),
 ...put(inside(1.5,1.98,-.4,BIG),0,0,V.z),...bundle(-.45,1.4,V.z-.24),...bundle(-.1,1.4,V.z-.22),...put(collar('copper',.1,.22,{n:16}),.42,1.49,V.z-.24),...put(block('wood',[1.6,.035,.8],[0,.9,V.z-.05]),0,0,0),...bundle(.4,.92,V.z-.1),...bundle(-.4,.92,V.z),
 // Две стопки бумаг в лотке. На меньшей лежит шестерёнка, чтобы листы не разлетались.
 ...sheaf(9,-.33,TRAY.y+.02,TRAY.z,.05),...sheaf(5,.32,TRAY.y+.02,TRAY.z+.01,-.09),...put(turn(gear('brass',.1,{teeth:10,depth:.035}),PI/2),.42,TRAY.y+.125,TRAY.z+.05)];
const vaultDoor=roomItem(()=>put([...inner(V.dw,V.dh),...plate('steel',octagon(V.dw,V.dh,.16),.09),...BOTH.flatMap(s=>[...block('brass',[.1,V.dh-.36,.07],[s*(V.dw/2-.055),0,.045],{bevel:.014}),...block('brass',[V.dw-.36,.1,.07],[0,s*(V.dh/2-.055),.045],{bevel:.014}),...BOTH.flatMap(q=>[...put(turn(block('brass',[.28,.1,.07],[0,0,0],{bevel:.014}),0,0,-s*q*PI/4),s*(V.dw/2-.135),q*(V.dh/2-.135),.045),...bolt('steel',.028,[s*(V.dw/2-.135),q*(V.dh/2-.135),.08],'z'),...bolt('steel',.026,[s*(V.dw/2-.055),q*.36,.08],'z'),...bolt('steel',.026,[s*.36,q*(V.dh/2-.055),.08],'z')])]),
 // Крест из засовов.
 ...block('brass',[.12,V.dh-.2,.05],[0,0,.075],{bevel:.014}),...block('steel',[V.dw-.1,.11,.07],[0,.04,.1],{bevel:.014,tone:1.3}),...BOTH.flatMap(s=>[...block('brass',[.16,.27,.12],[s*(V.dw/2-.13),.04,.1],{bevel:.02}),...[-.08,.08].flatMap(y=>bolt('steel',.028,[s*(V.dw/2-.13),.04+y,.16],'z'))]),...BOTH.flatMap(a=>BOTH.flatMap(b=>face(collar('steel',.04,.08,{n:14}),'z',[a*.36,b*.36,.07]))),...[.5,-.5].flatMap(y=>hinge(V.dw/2+.02,y,.055))],-V.dw/2-.02,0,0),null,PAINTS);
const cogs=roomItem(()=>gear('brass',.25,{teeth:16,depth:.05,spokes:5})),locks={},lockOf=s=>locks[s]??=[roomItem(()=>lockBody(s),null,PAINTS),roomItem(()=>shackle(s))];
const keys=roomItem(()=>key()),handwheel=roomItem(()=>turn(wheel('brass',.17,{spokes:5}),0,0,PI/2));

// ─── Как открывается ───
const FEW={small:{lock:.34,at:[0,.0,.13],hooks:SMALL,hookY:1.51,hookZ:-.33,door:smallDoor,hinge:[S.dw/2+.02,S.dy,SF+.035]},vault:{lock:.5,at:[0,-.09,.2],hooks:BIG,hookY:1.97,hookZ:V.z-.35,door:vaultDoor,hinge:[V.dw/2+.02,V.dy,VF+.05]}};
/** Замок раскрывается, потом дверца уходит в сторону. fill вешает на крючки столько ключей, сколько их у фабрики. */
const opening=kind=>()=>{const q=FEW[kind],o=new THREE.Group(),leaf=q.door(),[body,bow]=lockOf(q.lock).map(f=>f()),lock=new THREE.Group(),hung=new THREE.Group(),spin=kind==='small'?[handwheel()]:[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>{const g=cogs();g.position.set(a*.36-V.dw/2-.02,b*.36,.085);leaf.add(g);return g}),[hx]=q.hinge;
 lock.add(body,bow);lock.position.set(q.at[0]-hx,q.at[1],q.at[2]);leaf.add(lock);leaf.position.set(...q.hinge);if(kind==='small'){spin[0].position.set(-S.w/2-.2,1.08,.16);o.add(spin[0])}o.add(leaf,hung);let turnBy=0;
 o.userData.live=k=>{const free=smooth(0,.28,k),wide=smooth(.25,1,k);bow.position.y=q.lock*.2*free;bow.rotation.y=.5*free;lock.rotation.z=-.16*free;leaf.rotation.y=wide*2.3;turnBy=wide*PI*1.5;spin.forEach((g,i)=>kind==='small'?g.rotation.x=turnBy:g.rotation.z=(i===0||i===3?1:-1)*turnBy)};
 o.userData.fill=count=>{hung.clear();q.hooks.slice(0,count).forEach((x,i)=>{const g=keys();g.position.set(x,q.hookY-.035,q.hookZ);g.rotation.z=.1*(i%3-1);hung.add(g)})};
 return o};
export const SAFES={safe:item(small,DARK,PAINTS),vault:item(vault,DARK,PAINTS)};
export const SAFE_LIVE={safe:opening('small'),vault:opening('vault')};
