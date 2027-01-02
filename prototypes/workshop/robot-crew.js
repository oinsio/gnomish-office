// Цех роботов: мерки, по которым он построен, и где в нём стоит мебель. У гномов всё это своё, см. gnome-crew.js.
// Роботы выше гномов, а мебель у них в натуральный размер, поэтому цех растёт кусками стены.
import {BELT,DESK} from './robot-pose.js';import {CHECK} from './robodog-moves.js';import {GROUND} from './city-light.js';
const {PI,ceil,max,min,sin,cos,hypot}=Math,clamp=(v,a,b)=>max(a,min(b,v)),LEFT=PI/2,RIGHT=-PI/2;
/** Ширина одного куска стены. Цех кратен двум кускам, тогда и клетки проходов ложатся ровно. */
export const BAY=2.6;
/** Толщина стены цеха и помост за воротами: половина ширины, насколько он выступает, его верх и длина спуска на площадь. */
export const THICK=.5,PORCH={half:2.4,far:4.7,top:-.015,slope:2.2,
 /** Высота земли на расстоянии out от внутренней стороны стены. */
 height:out=>{const down=clamp((out-THICK-PORCH.far)/PORCH.slope,0,1);return PORCH.top+(GROUND-PORCH.top)*down}};
/** С какой стороны от робота собака проверяет куб, в радианах, и на сколько робот отступает, чтобы её пропустить. */
const SIDE=.74,ASIDE=.45;
/** Рабочее место: где стоит куб, откуда робот его берёт и где работает, откуда смотрит на проверку, куда встают судья или арбитр и откуда собака светит на куб. Если столов не хватило, всё то же самое происходит у тумбы. enter значит, что робот подходит вплотную. */
const workplace=(x,z,floor=false)=>{const cube={x:x-.3,y:DESK.top,z:z-.46},stand=cube.z-DESK.reach,own={x:cube.x,z:stand,enter:true};return {x,z,floor,cube,gnome:own,work:own,watch:{x:cube.x,z:stand-ASIDE,enter:true},guest:{x:cube.x+.84,z:cube.z-1.15,enter:true},cat:{x:cube.x+CHECK*sin(SIDE),z:cube.z-CHECK*cos(SIDE),enter:true},perch:null}};
/** Сколько места по ширине у стола и на сколько второй ряд столов дальше первого. */
const DX=3.2,DZ=3.7;
/** Тумбы за столами стоят в два ряда: на сколько каждый ряд дальше последнего ряда столов. */
const SPARE=[3.65,5.65];
/** deep: сколько рядов столов на этапе, depth: сколько места в глубину занимает этап вместе с тумбами и проходом, floor: глубина участка на полу. ends: сколько места остаётся у дальней стены и у передней, где от ворот идёт главный проход. */
const BY_BELT={deep:1,depth:11.2,floor:3.9,gap:1.3,top:8.6,sides:19,ends:12},byHand=cap=>{const deep=cap<=10?1:cap<=40?2:3;return {deep,depth:deep*DZ+5.4,floor:deep*DZ+.2,gap:.8,top:4,sides:16,ends:9.5}};
/** Сколько в цехе мест: капсулы судей, арбитров и работников, выдачи кубов и ряды, где ждут человека. */
const counts=cap=>({judges:clamp(ceil(cap/7),1,5),arbiters:clamp(ceil(cap/15),1,3),pods:clamp(ceil(cap/2),3,16),gives:cap>10?2:1,queues:clamp(ceil(cap/8)+1,2,4)});
/** Капсулы: где у правой стены стоит первая и расстояние между соседними, чтобы между открытыми створками оставался просвет. */
const PODS={right:4.7,step:2.5};
/** Площадки робособак: первая стоит сразу за сейфами, wall говорит, сколько от неё до стены. И глубина одного ряда ожидания. */
const PADS={from:7.4,step:1.9,wall:1.3},QUEUE={gap:1.9,deep:1.9,row:3};
/** Где у левой стены кончаются площадки и начинаются капсулы, если площадок n. */
const pastPads=n=>PADS.from+PADS.step*n+.3;
/** Витрина готовых задач: девять мест, [x, y, z] от середины. Первыми занимают среднюю полку, потому что её видно лучше всего. */
const SHELF=[1,2,0].flatMap(r=>[-.6,0,.6].map(x=>[x,.5+r*.585+.009,0]));
/** Ставит мебель, которая не зависит от этапов. Возвращает места, куда роботы ходят. Мерки block отсчитываются от самой вещи. */
const furnish=({W,D,cap,store,load,belt},put,block)=>{const L=-W/2,B=-D/2,R=W/2,{judges:nj,arbiters:na,pods:np,gives,queues:nw}=counts(cap);
 const sx=store.x+store.w/2,sz=store.z+1.6;put('showcase',sx,sz,0,[2.1,.8]);const shelf=SHELF.map(([x,y,z])=>({x:sx+x,y,z:sz+z,front:{x:sx+x*.6,z:sz+.86,enter:true}}));
 // Экран с задачами стоит у дальней стены. Кубы выдают у начала ленты, а без неё рядом с экраном.
 put('screen',0,B+.75,0);block([-2.75,B,2.75,B+1.5]);
 const fronts=Array.from({length:gives},(_,i)=>belt?{x:load.x+1.75-i*1.2,z:belt.rows[0].z+DESK.reach,enter:true}:{x:4.2+i*1.3,z:B+2.1,enter:true});for(const f of fronts){put('dispenser',f.x,f.z+.04,PI,null,-.018);block([f.x-.5,f.z-1.4,f.x+.5,f.z-.5])}
 const chest={one:true,fronts,cubes:fronts.map(f=>({x:f.x,y:DESK.top,z:f.z-DESK.reach}))};
 // Сейфы стоят в дальнем левом углу, как и у гномов.
 const safes=[['vault',B+2.7,1.15,[1.9,2.3]],['safe',B+5.3,.72,[1.1,1]]].map(([role,z,far,size])=>{const q={role,x:L+far,z};put(role,q.x,q.z,LEFT,size);return q});
 // Вдоль левой стены за сейфами идут по порядку площадки робособак, капсулы судей, капсулы арбитров и аккумуляторы. У правой стены стоят капсулы работников. Никто не ходит через чужое место: все сходят с него сразу в цех.
 const pod=(x,z,yaw)=>{put('pod',x,z,yaw,[1.5,1.5]);return {x,z,yaw,role:'pod',pose:'rest',enter:true,naps:true}},judges=[],arbiters=[],cats=[],rest=[],wait=[];
 for(let i=0;i<nj;i++){const q={x:L+PADS.wall,z:B+PADS.from+i*PADS.step,yaw:LEFT};cats.push({...q,role:'pad',pose:'sleep',enter:true});put('pad',q.x,q.z,q.yaw)}
 let z=B+pastPads(nj);for(let i=0;i<nj;i++,z+=PODS.step)judges.push(pod(L+1.3,z,LEFT));
 for(let i=0;i<na;i++,z+=PODS.step)arbiters.push(pod(L+1.3,z,LEFT));
 const door={x:L+1.4,z:D/2-2*BAY,out:{x:L-9,z:D/2-2*BAY}};if(z+.2<door.z-2.6)put('batteries',L+.75,z+.1,LEFT,[.7,1.8]);
 z=B+PODS.right;for(let i=0;i<np;i++,z+=PODS.step)rest.push(pod(R-1.3,z,RIGHT));
 // Ближе к выходу ждут человека. Тумба с кубом стоит в середине круга, а робот рядом, чтобы не закрывать куб. Сначала он ставит куб, а потом отходит на своё место.
 const wz=D/2-.9-QUEUE.deep*(nw-.5),px=R-1-QUEUE.gap*1.5;if(z+1<wz-2.4)put('batteries',R-.75,z+.1,RIGHT,[.7,1.8]);put('beacon',px,wz-1.9,0,[.7,.7]);
 for(const r of [0,2,1,3].filter(r=>r<nw)){put('waiting',px,wz+r*QUEUE.deep,0);for(let c=0;c<QUEUE.row;c++){const cube={x:px+(c-1)*QUEUE.gap,y:DESK.top,z:wz+r*QUEUE.deep,yaw:0},[a,b]=DESK.side,k=DESK.reach/hypot(a,b);put('pillar',cube.x,cube.z,0,[.3,.3]);wait.push({x:cube.x-a,z:cube.z-b,yaw:0,enter:true,cube,drop:{x:cube.x-a*k,z:cube.z-b*k,enter:true}})}}
 // У дальней стены по обе стороны от экрана стоят стеллажи и испытательная камера, пока для них есть место.
 const along=(x,k,end,list)=>{for(const [role,w,d] of list){if(k*(x+k*w)>k*end)return;put(role,x+k*w/2,B+.35+d/2,0,[w,d]);x+=k*(w+.7)}};
 along(-4.3,-1,L+3.4,[['cassettes',2,.6],['crates',1.6,.7],['chamber',1.3,1.3],['cassettes',2,.6]]);along(belt?4.3:3.6+gives*1.3,1,R-1,[['crates',1.6,.7],['cassettes',2,.6],['chamber',1.3,1.3],['crates',1.6,.7]]);
 for(const s of [...rest,...judges,...arbiters])s.front={x:s.x+sin(s.yaw)*1.5,z:s.z};for(const s of cats)s.front={x:s.x+sin(s.yaw)*1.1,z:s.z+cos(s.yaw)*1.1};
 return {shelf,chest,safes,door,judges,cats,arbiters,rest,mats:[],wait,board:{x:0,z:B+1.95,step:.75}}};
/** Насколько быстрее витрины робот в цехе берёт и ставит куб. */
export const HASTE=1.5;
/** Какой стол нужен для работы этапа. */
const DESK_OF={benchSpec:'spec',benchCode:'code',benchCheck:'check',benchShip:'ship'};
/** Всё, чем цех роботов отличается от цеха гномов. Времена SET взяты из движения «Берёт и ставит куб», а LEAP.over из прыжка робособаки. */
export const ROBOTS={EYES:1.82,PLACE:{top:BELT.low-.1,reach:DESK.reach},BELT:{...BELT,back:4.05,stand:DESK.reach,flat:1,free:.85,speed:1.5,gap:.62},
 SET:{grab:[1.76/HASTE,1.12/HASTE],set:[1.04/HASTE,1.28/HASTE]},SCAN:{before:1,after:.35},SPEED:{walk:1.9,carry:1.7,hoist:1.7,run:3.4,back:.8,cat:2.4},
 LEAP:{over:{ready:.59,fly:.78,rise:0,after:.6},lazy:3,cube:.55,gate:1,stop:.8},NAP:{after:45,spread:40,lie:.6,wake:1.2},COATS:1,GAP:.45,DX,DZ,
 load:{w:4},store:{w:3.4},rows:(cap,belted)=>belted?BY_BELT:byHand(cap),least:14*BAY,step:2*BAY,
 need:cap=>{const n=counts(cap);return max(pastPads(n.judges)+PODS.step*(n.judges+n.arbiters)+.3+3*BAY,PODS.right+PODS.step*n.pods+QUEUE.deep*n.queues+2.4)},
 workplace,/** За вторым рядом тумб идёт дорожка, по которой задачу возвращают на прошлый этап. Здесь сказано, на сколько она дальше участка этапа. */
 lane:4.55,
 /** Тумба, если столов не хватило. k: какая она по счёту у этапа z. Первый ряд стоит в промежутках между столами, второй в промежутках между тумбами первого. Поэтому у каждой хватает места и роботу, и судье с собакой. Когда оба ряда заняты, ответа нет. */
 spill:(z,k)=>{const row=k/z.cols|0;return row<SPARE.length?workplace(z.x+.5+DX*(k%z.cols+(row?.5:1)),z.z+2.3+(ceil(z.n/z.cols)-1)*DZ+SPARE[row],true):null},
 desk:(d,bench,n,put,block)=>{const {x,z}=d.gnome;put(DESK_OF[bench],x,z,0);block([x-1.15,z+.45,x+1.15,z+1.5])},
 gate:[.5,1.3],porch:PORCH,
 /** Сколько места вокруг себя занимает каждый и на сколько радиан он поворачивается за секунду. По этим числам роботы расходятся, см. crowd.js. */
 WIDE:{worker:.42,judge:.42,arbiter:.42,cat:.3},TURN:4.2,furnish};
