// Зелень города: деревья, кусты и цветы на площади у цеха и в парке вокруг неё. Возле цеха всё ниже пояса, а деревья парка стоят у его дальнего края, поэтому цех виден целиком с любой стороны.
import * as THREE from 'three';import {heap,rect,ring,cut,dice} from './city-heap.js';import {SKIN,GROUND,foliage,shadow} from './city-light.js';import {site,out,beside,between,parks,spot,bend,PATH} from './city-site.js';
const {PI,sin,cos,sqrt,hypot,abs,round,floor}=Math,G=GROUND,V=(...a)=>new THREE.Vector3(...a),UP=V(0,1,0),BOTH=[-1,1],WHITE='#dfe4e8',LED='#7fdcff',SOIL='#3a3129';
// ─── Растения ───
/** Круглая копна листьев с тёмным ядром, поэтому она не просвечивает. from: точка, от которой копна освещена как часть большой кроны. thick: сколько листьев на единицу площади. */
const tuft=(k,rand,[x,y,z,r],from,thick,leaf=1)=>{k.add(new THREE.IcosahedronGeometry(r*.52,r<.5?1:2),{color:'#26391f',style:SKIN.leaves,mix:.6},new THREE.Matrix4().makeTranslation(x,y,z));const n=round(r*r*thick);for(let i=0;i<n;i++){const u=rand()*2-1,a=rand()*2*PI,q=sqrt(1-u*u),m=V(q*cos(a),u,q*sin(a)),c=V(x,y,z).addScaledVector(m,r*(.68+.42*rand())),side=V(rand()-.5,rand()-.5,rand()-.5).cross(m).normalize(),up=m.clone().cross(side).addScaledVector(m,.5*rand()-.1).normalize(),l=(.07+.055*rand())*leaf,w=l*.62,p=(s,t)=>c.clone().addScaledVector(up,s).addScaledVector(side,t).toArray(),f=m.clone().lerp(c.clone().sub(from).normalize(),.55).add(V(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.5)).normalize();k.leaf(p(-l,0),p(0,w),p(l,0),p(0,-w),f.toArray(),{color:'#ffffff',style:SKIN.leaves,seed:rand()})}};
/** Дерево: ствол с ветками и крона из листьев. */
const tree=seed=>{const k=heap(),rand=dice(seed),bark={color:'#8d7763',mix:0};const limb=(a,b,r0,r1)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),7,1,true).translate(0,d.length()/2,0);k.add(g,bark,new THREE.Matrix4().compose(a,new THREE.Quaternion().setFromUnitVectors(UP,d.normalize()),V(1,1,1)))};
 limb(V(0,0,0),V(.05,2,.03),.13,.09);const tufts=[[.1,4.55,0,.95],[-.35,3.9,.3,1.05]];for(let i=0;i<9;i++){const a=i/9*2*PI*2+rand()*.7,r=.75+rand()*.75,y=2.85+i*.16+rand()*.45;tufts.push([cos(a)*r,y,sin(a)*r,.58+rand()*.34]);limb(V(.05,1.7+rand()*.3,.03),V(cos(a)*r*.8,y-.1,sin(a)*r*.8),.055,.02)}
 for(const q of tufts)tuft(k,rand,q,V(0,3.3,0),560);return k.done()};
/** Куст в половину человеческого роста. */
const shrub=seed=>{const k=heap(),rand=dice(seed);for(let i=0;i<5;i++){const a=i*1.26+rand(),r=i?.3:0;tuft(k,rand,[cos(a)*r,.36+.1*rand()+(i?0:.14),sin(a)*r,.3+.07*rand()],V(0,.2,0),1150,.52)}return k.done()};
/** Травинки у земли под цветами. */
const blades=(k,rand,n,wide,high)=>{for(let i=0;i<n;i++){const a=rand()*2*PI,r=wide*sqrt(rand()),x=cos(a)*r,z=sin(a)*r,h=high*(.6+.5*rand()),t=rand()*PI,w=.022,lean=.1*rand();k.leaf([x-cos(t)*w,0,z-sin(t)*w],[x+cos(a)*lean*.5,h*.5,z+sin(a)*lean*.5],[x+cos(a)*lean,h,z+sin(a)*lean],[x+cos(t)*w,h*.35,z+sin(t)*w],[cos(a)*.3,.9,sin(a)*.3],{color:'#5f8f46',style:SKIN.leaves,seed:rand(),mix:0})}};
/** Пучок ромашек: у каждой шесть лепестков вокруг жёлтой серединки. */
const daisies=seed=>{const k=heap(),rand=dice(seed);blades(k,rand,34,.24,.26);for(let i=0;i<10;i++){const a=i*2.4,r=.25*sqrt((i+.5)/10),h=.24+.14*rand(),o=V(cos(a)*r,h,sin(a)*r),n=V(cos(a)*.35*rand(),1,sin(a)*.35*rand()).normalize(),x=V(1,0,0).cross(n).normalize(),z=n.clone().cross(x),s=.052+.018*rand(),at=(t,d,y=0)=>o.clone().addScaledVector(x,cos(t)*d).addScaledVector(z,sin(t)*d).addScaledVector(n,y).toArray();
  for(let j=0;j<6;j++){const t=j*PI/3+a;k.leaf(at(t,s*.2),at(t-.42,s*.8,.012),at(t,s*1.25,.004),at(t+.42,s*.8,.012),n.toArray(),{color:'#ffffff',style:SKIN.leaves,seed:.25+.2*rand()})}
  k.leaf(at(0,s*.34,.016),at(PI/2,s*.34,.016),at(PI,s*.34,.016),at(-PI/2,s*.34,.016),n.toArray(),{color:'#f2b632',style:SKIN.leaves,seed:.5,mix:0})}return k.done()};
/** Пучок колосков, похожих на лаванду. */
const spikes=seed=>{const k=heap(),rand=dice(seed);blades(k,rand,40,.2,.3);for(let i=0;i<13;i++){const a=i*2.4,r=.2*sqrt((i+.5)/13),h=.3+.16*rand(),x=cos(a)*r*1.3,z=sin(a)*r*1.3;for(let j=0;j<5;j++){const y=h-.15+j*.036,w=.02*(1-j*.13);for(const t of [a,a+PI/2])k.leaf([x-cos(t)*w,y,z-sin(t)*w],[x,y-.022,z],[x+cos(t)*w,y,z+sin(t)*w],[x,y+.034,z],[cos(t+1)*.5,.8,sin(t+1)*.5],{color:'#ffffff',style:SKIN.leaves,seed:.2+.5*rand()})}}return k.done()};
// ─── Где что растёт ───
/** Расцветки клумб. Голубой, белый и фиолетовый повторяют цвета цеха, а тёплые цвета их оживляют. */
const BLOOM={blue:'#4f7fe0',white:'#f5f3ee',violet:'#8a5fd6',sun:'#f4b93a',coral:'#ee7a5c',pink:'#e58ab8'};
/** Деревья на площади: [x, z]. */
const LINDEN=()=>[...[[-28,-15],[-22,-16],[-28.5,-9],[-22.5,-6.5],[-28,-3.2],[-28.5,13.5],[-27.5,19],[-23,25.5],[-29,24.5],[21,-15],[27.5,-14],[21.5,-8],[28.5,-6.5],[22,-.5],[28,1.2],[-7,28.6],[0,29.2],[7,28.2],[14,29]].map(q=>beside(...q)),
 // Когда город раздвинут, на газонах остаются пустые места. Их занимают такие же деревья.
 ...between(-9-site.z,site.door-6.5,6.2,(z,i)=>[-25-site.x+(i%2?3:-3),z]),...between(-.5-site.z,1.2+site.z,6.2,(z,i)=>[24.5+site.x+(i%2?-3:3.4),z]),...BOTH.flatMap(k=>between(0,7+site.x,6.8,(x,i)=>[k*x,28.7+site.z+(i%2?-.6:.5)]))];
/** Кадки с деревьями на плитах площади. */
export const TUBS=()=>[[13.5,13],[13.5,22],[-13.5,21.5],[16,7.4],[-18.4,-2.6],[-15.2,-5.2]].map(q=>beside(...q));
/** Низкие грядки вдоль стен цеха: [x, z, ширина, глубина]. Напротив ворот их нет. */
const RIMS=()=>{const X=9.1+site.x,Z=6.5+site.z,door=3.9+site.door,out=2.3,deep=1.1,row=(from,to)=>{const n=Math.max(1,round((to-from+1.8)/8.2)),w=(to-from+1.8)/n-1.8;return Array.from({length:n},(_,i)=>[from+w/2+i*(w+1.8),w])};return [...BOTH.flatMap(s=>row(-X+1,X-1).map(([x,w])=>[x,s*(Z+out),w,deep])),...row(-Z+1,Z-1).map(([z,w])=>[X+out,z,deep,w]),...[[-Z+1,door-4.5],[door+4.5,Z-1]].filter(([a,b])=>b-a>3).flatMap(([a,b])=>row(a,b)).map(([z,w])=>[-X-out,z,deep,w])]};
/** Круглые клумбы на площади: [x, z, радиус]. */
export const ROUNDS=()=>{const X=9.1+site.x,Z=6.5+site.z;return [...[-1,0,1].map(k=>[k*(X+5.5)/2,Z+10.2,1.9]),...BOTH.map(k=>[k*(X-4)*.55,-Z-11,1.7]),[0,-Z-11,1.9],...[[24.5,-11.2],[-25,-12.2],[-25.4,16.2]].map(([x,z])=>[...beside(x,z),1.6])]};
/** Клумба посередине каждой площадки в парке. */
const HEARTS=()=>parks().flatMap(({x,z})=>(x?BOTH:[1]).map(k=>[k*x,z,2.1]));
/** Ложится ли точка участка парка на дорожку, если отступить от неё на room. */
const onPath=(q,s,t,room)=>abs(t-bend(q,s))<PATH.main+room||abs(s)<PATH.cross+room||hypot(s,t)<PATH.round+room;
/** Что растёт в парке. Вдоль дорожки стоят кусты и цветы, у дальнего от цеха края участка — деревья. */
const PARK=()=>{const rand=dice(6021),trees=[],shrubs=[],flowers=[],tones=Object.values(BLOOM),{x:X,z:Z}=parks()[2];
 for(const q of parks())for(const k of q.x?BOTH:[1]){const L=Math.max(q.w,q.d),W=Math.min(q.w,q.d),put=(list,s,t,...more)=>{const [x,z]=spot(q,s,t);list.push([k*x,z,...more])},inside=(s,t,e)=>abs(s)<L-e&&abs(t)<W-e;
  for(let s=-L+3;s<L-2;s+=2.6)for(const side of BOTH){const t=bend(q,s)+side*(PATH.main+1+1.3*rand()),tone=tones[floor((s+L)/11)*2%tones.length];if(!inside(s,t,1.2)||onPath(q,s,t,.55))continue;if(rand()<.52){put(shrubs,s,t,.85+.45*rand());if(rand()<.6)put(shrubs,s+.75,t+side*.5,.7+.4*rand())}else for(let i=0;i<9;i++){const a=i*2.4,r=.42*sqrt(i);if(!onPath(q,s+cos(a)*r,t+sin(a)*r,.3))put(flowers,s+cos(a)*r,t+sin(a)*r,.95+.3*rand(),tone,side>0)}}
  // Деревья держатся дальше от цеха, чем камера, когда она показывает его целиком.
  for(let s=-L+4;s<L-3;s+=6.4)for(let t=-W+3;t<W-2;t+=6.4){const a=s+(rand()-.5)*2.6,b=t+(rand()-.5)*2.6,[x,z]=spot(q,a,b);if((x>X+4||z>Z+4)&&!onPath(q,a,b,1.1))put(trees,a,b)}}
 return {trees,shrubs,flowers}};
/** Кусты на площади: живые изгороди вдоль улицы и по несколько кустов на газонах: [x, z, размер]. */
const HEDGES=()=>{const rand=dice(88),{x:X,z:Z}=site,line=(x0,z0,x1,z1)=>{const n=round(hypot(x1-x0,z1-z0)/.82);return Array.from({length:n+1},(_,i)=>[x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,.86+.14*rand()])},wall=9.1+X;
 return [...line(30.6+X,-17.5-Z,30.6+X,3.6+Z),...line(-30.7-X,-17.5-Z,-30.7-X,-1.2+site.door-1),...line(-30.7-X,11.8+site.door,-30.7-X,28.4+Z),...line(-13-X*.9,31+Z,16+X*.9,31+Z),...line(-wall+5,-21.1-Z,-4,-21.1-Z),...line(4,-21.1-Z,wall-5,-21.1-Z),...BOTH.flatMap(k=>[...line(k*8.3,20.2+Z,k*(wall-2.8),20.2+Z)])]};
// ─── Посадка ───
/** Низкая грядка: белый борт, земля внутри и полоса света у плит. foot: её след. */
const planter=(k,foot,inner)=>{k.prism(foot,G,G+.3,{color:WHITE,roof:'#eef1f4'});k.prism(inner,G+.28,G+.315,{color:SOIL,roof:SOIL})};
const glow=(k,foot)=>k.prism(foot,G+.02,G+.06,{color:LED,style:SKIN.light,glow:.75,roof:false});
/** Кольца цветов в круглой клумбе: в середине колоски, дальше ромашки двух цветов. */
const wheel=([x,z,r],n)=>{const tones=Object.values(BLOOM),pick=i=>tones[(n*2+i)%tones.length],list=[];for(const [far,tone,tall] of [[0,pick(0),true],[.28,pick(0),true],[.56,pick(1),false],[.84,pick(3),false]]){const m=Math.max(1,round(far*r*2*PI/.44));for(let i=0;i<m;i++){const a=i/m*2*PI;list.push([x+cos(a)*far*r,z+sin(a)*far*r,1.05,tone,tall])}}return list};
/** Грядка у стены: кусты в середине, вокруг них цветы полосами. */
const strip=([x,z,w,d],n)=>{const shrubs=[],flowers=[],tones=Object.values(BLOOM),L=Math.max(w,d),put=(list,s,t,...more)=>list.push([x+(w>d?s:t),z+(w>d?t:s),...more]),m=round(L/2.1);for(let i=0;i<m;i++)put(shrubs,(i+.5)/m*L-L/2,0,.72);for(let s=-L/2+.3;s<=L/2-.25;s+=.4)for(const t of [-.3,0,.3]){const near=abs(((s+L/2)/L*m)%1-.5)*L/m;if(near>(t?.36:.62))put(flowers,s,t,.85,tones[(n+(t?0:2))%tones.length],!t)}return {shrubs,flowers}};
/** Вся зелень. look: краска для того, что растёт на площади, там светят фонари. beds: куча, в которую ложатся борта грядок. */
export const green=(beds,look)=>{const g=new THREE.Group(),rims=RIMS(),rounds=ROUNDS(),hearts=HEARTS(),tubs=TUBS(),yard=LINDEN(),park=PARK(),hedges=HEDGES(),strips=rims.map(strip),low=G+.3;
 for(const [x,z,w,d] of rims){const foot=(e,r)=>cut(rect(x,z,w+e,d+e),r,3);planter(beds,foot(0,.3),foot(-.2,.22));glow(beds,foot(.03,.3))}
 for(const [x,z,r] of [...rounds,...hearts]){planter(beds,ring(x,z,r+.16,r+.16,36),ring(x,z,r,r,36));glow(beds,ring(x,z,r+.18,r+.18,36))}
 /** Сажает растения одного вида. spots: [x, y, z, размер, цвет]. Модели чередуются, чтобы соседи не были одинаковыми. */
 const rand=dice(77),plant=(models,spots,paint,dark)=>models.forEach((geometry,s)=>{const mine=spots.filter((_,i)=>i%models.length===s);if(!mine.length)return;const o=new THREE.InstancedMesh(geometry,paint,mine.length);mine.forEach(([x,y,z,size,tone],i)=>{o.setMatrixAt(i,new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromAxisAngle(UP,rand()*6.3),V(size,size*(.95+.15*rand()),size)));o.setColorAt(i,tone?new THREE.Color(tone):new THREE.Color().setHSL(.27+.05*rand(),.34+.1*rand(),.3+.07*rand()))});o.frustumCulled=false;g.add(o);
  if(dark){const q=new THREE.InstancedMesh(geometry,shadow,mine.length);q.instanceMatrix=o.instanceMatrix;q.renderOrder=-1;q.frustumCulled=false;g.add(q)}});
 const TREES=[tree(31),tree(1217)],SHRUBS=[shrub(5),shrub(907)],DAISIES=[daisies(12),daisies(430)],SPIKES=[spikes(3)],flowers=(list,y,paint)=>{for(const [models,tall] of [[DAISIES,false],[SPIKES,true]])plant(models,list.filter(q=>q[4]===tall).map(([x,z,size,tone])=>[x,y,z,size,tone]),paint)},bushes=(list,y)=>list.map(([x,z,size])=>[x,y,z,size]);
 plant(TREES,[...yard.map(([x,z])=>[x,G,z,.92+.3*rand()]),...tubs.map(([x,z])=>[x,G+.82,z,.62*(.92+.3*rand())])],look,true);plant(TREES,park.trees.map(([x,z])=>[x,G,z,.95+.4*rand()]),foliage,true);
 plant(SHRUBS,[...bushes(hedges,G),...bushes(strips.flatMap(q=>q.shrubs),low)],look,true);plant(SHRUBS,bushes(park.shrubs,G),foliage,true);
 flowers([...strips.flatMap(q=>q.flowers),...rounds.flatMap(wheel)],low,look);flowers(hearts.flatMap(wheel),low,foliage);flowers(park.flowers,G,foliage);
 /** Что мешает пройти: стволы, кадки, кусты и борта грядок. На борт можно шагнуть. */
 g.userData.solids=[...[...yard,...park.trees].map(([x,z])=>({x,z,r:.16,top:G+4})),...tubs.map(([x,z])=>({x,z,r:1.06,top:G+.84})),...[...hedges,...park.shrubs].map(([x,z,size])=>({x,z,r:.36*size,top:G+.8*size})),...rims.map(([x,z,w,d])=>({x,z,w,d,top:G+.31})),...[...rounds,...hearts].map(([x,z,r])=>({x,z,r:r+.16,top:G+.31}))];return g};
