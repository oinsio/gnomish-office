// Цех гномов: мерки, по которым он построен, и где в нём стоит мебель. У роботов всё это своё, см. robot-crew.js.
import {BELT,JUMP,LEAP,NAP,PLACE,SCAN,SET,SHELVING,SPEED} from './moves.js';import {CATBEDS,MATS,OUTFITS,laid} from './outfits.js';
const {PI,ceil,max}=Math;
/** Сколько места вдоль стены занимает уголок арбитра. */
const NOOK=4.1;
/** Высота столешницы, на которую запрыгивает котёнок. */
const TABLE=.85;
/** Рабочее место: где стоит куб, откуда гном его ставит и берёт, где работает и откуда смотрит на проверку, куда встают судья или арбитр, где ждёт котёнок и откуда он проверяет куб. cmd: чем гном здесь занят. На полу всё то же, только без верстака. */
const workplace=(x,z,floor=false,cmd)=>{const cube={x:x-.2,y:floor?PLACE.floor:PLACE.top,z:floor?z+.08:z-.46},stand=cube.z-PLACE.reach,work={x:cube.x,z:floor?stand:stand-(PLACE.back[cmd]??0)};return {x,z,floor,cube,gnome:{x:cube.x,z:stand},work,watch:work,guest:{x:x+.8,z:floor?stand:cube.z-PLACE.guest},cat:floor?{x:x+.95,z:stand+.3}:{x:x+1.6,z:z+.35},perch:floor?null:{x:x+.5,y:TABLE,z:z-.1}}};
/** Чем отличается цех с лентой: все верстаки этапа стоят в один ряд, чтобы лента шла за спиной у каждого гнома, а у доски и по бокам больше места. top: сколько от дальней стены до первого ряда. Между лентой и доской можно отойти так, чтобы увидеть доску целиком. */
const BY_BELT={deep:1,depth:8.5,floor:4.5,gap:1.3,top:9.6,sides:20,ends:11.4},DZ=3.7,byHand=cap=>{const deep=cap<=10?1:cap<=40?2:3,depth=deep*DZ+2.6;return {deep,depth,floor:depth-1.3,gap:.8,top:3.4,sides:16,ends:6}};
/** Сколько в цехе судей, арбитров, уголков с диваном и рядов, где ждут человека. */
const counts=cap=>{const some=(each,most)=>Math.min(most,ceil(cap/each));return {judges:some(7,5),arbiters:some(15,3),sofas:some(8,3),queues:max(2,Math.min(4,ceil(cap/8)+1))}};
/** Ставит мебель, которая не зависит от этапов. Возвращает места, куда гномы ходят: стеллаж, сундук, сейфы, дверь, доску, места отдыха и ожидания. */
const furnish=({W,D,cap,store,load,belt},put)=>{const L=-W/2,B=-D/2,{judges:nj,arbiters:na,sofas:nl,queues:nw}=counts(cap);
 // Готовую задачу гном ставит на стеллаж. Он стоит в ряду сразу за последним этапом.
 const sx=store.x+store.w/2,sz=store.z+1.2;put('shelving',sx,sz,0,[3.2,1]);const shelf=SHELVING.slots.map(([x,y,z])=>({x:sx+x,y,z:sz+z,front:{x:sx+x,z:sz+1.15}}));
 // Новые кубы гном берёт из сундука. Без ленты сундук стоит у доски, а с лентой у её начала. Рядом с доской корзина со свитками.
 const cx=belt?load.x+1:6.1,cz=belt?belt.rows[0].z:B+1.75,inside={x:cx,y:.72,z:cz},chest={fronts:[-.55,0,.55].map(x=>({x:cx+x,z:cz+1})),cubes:[inside,inside,inside]};put('chest',cx+.1,cz-.2,-.1,[1.95,1.3]);put('scrolls',-6.2,B+1.2,0,[.9,.9]);
 // Сейфы стоят в дальнем левом углу: секреты нужны любой фабрике, поэтому их место не зависит от её размера. Дверца уходит к дальней стене, и у каждого сейфа с этой стороны оставлено для неё место.
 const safes=[['vault',B+2.7,[2,2.9]],['safe',B+5.65,[1.3,2]]].map(([role,at,size])=>{const q={role,x:L+1.35,z:at};put(role,q.x,q.z,PI/2,size);return q});
 // Дальше к двери живут проверяющие. Чем больше фабрика, тем больше их мест: судьи в креслах, котята на лежанках, арбитры в уголках с книгами. Спящий котёнок сворачивается клубком, и лежанка повёрнута так, чтобы с главной камеры была видна мордочка.
 const judges=[],cats=[],arbiters=[];let z=B+7.9;put('scrolls',L+4.5,B+1.2,1,[.9,.9]);put('plant',L+5.8,B+1.3,.4,[1.2,1.2]);
 for(let i=0;i<nj;i++,z+=2.6){judges.push({x:L+2,z,yaw:PI/2,role:'judgeseat',pose:'rest'});put('judgeseat',L+2,z,PI/2,[1.6,1.8]);const bed={x:L+5.7,z:z+.2,yaw:.3,role:CATBEDS[i%CATBEDS.length],pose:'sleep'};cats.push(bed);put(bed.role,bed.x,bed.z,bed.yaw,[1.9,1.9])}
 // Уголок арбитра: за креслом торшер, а сбоку у стены полка с книгами и свитками.
 for(let i=0;i<na;i++,z+=NOOK){const at={x:L+2,z:z+.45,yaw:PI/2};arbiters.push({...at,role:'arbiterseat',pose:'rest'});put('arbiterseat',at.x,at.z,at.yaw,[1.6,1.8]);put('lamp',L+.95,at.z-1.2,0,[.6,.6]);put('bookcase',L+.85,at.z+1.75,PI/2,[.5,1.45])}
 const door={x:L+1.4,z:D/2-6,out:{x:L-9,z:D/2-6}};
 // Справа отдыхают: кухня, диваны и курпешки у стены. Гном на курпешке лежит головой к стене и лицом к главной камере. Ближе к выходу ждут ответа у колокола.
 const R=W/2,rest=[],mats=[],wait=[];z=B+6.2;put('machine',R-2,B+1.75,0,[2.5,1.5]);if(R>19)put('scrolls',R-4,B+1.3,2,[.9,.9]);put('matstack',R-1.15,B+3.9,-PI/2,[.9,1.2]);
 for(let i=0;i<nl;i++,z+=7){put('rug',R-4.2,z+1.3,PI/2,null,.02);put('couch',R-1.7,z+1.3,-PI/2,[1.7,3]);put('lowtable',R-4.5,z+1.3,PI/2,[1.3,1.3]);put('seat',R-4.7,z-1.5,0,[1.7,1.8]);put('seat',R-4.7,z+4.1,PI,[1.7,1.8]);put('lamp',R-1.4,z-1.2,0,[.6,.6]);
  for(const at of [3.72,4.84]){const mat={x:R-2,z:z+at,yaw:-PI/2,role:MATS[mats.length%MATS.length],pose:'sleep',flat:true,enter:true};mats.push(mat);put(mat.role,mat.x,mat.z,mat.yaw,[1.7,1])}
  rest.push({x:R-1.7,z:z+.72,yaw:-PI/2,role:'couch',pose:'rest'},{x:R-4.7,z:z-1.5,yaw:0,role:'seat',pose:'rest'},{x:R-1.7,z:z+1.88,yaw:-PI/2,role:'couch',pose:'rest'},{x:R-4.7,z:z+4.1,yaw:PI,role:'seat',pose:'rest'})}
 // Колокол стоит в стороне от ждущих, иначе с главной камеры его закроют их подписи.
 const wz=D/2-1.4-1.7*nw;put('bell',R-3.6,wz-2.4,0,[2.5,.95]);put('plant',R-1.3,wz-2,0,[1.2,1.2]);put('plant',R-5.9,wz-2,2,[1.2,1.2]);
 // Куб стоит сбоку от гнома, ряды сдвинуты на полшага, а соседний ряд занимают последним: тогда знаки над кубами не закрывают ни лиц, ни других кубов.
 for(const r of [0,2,1,3].filter(r=>r<nw))for(let c=0;c<3;c++){const x=R-1.5-c*2.2-r%2*1.1,z=wz+.6+r*1.7;wait.push({x,z,yaw:-.5,cube:{x:x-.8,y:.03,z:z+.35,yaw:-.5}})}
 put('waitrug',R-3.5,wz+.6+(nw-1)*.85,0,null,.02);
 // У каждого места для отдыха есть точка перед ним: к ней подходят, а потом садятся.
 for(const s of [...rest,...mats,...judges,...arbiters,...cats]){const step=s.role==='seat'?1.45:1.3;s.front={x:s.x+Math.sin(s.yaw)*step,z:s.z+Math.cos(s.yaw)*step}}
 return {shelf,chest,safes,door,judges,cats,arbiters,rest,mats,wait,board:{x:0,z:B+1.9,step:1.2}}};
/** Всё, чем цех гномов отличается от цеха роботов. */
export const GNOMES={
 /** Высота глаз посетителя. */
 EYES:1.6,
 PLACE,BELT,SCAN,SPEED,LEAP,JUMP,NAP,
 /** Сколько секунд гном берёт куб со стола и ставит его: до того, как куб сменит хозяина, и после. */
 SET:{grab:[SET.long-SET.free,SET.free],set:[SET.free,SET.long-SET.free]},
 /** Сколько окрасов у помощников. Новый получает свободный окрас, а двойник отдыхающего уходит в дверь. */
 COATS:15,
 /** Как близко к мебели можно пройти, сколько места по ширине у верстака и на сколько второй ряд верстаков дальше первого. */
 GAP:.42,DX:3.2,DZ,
 /** Погрузка и стеллаж: сколько места они занимают в ряду. */
 load:{w:4},store:{w:3.9},
 rows:(cap,belted)=>belted?BY_BELT:byHand(cap),
 /** Самый маленький цех и шаг, с которым он растёт. */
 least:36,step:4,
 /** Сколько нужно в глубину мебели у боковых стен. */
 need:cap=>{const n=counts(cap);return max(17+2.6*n.judges+NOOK*n.arbiters,5.6+7*n.sofas+4.4+1.7*n.queues)},
 workplace,
 /** Место на полу, если верстаков не хватило. k: какое оно по счёту у этапа z. */
 spill:(z,k)=>workplace(z.x+.9+k*1.5%max(1.5,z.w-1),z.z+z.d+.35,true),
 /** Верстак и то, что на нём лежит. n: какой это верстак по счёту, от него зависит набор вещей. */
 desk:(d,bench,n,put)=>{put(bench,d.x,d.z,0,[1.7,1.7]);for(const i of laid(bench,OUTFITS[bench][n%OUTFITS[bench].length]))put(i.role,d.x+i.x,d.z+i.z,i.yaw,null,i.y)},
 /** Размер арки над лентой на полу. */
 gate:[.6,1.9],
 /** Крыльцо за дверью. height: высота земли на расстоянии out от середины стены. */
 porch:{height:out=>-.9*Math.max(0,Math.min(1,(out-1.2)/1.3))},
 furnish};
