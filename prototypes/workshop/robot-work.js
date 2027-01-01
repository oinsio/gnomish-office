// Работа робота: куб, новая задача, плата, пресс, паяльник, чертёж, список судьи, свод арбитра и зарядка.
// Кроме позы движение говорит предмету перед роботом, что с ним сейчас происходит: это поле gear. Поле hold ставит куб.
import {ANKLE,DESK,clamp,ease,flow,key,mix,stance,still,tread,wave,hang} from './robot-pose.js';import {CYAN} from './robot-look.js';
const {sin,cos,PI,abs,max}=Math,D=PI/180,HALF=DESK.cube/2,MID=DESK.top+HALF,ROOF=DESK.top+DESK.cube,both=f=>({left:f(1),right:f(-1)});
// ─── Руки с кубом ───
/** Рука опущена, но описана через место кисти, чтобы из неё можно было плавно потянуться. */
const low=k=>({to:[k*.365,1,.09],pole:[k*.6,-.2,-1],fingers:[k*.05,-1,.18],palm:[-k,0,.25],curl:.34,thumb:.12});
/** Ладонь на боку куба. open говорит, насколько она от него отошла. */
const side=(k,[x,y,z],open=0)=>({to:[x+k*(HALF+.044+open),y-.112,z-.11],pole:[k*.8,-.3,-1],fingers:[k*(-.16+open*3),-.12,1],palm:[-k,.12,0],curl:.14,thumb:-.5});
/** Как пальцы держат паяльник: он лежит между большим пальцем и двумя остальными, жалом вперёд и вниз. */
const PEN={fingers:[.3,-.5,.8],palm:[.85,-.4,-.3],curl:.42,thumb:.5};
const TALL={hips:[0,1.03,0],turn:[0,0,0],chest:[0,0,0],head:[4,0,0]},PROUD={hips:[0,1.03,0],turn:[0,0,0],chest:[-5,0,0],head:[10,0,0]},STOOP={hips:[0,.985,-.1],turn:[24,0,0],chest:[42,0,0],head:[40,0,0]},HELD=[0,1.125,.36];
// ─── Размеры предметов ───
/** Выдача кубов: где передняя стенка, где куб ждёт внутри и куда он выезжает. */
export const NICHE={front:.76,in:[0,1.02,1.02],out:[0,1.02,.6],screen:1.52};
/** Пресс: где куб, где ось рычага, длина рычага до руки и ход поршня. */
export const PRESS={cube:[0,MID+.02,.82],hub:[-.24,1.46,.82],arm:.47,drop:.1};
/** Плата: высота, середина над кубом и её размер. */
export const BOARD={w:.23,h:.2,z:DESK.reach};
/** Чертёж в воздухе, список судьи и свод арбитра: где висит середина. */
export const PLAN={at:[0,1.4,.6]},LIST={at:[.44,1.42,.45],rows:5,step:.066},RULES={at:[0,1.25,.4]};
/** Капсула зарядки: высота и радиус основания. */
export const POD={floor:.2,r:.8};
/** На сколько зарядка поднимает робота над основанием. */
export const LIFT=.24;
/** Стопы, которые висят в воздухе, носками вниз. */
const loose=(y,s=0)=>({l:{at:[.17,ANKLE+y-.01,.02+s],turn:[24,9,0]},r:{at:[-.17,ANKLE+y+.02,-.07+s],turn:[32,-9,0]}});
/** Робот висит на штангах внутри капсулы. */
const asleep=u=>{const b=wave(u,2),y=POD.floor+LIFT;return {hips:[0,1.045+y+.003*b,0],turn:[0,0,0],chest:[.5+.5*b,0,0],head:[22+1.2*b,-5,3],left:{swing:[2+b,15,10],bend:24,wrist:[0,10,0],curl:.5,thumb:.3},right:{swing:[4+b,15,-10],bend:28,wrist:[0,-10,0],curl:.5,thumb:.3},feet:loose(y,.01*wave(u,1))}};
/** Шаги на ступеньку и с неё. hops: [начало, конец, откуда, куда]. Ближе EDGE стопа стоит на основании капсулы. Вверх она сначала поднимается, а потом едет вперёд, а вниз наоборот. */
const EDGE=.75,stair=(u,hops)=>{const level=z=>z<EDGE?POD.floor:0;let z=hops[0][2],y=level(z),lift=0;for(const [a,b,from,to] of hops)if(u>=a){const t=clamp((u-a)/(b-a)),[l,h]=[level(from),level(to)],k=h>l?t*1.9:h<l?t*1.9-.9:t;z=from+(to-from)*ease(t);y=l+(h-l)*ease(k);lift=sin(PI*t)}return {z,y:y+.085*lift,lift}};
/** Капсуле с открытыми створками нужно много места, поэтому роботы расходятся, а сама она отодвинута назад. */
const ROOM={wide:1.72,back:.35};
export const WORK={
 // Робот берёт куб за бока, поднимает к груди, ставит обратно и отступает на полшага.
 lift:{name:'Берёт и ставит куб',group:'go',desk:'ship',long:8,cube:'hold',table:'desk',at:u=>{const C=[0,MID,DESK.reach],over=[0,MID+.07,DESK.reach-.03],cube=key(u,[.27,C],[.32,over],[.41,HELD],[.54,HELD],[.62,over],[.67,C]),reach=key(u,[.05,0],[.19,1],[.72,1],[.83,0]),open=key(u,[.18,.09],[.24,0],[.69,0],[.73,.09]),back=key(u,[.84,0],[.895,-.2],[.93,-.2],[.99,0]),body=key(u,[.05,TALL],[.19,STOOP],[.305,STOOP],[.42,PROUD],[.54,PROUD],[.64,STOOP],[.72,STOOP],[.83,TALL]);
  return {...body,hips:[0,body.hips[1],body.hips[2]+back],hold:{at:cube,turn:[0,0,0]},...both(k=>{const a=mix(low(k),side(k,cube,open),reach);a.to[1]+=.17*sin(PI*reach);a.to[2]+=back*(1-reach);return a}),feet:stance(tread(u,[[.865,.905,0,-.2],[.955,.99,-.2,0]]),tread(u,[[.835,.875,0,-.2],[.925,.96,-.2,0]]))}}},
 // Робот касается строки на экране, окно открывается, и он забирает куб новой задачи. Потом кубы в шахте опускаются на одно место.
 fetch:{name:'Берёт новую задачу',group:'go',long:8.5,cube:'hold',gear:'niche',face:2.25,wide:1.25,at:u=>{const tap=key(u,[.03,0],[.1,1],[.15,1],[.21,0]),door=key(u,[.17,0],[.24,1],[.8,1],[.86,0]),cube=key(u,[.22,NICHE.in],[.3,NICHE.out],[.45,NICHE.out],[.5,[0,1.1,.58]],[.6,HELD],[.93,HELD],[.94,NICHE.in]),reach=key(u,[.26,0],[.39,1],[.9,1],[.99,0]),open=key(u,[.38,.07],[.44,0],[.9,0],[.94,.07]),far={...STOOP,hips:[0,.985,-.06]},body=key(u,[0,TALL],[.26,TALL],[.39,far],[.46,far],[.6,PROUD],[.93,PROUD]),spot=u>.9?HELD:cube;
  return {...body,head:[body.head[0]-9*tap,-4*tap,0],chest:[body.chest[0]+5*tap,10*tap,0],hold:{at:cube,turn:[0,0,0],size:key(u,[.0,1],[.9,1],[.935,0],[.94,0],[.96,1])},left:mix(low(1),side(1,spot,open),reach),right:mix(mix(low(-1),{to:[-.12,NICHE.screen+.03,NICHE.front-.265],pole:[-1,-.8,-.2],fingers:[.08,.36,1],palm:[.35,-1,.3],curl:.3,thumb:.5},tap),side(-1,spot,open),reach),feet:still(),gear:{door,lit:u>.1&&u<.9?1:0,next:key(u,[.84,0],[.93,1],[.999,1])}}}},
 // Робот держит плату за верхние углы, вставляет её в гнездо и вдавливает до конца. Куб вспыхивает.
 board:{name:'Вставляет плату',group:'work',desk:'code',long:5.5,cube:'desk',gear:'board',at:u=>{const {w,h,z}=BOARD,top=ROOF+h/2,start=[0,1.14,.3],at=key(u,[0,start],[.13,[0,top+.09,z-.05]],[.2,[0,top+.07,z]],[.27,[0,top+.012,z]],[.33,[0,top,z]],[.45,[0,top-.08,z]],[.52,[0,top-.08,z]],[.62,[0,top-h-.005,z]],[.98,[0,top-h-.005,z]]),pin=key(u,[.45,1],[.51,0],[.9,0],[.97,1]),away=key(u,[.64,0],[.76,1],[.86,1],[.97,0]),edge=at[1]+h/2,held=u>.7?start:at,hand=k=>{const hold={to:[k*(w/2+.168),held[1]+h/2+.035,held[2]-.13],pole:[k,-.75,-.3],fingers:[-k,-.14,.62],palm:[-k*.45,-.55,-.75],curl:.36,thumb:.6},push={to:[k*.16,max(edge,ROOF+.01)+.17,z-.2],pole:[k,-.4,-.4],fingers:[-k*.42,-.62,.75],palm:[-k*.3,-.75,-.4],curl:.22,thumb:.5},home={to:[k*.3,1.14,.22],pole:[k*.8,-.4,-1],fingers:[-k*.3,-.35,1],palm:[-k*.6,-.8,0],curl:.34,thumb:.2};return mix(mix(push,hold,pin),home,away)};
  const press=key(u,[.45,0],[.52,.4],[.62,1],[.72,0]);return {hips:[0,1.01-.012*press,-.05],turn:[8,0,0],chest:[17+7*press,0,0],head:[31,2*wave(u,2),key(u,[0,0],[.25,-5],[.45,3],[.8,0])],...both(hand),feet:still({l:{at:[.235,ANKLE,.05],turn:[0,16,0]},r:{at:[-.235,ANKLE,-.12],turn:[0,-16,0]}}),gear:{at,size:key(u,[0,0],[.05,1],[.8,1],[.81,0]),flash:max(0,1-abs((u-.64)/.12))}}}},
 // Одной рукой робот тянет рычаг, другой опирается на плиту и ложится на рычаг всем весом.
 press:{name:'Тянет рычаг пресса',group:'work',desk:'code',long:4.2,cube:'hold',gear:'press',face:.95,wide:1.25,at:u=>{const pull=key(u,[.06,0],[.46,1],[.6,1],[.92,0]),a=(9-46*pull)*D,{hub,arm}=PRESS,grip=[hub[0],hub[1]+arm*sin(a),hub[2]-arm*cos(a)];
  return {hips:[.03,.955-.02*pull,-.09+.05*pull],turn:[17+5*pull,3,2],chest:[33+7*pull,4-4*pull,4],head:[26+6*pull,-4,-2],right:{grip,pole:[-.9,-.9,-.1],fingers:[1,-.05,.12],palm:[0,-cos(a),-sin(a)],curl:1,thumb:1},left:{to:[.25,DESK.top+.105,.38],pole:[1,.1,-.6],fingers:[-.15,-.1,1],palm:[0,-1,0],curl:.1,thumb:-.5},feet:{l:{at:[.2,ANKLE,.12],turn:[0,12,0]},r:{at:[-.22,ANKLE,-.34],turn:[0,-22,0]}},hold:{at:PRESS.cube,turn:[0,0,0]},gear:{angle:a,pull}}}},
 // Жало касается трёх точек на крышке. Там, где оно стоит, остаётся светлая капля.
 solder:{name:'Паяет',group:'work',desk:'code',long:5.4,cube:'desk',tool:'iron',gear:'joints',face:.6,at:u=>{const spots=[[-.12,.07],[-.045,.1],[.03,.07]],n=Math.min(2,u*3|0),v=u*3%1,next=spots[(n+1)%3],down=key(v,[0,0],[.16,1],[.62,1],[.78,0]),s=v<.7?0:ease((v-.7)/.3),x=spots[n][0]+(next[0]-spots[n][0])*s,z=DESK.reach+spots[n][1]-.12+(next[1]-spots[n][1])*s,y=ROOF+.012+.06*(1-down);
  return {hips:[-.01,.995,-.09],turn:[13,-3,0],chest:[28,x*40-4,-2],head:[35,x*60,-6],right:{tip:[x,y,z],pole:[-1,-.3,-.1],...PEN},left:{to:[HALF+.05,ROOF+.07,DESK.reach-.14],pole:[1,-.35,-.5],fingers:[-.45,-.25,1],palm:[-.1,-1,-.2],curl:.2,thumb:-.4},feet:still({l:{at:[.225,ANKLE,.09],turn:[0,16,0]},r:{at:[-.215,ANKLE,-.1],turn:[0,-18,0]}}),gear:{spots:spots.map(([a,b])=>[a,b-.12]),heat:spots.map((_,i)=>i<n?clamp(1-(u*3-i-.6)*.45):i===n?(v>.14?(v<.62?1:clamp(1-(v-.6)*.45)):0):0),spark:down>.9?1:0}}}},
 // Чертёж висит в воздухе. Робот растягивает его двумя руками, рассматривает и поворачивает.
 read:{name:'Читает чертёж',group:'work',desk:'spec',long:8,gear:'plan',face:-.5,at:u=>{const zoom=key(u,[.04,0],[.18,1],[.44,1],[.56,0]),swipe=key(u,[.6,0],[.66,1],[.8,-1],[.88,0]),scan=key(u,[.18,0],[.26,-1],[.36,1],[.44,0]),[,y,z]=PLAN.at,pinch=k=>({to:[k*(.25+.13*zoom),y-.07+.05*zoom,z-.24],pole:[k,-.8,-.3],fingers:[-k*.35,.45,1],palm:[-k,-.1,.2],curl:.3,thumb:.35}),move=clamp(abs(swipe)*1.2),turn={to:[-.1-.16*swipe,y+.02,z-.26],pole:[-1,-.9,-.3],fingers:[.1-.3*swipe,.5,1],palm:[.9,-.25,.2],curl:.12,thumb:-.3};
  return {hips:[0,1.028,0],turn:[2,0,0],chest:[6+4*zoom,-3*swipe,0],head:[17+3*wave(u,2),scan*13-swipe*10,key(u,[.2,0],[.3,5],[.5,-4],[.9,0])],left:mix(pinch(1),low(1),move),right:mix(pinch(-1),turn,move),feet:still(),gear:{zoom,turn:key(u,[0,0],[.66,0],[.8,1],[.999,1])}}}},
 // Судья смотрит то на куб, то в список и отмечает строки по одной. Когда горят все, работа принята.
 check:{name:'Сверяется со списком',group:'judge',desk:'check',long:8,cube:'desk',gear:'list',at:u=>{const {rows,step,at}=LIST,n=clamp(Math.floor(u/.16),0,rows-1),v=u*6.25-n,on=u<.8,down=on?key(v,[0,0],[.45,0],[.66,1],[.78,1],[.95,0]):0,see=on?key(v,[0,0],[.08,0],[.3,1],[.9,1],[.999,0]):0,row=i=>at[1]+step*((rows-1)/2-Math.min(i,rows-1)),y=row(n)+(on?(row(n+1)-row(n))*ease((v-.85)/.15)*(n<rows-1):0),done=clamp(u/.16-.68,0,rows),all=key(u,[.8,0],[.86,1],[.95,1],[.999,0]);
  return {hips:[.01,1.02,-.02],turn:[3,2,0],chest:[9,5+6*see,0],head:[key(see,[0,27],[.999,9])-2*all+9*max(0,sin(all*PI*2)),-3+27*see,-3*see],left:{to:[at[0]-.02,y-.1,at[2]-.19-.035*(1-down)],pole:[1,-.8,-.3],fingers:[-.02,.42,1],palm:[-.3,-1,.4],curl:.25,thumb:.5},right:{to:[-.19,ROOF+.06,DESK.reach-.2],pole:[-1,-.35,-.5],fingers:[.35,-.3,1],palm:[0,-1,-.25],curl:.14,thumb:-.5},feet:still(),gear:{done:Math.floor(done),all}}}},
 // Между ладонями арбитра раскрывается куб из света: грани расходятся, и видно, из чего он состоит.
 rules:{name:'Сверяется со сводом',group:'judge',long:8,gear:'rules',face:-.35,at:u=>{const open=key(u,[.03,0],[.18,1],[.84,1],[.97,0]),[,y,z]=RULES.at,wide=.1+.15*open+.006*wave(u,3);
  return {hips:[0,1.03,0],turn:[1,0,0],chest:[3+2*open,0,0],head:[19+3*wave(u,2),key(u,[.2,0],[.34,-12],[.48,-12],[.6,12],[.74,12],[.86,0]),key(u,[.25,0],[.4,5],[.55,-5],[.8,0])],...both(k=>({to:[k*wide,y-.15,z-.13],pole:[k,-.9,-.5],fingers:[k*.12,.62,.8],palm:[-k,.18,.1],curl:.2,thumb:-.25})),feet:still(),gear:{open,spin:u}}}},
 // Робот спиной поднимается в капсулу, штанги берут его за корпус и приподнимают. Потом он просыпается и выходит.
 dock:{name:'Встаёт на зарядку и выходит',group:'rest',long:14,gear:'pod',...ROOM,at:u=>{const Z=1.5,hips=flow(u,[[0,Z],[.03,Z],[.08,1.22],[.15,.78],[.22,.17],[.27,0],[.8,0],[.84,.22],[.905,.74],[.96,1.22],[.99,Z],[1,Z]]),grab=key(u,[.28,0],[.34,1],[.77,1],[.8,0]),up=key(u,[.36,0],[.45,1],[.67,1],[.75,0]),sleep=key(u,[.37,0],[.48,1],[.6,1],[.67,0]),climb=key(u,[.15,0],[.22,1],[.85,1],[.905,0]),walk=max(0,sin(clamp((u-.03)/.24)*PI))+max(0,sin(clamp((u-.8)/.19)*PI));
  const L=stair(u,[[.09,.15,Z,.5],[.225,.27,.5,0],[.845,.905,0,1.02],[.965,.995,1.02,Z]]),R=stair(u,[[.03,.08,Z,1.02],[.16,.22,1.02,0],[.8,.84,0,.46],[.915,.96,.46,Z]]),foot=(k,s)=>({at:[k*.245,ANKLE+s.y,s.z-(k>0?.045:.09)],turn:[s.lift*12,k*16*(1-.5*clamp(walk)),0]}),y=1.03+POD.floor*climb-.035*clamp(walk*1.4)+LIFT*up;
  const body={hips:[0,y,hips],turn:[walk*3,0,0],chest:[walk*4,0,0],head:[3+walk*3,key(u,[.02,0],[.06,-34],[.2,-34],[.26,0],[.999,0]),0],left:{...hang(1,u),wrist:[0,10,0]},right:{...hang(-1,u),wrist:[0,-10,0]},feet:{l:foot(1,L),r:foot(-1,R)}},air=asleep(u*2);for(const q of 'lr')body.feet[q].at[1]+=LIFT*up;air.hips=[0,y+.012*sleep,0];for(const q of 'lr')air.feet[q].at[1]+=LIFT*(up-1);
  return {...mix(body,air,sleep),charge:grab*up,gear:{grab,up}}}},
 charge:{name:'Висит и заряжается',group:'rest',long:9,gear:'pod',...ROOM,at:u=>({...asleep(u),charge:1,gear:{grab:1,up:1}})},
 // Робот давно без работы, поэтому створки закрываются и загорается месяц. Потом капсула открывается снова.
 nap:{name:'Спит в закрытой капсуле',group:'rest',long:14,gear:'pod',...ROOM,at:u=>({...asleep(u),charge:1,gear:{grab:1,up:1,door:key(u,[.08,0],[.26,1],[.8,1],[.97,0]),moon:key(u,[.26,0],[.31,1],[.76,1],[.8,0])}})}};
