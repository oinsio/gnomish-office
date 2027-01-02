// На что посетитель может встать на прогулке и что ему мешает пройти: мебель, лента, арки, кубы и стены. Про улицу он спрашивает country.js у гномов и city-walk.js у роботов.
// Высоту мебели модуль снимает с самих моделей, поэтому опора совпадает с тем, что видно, в любом наборе.
/** Радиус посетителя. */
export const BODY=.3;
/** Клетка снимка. */
const CELL=.08;
/** На какую высоту он шагает без прыжка. Это немного больше ступени крыльца. */
export const STEP=.32;
/** В какой просвет ещё пролезет, если пригнётся. */
const DUCK=.3;
const {hypot,floor,ceil,min,max,abs,sin,cos}=Math;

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

/** Выше этого столб уже не перепрыгнуть. */
const WALL=3;
export class Ground{
 /** kit: детали предмета по его роли, country: земля за стенами, size: мерки цеха, ajar: отдаёт, какая доля проёма двери свободна, от 0 до 1.
     belt: высота стекла над днищем ленты и половина её ширины. cube: размер куба. table: высота стола.
     gate: середина кольца арки, радиус дыры, низ сканера, половина толщины, дальний край опор и за сколько до арки посетитель начинает пригибаться.
     wall: насколько стена толста внутрь и наружу от границы зала. door: половина ширины проёма, его высота и насколько створки отстоят от границы зала. lid: низ потолка и балок.
     posts: предметы, на которые не встают, и их радиус. spare: тумба, которая появляется там, где не хватило стола. */
 constructor(sim,kit,country,size,ajar){Object.assign(this,{sim,country,size,ajar});const maps={},items=sim.L.items;this.gates=items.filter(i=>i.role==='gate');this.posts=items.filter(i=>size.posts[i.role]);
  this.things=items.filter(i=>i.role!=='gate'&&!size.posts[i.role]).map(({role,x,z,y=0,yaw=0})=>({x,z,y,s:sin(yaw),c:cos(yaw),map:maps[role]??=relief(kit(role))}))}
 /** Высота просвета в кольце арки, если отойти вбок от середины ленты. */
 hole(side){const {y,r,head}=this.size.gate;return side<r?min(head,y+Math.sqrt(r**2-side*side)):0}
 /** Под крышей ли эта точка. Стена тоже считается. */
 indoors(x,z){const {W,D}=this.sim.L;const {out}=this.size.wall;return abs(x)<=W/2+out&&abs(z)<=D/2+out}
 doorway(x,z){const {W,door}=this.sim.L;return abs(x+W/2)<this.size.wall.out+.9&&abs(z-door.z)<=this.size.door.half-BODY}
 /** Не пускают ли створки двери: посетитель проходит, когда они разошлись на его ширину. */
 closed(x,z){const {W,door}=this.sim.L,{half,leaf}=this.size.door;return abs(x+W/2-leaf)<BODY&&abs(z-door.z)+BODY>half*this.ajar()}
 /** Не пускает ли стена, а на улице сама земля. */
 wall(x,z,y){const {W,D}=this.sim.L,wide=abs(x)-W/2,deep=abs(z)-D/2,room=-this.size.wall.in-BODY,yard=this.size.wall.out+BODY;if(this.doorway(x,z))return this.closed(x,z);if(wide<=room&&deep<=room)return false;return wide<yard&&deep<yard||this.country.shut(x,z,y)}
 /** Всё, чего посетитель коснётся в этой точке: от какой высоты до какой, а у куба ещё и его задача. */
 touch(x,z){return this.indoors(x,z)?this.furniture(x,z):this.country.touch(x,z)}
 /** Мебель, лента, арки и кубы в круге радиуса r. Дрон берёт отсюда же, с чем он столкнётся в цехе. */
 furniture(x,z,r=BODY){const out=[],{belt,zones}=this.sim.L,{size}=this,{gate:GATE}=size;
  for(const q of this.things){const dx=x-q.x,dz=z-q.z,m=q.map;if(hypot(dx,dz)>m.far+r)continue;const u=dx*q.c-dz*q.s-m.x0,v=dx*q.s+dz*q.c-m.z0;let top=0;
   for(let j=max(0,floor((v-r)/CELL));j<=min(m.h-1,(v+r)/CELL);j++)for(let c=max(0,floor((u-r)/CELL));c<=min(m.w-1,(u+r)/CELL);c++)if(m.top[j*m.w+c]>top&&hypot((c+.5)*CELL-u,(j+.5)*CELL-v)<r)top=m.top[j*m.w+c];
   if(top)out.push({low:0,top:top+q.y})}
  for(const q of this.posts)if(hypot(x-q.x,z-q.z)<size.posts[q.role]+r)out.push({low:0,top:WALL});
  for(const task of this.sim.tasks){const {cube}=task,half=size.cube/2;if(cube&&hypot(max(0,abs(x-cube.x)-half),max(0,abs(z-cube.z)-half))<r)out.push({low:cube.y,top:cube.y+size.cube,task})}
  if(size.spare)for(const d of zones.flatMap(q=>q.floor))if(d.t&&hypot(x-d.cube.x,z-d.cube.z)<size.spare+r)out.push({low:0,top:size.table});
  if(!belt)return out;
  let near=null,best=size.belt.half+.05+r;for(const d of belt.dots){const far=hypot(d[0]-x,d[2]-z);if(far<best){best=far;near=d}}
  // Под горкой проходят там, где она высоко. Остальная лента стоит на опорах, и под неё не пролезть.
  if(near)out.push({low:belt.bridges.some(b=>abs(b.x-near[0])<.01&&abs(near[2]-(b.from+b.to)/2)<b.free-r)?near[1]-size.belt.thick:0,top:near[1]});
  for(const g of this.gates){const side=abs(z-g.z);if(abs(x-g.x)<GATE.deep+r&&side<GATE.side+r)out.push({low:this.hole(side),top:WALL})}
  return out}
 /** Что не пускает посетителя, если его ноги на высоте y. */
 stops(x,z,y){return this.touch(x,z).filter(q=>q.top>y+STEP&&q.low<y+DUCK)}
 blocked(x,z,y){return this.wall(x,z,y)||this.stops(x,z,y).length>0}
 /** Самая высокая опора, до которой он достаёт ногой с высоты y. Ниже пола и земли он не проваливается. */
 under(x,z,y){return this.touch(x,z).reduce((a,q)=>q.top<=y+STEP&&q.top>a.top?q:a,{top:this.indoors(x,z)?0:this.country.height(x,z)})}
 /** Высота потолка. На улице его нет. */
 lid(x,z){return !this.indoors(x,z)?Infinity:this.doorway(x,z)&&abs(x)>this.sim.L.W/2-.6?this.size.door.high:this.size.lid}
 /** Высота того, что висит над головой. Об арке предупреждает заранее, чтобы он успел пригнуться. */
 roof(x,z,y){return min(this.lid(x,z),...this.touch(x,z).filter(q=>q.low>=y+DUCK).map(q=>q.low),...this.gates.filter(g=>abs(x-g.x)<this.size.gate.ahead&&abs(z-g.z)<this.size.gate.r&&y>=this.size.table).map(g=>this.hole(abs(z-g.z))))}
}
