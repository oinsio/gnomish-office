// Мягкие детали: пухлая ткань, овчина, подушки, стёганые матрасы. Из них собраны лежанки котят в bed.js, мебель в sofa.js и курпешки в mat.js.
import * as THREE from 'three';

const {PI,sin,cos,max,min,hypot}=Math;
export const mix=(a,b,k)=>a+(b-a)*k,smooth=(a,b,v)=>{const t=max(0,min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
/** Случайные числа, которые при каждом запуске одни и те же. */
export const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
/** Плавные вмятины: ткань нигде не бывает совсем ровной. */
export const sag=(a,b,c=0)=>(sin(a*3+1.3+c)*sin(b*2.3+a)+.6*sin(a*7+c*2)*sin(b*5+.7)+.35*sin(a*13+b*9+c))/1.95;

/** Углы двух треугольников, на которые делится клетка поверхности. */
const SQUARE=[[0,0],[1,0],[0,1],[1,0],[1,1],[0,1]],FLIPPED=[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]];
/** Поверхность ткани. point(u, v) возвращает место точки, tone(u, v) её яркость, u и v идут от 0 до 1. Если closed, края по u сшиты. uv говорит, сколько раз по u и v повторяется рисунок ткани. flip(u, v) говорит, какие клетки делить другой диагональю, чтобы косой шов шёл ровно. */
export const soft=(paint,nu,nv,point,tone=()=>1,{closed=true,uv,flip=()=>false}={})=>{const at=[],color=[],map=[],index=[],w=closed?nu:nu+1;for(let j=0;j<=nv;j++)for(let i=0;i<w;i++){at.push(...point(i/nu,j/nv));color.push(...Array(3).fill(tone(i/nu,j/nv)))}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){for(const [p,q] of flip((i+.5)/nu,(j+.5)/nv)?FLIPPED:SQUARE){index.push((j+q)*w+(i+p)%w);if(uv)map.push((i+p)/nu*uv[0],(j+q)/nv*uv[1])}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));g.setIndex(index);g.computeVertexNormals();const q=g.toNonIndexed();if(uv)q.setAttribute('uv',new THREE.Float32BufferAttribute(map,2));return [[paint,q]]};

// ─── Овчина ───
/** Сторона квадрата, на котором один раз помещается рисунок шерсти. */
export const FLEECE=.34;
/** Мягкий ворс из прозрачных слоёв: чем выше слой, тем меньше в нём осталось прядей. long — длина ворса, sewn — у каких краёв по v ворс сходит на нет, at(u, v, место) — место на рисунке шерсти. */
export const fluff=(paint,point,{nu=72,nv=18,long=.05,layers=8,sewn=[1,1],at,tone=()=>1}={})=>{const [[,base]]=soft(paint,nu,nv,point,()=>1,{uv:[1,1]}),P=base.attributes.position,N=base.attributes.normal,M=base.attributes.uv,n=P.count;
 return Array.from({length:layers},(_,k)=>{const t=k/(layers-1),g=base.clone(),p=g.attributes.position,m=g.attributes.uv,c=new Float32Array(n*4);for(let i=0;i<n;i++){const u=M.getX(i),v=M.getY(i),x=P.getX(i),y=P.getY(i),z=P.getZ(i),edge=(sewn[0]?smooth(-.02,.12,v):1)*(sewn[1]?smooth(1.02,.88,v):1),l=long*t*edge*(1+.35*sag(x*9,z*9,y*6)),[s,q]=at(u,v,[x,y,z]),light=tone(u,v)*mix(.5,1.06,t**.8);
  p.setXYZ(i,x+N.getX(i)*l,y+N.getY(i)*l-long*.25*t*t*edge,z+N.getZ(i)*l);m.setXY(i,s+sin(t*3.4)*.045,q+(1-cos(t*3.4))*.045);c.set([light,light,light,.5/max(t,.02)],i*4)}g.setAttribute('color',new THREE.BufferAttribute(c,4));return [paint,g]})};

/** Помпон из овчины. */
export const pompom=(paint,r)=>fluff(paint,(u,v)=>{const a=u*2*PI,b=(v-.5)*PI*.998;return [sin(a)*cos(b)*r,sin(b)*r,cos(a)*cos(b)*r]},{nu:24,nv:14,long:r*.7,layers:10,sewn:[0,0],at:(u,v)=>[u*2,v]});

// ─── Ткани ───
const fabric=(color,o)=>new THREE.MeshPhysicalMaterial({color,vertexColors:true,metalness:0,roughness:1,...o});
/** Ткань с коротким ворсом: по краям она светлее, как бархат. */
export const velvet=(color,o)=>()=>fabric(color,{sheen:.3,sheenRoughness:.6,sheenColor:new THREE.Color(color).lerp(new THREE.Color('#ffe9cf'),.22),...o});
/** Точки, рассыпанные по квадрату n на n клеток. Возвращает для любого места расстояние до ближайшей точки в долях клетки и её случайное число. Рисунок бесшовный. */
const scatter=(n,seed)=>{const r=dice(seed),at=Array.from({length:n*n},()=>[r(),r(),r()]);return (x,y)=>{const i=Math.floor(x*n),j=Math.floor(y*n);let best=9,own=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const [p,q,k]=at[((j+b+n)%n)*n+(i+a+n)%n],l=hypot(i+a+p-x*n,j+b+q-y*n);if(l<best){best=l;own=k}}return [best,own]}};
/** Рисунок шерсти: тонкие волоски собраны в пухлые прядки. Прозрачность хранит высоту волоска, по ней слои ворса отрезают лишнее. */
const curls=()=>{const S=512,lock=scatter(7,11),hair=scatter(52,5),d=new Uint8Array(S*S*4);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const [far,big]=lock(x/S,y/S),[l,k]=hair(x/S,y/S),h=mix(.75,1,big)*(1-.6*smooth(.1,.85,far))*mix(.72,1.05,k)*(1-.4*smooth(.15,.75,l)),i=(y*S+x)*4;d[i]=d[i+1]=d[i+2]=mix(236,255,k)*mix(.9,1,1-far);d[i+3]=255*max(.06,min(1,h))}
 const t=new THREE.DataTexture(d,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t};
/** Сглаживание волосков записывает в картинку прозрачность, и сквозь цех просвечивал бы фон страницы. Поэтому прозрачность картинки шерсть не меняет. */
const OPAQUE={blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
let woolly;
/** Овчина рисуется и с изнанки: на кромке бортика её видно сзади, и иначе сквозь неё просвечивал бы котёнок. */
export const fleece=color=>()=>fabric(color,{side:THREE.DoubleSide,map:woolly??=curls(),alphaTest:.5,alphaToCoverage:true,...OPAQUE,sheen:.3,sheenRoughness:.9,sheenColor:new THREE.Color(color)});
/** Картинка, которая повторяется без швов. draw рисует её на квадрате со стороной size. */
export const drawn=(size,draw)=>{const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
/** Войлок: в нём видны короткие перепутанные волокна. */
export const felt=color=>()=>fabric('#ffffff',{map:drawn(256,(x,s)=>{const r=dice(5),c=new THREE.Color(color),k=new THREE.Color();x.fillStyle=color;x.fillRect(0,0,s,s);for(let i=0;i<2600;i++){k.copy(c).multiplyScalar(mix(.72,1.35,r()));x.strokeStyle='#'+k.getHexString()+'70';x.lineWidth=mix(.6,1.8,r());const a=r()*s,b=r()*s,w=r()*2*PI,l=mix(5,16,r());for(const p of [0,s,-s]){x.beginPath();x.moveTo(a+p,b);x.quadraticCurveTo(a+p+cos(w)*l,b+sin(w)*l,a+p+cos(w+.9)*l*1.4,b+sin(w+.9)*l*1.4);x.stroke()}}}),sheen:.4,sheenRoughness:.8,sheenColor:new THREE.Color(color)});
/** Гладкая доска: волокна идут вдоль рисунка, по X. */
export const timber=color=>()=>fabric('#ffffff',{roughness:.5,map:drawn(512,(x,s)=>{const r=dice(21),c=new THREE.Color(color),k=new THREE.Color();x.fillStyle=color;x.fillRect(0,0,s,s);for(let i=0;i<170;i++){k.copy(c).multiplyScalar(mix(.7,1.22,r()));x.strokeStyle='#'+k.getHexString()+'60';x.lineWidth=mix(1,5,r());const y=r()*s,a=mix(1,7,r()),p=r()*7;x.beginPath();for(let q=0;q<=16;q++)x[q?'lineTo':'moveTo'](q/16*s,y+a*sin(q/16*2*PI+p));x.stroke()}})});
/** Вельвет: мягкая ткань в рубчик. На рисунке восемь рубчиков. */
export const corduroy=color=>()=>fabric(color,{map:drawn(128,(x,s)=>{const w=s/8;for(let i=0;i<8;i++){const g=x.createLinearGradient(i*w,0,(i+1)*w,0);g.addColorStop(0,'#5a5a5a');g.addColorStop(.28,'#e8e8e8');g.addColorStop(.6,'#fff');g.addColorStop(1,'#5a5a5a');x.fillStyle=g;x.fillRect(i*w,0,w+1,s)}const r=dice(7);for(let i=0;i<900;i++){x.fillStyle=r()<.5?'#00000022':'#ffffff22';x.fillRect(r()*s,r()*s,2,mix(2,6,r()))}}),sheen:.5,sheenRoughness:.6,sheenColor:new THREE.Color(color).lerp(new THREE.Color('#ffe9cf'),.2)});
/** Клетчатый плед, как рубашки у гномов. Краски: основа, широкая полоса, узкая полоска. */
export const plaid=(base,wide,thin)=>()=>fabric('#ffffff',{side:THREE.DoubleSide,map:drawn(128,(x,s)=>{x.fillStyle=base;x.fillRect(0,0,s,s);for(const flip of [0,1]){x.save();if(flip){x.translate(s,0);x.rotate(PI/2)}x.fillStyle=wide+'a0';x.fillRect(0,s*.1,s,s*.36);x.fillStyle=thin+'c0';x.fillRect(0,s*.72,s,s*.05);x.restore()}x.globalAlpha=.16;for(let i=0;i<s;i+=2){x.fillStyle=i%4?'#000':'#fff';x.fillRect(0,i,s,1);x.fillRect(i,0,1,s)}}),sheen:.4,sheenRoughness:.8,sheenColor:new THREE.Color(base)});
/** Ткань с нарисованным узором. draw(x, s) рисует на квадрате со стороной s, а поверх ложатся нити. */
export const woven=(draw,o)=>()=>fabric('#ffffff',{map:drawn(1024,(x,s)=>{x.save();draw(x,s);x.restore();const r=dice(9);for(let i=0;i<s;i+=3){x.fillStyle=r()<.6?'#00000020':'#ffffff0c';x.fillRect(i,0,2,s);x.fillStyle=r()<.6?'#0000001a':'#ffffff0a';x.fillRect(0,i,s,2)}}),sheen:.12,sheenRoughness:.6,sheenColor:new THREE.Color('#ffe9cf'),...o});

// ─── Подушки и матрасы ───
/** Место на краю прямоугольника w на d со скруглёнными углами: [x, z, нормаль x, нормаль z]. t идёт от 0 до 1 вокруг. */
export const edge=(w,d,r)=>{const a=w/2-r,b=d/2-r,c=PI/2*r,all=4*(a+b+c),part=[[2*b,l=>[w/2,b-l,1,0]],[c,l=>{const q=l/r;return [a+r*cos(q),-b-r*sin(q),cos(q),-sin(q)]}],[2*a,l=>[a-l,-d/2,0,-1]],[c,l=>{const q=l/r;return [-a-r*sin(q),-b-r*cos(q),-sin(q),-cos(q)]}],[2*b,l=>[-w/2,-b+l,-1,0]],[c,l=>{const q=l/r;return [-a-r*cos(q),b+r*sin(q),-cos(q),sin(q)]}],[2*a,l=>[-a+l,d/2,0,1]],[c,l=>{const q=l/r;return [a+r*sin(q),b+r*cos(q),sin(q),cos(q)]}]];
 return t=>{let l=(t%1+1)%1*all;for(const [len,f] of part){if(l<=len)return f(l);l-=len}return part[7][1](c)}};
/** Мягкий кант вдоль линии. way(t) возвращает [x, y, z, нормаль x, нормаль z]. */
export const cord=(paint,way,{n=96,r=.011,k=6}={})=>soft(paint,k,n,(u,v)=>{const [x,y,z,nx,nz]=way(v),a=-u*2*PI;return [x+nx*cos(a)*r,y+sin(a)*r,z+nz*cos(a)*r]},()=>1);
/** Подушка сиденья [ширина, высота, глубина], середина в начале координат. crown — насколько она выпуклая, round — скругление краёв. */
export const pad=(paint,[w,h,d],{r=.12,round=.05,crown=.03,tone=()=>1}={})=>{const rim=edge(w,d,r),lines=[[-1,0],[-1,1],[-.7,2],[0,3],[.7,2],[1,1],[1,0]];return soft(paint,64,22,(u,v)=>{const [x,z,nx,nz]=rim(u),put=(k,y,cut=0)=>[(x-nx*cut)*k,y,(z-nz*cut)*k];
  if(v<.14)return put(v/.14,-h/2,round);if(v<.55){const t=(v-.14)/.41,a=(t-.5)*PI,s=Math.sign(a)*Math.abs(sin(a))**.8;return put(1,s*h/2+.004*sag(x*7,z*7),round*(1-cos(a)**.5))}const q=(v-.55)/.45;return put(1-q,h/2+crown*(1-(1-q)**2)+.005*sag(x*(1-q)*6,z*(1-q)*6,2)*smooth(0,.3,q),round)},(u,v)=>v<.14?.4:mix(.62,1.03,smooth(.2,.62,v))*tone(u,v))};
/** Кладёт рисунок на деталь со всех сторон одинаково: k и l — сколько раз он повторяется на единице длины поперёк и вдоль. */
export const boxed=(part,k,l=k)=>(part.forEach(([,g])=>{const p=g.attributes.position,m=new Float32Array(p.count*2),at=i=>new THREE.Vector3().fromBufferAttribute(p,i);if(g.attributes.uv)return;for(let i=0;i<p.count;i+=3){const n=at(i+1).sub(at(i)).cross(at(i+2).sub(at(i))),[x,y,z]=[n.x,n.y,n.z].map(Math.abs);for(let j=i;j<i+3;j++){const q=at(j);m.set(x>y&&x>z?[q.z*k+.5,q.y*l]:y>z?[q.x*k+.5,.5-q.z*l]:[q.x*k+.5,q.y*l],j*2)}}g.setAttribute('uv',new THREE.BufferAttribute(m,2))}),part);
/** Подушка с острыми углами, лицом к Z: ширина, высота, толщина. Рисунок ткани повторяется uv раз. */
export const pillow=(paint,w,h,t,{piping,uv=[1,1]}={})=>{const at=(a,b,s)=>{const pull=.09,x=a*(1-pull*(1-b*b)*Math.abs(a)),y=b*(1-pull*(1-a*a)*Math.abs(b)),f=((1-a**4)*(1-b**4))**.55;return [x*w/2,y*h/2,s*(t/2*f+.006*sag(a*3,b*3,s)*f)]},q=k=>sin((k-.5)*PI),side=s=>soft(paint,20,20,(u,v)=>at(s*q(u),q(v),s),(u,v)=>mix(.6,1.04,((1-q(u)**4)*(1-q(v)**4))**.5),{closed:false,uv}),box=[[1,-1],[1,1],[-1,1],[-1,-1]];
 return [...side(1),...side(-1),...(piping?box.flatMap(([a,b],i)=>{const [c,d]=box[(i+1)%4],n=12;return soft(piping,6,n,(u,v)=>{const p=at(mix(a,c,v),mix(b,d,v),0),w=u*2*PI,o=[(a+c)/2,(b+d)/2];return [p[0]+o[0]*cos(w)*.009,p[1]+o[1]*cos(w)*.009,-sin(w)*.009]},()=>1)}):[])]};
/** Стёганое полотно [ширина, длина] лежит на полу лицом вверх. puff(x, z) говорит, насколько ткань пухлая: 0 на стежке, 1 посередине дольки. Рисунок ткани ложится на полотно один раз. */
export const quilt=(paint,[w,l],h,{puff=()=>1,n=[40,80],soften=.055,corner=0,dent=()=>0,tone=()=>1,flip}={})=>{const along=(k,size)=>{const e=soften*1.2/size,t=k*2-1,s=Math.sign(t),a=Math.abs(t);return s*size/2*(a>.86?1-2*e*(1-sin((a-.86)/.14*PI/2)):a/.86*(1-2*e))},off=(x,z)=>[max(0,Math.abs(x)-w/2+corner),max(0,Math.abs(z)-l/2+corner)],rise=(x,z)=>{const e=corner?corner-hypot(...off(x,z)):0,q=min(1,max(0,min(corner&&e<corner?e:9,w/2-Math.abs(x),l/2-Math.abs(z)))/soften);return (1-(1-q)**2)**.5},spot=(u,v)=>{const x=along(u,w),z=along(1-v,l),[a,b]=off(x,z);if(!a||!b)return [x,z];const k=max(a,b)/hypot(a,b);return [Math.sign(x)*(w/2-corner+a*k),Math.sign(z)*(l/2-corner+b*k)]};
 const [[,g]]=soft(paint,n[0],n[1],(u,v)=>{const [x,z]=spot(u,v),r=rise(x,z);return [x,max(.002,h*r*mix(.5,1,puff(x,z))+.004*sag(x*5,z*5)*r-dent(x,z)*r),z]},(u,v)=>{const [x,z]=spot(u,v);return mix(.42,1,rise(x,z))*mix(.55,1.05,puff(x,z))*tone(x,z)},{closed:false,flip}),p=g.attributes.position,m=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){m[i*2]=p.getX(i)/w+.5;m[i*2+1]=.5-p.getZ(i)/l}g.setAttribute('uv',new THREE.BufferAttribute(m,2));return [[paint,g]]};
