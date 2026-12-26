// Работник сборки. Одна работа строит сетку куска, другая запекает его цвет, складки и блеск в текстуру.
import {parentPort,workerData} from 'node:worker_threads';
import {surface,simplify,normals,unwrap,compact} from './mesh.mjs';import {grad,clamp,mix,V} from './sdf.mjs';import {pieces} from './wardrobe.mjs';
const {kind,size,color,normal,orm,mask,marks}=workerData,{list,around}=pieces(kind);
/** Соседи куска: всё, что бывает на гноме вместе с ним. Вещи из разных наборов set вместе не бывают, поэтому не затеняют друг друга, а очки лепятся отдельно от головы. apart называет соседей, тень от которых осталась бы пятном: у согнутой руки они отходят от локтя, а закрытые веки видны только у спящего. */
const company=list.map(p=>p.local?[p]:[...around,...list.filter(q=>!q.set||!p.set||q.set===p.set)].filter(q=>!p.apart?.includes(q.name)));
/** Расстояние до соседей. Далёкие куски не считаем: для затенения хватает расстояния до их коробки. */
const scene=(x,y,z,near,skip)=>{let d=1;for(const p of near){if(p===skip||p.mesh)continue;for(let s=0;s<(p.mirror&&!p.local?2:1);s++){const X=s?-x:x,a=Math.max(p.min[0]-X,X-p.max[0],0),b=Math.max(p.min[1]-y,y-p.max[1],0),c=Math.max(p.min[2]-z,z-p.max[2],0),q=Math.sqrt(a*a+b*b+c*c);if(q>=d||q>.3)continue;d=Math.min(d,p.f(X,y,z))}}return d};
/** Прореживает сетку. Вещь вылеплена на зелёном гноме, а грудь у него плоская, и там осталось бы несколько больших треугольников, из которых грудь гномихи вышла бы угловатой. Поэтому вещь с полем curvy прореживают на фигуре гномихи: curvy переносит точку на неё и обратно. */
const thin=(m,tris,curvy)=>{if(!curvy)return simplify(m,tris);const move=({P,F},map)=>{const Q=new Float64Array(P.length);for(let i=0;i<P.length;i+=3)Q.set(map([P[i],P[i+1],P[i+2]]),i);return {P:Q,F}};return move(simplify(move(simplify(m,tris*7),curvy.on),tris),curvy.back)};
const jobs={
 mesh({i}){const p=list[i];if(p.mesh)return {i,P:p.mesh.P,F:p.mesh.F,N:normals(p.mesh),charts:unwrap(p.mesh,p.limit)};let m=surface(p.f,p.min,p.max,p.h);if(!m.F.length)throw Error('пустой кусок '+p.name);m=thin(m,p.tris*1.15,p.curvy);
  // Треугольники, спрятанные глубоко внутри других кусков, никто не увидит.
  if(!p.keep){const deep=Array.from({length:m.P.length/3},(_,v)=>scene(m.P[v*3],m.P[v*3+1],m.P[v*3+2],company[i],p)<-.014),F=[];for(let t=0;t<m.F.length;t+=3)if(!(deep[m.F[t]]&&deep[m.F[t+1]]&&deep[m.F[t+2]]))F.push(m.F[t],m.F[t+1],m.F[t+2]);m=compact({P:m.P,F:F})}
  const N=normals(m),charts=unwrap(m,p.limit);return {i,P:m.P,F:m.F,N,charts}},
 bake({i,P,F,N,charts}){const p=list[i],near=company[i],g=p.g||p.f,out={r:0,g:0,b:0,rough:.7,metal:0},ctx={ao:1,cv:0,cw:0,n:null};
  for(const c of charts){const at=new Map(c.verts.map((v,k)=>[v,c.uv[k]]));
   for(const t of c.faces){const v=[F[t*3],F[t*3+1],F[t*3+2]],uv=v.map(q=>{const [a,b]=at.get(q);return [c.x+a*c.s,c.y+b*c.s]}),pos=v.map(q=>[P[q*3],P[q*3+1],P[q*3+2]]),nor=v.map(q=>[N[q*3],N[q*3+1],N[q*3+2]]);
    const e1=V.sub(pos[1],pos[0]),e2=V.sub(pos[2],pos[0]),s0=[uv[1][0]-uv[0][0],uv[1][1]-uv[0][1]],s1=[uv[2][0]-uv[0][0],uv[2][1]-uv[0][1]],det=s0[0]*s1[1]-s0[1]*s1[0];if(Math.abs(det)<1e-9)continue;
    const x0=Math.max(0,Math.floor(Math.min(uv[0][0],uv[1][0],uv[2][0])-1.5)),x1=Math.min(size-1,Math.ceil(Math.max(uv[0][0],uv[1][0],uv[2][0])+1.5)),y0=Math.max(0,Math.floor(Math.min(uv[0][1],uv[1][1],uv[2][1])-1.5)),y1=Math.min(size-1,Math.ceil(Math.max(uv[0][1],uv[1][1],uv[2][1])+1.5));
    const pad=1.2*Math.max(Math.hypot(...s0),Math.hypot(...s1),Math.hypot(s1[0]-s0[0],s1[1]-s0[1]))/Math.abs(det);
    for(let Y=y0;Y<=y1;Y++)for(let X=x0;X<=x1;X++){const u=X+.5-uv[0][0],w=Y+.5-uv[0][1],b=(u*s1[1]-w*s1[0])/det,q=(w*s0[0]-u*s0[1])/det,a=1-b-q,lo=Math.min(a,b,q);if(lo<-pad)continue;const o=Y*size+X,own=lo>=0?2:1;if(mask[o]>=own)continue;mask[o]=own;
     let x=pos[0][0]*a+pos[1][0]*b+pos[2][0]*q,y=pos[0][1]*a+pos[1][1]*b+pos[2][1]*q,z=pos[0][2]*a+pos[1][2]*b+pos[2][2]*q;const n=V.unit([nor[0][0]*a+nor[1][0]*b+nor[2][0]*q,nor[0][1]*a+nor[1][1]*b+nor[2][1]*q,nor[0][2]*a+nor[1][2]*b+nor[2][2]*q]);
     for(let k=0;k<4;k++){const d=clamp(g(x,y,z),-.012,.012);if(Math.abs(d)<.0002)break;x-=n[0]*d;y-=n[1]*d;z-=n[2]*d}
     let r=grad(g,x,y,z,p.e||.0012);if(V.dot(r,n)<.05)r=n;
     // Выпуклость: на краях кожа вытерта и светлее, в углублениях темнее.
     const h=Math.abs(r[1])<.9?[0,1,0]:[1,0,0],t1=V.unit(V.cross(h,r)),t2=V.cross(r,t1),cur=e=>{const s=k=>g(x+k[0]*e,y+k[1]*e,z+k[2]*e)+g(x-k[0]*e,y-k[1]*e,z-k[2]*e);return clamp((s(t1)+s(t2)-4*g(x,y,z))/e*1.1,-1,1)};ctx.cv=cur(.006);ctx.cw=cur(.022);
     let ao=0,k=1,sum=0;for(const e of [.012,.03,.065,.12,.2]){const d=Math.min(scene(x+r[0]*e,y+r[1]*e,z+r[2]*e,near),g(x+r[0]*e,y+r[1]*e,z+r[2]*e));ao+=k*clamp((e-d)/e,0,1.6);sum+=k;k*=.72}ctx.ao=clamp(1-ao/sum*1.05);ctx.n=r;
     out.metal=0;out.rough=.7;p.mat(x,y,z,ctx,out);
     const A=p.soft?mix(.74,1,ctx.ao):mix(p.dim??.42,1,ctx.ao),top=mix(p.soft?.93:.84,p.soft?1.03:1.07,r[1]*.5+.5)*A;color[o*3]=clamp(out.r*top*(p.soft?1.0:1))*255;color[o*3+1]=clamp(out.g*top*mix(p.soft?.78:.93,1,ctx.ao))*255;color[o*3+2]=clamp(out.b*top*mix(p.soft?.62:.98,1,ctx.ao))*255;
     if(p.marks)p.marks(x,y,z).forEach((v,k)=>marks[k/3|0][o*3+k%3]=clamp(v)*255);orm[o*3]=clamp(mix(.25,1,ctx.ao))*255;orm[o*3+1]=clamp(out.rough,.04,1)*255;orm[o*3+2]=clamp(out.metal)*255;
     const q1=V.cross(e2,n),q0=V.cross(n,e1);let T=V.add(V.mul(q1,s0[0]),V.mul(q0,s1[0])),B=V.add(V.mul(q1,s0[1]),V.mul(q0,s1[1]));const m=1/Math.sqrt(Math.max(V.dot(T,T),V.dot(B,B),1e-20));let nx=V.dot(r,T)*m,ny=-V.dot(r,B)*m,nz=Math.max(.05,V.dot(r,n));const l=Math.hypot(nx,ny,nz);normal[o*3]=(nx/l*.5+.5)*255;normal[o*3+1]=(ny/l*.5+.5)*255;normal[o*3+2]=(nz/l*.5+.5)*255}}}
  return {i}}};
parentPort.on('message',m=>{try{parentPort.postMessage({id:m.id,ok:jobs[m.job](m)})}catch(e){parentPort.postMessage({id:m.id,err:e.stack})}});
