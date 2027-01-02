// Пейзаж вокруг цеха: небо, солнце и луна, облака, горы, лес, озеро и деревня гномов. Его видно и из окон, и поверх стен, если повернуть цех.
// Дальний пейзаж растягивают под размер зала, а двор с дорожкой и цветами строят заново под каждый зал.
// Гор несколько, и человек выбирает их в настройках. Горы отличаются высотой земли, красками, лесом, цветом воды и тем, где летают облака и дирижабль, а деревня, мельница и озеро стоят на одних и тех же местах.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dice,mix,smooth} from './soft.js';import {LAKE,MILL,VILLAGE,bearing,calm,hash,inLake,noise} from './land.js';import {valley} from './valley.js';import {mynzhilki} from './mynzhilki.js';import {almaty} from './almaty.js';
import {ball,cone,cube,placed,posy,shade,tinted,tube,tuft} from './facets.js';import {Marmots} from './marmots.js';import {Fishing,bamboo} from './fishing.js';import {PAD,POST,berth} from './gnome-pad.js';

const {PI,sin,cos,max,min,abs,hypot,floor}=Math,TURN=2*PI;
/** Пол цеха выше земли, поэтому у двери есть ступени. */
export const GROUND=-.9;
/** До этого расстояния от середины зала нет ни деревьев, ни холмов, если пейзаж не растянут. */
export const CLEARING=62;
const SKY=300;
/** Свет неба днём. С ним сравнивают свет в другие часы. */
const NOON=new THREE.Color('#a9c4dd');
/** Какие горы можно выбрать. Новые горы — это один файл и одно имя здесь. */
export const MOUNTAINS={valley,mynzhilki,almaty};

// ─── Краски ───
const LIGHT=`uniform vec3 sunDir,sunCol,above,below,haze;`;
const SHARED={sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:new THREE.Color()},above:{value:new THREE.Color()},below:{value:new THREE.Color()},haze:{value:new THREE.Color()},windows:{value:0},veil:{value:0},time:{value:0},stretch:{value:1},hall:{value:new THREE.Vector2(20,12)}};
/** Земля, горы, деревья и дома: своя краска у каждой грани, свет солнца и неба, а вдали дымка. Метка lit показывает окна, которые вечером загораются. */
const land=new THREE.ShaderMaterial({uniforms:SHARED,defines:{SAND:'1.'},
 vertexShader:`attribute vec3 tint;attribute float lit;varying vec3 vTint,vN,vP;varying float vLit;void main(){mat4 at=modelMatrix;vTint=tint;
 #ifdef USE_INSTANCING
 at*=instanceMatrix;
 #endif
 #ifdef USE_INSTANCING_COLOR
 vTint*=instanceColor;
 #endif
 vLit=lit;vN=mat3(at)*normal;vec4 w=at*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:LIGHT+`uniform float windows,stretch,veil;uniform vec2 hall;varying vec3 vTint,vN,vP;varying float vLit;
float box(vec2 p){vec2 d=abs(p)-hall;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float soft2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 n=normalize(vN);float up=smoothstep(.97,.995,n.y),big=soft2(vP.xz*.045+3.),mid=soft2(vP.xz*.16),fine=soft2(vP.xz*.9)*.6+soft2(vP.xz*2.7)*.4;
 // Трава пятнами: где-то светлее и теплее, где-то гуще. Берег у воды песчаный.
 vec3 base=vTint*mix(1.,.8+.26*big*mid+.2*mid+.14*fine,up)*mix(vec3(1.),mix(vec3(.9,1.02,.95),vec3(1.12,1.02,.8),big),up);float wet=(vP.y+.9)/stretch;base=mix(base,vec3(.68,.55,.32)*(.85+.3*fine),smoothstep(-.12,-.42,wet)*step(100.,length(vP.xz))*SAND);float sun=max(dot(n,sunDir),0.);
 // Тень цеха на траве: она сдвигается вместе с солнцем.
 float low=1.-smoothstep(-.6,1.2,vP.y);vec2 off=sunDir.xz/max(sunDir.y,.3)*4.;float s=1e3;for(int i=0;i<5;i++)s=min(s,box(vP.xz+off*float(i)*.25));float shade=smoothstep(-.4,1.3,s);sun*=mix(1.,shade,low);float near=mix(1.,mix(.6,1.,smoothstep(0.,3.2,box(vP.xz))),low);
 vec3 c=base*(mix(below,above,n.y*.5+.5)+sunCol*sun)*near;float far=length(vP.xz)/stretch;c=mix(c,haze,veil*smoothstep(90.,275.,far));
 c=mix(c,vec3(1.,.63,.22)*1.15,vLit*windows);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`});
/** Та же краска для того, что держат над водой: берега под ним нет, поэтому песком его не красят. Плавники видны с обеих сторон. */
const tackle=new THREE.ShaderMaterial({uniforms:SHARED,defines:{SAND:'0.'},side:THREE.DoubleSide,vertexShader:land.vertexShader,fragmentShader:land.fragmentShader});
const cloudPaint=new THREE.ShaderMaterial({uniforms:{sunDir:SHARED.sunDir,litCol:{value:new THREE.Color()},dimCol:{value:new THREE.Color()}},
 vertexShader:`varying vec3 vN;void main(){vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 sunDir,litCol,dimCol;varying vec3 vN;void main(){vec3 n=normalize(vN);gl_FragColor=vec4(mix(dimCol,litCol,smoothstep(-.35,.75,n.y*.75+dot(n,sunDir)*.45)),1.);
 #include <colorspace_fragment>
}`});
const waterPaint=new THREE.ShaderMaterial({uniforms:{...SHARED,low:{value:new THREE.Color()},top:{value:new THREE.Color()},glow:{value:new THREE.Color()},star:{value:new THREE.Vector3()},deep:{value:new THREE.Vector3()},mirror:{value:0}},
 vertexShader:`varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform vec3 low,top,glow,star,haze,deep;uniform float time,stretch,mirror;varying vec3 vP;
void main(){vec3 v=normalize(vP-cameraPosition);float flat_=pow(1.-abs(v.y),3.);vec2 p=vP.xz/stretch;float w=sin(p.x*1.1+p.y*3.1+time*.9)+sin(p.x*-.7+p.y*4.3-time*.7)+sin(p.y*7.+time*1.3+sin(p.x*.8)*2.);vec3 c=mix(mix(top,deep,.45),low,flat_*mirror);
 float a=dot(normalize(v.xz),normalize(star.xz));c+=glow*smoothstep(.965,1.,a)*smoothstep(.6,2.2,w)*1.5+glow*smoothstep(.98,1.,a)*.25+.05*smoothstep(1.2,2.6,w);c=mix(c,haze,.18);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`});
/** Небо едет вместе с камерой, поэтому до солнца нельзя дойти, и оно стоит на одном месте при любом размере зала. */
const skyPaint=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,depthTest:false,uniforms:{top:waterPaint.uniforms.top,mid:{value:new THREE.Color()},low:waterPaint.uniforms.low,glow:waterPaint.uniforms.glow,sunAt:{value:new THREE.Vector3()},moonAt:{value:new THREE.Vector3()},disc:{value:new THREE.Color()}},
 vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 top,mid,low,glow,sunAt,moonAt,disc;varying vec3 vD;
float spot(vec2 p,vec2 c,float r){return smoothstep(r,r*.55,length(p-c));}
void main(){vec3 d=normalize(vD);float h=max(d.y,0.);vec3 c=mix(low,mid,smoothstep(0.,.17,h));c=mix(c,top,smoothstep(.1,.7,h));
 vec3 star=sunAt.y>-.08?sunAt:moonAt;float s=max(dot(d,star),0.);c+=glow*(pow(s,5.)*exp(-h*5.)*.28+pow(s,45.)*.3+pow(s,500.)*.4);
 float q=dot(d,sunAt);c=mix(c,disc,smoothstep(.99905,.99925,q));
 vec3 r=normalize(cross(moonAt,vec3(0,1,0))),u=cross(r,moonAt);vec2 p=vec2(dot(d,r),dot(d,u))/.041;float l=length(p);
 if(dot(d,moonAt)>0.){float seas=.16*spot(p,vec2(-.3,.32),.42)+.13*spot(p,vec2(.28,.12),.34)+.12*spot(p,vec2(-.12,-.3),.36)+.09*spot(p,vec2(.42,-.42),.22)+.07*spot(p,vec2(-.62,-.08),.18);vec3 m=vec3(.93,.95,1.)*(1.-seas)*(1.-.18*l*l);c=mix(c,m,smoothstep(1.,.95,l));}
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`});
const starPaint=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:SHARED.time,power:{value:0},scale:{value:1}},
 vertexShader:`attribute vec3 spark;uniform float time,power,scale;varying float vA;void main(){vA=power*spark.y*(.72+.28*sin(time*spark.z+spark.y*40.))*smoothstep(.0,.16,normalize(position).y);gl_PointSize=spark.x*scale;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 // Звёзды стоят дальше всего, поэтому стены, горы и потолок их закрывают.
 gl_Position.z=gl_Position.w*.99999;}`,
 fragmentShader:`varying float vA;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.93,.95,1.),vA*smoothstep(.5,.12,r));
 #include <colorspace_fragment>
}`});

// ─── Из чего собран пейзаж ───
/** Поверхность из треугольников. Лицо у каждого должно смотреть вверх. */
const sheet=at=>{for(let i=0;i<at.length;i+=9){const [ax,,az,bx,,bz,cx,,cz]=at.slice(i,i+9);if((bz-az)*(cx-ax)-(bx-ax)*(cz-az)<0)for(let k=0;k<3;k++)[at[i+3+k],at[i+6+k]]=[at[i+6+k],at[i+3+k]]}return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3))};
/** Земля и горы из колец треугольников. Точки колец немного сдвинуты, чтобы грани были разными. */
const ground=({rings,height,paint,place=(r)=>r})=>mergeGeometries(rings.map(ring=>{const [N,R]=ring,at=[];const pt=(i,j)=>{const r=R[j],inner=j&&j<R.length-1,a=(i%N)/N*TURN+(j%2)*TURN/N/2,q=place(r,a)+(inner?(hash(i%N,j,3)-.5)*min(5,r*.06,.75*(r-R[j-1]),.75*(R[j+1]-r)):0),x=sin(a)*q,z=-cos(a)*q;return [x,r<60?0:height(x,z),z]};
 for(let j=0;j<R.length-1;j++)for(let i=0;i<N;i++){const a=pt(i,j),b=pt(i+1,j),c=pt(i,j+1),d=pt(i+1,j+1);if(R[j])at.push(...(j%2?[a,b,d]:[a,b,c]).flat());at.push(...(j%2?[a,d,c]:[b,d,c]).flat())}
 return tinted(sheet(at),paint)}));

/** Трава зеленее всего остального, что бывает на земле: камней, осыпей и снега. */
const grassy=(tint,i)=>tint.getY(i)>tint.getX(i)*1.15;
/** Каменное пятно меньше чем из patch граней выглядит случайным, поэтому оно зарастает соседней травой. */
const overgrow=(g,patch)=>{const p=g.attributes.position,tint=g.attributes.tint,sides=new Map(),near=[],corner=i=>`${p.getX(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
 for(let i=0;i<p.count;i+=3){near[i]=[];for(let j=0;j<3;j++){const side=[corner(i+j),corner(i+(j+1)%3)].sort().join(' '),other=sides.get(side);if(other===undefined)sides.set(side,i);else{near[i].push(other);near[other].push(i)}}}
 const seen=new Set();for(let i=0;i<p.count;i+=3){if(grassy(tint,i)||seen.has(i))continue;const spot=[i];seen.add(i);let grass;for(const f of spot)for(const n of near[f])if(grassy(tint,n))grass=n;else if(!seen.has(n)){seen.add(n);spot.push(n)}
  if(spot.length<patch&&grass!==undefined)for(const f of spot)for(let j=0;j<3;j++)tint.setXYZ(f+j,tint.getX(grass),tint.getY(grass),tint.getZ(grass))}
 return g};
/** Земля там, где её видит человек: её высота, растёт ли на ней трава и нет ли под ней пустоты. Пустота бывает там, где край одного кольца земли нависает над другим. Земля сложена из плоских граней, поэтому между их углами она не совпадает с высотой по формуле, и дерево, поставленное по формуле, висит в воздухе. */
const surface=g=>{const p=g.attributes.position,tint=g.attributes.tint,CELL=8,cells=new Map(),cell=(x,z)=>floor(x/CELL)*1e3+floor(z/CELL);
 for(let i=0;i<p.count;i+=3){const x=[p.getX(i),p.getX(i+1),p.getX(i+2)],z=[p.getZ(i),p.getZ(i+1),p.getZ(i+2)];for(let a=floor(min(...x)/CELL);a<=floor(max(...x)/CELL);a++)for(let b=floor(min(...z)/CELL);b<=floor(max(...z)/CELL);b++){const k=a*1e3+b;cells.has(k)?cells.get(k).push(i):cells.set(k,[i])}}
 const plane=new THREE.Triangle(),spot=new THREE.Vector3(),part=new THREE.Vector3(),flat=v=>v.setY(0);
 return (x,z)=>{let y=-Infinity,low=Infinity,face=0;for(const i of cells.get(cell(x,z))??[]){plane.setFromAttributeAndIndices(p,i,i+1,i+2);const h=[plane.a.y,plane.b.y,plane.c.y];flat(plane.a);flat(plane.b);flat(plane.c);if(!plane.getBarycoord(spot.set(x,0,z),part)||min(part.x,part.y,part.z)<-1e-6)continue;const top=part.x*h[0]+part.y*h[1]+part.z*h[2];low=min(low,top);if(top>y){y=top;face=i}}return {y,grass:grassy(tint,face),hollow:y-low>.1}}};

/** Ёлка и круглое дерево. Ствол уходит в землю, поэтому на склоне под ним нет просвета. */
const ROOT=.6,pine=(r,near)=>{const h=mix(5.5,9.5,r()),w=mix(1.5,2.3,r()),c=['#2f6e47','#2a6350','#3b7a48','#356b3c'][floor(r()*4)],n=near?7:6;return [tinted(cone(w,h*.5,n,h*.1),shade(c,.86)),tinted(cone(w*.8,h*.44,n,h*.34),c),tinted(cone(w*.55,h*.4,n,h*.6),shade(c,1.16)),tinted(tube(.2,.26,h*.14+ROOT,5,-ROOT),'#6b4a30')]};
const leafy=r=>{const h=mix(3.6,5.6,r()),w=mix(1.5,2.3,r()),c=['#6fa544','#84b04a','#5c9646','#a3b04a'][floor(r()*4)];return [tinted(ball(w).scale(1,.92,1).translate(0,h,0),c),tinted(ball(w*.72).translate(w*.62,h-.5,w*.2),shade(c,.88)),tinted(ball(w*.6).translate(-w*.55,h-.7,-w*.2),shade(c,.94)),tinted(tube(.16,.26,h+ROOT,5,-ROOT),'#7a5638')]};
/** Поворачивает грани к небу на долю k, чтобы бока куста не темнели, как у камня. */
const lifted=(g,k)=>{const n=g.attributes.normal,v=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);for(let i=0;i<n.count;i++){v.fromBufferAttribute(n,i).lerp(up,k).normalize();n.setXYZ(i,v.x,v.y,v.z)}return g};
/** Куст арчи, то есть горного можжевельника: низкая подушка без ствола. Каждая её точка поднята над своим местом на земле, поэтому куст повторяет склон. У дальних кустов граней меньше. Поперёк склона он вытянут, а внизу светлеет до цвета травы, чтобы край был размытым. */
const SWELL=[[0,1],[.42,.95],[.78,.66],[1,-.12]],juniper=(r,land,x,z,size)=>{const near=hypot(x,z)<100,RIBS=near?8:6,swell=near?SWELL:SWELL.filter((_,j)=>j!==1),h=size*mix(.46,.66,r()),long=mix(1.15,1.6,r()),out=hypot(x,z),[ox,oz]=[x/out,z/out],rim=Array.from({length:RIBS},()=>mix(.78,1.18,r())),at=[],color=new THREE.Color(['#5f8a3c','#527c3a','#6c9442','#4a7238'][floor(r()*4)]),meadow=new THREE.Color('#7ba545'),bump=Array.from({length:RIBS*swell.length},()=>mix(.78,1.2,r()));
 const rings=swell.map(([k,up],j)=>rim.map((wide,i)=>{const a=(i+j%2*.5)/RIBS*TURN,q=size*k*wide,along=cos(a)*q*long,down=sin(a)*q,px=x-oz*along+ox*down,pz=z+ox*along+oz*down;return [px,land(px,pz).y+h*up*(j?bump[j*RIBS+i]:1),pz]})),pt=(i,j)=>rings[j][i%RIBS];
 for(let j=0;j<swell.length-1;j++)for(let i=0;i<RIBS;i++){const [a,b,c,d]=[pt(i,j),pt(i+1,j),pt(i,j+1),pt(i+1,j+1)];if(j)at.push(...(j%2?[a,b,d]:[a,b,c]).flat());at.push(...(j%2?[a,d,c]:[b,d,c]).flat())}
 return soft(lifted(tinted(sheet(at),(c,px,y,pz)=>{const dx=px-x,dz=pz-z,edge=hypot((ox*dz-oz*dx)/long,ox*dx+oz*dz)/size;c.copy(color).lerp(meadow,.6*smooth(.72,.98,edge)).multiplyScalar(mix(.86,1.18,hash(floor(px*4),floor(pz*4),5)))}),.45))};
/** Пятно арчи с размытым краем: в середине кусты большие и сливаются в ковёр, а к краю мельчают и редеют. */
const thicket=(r,land,x,z,reach)=>{const out=[],far=hypot(x,z);for(let i=0;i<3+reach*2;i++){const a=r()*TURN,k=r()**.75,along=cos(a)*k*reach*1.7,down=sin(a)*k*reach,px=x+(x*down-z*along)/far,pz=z+(z*down+x*along)/far,size=mix(1.8,.6,k)*mix(.75,1.2,r()),spot=land(px,pz);if(spot.grass&&!spot.hollow&&inLake(px,pz)>1.15)out.push(juniper(r,land,px,pz,size))}return out};
/** Дерево растёт из травы, а не из камней и не из края, под которым пусто. Если его место не годится, оно встаёт на ближайшую траву, а если её рядом нет, для него нет места. */
const AROUND=Array.from({length:8},(_,i)=>[sin(i*PI/4),-cos(i*PI/4)]),rooted=(land,x,z)=>{const free=(x,z)=>inLake(x,z)>=1.3&&!land(x,z).hollow&&land(x,z).grass&&AROUND.every(([a,b])=>land(x+a*2.5,z+b*2.5).grass);if(free(x,z))return [x,z];for(const d of [2,4,6,8,10])for(const [a,b] of AROUND){const p=[x+a*d,z+b*d];if(free(...p))return p}return null};
/** Просвет между цехом и озером, чтобы воду было видно: 1 — посередине просвета, 0 — в стороне от него. */
const toLake=(x,z)=>1-smooth(.12,.42,abs(bearing(x,z)-.12));
/** Лес: ёлки и круглые деревья. Там, где у гор есть своя арча, она растёт вместо круглых деревьев и ещё пятнами по склонам. Больше TREES деревьев не сажаем, чтобы цех не тормозил. */
const TREES=972,forest=({height,wood:{pines,squeeze,grows,archa,size=1}},land)=>{const r=dice(17),low=dice(23),out=[];for(let i=0,trees=0;trees<TREES&&i<2600;i++){const a=r()*TURN,d=CLEARING+4+r()**1.25*100,x=sin(a)*d,z=-cos(a)*d,open=toLake(x,z),thick=noise(x*.045,z*.045,12);if(inLake(x,z)<1.3||calm(x,z)<.35||r()>smooth(.28,.6,thick)*mix(1,.16,open)||open>.5&&d<84)continue;
  const y=height(x,z);if(!grows(x,y,z))continue;const spruce=r()<pines,tree=(spruce?pine:leafy)(r,d<92);trees++;if(spruce&&squeeze)tree.forEach(g=>g.scale(...squeeze));const pose={turn:r()*TURN,size:size*mix(.8,1.2,r())},spot=rooted(land,x,z);if(spot)out.push(...(archa&&!spruce?thicket(low,land,...spot,mix(2,4,low())):placed(tree,spot[0],land(...spot).y-.1,spot[1],pose)))}
 for(let i=0;archa&&i<520;i++){const a=low()*TURN,d=CLEARING+4+low()*96,x=sin(a)*d,z=-cos(a)*d;if(calm(x,z)>.35&&!(toLake(x,z)>.3&&d<98)&&low()<archa(x,z))out.push(...thicket(low,land,x,z,mix(2.5,7,low())))}return out};

/** Ельник на дальних склонах: издалека ели сливаются, поэтому каждая из них — один маленький конус. Где он растёт, говорит slopes в файле гор. */
const SPRUCES=6400,spruces=({wood:{slopes}},land)=>{const r=dice(41),out=[];for(let i=0;slopes&&i<40000&&out.length<SPRUCES;i++){const a=r()*TURN,d=mix(126,236,r()),x=sin(a)*d,z=-cos(a)*d,{y,grass}=land(x,z);if(grass&&slopes(x,y,z)){const h=mix(1.7,3,r());out.push(tinted(cone(h*.3,h,4).rotateY(r()*3).translate(x,y-.3,z),shade(['#1f5140','#28603f','#1a4639'][i%3],mix(.85,1.2,r()))))}}return out};
/** Мелочь на склонах, по которой видно, что горы большие: подушки арчи и валуны. Где они лежат и насколько часто, говорят cushions и boulders в файле гор. */
const CUSHIONS=3600,BOULDERS=1300,litter=({cushions,boulders},land)=>{const out=[],strew=(seed,most,often,from,to,make)=>{const r=dice(seed);for(let i=0,n=0;often&&i<most*7&&n<most;i++){const a=r()*TURN,d=mix(from,to,r()),x=sin(a)*d,z=-cos(a)*d,k=r(),s=r(),turn=r()*TURN;if(calm(x,z)<.35||inLake(x,z)<1.2)continue;const spot=land(x,z);if(spot.hollow||k>=often(x,spot.y,z))continue;const g=make(s,i,spot.grass,d);if(g){out.push(g.rotateY(turn).translate(x,spot.y,z));n++}}};
 strew(47,CUSHIONS,cushions,104,206,(s,i,grass)=>grass&&soft(tinted(cone(mix(.7,1.5,s),mix(.5,.95,s),5,-.15).scale(1.3,1,1),shade(['#4d7a3a','#41703a','#5a8740'][i%3],mix(.85,1.15,s)))));
 strew(53,BOULDERS,boulders,66,214,(s,i,grass,d)=>{const q=mix(.3,1.5,s**3)*smooth(50,130,d)+.12;return tinted(new THREE.OctahedronGeometry(q).rotateX(i).scale(1.2,.75,1),shade(['#a39a90','#8f867f','#b39c8a'][i%3],mix(.8,1.15,hash(i,1,1))))});return out};
/** Что мешает посетителю в пейзаже: каждая деталь дерева, валуна или дома становится столбиком. Арча мягкая, сквозь неё он проходит. Если под деталью не пройти в рост, она перегораживает дорогу до самой земли. */
const PASS=1.1,pillars=(parts,land)=>parts.filter(g=>!g.userData.soft).map(g=>{g.computeBoundingBox();const {min:a,max:b}=g.boundingBox,x=(a.x+b.x)/2,z=(a.z+b.z)/2;return {x,z,r:(b.x-a.x+b.z-a.z)/4,low:a.y<land(x,z).y+PASS?-Infinity:a.y,top:b.y}});
const soft=g=>Object.assign(g,{userData:{soft:true}});
/** Клетки ближних холмов, в которых что-то стоит: дерево, арча, валун или дом. */
const crowded=parts=>{const cells=new Map();for(const {attributes:{position:p}} of parts)for(let i=0;i<p.count;i++){const x=floor(p.getX(i)),z=floor(p.getZ(i));if(hypot(x,z)<CLEARING*1.75)cells.set(`${x} ${z}`,[x+.5,z+.5])}return [...cells.values()]};
/** Телебашня на Кок-Тобе: бетонный ствол, две площадки и красно-белая мачта. */
const tower=()=>[tinted(tube(.42,.62,7.4,8),'#cfc3b2'),tinted(tube(.95,.6,.5,10,4.3),'#e6ddcf'),tinted(tube(.95,.95,.35,10,4.8),'#8f8a88'),tinted(tube(1.05,.6,.5,10,6.9),'#e6ddcf'),tinted(tube(1.05,1.05,.4,10,7.4),'#8f8a88'),...[0,1,2,3,4].map(i=>tinted(tube(.2-i*.035,.235-i*.035,1.15,6,7.8+i*1.15),i%2?'#f0ebe2':'#c8452f'))];
/** Домик гномов: круглые стены, высокая шапка крыши, труба и окна, которые вечером светятся. */
const house=(r,big=1)=>{const w=mix(1.9,2.7,r())*big,h=mix(2,2.9,r())*big,roof=['#b5452f','#c26a2c','#2f7d7a','#7a4f9a','#a8622a'][floor(r()*5)],wall=['#f0e0bf','#e8d2a8','#f3e8d2'][floor(r()*3)],n=10,out=[tinted(tube(w*.94,w,h,n),wall),tinted(tube(w*1.02,w*1.06,h*.16,n),'#8f7f78'),tinted(cone(w*1.42,w*1.75,n,h*.93),roof),tinted(cone(w*.62,w*.95,n,h*.93+w*.98),shade(roof,1.18)),tinted(tube(.2*big,.24*big,w*1.2,6).translate(w*.72,h+w*.35,0),'#6b5a58'),tinted(cube(.9*big,1.5*big,.2,0,0,w*.96),'#7a4a2a')];
 for(let i=1;i<5;i++)out.push(tinted(cube(.62*big,.72*big,.2,0,h*.4,w*.95).rotateY(i*TURN/5),'#6f5a3c',1));return out};
const village=({wood:{archa}},land)=>{const r=dice(5),low=dice(29),out=[],spots=[];for(let i=0;i<400&&spots.length<13;i++){const a=r()*TURN,d=r()**.6*VILLAGE.r*.86,x=VILLAGE.x+cos(a)*d,z=VILLAGE.z+sin(a)*d;if(spots.every(([p,q])=>hypot(p-x,q-z)>8.2)&&abs(z-VILLAGE.z)>3.4)spots.push([x,z])}
 spots.forEach(([x,z],i)=>out.push(...placed(house(r,i?1:1.5),x,-.1,z,{turn:bearing(-x,-z)+PI+mix(-.5,.5,r())})));for(let i=0;i<24;i++){const a=r()*TURN,d=VILLAGE.r*mix(.75,1.05,r()),x=VILLAGE.x+cos(a)*d,z=VILLAGE.z+sin(a)*d;const tree=placed(leafy(r),x,land(x,z).y-.1,z,{turn:r()*6,size:mix(.55,.85,r())});out.push(...(archa?thicket(low,land,x,z,1.6):tree))}return out};
/** Мельница. Крылья крутятся отдельно. */
const mill=()=>[tinted(tube(1.9,2.9,8.5,10),'#eadcc0'),tinted(tube(2.95,3.05,1.1,10),'#8f7f78'),tinted(cone(2.5,3,10,8.4),'#a34a2c'),tinted(cube(1.2,2,.3,0,0,2.8),'#7a4a2a'),...[3.4,6].map(y=>tinted(cube(.8,1,.3,0,y,y>5?2.25:2.55),'#6f5a3c',1))];
const sails=()=>[tinted(ball(.55,0),'#7a4a2a'),...[0,1,2,3].flatMap(i=>[tinted(cube(.22,6.2,.16).rotateZ(i*PI/2),'#7a4a2a'),tinted(cube(1.25,4.6,.06,.62,1.4,0).rotateZ(i*PI/2),'#f3e6c8')])];
/** Дирижабль почты: он медленно летает вокруг цеха. */
const airship=()=>{const hull=new THREE.SphereGeometry(1,20,12).rotateZ(PI/2).scale(6.4,2.35,2.35),stripe=['#d9a35a','#f0dfb8'];return [tinted(hull,(c,x)=>c.set(stripe[abs(floor(x/1.35))%2])),tinted(new THREE.TorusGeometry(2.36,.12,5,20).rotateY(PI/2),'#8a5630'),tinted(cube(3.2,.95,1.1,0,-3.7,0),'#7a4a2a'),tinted(cube(3.4,.16,1.3,0,-2.8,0),'#c98b3c'),...[-1,-.0,1].map(x=>tinted(cube(.5,.4,1.16,x,-3.4,0),'#6f5a3c',1)),...[[-1.3,.45],[1.3,.45],[-1.3,-.45],[1.3,-.45]].map(([x,z])=>tinted(tube(.04,.04,1.2,4).translate(x,-3,z),'#5a4a48')),...[[0,1.7,0],[0,-1.7,0],[0,0,1.7],[0,0,-1.7]].map(([,y,z])=>tinted(cube(1.7,y?1.7:.1,z?1.7:.1,-5.7,y-(y?.85:.05),z),'#b5452f')),tinted(cone(.28,.7,8).rotateZ(PI/2).translate(-2,-3.3,0),'#c98b3c')]};
const clouds=()=>{const r=dice(31),out=[];for(let i=0;i<17;i++){const a=(i+r()*.7)/17*TURN,d=mix(205,250,r()),y=mix(27,62,r()**1.3),s=mix(5,10,r()),n=4+floor(r()*3),parts=[];for(let k=0;k<n;k++){const q=(k-(n-1)/2)/n*3.4;parts.push(ball(1-abs(q)*.32,3).scale(1.05,.72,.85).translate(q,(.55-abs(q)*.2)*.5+r()*.22,(r()-.5)*.6))}
  for(const g of parts){const p=g.attributes.position;for(let j=0;j<p.count;j++)if(p.getY(j)<0)p.setY(j,p.getY(j)*.18);const q=g.index?g.toNonIndexed():g;q.computeVertexNormals();q.deleteAttribute('uv');out.push(...placed([smoothed(q)],sin(a)*d,y,-cos(a)*d,{turn:-a,size:s}))}}return mergeGeometries(out)};
/** Скругляет грани: у соседних треугольников в одной точке общая нормаль. */
const smoothed=g=>{const p=g.attributes.position,n=g.attributes.normal,sum=new Map(),key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e3)).join();for(let i=0;i<p.count;i++){const v=sum.get(key(i))??sum.set(key(i),new THREE.Vector3()).get(key(i));v.x+=n.getX(i);v.y+=n.getY(i);v.z+=n.getZ(i)}for(let i=0;i<p.count;i++){const v=sum.get(key(i)).clone().normalize();n.setXYZ(i,v.x,v.y,v.z)}return g};

// ─── Двор ───
/** Плоская лента вдоль линии: дорожка от двери к деревне. */
const ribbon=(points,w,y)=>{const c=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,y,z))),n=60,at=[],side=t=>{const p=c.getPointAt(t),d=c.getTangentAt(t),k=w/2*(1+.12*sin(t*47)+.08*sin(t*91));return [[p.x-d.z*k,y,p.z+d.x*k],[p.x+d.z*k,y,p.z-d.x*k]]};for(let i=0;i<n;i++){const [a,b]=side(i/n),[d,e]=side((i+1)/n);at.push(...a,...d,...b,...b,...d,...e)}return [c,sheet(at)]};
/** Что растёт и стоит вокруг цеха: дорожка с фонарями, трава, цветы, кусты и камни. Всё низкое, чтобы не закрывать цех. Вместе с формой двор отдаёт места цветов и всего, что надо обходить: их спрашивают сурки. solids перечисляет то, что мешает посетителю. */
const yard=({W,D,door,stretch})=>{const r=dice(9),out=[],flowers=[],busy=[],solids=[],w=W/2,d=D/2,gate=[-w-2.2,door.z],end=[-VILLAGE.x*stretch,-VILLAGE.z*stretch],bend=min(door.z,0)-6;
 const [way,path]=ribbon([gate,[-w-9,door.z],[-w-15,mix(door.z,bend,.45)],[mix(-w-15,end[0],.5),mix(bend,end[1],.55)],end],2.3,.05),line=Array.from({length:40},(_,i)=>way.getPointAt(i/39)),port=berth({W,door}),clear=(x,z,m=1.7)=>line.every(p=>hypot(p.x-x,p.z-z)>m)&&hypot(port.x-x,port.z-z)>PAD.r+1.2;busy.push({x:port.x,z:port.z,r:PAD.r+.6},...line.map(p=>({x:p.x,z:p.z,r:1.6})));
 out.push(tinted(path,(c,x,y,z)=>c.set('#d8bf90').multiplyScalar(.9+.2*hash(floor(x*2),floor(z*2),1))));
 solids.push({x:port.x,z:port.z,r:PAD.r,top:PAD.high},{x:port.x,z:port.z+POST.z,r:POST.r,top:POST.high});
 const spot=(from,to)=>{for(;;){const a=r()*TURN,k=from+r()*(to-from),x=sin(a)*(w+k),z=cos(a)*(d+k);if((abs(x)>w+1||abs(z)>d+1)&&clear(x,z))return [x,z]}};
 for(let i=0;i<430;i++){const [x,z]=spot(1.2,34);out.push(...placed(tuft(r,['#5f9440','#8fbf57','#6fa648'][i%3],mix(.35,.75,r()),4),x,0,z))}
 // Цветы растут полянками.
 for(let i=0;i<34;i++){const [x,z]=spot(2,26),c=['#ffd84d','#ff8fa8','#ffffff','#b79bff','#ff9d4d','#7fc8ff'][i%6];for(let k=0;k<11;k++){const p=x+(r()-.5)*4.4,q=z+(r()-.5)*4.4;if((abs(p)<w+1&&abs(q)<d+1)||!clear(p,q))continue;const h=mix(.28,.5,r());out.push(...placed(posy(h,c),p,0,q));flowers.push({x:p,z:q,color:c})}}
 for(let i=0;i<30;i++){const [x,z]=spot(.9,20),s=mix(.45,.85,r()),c=['#4f8a41','#5f9a45','#3f7d46'][i%3];busy.push({x,z,r:1.7*s});solids.push({x,z,r:1.1*s,top:1.15*s});out.push(...placed([tinted(ball(1).scale(1,.75,1).translate(0,.45,0),c),tinted(ball(.75).scale(1,.75,1).translate(.8,.3,.2),shade(c,.88)),tinted(ball(.65).scale(1,.75,1).translate(-.7,.25,.3),shade(c,1.1))],x,0,z,{turn:r()*6,size:s}))}
 for(let i=0;i<26;i++){const [x,z]=spot(1.5,30),turn=r()*6,size=mix(.2,.62,r());busy.push({x,z,r:.6});solids.push({x,z,r:.85*size,top:.85*size});out.push(...placed([tinted(new THREE.DodecahedronGeometry(1).scale(1,.62,.85).translate(0,.25,0),['#a9a29c','#8f8b8e','#b8afa2'][i%3])],x,0,z,{turn,size}))}
 // Фонари вдоль дорожки загораются вечером вместе с окнами деревни.
 for(let i=0;i<5;i++){const t=.05+i*.085,p=way.getPointAt(t),q=way.getTangentAt(t),s=i%2?1:-1,x=p.x-q.z*1.7*s,z=p.z+q.x*1.7*s;busy.push({x,z,r:.5});solids.push({x,z,r:.15,top:2.8});out.push(...placed([tinted(tube(.05,.08,2.1,6),'#5a4a48'),tinted(tube(.16,.2,.2,6),'#7a6a58'),tinted(tube(.17,.13,.4,6,2.1),'#d9b27a',1),tinted(cone(.26,.26,6,2.5),'#b5792f')],x,0,z))}
 return {shape:mergeGeometries(out),flowers,busy,solids}};

export class Outside{
 constructor(){
  const g=this.g=new THREE.Group(),far=this.far=new THREE.Group(),mesh=(parts,m=land)=>new THREE.Mesh(Array.isArray(parts)?mergeGeometries(parts):parts,m);
  this.sky=new THREE.Group();const dome=mesh(new THREE.SphereGeometry(SKY,48,32),skyPaint);dome.renderOrder=-3;this.sky.add(dome);
  const r=dice(3),at=[],spark=[];for(let i=0;i<1500;i++){const a=r()*TURN,y=.01+r()**1.4*.98,q=Math.sqrt(1-y*y);at.push(cos(a)*q*SKY*.98,y*SKY*.98,sin(a)*q*SKY*.98);const big=r()**7;spark.push(mix(1.6,4.6,big),mix(.35,1,r()*.6+big*.4),mix(.6,2.6,r()))}
  const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)).setAttribute('spark',new THREE.Float32BufferAttribute(spark,3)),starPaint);stars.renderOrder=-2;this.sky.add(stars);
  const lake=mesh(new THREE.CircleGeometry(1,48).rotateX(-PI/2),waterPaint);lake.scale.set(LAKE.w*1.4,1,LAKE.d*1.45);lake.position.set(LAKE.x,-.5,LAKE.z);
  this.sails=mesh(sails());const arm=this.arm=new THREE.Group();arm.rotation.y=PI-.75;arm.add(this.sails);this.ship=mesh(airship());this.puffs=mesh(clouds(),cloudPaint);far.add(lake,arm,this.ship,this.puffs);
  // Доска задач висит на дальней стене, и она смотрит на юг, на главные вершины. Поэтому пейзаж, записанный от севера, повёрнут на пол-оборота.
  far.rotation.y=PI;far.position.y=GROUND;this.lawn=new THREE.Group();this.marmots=new Marmots(land);this.fishing=new Fishing(bamboo,tackle,SHARED);this.lawn.position.y=this.marmots.g.position.y=GROUND;g.add(this.sky,far,this.lawn,this.marmots.g,this.fishing.g);g.traverse(o=>o.frustumCulled=false);this.time=40;this.built={};this.lane=128;this.live(0);
 }
 /** Показывает выбранные горы. Каждые горы строятся один раз, когда их выбрали впервые, поэтому переключать их можно сразу. */
 show(name){const m=MOUNTAINS[name]??MOUNTAINS.valley;if(!this.built[name]){const earth=overgrow(ground(m),m.patch??0),at=surface(earth),hill=at(MILL.x,MILL.z).y,grown=[...forest(m,at),...spruces(m,at),...litter(m,at),...(m.tower?placed(tower(),m.tower.x,at(m.tower.x,m.tower.z).y-.3,m.tower.z):[]),...village(m,at),...placed(mill(),MILL.x,hill-.3,MILL.z,{turn:PI-.75})],thick=m.marmots?crowded(grown):null,solids=pillars(grown,at),g=this.built[name]=new THREE.Mesh(mergeGeometries([earth,...grown,...(m.crags?[m.crags()]:[])]),land);Object.assign(g.userData,{hill,at,thick,solids,mesh:g,bare:earth.attributes.position.count});g.frustumCulled=false;this.far.add(g)}
  for(const [n,g] of Object.entries(this.built))g.visible=n===name;this.arm.position.set(MILL.x+sin(.75)*2.6,this.built[name].userData.hill+8.6,MILL.z-cos(.75)*2.6);this.water=m.water;waterPaint.uniforms.mirror.value=m.water.mirror;SHARED.veil.value=m.veil;this.puffs.position.y=m.air.clouds;this.lane=m.air.ship;this.marmots.g.visible=!!m.marmots;this.fishing.kinds=m.fish;this.shown=this.built[name].userData;this.inhabit()}
 /** Готовит пейзаж к залу: растягивает его, чтобы камера не упёрлась в лес, и заново строит двор. */
 fit({W,D,door},reach){const k=this.stretch=max(1,reach/CLEARING);this.far.scale.setScalar(k);SHARED.stretch.value=k;SHARED.hall.value.set(W/2+.3,D/2+.3);this.lawn.children.forEach(o=>o.geometry.dispose());this.lawn.clear();const {shape,flowers,busy,solids}=yard({W,D,door,stretch:k});this.lawn.add(new THREE.Mesh(shape,land));this.around={W,D,flowers,busy,solids};this.settled=null;this.inhabit();return 2*SKY*k}
 /** Расселяет сурков, если они живут в этих горах. Дальний пейзаж повёрнут на пол-оборота и растянут, а сурки нет, поэтому места в холмах пересчитаны. */
 inhabit(){const {around,shown,stretch:k}=this;if(!around||!this.marmots.g.visible||this.settled===shown)return;this.settled=shown;this.marmots.settle({...around,flat:CLEARING*k,slope:(x,z)=>shown.at(-x/k,-z/k).y*k,thick:shown.thick.map(([x,z])=>({x:-x*k,z:-z*k,r:.8*k}))})}
 /** Красит всё под этот час. look приходит из daytime.js. */
 set(look){const {sky,glow,haze,land:[a,b,c],cloud,sun:[,,[right,up,back]],sunAt,moonAt,stars,lights}=look,u=SHARED,s=skyPaint.uniforms;this.marmots.hour=look.hour;u.sunCol.value.copy(a).multiplyScalar(.82);u.above.value.copy(b).multiplyScalar(.62);u.below.value.copy(c).multiplyScalar(.6);u.haze.value.copy(haze);u.windows.value=lights;
  // В зал свет падает со стороны человека, чтобы гномы у доски не стояли в тени. А землю освещает солнце, которое видно на небе: днём оно стоит за дальней стеной.
  u.sunDir.value.set(right,up,-back).normalize();
  // Мутная вода светлая от неба, поэтому вечером и ночью она темнеет вместе с ним.
  const deep=waterPaint.uniforms.deep.value.set(...this.water.deep);if(this.water.milky)deep.multiply(new THREE.Vector3(b.r/NOON.r,b.g/NOON.g,b.b/NOON.b));
  s.top.value.copy(sky[0]);s.mid.value.copy(sky[1]);s.low.value.copy(sky[2]);s.glow.value.copy(glow[0]).multiplyScalar(glow[1]);s.sunAt.value.copy(sunAt);s.moonAt.value.copy(moonAt);s.disc.value.copy(glow[0]).lerp(new THREE.Color('#fffbe6'),.72);waterPaint.uniforms.star.value.copy(sunAt.y>-.08?sunAt:moonAt);cloudPaint.uniforms.litCol.value.copy(cloud[0]);cloudPaint.uniforms.dimCol.value.copy(cloud[1]);starPaint.uniforms.power.value=stars}
 /** Облака плывут, мельница крутится, дирижабль летит, звёзды мерцают, сурки гуляют. */
 live(dt){const t=this.time+=dt;if(this.marmots.g.visible)this.marmots.live(dt);SHARED.time.value=t;this.puffs.rotation.y=-t*.0016;this.sails.rotation.z=t*.45;const a=t*.018;this.ship.position.set(sin(a)*this.lane,31+sin(t*.35)*.7,-cos(a)*this.lane);this.ship.rotation.y=-a;this.ship.rotation.z=sin(t*.3)*.015}
 /** Небо стоит вокруг камеры. */
 follow(cam,dots){this.sky.position.copy(cam.position);const k=min(1,(cam.far*.9)/SKY);this.sky.scale.setScalar(k);starPaint.uniforms.scale.value=dots}
}
