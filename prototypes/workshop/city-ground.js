// Земля города: плиты площади, газоны, улицы с тротуарами и река.
import * as THREE from 'three';import {SKY,GROUND,air,outdoor} from './city-light.js';import {SHORE} from './city-houses.js';import {site,streets,river} from './city-site.js';import {heap,rect} from './city-heap.js';
/** Газоны на площади: [x, z, половина ширины, половина глубины]. Деревья и скамейки ставим по ним же. */
export const lawns=()=>{const {x,z,door}=site,along=(at,half,from,to)=>[at,(from+to)/2,half,(to-from)/2];return [along(-25-x,6.6,-18.5-z,door-.5),along(-25-x,6.6,10.5+door,29.5+z),along(24.5+x,7,-18.5-z,4.5+z),[3,28.6+z,15+x,3]]};
const f=x=>x.toFixed(2),LANE='3.6';
const ground=()=>{const {x:[A,B,D],z:[FRONT,...rows],quay}=streets(),water=river(),g=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),m=new THREE.ShaderMaterial({uniforms:air,vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`${SKY}varying vec3 w;
 float slab(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
 float seam(vec2 p,vec2 s,float t,float e){vec2 a=abs(fract(p/s)-.5)*s,b=s*.5-a;return smoothstep(t,t+e,min(b.x,b.y));}
 void main(){vec2 p=w.xz;float e=max(length(fwidth(p)),.004),ax=abs(p.x),ring=slab(p-vec2(0.,${f((FRONT+quay)/2)}),vec2(${f(A)},${f((FRONT-quay)/2)}),7.);
 float d=abs(ring);d=min(d,length(vec2(ax-${f(A)},min(p.y-${f(FRONT)},0.))));d=min(d,length(vec2(min(ax-${f(A)},0.),p.y-${f(FRONT)})));d=min(d,length(vec2(min(ax-${f(A)},0.),p.y-(${f(quay)}))));for(int i=0;i<2;i++){float s=i==0?${f(B)}:${f(D)},q=i==0?${f(rows[0])}:${f(rows[1])};d=min(d,length(vec2(ax-s,min(p.y-(${f(quay)}),0.))));d=min(d,abs(p.y-q));}
 float near=exp(-length(w-cameraPosition)*.012),grain=soft(p*.35)*.6+soft(p*1.7)*.4;
 // Плиты: крупные на площади, мелкие на тротуарах.
 vec2 big=vec2(2.4,1.2),q=p;q.x+=mod(floor(p.y/big.y),2.)*1.2;vec3 plate=vec3(.27,.295,.33)*(.9+.14*h(floor(q/big)))*(.92+.14*grain)*mix(1.,mix(.62,1.,seam(q,big,.012,e)),near);
 vec3 walk=vec3(.24,.265,.3)*mix(1.,mix(.72,1.,seam(p,vec2(1.2),.012,e)),near),road=vec3(.105,.115,.13)*(.9+.2*grain),c=ring<-5.?plate:walk*.92;
 // Газоны на площади и вокруг домов.
 float lawn=9.;${lawns().map(l=>`lawn=min(lawn,slab(p-vec2(${f(l[0])},${f(l[1])}),vec2(${f(l[2])},${f(l[3])}),2.));`).join('')}
 vec3 grass=vec3(.13,.24,.1)*(.75+.5*soft(p*3.1))*(.85+.3*soft(p*19.));c=mix(c,grass,smoothstep(e,-e,lawn));c=mix(c,vec3(.2,.22,.25),smoothstep(.1+e,.1,abs(lawn-.06)));
 c=mix(c,walk,step(d,5.)*step(0.,d));c=mix(c,vec3(.5,.53,.57),smoothstep(.1+e,.1,abs(d-${LANE}))*near);c=mix(c,road,smoothstep(e,-e,d-${LANE}));
 float line=smoothstep(.05+e,.05,d)*.55+smoothstep(.04+e,.04,abs(d-3.2))*.35;c=mix(c,vec3(.62,.66,.7),line*near);
 vec3 o=c*(beam*from.y*sunny+above);vec3 E=normalize(w-cameraPosition);float wet=.035+.5*pow(1.-max(-E.y,0.),5.);o=mix(o,skyAt(reflect(E,normalize(vec3(.02*(grain-.5),1.,.0)))),wet*(ring<-5.&&lawn>0.?.75:.35)*step(0.,lawn+step(ring,-60.)));
 o+=vec3(.3,.75,1.)*lights*near*(smoothstep(.05+e,.05,abs(d-3.2))*.5+smoothstep(.045+e,.045,abs(lawn-.06))*.55);
 // Дальше окраин земля растворяется в дымке, поэтому у неё нет видимого края.
 gl_FragColor=vec4(mix(misty(o,w),haze,smoothstep(250.,400.,length(p-vec2(0.,${f(-32-site.z)})))),1.);}`}),o=new THREE.Group();for(const [z0,z1] of [[water.near,420],[-420,water.far]]){const q=new THREE.Mesh(g,m);q.scale.set(900,1,z1-z0);q.position.set(0,GROUND,(z0+z1)/2);o.add(q)}return o};
/** Река. Она отражает небо, а у дальнего берега ещё и дома: их высоту по ширине берега даёт heights. */
const water=heights=>{const RIVER=river(),map=new THREE.DataTexture(Uint8Array.from(heights,v=>Math.min(255,v*4)),heights.length,1,THREE.RedFormat);map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;const o=new THREE.Mesh(new THREE.PlaneGeometry(900,RIVER.near-RIVER.far).rotateX(-Math.PI/2),new THREE.ShaderMaterial({uniforms:{...air,bank:{value:map}},vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:`${SKY}uniform sampler2D bank;varying vec3 w;
 void main(){vec3 e=w-cameraPosition;float far=length(e),calm=exp(-far*.009);vec2 p=w.xz;vec2 a=vec2(soft(p*vec2(.5,1.3)+now*vec2(.06,.1)),soft(p*vec2(.5,1.3)+40.-now*vec2(.05,.09)))+.5*vec2(soft(p*vec2(1.7,3.9)-now*.14),soft(p*vec2(1.7,3.9)+17.+now*.12))-.75;
 vec3 E=e/far,N=normalize(vec3(a.x*.035,1.,a.y*.085*(.35+.65*calm))),R=reflect(E,N);R.y=abs(R.y);vec3 c=skyAt(R);
 if(R.z<-.05){float t=(${f(RIVER.far-28)}-w.z)/R.z,x=w.x+R.x*t,y=w.y+R.y*t;float top=texture2D(bank,vec2(x/${f(SHORE.width)}+.5,.5)).r*63.75;float in_=smoothstep(top+1.5,top-1.5,y)*smoothstep(${f(SHORE.width/2)},${f(SHORE.width/2-20)},abs(x));vec3 lamp=mix(vec3(1.,.66,.34),vec3(.5,.8,1.),smoothstep(.35,.65,soft(vec2(x*.31,3.))))*(.1+.8*pow(soft(vec2(x*.52,9.)),2.2))*smoothstep(.75,.25,-E.y);c=mix(c,mix(below,haze,.62)+lamp*lights*(.5+.5*smoothstep(top,0.,y)),in_*.9);}
 float F=.16+.84*pow(1.-max(-E.y,0.),3.);c=mix(mix(vec3(.02,.07,.1),above*.25,.35),c,F);float s=max(dot(R,normalize(sunAt)),0.);c+=glow.rgb*pow(s,140.)*1.1*step(0.,sunAt.y);gl_FragColor=vec4(misty(c,w),1.);}`}));o.position.set(0,RIVER.level,(RIVER.near+RIVER.far)/2);return o};
/** Набережная: стенка у воды, перила со стеклом и линия света. */
const quays=()=>{const k=heap(),W=430,RIVER=river(),rail=60+Math.round(site.x/2.5)*2.5;for(const [z,s] of [[RIVER.near,-1],[RIVER.far,1]]){const a=[-W,RIVER.level-1,z],b=[W,RIVER.level-1,z],c=[W,GROUND,z],d=[-W,GROUND,z];s<0?k.quad(b,a,d,c,{color:'#59626c'}):k.quad(a,b,c,d,{color:'#59626c'});k.prism(rect(0,z-s*.3,2*W,.5),GROUND,GROUND+.16,{color:'#7c8690',roof:'#8a949e'});k.prism(rect(0,z-s*.1+s*.17,2*W,.03),GROUND+.02,GROUND+.07,{color:'#6fd8ff',style:6,glow:.7,roof:false})}
 for(let x=-rail;x<=rail;x+=2.5)k.prism(rect(x,RIVER.near+.3,.06,.06),GROUND+.16,GROUND+1.05,{color:'#aeb7c0'});k.prism(rect(0,RIVER.near+.3,2*rail,.08),GROUND+1.05,GROUND+1.11,{color:'#c6ced5',roof:'#d5dce2'});const o=new THREE.Mesh(k.done(),outdoor);o.frustumCulled=false;return o};
export const land=heights=>{const g=new THREE.Group();g.add(ground(),water(heights),quays());return g};
