// Крыша цеха: скаты, стропила, затяжки и люки. Потолка у цеха нет, поэтому на прогулке видно всё до самого конька. Сверху, в общем виде, крышу не показывают.
import * as THREE from 'three';
import {bolt,block,collar,gear,link,put,turn,turned} from './metal.js';
import {ALL,BAY,HIGH,SHELL,ball,outdoor,paints,roomItem,wood} from './room.js';
import {HATCH} from './gnome-hatch.js';
const {PI,abs,min,max,floor,hypot}=Math,BOTH=[-1,1];
/** Насколько скаты выступают за стены, подъём на метр пути и насколько край крыши выше верха стены. */
const EAVES=1.1,LIFT=.5;export const PITCH=.4;const STEEP=hypot(1,PITCH);
/** Доски под черепицей, высота стропил и через сколько кусков стены стоят затяжки, то есть балки от стены до стены. */
const BOARDS=.1,RAFTER=.3,STRIDE=3;
/** Балка-затяжка: её низ лежит на стенах. Сверху по ней идут прогоны, на которых висят вывески этапов. */
export const TIE={w:.34,h:.42,y:HIGH+.2},RAIL={w:.24,h:.3,y:HIGH+.56};
/** Где скаты, балки и люки у крыши над этим цехом. Все размеры в мерах цеха, начало отсчёта в середине пола. */
export const roofPlan=({W,D,zones})=>{const a=W/2+EAVES,b=D/2+EAVES,low=HIGH+LIFT,q=min(a,b),rx=a-q,rz=b-q,high=low+q*PITCH,
  /** Высота черепицы над точкой пола. */
  top=(x,z)=>low+PITCH*min(a-abs(x),b-abs(z)),nx=Math.round(W/BAY),lines=Array.from({length:nx-1},(_,i)=>i+1),tied=i=>(i-floor(nx/2))%STRIDE===0,at=i=>-W/2+i*BAY,ties=lines.filter(tied).map(at),rails=[...new Set(zones.map(z=>z.z+.15))];
 // Люки прорезаны в двух длинных скатах, в стороне от затяжек и прогонов. Одно стропило под люком перерезано, и его держит рама.
 const deep=[.4,.44,.48,.52,.56].map(k=>b-q*k).reduce((best,z)=>{const clear=z=>min(...rails.flatMap(r=>[abs(r-z),abs(r+z)]));return clear(z)>clear(best)+.3?z:best}),spots=[-1,...lines].filter(i=>i>0&&tied(i)).flatMap(i=>[at(i-1),at(i+1)]).filter(x=>abs(x)+HATCH.half+.6<a-(b-deep)-HATCH.half),
  nearest=x=>spots.reduce((u,v)=>abs(v-x)<abs(u-x)?v:u),hatches=BOTH.map(s=>({x:nearest(s*W/4),z:-s*deep})).map(q=>({...q,y:top(q.x,q.z)})),
  stacks=[[rx*.7+rz*.1,-q*.3,2.6],[rx*.7+rz*.1+1.1,-q*.3,2],[-rx*.55-rz*.1-1.5,q*.35,2.4]].map(([x,z,h])=>({x,z,h,y:top(x,z)-.5}));
 return {W,D,a,b,low,high,q,rx,rz,nx,nz:Math.round(D/BAY),top,ties,rails,hatches,stacks,
  /** Концы конька. У квадратного цеха они сходятся в одну точку. */
  ends:BOTH.map(s=>rx>rz?[s*rx,high,0]:[0,high,s*rz])}};
/** Четыре ската. Точка ската: u вдоль края крыши, t от края к коньку. lay переводит её в место на крыше. */
const slopes=({a,b,low,q})=>[[a,b,(u,t)=>[u,low+PITCH*t,b-t]],[a,b,(u,t)=>[u,low+PITCH*t,t-b]],[b,a,(u,t)=>[a-t,low+PITCH*t,u]],[b,a,(u,t)=>[t-a,low+PITCH*t,u]]].map(([half,,lay])=>({half,inner:half-q,lay}));
/** Лист во весь скат с проёмами под люки. drop: насколько он ниже черепицы, up: смотрит ли он на небо, scale: сколько метров занимает рисунок. */
const sheet=(name,plan,{drop=0,up=true,scale})=>slopes(plan).map(({half,inner,lay},i)=>{const s=new THREE.Shape([[-half,0],[half,0],[inner,plan.q],...(inner>.01?[[-inner,plan.q]]:[])].map(p=>new THREE.Vector2(...p))),h=HATCH.half;
 // Первые два ската длинные, и люки есть только на них.
 if(i<2)for(const {x,z} of plan.hatches)if((z>0)===(i===0)){const t=plan.b-abs(z);s.holes.push(new THREE.Path([[x-h,t-h],[x-h,t+h],[x+h,t+h],[x+h,t-h]].map(p=>new THREE.Vector2(...p))))}
 const g=new THREE.ShapeGeometry(s).toNonIndexed(),p=g.attributes.position,m=g.attributes.uv;for(let k=0;k<p.count;k++){const u=p.getX(k),t=p.getY(k),[x,y,z]=lay(u,t);m.setXY(k,u/scale,t*STEEP/scale);p.setXYZ(k,x,y-drop,z)}
 g.computeVertexNormals();if(g.attributes.normal.getY(0)>0!==up){for(const q of [p,m])for(let k=0;k<q.count;k+=3)for(let c=0;c<q.itemSize;c++){const v=q.getComponent(k+1,c);q.setComponent(k+1,c,q.getComponent(k+2,c));q.setComponent(k+2,c,v)}g.computeVertexNormals()}
 return [name,g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(p.count*3).fill(1),3))]});
/** Брус от точки A до точки B. Верхняя грань смотрит вверх, насколько это позволяет наклон. */
const spar=(A,B,w,h)=>{const a=new THREE.Vector3(...A),d=new THREE.Vector3(...B).sub(a),l=d.length(),z=d.clone().normalize(),x=new THREE.Vector3(0,1,0).cross(z).normalize(),y=z.clone().cross(x),m=new THREE.Matrix4().makeBasis(x,y,z).setPosition(a.addScaledVector(d,.5));return wood('lidbeam',[w,h,l],[0,0,0],{bevel:.018}).map(([n,g])=>[n,g.applyMatrix4(m)])};
const lower=([x,y,z],k)=>[x,y-k,z];
/** Железный хомут с болтами на стыке балок. */
const clasp=(x,y,z,[w,h,d])=>[...block('steel',[w,h,d],[x,y,z],{bevel:.012}),...BOTH.flatMap(s=>[-.28,.28].flatMap(k=>bolt('brass',.034,[x+s*w/2,y+k*h,z],s>0?'x':'-x')))];
/** Размеры рамы над затяжкой: низ стойки, её верх, место, откуда расходятся ноги, как далеко и как высоко они доходят. */
export const trussOf=({a,b,top},x)=>{const peak=top(x,0)-BOARDS-RAFTER,foot=TIE.y+TIE.h/2,reach=min(b*.42,b-(a-abs(x))*.2);return {foot,peak,reach,joint:foot+(peak-foot)*.38,rise:top(x,reach)-BOARDS-RAFTER*.7}};
/** Стропильная рама над затяжкой: стойка до конька и две наклонные ноги к скатам. */
const truss=(plan,x)=>{const {D}=plan,{foot,peak,reach,joint,rise}=trussOf(plan,x),ends=Array.from({length:plan.nz+1},(_,j)=>max(-D/2+.35,min(D/2-.35,-D/2+j*BAY)));
 return [...wood('lidbeam',[TIE.w,TIE.h,D-.4],[x,TIE.y,0],{bevel:.02}),...ends.flatMap(z=>clasp(x,TIE.y,z,[.4,.46,.3])),...spar([x,foot,0],[x,peak,.001],.3,.3),...clasp(x,foot+.16,0,[.38,.36,.38]),...clasp(x,joint,0,[.38,.34,.4]),...put(turn(gear('brass',.3,{teeth:12,depth:.07}),0,PI/2),x+.22,joint,0),...put(turn(gear('brass',.3,{teeth:12,depth:.07}),0,-PI/2),x-.22,joint,0),
  ...BOTH.flatMap(s=>spar([x,joint,s*.12],[x,rise,s*reach],.22,.24))]};
/** Лампа на трубе: эмалевый колпак с латунным кольцом. */
const pendant=()=>[...put(collar('brass',.09,.05),0,-.02,0),...put(collar('steel',.022,.62),0,-.33,0),...put(turned('copper',[[.42,0],[.43,.012],[.36,.09],[.2,.18],[.1,.23],[.07,.3],[.05,.32],[0,.32]],{n:24}),0,-.93,0),...put(turned('brass',[[.4,-.012],[.44,-.012],[.44,.014],[.4,.014]],{n:24}),0,-.93,0),...ball('bulb',.12,[0,-.88,0]),...ball('halo',.62,[0,-.92,0])];
/** Насколько лампа свисает и её радиус: дрон облетает её. */
export const PENDANT={low:1.05,r:.45};
/** Где висят лампы: на каждой затяжке через три куска стены. */
export const pendants=({ties,nz,D})=>ties.flatMap(x=>Array.from({length:nz-1},(_,j)=>j+1).filter(j=>j%STRIDE===1).map(j=>({x,z:-D/2+j*BAY})));
/** Крыша изнутри: доски, стропила, затяжки, прогоны и лампы. */
export const attic=plan=>{const {W,D,a,b,low,q,top,ties,rails,hatches,ends,nx,nz}=plan,sink=BOARDS+RAFTER/2,parts=[...sheet('lidwood',plan,{drop:BOARDS,up:false,scale:BAY}),
  ...BOTH.flatMap(s=>[...wood('lidbeam',[W,.84,.4],[0,HIGH+.42,s*(D/2-.2)]),...wood('lidbeam',[.4,.84,D],[s*(W/2-.2),HIGH+.42,0])])];
 // Стропила идут от стены вверх до конька или до ребра крыши. Под люком стропило прерывается, а его концы лежат на поперечинах между соседними.
 const rib=(from,to)=>parts.push(...spar(lower(from,sink),lower(to,sink),.22,RAFTER));
 for(let i=1;i<nx;i++){const x=-W/2+i*BAY,t=min(q,a-abs(x));for(const s of BOTH){const point=t=>[x,low+PITCH*t,s*(b-t)],cut=hatches.find(h=>h.x===x&&h.z*s>0),mid=cut&&b-abs(cut.z),edge=HATCH.half+.2;if(!cut){rib(point(.9),point(t));continue}for(const [from,to] of [[.9,mid-edge],[mid+edge,t]])rib(point(from),point(to));for(const e of [mid-edge,mid+edge])parts.push(...spar(...[-BAY,BAY].map(d=>[x+d,low+PITCH*e-sink,s*(b-e)]),.2,RAFTER))}}
 for(let j=1;j<nz;j++){const z=-D/2+j*BAY,t=min(q,b-abs(z));for(const s of BOTH)rib([s*(a-.9),low+PITCH*.9,z],[s*(a-t),low+PITCH*t,z])}
 for(const s of BOTH)for(const t of BOTH)parts.push(...spar([s*(a-.9),low+PITCH*.9-sink-.05,t*(b-.9)],lower(ends[plan.rx>plan.rz?(s<0?0:1):(t<0?0:1)],sink+.05),.3,.38));
 if(hypot(plan.rx,plan.rz)>.1)parts.push(...spar(...ends.map(p=>lower(p,sink+.05)),.3,.42));
 for(const x of ties)parts.push(...truss(plan,x));
 for(const z of rails)parts.push(...wood('lidbeam',[W-.5,RAIL.h,RAIL.w],[0,RAIL.y,z],{bevel:.018}),...ties.flatMap(x=>clasp(x,RAIL.y-.05,z,[.12,.44,.34])));
 for(const {x,z} of pendants(plan))parts.push(...put(pendant(),x,HIGH,z));
 return roomItem(()=>parts,null,{...ALL,...paints('lidwood','lidbeam')})()};
/** Стены чужих наборов ниже наших и кончаются на этой высоте. */
const SHORT=4;
/** Дощатый пояс над стенами чужих наборов: без него между стеной и крышей была бы щель. */
export const upperWalls=({W,D})=>roomItem(()=>{const h=HIGH-SHORT+.1,y=SHORT+h/2,side=(l,at,turned)=>{const size=(h,d)=>turned?[d,h,l]:[l,h,d],shift=y=>[at[0],y,at[1]];return [...wood('panel',size(h,.24),shift(y)),...[SHORT+.1,HIGH].flatMap(y=>wood('beam',size(.24,.4),shift(y),{bevel:.016}))]};
 return BOTH.flatMap(s=>[...side(W,[0,s*(D/2-.2)],false),...side(D-.4,[s*(W/2-.2),0],true)])},null,ALL)();
/** Кровля с четырьмя скатами, медным коньком и трубами. Её видно с улицы. */
export const roofing=plan=>{const {W,D,a,b,low,rx,rz,ends}=plan,end=(x,z)=>ends[rx>rz?(x<0?0:1):(z<0?0:1)],ring=new THREE.Shape([[-a,-b],[a,-b],[a,b],[-a,b]].map(p=>new THREE.Vector2(...p)));
 ring.holes.push(new THREE.Path([[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z])=>new THREE.Vector2(x*(W/2-.1),z*(D/2-.1)))));const eaves=new THREE.ShapeGeometry(ring).rotateX(PI/2).translate(0,low-.03,0).toNonIndexed(),grain=eaves.attributes.uv;for(let i=0;i<grain.count;i++)grain.setXY(i,grain.getX(i)/BAY,grain.getY(i)/BAY);eaves.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(grain.count*3).fill(.8),3));
 const stack=({x,y,z,h})=>put([...put(collar('copper',.3,h,{n:18}),0,h/2,0),...[.35,.75].flatMap(k=>put(collar('brass',.35,.09,{n:18}),0,h*k,0)),...put(turned('brass',[[.32,0],[.42,.04],[.42,.12],[.3,.16]],{n:18}),0,h,0),...put(turned('steel',[[.5,0],[.52,.02],[.1,.26],[0,.28]],{n:18}),0,h+.34,0),...BOTH.flatMap(s=>link('steel',[s*.26,h+.1,0],[s*.26,h+.38,0],.025))],x,y,z);
 return roomItem(()=>outdoor([...sheet('tiles',plan,{scale:1.6}),['lidwood',eaves],...BOTH.flatMap(s=>[...wood('lidbeam',[2*a+.1,.24,.1],[0,low-.02,s*b]),...wood('lidbeam',[.1,.24,2*b+.1],[s*a,low-.02,0]),...wood('lidbeam',[W+.2,.5,.04],[0,HIGH+.22,s*(D/2+.06)]),...wood('lidbeam',[.04,.5,D+.2],[s*(W/2+.06),HIGH+.22,0])]),
  // Конёк и рёбра закрыты медной трубой, а на концах конька стоят шестерёнки.
  ...(rx||rz?link('copper',...ends,.1):[]),...BOTH.flatMap(s=>BOTH.flatMap(t=>link('copper',[s*a,low+.02,t*b],end(s*a,t*b),.08))),...ends.flatMap(p=>[...link('brass',p,[p[0],p[1]+1.1,p[2]],.05),...put(turn(gear('brass',.5,{teeth:12,depth:.08}),0,rx>rz?0:PI/2),p[0],p[1]+1.3,p[2]),...ball('brass',.12,[p[0],p[1]+1.92,p[2]])]),
  ...plan.stacks.flatMap(stack)]),null,SHELL)()};
/** Наклон ската: на столько повёрнут люк, который в нём лежит. */
export const TILT=Math.atan(PITCH);
/** Толщина крыши: доски и стропила под черепицей. */
export const CROWN=BOARDS+RAFTER;
