// На что посетитель может встать на прогулке и что ему мешает пройти: мебель, лента, арки, кубы и стены. Про улицу он спрашивает country.js.
// Высоту мебели модуль снимает с самих моделей, поэтому опора совпадает с тем, что видно, в любом наборе.
import {BELT,PLACE} from './moves.js';import {DOORWAY,HIGH} from './room.js';import {BODY,Country} from './country.js';
/** Клетка снимка. */
const CELL=.08;
/** На какую высоту он шагает без прыжка. Это немного больше ступени крыльца. */
export const STEP=.32;
/** В какой просвет ещё пролезет, если пригнётся. */
const DUCK=.3;
/** Просвет арки: середина кольца, радиус дыры, низ сканера, половина толщины и дальний край тумб. ahead: за сколько до арки посетитель начинает пригибаться. */
const GATE={y:1.24,r:.6,head:1.74,deep:.25,side:1.2,ahead:1.3};
/** Выше этого потолок и балки, а в проёме двери арка. */
const LID=HIGH-.1,ARCH=2.7;
const {hypot,floor,ceil,min,max,abs,sin,cos}=Math;

/** Высота просвета в кольце арки, если отойти вбок от середины ленты. */
const hole=side=>side<GATE.r?min(GATE.head,GATE.y+Math.sqrt(GATE.r**2-side*side)):0;
/** Снимок предмета сверху: самая высокая точка в каждой клетке. */
function relief(meshes){
 const tris=[];let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;
 for(const m of meshes){const p=m.geometry.attributes.position,q=m.geometry.index,e=m.matrixWorld.elements,n=q?q.count:p.count;
  for(let i=0;i<n;i++){const k=q?q.getX(i):i,a=p.getX(k),b=p.getY(k),c=p.getZ(k),x=e[0]*a+e[4]*b+e[8]*c+e[12],z=e[2]*a+e[6]*b+e[10]*c+e[14];tris.push(x,e[1]*a+e[5]*b+e[9]*c+e[13],z);x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z)}}
 const w=ceil((x1-x0)/CELL)+1,h=ceil((z1-z0)/CELL)+1,top=new Float32Array(w*h),rise=(c,r,y)=>{const i=r*w+c;if(y>top[i])top[i]=y};
 for(let i=0;i<tris.length;i+=9){const [ax,ay,az,bx,by,bz,cx,cy,cz]=tris.slice(i,i+9),area=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);
  // Вершины отмечают тонкие детали, а клетки внутри треугольника широкие.
  for(const [x,y,z] of [[ax,ay,az],[bx,by,bz],[cx,cy,cz]])rise(floor((x-x0)/CELL),floor((z-z0)/CELL),y);if(abs(area)<1e-7)continue;
  for(let r=floor((min(az,bz,cz)-z0)/CELL);r<=(max(az,bz,cz)-z0)/CELL;r++)for(let c=floor((min(ax,bx,cx)-x0)/CELL);c<=(max(ax,bx,cx)-x0)/CELL;c++){const x=x0+(c+.5)*CELL,z=z0+(r+.5)*CELL,u=((x-ax)*(cz-az)-(cx-ax)*(z-az))/area,v=((bx-ax)*(z-az)-(x-ax)*(bz-az))/area;if(u>=0&&v>=0&&u+v<=1)rise(c,r,ay+u*(by-ay)+v*(cy-ay))}}
 return {x0,z0,w,h,top,far:hypot(max(abs(x0),abs(x1)),max(abs(z0),abs(z1)))}}

/** На растение и на корзину со свитками не встают: это просто столбы такого радиуса. */
const POSTS={plant:.6,scrolls:.45},WALL=3;
export class Ground{
 /** kit: детали предмета по его роли, out: пейзаж вокруг цеха. */
 constructor(sim,kit,out){this.sim=sim;this.country=new Country(out,sim.L);const maps={},items=sim.L.items;this.gates=items.filter(i=>i.role==='gate');this.posts=items.filter(i=>POSTS[i.role]);
  this.things=items.filter(i=>i.role!=='gate'&&!POSTS[i.role]).map(({role,x,z,y=0,yaw=0})=>({x,z,y,s:sin(yaw),c:cos(yaw),map:maps[role]??=relief(kit(role))}))}
 /** Под крышей ли эта точка. Стена тоже считается. */
 indoors(x,z){const {W,D}=this.sim.L;return abs(x)<=W/2+.3&&abs(z)<=D/2+.3}
 doorway(x,z){const {W,door}=this.sim.L;return abs(x+W/2)<1.2&&abs(z-door.z)<=DOORWAY.w-BODY}
 /** Не пускает ли стена, а на улице сама земля. */
 wall(x,z,y){const {W,D}=this.sim.L,wide=abs(x)-W/2,deep=abs(z)-D/2,room=-.55-BODY,yard=.3+BODY;if(wide<=room&&deep<=room||this.doorway(x,z))return false;return wide<yard&&deep<yard||this.country.shut(x,z,y)}
 /** Всё, чего посетитель коснётся в этой точке: от какой высоты до какой, а у куба ещё и его задача. */
 touch(x,z){return this.indoors(x,z)?this.furniture(x,z):this.country.touch(x,z)}
 furniture(x,z){const out=[],{belt}=this.sim.L;
  for(const q of this.things){const dx=x-q.x,dz=z-q.z,m=q.map;if(hypot(dx,dz)>m.far+BODY)continue;const u=dx*q.c-dz*q.s-m.x0,v=dx*q.s+dz*q.c-m.z0;let top=0;
   for(let r=max(0,floor((v-BODY)/CELL));r<=min(m.h-1,(v+BODY)/CELL);r++)for(let c=max(0,floor((u-BODY)/CELL));c<=min(m.w-1,(u+BODY)/CELL);c++)if(m.top[r*m.w+c]>top&&hypot((c+.5)*CELL-u,(r+.5)*CELL-v)<BODY)top=m.top[r*m.w+c];
   if(top)out.push({low:0,top:top+q.y})}
  for(const q of this.posts)if(hypot(x-q.x,z-q.z)<POSTS[q.role]+BODY)out.push({low:0,top:WALL});
  for(const task of this.sim.tasks){const {cube}=task,half=PLACE.cube/2;if(cube&&hypot(max(0,abs(x-cube.x)-half),max(0,abs(z-cube.z)-half))<BODY)out.push({low:cube.y,top:cube.y+PLACE.cube,task})}
  if(!belt)return out;
  let near=null,best=BELT.half+.05+BODY;for(const d of belt.dots){const far=hypot(d[0]-x,d[2]-z);if(far<best){best=far;near=d}}
  // Под горкой проходят там, где она высоко. Остальная лента стоит на опорах, и под неё не пролезть.
  if(near)out.push({low:belt.bridges.some(b=>abs(b.x-near[0])<.01&&abs(near[2]-(b.from+b.to)/2)<b.free-BODY)?near[1]-.24:0,top:near[1]});
  for(const g of this.gates){const side=abs(z-g.z);if(abs(x-g.x)<GATE.deep+BODY&&side<GATE.side+BODY)out.push({low:hole(side),top:WALL})}
  return out}
 /** Что не пускает посетителя, если его ноги на высоте y. */
 stops(x,z,y){return this.touch(x,z).filter(q=>q.top>y+STEP&&q.low<y+DUCK)}
 blocked(x,z,y){return this.wall(x,z,y)||this.stops(x,z,y).length>0}
 /** Самая высокая опора, до которой он достаёт ногой с высоты y. Ниже пола и земли он не проваливается. */
 under(x,z,y){return this.touch(x,z).reduce((a,q)=>q.top<=y+STEP&&q.top>a.top?q:a,{top:this.indoors(x,z)?0:this.country.height(x,z)})}
 /** Высота потолка. На улице его нет. */
 lid(x,z){return !this.indoors(x,z)?Infinity:this.doorway(x,z)&&abs(x)>this.sim.L.W/2-.6?ARCH:LID}
 /** Высота того, что висит над головой. Об арке предупреждает заранее, чтобы он успел пригнуться. */
 roof(x,z,y){return min(this.lid(x,z),...this.touch(x,z).filter(q=>q.low>=y+DUCK).map(q=>q.low),...this.gates.filter(g=>abs(x-g.x)<GATE.ahead&&abs(z-g.z)<GATE.r&&y>=PLACE.top).map(g=>hole(abs(z-g.z))))}
}
