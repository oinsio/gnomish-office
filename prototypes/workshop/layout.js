// План цеха: сколько верстаков на этапе, где стены, диваны и проходы. Ни моделей, ни Three.js здесь нет.
import {PLACE,SHOWCASE} from './moves.js';import {CATBEDS,MATS,OUTFITS,laid} from './outfits.js';
const DX=3.2,DZ=3.7,up4=v=>Math.ceil(v/4)*4,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** Рабочее место: где стоит куб, где работает гном, куда встают судья или арбитр и где ждёт котёнок. На полу всё то же, только без верстака. */
export const workplace=(x,z,floor=false)=>{const cube={x:x-.2,y:floor?PLACE.floor:PLACE.top,z:floor?z+.08:z-.46},stand=cube.z-PLACE.reach;return {x,z,floor,cube,gnome:{x:cube.x,z:stand},guest:{x:x+.8,z:stand},cat:floor?{x:x+.95,z:stand+.3}:{x:x+1.6,z:z+.35}}};

/** Строит план под этапы фабрики и число задач, которые она ведёт одновременно. */
export function layout(stages,cap){
 const sum=stages.reduce((a,s)=>a+s.sec,0),deep=cap<=10?1:cap<=40?2:3,depth=deep*DZ+2.6;
 // Чем дольше этап, тем больше задач на нём скапливается, поэтому верстаков там больше.
 const zones=stages.map((s,i)=>{const n=Math.max(1,Math.ceil(cap*s.sec/sum*1.25)),cols=Math.ceil(n/deep);return {i,n,cols,w:cols*DX+1,d:depth-1.3,desks:[]}});
 const nj=clamp(Math.ceil(cap/7),1,5),na=clamp(Math.ceil(cap/15),1,3),nl=clamp(Math.ceil(cap/8),1,3),nw=clamp(Math.ceil(cap/8)+1,2,4),need=Math.max(3.5+2.6*nj+3*na+6,5.6+7*nl+4.4+1.7*nw);
 const total=zones.reduce((a,z)=>a+z.w,0);let best;
 for(let r=1;r<=6;r++){const rows=[[]];let acc=0;for(const z of zones){if(rows.length<r&&acc+z.w/2>total/r*rows.length)rows.push([]);rows.at(-1).push(z);acc+=z.w}
  const w=Math.max(...rows.map(q=>q.reduce((a,z)=>a+z.w+.8,0))),score=Math.max(w+16,Math.max(rows.length*depth+6,need)*1.5);if(!best||score<best.score)best={rows,w,score}}
 const W=up4(best.w+16),D=up4(Math.max(best.rows.length*depth+6,need)),L=-W/2,B=-D/2;
 const items=[],solids=[],put=(role,x,z,yaw=0,size,y=0)=>{items.push({role,x,z,yaw,y});if(size)solids.push([x-size[0]/2,z-size[1]/2,x+size[0]/2,z+size[1]/2])};
 let benches=0;const spare=(D-6-best.rows.length*depth)/best.rows.length;
 best.rows.forEach((row,r)=>{const wide=row.reduce((a,z)=>a+z.w+.8,-.8);let x=-wide/2;for(const z of r%2?[...row].reverse():row){z.x=x;z.z=B+3.4+spare/2+r*(depth+spare);x+=z.w+.8;
  const {bench}=stages[z.i];for(let k=0;k<z.n;k++){const c=k%z.cols,q=Math.floor(k/z.cols),d=workplace(z.x+.5+DX*(c+.5),z.z+2.3+q*DZ);z.desks.push(d);put(bench,d.x,d.z,0,[1.7,1.7]);
   for(const i of laid(bench,OUTFITS[bench][benches++%OUTFITS[bench].length]))put(i.role,d.x+i.x,d.z+i.z,i.yaw,null,i.y)}}});
 const forge=zones[stages.findIndex(s=>s.cmd==='forge')];if(forge)put('gears',forge.x+forge.w+.4,forge.z-.2,0,[1.9,.7]);
 // Готовую задачу гном ставит в витрину у последнего этапа. Подпись этапа стоит перед витриной, чтобы её не закрывать.
 const end=zones.at(-1),last=end.desks.at(-1),vx=last.x,vz=last.z+1.8;put('vitrine',vx,vz,0,[2,1.15]);end.label=vz+1.75;
 const vitrine=SHOWCASE.slots.map(([x,y,z])=>({x:vx+x,y,z:vz+z,size:SHOWCASE.size,front:{x:vx+x,z:vz+1.1}}));
 // У доски стоят корзина со свитками и сундук, из которого гном берёт куб для новой задачи.
 const chest={cube:{x:6.1,y:.72,z:B+1.75},front:{x:6.1,z:B+2.75}};put('chest',6.2,B+1.55,-.1,[1.95,1.3]);put('scrolls',-6.2,B+1.2,0,[.9,.9]);
 // Слева живут проверяющие: судьи в креслах, котята на лежанках, арбитры у развилки. Спящий котёнок сворачивается клубком, и лежанка повёрнута так, чтобы с главной камеры была видна мордочка.
 const judges=[],cats=[],arbiters=[];let z=B+3.4;put('plant',L+1.6,B+1.6,.4,[1.2,1.2]);put('scrolls',L+3.2,B+1.2,1,[.9,.9]);
 for(let i=0;i<nj;i++,z+=2.6){judges.push({x:L+2,z,yaw:Math.PI/2,role:'judgeseat',pose:'rest'});put('judgeseat',L+2,z,Math.PI/2,[1.6,1.8]);const bed={x:L+5.7,z:z+.2,yaw:.3,role:CATBEDS[i%CATBEDS.length],pose:'sleep'};cats.push(bed);put(bed.role,bed.x,bed.z,bed.yaw,[1.9,1.9])}
 for(let i=0;i<na;i++,z+=3){arbiters.push({x:L+2.6,z:z+.4,yaw:.9,pose:'idle'});put('signpost',L+4.2,z+.1,.5,[.9,.9])}
 const door={x:L+1.4,z:D/2-6,out:{x:L-9,z:D/2-6}};
 // Справа отдыхают: кухня, диваны и курпешки у стены. Гном на курпешке лежит головой к стене и лицом к главной камере. Ближе к выходу ждут ответа у колокола.
 const R=W/2,rest=[],mats=[],wait=[];z=B+6.2;put('machine',R-2,B+1.75,0,[2.5,1.5]);put('scrolls',R-4,B+1.3,2,[.9,.9]);put('matstack',R-1.15,B+3.9,-Math.PI/2,[.9,1.2]);
 for(let i=0;i<nl;i++,z+=7){put('rug',R-4.2,z+1.3,Math.PI/2,null,.02);put('couch',R-1.7,z+1.3,-Math.PI/2,[1.7,3]);put('lowtable',R-4.5,z+1.3,Math.PI/2,[1.3,1.3]);put('seat',R-4.7,z-1.5,0,[1.7,1.8]);put('seat',R-4.7,z+4.1,Math.PI,[1.7,1.8]);put('lamp',R-1.4,z-1.2,0,[.6,.6]);
  for(const at of [3.72,4.84]){const mat={x:R-2,z:z+at,yaw:-Math.PI/2,role:MATS[mats.length%MATS.length],pose:'sleep',flat:true};mats.push(mat);put(mat.role,mat.x,mat.z,mat.yaw,[1.7,1])}
  rest.push({x:R-1.7,z:z+.72,yaw:-Math.PI/2,role:'couch',pose:'rest'},{x:R-4.7,z:z-1.5,yaw:0,role:'seat',pose:'rest'},{x:R-1.7,z:z+1.88,yaw:-Math.PI/2,role:'couch',pose:'rest'},{x:R-4.7,z:z+4.1,yaw:Math.PI,role:'seat',pose:'rest'})}
 // Колокол стоит в стороне от ждущих, иначе с главной камеры его закроют их подписи.
 const wz=D/2-1.4-1.7*nw;put('bell',R-3.6,wz-2.4,0,[2.5,.95]);put('plant',R-1.3,wz-2,0,[1.2,1.2]);put('plant',R-5.9,wz-2,2,[1.2,1.2]);
 // Куб стоит сбоку от гнома, ряды сдвинуты на полшага, а соседний ряд занимают последним: тогда знаки над кубами не закрывают ни лиц, ни других кубов.
 for(const r of [0,2,1,3].filter(r=>r<nw))for(let c=0;c<3;c++){const x=R-1.5-c*2.2-r%2*1.1,z=wz+.6+r*1.7;wait.push({x,z,yaw:-.5,cube:{x:x-.8,z:z+.35,yaw:-.5}})}
 put('waitrug',R-3.5,wz+.6+(nw-1)*.85,0,null,.02);
 // У каждого места для отдыха есть точка перед ним: к ней подходят, а потом садятся.
 for(const s of [...rest,...mats,...judges,...cats]){const step=s.role==='seat'?1.45:1.3;s.front={x:s.x+Math.sin(s.yaw)*step,z:s.z+Math.cos(s.yaw)*step}}
 return {W,D,vitrine,chest,zones,items,solids,door,judges,cats,arbiters,rest,mats,wait,board:{x:0,z:B+1.9},nav:nav(W,D,solids,zones.flatMap(z=>z.desks.map(d=>d.gnome)))}}

/** Сетка проходов и поиск пути. soft — места, где стоят работающие гномы: их обходят, если есть другая дорога. */
function nav(W,D,solids,soft){
 const C=.4,GAP=.42,w=W/C|0,h=D/C|0,bad=new Uint8Array(w*h),busy=new Uint8Array(w*h),X=i=>(i%w+.5)*C-W/2,Z=i=>((i/w|0)+.5)*C-D/2;
 const hit=(x,z,r=.3)=>Math.abs(x)>W/2-.55-r||Math.abs(z)>D/2-.55-r||solids.some(([a,b,c,d])=>{const p=x-Math.max(a,Math.min(c,x)),q=z-Math.max(b,Math.min(d,z));return p*p+q*q<r*r});
 const at=(x,z)=>Math.max(0,Math.min(h-1,(z+D/2)/C|0))*w+Math.max(0,Math.min(w-1,(x+W/2)/C|0));
 for(let i=0;i<w*h;i++)bad[i]=hit(X(i),Z(i),GAP)?1:0;
 for(const s of soft)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)busy[at(s.x+a*C,s.z+b*C)]=1;
 const cell=(x,z)=>{const s=at(x,z);if(!bad[s])return s;const c0=s%w,r0=s/w|0;let best=s,bd=1e9;for(let r=Math.max(0,r0-6);r<=Math.min(h-1,r0+6);r++)for(let c=Math.max(0,c0-6);c<=Math.min(w-1,c0+6);c++){const i=r*w+c,d=(X(i)-x)**2+(Z(i)-z)**2;if(!bad[i]&&d<bd){bd=d;best=i}}return best};
 const see=(a,b)=>{const L=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.ceil(L/.15);for(let k=1;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;if(hit(x,z,GAP-.04)||busy[at(x,z)]&&k/n*L>.7&&(1-k/n)*L>.7)return false}return true};
 const path=(from,to)=>{const s=cell(from.x,from.z),g=cell(to.x,to.z),G=new Float32Array(w*h).fill(1e9),P=new Int32Array(w*h).fill(-1),done=new Uint8Array(w*h),heap=[];
  const push=(f,i)=>{let k=heap.push([f,i])-1;while(k){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}},pop=()=>{const t=heap[0],e=heap.pop();if(heap.length){heap[0]=e;let k=0;for(;;){let m=k;for(const c of [2*k+1,2*k+2])if(c<heap.length&&heap[c][0]<heap[m][0])m=c;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m}}return t[1]};
  const H=i=>Math.hypot(i%w-g%w,(i/w|0)-(g/w|0));G[s]=0;push(H(s),s);
  while(heap.length){const i=pop();if(i===g)break;if(done[i])continue;done[i]=1;const c=i%w,r=i/w|0;
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(!a&&!b||c+a<0||c+a>=w||r+b<0||r+b>=h)continue;const n=i+a+b*w;if(bad[n]||a&&b&&(bad[i+a]||bad[i+b*w]))continue;const q=G[i]+(a&&b?1.414:1)+busy[n]*8;if(q<G[n]){G[n]=q;P[n]=i;push(q+H(n),n)}}}
  const raw=[];for(let i=g;i!==-1;i=P[i])raw.unshift([X(i),Z(i)]);if(raw.length===1&&s!==g)return null;
  // Спрямляем путь от настоящего места, а не от середины клетки, иначе персонаж срезает угол через мебель.
  const all=[[from.x,from.z],...raw];if(!hit(to.x,to.z,GAP-.04))all.push([to.x,to.z]);const out=[];let k=0;while(k<all.length-1){let m=all.length-1;while(m>k+1&&!see(all[k],all[m]))m--;out.push(all[m]);k=m}return out};
 return {hit,path}}
