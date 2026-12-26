// Пейзаж вокруг цеха: небо, солнце и луна, облака, горы, лес, озеро и деревня гномов. Его видно и из окон, и поверх стен, если повернуть цех.
// Дальний пейзаж растягивают под размер зала, а двор с дорожкой и цветами строят заново под каждый зал.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dice,mix,smooth} from './soft.js';

const {PI,sin,cos,max,min,abs,hypot,floor}=Math,TURN=2*PI;
/** Пол цеха выше земли, поэтому у двери есть ступени. */
export const GROUND=-.9;
/** До этого расстояния от середины зала нет ни деревьев, ни холмов, если пейзаж не растянут. */
export const CLEARING=62;
const SKY=300,EDGE=262;

// ─── Шум ───
const hash=(i,j,s)=>{let h=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,982451653)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296};
const noise=(x,z,s=0)=>{const i=floor(x),j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);return mix(mix(hash(i,j,s),hash(i+1,j,s),u),mix(hash(i,j+1,s),hash(i+1,j+1,s),u),v)};
/** Острые гребни, как у гор. */
const ridge=(x,z,s)=>{let a=0,k=.6,f=1;for(let o=0;o<3;o++){a+=k*(1-abs(noise(x*f,z*f,s+o)*2-1));k*=.42;f*=2.1}return a};

// ─── Краски ───
const LIGHT=`uniform vec3 sunDir,sunCol,above,below,haze;`;
const SHARED={sunDir:{value:new THREE.Vector3(0,1,0)},sunCol:{value:new THREE.Color()},above:{value:new THREE.Color()},below:{value:new THREE.Color()},haze:{value:new THREE.Color()},windows:{value:0},time:{value:0},stretch:{value:1},hall:{value:new THREE.Vector2(20,12)}};
/** Земля, горы, деревья и дома: своя краска у каждой грани, свет солнца и неба, а вдали дымка. Метка lit показывает окна, которые вечером загораются. */
const land=new THREE.ShaderMaterial({uniforms:SHARED,
 vertexShader:`attribute vec3 tint;attribute float lit;varying vec3 vTint,vN,vP;varying float vLit;void main(){vTint=tint;vLit=lit;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:LIGHT+`uniform float windows,stretch;uniform vec2 hall;varying vec3 vTint,vN,vP;varying float vLit;
float box(vec2 p){vec2 d=abs(p)-hall;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float soft2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 n=normalize(vN);float up=smoothstep(.97,.995,n.y),big=soft2(vP.xz*.045+3.),mid=soft2(vP.xz*.16),fine=soft2(vP.xz*.9)*.6+soft2(vP.xz*2.7)*.4;
 // Трава пятнами: где-то светлее и теплее, где-то гуще. Берег у воды песчаный.
 vec3 base=vTint*mix(1.,.8+.26*big*mid+.2*mid+.14*fine,up)*mix(vec3(1.),mix(vec3(.9,1.02,.95),vec3(1.12,1.02,.8),big),up);float wet=(vP.y+.9)/stretch;base=mix(base,vec3(.68,.55,.32)*(.85+.3*fine),smoothstep(-.12,-.42,wet)*step(100.,length(vP.xz)));float sun=max(dot(n,sunDir),0.);
 // Тень цеха на траве: она сдвигается вместе с солнцем.
 float low=1.-smoothstep(-.6,1.2,vP.y);vec2 off=sunDir.xz/max(sunDir.y,.3)*4.;float s=1e3;for(int i=0;i<5;i++)s=min(s,box(vP.xz+off*float(i)*.25));float shade=smoothstep(-.4,1.3,s);sun*=mix(1.,shade,low);float near=mix(1.,mix(.6,1.,smoothstep(0.,3.2,box(vP.xz))),low);
 vec3 c=base*(mix(below,above,n.y*.5+.5)+sunCol*sun)*near;float far=length(vP.xz)/stretch;c=mix(c,haze,.6*smoothstep(90.,275.,far));
 c=mix(c,vec3(1.,.63,.22)*1.15,vLit*windows);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`});
const cloudPaint=new THREE.ShaderMaterial({uniforms:{sunDir:SHARED.sunDir,litCol:{value:new THREE.Color()},dimCol:{value:new THREE.Color()}},
 vertexShader:`varying vec3 vN;void main(){vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 sunDir,litCol,dimCol;varying vec3 vN;void main(){vec3 n=normalize(vN);gl_FragColor=vec4(mix(dimCol,litCol,smoothstep(-.35,.75,n.y*.75+dot(n,sunDir)*.45)),1.);
 #include <colorspace_fragment>
}`});
const waterPaint=new THREE.ShaderMaterial({uniforms:{...SHARED,low:{value:new THREE.Color()},top:{value:new THREE.Color()},glow:{value:new THREE.Color()},star:{value:new THREE.Vector3()}},
 vertexShader:`varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform vec3 low,top,glow,star,haze;uniform float time,stretch;varying vec3 vP;
void main(){vec3 v=normalize(vP-cameraPosition);float flat_=pow(1.-abs(v.y),3.);vec2 p=vP.xz/stretch;float w=sin(p.x*1.1+p.y*3.1+time*.9)+sin(p.x*-.7+p.y*4.3-time*.7)+sin(p.y*7.+time*1.3+sin(p.x*.8)*2.);vec3 c=mix(mix(top,vec3(.02,.12,.18),.45),low,flat_*.8);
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
/** Красит форму целиком в один цвет или в цвет, который зависит от грани. lit отмечает окна. */
const tinted=(g,color,lit=0)=>{const q=g.index?g.toNonIndexed():g;q.computeVertexNormals();q.deleteAttribute('uv');const p=q.attributes.position,n=p.count,t=new Float32Array(n*3),l=new Float32Array(n).fill(lit),c=new THREE.Color();for(let i=0;i<n;i+=3){if(typeof color==='function')color(c,(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3,(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3,q.attributes.normal.getY(i));else c.set(color);for(let j=0;j<3;j++)c.toArray(t,(i+j)*3)}q.setAttribute('tint',new THREE.BufferAttribute(t,3));q.setAttribute('lit',new THREE.BufferAttribute(l,1));return q};
const cone=(r,h,n,y=0)=>new THREE.ConeGeometry(r,h,n,1,true).translate(0,y+h/2,0),tube=(a,b,h,n,y=0)=>new THREE.CylinderGeometry(a,b,h,n,1,true).translate(0,y+h/2,0),cube=(w,h,d,x=0,y=0,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z),ball=(r,k=1)=>new THREE.IcosahedronGeometry(r,k);
const placed=(parts,x,y,z,{turn=0,size=1}={})=>parts.map(g=>g.scale(size,size,size).rotateY(turn).translate(x,y,z));
const shade=(c,k)=>new THREE.Color(c).multiplyScalar(k);

/** Угол от направления на дальнюю стену: справа больше нуля, слева меньше. */
const bearing=(x,z)=>Math.atan2(x,-z);
/** Озеро в долине прямо за дальней стеной: в нём отражается солнце. */
const LAKE={x:10,z:-112,w:46,d:25},inLake=(x,z)=>hypot((x-LAKE.x)/LAKE.w,(z-LAKE.z)/LAKE.d)+.16*(noise(x*.09,z*.09,4)-.5);
/** Деревня слева за цехом: к ней ведёт дорожка от двери. */
const VILLAGE={x:-74,z:-52,r:25};
const calm=(x,z)=>smooth(VILLAGE.r*.8,VILLAGE.r*1.7,hypot(x-VILLAGE.x,z-VILLAGE.z));
/** Высота земли. В долине за дальней стеной горы низкие, чтобы было видно солнце, а по сторонам они высокие. */
const height=(x,z)=>{const r=hypot(x,z),a=abs(bearing(x,z)),open=smooth(.3,.85,a),hills=smooth(70,118,r)*calm(x,z)*(2+9*noise(x*.028,z*.028,1))*mix(.32,1,open),peaks=smooth(168,222,r)*mix(.2,1,open)*(4+52*ridge(x*.0145,z*.0145,7)**1.9),lake=smooth(1.35,.8,inLake(x,z));return mix(hills+peaks,-2.6,lake)};
const ground=()=>{const N=168,R=[0,20,40,54,64,72,80,88,96,103,110,117,124,132,141,150,160,170,180,190,200,210,220,231,EDGE],at=[];const pt=(i,j)=>{const r=R[j],k=j&&j<R.length-1?1:0,a=(i%N)/N*TURN+(j%2)*TURN/N/2,q=r+k*(hash(i%N,j,3)-.5)*min(5,r*.06),x=sin(a)*q,z=-cos(a)*q;return [x,r<60?0:height(x,z),z]};
 for(let j=0;j<R.length-1;j++)for(let i=0;i<N;i++){const a=pt(i,j),b=pt(i+1,j),c=pt(i,j+1),d=pt(i+1,j+1);if(j)at.push(...(j%2?[a,b,d]:[a,b,c]).flat());at.push(...(j%2?[a,d,c]:[b,d,c]).flat())}
 // У треугольников лицо должно смотреть вверх.
 for(let i=0;i<at.length;i+=9){const [ax,,az,bx,,bz,cx,,cz]=at.slice(i,i+9);if((bz-az)*(cx-ax)-(bx-ax)*(cz-az)<0)for(let k=0;k<3;k++)[at[i+3+k],at[i+6+k]]=[at[i+6+k],at[i+3+k]]}
 const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)),meadow=['#86b24e','#79a94a','#93b957','#6f9f4a'].map(c=>new THREE.Color(c)),wood=new THREE.Color('#4c7a42'),rock=['#8d8a96','#777a8c','#9c948f'].map(c=>new THREE.Color(c)),snow=new THREE.Color('#f4f7ff');
 return tinted(g,(c,x,y,z,up)=>{const r=hypot(x,z),k=hash(floor(x*3),floor(z*3),8);c.copy(meadow[0]).lerp(meadow[1+floor(noise(x*.05,z*.05,2)*2.99)],.35+.65*noise(x*.09,z*.09,6));if(r<78)c.copy(meadow[0]);c.lerp(wood,smooth(84,130,r)*.7);const stone=smooth(9,16,y+(k-.5)*6);if(stone)c.lerp(rock[floor(k*2.99)],stone);const white=smooth(19,24,y+(k-.5)*6+up*3);if(white&&up>.3)c.lerp(snow,white);c.multiplyScalar(r<78?1:.95+k*.1)})};

/** Ёлка и круглое дерево. Стволы видны только у ближних. */
const pine=(r,near)=>{const h=mix(5.5,9.5,r()),w=mix(1.5,2.3,r()),c=['#2f6e47','#2a6350','#3b7a48','#356b3c'][floor(r()*4)],n=near?7:6;return [tinted(cone(w,h*.5,n,h*.1),shade(c,.86)),tinted(cone(w*.8,h*.44,n,h*.34),c),tinted(cone(w*.55,h*.4,n,h*.6),shade(c,1.16)),...(near?[tinted(tube(.2,.26,h*.14,5),'#6b4a30')]:[])]};
const leafy=(r,near)=>{const h=mix(3.6,5.6,r()),w=mix(1.5,2.3,r()),c=['#6fa544','#84b04a','#5c9646','#a3b04a'][floor(r()*4)];return [tinted(ball(w).scale(1,.92,1).translate(0,h,0),c),tinted(ball(w*.72).translate(w*.62,h-.5,w*.2),shade(c,.88)),tinted(ball(w*.6).translate(-w*.55,h-.7,-w*.2),shade(c,.94)),...(near?[tinted(tube(.16,.26,h,5),'#7a5638')]:[])]};
const forest=()=>{const r=dice(17),out=[];for(let i=0;out.length<3200&&i<2600;i++){const a=r()*TURN,d=CLEARING+4+r()**1.25*100,x=sin(a)*d,z=-cos(a)*d,open=1-smooth(.12,.42,abs(bearing(x,z)-.12)),thick=noise(x*.045,z*.045,12);if(inLake(x,z)<1.3||calm(x,z)<.35||r()>smooth(.28,.6,thick)*mix(1,.16,open)||open>.5&&d<84)continue;
  const y=height(x,z);if(y>17)continue;out.push(...placed((r()<.76?pine:leafy)(r,d<92),x,y-.25,z,{turn:r()*TURN,size:mix(.8,1.2,r())}))}return out};

/** Домик гномов: круглые стены, высокая шапка крыши, труба и окна, которые вечером светятся. */
const house=(r,big=1)=>{const w=mix(1.9,2.7,r())*big,h=mix(2,2.9,r())*big,roof=['#b5452f','#c26a2c','#2f7d7a','#7a4f9a','#a8622a'][floor(r()*5)],wall=['#f0e0bf','#e8d2a8','#f3e8d2'][floor(r()*3)],n=10,out=[tinted(tube(w*.94,w,h,n),wall),tinted(tube(w*1.02,w*1.06,h*.16,n),'#8f7f78'),tinted(cone(w*1.42,w*1.75,n,h*.93),roof),tinted(cone(w*.62,w*.95,n,h*.93+w*.98),shade(roof,1.18)),tinted(tube(.2*big,.24*big,w*1.2,6).translate(w*.72,h+w*.35,0),'#6b5a58'),tinted(cube(.9*big,1.5*big,.2,0,0,w*.96),'#7a4a2a')];
 for(let i=1;i<5;i++)out.push(tinted(cube(.62*big,.72*big,.2,0,h*.4,w*.95).rotateY(i*TURN/5),'#6f5a3c',1));return out};
const village=()=>{const r=dice(5),out=[],spots=[];for(let i=0;i<400&&spots.length<13;i++){const a=r()*TURN,d=r()**.6*VILLAGE.r*.86,x=VILLAGE.x+cos(a)*d,z=VILLAGE.z+sin(a)*d;if(spots.every(([p,q])=>hypot(p-x,q-z)>8.2)&&abs(z-VILLAGE.z)>3.4)spots.push([x,z])}
 spots.forEach(([x,z],i)=>out.push(...placed(house(r,i?1:1.5),x,-.1,z,{turn:bearing(-x,-z)+PI+mix(-.5,.5,r())})));for(let i=0;i<24;i++){const a=r()*TURN,d=VILLAGE.r*mix(.75,1.05,r());out.push(...placed(leafy(r,true),VILLAGE.x+cos(a)*d,-.2,VILLAGE.z+sin(a)*d,{turn:r()*6,size:mix(.55,.85,r())}))}return out};
/** Мельница на холме справа. Крылья крутятся отдельно. */
const MILL={x:78,z:-68};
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
const ribbon=(points,w,y)=>{const c=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,y,z))),n=60,at=[],side=t=>{const p=c.getPointAt(t),d=c.getTangentAt(t),k=w/2*(1+.12*sin(t*47)+.08*sin(t*91));return [[p.x-d.z*k,y,p.z+d.x*k],[p.x+d.z*k,y,p.z-d.x*k]]};for(let i=0;i<n;i++){const [a,b]=side(i/n),[d,e]=side((i+1)/n);at.push(...a,...d,...b,...b,...d,...e)}
 for(let i=0;i<at.length;i+=9){const [ax,,az,bx,,bz,cx,,cz]=at.slice(i,i+9);if((bz-az)*(cx-ax)-(bx-ax)*(cz-az)<0)for(let k=0;k<3;k++)[at[i+3+k],at[i+6+k]]=[at[i+6+k],at[i+3+k]]}return [c,new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3))]};
/** Что растёт и стоит вокруг цеха: дорожка с фонарями, трава, цветы, кусты и камни. Всё низкое, чтобы не закрывать цех. */
const yard=({W,D,door,stretch})=>{const r=dice(9),out=[],w=W/2,d=D/2,gate=[-w-2.2,door.z],end=[VILLAGE.x*stretch,VILLAGE.z*stretch],bend=min(door.z,0)-6;
 const [way,path]=ribbon([gate,[-w-9,door.z],[-w-15,mix(door.z,bend,.45)],[mix(-w-15,end[0],.5),mix(bend,end[1],.55)],end],2.3,.05),line=Array.from({length:40},(_,i)=>way.getPointAt(i/39)),clear=(x,z,m=1.7)=>line.every(p=>hypot(p.x-x,p.z-z)>m);
 out.push(tinted(path,(c,x,y,z)=>c.set('#d8bf90').multiplyScalar(.9+.2*hash(floor(x*2),floor(z*2),1))));
 const spot=(from,to)=>{for(;;){const a=r()*TURN,k=from+r()*(to-from),x=sin(a)*(w+k),z=cos(a)*(d+k);if((abs(x)>w+1||abs(z)>d+1)&&clear(x,z))return [x,z]}};
 const blade=(c,h,n)=>Array.from({length:n},(_,i)=>tinted(cone(.09,h*mix(.7,1.1,r()),3).rotateX(mix(-.35,.35,r())).rotateZ(mix(-.35,.35,r())).translate((r()-.5)*.5,0,(r()-.5)*.5),shade(c,mix(.85,1.15,r()))));
 for(let i=0;i<430;i++){const [x,z]=spot(1.2,34);out.push(...placed(blade(['#5f9440','#8fbf57','#6fa648'][i%3],mix(.35,.75,r()),4),x,0,z))}
 // Цветы растут полянками.
 for(let i=0;i<34;i++){const [x,z]=spot(2,26),c=['#ffd84d','#ff8fa8','#ffffff','#b79bff','#ff9d4d','#7fc8ff'][i%6];for(let k=0;k<11;k++){const p=x+(r()-.5)*4.4,q=z+(r()-.5)*4.4;if((abs(p)<w+1&&abs(q)<d+1)||!clear(p,q))continue;const h=mix(.28,.5,r());out.push(tinted(tube(.02,.02,h,3).translate(p,0,q),'#5f9440'),tinted(new THREE.OctahedronGeometry(.13).scale(1,.62,1).translate(p,h,q),c))}}
 for(let i=0;i<30;i++){const [x,z]=spot(.9,20),s=mix(.45,.85,r()),c=['#4f8a41','#5f9a45','#3f7d46'][i%3];out.push(...placed([tinted(ball(1).scale(1,.75,1).translate(0,.45,0),c),tinted(ball(.75).scale(1,.75,1).translate(.8,.3,.2),shade(c,.88)),tinted(ball(.65).scale(1,.75,1).translate(-.7,.25,.3),shade(c,1.1))],x,0,z,{turn:r()*6,size:s}))}
 for(let i=0;i<26;i++){const [x,z]=spot(1.5,30);out.push(...placed([tinted(new THREE.DodecahedronGeometry(1).scale(1,.62,.85).translate(0,.25,0),['#a9a29c','#8f8b8e','#b8afa2'][i%3])],x,0,z,{turn:r()*6,size:mix(.2,.62,r())}))}
 // Фонари вдоль дорожки загораются вечером вместе с окнами деревни.
 for(let i=0;i<5;i++){const t=.05+i*.085,p=way.getPointAt(t),q=way.getTangentAt(t),s=i%2?1:-1;out.push(...placed([tinted(tube(.05,.08,2.1,6),'#5a4a48'),tinted(tube(.16,.2,.2,6),'#7a6a58'),tinted(tube(.17,.13,.4,6,2.1),'#d9b27a',1),tinted(cone(.26,.26,6,2.5),'#b5792f')],p.x-q.z*1.7*s,0,p.z+q.x*1.7*s))}
 return mergeGeometries(out)};

export class Outside{
 constructor(){
  const g=this.g=new THREE.Group(),far=this.far=new THREE.Group(),mesh=(parts,m=land)=>new THREE.Mesh(Array.isArray(parts)?mergeGeometries(parts):parts,m);
  this.sky=new THREE.Group();const dome=mesh(new THREE.SphereGeometry(SKY,48,32),skyPaint);dome.renderOrder=-3;this.sky.add(dome);
  const r=dice(3),at=[],spark=[];for(let i=0;i<1500;i++){const a=r()*TURN,y=.01+r()**1.4*.98,q=Math.sqrt(1-y*y);at.push(cos(a)*q*SKY*.98,y*SKY*.98,sin(a)*q*SKY*.98);const big=r()**7;spark.push(mix(1.6,4.6,big),mix(.35,1,r()*.6+big*.4),mix(.6,2.6,r()))}
  const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)).setAttribute('spark',new THREE.Float32BufferAttribute(spark,3)),starPaint);stars.renderOrder=-2;this.sky.add(stars);
  far.add(mesh([ground(),...forest(),...village(),...placed(mill(),MILL.x,height(MILL.x,MILL.z)-.3,MILL.z,{turn:-.75})]));
  const lake=mesh(new THREE.CircleGeometry(1,48).rotateX(-PI/2),waterPaint);lake.scale.set(LAKE.w*1.4,1,LAKE.d*1.45);lake.position.set(LAKE.x,-.5,LAKE.z);
  this.sails=mesh(sails());const arm=new THREE.Group();arm.position.set(MILL.x-sin(.75)*2.6,height(MILL.x,MILL.z)+8.6,MILL.z+cos(.75)*2.6);arm.rotation.y=-.75;arm.add(this.sails);this.ship=mesh(airship());this.puffs=mesh(clouds(),cloudPaint);far.add(lake,arm,this.ship,this.puffs);
  far.position.y=GROUND;this.lawn=new THREE.Group();this.lawn.position.y=GROUND;g.add(this.sky,far,this.lawn);g.traverse(o=>o.frustumCulled=false);this.time=40;this.live(0);
 }
 /** Готовит пейзаж к залу: растягивает его, чтобы камера не упёрлась в лес, и заново строит двор. */
 fit({W,D,door},reach){const k=this.stretch=max(1,reach/CLEARING);this.far.scale.setScalar(k);SHARED.stretch.value=k;SHARED.hall.value.set(W/2+.3,D/2+.3);this.lawn.children.forEach(o=>o.geometry.dispose());this.lawn.clear();this.lawn.add(new THREE.Mesh(yard({W,D,door,stretch:k}),land));return 2*SKY*k}
 /** Красит всё под этот час. look приходит из daytime.js. */
 set(look){const {sky,glow,haze,land:[a,b,c],cloud,sun,sunAt,moonAt,stars,lights}=look,u=SHARED,s=skyPaint.uniforms;u.sunDir.value.set(...sun[2]).normalize();u.sunCol.value.copy(a).multiplyScalar(.82);u.above.value.copy(b).multiplyScalar(.62);u.below.value.copy(c).multiplyScalar(.6);u.haze.value.copy(haze);u.windows.value=lights;
  s.top.value.copy(sky[0]);s.mid.value.copy(sky[1]);s.low.value.copy(sky[2]);s.glow.value.copy(glow[0]).multiplyScalar(glow[1]);s.sunAt.value.copy(sunAt);s.moonAt.value.copy(moonAt);s.disc.value.copy(glow[0]).lerp(new THREE.Color('#fffbe6'),.72);waterPaint.uniforms.star.value.copy(sunAt.y>-.08?sunAt:moonAt);cloudPaint.uniforms.litCol.value.copy(cloud[0]);cloudPaint.uniforms.dimCol.value.copy(cloud[1]);starPaint.uniforms.power.value=stars}
 /** Облака плывут, мельница крутится, дирижабль летит, звёзды мерцают. */
 live(dt){const t=this.time+=dt;SHARED.time.value=t;this.puffs.rotation.y=-t*.0016;this.sails.rotation.z=t*.45;const a=t*.018;this.ship.position.set(sin(a)*128,31+sin(t*.35)*.7,-cos(a)*128);this.ship.rotation.y=-a;this.ship.rotation.z=sin(t*.3)*.015}
 /** Небо стоит вокруг камеры. */
 follow(cam,dots){this.sky.position.copy(cam.position);const k=min(1,(cam.far*.9)/SKY);this.sky.scale.setScalar(k);starPaint.uniforms.scale.value=dots}
}
