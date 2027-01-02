// Куча: сюда складывают грани домов, скамеек и машин, а она отдаёт одну деталь. Так целый квартал рисуется за один раз.
import * as THREE from 'three';
const {hypot,max,round,cos,sin,PI}=Math;
/** Прямоугольник и многоугольники на земле: [x, z] в том порядке, в котором стены идут слева направо, если смотреть снаружи. */
export const rect=(x,z,w,d)=>[[x-w/2,z+d/2],[x+w/2,z+d/2],[x+w/2,z-d/2],[x-w/2,z-d/2]];
export const ring=(x,z,rx,rz=rx,n=32)=>Array.from({length:n},(_,i)=>[x+rx*sin(i/n*2*PI),z+rz*cos(i/n*2*PI)]);
/** Срезает или скругляет углы: r — сколько отступить от угла, n — на сколько частей делить поворот. */
export const cut=(foot,r,n=1)=>foot.flatMap(([x,z],i)=>{const go=q=>{const l=hypot(q[0]-x,q[1]-z),k=Math.min(r,l*.48)/l;return [x+(q[0]-x)*k,z+(q[1]-z)*k]},a=go(foot.at(i-1)),b=go(foot[(i+1)%foot.length]);return Array.from({length:n+1},(_,k)=>{const u=k/n;return n===1?(u?b:a):[0,1].map(e=>a[e]*(1-u)**2+2*[x,z][e]*u*(1-u)+b[e]*u*u)})});
export const heap=()=>{const at=[],n=[],uv=[],tint=[],look=[],c=new THREE.Color();
 const point=(p,m,u,{color='#888',style=0,seed=0,glow=1,mix=1})=>{at.push(...p);n.push(...m);uv.push(...u);c.set(color);tint.push(c.r,c.g,c.b);look.push(style,seed,glow,mix)};
 const quad=(a,b,d,e,o={})=>{const [u0,v0,u1,v1]=o.cells??[0,0,1,1],x=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],y=[e[0]-a[0],e[1]-a[1],e[2]-a[2]],m=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],l=hypot(...m)||1,q=m.map(v=>v/l);const [s,f]=o.sides||[q,q];for(const [p,u,g] of [[a,[u0,v0],s],[b,[u1,v0],f],[d,[u1,v1],f],[a,[u0,v0],s],[d,[u1,v1],f],[e,[u0,v1],s]])point(p,g,u,o)};
 /** Крыша: веер от середины. */
 const lid=(foot,y,o)=>{const x=foot.reduce((s,p)=>s+p[0],0)/foot.length,z=foot.reduce((s,p)=>s+p[1],0)/foot.length;foot.forEach(([a,b],i)=>{const [d,e]=foot[(i+1)%foot.length];for(const p of [[x,y,z],[a,y,b],[d,y,e]])point(p,[0,1,0],[p[0],p[2]],{...o,style:o.roofStyle??0})})};
 return {quad,lid,
  /** Стены на многоугольнике. pane и floor — ширина окна и высота этажа. smooth сглаживает круглую стену. shape(t) говорит, как сжат и повёрнут дом на доле высоты t. roof — цвет крыши, false значит без неё. */
  prism:(foot,y0,y1,{pane=1.7,floor=3.2,steps=1,shape,roof='#4a525d',round:wrap=false,smooth=false,...o}={})=>{const cx=foot.reduce((s,p)=>s+p[0],0)/foot.length,cz=foot.reduce((s,p)=>s+p[1],0)/foot.length,put=(p,t)=>{if(!shape)return p;const [k,a=0,dx=0,dz=0]=shape(t),x=(p[0]-cx)*k,z=(p[1]-cz)*k;return [cx+x*cos(a)-z*sin(a)+dx,cz+x*sin(a)+z*cos(a)+dz]},floors=max(1,round((y1-y0)/floor));
   const out=p=>{const l=hypot(p[0]-cx,p[1]-cz)||1;return [(p[0]-cx)/l,0,(p[1]-cz)/l]};const all=foot.map((p,i)=>hypot(foot[(i+1)%foot.length][0]-p[0],foot[(i+1)%foot.length][1]-p[1])),total=all.reduce((a,b)=>a+b,0),every=max(3,round(total/pane));let gone=0;
   foot.forEach((p,i)=>{const q=foot[(i+1)%foot.length],u0=wrap?gone/total*every:0,u1=wrap?(gone+all[i])/total*every:max(1,round(all[i]/pane));gone+=all[i];for(let s=0;s<steps;s++){const a=s/steps,b=(s+1)/steps,[p0,q0,p1,q1]=[put(p,a),put(q,a),put(p,b),put(q,b)],lo=y0+(y1-y0)*a,hi=y0+(y1-y0)*b;quad([p0[0],lo,p0[1]],[q0[0],lo,q0[1]],[q1[0],hi,q1[1]],[p1[0],hi,p1[1]],{...o,cells:[u0,a*floors,u1,b*floors],sides:smooth&&[out(p),out(q)]})}});
   if(roof)lid(foot.map(p=>put(p,1)),y1,{...o,color:roof,style:0})},
  /** Лист дерева: ромб, который освещён так, будто он часть круглой кроны. */
  leaf:(a,b,d,e,m,o)=>{for(const p of [a,b,d,a,d,e])point(p,m,[p[0]*.6+p[1],p[2]*.6],o)},
  /** Кладёт готовую деталь three.js целиком одним цветом. mapped: окна на ней считаются по её собственным координатам, а не по одной точке. */
  add:(g,o={},move)=>{const q=g.index?g.toNonIndexed():g;if(move)q.applyMatrix4(move);const p=q.attributes.position,m=q.attributes.normal,t=q.attributes.uv;for(let i=0;i<p.count;i++)point([p.getX(i),p.getY(i),p.getZ(i)],[m.getX(i),m.getY(i),m.getZ(i)],o.mapped?[t.getX(i),t.getY(i)]:[.5,.5],o)},
  done:()=>{const g=new THREE.BufferGeometry();for(const [k,l,s] of [['position',at,3],['normal',n,3],['uv',uv,2],['tint',tint,3],['look',look,4]])g.setAttribute(k,new THREE.Float32BufferAttribute(l,s));return g}}};
/** Гладкая оболочка из p на q частей. at(u, v) отдаёт её точку, а если смотреть снаружи, u идёт слева направо, v снизу вверх. cells: сколько окон ложится вдоль u и v. */
export const skin=(at,p,q,cells=[1,1])=>{const a=[],uv=[],id=[];for(let i=0;i<=p;i++)for(let j=0;j<=q;j++){a.push(...at(i/p,j/q));uv.push(i/p*cells[0],j/q*cells[1])}for(let i=0;i<p;i++)for(let j=0;j<q;j++){const b=i*(q+1)+j,c=b+q+1;id.push(b,c,c+1,b,c+1,b+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(id);g.computeVertexNormals();return g};
/** Один и тот же ряд случайных чисел при каждом открытии страницы. */
export const dice=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
