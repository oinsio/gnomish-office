// Кошечка породы кёрл. Она лепится вместе с остальными котятами, а отличия добавляются здесь: кончики ушей завёрнуты назад, а пушистый хвост раскрывается, когда поднят.
const {sin,cos,min,max,hypot}=Math;
/** Где растёт левое ухо, куда смотрит его раковина и куда тянется кончик, а ещё длина и ширина. По этим же меркам ухо лепит tools/gnomes/kitten.mjs. */
export const EAR_PLACE={at:[.158,.79,.135],face:[.42,.12,1],up:[.36,1,-.02],long:.25,wide:.108};
/** С какой высоты ухо начинает заворачиваться и на какой угол завёрнут кончик. У кёрла ухо выше и шире к верху, tall и broad говорят, во сколько раз. Края заворачиваются раньше середины, поэтому верх у завёрнутого уха круглый: насколько раньше, говорит dome. */
const FOLD={from:.15,angle:2.2,tall:1.3,broad:1.45,dome:9};

const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=v=>{const l=hypot(...v);return v.map(q=>q/l)};
const Z=unit(EAR_PLACE.face),X=unit(cross(EAR_PLACE.up,Z)),Y=cross(Z,X),local=p=>[dot(p,X),dot(p,Y),dot(p,Z)],world=q=>[0,1,2].map(i=>X[i]*q[0]+Y[i]*q[1]+Z[i]*q[2]);
/** Заворачивает уши: точки выше сгиба ложатся на дугу, которая уходит назад. Вместе с точкой поворачивается и направление её поверхности. */
export const foldEars=(THREE,g)=>{const P=g.attributes.position,N=g.attributes.normal,n=P.count,p=new Float32Array(n*3),q=new Float32Array(n*3),{at,long,wide}=EAR_PLACE,r=(long*FOLD.tall-FOLD.from)/FOLD.angle;
 for(let i=0;i<n;i++){const s=P.getX(i)<0?-1:1;let v=[P.getX(i),P.getY(i),P.getZ(i)],m=[N.getX(i),N.getY(i),N.getZ(i)];const [a,b0,c]=local([s*v[0]-at[0],v[1]-at[1],v[2]-at[2]]),b=b0*FOLD.tall,from=max(.02,FOLD.from-FOLD.dome*a*a),over=b-from;
  if(b>0&&Math.abs(a)<wide*1.2&&Math.abs(c)<.1){const t=max(0,over)/r,[ma,mb,mc]=local([s*m[0],m[1],m[2]]),to=world([a*(1+(FOLD.broad-1)*min(1,b/(FOLD.from+r))**2),min(b,from)+(r+max(c,-r*.8))*sin(t),(r+max(c,-r*.8))*cos(t)-r]),dir=world([ma,mb*cos(t)+mc*sin(t),mc*cos(t)-mb*sin(t)]);v=[s*(to[0]+at[0]),to[1]+at[1],to[2]+at[2]];m=[s*dir[0],dir[1],dir[2]]}
  p.set(v,i*3);q.set(m,i*3)}
 const o=new THREE.BufferGeometry();o.setIndex(g.index);for(const k in g.attributes)o.setAttribute(k,g.attributes[k]);o.setAttribute('position',new THREE.BufferAttribute(p,3));o.setAttribute('normal',new THREE.BufferAttribute(q,3));return o};
/** Раскрывает хвост. Пока он лежит, пряди идут вдоль него, а чем круче он поднят, тем сильнее они отгибаются вправо и влево, как листья пальмы. */
export const fanTail=mesh=>{const [low,high]=['Tail_2','Tail_5'].map(n=>mesh.skeleton.bones.find(b=>b.name===n));mesh.onBeforeRender=()=>{const a=low.matrixWorld.elements,b=high.matrixWorld.elements,d=[12,13,14].map(i=>b[i]-a[i]),k=max(0,min(1,(d[1]/hypot(...d)-.1)/.6));mesh.morphTargetInfluences[0]=k*k*(3-2*k)}};
