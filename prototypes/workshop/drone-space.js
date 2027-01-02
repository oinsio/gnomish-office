// Что в городе твёрдое: дома, мосты, деревья, фонари и сам цех. Дрон спрашивает отсюда, можно ли пролететь и на какой высоте крыша.
// Всё пространство разбито на кубики. Кубик занят, если через него проходит стена, крыша или ветка. Стены полые, но пробить их нельзя, потому что дрон двигается шагами мельче кубика.
import * as THREE from 'three';import {GROUND,shadow} from './city-light.js';import {site,river} from './city-site.js';
// Сетка сдвинута на доли кубика, чтобы ровные стены города не попадали на границу между кубиками.
const {floor,ceil,min,max,hypot,abs}=Math,CELL=.5;
/** Где летать можно: середина и половины сторон прямоугольника, скругление его углов и потолок. Дальше город кончается. */
export const REALM={x:0,z:-18,r:40,top:62,get w(){return 176+site.x},get d(){return 194+site.z}};
const size=([a,b])=>ceil((b-a)/CELL);
/** Насколько точка снаружи разрешённого места. Внутри число отрицательное. */
export const beyond=(x,z)=>{const a=abs(x-REALM.x)-REALM.w+REALM.r,b=abs(z-REALM.z)-REALM.d+REALM.r;return hypot(max(a,0),max(b,0))+min(max(a,b),0)-REALM.r};
export class Space{
 box={x:[-200.13-site.x,200+site.x],y:[-3.11,77],z:[-240.17-site.z,205+site.z]};cells=[size(this.box.x),size(this.box.y),size(this.box.z)];water=river();
 full=new Uint8Array(ceil(this.cells[0]*this.cells[1]*this.cells[2]/8));roofs=new Float32Array(this.cells[0]*this.cells[2]).fill(-9);
 /** world: город и цех, post: стойка у площадки, коробка [x0, x1, y0, y1, z0, z1], movers: отдаёт то, что сейчас едет и летит: [x, y, z, радиус], hall: сам цех. */
 constructor(world,post,movers,hall){Object.assign(this,{hall,movers:p=>[...movers(p),...hall.movers(p)]});world.updateMatrixWorld(true);world.traverse(o=>{if(o.isMesh&&o.geometry.attributes.tint&&o.material!==shadow&&!o.userData.moving)o.isInstancedMesh?this.leaves(o):this.faces(o)});this.block(post);this.cover(hall.roof)}
 mark(x,y,z){const {box:BOX,cells:[NX,NY,NZ]}=this,i=floor((x-BOX.x[0])/CELL),j=floor((y-BOX.y[0])/CELL),k=floor((z-BOX.z[0])/CELL);if(i<0||j<0||k<0||i>=NX||j>=NY||k>=NZ)return;const n=(i*NZ+k)*NY+j;this.full[n>>3]|=1<<(n&7);if(y>this.roofs[i*NZ+k])this.roofs[i*NZ+k]=y}
 /** Каждая грань усыпана точками с шагом в кубик. Просветы между ними меньше дрона, поэтому он в них не проскочит. */
 faces(o){const {box:BOX}=this,p=o.geometry.attributes.position,m=o.matrixWorld,[a,b,c]=[0,0,0].map(()=>new THREE.Vector3()),step=CELL*1.1;for(let i=0;i<p.count;i+=3){a.fromBufferAttribute(p,i).applyMatrix4(m);b.fromBufferAttribute(p,i+1).applyMatrix4(m);c.fromBufferAttribute(p,i+2).applyMatrix4(m);if(min(a.x,b.x,c.x)>BOX.x[1]||max(a.x,b.x,c.x)<BOX.x[0]||min(a.z,b.z,c.z)>BOX.z[1]||max(a.z,b.z,c.z)<BOX.z[0])continue;
  // Ряды точек идут вдоль самой длинной стороны, поэтому длинная узкая грань не требует лишних точек.
  const l=[a.distanceTo(b),b.distanceTo(c),c.distanceTo(a)],L=max(...l),[A,B,C]=l[0]===L?[a,b,c]:l[1]===L?[b,c,a]:[c,a,b],half=(l[0]+l[1]+l[2])/2,h=2*Math.sqrt(max(0,half*(half-l[0])*(half-l[1])*(half-l[2])))/(L||1),rows=max(1,ceil(h/step));
  for(let v=0;v<=rows;v++){const t=v/rows,n=max(1,ceil(L*(1-t)/step));for(let u=0;u<=n;u++){const s=(1-t)*u/n,q=1-s-t;this.mark(A.x*q+B.x*s+C.x*t,A.y*q+B.y*s+C.y*t,A.z*q+B.z*s+C.z*t)}}}}
 /** У дерева тысячи листьев, поэтому хватает каждого четвёртого. */
 leaves(o){const p=o.geometry.attributes.position,m=new THREE.Matrix4(),v=new THREE.Vector3();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);for(let k=0;k<p.count;k+=12){v.fromBufferAttribute(p,k).applyMatrix4(m);this.mark(v.x,v.y,v.z)}}}
 block([x0,x1,y0,y1,z0,z1]){for(let x=x0;;x=min(x1,x+CELL*.9)){for(let z=z0;;z=min(z1,z+CELL*.9)){const edge=x===x0||x===x1||z===z0||z===z1;for(let y=edge?y0:y1;;y=min(y1,y+CELL*.9)){this.mark(x,y,z);if(y>=y1)break}if(z>=z1)break}if(x>=x1)break}}
 /** Крыша цеха: с неё начинается дорога домой поверху. */
 cover([x0,x1,,top,z0,z1]){const {box:BOX,cells:[,,NZ]}=this;for(let i=floor((x0-BOX.x[0])/CELL);i<=floor((x1-BOX.x[0])/CELL);i++)for(let k=floor((z0-BOX.z[0])/CELL);k<=floor((z1-BOX.z[0])/CELL);k++)this.roofs[i*NZ+k]=max(top,this.roofs[i*NZ+k])}
 /** Задевает ли что-нибудь шар радиуса r. */
 blocked(x,y,z,r){if(this.hall.blocked(x,y,z,r))return true;const {box:BOX,cells:[NX,NY,NZ]}=this,a=[x-BOX.x[0],y-BOX.y[0],z-BOX.z[0]],lo=a.map(v=>floor((v-r)/CELL)),hi=a.map(v=>floor((v+r)/CELL));for(let i=max(0,lo[0]);i<=min(NX-1,hi[0]);i++){const dx=max(0,i*CELL-a[0],a[0]-(i+1)*CELL);for(let k=max(0,lo[2]);k<=min(NZ-1,hi[2]);k++){const dz=max(0,k*CELL-a[2],a[2]-(k+1)*CELL);if(dx*dx+dz*dz>r*r)continue;for(let j=max(0,lo[1]);j<=min(NY-1,hi[1]);j++){const dy=max(0,j*CELL-a[1],a[1]-(j+1)*CELL);if(dx*dx+dy*dy+dz*dz>r*r)continue;const n=(i*NZ+k)*NY+j;if(this.full[n>>3]&1<<(n&7))return true}}}return false}
 /** Самая высокая крыша в круге радиуса r вокруг точки. */
 roof(x,z,r=0){const {box:BOX,cells:[NX,,NZ]}=this;let top=-9;for(let i=floor((x-r-BOX.x[0])/CELL);i<=floor((x+r-BOX.x[0])/CELL);i++)for(let k=floor((z-r-BOX.z[0])/CELL);k<=floor((z+r-BOX.z[0])/CELL);k++)if(i>=0&&k>=0&&i<NX&&k<NZ)top=max(top,this.roofs[i*NZ+k]);return top}
 /** Пол цеха, земля или вода под кругом радиуса r. У берега считается земля, чтобы дрон поднялся до стенки набережной. */
 ground(x,z,r=0){if(this.hall.raised(x,z))return 0;const {near,far,level}=this.water;return z+r<near&&z-r>far?level:GROUND}
 /** Свободен ли прямой путь. */
 open(a,b,r){const l=hypot(b.x-a.x,b.y-a.y,b.z-a.z),n=max(1,ceil(l/(CELL*.8)));for(let i=1;i<=n;i++){const t=i/n;if(this.blocked(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,a.z+(b.z-a.z)*t,r))return false}return true}}
