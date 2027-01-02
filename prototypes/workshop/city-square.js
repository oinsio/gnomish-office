// Площадь перед цехом и парк: кадки, скамейки, фонари и светящаяся дорожка от улицы к воротам. Что на них растёт, знает city-green.js.
import * as THREE from 'three';import {heap,ring} from './city-heap.js';import {SKIN,GROUND,air,underLamps,shadow} from './city-light.js';import {site,beside,between,parks} from './city-site.js';import {green,TUBS} from './city-green.js';import {bench,BENCH} from './city-bench.js';import {box} from './robot-props.js';import {PAD} from './drone-pad.js';
const {PI,sin,cos,atan2}=Math,G=GROUND,V=(...a)=>new THREE.Vector3(...a),WHITE='#dfe4e8',DARK='#39434f',LED='#7fdcff';
/** Где заканчивается площадка перед воротами и на какой высоте по z идёт дорожка к ним. */
const arrival=()=>({x:-16.9-site.x,z:3.9+site.door,wide:5,from:-34-site.x});
/** Кадка: белый конус со светом у земли. Дерево в ней стоит выше, чем на газоне. */
const tub=(k,x,z)=>{k.prism(ring(x,z,.95,.95,28),G+.03,G+.09,{color:LED,style:SKIN.light,glow:.8,roof:false});k.prism(ring(x,z,.88,.88,28),G+.09,G+.78,{color:WHITE,roof:false,smooth:true,shape:t=>[1+.2*t]});k.prism(ring(x,z,1.06,1.06,28),G+.78,G+.84,{color:WHITE,smooth:true,roof:'#3a3129'});};
/** Фонарь: тонкая мачта и плечо, у которого снизу светится полоса. Плечо смотрит к середине площади. */
const lamp=(k,x,z)=>{k.prism(ring(x,z,.16,.16,12),G,G+.12,{color:DARK});k.prism(ring(x,z,.055,.055,10),G,G+4.3,{color:DARK,smooth:true});const at=new THREE.Matrix4().makeTranslation(x,G+4.3,z);const s=x>0?-1:1;k.add(box(1.5,.07,.16,.02,[s*.66,0,0]),{color:DARK},at);k.add(box(1.05,.025,.1,.008,[s*.82,-.045,0]),{color:'#ffe2b8',style:SKIN.light,glow:1.1},at)};
/** Места на круглых площадках парка: [x, z] и середина площадки. turns: в каких долях круга, far: как далеко от середины. */
const rounds=(turns,far)=>parks().flatMap(q=>(q.x?[-1,1]:[1]).flatMap(k=>turns.map(t=>{const a=(t+.125)*2*PI;return [k*q.x+cos(a)*far,q.z+sin(a)*far,k*q.x,q.z]})));
/** Фонари парка. Они только рисуют пятна света на земле. */
const GLOWS=()=>rounds([0,.5],4.3).map(([x,z])=>[x,z]);
const LAMPS=()=>[...[[-20.5,.6],[-20.5,7.2],[-27,.6],[-27,7.2],[-33,.6],[-33,7.2],[-9,16.5],[9,16.5],[-9,25],[9,25],[18,5.5],[18,-18.5],[-18,-19]].map(q=>beside(...q)),...[16.5,25].flatMap(z=>between(-9-site.x,9+site.x,16,x=>[x,z+site.z])).filter(([x,z])=>Math.hypot(x,z-PAD.z)>4),...between(-18.5-site.z,5.5+site.z,20,z=>[18+site.x,z])],
/** Скамейки: [x, z, поворот]. Человек на ней смотрит туда, куда она повёрнута. */
BENCHES=()=>[...[[-23.7,.35,0],[-23.7,7.45,PI],[-13.5,17.5,PI/2],[13.5,17.5,-PI/2],[-5,24.7,PI],[5,24.7,PI],[16.6,-3.2,-PI/2],[16.6,-10.5,-PI/2]].map(([x,z,turn])=>[...beside(x,z),turn]),...rounds([.25,.75],4.1).map(([x,z,a,b])=>[x,z,atan2(a-x,b-z)])];
/** Пятна света на земле под фонарями. lamps — где они лежат: [x, z, радиус]. */
export const pools=(spots,color='#ffcf96')=>{const o=new THREE.InstancedMesh(new THREE.PlaneGeometry(2,2).rotateX(-PI/2),new THREE.ShaderMaterial({uniforms:{...air,tone:{value:new THREE.Color(color)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 tone;uniform float lights;varying vec2 p;void main(){float r=length(p);gl_FragColor=vec4(tone*lights*.34*pow(max(1.-r,0.),1.8),1.);}'}),spots.length);spots.forEach(([x,z,r],i)=>o.setMatrixAt(i,new THREE.Matrix4().compose(V(x,G+.02,z),new THREE.Quaternion(),V(r,1,r))));o.frustumCulled=false;return o};
export const square=()=>{const g=new THREE.Group(),k=heap(),lamps=LAMPS(),glows=GLOWS(),benches=BENCHES(),SPOTS=lamps.map(([x,z])=>[x+(x>0?-.8:.8),G+4.15,z]),THINGS=underLamps(SPOTS),LEAF=underLamps(SPOTS,{side:THREE.DoubleSide});for(const q of TUBS())tub(k,...q);for(const b of benches)bench(k,...b);for(const l of [...lamps,...glows])lamp(k,...l);const plants=green(k,LEAF);g.add(plants);
 // Дорожка от улицы к воротам: две светящиеся полосы по краям и чёрточки посередине.
 const {x:X,z:Z,wide:B,from}=arrival(),lit=(x0,z0,x1,z1,w=.06)=>{const y=G+.014,a=x0===x1?w/2:0,b=z0===z1?w/2:0;k.quad([x0-a,y,z1+b],[x1+a,y,z1+b],[x1+a,y,z0-b],[x0-a,y,z0-b],{color:LED,style:SKIN.light,glow:.9})};for(const s of [-1,1])lit(from,Z+s*B/2,X,Z+s*B/2);for(let x=from+1;x<X-.6;x+=1.6)lit(x,Z,x+.7,Z,.08);
 const solid=k.done(),things=new THREE.Mesh(solid,THINGS),dark=new THREE.Mesh(solid,shadow);dark.renderOrder=-1;/** Что мешает пройти по площади и по парку. */
 g.userData.solids=[...plants.userData.solids,...benches.map(([x,z,turn])=>({x,z,w:BENCH.w,d:BENCH.d,turn,top:G+BENCH.top})),...[...lamps,...glows].map(([x,z])=>({x,z,r:.08,top:G+4}))];
 /** На какие скамейки можно сесть: где сидит человек, куда смотрит и куда встаёт. */
 g.userData.seats=benches.map(([x,z,yaw])=>({x,z,y:G,yaw,role:'bench',front:{x:x+sin(yaw)*.85,z:z+cos(yaw)*.85}}));
 g.add(things,dark,pools([...SPOTS.map(([x,,z])=>[x,z,4.6]),...glows.map(([x,z])=>[x+(x>0?-.8:.8),z,4.6])]));return g};
