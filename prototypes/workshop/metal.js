// Детали, из которых собраны предметы мастерской: бруски с фасками, болты, шестерёнки, трубы и шланги. Всё нарисовано кодом.
// Деталь — это список пар [имя краски, форма]. Функция assemble складывает детали в предмет, где на каждую краску приходится одна сетка.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// ─── Краски ───
/** Эти краски светятся сами: полумрак их не темнит, и тени они не бросают. */
const GLOWING=['cyan','warm','warmGlass','violet','light'];
/** Пятна ржавчины и патины. Они зависят от места на предмете, а у каждого стоящего в цехе предмета свои. */
const STAINS=`uniform vec3 stain;uniform float much;varying vec3 vSpot;
float grain(vec3 p){p=fract(p*.3183099+.1)*17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float cloud(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 o=vec2(0.,1.);return mix(mix(mix(grain(i),grain(i+o.yxx),f.x),mix(grain(i+o.xyx),grain(i+o.yyx),f.x),f.y),mix(mix(grain(i+o.xxy),grain(i+o.yxy),f.x),mix(grain(i+o.xyy),grain(i+o.yyy),f.x),f.y),f.z);}
`;
const worn=(color,{stain,much,...o})=>{const m=new THREE.MeshStandardMaterial({color,vertexColors:true,roughness:.36,metalness:.5,...o});m.customProgramCacheKey=()=>'worn';
 m.onBeforeCompile=s=>{s.uniforms.stain={value:new THREE.Color(stain)};s.uniforms.much={value:much};
  s.vertexShader='varying vec3 vSpot;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSpot=position;\n#ifdef USE_INSTANCING\nvSpot+=instanceMatrix[3].xyz*1.37;\n#endif');
  s.fragmentShader=STAINS+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat fine=cloud(vSpot*70.),blot=cloud(vSpot*9.)*.5+cloud(vSpot*24.)*.32+fine*.18,edge=.66-much*.3,spots=.5*smoothstep(edge-.12,edge+.1,blot)+.32*smoothstep(edge+.05,edge+.11,cloud(vSpot*17.+3.)*.45+cloud(vSpot*41.)*.4+fine*.15);diffuseColor.rgb=mix(diffuseColor.rgb*(.72+.5*cloud(vSpot*5.)),stain*vColor.rgb,spots);')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.8,spots);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-.5*spots;')};return m};
/** Светящаяся трубка: в середине она почти белая, а к краям темнеет. */
export const shining=(edge,core)=>{const m=new THREE.MeshStandardMaterial({color:'#02131f',vertexColors:true,roughness:.15,metalness:0,emissive:'#ffffff'});m.customProgramCacheKey=()=>'shining';
 m.onBeforeCompile=s=>{s.uniforms.edge={value:new THREE.Color(edge)};s.uniforms.core={value:new THREE.Color(core)};s.fragmentShader='uniform vec3 edge,core;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','float facing=saturate(dot(normal,normalize(vViewPosition)));totalEmissiveRadiance=mix(edge,core,smoothstep(.6,1.,facing))*vColor.rgb*(.5+.5*facing);')};return m};
/** Цветное стекло сигнальной лампы, которая не горит. */
const gem=color=>new THREE.MeshStandardMaterial({color,vertexColors:true,roughness:.12,metalness:.1,emissive:color,emissiveIntensity:.25});
const PAINTS={
 steel:worn('#50413e',{stain:'#7a4722',much:.34}),brass:worn('#aa6a20',{stain:'#4a2c14',much:.4}),bronze:worn('#84501f',{stain:'#3d2a22',much:.46}),copper:worn('#b4562a',{stain:'#5f2f1e',much:.3,roughness:.3}),iron:worn('#7f7d86',{stain:'#4a4446',much:.3,roughness:.3,metalness:.6}),
 rubber:worn('#3b3338',{stain:'#2a2428',much:.2,roughness:.5,metalness:.25}),wood:worn('#8a5630',{stain:'#5d3a20',much:.4,roughness:.7,metalness:0}),paper:worn('#d3ae6e',{stain:'#a67c42',much:.3,roughness:.9,metalness:0,side:THREE.DoubleSide}),red:worn('#c8321f',{stain:'#8e2417',much:.2,metalness:0}),
 ruby:gem('#a3170d'),emerald:gem('#0f7d3c'),cyan:shining('#01315f','#17b6ff'),warm:shining('#e06400','#ffc42e'),light:new THREE.MeshBasicMaterial({color:'#ff9a3c',vertexColors:true,transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false}),violet:shining('#35108a','#b57bff'),cyanPaint:worn('#1f8fb8',{stain:'#125a78',much:.2,metalness:0}),glass:new THREE.MeshStandardMaterial({color:'#9fe8ff',vertexColors:true,transparent:true,opacity:.2,roughness:.08,metalness:.1,depthWrite:false}),
 warmGlass:new THREE.MeshStandardMaterial({color:'#ffb02e',vertexColors:true,transparent:true,opacity:.7,roughness:.1,metalness:0,emissive:'#ff6200',emissiveIntensity:1.3,depthWrite:false})};

// ─── Формы ───
const Y=new THREE.Vector3(0,1,0),v3=a=>new THREE.Vector3(...a);
/** Собирает форму из многоугольников [точки, яркость, нормали]. Без нормалей грань плоская. */
export const solid=faces=>{const at=[],up=[],tone=[];for(const [p,k,ns] of faces){const n=ns||Array(p.length).fill(p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize());for(let i=2;i<p.length;i++)for(const j of [0,i-1,i]){at.push(...p[j]);up.push(...n[j]);tone.push(k,k,k)}}
 const g=new THREE.BufferGeometry();for(const [name,a] of [['position',at],['normal',up],['color',tone]])g.setAttribute(name,new THREE.Float32BufferAttribute(a,3));return g};
const S=[1,-1],facing=p=>{const c=p.reduce((a,q)=>a.add(q),new THREE.Vector3()),n=p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));return n.dot(c)<0?[...p].reverse():p};
/** Брусок с фасками. Фаски ярче граней, потому что на рисунках рёбра металла стёрты до блеска. flare расширяет брусок книзу. */
export const block=(paint,[w,h,d],[x,y,z],{bevel=.009,tone=1,edge=2.7,flare=0}={})=>{const H=[w/2,h/2,d/2],b=Math.min(bevel,...H.map(q=>q*.9)),p=(s,axis)=>{const v=s.map((k,i)=>k*(H[i]-(i===axis?0:b))),f=1+flare*(.5-v[1]/h);return v3([v[0]*f,v[1],v[2]*f])},faces=[];
 for(const i of [0,1,2]){const j=(i+1)%3,k=(i+2)%3,s=(a,b,c)=>{const v=[];v[i]=a;v[j]=b;v[k]=c;return v};
  for(const a of S){faces.push([facing([[1,1],[1,-1],[-1,-1],[-1,1]].map(([b,c])=>p(s(a,b,c),i))),tone]);for(const c of S)faces.push([facing([p(s(a,c,1),i),p(s(a,c,-1),i),p(s(a,c,-1),j),p(s(a,c,1),j)]),tone*edge])}}
 for(const a of S)for(const c of S)for(const e of S)faces.push([facing([0,1,2].map(i=>p([a,c,e],i))),tone*edge*1.15]);
 return [[paint,solid(faces).translate(x,y,z)]]};
/** Точёная деталь вокруг оси Y. profile — точки [радиус, высота] снизу вверх. Короткие скошенные участки ярче, как фаски у бруска. */
export const turned=(paint,profile,{n=12,tone=1,edge=2.4}={})=>{const faces=[],ring=Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2;return [Math.sin(a),Math.cos(a)]});
 profile.slice(1).forEach(([r1,y1],i)=>{const [r0,y0]=profile[i],dr=r1-r0,dy=y1-y0,l=Math.hypot(dr,dy)||1,k=tone*(Math.abs(dr)>1e-4&&Math.abs(dy)>1e-4&&l<.03?edge:1);for(let q=0;q<n;q++){const [a,b]=[ring[q],ring[q+1]],pt=(c,r,y)=>v3([c[0]*r,y,c[1]*r]),no=c=>v3([c[0]*dy/l,-dr/l,c[1]*dy/l]),face=[pt(a,r0,y0),pt(b,r0,y0),pt(b,r1,y1),pt(a,r1,y1)],ns=[no(a),no(b),no(b),no(a)];
  if(r0<1e-5)faces.push([[face[0],face[2],face[3]],k,[ns[0],ns[2],ns[3]]]);else if(r1<1e-5)faces.push([face.slice(0,3),k,ns.slice(0,3)]);else faces.push([face,k,ns])}});return [[paint,solid(faces)]]};
/** Кольцо или валик с фасками: радиус r, высота h. */
export const collar=(paint,r,h,{b=.008,...o}={})=>turned(paint,[[0,-h/2],[r-b,-h/2],[r,-h/2+b],[r,h/2-b],[r-b,h/2],[0,h/2]],o);
// ─── Как поставить деталь ───
export const put=(part,x=0,y=0,z=0)=>(part.forEach(([,g])=>g.translate(x,y,z)),part);
export const turn=(part,x=0,y=0,z=0)=>(part.forEach(([,g])=>{if(x)g.rotateX(x);if(y)g.rotateY(y);if(z)g.rotateZ(z)}),part);
/** Поворачивает деталь, у которой верх смотрит по Y, в сторону side и ставит в точку at. */
const SIDE={x:[0,0,-Math.PI/2],'-x':[0,0,Math.PI/2],y:[],'-y':[Math.PI],z:[Math.PI/2],'-z':[-Math.PI/2]};
export const face=(part,side,at=[0,0,0])=>put(turn(part,...SIDE[side]),...at);
/** Стержень от точки a до точки b. offset сдвигает его вбок. */
export const link=(paint,a,b,r,offset=[0,0,0],o)=>{const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d);return put(turn(put(collar(paint,r,l,o),0,l/2,0),Math.acos(d[1]/l),Math.atan2(d[0],d[2])),...a.map((v,i)=>v+offset[i]))};
/** Болт с тёмным ободком: на рисунках детали обведены. */
export const bolt=(paint,r,at,side='y',{n=8,tone=1.25}={})=>face([...turned(paint,[[r*1.32,.0015],[0,.0015]],{n:Math.max(n,10),tone:.07}),...turned(paint,[[r,0],[r*.94,r*.3],[r*.66,r*.56],[0,r*.7]],{n,tone,edge:1.25})],side,at);
/** Вырезает деталь по контуру, лицом к Z, середина толщины в нуле. Фаски яркие, а торцы тёмные. */
const cutOut=(shape,depth,bevel)=>{const g=new THREE.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:1,curveSegments:5}).translate(0,0,bevel-depth/2),n=g.attributes.normal,tone=Array.from({length:n.count},(_,i)=>{const z=Math.abs(n.getZ(i));return z>.98?1:z>.1?2.5:.7});g.deleteAttribute('uv');g.setAttribute('color',new THREE.Float32BufferAttribute(tone.flatMap(k=>[k,k,k]),3));return g};
/** Шестерёнка лицом к Z: обод с зубьями, спицы и втулка. */
export const gear=(paint,r,{teeth=12,depth=.05,spokes=5}={})=>{const s=new THREE.Shape(),pt=(a,q)=>[Math.cos(a)*q,Math.sin(a)*q],step=Math.PI*2/teeth;
 for(let i=0;i<teeth;i++)for(const [f,q] of [[-.3,.8],[-.2,1],[.2,1],[.3,.8]])s[i||q!==.8||f>0?'lineTo':'moveTo'](...pt((i+f)*step,r*q));s.closePath();
 if(spokes)for(let i=0;i<spokes;i++){const h=new THREE.Path(),a=i*Math.PI*2/spokes,w=Math.PI/spokes,seg=4,arc=(q,gap,back)=>Array.from({length:seg+1},(_,k)=>pt(a+(back?-1:1)*(w-gap)*(k/seg*2-1),q));const points=[...arc(r*.62,.16),...arc(r*.34,.27,true)];points.forEach((p,k)=>h[k?'lineTo':'moveTo'](...p));h.closePath();s.holes.push(h)}
 return [[paint,cutOut(s,depth,.006)],...face(collar(paint,r*.3,depth+.03,{n:14}),'z'),...face(collar(paint,r*.17,depth+.055,{n:10,tone:.75}),'z'),...bolt(paint,r*.1,[0,0,depth/2+.0275],'z')]};
/** Кольца вокруг кривой. radius(t) и tone(t) задают толщину и яркость, stops — доли длины, на которых стоят кольца. */
const along=(paint,curve,stops,radius,tone,n)=>{const up=v3([.31,.95,.07]).normalize(),ring=t=>{const c=curve.getPointAt(t),d=curve.getTangentAt(t),a=up.clone().cross(d).normalize(),b=d.clone().cross(a);return Array.from({length:n+1},(_,i)=>{const w=i/n*Math.PI*2,o=a.clone().multiplyScalar(Math.cos(w)).addScaledVector(b,Math.sin(w));return [c.clone().addScaledVector(o,radius(t)),o]})},rings=stops.map(ring);
 return [[paint,solid(rings.slice(1).flatMap((r1,i)=>{const r0=rings[i],k=tone((stops[i]+stops[i+1])/2);return Array.from({length:n},(_,q)=>{const f=[r0[q],r0[q+1],r1[q+1],r1[q]];return [f.map(p=>p[0]),k,f.map(p=>p[1])]})}))]]};
/** Гофрированный шланг через точки. glow — участок [от, до] в долях длины, где шланг светится. */
export const hose=(points,{r=.032,rib=.038,n=7,glow}={})=>{const c=new THREE.CatmullRomCurve3(points.map(v3)),count=Math.max(4,Math.round(c.getLength()/rib)),lit=t=>glow&&t>glow[0]&&t<glow[1],stops=Array.from({length:count},(_,i)=>[.0,.16,.84].map(f=>(i+f)/count)).flat().concat(1),thick=t=>{const f=(t*count+1e-6)%1;return f<.1||f>.95?r*.82:r},ribs=(list,paint,tone)=>list.length>1?along(paint,c,list,thick,tone,n):[];
 const at=k=>Math.round(k*count)*3,cut=glow?[at(glow[0]),at(glow[1])]:null,tone=t=>{const f=t*count%1;return f<.16||f>.84?.45:1.5};
 if(!cut)return ribs(stops,'rubber',tone);
 return [...ribs(stops.slice(0,cut[0]+1),'rubber',tone),...along('cyan',c,stops.slice(cut[0],cut[1]+1),()=>r*.86,()=>.9,n),...ribs(stops.slice(cut[1]),'rubber',tone),...cut.flatMap(i=>ringAt('brass',c,stops[i],r*1.28,.03))]};
/** Кольцо, надетое на кривую в точке t. */
const ringAt=(paint,c,t,r,h)=>{const q=new THREE.Quaternion().setFromUnitVectors(Y,c.getTangentAt(t)),part=collar(paint,r,h,{n:10}),p=c.getPointAt(t);part.forEach(([,g])=>g.applyQuaternion(q).translate(p.x,p.y,p.z));return part};
/** Гладкая труба с закруглёнными поворотами: на каждом прямом участке у поворота надето кольцо. */
export const pipe=(paint,points,{r=.035,bend=.08,n=10,rings='brass'}={})=>{const p=points.map(v3),path=new THREE.CurvePath();let from=p[0];const joints=[];
 p.slice(1).forEach((q,i)=>{const next=p[i+2];if(!next){path.add(new THREE.LineCurve3(from,q));return}const a=q.clone().addScaledVector(p[i].clone().sub(q).normalize(),bend),b=q.clone().addScaledVector(next.clone().sub(q).normalize(),bend);path.add(new THREE.LineCurve3(from,a));path.add(new THREE.QuadraticBezierCurve3(a,q,b));joints.push([a,q.clone().sub(p[i])],[b,next.clone().sub(q)]);from=b});
 const total=path.getLength();let done=0;const stops=[0];for(const c of path.curves){const l=c.getLength(),k=c.isLineCurve3?1:5;for(let i=1;i<=k;i++)stops.push(Math.min(1,(done+l*i/k)/total));done+=l}
 const tidy=stops.filter((t,i)=>!i||t-stops[i-1]>1e-4),put1=(at,dir)=>{const part=collar(rings,r*1.32,.034,{n}),q=new THREE.Quaternion().setFromUnitVectors(Y,dir.clone().normalize());part.forEach(([,g])=>g.applyQuaternion(q).translate(at.x,at.y,at.z));return part};
 return [...along(paint,path,tidy,()=>r,()=>1.1,n),...(rings?joints.flatMap(([at,d])=>put1(at,d)):[])]};
/** Колесо с ободом и спицами, лежит плашмя: вентиль, маховик. */
export const wheel=(paint,r,{thick=r*.13,spokes=5,n=18}={})=>[...turned(paint,Array.from({length:9},(_,i)=>{const a=-i/4*Math.PI;return [r+Math.cos(a)*thick,-Math.sin(a)*thick]}),{n,edge:1}),...Array.from({length:spokes},(_,i)=>turn(face(collar(paint,thick*.6,r,{n:6,b:.002}),'x',[r/2,0,0]),0,i*Math.PI*2/spokes)).flat(),...collar(paint,r*.26,thick*2.6),...bolt(paint,r*.13,[0,thick*1.3,0])];
/** Плоская деталь по контуру, лежит лицом вверх. Отверстие — круг [x, y, радиус] или контур из точек. */
export const sheet=(paint,outline,depth,holes=[])=>{const s=new THREE.Shape(outline.map(p=>new THREE.Vector2(...p)));s.holes=holes.map(h=>h[0].length?new THREE.Path(h.map(p=>new THREE.Vector2(...p))):new THREE.Path().absarc(...h,0,Math.PI*2,true));return [[paint,cutOut(s,depth,.004).rotateX(-Math.PI/2).translate(0,depth/2,0)]]};
/** Пятно света на столе: в середине яркое, к краю гаснет. */
export const pool=r=>{const g=new THREE.RingGeometry(0,r,28,5).rotateX(-Math.PI/2).toNonIndexed(),p=g.attributes.position;g.deleteAttribute('uv');g.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:p.count},(_,i)=>{const k=(1-Math.min(1,Math.hypot(p.getX(i),p.getZ(i))/r))**1.5;return [k,k,k]}).flat(),3));return [['light',g]]};
// ─── Рисунки ───
/** Краска с рисунком: draw рисует на холсте w на h. Прозрачные места рисунка вырезаны. glow говорит, как ярко рисунок светится. */
export const picture=(w,h,draw,{glow=0,...o}={})=>()=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;return new THREE.MeshStandardMaterial({map,vertexColors:true,alphaTest:.5,side:THREE.DoubleSide,roughness:.85,metalness:0,...glow&&{emissive:'#ffffff',emissiveMap:map,emissiveIntensity:glow},...o})};
/** Тонкий лист с рисунком или обычной краской. bend(x, z) возвращает место точки листа, который лежит плашмя и занимает w на d. */
export const canvas=(paint,w,d,bend=(x,z)=>[x,0,z],[nx,nz]=[1,1])=>{const g=new THREE.PlaneGeometry(w,d,nx,nz).rotateX(-Math.PI/2),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setXYZ(i,...bend(p.getX(i),p.getZ(i)));g.computeVertexNormals();const q=g.toNonIndexed();if(paint in PAINTS)q.deleteAttribute('uv');q.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count*3).fill(1),3));return [[paint,q]]};
// ─── Сборка ───
/** Складывает детали в предмет. dusk(x,y,z) говорит, сколько света доходит до точки: под крышкой и у пола темнее. pictures добавляет к краскам рисунки, которые нужны только этому предмету. */
export const assemble=(parts,dusk,pictures={})=>{const bins=new Map();for(const [paint,g] of parts){if(!bins.has(paint))bins.set(paint,[]);bins.get(paint).push(g)}
 const made=[...bins].map(([paint,list])=>{const g=mergeGeometries(list);if(dusk&&!GLOWING.includes(paint)){const p=g.attributes.position,c=g.attributes.color;for(let i=0;i<p.count;i++){const k=dusk(p.getX(i),p.getY(i),p.getZ(i));c.setXYZ(i,c.getX(i)*k,c.getY(i)*k,c.getZ(i)*k)}}return [g,PAINTS[paint]??pictures[paint](),paint]});
 return ()=>{const o=new THREE.Group();for(const [g,m,paint] of made){const q=new THREE.Mesh(g,m);q.castShadow=![...GLOWING,'glass'].includes(paint);q.receiveShadow=true;o.add(q)}return o}};
/** Готовый предмет. parts складывает детали один раз, все одинаковые предметы делят их между собой. */
export const item=(parts,dusk,pictures)=>{let built;return ()=>(built??=assemble(parts(),dusk,pictures))()};
