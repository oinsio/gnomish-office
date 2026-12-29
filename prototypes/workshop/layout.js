// План цеха: сколько верстаков на этапе, где стены, диваны и проходы. Ни моделей, ни Three.js здесь нет.
import {BELT,LEAP,PLACE,SHELVING} from './moves.js';import {track} from './track.js';import {CATBEDS,MATS,OUTFITS,laid} from './outfits.js';
/** Сколько места вдоль стены занимает уголок арбитра. */
const NOOK=4.1;
const DX=3.2,DZ=3.7,up4=v=>Math.ceil(v/4)*4,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** Рабочее место: где стоит куб, откуда гном его ставит и берёт, где работает, куда встают судья или арбитр и где ждёт котёнок. cmd: чем гном здесь занят. На полу всё то же, только без верстака. */
export const workplace=(x,z,floor=false,cmd)=>{const cube={x:x-.2,y:floor?PLACE.floor:PLACE.top,z:floor?z+.08:z-.46},stand=cube.z-PLACE.reach;return {x,z,floor,cube,gnome:{x:cube.x,z:stand},work:{x:cube.x,z:floor?stand:stand-(PLACE.back[cmd]??0)},guest:{x:x+.8,z:floor?stand:cube.z-PLACE.guest},cat:floor?{x:x+.95,z:stand+.3}:{x:x+1.6,z:z+.35}}};

/** Чем отличается цех с лентой: все верстаки этапа стоят в один ряд, чтобы лента шла за спиной у каждого гнома, а у доски и по бокам больше места. top: сколько от дальней стены до первого ряда. Между лентой и доской можно отойти так, чтобы увидеть доску целиком. */
const BY_BELT={deep:1,depth:8.5,floor:4.5,gap:1.3,top:9.6,sides:20,ends:11.4},BY_HAND=cap=>{const deep=cap<=10?1:cap<=40?2:3,depth=deep*DZ+2.6;return {deep,depth,floor:depth-1.3,gap:.8,top:3.4,sides:16,ends:6}};
/** Строит план под этапы фабрики и число задач, которые она ведёт одновременно. belted: кубы едут по ленте, иначе их носят руками. */
export function layout(stages,cap,belted){
 const {deep,depth,floor,gap,top,sides,ends}=belted?BY_BELT:BY_HAND(cap),sum=stages.reduce((a,s)=>a+s.sec,0);
 // Чем дольше этап, тем больше задач на нём скапливается, поэтому верстаков там больше.
 const zones=stages.map((s,i)=>{const n=Math.max(1,Math.ceil(cap*s.sec/sum*1.25)),cols=Math.ceil(n/deep);return {i,n,cols,w:cols*DX+1,d:floor,desks:[]}});
 // Кроме этапов место в рядах занимают погрузка, где на ленту ставят новые кубы, и стеллаж, куда уносят готовые.
 const load={w:4},store={w:3.9},parts=[...belted?[load]:[],...zones,store];
 const nj=clamp(Math.ceil(cap/7),1,5),na=clamp(Math.ceil(cap/15),1,3),nl=clamp(Math.ceil(cap/8),1,3),nw=clamp(Math.ceil(cap/8)+1,2,4),need=Math.max(17+2.6*nj+NOOK*na,5.6+7*nl+4.4+1.7*nw);
 const total=parts.reduce((a,z)=>a+z.w,0),wide=row=>row.reduce((a,z)=>a+z.w+gap,-gap);let best;
 for(let r=1;r<=(belted?12:6);r++){const rows=[[]];let acc=0;for(const z of parts){if(rows.length<r&&acc+z.w/2>total/r*rows.length)rows.push([]);rows.at(-1).push(z);acc+=z.w}
  const w=Math.max(...rows.map(wide)),score=Math.max(w+sides,Math.max(rows.length*depth+ends,need)*1.5);if(!best||score<best.score)best={rows,w,score}}
 const W=up4(Math.max(best.w+sides,36)),D=up4(Math.max(best.rows.length*depth+ends,need)),L=-W/2,B=-D/2;
 const items=[],solids=[],put=(role,x,z,yaw=0,size,y=0)=>{items.push({role,x,z,yaw,y});if(size)solids.push([x-size[0]/2,z-size[1]/2,x+size[0]/2,z+size[1]/2])};
 let benches=0;const spare=Math.min(belted?1.2:9,(D-ends-best.rows.length*depth)/best.rows.length),pitch=depth+spare,lines=[];
 best.rows.forEach((row,r)=>{const w=wide(row);let x=-w/2;lines.push({z:B+top+spare/2+r*pitch,left:x,right:-x});for(const z of r%2?[...row].reverse():row){z.row=r;z.x=x;z.z=lines[r].z;x+=z.w+gap;if(!z.desks)continue;
  const {bench,cmd}=stages[z.i];for(let k=0;k<z.n;k++){const c=k%z.cols,q=Math.floor(k/z.cols),d=workplace(z.x+.5+DX*(c+.5),z.z+2.3+q*DZ,false,cmd);z.desks.push(d);put(bench,d.x,d.z,0,[1.7,1.7]);
   for(const i of laid(bench,OUTFITS[bench][benches++%OUTFITS[bench].length]))put(i.role,d.x+i.x,d.z+i.z,i.yaw,null,i.y)}}});
 const belt=belted?lay(lines,zones,load,(role,x,z,yaw,size,more)=>{put(role,x,z,yaw,size);Object.assign(items.at(-1),more)}):null;
 const trails=returns(stages,zones,lines,pitch,belt);
 // Готовую задачу гном ставит на стеллаж. Он стоит в ряду сразу за последним этапом.
 const sx=store.x+store.w/2,sz=store.z+1.2;put('shelving',sx,sz,0,[3.2,1]);const shelf=SHELVING.slots.map(([x,y,z])=>({x:sx+x,y,z:sz+z,front:{x:sx+x,z:sz+1.15}}));
 // Новые кубы гном берёт из сундука. Без ленты сундук стоит у доски, а с лентой у её начала. Рядом с доской корзина со свитками.
 const cx=belt?load.x+1:6.1,cz=belt?belt.rows[0].z:B+1.75,chest={cube:{x:cx,y:.72,z:cz},front:{x:cx,z:cz+1}};put('chest',cx+.1,cz-.2,-.1,[1.95,1.3]);put('scrolls',-6.2,B+1.2,0,[.9,.9]);
 // Сейфы стоят в дальнем левом углу: секреты нужны любой фабрике, поэтому их место не зависит от её размера. Дверца уходит к дальней стене, и у каждого сейфа с этой стороны оставлено для неё место.
 const safes=[['vault',B+2.7,[2,2.9]],['safe',B+5.65,[1.3,2]]].map(([role,at,size])=>{const q={role,x:L+1.35,z:at};put(role,q.x,q.z,Math.PI/2,size);return q});
 // Дальше к двери живут проверяющие. Чем больше фабрика, тем больше их мест: судьи в креслах, котята на лежанках, арбитры в уголках с книгами. Спящий котёнок сворачивается клубком, и лежанка повёрнута так, чтобы с главной камеры была видна мордочка.
 const judges=[],cats=[],arbiters=[];let z=B+7.9;put('scrolls',L+4.5,B+1.2,1,[.9,.9]);put('plant',L+5.8,B+1.3,.4,[1.2,1.2]);
 for(let i=0;i<nj;i++,z+=2.6){judges.push({x:L+2,z,yaw:Math.PI/2,role:'judgeseat',pose:'rest'});put('judgeseat',L+2,z,Math.PI/2,[1.6,1.8]);const bed={x:L+5.7,z:z+.2,yaw:.3,role:CATBEDS[i%CATBEDS.length],pose:'sleep'};cats.push(bed);put(bed.role,bed.x,bed.z,bed.yaw,[1.9,1.9])}
 // Уголок арбитра: за креслом торшер, а сбоку у стены полка с книгами и свитками.
 for(let i=0;i<na;i++,z+=NOOK){const at={x:L+2,z:z+.45,yaw:Math.PI/2};arbiters.push({...at,role:'arbiterseat',pose:'rest'});put('arbiterseat',at.x,at.z,at.yaw,[1.6,1.8]);put('lamp',L+.95,at.z-1.2,0,[.6,.6]);put('bookcase',L+.85,at.z+1.75,Math.PI/2,[.5,1.45])}
 const door={x:L+1.4,z:D/2-6,out:{x:L-9,z:D/2-6}};
 // Справа отдыхают: кухня, диваны и курпешки у стены. Гном на курпешке лежит головой к стене и лицом к главной камере. Ближе к выходу ждут ответа у колокола.
 const R=W/2,rest=[],mats=[],wait=[];z=B+6.2;put('machine',R-2,B+1.75,0,[2.5,1.5]);if(R>19)put('scrolls',R-4,B+1.3,2,[.9,.9]);put('matstack',R-1.15,B+3.9,-Math.PI/2,[.9,1.2]);
 for(let i=0;i<nl;i++,z+=7){put('rug',R-4.2,z+1.3,Math.PI/2,null,.02);put('couch',R-1.7,z+1.3,-Math.PI/2,[1.7,3]);put('lowtable',R-4.5,z+1.3,Math.PI/2,[1.3,1.3]);put('seat',R-4.7,z-1.5,0,[1.7,1.8]);put('seat',R-4.7,z+4.1,Math.PI,[1.7,1.8]);put('lamp',R-1.4,z-1.2,0,[.6,.6]);
  for(const at of [3.72,4.84]){const mat={x:R-2,z:z+at,yaw:-Math.PI/2,role:MATS[mats.length%MATS.length],pose:'sleep',flat:true};mats.push(mat);put(mat.role,mat.x,mat.z,mat.yaw,[1.7,1])}
  rest.push({x:R-1.7,z:z+.72,yaw:-Math.PI/2,role:'couch',pose:'rest'},{x:R-4.7,z:z-1.5,yaw:0,role:'seat',pose:'rest'},{x:R-1.7,z:z+1.88,yaw:-Math.PI/2,role:'couch',pose:'rest'},{x:R-4.7,z:z+4.1,yaw:Math.PI,role:'seat',pose:'rest'})}
 // Колокол стоит в стороне от ждущих, иначе с главной камеры его закроют их подписи.
 const wz=D/2-1.4-1.7*nw;put('bell',R-3.6,wz-2.4,0,[2.5,.95]);put('plant',R-1.3,wz-2,0,[1.2,1.2]);put('plant',R-5.9,wz-2,2,[1.2,1.2]);
 // Куб стоит сбоку от гнома, ряды сдвинуты на полшага, а соседний ряд занимают последним: тогда знаки над кубами не закрывают ни лиц, ни других кубов.
 for(const r of [0,2,1,3].filter(r=>r<nw))for(let c=0;c<3;c++){const x=R-1.5-c*2.2-r%2*1.1,z=wz+.6+r*1.7;wait.push({x,z,yaw:-.5,cube:{x:x-.8,z:z+.35,yaw:-.5}})}
 put('waitrug',R-3.5,wz+.6+(nw-1)*.85,0,null,.02);
 // У каждого места для отдыха есть точка перед ним: к ней подходят, а потом садятся.
 for(const s of [...rest,...mats,...judges,...arbiters,...cats]){const step=s.role==='seat'?1.45:1.3;s.front={x:s.x+Math.sin(s.yaw)*step,z:s.z+Math.cos(s.yaw)*step}}
 const soft=zones.flatMap(z=>z.desks.map(d=>d.work)),walls=belt?[...solids,...belt.solids]:solids;
 return {W,D,shelf,chest,safes,belt,zones,items,solids:walls,door,judges,cats,arbiters,rest,mats,wait,returns:trails,board:{x:0,z:B+1.9},nav:nav(W,D,walls,soft,belt?crossings(belt,zones,W):[])}}

/** Кладёт ленту за спинами гномов: слева направо, по горке к следующему ряду, справа налево и так до последнего верстака. Между этапами на ней стоят арки. */
function lay(lines,zones,load,put){
 const last=zones.at(-1),used=lines.slice(0,last.row+1),forward=r=>r%2?-1:1;
 // Ряды разной длины, поэтому горка стоит за краем самого длинного из двух соседних.
 const turnAt=r=>forward(r)*(Math.max(used[r].right,used[r+1].right)+1.7),end=last.desks.at(forward(last.row)>0?-1:0).cube.x+forward(last.row)*.7;
 const belt=track(used.map((q,r)=>({z:q.z+2.3-BELT.back,from:r?turnAt(r-1):load.x+2.5,to:r<last.row?turnAt(r):end})));
 const stop=(x,r)=>({pick:{x,z:belt.rows[r].z+BELT.stand},s:belt.along(x,r)});
 for(const z of zones){z.stop=x=>stop(x,z.row);for(const d of z.desks)Object.assign(d,z.stop(d.cube.x))}
 belt.load=stop(load.x+3,0);
 belt.gates=zones.slice(0,-1).map((z,i)=>{const d=forward(z.row),x=(d>0?z.x+z.w:z.x)+d*.65,at=belt.rows[z.row].z;put('gate',x,at,d>0?0:Math.PI,[.6,1.9],{gate:i});return {i,s:belt.along(x,z.row)}});
 return belt}

/** Куда возвращают задачу, которую не приняли. Путь идёт перед верстаками, а в другой ряд сворачивает у края цеха, под горкой ленты. */
function returns(stages,zones,lines,pitch,belt){const all=stages.flatMap((s,i)=>s.back==null?[]:[[i,s.back]]);return all.map(([i,j],n)=>{
  // Дорожки разных возвратов лежат рядом, а не друг на друге.
  const aside=(n-(all.length-1)/2)*.55,a=zones[i],b=zones[j],lane=z=>z.z+z.d+(pitch-z.d-(belt?BELT.back-2.3+BELT.half:0))/2+aside,x=z=>z.x+z.w/2+aside,out=[[x(a),a.z+a.d+.15],[x(a),lane(a)]];
  if(a.row!==b.row){const side=(b.row%2?-1:1)*(Math.max(...lines.slice(b.row,a.row+1).map(q=>q.right))+(belt?3:.9)+aside);out.push([side,lane(a)],[side,lane(b)])}
  return {from:i,to:j,path:[...out,[x(b),lane(b)],[x(b),b.z+b.d+.15]]}})}

/** Где котёнок может перепрыгнуть ленту: на прямых участках, в стороне от арок и от мест, где гномы ставят и снимают кубы. s: место на ленте. */
function crossings(belt,zones,W){
 const shut=[...belt.gates.map(g=>[g.s,LEAP.gate]),...[belt.load,...zones.flatMap(z=>z.desks)].map(d=>[d.s,LEAP.stop])],out=[];
 belt.rows.forEach((r,i)=>{const lo=Math.min(r.from,r.to)+BELT.bend+.5,hi=Math.max(r.from,r.to)-BELT.bend-.5;for(let x=(Math.ceil((lo+W/2)/CELL)+.5)*CELL-W/2;x<hi;x+=CELL){const s=belt.along(x,i);if(!shut.some(([at,far])=>Math.abs(at-s)<far))out.push({x,z:r.z,s})}});
 return out}

/** Размер клетки, по которым ищут дорогу. */
const CELL=.4;
/** Сетка проходов и поиск пути. soft — места, где стоят работающие гномы: их обходят, если есть другая дорога. over — места, где ленту можно перепрыгнуть. */
function nav(W,D,solids,soft,over){
 const C=CELL,GAP=.42,w=W/C|0,h=D/C|0,bad=new Uint8Array(w*h),busy=new Uint8Array(w*h),X=i=>(i%w+.5)*C-W/2,Z=i=>((i/w|0)+.5)*C-D/2;
 const hit=(x,z,r=.3)=>Math.abs(x)>W/2-.55-r||Math.abs(z)>D/2-.55-r||solids.some(([a,b,c,d])=>{const p=x-Math.max(a,Math.min(c,x)),q=z-Math.max(b,Math.min(d,z));return p*p+q*q<r*r});
 const at=(x,z)=>Math.max(0,Math.min(h-1,(z+D/2)/C|0))*w+Math.max(0,Math.min(w-1,(x+W/2)/C|0));
 for(let i=0;i<w*h;i++)bad[i]=hit(X(i),Z(i),GAP)?1:0;
 for(const s of soft)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)busy[at(s.x+a*C,s.z+b*C)]=1;
 // Прыжок соединяет две свободные клетки по разные стороны ленты. Если рядом с лентой что-то стоит, прыгать там некуда.
 const leaps=new Map();for(const {x,z,s} of over){const [a,b]=[-1,1].map(q=>{for(let d=.9;d<1.35;d+=.1)if(!bad[at(x,z+q*d)])return at(x,z+q*d)});if(a!=null&&b!=null)for(const [i,to] of [[a,b],[b,a]])leaps.set(i,[...leaps.get(i)??[],{to,s}])}
 const cell=(x,z)=>{const s=at(x,z);if(!bad[s])return s;const c0=s%w,r0=s/w|0;let best=s,bd=1e9;for(let r=Math.max(0,r0-6);r<=Math.min(h-1,r0+6);r++)for(let c=Math.max(0,c0-6);c<=Math.min(w-1,c0+6);c++){const i=r*w+c,d=(X(i)-x)**2+(Z(i)-z)**2;if(!bad[i]&&d<bd){bd=d;best=i}}return best};
 const see=(a,b)=>{const L=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.ceil(L/.15);for(let k=1;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;if(hit(x,z,GAP-.04)||busy[at(x,z)]&&k/n*L>.7&&(1-k/n)*L>.7)return false}return true};
 /** Дорога по точкам [x, z]. Если nimble, то идущий умеет прыгать через ленту. У точки, до которой он прыгает, третьим числом стоит место на ленте. */
 const path=(from,to,nimble)=>{const s=cell(from.x,from.z),g=cell(to.x,to.z),G=new Float32Array(w*h).fill(1e9),P=new Int32Array(w*h).fill(-1),jumped=new Map(),done=new Uint8Array(w*h),heap=[];
  const push=(f,i)=>{let k=heap.push([f,i])-1;while(k){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}},pop=()=>{const t=heap[0],e=heap.pop();if(heap.length){heap[0]=e;let k=0;for(;;){let m=k;for(const c of [2*k+1,2*k+2])if(c<heap.length&&heap[c][0]<heap[m][0])m=c;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m}}return t[1]};
  const H=i=>Math.hypot(i%w-g%w,(i/w|0)-(g/w|0));G[s]=0;push(H(s),s);
  while(heap.length){const i=pop();if(i===g)break;if(done[i])continue;done[i]=1;const c=i%w,r=i/w|0;
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(!a&&!b||c+a<0||c+a>=w||r+b<0||r+b>=h)continue;const n=i+a+b*w;if(bad[n]||a&&b&&(bad[i+a]||bad[i+b*w]))continue;const q=G[i]+(a&&b?1.414:1)+busy[n]*8;if(q<G[n]){G[n]=q;P[n]=i;jumped.delete(n);push(q+H(n),n)}}
   if(nimble)for(const {to:n,s} of leaps.get(i)??[]){const q=G[i]+Math.abs(Z(n)-Z(i))/C+LEAP.lazy/C;if(q<G[n]){G[n]=q;P[n]=i;jumped.set(n,s);push(q+H(n),n)}}}
  const raw=[];for(let i=g;i!==-1;i=P[i])raw.unshift(jumped.has(i)?[X(i),Z(i),jumped.get(i)]:[X(i),Z(i)]);if(raw.length===1&&s!==g)return null;
  // Спрямляем путь от настоящего места, а не от середины клетки, иначе персонаж срезает угол через мебель.
  const all=[[from.x,from.z],...raw];if(!hit(to.x,to.z,GAP-.04))all.push([to.x,to.z]);const out=[];let k=0;while(k<all.length-1){let m=all.length-1;while(m>k+1&&!see(all[k],all[m]))m--;const [x,z,s]=all[m];out.push(s!=null&&m===k+1?[x,z,s]:[x,z]);k=m}return out};
 return {hit,path}}
