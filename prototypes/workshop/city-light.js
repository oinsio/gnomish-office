// Свет и воздух города вокруг цеха роботов: небо, дымка и общая краска для всего, что стоит на улице. Час суток меняет только числа отсюда, сами дома при этом не меняются.
import * as THREE from 'three';
const C=()=>({value:new THREE.Color()}),V=(...a)=>({value:new THREE.Vector3(...a)});
/** Общие для города числа. heart — середина города, lights говорит, горят ли огни, sunny — насколько сильно светит солнце, now — сколько секунд прошло, clear — на каком расстоянии от глаз начинается дымка. */
export const air={heart:{value:new THREE.Vector2()},clear:{value:50},haze:C(),sky0:C(),sky1:C(),sky2:C(),cloud0:C(),cloud1:C(),glow:{value:new THREE.Vector4()},sunAt:V(0,1,0),moonAt:V(0,-1,0),from:V(0,1,0),stars:{value:0},lights:{value:0},sunny:{value:1},beam:C(),above:C(),below:C(),now:{value:0}};
/** Небо по направлению взгляда и дымка по расстоянию. Дальше окраин в дымке растворяется всё, поэтому у города нет видимого края. Их читают и само небо, и стекло, и вода, поэтому отражения всегда совпадают с небом. */
export const SKY=`uniform vec3 haze,sky0,sky1,sky2,cloud0,cloud1,sunAt,moonAt,from,beam,above,below;uniform vec4 glow;uniform vec2 heart;uniform float stars,lights,sunny,now,clear;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 skyAt(vec3 v){float y=max(v.y,0.);vec3 c=mix(sky2,sky1,smoothstep(0.,.26,y));c=mix(c,sky0,smoothstep(.18,.85,y));c=mix(haze,c,smoothstep(-.02,.1,v.y));
 vec2 q=v.xz/(y+.16)*vec2(.55,1.25)+now*.0016;float a=soft(q*1.3)*.5+soft(q*2.9+4.)*.28+soft(q*6.3+9.)*.15+soft(q*13.)*.07;a=smoothstep(.5,.78,a)*smoothstep(.03,.2,y);float s=max(dot(v,normalize(sunAt)),0.);c=mix(c,mix(cloud1,cloud0,.45+.55*pow(s,3.)),a*.55);return c+glow.rgb*glow.a*(.26*pow(s,7.)+.45*pow(s,80.));}
vec3 misty(vec3 c,vec3 w){vec3 e=w-cameraPosition;float d=max(length(e)-clear,0.),k=1.-exp(-d*.0032);return mix(c,haze,max(k*mix(1.,.72,smoothstep(0.,60.,w.y)),smoothstep(300.,440.,length(w.xz-heart))));}`;
/** Купол неба. Он всегда дальше всего остального, где бы ни стояла камера. */
export const sky=()=>{const o=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:air,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',fragmentShader:`${SKY}varying vec3 d;
 void main(){vec3 v=normalize(d),c=skyAt(v);float s=max(dot(v,normalize(sunAt)),0.),m=max(dot(v,normalize(moonAt)),0.);c+=vec3(1.,.93,.8)*smoothstep(.9994,.9998,s)*step(0.,sunAt.y)*2.;c+=vec3(.75,.82,1.)*(smoothstep(.9994,.9997,m)*1.1+.12*pow(m,160.))*step(0.,moonAt.y);
 vec2 q=vec2(atan(v.x,v.z)*70.,v.y*95.),f=fract(q)-.5;c+=vec3(.8,.88,1.)*step(.985,h(floor(q)))*smoothstep(.16,.02,length(f))*stars*smoothstep(.1,.4,v.y)*.9;gl_FragColor=vec4(c,1.);}`}));o.frustumCulled=false;o.renderOrder=-2;return o};
// ─── Краска улицы ───
/** Чем отделана поверхность. gloss — лак на машинах, поезде и дронах: в нём отражается небо. cabin — окна вагона: вечером они светятся все одинаково. Окна стены считаются по её клеткам: целая часть координаты называет окно и этаж. */
export const SKIN={plain:0,curtain:1,ribbon:2,fins:3,frame:4,shop:5,light:6,leaves:7,gloss:8,cabin:9};
/** Краска всего, что стоит на улице. Рисунок окон сглажен по размеру точки экрана, поэтому дальние дома не рябят. */
export const outdoor=new THREE.ShaderMaterial({uniforms:air,vertexShader:`attribute vec3 tint;attribute vec4 look;varying vec3 n,w,t;varying vec2 c;varying vec4 k;void main(){mat4 m=modelMatrix;t=tint;
 #ifdef USE_INSTANCING
 m=m*instanceMatrix;
 #endif
 #ifdef USE_INSTANCING_COLOR
 t=mix(t,instanceColor,look.w);
 #endif
 vec4 p=m*vec4(position,1.);w=p.xyz;n=normalize(mat3(m)*normal);c=uv;k=look;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`${SKY}varying vec3 n,w,t;varying vec2 c;varying vec4 k;
 float cover(float x,float a,float b,float s){float l=b-a,p=x-s*.5,q=x+s*.5;return clamp((floor(q)*l+clamp(fract(q)-a,0.,l)-floor(p)*l-clamp(fract(p)-a,0.,l))/s,0.,1.);}
 void main(){vec3 N=normalize(n),E=normalize(w-cameraPosition);int kind=int(k.x+.5);float foot=.62+.38*smoothstep(-.3,5.,w.y),face=max(dot(N,from),0.)*sunny;vec3 day=beam*face+mix(below,above,N.y*.5+.5)*foot;
 #ifdef LAMPS
 vec3 lamps[LAMPS]=vec3[LAMPS](SPOTS);for(int i=0;i<LAMPS;i++){vec3 L=lamps[i]-w;float l=dot(L,L);day+=vec3(1.,.72,.44)*lights*2.1*(.35+.65*max(dot(N,L)/sqrt(l),0.))/(1.+l*.42);}
 #endif
 vec3 o=t*day;
 if(kind==6){o=t*(.35*day+k.z*(.22+1.5*lights));}
 else if(kind==7){float a=mix(k.y,soft(w.xz*5.+w.y*7.),step(k.w,.5)*0.+.35);o=t*(.62+.76*a)*(day+beam*sunny*.16*max(dot(-E,-from),0.));}
 else if(kind==8){vec3 R=reflect(E,N);R.y=abs(R.y);o=mix(o,skyAt(R),.05+.5*pow(1.-max(dot(-E,N),0.),3.5))+glow.rgb*sunny*.5*pow(max(dot(R,normalize(sunAt)),0.),90.)*step(0.,sunAt.y);}
 else if(kind>0){vec2 s=max(fwidth(c),vec2(1e-4)),cell=floor(c);float far=smoothstep(.55,1.5,max(s.x,s.y)),glass,mull;
  if(kind==1){glass=cover(c.x,.04,.96,s.x)*cover(c.y,.05,.97,s.y);mull=cover(c.y,0.,.2,s.y)*.55;}
  else if(kind==2){glass=cover(c.y,.34,.86,s.y)*cover(c.x,.03,.97,s.x);mull=0.;}
  else if(kind==3){glass=cover(c.x,.24,.82,s.x)*cover(c.y,.06,.97,s.y);mull=cover(c.y,0.,.18,s.y)*.4;}
  else if(kind==4){glass=cover(c.x,.13,.87,s.x)*cover(c.y,.16,.86,s.y);mull=0.;}
  else{glass=cover(c.x,.03,.97,s.x)*cover(c.y,.06,.94,s.y);mull=0.;}
  // Каждое стекло стоит чуть иначе, чем соседнее, поэтому отражение неба в нём немного сдвинуто.
  bool cabin=kind==9;float a=cabin?.999:h(cell+floor(k.y*971.)),b=cabin?.5:h(cell*1.7+k.y*53.),row=h(vec2(cell.y,k.y*17.));vec3 M=normalize(N+(1.-far)*.035*(vec3(a,b,cabin?.5:h(cell+7.3))-.5)),R=reflect(E,M);float F=.3+.7*pow(1.-max(dot(-E,M),0.),3.);
  vec3 seen=skyAt(vec3(R.x,abs(R.y),R.z));float line=.05+.1*soft(vec2(atan(R.x,R.z)*9.,1.));seen=mix(mix(below,haze,.55)*.55,seen,smoothstep(line-.03,line+.05,R.y));
  vec3 pane=mix(vec3(.05,.075,.1)*(.4+day),seen,F*(kind==5||cabin?.45:.8));
  float share=cabin?1.:kind==5?.9:.2+.26*step(.72,row),on=mix(step(1.-share*min(lights*1.15,1.),a),share*lights,far),warm=cabin?.55:step(.42,h(vec2(cell.y+floor(cell.x/5.),k.y*31.)));vec3 lamp=mix(vec3(.62,.82,1.),vec3(1.,.7,.38),warm)*(.34+.66*b)*mix(1.,.65+.5*fract(c.y),1.-far);
  pane=pane*(1.-.5*on*lights)+lamp*on*(kind==5||cabin?1.05:.8)*k.w;o=mix(o*(1.-.25*mull),pane*(1.-mull),glass);}
 gl_FragColor=vec4(misty(o,w),1.);}`});
/** Та же краска для листьев и лепестков: их видно с обеих сторон. */
export const foliage=Object.assign(outdoor.clone(),{uniforms:air,side:THREE.DoubleSide});
/** Та же краска для вещей, которые стоят под фонарями. lamps — где фонари: [x, y, z]. */
export const underLamps=(lamps,more={})=>{const m=outdoor.clone(),f=v=>v.toFixed(2);m.uniforms=air;m.defines={LAMPS:lamps.length,SPOTS:lamps.map(l=>`vec3(${l.map(f).join(',')})`).join(',')};return Object.assign(m,more)};
/** Тень, которую дома и деревья бросают на землю. Каждая точка дома сдвинута вдоль луча до земли. Трафарет не даёт теням соседей складываться. */
export const GROUND=-.33;export const shadow=new THREE.ShaderMaterial({uniforms:air,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,side:THREE.DoubleSide,vertexShader:`uniform vec3 from;varying vec3 w;void main(){mat4 m=modelMatrix;
 #ifdef USE_INSTANCING
 m=m*instanceMatrix;
 #endif
 vec4 p=m*vec4(position,1.);float y=max(p.y-(${GROUND.toFixed(2)}),0.);p.xz-=from.xz/from.y*y;p.y=${(GROUND+.012).toFixed(3)};w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:'uniform float sunny;uniform vec3 below;varying vec3 w;void main(){gl_FragColor=vec4(below*.12,.52*min(sunny,1.)*exp(-max(length(w-cameraPosition)-40.,0.)*.008));}'});
/** Ставит краски часа. look приходит из daytime.js. */
export const wear=look=>{const u=air,[a,b,c]=look.sky,tone=new THREE.Color(look.glow[0]),day=1-look.lamps,low=look.sunAt.y>.02?look.sunAt:look.moonAt;u.sky0.value.set(a);u.sky1.value.set(b);u.sky2.value.set(c);u.haze.value.set(look.haze);u.cloud0.value.set(look.cloud[0]);u.cloud1.value.set(look.cloud[1]);u.glow.value.set(tone.r,tone.g,tone.b,look.glow[1]);u.sunAt.value.copy(look.sunAt);u.moonAt.value.copy(look.moonAt);u.stars.value=look.stars;u.lights.value=look.lights;
 // Низкое солнце вытянуло бы тени через весь город, поэтому светит оно чуть выше, чем стоит на небе.
 u.from.value.copy(low).setY(Math.max(low.y,.42)).normalize();u.sunny.value=.34+.9*day;u.beam.value.set(look.land[0]).multiplyScalar(.4+.76*day);u.above.value.set(look.land[1]).multiplyScalar(.27+.31*day+.14*look.lights);u.below.value.set(look.land[2]).multiplyScalar(.3+.42*day)};
