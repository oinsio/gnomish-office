// То, что есть только у робособаки: луч из стекла, отрезок ленты, через который она прыгает, и площадка зарядки.
import * as THREE from 'three';import {V,turn,put,slab,rounded} from './robot-parts.js';import {bolt} from './robot-body.js';import {mesh,box,join} from './robot-props.js';import {materials,CYAN} from './robot-look.js';import {BELT,PAD} from './robodog-moves.js';
const {PI,sin,cos}=Math,steel=materials('white','#2b4c9f').rail,light=(color,k)=>new THREE.MeshStandardMaterial({color:'#000000',emissive:color,emissiveIntensity:k,roughness:.4}),AMBER='#ffa63d';
// ─── Луч ───
/** Насколько широк луч у самого стекла и сколько в нём столбцов. */
const SLOT=.3,COLS=24,GREEN=new THREE.Color('#3dff8b'),RED=new THREE.Color('#ff2a1c');
/** Плоский луч из стекла. live ставит его: from — откуда он идёт, to.at — середина полосы на кубе, to.across — половина полосы, to.on — яркость, to.ring — размер метки вокруг точки, bad — красный ли луч. */
export const beam=()=>{const g=new THREE.Group(),sheet=new THREE.PlaneGeometry(1,1,COLS,1),color=new THREE.Color(),u={color:{value:color},on:{value:0},t:{value:0}},fan=new THREE.Mesh(sheet,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:u,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 color;uniform float on,t;varying vec2 q;void main(){float edge=pow(abs(q.x*2.-1.),6.);float lines=.75+.25*sin(q.x*130.+sin(t*2.)*3.);float run=.85+.15*sin(q.y*30.+t*14.);gl_FragColor=vec4(color*on*(.16*lines*run+.5*edge)*(.35+.65*(1.-q.y)),1.);}'}));
 // Полоса и метка на кубе не прибавляют свет, а закрывают его, иначе поверх голубого куба они становятся белыми.
 const glow=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}),line=new THREE.Mesh(new THREE.BoxGeometry(1,.0055,.004),glow),ring=new THREE.Mesh(new THREE.TorusGeometry(.05,.006,8,48),glow);fan.frustumCulled=false;g.add(fan,line,ring);
 g.userData.live=(from,to,bad,t)=>{g.visible=to.on>.01;if(!g.visible)return;const at=V(...to.at),side=V(...to.across,0),p=sheet.attributes.position;color.copy(GREEN).lerp(RED,bad);glow.color.copy(color).multiplyScalar(1.2);glow.opacity=to.on;color.multiplyScalar(1.5);u.on.value=to.on;u.t.value=t;
  for(let i=0;i<=COLS;i++){const k=i/COLS*2-1,a=from.clone().addScaledVector(side,k*SLOT),b=at.clone().addScaledVector(side,k);p.setXYZ(i,a.x,a.y,a.z);p.setXYZ(i+COLS+1,b.x,b.y,b.z)}p.needsUpdate=true;
  line.position.copy(at).z-=.004;line.scale.x=2*side.length();line.rotation.z=Math.atan2(side.y,side.x);ring.position.copy(line.position);ring.scale.setScalar(Math.max(.001,to.ring));ring.visible=to.ring>.01};return g};
// ─── Лента ───
/** Отрезок ленты поперёк пути собаки: гладкое тёмное полотно, стальные борта, светящиеся края и две пары ног. */
const belt=()=>{const g=new THREE.Group(),L=1.7,{top,half}=BELT,both=f=>[1,-1].flatMap(f),edge=light(CYAN,1.25),amber=light(AMBER,1.5);
 const cloth=new THREE.MeshPhysicalMaterial({color:'#1b2029',roughness:.5,specularIntensity:.25});g.add(mesh(box(L,.05,2*half-.1,.012,[0,top-.027,0]),cloth));
 g.add(mesh(join(both(k=>[box(L+.02,.15,.05,.01,[0,top-.071,k*(half-.025)]),box(.05,.2,.11,.01,[k*(L/2-.28),top-.2,half-.085]),box(.05,.2,.11,.01,[k*(L/2-.28),top-.2,-half+.085])])),'hull'),mesh(join([box(L-.06,.05,2*half-.12,.01,[0,top-.12,0])]),'dark'));
 // Свет лежит в канавке сверху борта, а янтарная линия сбоку, как на столах.
 g.add(mesh(join(both(k=>box(L,.008,.014,.003,[0,top+.004,k*(half-.022)]))),edge),mesh(join(both(k=>box(L-.3,.011,.006,.002,[0,top-.062,k*(half+.001)]))),amber));
 // Ноги стоят парами на широких пятках, и каждую пару связывает перекладина.
 const leg=[];for(const x of [1,-1]){for(const z of [1,-1])leg.push(box(.07,top-.2,.07,.012,[x*(L/2-.28),(top-.2)/2+.02,z*(half-.085)]));}g.add(mesh(join(leg),'metal'),mesh(join([1,-1].flatMap(x=>[box(.04,.05,2*half-.2,.008,[x*(L/2-.28),.24,0]),...[1,-1].map(z=>put(turn([[0,0],[.075,0],[.075,.012],[.05,.03],[.046,.045],[0,.045]],{seg:36}),[x*(L/2-.28),0,z*(half-.085)]))])),'gun'));
 g.add(mesh(join([1,-1].flatMap(z=>[-.72,-.36,0,.36,.72].map(x=>put(bolt(.011),[x,top-.105,z*half],[0,0,z])))),steel));
 // Торцы отрезка закрыты крышками.
 g.add(mesh(join(both(k=>box(.022,.16,2*half+.004,.006,[k*(L/2+.012),top-.074,0]))),'metal'));return g};
// ─── Площадка зарядки ───
/** Низкий круг с решёткой. В середине выступает разъём, на который собака ложится животом. Ободок горит тем ярче, чем больше p.charge, и дышит. */
const pad=()=>{const g=new THREE.Group(),{r,top}=PAD,rim=light(CYAN,.4),plate=new THREE.MeshPhysicalMaterial({color:'#2a313c',roughness:.6,specularIntensity:.3}),pins=light(AMBER,1.3),T=top-.004;
 g.add(mesh(turn([[0,0],[r+.018,0],[r+.018,.008],[r-.012,top-.002],[r-.035,top],[r-.035,T],[0,T]],{seg:120,round:.003}),'hull'),mesh(turn([[r-.034,T-.002],[r-.02,T-.002],[r-.02,top+.0015],[r-.034,top+.0015]],{seg:120,round:.001}),rim),mesh(turn([[r+.014,.001],[r+.024,.001],[r+.024,.006],[r+.014,.006]],{seg:120,round:.001}),rim));
 // Верх: тёмная плита с прорезями, как под капсулой на картинке, и стальное кольцо.
 g.add(mesh(turn([[0,T-.003],[r-.05,T-.003],[r-.05,top],[0,top]],{seg:96,round:.0015}),plate),mesh(turn([[.395,top-.001],[.415,top-.001],[.413,top+.0015],[.397,top+.0015]],{seg:96,round:.0006}),steel));const slots=[];for(let i=-9;i<=9;i++){const z=i*.04,w=2*Math.sqrt(.375**2-z*z);if(w>.1)for(const k of Math.abs(z)<.2?[1,-1]:[0]){const l=k?w/2-.1:w,x=k*(.1+l/2);slots.push(new THREE.BoxGeometry(l,.0012,.013).translate(x,top+.0002,z))}}g.add(mesh(join(slots),'dark'));
 // Разъём: низкая подушка с двумя пружинными контактами.
 const block=(w,d,h,y,e)=>slab(rounded([[-d,-w],[d,-w],[d,w],[-d,w]],e),h,{bevel:.004}).rotateZ(PI/2).translate(0,y+h/2,-.03);g.add(mesh(block(.066,.15,.048,top-.002,.03),'metal'),mesh(block(.05,.132,.006,top+.045,.022),'dark'),mesh(join([1,-1].map(k=>box(.016,.006,.16,.002,[k*.022,top+.053,-.03]))),steel),mesh(join([1,-1].map(k=>box(.03,.004,.008,.001,[0,top+.0515,-.03+k*.105]))),rim));
 // По бокам три янтарные метки, как у капсулы.
 g.add(mesh(join([0,1,2,3,4,5].map(i=>{const a=(i+.5)*PI/3,q=r+.001;return box(.05,.0045,.006,.001,[0,0,0]).rotateX(-.75).rotateY(a).translate(q*sin(a),.0195,q*cos(a))})),pins));
 g.userData.live=({charge},t)=>{rim.emissiveIntensity=.16+charge*(1.7+.7*sin(t*1.6))};return g};
const MAKE={belt,pad};
/** Предмет для движения собаки: dogGear('belt'). */
export const dogGear=name=>MAKE[name]();
