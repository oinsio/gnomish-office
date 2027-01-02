// Земля города: плиты площади, газоны и парк, улицы с тротуарами и переходами, полотно мостов и река.
import * as THREE from 'three';import {SKY,GROUND,air,outdoor} from './city-light.js';import {SHORE} from './city-houses.js';import {site,streets,river,bridges,parks,PATH,LANE,CORNER,BANK_RAIL} from './city-site.js';import {railing} from './city-bridges.js';import {heap,rect} from './city-heap.js';
/** Газоны на площади: [x, z, половина ширины, половина глубины]. Деревья, цветы и скамейки ставим по ним же. */
export const lawns=()=>{const {x,z,door}=site,strip=(at,half,from,to)=>[at,(from+to)/2,half,(to-from)/2],wall=9.1+x;return [strip(-25-x,6.6,-18.5-z,door-.5),strip(-25-x,6.6,10.5+door,29.5+z),strip(24.5+x,7,-18.5-z,4.5+z),[3,28.6+z,15+x,3],[0,-17.5-z,wall-4,4.2],...[-1,1].map(k=>[k*(wall+5.5)/2,16.7+z,(wall-9.5)/2,4.2])]};
const f=x=>x.toFixed(2),F=x=>x.toFixed(5);
const ground=()=>{const {x:[A,B,D],z:[FRONT,...rows],quay}=streets(),water=river(),bridge=bridges(),g=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),m=new THREE.ShaderMaterial({uniforms:air,vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`${SKY}varying vec3 w;
 float slab(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
 float seam(vec2 p,vec2 s,float t,float e){vec2 a=abs(fract(p/s)-.5)*s,b=s*.5-a;return smoothstep(t,t+e,min(b.x,b.y));}
 /** Расстояние со знаком до ближайшей из трёх улиц. */
 float nearest(float v,vec3 at){vec3 q=v-at,a=abs(q);return a.x<min(a.y,a.z)?q.x:a.y<a.z?q.y:q.z;}
 /** Участок парка: газон, через который идут две дорожки, а посередине круглая площадка. size: половины сторон, go: размах и частота волны. */
 float park(vec2 a,vec2 size,vec2 go){vec2 q=size.y>size.x?a.yx:a;float k=go.x*go.y*cos(q.x*go.y),main=abs(q.y-go.x*sin(q.x*go.y))/sqrt(1.+k*k);return max(slab(a,size,4.),max(max(${f(PATH.main)}-main,${f(PATH.cross)}-abs(q.x)),${f(PATH.round)}-length(a)));}
 void main(){vec2 p=w.xz;float e=max(length(fwidth(p)),.004),ax=abs(p.x);bool town=p.y>${f(quay)},square=town&&ax<${f(A-5)}&&p.y<${f(FRONT-5)};
 // across и along: далеко ли до середины ближайшей улицы, идущей от реки и вдоль реки. За реку идут только улицы с мостами.
 float across=abs(ax-${f(B)}),along=abs(p.y-(${f(quay)})),turn=town?${f(CORNER.street)}:${f(CORNER.quay)};if(town){across=min(across,min(abs(ax-${f(A)}),abs(ax-${f(D)})));along=min(along,min(abs(p.y-${f(FRONT)}),min(abs(p.y-${f(rows[0])}),abs(p.y-${f(rows[1])}))));}
 float corner=${f(LANE)}+turn,d=max(across,along)<corner?corner-length(corner-vec2(across,along)):min(across,along);
 float near=exp(-length(w-cameraPosition)*.012),grain=soft(p*.35)*.6+soft(p*1.7)*.4;
 // Плиты: крупные на площади, мелкие на тротуарах.
 vec2 big=vec2(2.4,1.2),q=p;q.x+=mod(floor(p.y/big.y),2.)*1.2;vec3 plate=vec3(.27,.295,.33)*(.9+.14*h(floor(q/big)))*(.92+.14*grain)*mix(1.,mix(.62,1.,seam(q,big,.012,e)),near);
 vec3 walk=vec3(.24,.265,.3)*mix(1.,mix(.72,1.,seam(p,vec2(1.2),.012,e)),near),road=vec3(.105,.115,.13)*(.9+.2*grain),c=square&&d>5.?plate:walk*.92;
 // Газоны на площади и вокруг домов.
 float lawn=9.;${lawns().map(l=>`lawn=min(lawn,slab(p-vec2(${f(l[0])},${f(l[1])}),vec2(${f(l[2])},${f(l[3])}),2.));`).join('')}
 if(!square&&town){${parks().map(q=>`lawn=min(lawn,park(vec2(ax,p.y)-vec2(${f(q.x)},${f(q.z)}),vec2(${f(q.w)},${f(q.d)}),vec2(${f(q.amp)},${F(q.wave)})));`).join('')}}
 vec3 grass=vec3(.13,.24,.1)*(.75+.5*soft(p*3.1))*(.85+.3*soft(p*19.));c=mix(c,grass,smoothstep(e,-e,lawn));c=mix(c,vec3(.2,.22,.25),smoothstep(.1+e,.1,abs(lawn-.06)));
 c=mix(c,walk,step(d,5.)*step(0.,d));c=mix(c,vec3(.5,.53,.57),smoothstep(.1+e,.1,abs(d-${f(LANE)}))*near);c=mix(c,road,smoothstep(e,-e,d-${f(LANE)}));
 // Разметка: середина улицы, край полосы, переходы и стоп-линии. Переход лежит поперёк каждой улицы перед перекрёстком, а у реки — в начале моста.
 // У всей ширины улицы мерки одни и те же, поэтому переход идёт прямо от бордюра до бордюра. side: сколько до середины своей улицы, far_: сколько до середины поперечной.
 bool deck=p.y<${f(quay-LANE)};vec2 off=vec2(deck?ax-${f(B)}:nearest(ax,vec3(${f(A)},${f(B)},${f(D)})),p.y-(${f(quay)}));off.x*=sign(p.x);if(!deck){float q=nearest(p.y,vec3(${f(FRONT)},${f(rows[0])},${f(rows[1])}));if(abs(q)<abs(off.y))off.y=q;}
 bool north=abs(off.x)<abs(off.y);float side=north?off.x:off.y,middle=abs(side),far_=max(abs(off.x),abs(off.y)),shut=deck?${f(LANE+CORNER.quay+.1)}:${f(LANE+CORNER.street+.5)},zebra=step(middle,3.1)*step(shut,far_)*step(far_,shut+2.4);
 // Стоп-линия пересекает только ту полосу, по которой машины подъезжают к перекрёстку. Линия посередине начинается за ней.
 float comes=step(0.,off.x*off.y*(north?1.:-1.)),stop=comes*step(.05,middle)*step(middle,3.1)*step(shut+3.1,far_)*step(far_,shut+3.45);
 float line=smoothstep(.05+e,.05,middle)*.55*step(shut+3.95,far_)+smoothstep(.04+e,.04,abs(d-3.2))*.35*(1.-zebra)+max(zebra*smoothstep(-e,e,abs(fract(side/.9)-.5)*.9-.225),stop*.8)*.9;c=mix(c,vec3(.62,.66,.7),line*near);
 vec3 o=c*(beam*from.y*sunny+above);vec3 E=normalize(w-cameraPosition);float wet=.035+.5*pow(1.-max(-E.y,0.),5.);o=mix(o,skyAt(reflect(E,normalize(vec3(.02*(grain-.5),1.,.0)))),wet*(square?.75:.35)*step(0.,lawn));
 o+=vec3(.3,.75,1.)*lights*near*(smoothstep(.05+e,.05,abs(d-3.2))*.5+smoothstep(.045+e,.045,abs(lawn-.06))*.55);
 gl_FragColor=vec4(misty(o,w),1.);}`}),o=new THREE.Group();
 // Полотно мостов рисует та же краска, поэтому дорога, тротуары и разметка переходят на мост без шва.
 for(const [x,wide,z0,z1] of [[0,960,water.near,470],[0,960,-500,water.far],...[-1,1].map(k=>[k*bridge.x,2*bridge.half,water.far,water.near])]){const q=new THREE.Mesh(g,m);q.scale.set(wide,1,z1-z0);q.position.set(x,GROUND,(z0+z1)/2);o.add(q)}return o};
/** Река. Она отражает небо, а у дальнего берега ещё и дома: их высоту по ширине берега даёт heights. */
const water=heights=>{const RIVER=river(),map=new THREE.DataTexture(Uint8Array.from(heights,v=>Math.min(255,v*4)),heights.length,1,THREE.RedFormat);map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;const o=new THREE.Mesh(new THREE.PlaneGeometry(960,RIVER.near-RIVER.far).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:{...air,bank:{value:map}},vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`${SKY}uniform sampler2D bank;varying vec3 w;
 void main(){vec3 e=w-cameraPosition;float far=length(e),calm=exp(-far*.009);vec2 p=w.xz;vec2 a=vec2(soft(p*vec2(.5,1.3)+now*vec2(.06,.1)),soft(p*vec2(.5,1.3)+40.-now*vec2(.05,.09)))+.5*vec2(soft(p*vec2(1.7,3.9)-now*.14),soft(p*vec2(1.7,3.9)+17.+now*.12))-.75;
 vec3 E=e/far,N=normalize(vec3(a.x*.035,1.,a.y*.085*(.35+.65*calm))),R=reflect(E,N);R.y=abs(R.y);vec3 c=skyAt(R);
 if(R.z<-.05){float t=(${f(RIVER.far-28)}-w.z)/R.z,x=w.x+R.x*t,y=w.y+R.y*t;float top=texture2D(bank,vec2(x/${f(SHORE.width)}+.5,.5)).r*63.75;float in_=smoothstep(top+1.5,top-1.5,y)*smoothstep(${f(SHORE.width/2)},${f(SHORE.width/2-20)},abs(x));vec3 lamp=mix(vec3(1.,.66,.34),vec3(.5,.8,1.),smoothstep(.35,.65,soft(vec2(x*.31,3.))))*(.1+.8*pow(soft(vec2(x*.52,9.)),2.2))*smoothstep(.75,.25,-E.y);c=mix(c,mix(below,haze,.62)+lamp*lights*(.5+.5*smoothstep(top,0.,y)),in_*.9);}
 float F=.16+.84*pow(1.-max(-E.y,0.),3.);c=mix(mix(vec3(.02,.07,.1),above*.25,.35),c,F);float s=max(dot(R,normalize(sunAt)),0.);c+=glow.rgb*pow(s,140.)*1.1*step(0.,sunAt.y);gl_FragColor=vec4(misty(c,w),1.);}`}));o.position.set(0,RIVER.level,(RIVER.near+RIVER.far)/2);return o};
/** Набережная: стенка у воды, перила и линия света. У мостов перила набережной сходятся с перилами моста в одном столбике, поэтому тротуар остаётся свободным. */
const quays=()=>{const k=heap(),W=450,RIVER=river(),{x:X,rail}=bridges(),spans=w=>[[-w,-X-rail],[-X+rail,X-rail],[X+rail,w]];for(const [z,s] of [[RIVER.near,-1],[RIVER.far,1]]){const a=[-W,RIVER.level-1,z],b=[W,RIVER.level-1,z],c=[W,GROUND,z],d=[-W,GROUND,z];s<0?k.quad(b,a,d,c,{color:'#59626c'}):k.quad(a,b,c,d,{color:'#59626c'});for(const [from,to] of spans(W)){const at=(from+to)/2;k.prism(rect(at,z-s*.3,to-from,.5),GROUND,GROUND+.16,{color:'#7c8690',roof:'#8a949e'});k.prism(rect(at,z-s*.1+s*.17,to-from,.03),GROUND+.02,GROUND+.07,{color:'#6fd8ff',style:6,glow:.7,roof:false})}}
 for(const z of [RIVER.near+BANK_RAIL,RIVER.far-BANK_RAIL])for(const [a,b] of spans(X+rail+60))railing(k,[a,z],[b,z],GROUND+.16);const o=new THREE.Mesh(k.done(),outdoor);o.frustumCulled=false;return o};
export const land=heights=>{const g=new THREE.Group();g.add(ground(),water(heights),quays());return g};
