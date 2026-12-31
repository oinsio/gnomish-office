// Инструменты, из которых сделаны роботы: гнутая обшивка с фасками, точёные детали и сборка всего в одно тело на костях.
import * as THREE from 'three';import {mergeGeometries,toCreasedNormals,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
const {PI,sin,cos,abs,min,max,hypot}=Math;
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const geometry=(P,N,U,F)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(F);return g};
/** Сетка из рядов точек: в каждом ряду поровну точек [место, нормаль, u, v]. */
const woven=rows=>{const P=[],N=[],U=[],F=[],n=rows[0].length;for(const r of rows)for(const [p,q,u,v] of r){P.push(p.x,p.y,p.z);N.push(q.x,q.y,q.z);U.push(u,v)}
 for(let k=0;k<rows.length-1;k++)for(let i=0;i<n-1;i++){const a=k*n+i,b=a+n;F.push(a,a+1,b+1,a,b+1,b)}return geometry(P,N,U,F)};
// ─── Форма ───
const flow=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
/** Плавное тело, которое тянется вверх по Y. Каждая строка описывает сечение: [высота, половина ширины, вперёд, назад, сдвиг по z, угловатость, сдвиг по x, срез углов]. Угловатость 2 даёт овал, а 9 прямоугольник с узкими рёбрами. Срез 0 оставляет углы, а .4 снимает с них заметную грань.
    at(u,v) отдаёт точку обшивки и её нормаль. u идёт вокруг тела и начинается спереди, v идёт снизу вверх. */
export const loft=rows=>{const R=rows.map(([y,w,f,b=f,z=0,n=2.6,x=0,c=0])=>[y,w,f,b,z,n,x,c]),last=R.length-1;
 const row=v=>{const q=min(1,max(0,v))*last,i=min(last-1,q|0),t=q-i,r=R[0].map((_,k)=>{const at=j=>R[min(last,max(0,j))][k];return flow(at(i-1),at(i),at(i+1),at(i+2),t)});for(const k of [1,2,3])r[k]=max(1e-4,r[k]);return r};
 const reach=(u,[,w,f,b,,n,,cut])=>{const c=cos(u*2*PI),A=abs(sin(u*2*PI)/w),B=abs(c/(c>0?f:b));return (A**n+B**n+(cut>0?((A+B)/(2-cut))**n:0))**(-1/n)};
 const point=(u,v)=>{const q=row(v),[y,,,,z,,x]=q,s=sin(u*2*PI),c=cos(u*2*PI),r=reach(u,q);return V(x+r*s,y,z+r*c)};
 const at=(u,v)=>{const e=.002,p=point(u,v),n=point(u+e,v).sub(point(u-e,v)).cross(point(u,min(1,v+e)).sub(point(u,max(0,v-e))));if(n.lengthSq()<1e-26)n.set(0,v<.5?-1:1,0);return {p,n:n.normalize()}};
 const height=y=>{let a=0,b=1;const up=R[last][0]>R[0][0];for(let i=0;i<26;i++){const m=(a+b)/2;if(row(m)[0]<y===up)a=m;else b=m}return (a+b)/2};
 /** Смотрит на тело со стороны turn (доля круга: 0 спереди, .25 со стороны +X, .5 сзади). Отдаёт точку обшивки по месту на рисунке: вправо от середины и высота. */
 const from=turn=>([a,y])=>{const v=height(y),q=row(v),side=u=>reach(u,q)*sin((u-turn)*2*PI);let l=turn-.25,h=turn+.25;for(let i=0;i<26;i++){const m=(l+h)/2;if(side(m)<a)l=m;else h=m}return at((l+h)/2,v)};
 /** Обходит тело по кругу: a идёт вдоль обхвата girth, начиная с turn. Так рисунок может завернуть за бок, куда вид с одной стороны не достаёт. */
 const wrap=(turn,girth)=>([a,y])=>at(turn+a/girth,height(y));
 return {row,at,height,from,wrap}};
/** Шар или яйцо: r по осям, середина в c. Полюсы смотрят вверх и вниз. */
export const ball=([rx,ry,rz],[x,y,z]=[0,0,0],rows=9)=>loft(Array.from({length:rows},(_,i)=>{const a=-PI/2+PI*i/(rows-1),k=max(.001,cos(a));return [y+ry*sin(a),rx*k,rz*k,rz*k,z,2,x]}));
// ─── Обшивка ───
const ARC=[0,30,60,90].map(a=>a*PI/180);
/** Край листа обшивки: закруглённая фаска и стенка вниз. p, n — точка и нормаль у края, e — наружу. */
const rim=(p,n,e,up,b,sink)=>[...ARC.map(a=>[p.clone().addScaledVector(n,up-b+b*cos(a)).addScaledVector(e,b*sin(a)),n.clone().multiplyScalar(cos(a)).addScaledVector(e,sin(a))]),[p.clone().addScaledVector(n,-sink).addScaledVector(e,b),e]];
const outward=(e,n)=>e.addScaledVector(n,-e.dot(n)).normalize();
/** Лист обшивки по рисунку. map переносит рисунок на тело, outline обходит контур. up — на сколько лист выступает, bevel — фаска, sink — на сколько стенка уходит внутрь. uv — какой прямоугольник рисунка занимает картинка. lining закрывает лист и с изнанки. */
export const plate=(map,outline,{up=.006,bevel=.0035,sink=.012,rings=7,uv,lining=false}={})=>{const n=outline.length;let area=0;outline.forEach(([x,y],i)=>{const [a,b]=outline[(i+1)%n];area+=x*b-a*y});const O=area>0?outline:[...outline].reverse(),B=min(bevel,up),c=[0,1].map(k=>O.reduce((s,p)=>s+p[k],0)/n);
 const inner=O.map((p,i)=>{const a=O[(i+n-1)%n],b=O[(i+1)%n],x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return [p[0]-y/l*B,p[1]+x/l*B]}),paint=([x,y])=>uv?[(x-uv[0])/(uv[2]-uv[0]),(y-uv[1])/(uv[3]-uv[1])]:[x,y],loop=f=>Array.from({length:n+1},(_,i)=>f(i%n));
 const rows=[];for(let k=0;k<=rings;k++)rows.push(loop(i=>{const q=[0,1].map(e=>c[e]+(inner[i][e]-c[e])*k/rings),s=map(q);return [s.p.addScaledVector(s.n,up),s.n,...paint(q)]}));
 const edge=O.map((p,i)=>{const s=map(inner[i]),e=outward(map(p).p.sub(s.p),s.n);return rim(s.p,s.n,e,up,B,sink)});for(let k=1;k<5;k++)rows.push(loop(i=>[...edge[i][k],...paint(O[i])]));
 if(lining)for(let k=rings;k>=0;k--)rows.push(loop(i=>{const q=[0,1].map(e=>c[e]+(inner[i][e]-c[e])*k/rings),s=map(q);return [s.p.addScaledVector(s.n,-sink),s.n.negate(),...paint(q)]}));
 return woven(rows.reverse())};
/** Пояс обшивки вокруг всего тела между двумя кривыми lo(u) и hi(u). lining — толщина, с которой видна изнанка. */
export const band=(S,lo,hi,{seg=56,rows=12,up=.007,bevel=.005,sink=.014,lining=0}={})=>{const L=typeof lo==='number'?()=>lo:lo,H=typeof hi==='number'?()=>hi:hi,open=f=>S.row(f(0))[1]>.004,[low,high]=[open(L),open(H)],B=min(bevel,up);
 const cols=Array.from({length:seg+1},(_,j)=>{const u=j/seg%1,step=v=>S.at(u,min(1,v+.01)).p.distanceTo(S.at(u,max(0,v-.01)).p)/(min(1,v+.01)-max(0,v-.01)),l=L(u)+(low?B/step(L(u)):0),h=H(u)-(high?B/step(H(u)):0),out=[];
  const end=(f,v,k)=>{const s=S.at(u,v),e=.004,t=S.at(u+e,f((u+e)%1)).p.sub(S.at(u-e+1,f((u-e+1)%1)).p);return rim(s.p,s.n,outward(t.cross(s.n).multiplyScalar(k),s.n),up,B,sink)};
  if(low)out.push(...end(L,l,1).reverse());for(let i=low?1:0;i<=(high?rows-1:rows);i++){const s=S.at(u,l+(h-l)*i/rows);out.push([s.p.addScaledVector(s.n,up),s.n])}if(high)out.push(...end(H,h,-1));
  if(lining)for(let i=rows;i>=0;i--){const s=S.at(u,l+(h-l)*i/rows);out.push([s.p.addScaledVector(s.n,-lining),s.n.negate()])}
  return out.map(([p,n],k)=>[p,n,j/seg,k/out.length])});return woven(cols[0].map((_,k)=>cols.map(c=>c[k])))};
/** Целое тело с закруглёнными торцами. */
export const solid=(S,{seg=48,rows=16,cap=.008}={})=>{const out=[],ring=f=>out.push(Array.from({length:seg+1},(_,j)=>[...f(j/seg%1),j/seg,out.length/rows]));
 const end=(v,k)=>{const [y,,,,z,,x]=S.row(v),list=ARC.map(a=>u=>{const {p,n}=S.at(u,v),h=V(n.x,0,n.z).normalize();return [p.addScaledVector(h,-cap*(1-cos(a))).add(V(0,k*cap*sin(a),0)),h.multiplyScalar(cos(a)).add(V(0,k*sin(a),0))]});return [...list,()=>[V(x,y+k*cap,z),V(0,k,0)]]};
 end(0,-1).reverse().forEach(ring);for(let i=0;i<=rows;i++)ring(u=>{const {p,n}=S.at(u,i/rows);return [p,n]});end(1,1).forEach(ring);return woven(out)};
/** Скругляет углы профиля. Отдаёт точки [[наружу, вверх], нормаль]. */
const smooth=(profile,round)=>{const pts=[],dir=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=hypot(x,y)||1;return [x/l,y/l,l]},normal=([x,y])=>[y,-x];
 profile.forEach((p,i)=>{const a=profile[i-1],b=profile[i+1],d=a&&dir(a,p),e=b&&dir(p,b);if(!a||!b)return pts.push([p,normal(e||d)]);const c=min(round,d[2]*.45,e[2]*.45);if(d[0]*e[0]+d[1]*e[1]>.999)return pts.push([p,normal(d)]);
  const s=[p[0]-d[0]*c,p[1]-d[1]*c],t=[p[0]+e[0]*c,p[1]+e[1]*c];for(const k of [0,.33,.67,1]){const q=[0,1].map(j=>s[j]*(1-k)**2+2*p[j]*k*(1-k)+t[j]*k*k),m=[0,1].map(j=>normal(d)[j]*(1-k)+normal(e)[j]*k),l=hypot(...m);pts.push([q,m.map(v=>v/l)])}});return pts};
/** Точёная деталь вокруг оси Y. Профиль обходит её снизу вверх: [радиус, высота]. Углы скруглены на round. */
export const turn=(profile,{seg=40,round=.003}={})=>{const wide=2*max(...profile.map(p=>p[0]));return woven(smooth(profile,round).map(([[r,y],[nr,ny]])=>Array.from({length:seg+1},(_,j)=>{const a=j/seg*2*PI,s=sin(a),c=cos(a);return [V(r*s,y,r*c),V(nr*s,ny,nr*c),.5+r*s/wide,.5+r*c/wide]})))};
/** Обруч овальной формы: профиль отсчитан от овала rx на ry. */
export const hoop=(rx,ry,profile,{seg=72,round=.003}={})=>woven(smooth(profile,round).map(([[r,y],[nr,ny]],k)=>Array.from({length:seg+1},(_,j)=>{const a=j/seg*2*PI,s=sin(a),c=cos(a),l=hypot(s/rx,c/ry),x=s/rx/l,z=c/ry/l;return [V(rx*s+r*x,y,ry*c+r*z),V(nr*x,ny,nr*z),j/seg,k/8]})));
// ─── Рисунки для обшивки ───
/** Многоугольник со скруглёнными углами. Угол можно скруглить по-своему: [x, y, радиус]. */
export const rounded=(points,radius,steps=6)=>points.flatMap(([x,y,r=radius],i)=>{const n=points.length,a=points[(i+n-1)%n],b=points[(i+1)%n],way=q=>{const l=hypot(q[0]-x,q[1]-y);return [(q[0]-x)/l,(q[1]-y)/l,l]},p=way(a),q=way(b),c=min(r,p[2]*.48,q[2]*.48),s=[x+p[0]*c,y+p[1]*c],t=[x+q[0]*c,y+q[1]*c];
 const arc=Array.from({length:steps+1},(_,k)=>{const u=k/steps;return [0,1].map(e=>s[e]*(1-u)**2+2*[x,y][e]*u*(1-u)+t[e]*u*u)}),far=[x+q[0]*(q[2]-min(b[2]??radius,q[2]*.48)),y+q[1]*(q[2]-min(b[2]??radius,q[2]*.48))],gap=hypot(far[0]-t[0],far[1]-t[1]),m=min(16,gap/.012|0);
 return [...arc,...Array.from({length:m},(_,k)=>[0,1].map(e=>t[e]+(far[e]-t[e])*(k+1)/(m+1)))]});
export const oval=(x,y,rx,ry,n=40)=>Array.from({length:n},(_,i)=>[x+rx*cos(i/n*2*PI),y+ry*sin(i/n*2*PI)]);
/** Прорезь: длина w, толщина h, наклон в градусах. */
export const pill=(x,y,w,h,tilt=0)=>{const r=h/2,l=w/2-r,a=tilt*PI/180,o=[],m=min(10,l/.006|0);for(const k of [1,-1]){for(let i=0;i<=8;i++){const b=(k>0?-PI/2:PI/2)+PI*i/8;o.push([k*l+r*cos(b),r*sin(b)])}for(let i=1;i<=m;i++)o.push([k*l*(1-2*i/(m+1)),k*r])}return o.map(([p,q])=>[x+p*cos(a)-q*sin(a),y+p*sin(a)+q*cos(a)])};
/** Плоская деталь, вырезанная по рисунку, если смотреть на робота сбоку. Рисунок состоит из точек [z, y], толщина идёт вдоль X, рёбра скошены. */
export const slab=(outline,thick,{bevel=.003,holes=[],soft=2}={})=>{const dots=o=>o.map(([x,y])=>new THREE.Vector2(x,y)),s=new THREE.Shape(dots(outline));s.holes=holes.map(h=>new THREE.Path(dots(h)));const g=toCreasedNormals(new THREE.ExtrudeGeometry(s,{depth:thick-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:soft,curveSegments:1,steps:1}).translate(0,0,bevel-thick/2).rotateY(-PI/2),.6);return mergeVertices(g,1e-6)};
/** Шов: тонкая тёмная линия по обшивке через точки рисунка. */
export const seam=(map,points,wide=.0026,up=.0012)=>{const S=points.map(map),rows=[1,-1].map(k=>S.map(({p,n},i)=>{const t=S[min(S.length-1,i+1)].p.clone().sub(S[max(0,i-1)].p),e=t.cross(n).normalize();return [p.clone().addScaledVector(n,up).addScaledVector(e,k*wide/2),n,i,k]}));return woven(rows)};
/** Линия через точки, разбитая на мелкие отрезки, чтобы шов лёг по изгибу. */
export const along=(...points)=>points.slice(0,-1).flatMap(([x,y],i)=>Array.from({length:10},(_,k)=>[x+(points[i+1][0]-x)*k/9.999,y+(points[i+1][1]-y)*k/9.999]));
// ─── Место детали ───
const UP=V(0,1,0);
/** Ставит деталь: её ось Y смотрит вдоль dir, а середина лежит в точке at. */
export const put=(g,at,dir=[0,1,0],spin=0)=>g.applyMatrix4(new THREE.Matrix4().compose(V(...at),new THREE.Quaternion().setFromUnitVectors(UP,V(...dir).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP,spin)),V(1,1,1)));
/** Сажает деталь на обшивку в точку рисунка. */
export const stick=(g,map,at,lift=0)=>{const {p,n}=map(at);return put(g,p.addScaledVector(n,lift).toArray(),n.toArray())};
/** Кладёт тело, которое тянулось вверх, вдоль Z. То, что было спереди, смотрит вниз, а сзади — вверх. */
export const forward=g=>g.applyMatrix4(new THREE.Matrix4().makeRotationX(PI/2));
export const shift=(g,x,y,z)=>g.translate(x,y,z);
const flipped=g=>{const o=g.clone(),p=o.attributes.position,n=o.attributes.normal,t=o.attributes.uv,f=o.index.array;for(let i=0;i<p.count;i++){p.setX(i,-p.getX(i));n.setX(i,-n.getX(i))}for(let i=0;i<f.length;i+=3)[f[i],f[i+1]]=[f[i+1],f[i]];return o};
// ─── Сборка ───
/** Собирает тело из деталей. joints: кость → [родитель, место]. Деталь жёстко держится за свою кость. Если вместо кости дать [одна, другая, доля], деталь гнётся между двумя костями, и доля второй зависит от места. Все детали из одного материала рисуются одной сеткой, поэтому десяток роботов не тормозит цех. */
export class Kit{
 constructor(joints){this.joints=joints;this.names=Object.keys(joints);this.parts={}}
 add(bone,material,...list){const [one,two,part]=[bone].flat(),[i,j]=[one,two??one].map(n=>{const k=this.names.indexOf(n);if(k<0)throw new Error('нет кости '+n);return k});for(const g of list){const n=g.attributes.position.count,q=g.index?g:g.clone().setIndex([...Array(n).keys()]);for(const k of Object.keys(q.attributes))if(!['position','normal','uv'].includes(k))q.deleteAttribute(k);
  q.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(Uint16Array.from({length:n*4},(_,k)=>[i,j,0,0][k%4]),4));const p=q.attributes.position,w=new Float32Array(n*4);for(let k=0;k<n;k++){const t=part?part(p.getX(k),p.getY(k),p.getZ(k)):0;w[k*4]=1-t;w[k*4+1]=t}q.setAttribute('skinWeight',new THREE.Float32BufferAttribute(w,4));(this.parts[material]??=[]).push(q)}return this}
 /** Парная деталь: левую рисуем, правую отражаем. Если кость одна, обе детали держатся за неё. */
 pair(bone,material,...list){const of=q=>Array.isArray(bone)?[bone[0]+q,bone[1]+q,bone[2]]:this.joints[bone]?bone:bone+q,[l,r]=[of('.l'),of('.r')];this.add(l,material,...list.map(g=>g.clone()));this.add(r,material,...list.map(flipped));return this}
 done(){const o=Object.fromEntries(Object.entries(this.parts).map(([m,l])=>[m,mergeGeometries(l)]));this.parts={};return {joints:this.joints,names:this.names,meshes:o}}}
/** Живое тело по готовым деталям. materials говорит, чем покрыт каждый материал. */
export const embody=({joints,names,meshes},materials,radius=2)=>{const root=new THREE.Group(),bones={},home={},list=names.map(n=>{const b=bones[n]=new THREE.Bone(),[parent,at]=joints[n];b.name=n;home[n]=V(...at);b.position.copy(home[n]);if(parent){b.position.sub(home[parent]);bones[parent].add(b)}else root.add(b);return b});
 const skeleton=new THREE.Skeleton(list,names.map(n=>new THREE.Matrix4().makeTranslation(home[n].clone().negate()))),skins={};
 for(const [m,g] of Object.entries(meshes)){const o=skins[m]=new THREE.SkinnedMesh(g,materials[m]);if(!materials[m])throw new Error('нет материала '+m);o.name=m;o.bind(skeleton,new THREE.Matrix4());o.castShadow=!/glow|lamp|line|arc|screen/.test(m);o.receiveShadow=true;o.boundingSphere=new THREE.Sphere(V(0,1,0),radius);root.add(o)}
 return {root,bones,home,skins}};
