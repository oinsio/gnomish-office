// Светящийся куб задачи по рисункам Gnomish Factory: металлическая оправа с заклёпками, стеклянные стенки с ромбами и свет вокруг. Всё нарисовано кодом.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ConvexGeometry} from 'three/addons/geometries/ConvexGeometry.js';

// ─── Мерки ───
// Куб стоит на полу или столе, его ребро равно .5. Накладки на углах выступают ещё на .015, на это рассчитаны руки гномов.
const HALF=.25,CAP={from:.135,to:.265,cut:.05},BEAM={at:.22,half:.028},WALL={at:.225,half:.2},GEM={w:.086,h:.13,out:.022};
const SIGNS=[1,-1],corners=SIGNS.flatMap(x=>SIGNS.flatMap(y=>SIGNS.map(z=>[x,y,z])));
// ─── Оправа ───
/** Углы тела, которое вырезано плоскостями. Плоскость [a,b,c,d] оставляет точки, где ax+by+cz не больше d. */
const carve=planes=>{const out=[];planes.forEach((p,i)=>planes.slice(i+1).forEach((q,j)=>planes.slice(i+j+2).forEach(r=>{const [P,Q,R]=[p,q,r].map(v=>new THREE.Vector3(...v)),det=P.dot(Q.clone().cross(R));if(Math.abs(det)<1e-6)return;
  const v=Q.clone().cross(R).multiplyScalar(p[3]).add(R.clone().cross(P).multiplyScalar(q[3])).add(P.clone().cross(Q).multiplyScalar(r[3])).divideScalar(det);if(planes.every(([a,b,c,d])=>a*v.x+b*v.y+c*v.z<=d+1e-6))out.push(v)})));return out};
/** Брусок от lo до hi, у которого сняты фаски шириной b. */
const bar=(lo,hi,b)=>[0,1,2].flatMap(i=>{const j=(i+1)%3,side=(k,s)=>{const v=[0,0,0];v[k]=s;return v},reach=(k,s)=>s>0?hi[k]:-lo[k];return SIGNS.flatMap(s=>[[...side(i,s),reach(i,s)],...SIGNS.map(t=>[...side(i,s).map((v,k)=>v+side(j,t)[k]),reach(i,s)+reach(j,t)-b])])});
/** Красит деталь: накладки, балки и заклёпки отличаются яркостью металла, а фаски светлее граней, как потёртые рёбра на рисунках. */
const shade=(g,v,edge=1)=>{const q=g.index?g.toNonIndexed():g,n=q.attributes.normal,flat=i=>Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i)))>.98;q.deleteAttribute('uv');q.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:n.count*3},(_,i)=>flat(i/3|0)?v:v*edge),3));return q};
const lazy=f=>{let v;return()=>v??=f()};
const frame=lazy(()=>{const {from:a,to:b,cut}=CAP,box=bar([a,a,a],[b,b,b],.012),inner=[[-1,-1,0],[0,-1,-1],[-1,0,-1]].map(p=>[...p,-2*a-cut]),cap=carve([...box,...inner,[1,1,1,3*b-.04]]),mid=(a+cut*.35+b)/2;
 const beam=carve(bar([-a-.01,BEAM.at-BEAM.half,BEAM.at-BEAM.half],[a+.01,BEAM.at+BEAM.half,BEAM.at+BEAM.half],.01));
 // Тёмный шов отделяет накладку от балки, а тёмный ободок окружает заклёпку: на рисунках детали обведены.
 const wider=v=>BEAM.at+(v-BEAM.at)*1.05,seam=beam.map(p=>new THREE.Vector3(p.x>0?a+.01:a-.008,wider(p.y),wider(p.z)));
 const rivet=new THREE.SphereGeometry(.0165,10,5,0,Math.PI*2,0,Math.PI/2).scale(1,.7,1),rim=new THREE.CircleGeometry(.0235,12).rotateX(-Math.PI/2).translate(0,.0012,0),spin=[g=>g,g=>g.rotateZ(-Math.PI/2),g=>g.rotateX(Math.PI/2)];
 return mergeGeometries([
  ...corners.map(([x,y,z])=>shade(new ConvexGeometry(cap.map(v=>new THREE.Vector3(v.x*x,v.y*y,v.z*z))),1,2.1)),
  ...SIGNS.flatMap(s=>SIGNS.flatMap(t=>[v=>[v.x,v.y*s,v.z*t],v=>[v.y*s,v.x,v.z*t],v=>[v.y*s,v.z*t,v.x]].flatMap(f=>{const piece=(points,...tone)=>shade(new ConvexGeometry(points.map(p=>new THREE.Vector3(...f(p)))),...tone);return [piece(beam,.62,1.8),...SIGNS.map(e=>piece(seam.map(p=>p.clone().setX(p.x*e)),.08))]}))),
  // На каждой наружной грани накладки сидит заклёпка.
  ...corners.flatMap(c=>[1,0,2].map((axis,i)=>{const at=c.map((s,k)=>s*(k===axis?b:mid)),put=(q,v)=>{const g=q.clone();if(c[axis]<0)g.rotateX(Math.PI);return shade(spin[i](g).translate(...at),v)};return mergeGeometries([put(rivet,1.5),put(rim,.12)])}))]).translate(0,HALF,0)});
// ─── Стенки ───
/** Ставит деталь, нарисованную лицом к зрителю, на все стенки, названные поворотами. */
const around=(g,turns)=>turns.map(([x,y])=>g.clone().rotateX(x).rotateY(y)),SIDES=[0,1,2,3].map(i=>[0,i*Math.PI/2]),TOP=[-Math.PI/2,0],BOTTOM=[Math.PI/2,0];
/** Ромб выступает из стенки четырьмя гранями. Рисунок на нём тот же, что на стенке под ним. */
const gem=()=>{const {w,h,out}=GEM,z=WALL.at,p=[[0,h],[w,0],[0,-h],[-w,0]],g=new THREE.BufferGeometry(),at=[],uv=[];p.forEach((a,i)=>{for(const [x,y,o] of [[0,0,out],[...p[(i+1)%4],0],[...a,0]]){at.push(x,y,z+o);uv.push(.5+x/WALL.half/2,.5+y/WALL.half/2)}});g.setAttribute('position',new THREE.Float32BufferAttribute(at,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g};
const plate=()=>new THREE.PlaneGeometry(WALL.half*2,WALL.half*2).translate(0,0,WALL.at);
const walls=lazy(()=>mergeGeometries([...around(plate().toNonIndexed(),[...SIDES,BOTTOM]),...around(gem(),SIDES)]).translate(0,HALF,0));
const lid=lazy(()=>mergeGeometries([...around(plate().toNonIndexed(),[TOP]),...around(gem(),[TOP])]).translate(0,HALF,0));
/** Номер лежит сверху, где его видно издалека, и повторяется на табличках спереди и сзади. Верхние три четверти картинки отданы крышке, нижняя четверть табличке. */
const labels=lazy(()=>{const part=(g,from,to)=>{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setY(i,from+(to-from)*u.getY(i));return g},top=part(plate(),.25,1).rotateX(-Math.PI/2),tag=part(new THREE.PlaneGeometry(.2,.0667),0,.25).translate(0,-BEAM.at+.004,BEAM.at+BEAM.half+.003);return mergeGeometries([top,...around(tag,[SIDES[0],SIDES[2]])]).translate(0,HALF,0)});
// ─── Рисунок ───
const mix=(a,b,t)=>'#'+new THREE.Color().lerpColors(new THREE.Color().setStyle(a,THREE.LinearSRGBColorSpace),new THREE.Color().setStyle(b,THREE.LinearSRGBColorSpace),t).getHexString(THREE.LinearSRGBColorSpace);
const picture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return new THREE.MeshBasicMaterial({map:t,toneMapped:false})};
const line=(x,points,close)=>{x.beginPath();points.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));if(close)x.closePath()};
/** Тёмное стекло, которое светится из середины, с тонкой рамкой и уголками. Рисует в мерках куба, середина стенки в нуле. */
const glassWall=(x,color,px)=>{const k=px/WALL.half/2,H=WALL.half,light=mix(color,'#ffffff',.55),g=x.createRadialGradient(0,0,0,0,0,H*1.25);x.translate(px/2,px/2);x.scale(k,-k);
 g.addColorStop(0,mix(color,'#ffffff',.15));g.addColorStop(.22,color);g.addColorStop(.5,mix(color,'#0a1040',.42));g.addColorStop(.82,mix(color,'#070a24',.68));g.addColorStop(1,mix(color,'#03040c',.92));x.fillStyle=g;x.fillRect(-H,-H,2*H,2*H);x.strokeStyle='#02030a';x.lineWidth=.022;x.strokeRect(-H+.008,-H+.008,2*H-.016,2*H-.016);
 x.strokeStyle=light;x.shadowColor=color;x.shadowBlur=px*.03;x.lineJoin='round';
 const r=.163,c=.046;x.lineWidth=.0042;line(x,[[r-c,r],[r,r-c],[r,c-r],[r-c,-r],[c-r,-r],[-r,c-r],[-r,r-c],[c-r,r]],true);x.stroke();
 for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]){line(x,[[a*.102,b*.128],[a*.122,b*.14],[a*.14,b*.122],[a*.128,b*.102]]);x.lineWidth=.0055;x.stroke()}
 // Тонкие лучи идут от середины к рамке и заканчиваются точками.
 x.globalAlpha=.55;x.lineWidth=.0026;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){line(x,[[0,0],[a*.19,b*.19]]);x.stroke()}x.globalAlpha=1;x.fillStyle='#ffffff';for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){x.beginPath();x.arc(a*r,b*r,.0045,0,7);x.fill()}};
/** Четыре грани ромба разной яркости, белые рёбра и искра в середине. */
const gemOn=(x,color,px)=>{const {w,h}=GEM,p=[[0,h],[w,0],[0,-h],[-w,0]];x.shadowBlur=px*.13;x.shadowColor=mix(color,'#ffffff',.25);x.fillStyle=color;line(x,p,true);x.fill();x.fill();x.shadowBlur=0;
 [.42,.02,.2,.6].forEach((t,i)=>{x.fillStyle=mix(color,'#ffffff',t);line(x,[[0,0],p[i],p[(i+1)%4]],true);x.fill()});
 x.strokeStyle='#ffffff';x.lineJoin='miter';x.lineWidth=.005;line(x,p,true);x.stroke();x.lineWidth=.003;line(x,[p[0],p[2]]);x.stroke();line(x,[p[1],p[3]]);x.stroke();
 const g=x.createRadialGradient(0,0,0,0,0,.036);g.addColorStop(0,'#ffffffd0');g.addColorStop(1,'#ffffff00');x.fillStyle=g;x.save();line(x,p,true);x.clip();x.fillRect(-w,-h,2*w,2*h);x.restore()};
const once=f=>{const seen={};return c=>seen[c]??=f(c)};
/** Металл оправы подхватывает цвет куба, как на рисунках. */
const metal=once(c=>new THREE.MeshStandardMaterial({color:new THREE.Color('#79839a').lerp(new THREE.Color(c),.36),emissive:c,emissiveIntensity:.075,vertexColors:true,roughness:.32,metalness:.62}));
const shining=once(c=>picture(512,512,x=>{glassWall(x,c,512);gemOn(x,c,512)}));
const number=(c,text)=>picture(256,342,x=>{const FONT='"Yanone Kaffeesatz",sans-serif',write=(y,size)=>{x.font=`700 ${size}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#ffffff';x.shadowColor=c;x.shadowBlur=size*.16;x.fillText(text,128,y,180);x.fillText(text,128,y,180)};x.save();glassWall(x,c,256);x.restore();x.fillStyle=mix(c,'#050818',.62);x.globalAlpha=.7;x.beginPath();x.arc(128,128,74,0,7);x.fill();x.globalAlpha=1;write(134,122);x.shadowBlur=0;x.fillStyle=mix(c,'#050818',.85);x.fillRect(0,256,256,86);x.strokeStyle=mix(c,'#ffffff',.4);x.lineWidth=5;x.strokeRect(4,260,248,78);write(303,82)});
// ─── Свет ───
/** Ореол всегда повёрнут к зрителю и лежит чуть ближе куба, поэтому стол и руки рядом тоже подсвечены. Низ ореола ещё ближе, иначе столешница срезала бы его ровной чертой.
    На светлом полу одно сложение цветов дало бы белое пятно, поэтому ореол ещё и немного закрывает то, что под ним. Он медленно дышит, у соседних кубов вразнобой. */
const halo=once(c=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{tint:{value:new THREE.Color(c)},time:{value:0}},
 vertexShader:'uniform float time;varying vec2 at;varying float breath;void main(){at=position.xy;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=at*.7;p.z+=.42;breath=.9+.1*sin(time*1.7+modelMatrix[3].x*3.+modelMatrix[3].z*2.);gl_Position=projectionMatrix*p;vec4 low=projectionMatrix*vec4(p.xy,p.z+max(0.,-at.y)*.9,1.);gl_Position.z=low.z/low.w*gl_Position.w;}',
 fragmentShader:'uniform vec3 tint;varying vec2 at;varying float breath;void main(){float r=length(at),k=pow(max(0.,1.-r),2.8)*mix(.1,1.,smoothstep(.2,.5,r));gl_FragColor=vec4(tint*k*1.05*breath,k*.7);\n#include <colorspace_fragment>\n}'}));
const disc=lazy(()=>new THREE.CircleGeometry(1,24));
/** Ореол рисуется раньше своего куба, хотя лежит ближе, поэтому сам куб он не засвечивает. Для этого все части куба попадают в очередь прозрачных вещей после ореола. */
const overHalo=m=>(m.transparent=true,m),HALO=1,CUBE=2;
/** Куб задачи с номером. */
export const taskCube=(color,text)=>{const g=new THREE.Group(),add=(geo,m)=>{const o=new THREE.Mesh(geo,overHalo(m));o.renderOrder=CUBE;g.add(o);return o},body=add(frame(),metal(color));body.castShadow=body.receiveShadow=true;add(walls(),shining(color)).castShadow=true;add(labels(),number(color,text));
 const h=add(disc(),halo(color));h.position.y=HALF;h.renderOrder=HALO;h.onBeforeRender=()=>{h.material.uniforms.time.value=performance.now()/1000};g.userData.glow=color;return g};
const plain=once(c=>[metal(c),shining(c)].map(m=>{const q=m.clone();q.transparent=false;return q}));
/** Кубы без номера, которые лежат в сундуке или стоят за стеклом: части для сборки предмета. Место куба — [размер, x, y середины, z]. */
export const spareCubes=(color,...places)=>{const put=g=>places.map(([s,x,y,z])=>g.clone().translate(0,-HALF,0).scale(s/.5,s/.5,s/.5).translate(x,y,z)),full=mergeGeometries([walls(),lid()]),[steel,glass]=plain(color);return [[steel,...put(frame())],[glass,...put(full)]]};
/** Настоящий свет дорог, поэтому ламп несколько на весь цех, и они светят из кубов, ближайших к точке near. Уходя к другому кубу, лампа плавно гаснет. */
export const cubeLamps=(scene,count)=>{const lamps=Array.from({length:count},()=>{const l=new THREE.PointLight('#ffffff',0,2.8,1.6);scene.add(l);return l}),POWER=.8,at=new THREE.Vector3(),owner=new Map();
 return (cubes,near,dt)=>{const far=o=>o.getWorldPosition(at).distanceToSquared(near),best=cubes.map(o=>[far(o),o]).sort((a,b)=>a[0]-b[0]).slice(0,count).map(q=>q[1]);
  for(const l of lamps){let o=owner.get(l);if(!best.includes(o)&&l.intensity<.02){o=best.find(b=>![...owner.values()].includes(b));owner.set(l,o);if(o)l.color.set(o.userData.glow)}
   const on=best.includes(o);l.intensity+=((on?POWER:0)-l.intensity)*Math.min(1,dt*6);if(on){o.getWorldPosition(l.position);l.position.y+=HALF}}}};
