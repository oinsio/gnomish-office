// Комната мастерской: пол, стены, окна, дверь, потолок и каменное основание. Краски комнаты задаёт тема, а свет в окнах и лампах задаёт время суток.
// Кусок стены шириной 4 метра стоит на полу, лицо у него смотрит по Z. Штукатурка лежит на Z = FACE.
import * as THREE from 'three';
import {block,bolt,collar,face,gear,item,link,pipe,put,sheet,turn,turned} from './metal.js';
import {boxed,cord,dice,drawn,mix,sag,smooth,soft} from './soft.js';

const {PI,sin,cos,abs,max,min}=Math,TURN=2*PI,BOTH=[-1,1];
export const BAY=4,HIGH=4,FACE=.2;

// ─── Рисунки ───
const gray=k=>{const v=Math.round(max(0,min(1,k))*255);return `rgb(${v},${v},${v})`};
/** Шестерёнка на рисунке. */
export const cog=(x,a,b,r,{teeth=12,turn=0,hole=.5}={})=>{x.beginPath();for(let i=0;i<teeth*4;i++){const w=turn+(i-1.5+(i%4===0?.35:i%4===3?-.35:0))/(teeth*4)*TURN,q=i%4===1||i%4===2?r:r*.8;x[i?'lineTo':'moveTo'](a+cos(w)*q,b+sin(w)*q)}x.closePath();x.moveTo(a+r*hole,b);x.arc(a,b,r*hole,0,TURN,true);x.fill('evenodd')};
/** Куб на рисунке: три видимые грани. */
export const cubeMark=(x,a,b,R,[top,left,right])=>{const H=R*.866;for(const [c,p] of [[top,[[0,0],[H,-R/2],[0,-R],[-H,-R/2]]],[left,[[0,0],[-H,-R/2],[-H,R/2],[0,R]]],[right,[[0,0],[H,-R/2],[H,R/2],[0,R]]]]){x.fillStyle=c;x.beginPath();p.forEach(([u,v],i)=>x[i?'lineTo':'moveTo'](a+u,b+v));x.fill()}};
/** Волокна дерева на доске: x, y, ширина и высота доски, свет и случай. */
const grain=(x,a,b,w,h,tone,r,along=true)=>{x.save();x.beginPath();x.rect(a,b,w,h);x.clip();x.fillStyle=gray(tone);x.fillRect(a,b,w,h);const long=along?w:h,wide=along?h:w;for(let i=0;i<wide/3.2;i++){const q=r()*wide,k=tone*mix(.84,1.08,r());x.strokeStyle=gray(k);x.globalAlpha=mix(.2,.6,r());x.lineWidth=mix(.8,3.4,r());const s=mix(1,wide*.06,r()),p=r()*7;x.beginPath();for(let j=0;j<=10;j++){const u=j/10*long,v=q+s*sin(j*.7+p);if(along)x[j?'lineTo':'moveTo'](a+u,b+v);else x[j?'lineTo':'moveTo'](a+v,b+u)}x.stroke()}
 x.globalAlpha=1;x.restore()};
/** Щель между досками: тёмная черта и светлая кромка рядом. */
const seam=(x,a,b,w,h)=>{x.fillStyle='#00000073';x.fillRect(a,b,w,h);x.fillStyle='#ffffff38';if(w>h)x.fillRect(a,b+h,w,h*.7);else x.fillRect(a+w,b,w*.7,h)};
/** Широкие доски пола. Один рисунок на 4 метра, края сходятся. Концы досок прибиты гвоздями с круглыми шляпками. */
const planks=(x,s)=>{const r=dice(41),n=10,h=s/n;for(let j=0;j<n;j++){const shift=(j*.37%1)*s;for(const k of [0,1]){const w=s*(k?.45:.55),a=(shift+(k?s*.55:0))%s,tone=mix(.8,.97,r()),seed=1+r()*1e6|0;for(const q of [a,a-s]){grain(x,q,j*h,w,h,tone,dice(seed));seam(x,q,j*h,3,h);for(const u of [q+16,q+w-13])for(const v of [.22,.78]){x.fillStyle='#00000080';x.beginPath();x.arc(u,j*h+h*v,5.4,0,7);x.fill();x.fillStyle='#ffffffb0';x.beginPath();x.arc(u-1,j*h+h*v-1.3,3.3,0,7);x.fill()}}}seam(x,0,j*h,s,3)}};
/** Паркет ёлкой для участков. Рисунок на 2 метра. */
const chevron=(x,s)=>{const r=dice(6),cols=4,w=s/cols,n=12,h=s/n,tones=Array.from({length:cols*n},()=>mix(.78,1,r()));for(let c=0;c<cols;c++){x.save();x.beginPath();x.rect(c*w,0,w,s);x.clip();const k=c%2?1:-1;for(let j=-4;j<n+4;j++){const y=j*h,t=tones[c*n+(j+n)%n],p=()=>{x.beginPath();x.moveTo(c*w,y+(k>0?0:w*.62));x.lineTo((c+1)*w,y+(k>0?w*.62:0));x.lineTo((c+1)*w,y+(k>0?w*.62:0)+h);x.lineTo(c*w,y+(k>0?0:w*.62)+h);x.closePath()};p();x.fillStyle=gray(t);x.fill();x.save();p();x.clip();const q=dice(c*97+((j+n)%n)*13);for(let i=0;i<9;i++){const v=y+q()*h;x.strokeStyle=gray(t*mix(.82,1.1,q()));x.globalAlpha=.45;x.lineWidth=mix(1,3,q());x.beginPath();x.moveTo(c*w,v+(k>0?0:w*.62));x.lineTo((c+1)*w,v+(k>0?w*.62:0));x.stroke()}x.restore();p();x.strokeStyle='#00000066';x.lineWidth=2.6;x.stroke()}x.restore();seam(x,c*w,0,3,s)}};
/** Вертикальные доски панели. Рисунок на 1,6 метра. */
const boards=(x,s)=>{const r=dice(12),n=8,w=s/n;for(let i=0;i<n;i++){grain(x,i*w,0,w,s,mix(.84,1,r()),r,false);seam(x,i*w,0,4,s)}};
const beamWood=(x,s)=>grain(x,0,0,s,s,.93,dice(3));
/** Штукатурка с бледным тиснением: полоски, шестерёнки и ромбики кристаллов. Рисунок на метр. */
const paper=(x,s)=>{x.fillStyle=gray(.955);x.fillRect(0,0,s,s);x.fillStyle='#ffffff';x.globalAlpha=.6;x.fillRect(0,0,s/2,s);x.globalAlpha=.16;x.fillStyle='#3a2a1c';for(const a of [0,s/2])x.fillRect(a,0,s*.008,s);const gem=(a,b,q)=>{x.beginPath();x.moveTo(a,b-q);x.lineTo(a+q*.62,b);x.lineTo(a,b+q);x.lineTo(a-q*.62,b);x.fill()};x.globalAlpha=.1;cog(x,s*.25,s*.25,s*.105,{teeth:12});gem(s*.25,s*.25,s*.036);cog(x,s*.75,s*.75,s*.105,{teeth:12});gem(s*.75,s*.75,s*.036);gem(s*.25,s*.75,s*.06);gem(s*.75,s*.25,s*.06);x.globalAlpha=1};
/** Коврик-шестерёнка: на рисунке один зубец, слева направо идёт угол, снизу вверх расстояние от середины. */
const rings=(x,s)=>{const band=(a,b,k)=>{x.fillStyle=gray(k);x.fillRect(0,s*(1-b),s,s*(b-a))};band(0,1,.74);band(.2,.24,1);band(.24,.5,.6);band(.5,.53,1);band(.92,.96,1);x.fillStyle=gray(1);x.beginPath();x.moveTo(s*.5,s*.12);x.lineTo(s*.86,s*.42);x.lineTo(s*.14,s*.42);x.fill();x.fillStyle=gray(.6);x.beginPath();x.moveTo(s*.5,s*.2);x.lineTo(s*.7,s*.38);x.lineTo(s*.3,s*.38);x.fill();const r=dice(5);for(let i=0;i<700;i++){x.fillStyle=r()<.5?'#00000018':'#ffffff20';x.fillRect(r()*s,r()*s,2,mix(3,8,r()))}};
/** Каменная кладка основания. Рисунок на метр. */
const stones=(x,s)=>{const r=dice(8),n=3,h=s/n;x.fillStyle=gray(.5);x.fillRect(0,0,s,s);for(let j=0;j<n;j++){const m=3,w=s/m,shift=j%2?w/2:0;for(let i=0;i<=m;i++){const t=mix(.76,1,dice(j*7+i%m)()),a=i*w-shift;x.fillStyle=gray(t);x.beginPath();x.roundRect(a+6,j*h+6,w-12,h-12,14);x.fill();x.fillStyle='#ffffff30';x.fillRect(a+16,j*h+9,w-32,5);x.fillStyle='#00000030';x.fillRect(a+16,j*h+h-14,w-32,6);for(let k=0;k<26;k++){x.fillStyle=r()<.5?'#00000014':'#ffffff18';x.fillRect(a+10+r()*(w-26),j*h+10+r()*(h-24),mix(3,12,r()),3)}}}};

// ─── Краски ───
const surface=(size,draw,o)=>()=>new THREE.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.8,map:drawn(size,draw),...o});
/** Свечение вокруг лампы: шар, у которого середина ярче, а край прозрачный. Он одинаковый с любой стороны. */
export const haloPaint=()=>new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{tone:{value:new THREE.Color('#ff9a3c')},power:{value:1}},
 vertexShader:`varying vec3 vN,vV;void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
vec4 e=modelViewMatrix*p;vN=normalize(normalMatrix*n);vV=normalize(-e.xyz);gl_Position=projectionMatrix*e;}`,
 fragmentShader:`uniform vec3 tone;uniform float power;varying vec3 vN,vV;void main(){float k=max(dot(normalize(vN),normalize(vV)),0.);gl_FragColor=vec4(sqrt(tone)*power*(pow(k,9.)*.5+pow(k,3.)*.16),1.);}`});
/** Чистый металл комнаты. На верстаках металл с патиной, а стены гномы держат в чистоте. */
const metal=(color,roughness,metalness)=>()=>new THREE.MeshStandardMaterial({color,vertexColors:true,roughness,metalness});
const MAKERS={plaster:surface(512,paper,{roughness:.95}),panel:surface(512,boards,{roughness:.6}),beam:surface(512,beamWood,{roughness:.65}),trim:surface(512,beamWood,{roughness:.6}),planks:surface(2048,planks,{roughness:.58}),inlay:surface(1024,chevron,{roughness:.55}),inlayB:surface(1024,chevron,{roughness:.55}),stone:surface(512,stones,{roughness:.95}),
 lidwood:surface(1024,planks,{roughness:.9}),lidbeam:surface(512,beamWood,{roughness:.8}),mat:surface(256,rings,{roughness:.98}),
 cloth:()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0,side:THREE.DoubleSide}),flag:()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0,side:THREE.DoubleSide}),leaf:()=>new THREE.MeshStandardMaterial({color:'#5f9a48',vertexColors:true,roughness:.8,metalness:0,side:THREE.DoubleSide}),bloom:()=>new THREE.MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness:.8,metalness:0}),
 pane:()=>new THREE.MeshStandardMaterial({color:'#cfeeff',vertexColors:true,transparent:true,opacity:.12,roughness:.05,metalness:.2,depthWrite:false}),
 dim:()=>new THREE.MeshBasicMaterial({color:'#1a0f1c',vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}),
 bulb:()=>new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}),halo:haloPaint,
 spill:()=>new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),
 shine:metal('#d99a3e',.3,.62),plate:metal('#5d6270',.42,.55),coppery:metal('#c4683a',.32,.6),chrome:metal('#b9bcc8',.28,.7),
 trail:()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:0}),enamel:()=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.1})};
const made={},paint=name=>made[name]??=MAKERS[name]();
/** Краски комнаты для сборки предмета. */
export const paints=(...names)=>Object.fromEntries(names.map(n=>[n,()=>paint(n)]));
const lampTone=new THREE.Color('#ff9a3c');
/** Цвет акцента. Им горит маяк над колоколом. */
export const ACCENT=new THREE.Color('#ff7a2f');
/** Перекрашивает комнату под тему и цвет акцента. */
export const setRoom=(room,accent)=>{for(const [name,c] of Object.entries(room))if(MAKERS[name])paint(name).color.set(c);paint('trim').color.set(room.panel);paint('lidbeam').color.set(room.beam);paint('mat').color.set(accent);
 // Потолок смотрит вниз, туда почти не попадает свет, поэтому он слегка светится своим цветом.
 for(const name of ['lidwood','lidbeam']){const m=paint(name);m.emissive.copy(m.color);m.emissiveMap=m.map;m.emissiveIntensity=.42}paint('flag').color.set(accent);for(const name of ['trail','enamel'])paint(name).color.set(accent);paint('trail').emissive.set(accent);ACCENT.set(accent)};
/** Как ярко горят лампы: от 0 до 1. */
export const setLamps=(k,q=1)=>{paint('bulb').color.set('#ffb65c').multiplyScalar(mix(.62,1.25,k));paint('halo').uniforms.tone.value.copy(lampTone);paint('halo').uniforms.power.value=k*k*.8+.03;paint('spill').color.copy(lampTone).multiplyScalar(k*mix(.5,1,q)*1.1);paint('trail').emissiveIntensity=mix(.55,.9,k)};

// ─── Детали ───
const PALE={edge:1.14,bevel:.012};
/** Брус из дерева комнаты. Волокна идут вдоль самой длинной стороны. */
export const wood=(name,size,at,o)=>{const long=size.indexOf(max(...size)),[w,h,d]=size;if(long===0)return boxed(block(name,size,at,{...PALE,...o}),.55,1.1);if(long===1)return put(turn(boxed(block(name,[h,w,d],[0,0,0],{...PALE,...o}),.55,1.1),0,0,PI/2),...at);return put(turn(boxed(block(name,[d,h,w],[0,0,0],{...PALE,...o}),.55,1.1),0,PI/2),...at)};
/** Доски панели: их рисунок всегда вертикальный. */
const panel=(size,at,o)=>boxed(block('panel',size,at,{...PALE,...o}),1/1.6,1/1.6);
/** Плоская форма по контуру из точек лицом к Z с рисунком, который повторяется k раз на метр. */
export const flat=(name,shape,z,k=1,tone=1)=>{const g=new THREE.ShapeGeometry(shape,10).toNonIndexed(),p=g.attributes.position,m=g.attributes.uv;for(let i=0;i<p.count;i++)m.setXY(i,p.getX(i)*k,p.getY(i)*k);g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(p.count*3).fill(tone),3));return [[name,g.translate(0,0,z)]]};
/** Мягкая тень: прозрачный прямоугольник, у которого тёмная только одна сторона. Он лежит лицом к Z. from и to — темнота снизу и сверху. */
const dimmed=(w,h,[x,y,z],from,to,seg=1)=>{const g=new THREE.PlaneGeometry(w,h,1,seg).toNonIndexed(),p=g.attributes.position,c=[];for(let i=0;i<p.count;i++){const t=p.getY(i)/h+.5;c.push(1,1,1,mix(from,to,t<.5&&from<to?t*t*2:t))}g.deleteAttribute('uv');g.setAttribute('color',new THREE.Float32BufferAttribute(c,4));return put([['dim',g]],x,y,z)};
/** Пятно света лицом к Z: в середине яркое, к краю гаснет. */
export const glowSpot=(rx,ry,[x,y,z],k=1)=>{const g=new THREE.CircleGeometry(1,32).toNonIndexed();const ring=new THREE.RingGeometry(0,1,36,6).toNonIndexed(),p=ring.attributes.position,c=[];g.dispose();for(let i=0;i<p.count;i++){const l=(1-min(1,Math.hypot(p.getX(i),p.getY(i))))**3.6*k;c.push(l,l,l)}ring.deleteAttribute('uv');ring.setAttribute('color',new THREE.Float32BufferAttribute(c,3));ring.scale(rx,ry,1);return put([['spill',ring]],x,y,z)};
export const ball=(name,r,at,tone=1)=>{const g=new THREE.SphereGeometry(r,16,12).toNonIndexed();g.deleteAttribute('uv');g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(tone),3));return put([[name,g]],...at)};

// ─── Стена ───
/** Проём окна: полуширина, низ, начало арки и её подъём. У двери то же самое, только до пола. */
const WINDOW={w:1.15,low:1.12,spring:2.3,rise:.82},DOOR={w:1.2,low:0,spring:2.15,rise:.95};
/** Контур проёма против часовой стрелки. out расширяет его. */
const arch=({w,low,spring,rise},out=0,down=out)=>{const n=20,p=[[-w-out,low-down],[w+out,low-down]];for(let i=0;i<=n;i++){const a=i/n*PI;p.push([cos(a)*(w+out),spring+sin(a)*(rise+out)])}return p};
const shapeOf=p=>new THREE.Shape(p.map(q=>new THREE.Vector2(...q)));
const upright=part=>turn(part,PI/2);
/** Рамка проёма толщиной thick вокруг контура, глубиной deep, серединой на z. */
const surround=(name,hole,thick,deep,z,foot=thick)=>{const wood=!['brass','steel','copper'].includes(name),part=put(upright(sheet(name,arch(hole,thick,foot),deep,[arch(hole)])),0,0,z-deep/2);return wood?boxed(part,.55,1.1):part};
const POST=.34,TOPBEAM={h:.36,d:.6,z:.02};
/** Всё, что есть у каждого куска: панель с рамками, карниз, балка, столб у левого края, труба и мягкие тени. gap — полуширина двери, у которой панели нет. */
const frame=({gap=0,cyan=false}={})=>{const y=1.05,sides=gap?BOTH.map(s=>[s*(gap+.12+2)/2,2-gap-.12]):[[0,4]],parts=[];
 for(const [x,w] of sides){const n=gap?1:3,cell=w/n;parts.push(...panel([w,y,.06],[x,y/2,FACE],{edge:1}),...wood('beam',[w,.17,.1],[x,.085,FACE+.07]),...block('brass',[w,.018,.012],[x,.182,FACE+.116],{bevel:.003}),...wood('trim',[w,.1,.05],[x,y-.05,FACE+.045]),...wood('beam',[w,.06,.17],[x,y+.03,FACE+.07]),...block('brass',[w,.022,.014],[x,y+.03,FACE+.158],{bevel:.004}));
  for(let i=0;i<=n;i++)parts.push(...wood('trim',[.13,y-.24,.05],[x-w/2+min(w-.065,max(.065,i*cell)),.17+(y-.24)/2,FACE+.045]))}
 // Балка наверху и накладки на стыках. Сверху её видно всегда, потому что цех показан без крыши.
 parts.push(...wood('beam',[BAY,TOPBEAM.h,TOPBEAM.d],[0,HIGH-TOPBEAM.h/2,TOPBEAM.z],{bevel:.02}),...block('brass',[BAY,.03,.02],[0,HIGH-TOPBEAM.h+.05,TOPBEAM.z+TOPBEAM.d/2+.004],{bevel:.005}),...block('steel',[.5,.022,TOPBEAM.d+.05],[-2,HIGH+.006,TOPBEAM.z],{bevel:.006}),...block('steel',[.5,TOPBEAM.h+.02,.022],[-2,HIGH-TOPBEAM.h/2,TOPBEAM.z+TOPBEAM.d/2+.008],{bevel:.006}));
 for(const a of BOTH){for(const z of [-.16,.2])parts.push(...bolt('brass',.034,[-2+a*.17,HIGH+.017,z],'y'));for(const b of [-.1,.1])parts.push(...bolt('brass',.03,[-2+a*.17,HIGH-TOPBEAM.h/2+b,TOPBEAM.z+TOPBEAM.d/2+.019],'z'))}
 // Столб с железным башмаком, капителью и подкосами.
 const z=FACE+.06,front=z+.12;parts.push(...wood('beam',[POST,HIGH-TOPBEAM.h,.22],[-2,(HIGH-TOPBEAM.h)/2,z],{bevel:.018}),...block('steel',[POST+.08,.34,.3],[-2,.17,z],{bevel:.014}),...block('brass',[POST+.11,.05,.33],[-2,.36,z],{bevel:.012}),...block('steel',[POST+.08,.2,.28],[-2,HIGH-TOPBEAM.h-.1,z],{bevel:.014}),...block('brass',[POST+.06,.07,.26],[-2,1.08,z],{bevel:.012}));
 for(const a of BOTH)parts.push(...bolt('brass',.036,[-2+a*.11,.17,front+.03],'z'),...bolt('brass',.028,[-2+a*.11,HIGH-TOPBEAM.h-.1,front+.02],'z'),...put(turn(wood('beam',[.7,.13,.12],[0,0,0]),0,0,-a*.85),-2+a*.36,HIGH-TOPBEAM.h-.26,FACE+.05));
 // Медная труба под балкой. На глухих стенах в ней есть голубое окошко.
 const Y=3.46,Z=FACE+.2,tube=(a,b,name)=>link(name,[a,Y,Z],[b,Y,Z],name==='cyan'?.044:.05);parts.push(...(cyan?[...tube(-2,-.3,'copper'),...tube(-.3,.3,'cyan'),...tube(.3,2,'copper')]:tube(-2,2,'copper')));for(const x of [-1.72,...(cyan?[-.3,.3]:[0]),1.72])parts.push(...put(turn(collar('brass',.072,.06),0,0,PI/2),x,Y,Z),...(abs(x)>1?link('brass',[x,Y,Z],[x,Y,FACE+.02],.02):[]));
 // Мягкие тени в углах: без них стена висит над полом.
 parts.push(...dimmed(4,.42,[0,HIGH-TOPBEAM.h-.21,FACE+.012],0,.34),...dimmed(4,.2,[0,1.2,FACE+.012],.2,0),...put(turn(dimmed(4,1.1,[0,0,0],0,.42,4),-PI/2),0,.016,FACE+.55));
 return parts};
const wallBack=hole=>{const s=shapeOf([[-2,1.02],[2,1.02],[2,HIGH-.3],[-2,HIGH-.3]]);if(hole)s.holes.push(new THREE.Path(arch(hole,.04,0).map(p=>new THREE.Vector2(...p))));return flat('plaster',s,FACE)};
const blind=()=>[...frame({cyan:true}),...wallBack()];

// ─── Окно ───
/** Занавеска, подхваченная сбоку. side: -1 слева, 1 справа. */
const drape=side=>{const tie=.6,wide=v=>v<tie?mix(.62,.17,smooth(0,tie,v)**1.2):mix(.17,.36,smooth(tie,1,v)),at=(u,v)=>{const w=wide(v),x=1.62-w*u,y=mix(3.2,1.16,v);return [side*x,y,FACE+.25+.045*sin(u*TURN*4.5+.4)*(.35+w)+.02*sin(v*5+u*3)]};return [...soft('cloth',46,26,(u,v)=>at(side<0?u:1-u,1-v),(u,v)=>{const k=side<0?u:1-u;return mix(.62,1.05,.5+.5*sin(k*TURN*4.5+.4))*mix(1,.86,1-v)},{closed:false}),...cord('gold',t=>{const a=t*TURN;return [side*(1.62-.085+cos(a)*.1),mix(3.2,1.16,tie),FACE+.25+sin(a)*.07,cos(a),sin(a)]},{n:18,r:.02,k:6}),...pipe('brass',[[side*1.7,mix(3.2,1.16,tie),FACE],[side*1.7,mix(3.2,1.16,tie),FACE+.24],[side*1.6,mix(3.2,1.16,tie),FACE+.27]],{r:.014,bend:.05,n:7,rings:null}),...bolt('brass',.045,[side*1.7,mix(3.2,1.16,tie),FACE],'z')]};
/** Ставка окна: латунный переплёт, а в арке встаёт солнце из половины шестерёнки. */
const sash=()=>{const {w,low,spring,rise}=WINDOW,z=.02,bar=(a,b,k=.045)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);return put(turn(block('brass',[l,k,.05],[0,0,0],{bevel:.008}),0,0,Math.atan2(dy,dx)),(a[0]+b[0])/2,(a[1]+b[1])/2,z)},ray=a=>bar([cos(a)*.3,spring+sin(a)*.3],[cos(a)*w,spring+sin(a)*rise],.034),half=[[-.32,0],[.32,0],...Array.from({length:28},(_,i)=>{const a=i/27*PI,q=i%4<2?.32:.265;return [cos(a)*q,sin(a)*q]})];
 return [...surround('brass',{...WINDOW,w:w-.05,low:low+.05,rise:rise-.05},.05,.07,z),...bar([-w,spring],[w,spring],.06),...bar([0,low],[0,spring]),...bar([-w,1.72],[w,1.72],.034),...BOTH.flatMap(s=>bar([s*w/2,low],[s*w/2,spring],.034)),...[30,60,90,120,150].flatMap(a=>ray(a/180*PI)),...put(upright(sheet('brass',half,.07)),0,spring,z+.035),...bolt('brass',.055,[0,spring+.09,z+.036],'z',{n:12}),...flat('pane',shapeOf(arch(WINDOW)),z-.02)]};
const windowBay=()=>[...frame(),...wallBack(WINDOW),...surround('beam',WINDOW,.13,.5,.02),...surround('brass',WINDOW,.02,.52,.02),...sash(),
 // Подоконник на латунных кронштейнах и карниз для занавесок.
 ...wood('beam',[2.75,.08,.4],[0,WINDOW.low-.02,FACE+.12],{bevel:.02}),...block('brass',[2.77,.022,.012],[0,WINDOW.low-.02,FACE+.325],{bevel:.003}),...BOTH.flatMap(s=>[...pipe('brass',[[s*.95,WINDOW.low-.06,FACE+.24],[s*.95,WINDOW.low-.24,FACE+.2],[s*.95,WINDOW.low-.24,FACE+.06]],{r:.018,bend:.06,n:7,rings:null}),...drape(s),...ball('brass',.05,[s*1.74,3.24,FACE+.25],1.2),...link('brass',[s*1.66,3.24,FACE+.02],[s*1.66,3.24,FACE+.25],.016)]),...link('brass',[-1.74,3.24,FACE+.25],[1.74,3.24,FACE+.25],.024),
 ...dimmed(2.3,.6,[0,.2+WINDOW.low-1.05,FACE+.06],0,0)];

// ─── Дверь ───
const doorBay=()=>{const {w,spring,rise}=DOOR;return [...frame({gap:w}),...(()=>{const s=shapeOf([[-2,0],[-w-.06,0],...arch(DOOR,.06,0).slice(2).reverse().map(([x,y])=>[x,y]),[w+.06,0],[2,0],[2,HIGH-.3],[-2,HIGH-.3]]);return flat('plaster',s,FACE-.004)})(),
 // Рама двери: толстый брус, медная труба по дуге, замковый камень с шестерёнкой и фонарь.
 ...surround('beam',{...DOOR,low:-.03},.2,.56,.03,.03),...surround('brass',{...DOOR,low:-.03},.025,.6,.03,.03),...pipe('copper',Array.from({length:15},(_,i)=>{const a=i/14*PI;return [cos(a)*(w+.3),spring+sin(a)*(rise+.27),FACE+.13]}),{r:.032,bend:.05,n:8,rings:null}),...BOTH.flatMap(s=>[...link('copper',[s*(w+.3),.36,FACE+.13],[s*(w+.3),spring,FACE+.13],.032),...[.5,1.3,2.1].flatMap(y=>put(collar('brass',.05,.05),s*(w+.3),y,FACE+.13)),...block('steel',[.3,.3,.66],[s*(w+.12),.15,.04],{bevel:.014}),...bolt('brass',.035,[s*(w+.12),.15,.375],'z')]),
 ...put(gear('brass',.27,{teeth:14,depth:.07,spokes:6}),0,spring+rise+.1,FACE+.26),
 // Порог из рифлёного железа.
 ...block('steel',[2*w,.03,.7],[0,.012,.02],{bevel:.01}),...block('brass',[2*w,.034,.05],[0,.014,.36],{bevel:.008}),...[-3,-2,-1,0,1,2,3].flatMap(i=>block('steel',[.2,.012,.04],[i*.32,.03,.1],{bevel:.004,edge:3}))]};
/** Створка двери. Петли у неё в начале координат, а сама она уходит вдоль X. */
const leaf=()=>{const {w,spring,rise}=DOOR,W=w-.015,n=14,out=[[0,.03],[W,.03],[W,spring+rise-.02],...Array.from({length:n},(_,i)=>{const a=(i+1)/n*PI/2;return [W-sin(a)*W,spring+cos(a)*(rise-.02)]})],r=.27,cy=1.72,cx=W*.52,hole=[cx,cy,r];
 return [...boxed(put(upright(sheet('panel',out,.09,[hole])),0,0,-.045),1/1.3,1/1.6),...[.42,1.22,2.28].flatMap(y=>[...block('steel',[W-.06,.11,.13],[W/2+.02,y,0],{bevel:.012}),...[.12,.4,.68,.95].flatMap(x=>BOTH.flatMap(s=>bolt('brass',.026,[x,y,s*.064],s>0?'z':'-z')))]),
 // Круглое окошко, как в кабине, и ручка-вентиль.
 ...BOTH.flatMap(s=>put(turn(turned('brass',[[r-.02,0],[r+.075,0],[r+.075,.03],[r+.05,.05],[r-.02,.05]],{n:28}),s*PI/2),cx,cy,s*.045)),...Array.from({length:8},(_,i)=>{const a=i/8*TURN;return BOTH.flatMap(s=>bolt('brass',.016,[cx+cos(a)*(r+.045),cy+sin(a)*(r+.045),s*.09],s>0?'z':'-z',{n:6}))}).flat(),...flat('pane',new THREE.Shape().absarc(cx,cy,r,0,TURN),0),...BOTH.flatMap(s=>[...put(turn(turned('brass',Array.from({length:9},(_,i)=>{const a=-i/4*PI;return [.085+cos(a)*.015,-sin(a)*.015]}),{n:18,edge:1}),PI/2),W-.16,1.05,s*.13),...link('brass',[W-.16,1.05,0],[W-.16,1.05,s*.13],.02),...block('brass',[.15,.02,.02],[W-.16,1.05,s*.13],{bevel:.005}),...block('brass',[.02,.15,.02],[W-.16,1.05,s*.13],{bevel:.005})])]};

// ─── Угол ───
const cornerPost=()=>[...wood('beam',[.62,HIGH-.02,.62],[0,HIGH/2-.01,0],{bevel:.03}),...block('steel',[.72,.46,.72],[0,.23,0],{bevel:.02}),...block('brass',[.76,.06,.76],[0,.48,0],{bevel:.015}),...block('steel',[.74,.44,.74],[0,HIGH-.17,0],{bevel:.02}),...block('brass',[.5,.05,.5],[0,HIGH+.07,0],{bevel:.02}),...put(turn(gear('brass',.2,{teeth:12,depth:.05}),PI/2),0,HIGH+.11,0),...[0,1,2,3].flatMap(i=>turn([...[-.22,.22].flatMap(x=>[...bolt('brass',.04,[x,.23,.36],'z'),...bolt('brass',.04,[x,HIGH-.17,.37],'z')])],0,i*PI/2))];

// ─── Готовые куски ───
const dusk=(x,y,z)=>mix(.74,1,smooth(0,.7,y)),gold=()=>paint('gold');MAKERS.gold=()=>new THREE.MeshStandardMaterial({color:'#d9a441',vertexColors:true,roughness:.7,metalness:.1});
const ALL=paints('plaster','panel','trim','beam','cloth','gold','pane','dim','bulb','halo');
const CLEAN={brass:'shine',steel:'plate',copper:'coppery',iron:'chrome'},METALS=paints(...Object.values(CLEAN));
/** Собирает предмет комнаты: детали те же, что у верстаков, а металл чистый. */
export const roomItem=(parts,dusk,pictures)=>item(()=>parts().map(([name,g])=>[CLEAN[name]??name,g]),dusk,{...METALS,...pictures});
const floorTile=()=>{const g=new THREE.PlaneGeometry(BAY,BAY).rotateX(-PI/2).toNonIndexed();g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(18).fill(1),3));return [['planks',g]]};
export const ROOM={floor:roomItem(floorTile,null,paints('planks')),wall:roomItem(blind,dusk,ALL),window:roomItem(windowBay,dusk,ALL),doorway:roomItem(doorBay,dusk,ALL)};
/** Коврик у колокола, где ждут ответа человека: мягкая шестерёнка в цвете акцента. */
const waitMat=()=>{const n=18,R=2.1,edge=a=>R*(1+.045*max(-1,min(1,cos(a*n)*1.8)));return soft('mat',n*8,16,(u,v)=>{const a=u*TURN,q=v**.8,r=edge(a)*q;return [cos(a)*r,.035*(1-max(0,(q-.9)/.1)**2),sin(a)*r]},(u,v)=>mix(.8,1,smooth(0,.08,1-v)),{uv:[n,1]})};
ROOM.waitrug=item(waitMat,null,paints('mat'));
export const cornerBlock=roomItem(cornerPost,null,ALL),doorLeaf=roomItem(leaf,null,ALL),DOORWAY=DOOR;

// ─── Основание и ступени ───
/** Каменное основание под залом с латунным поясом и крыльцом у двери. */
export const foundation=({W,D,door})=>{const w=W+.6,d=D+.6,h=.98,x=-w/2,rise=.3,parts=[...boxed(block('stone',[w,h,d],[0,-h/2-.015,0],{bevel:.03,edge:1.1}),1,1),...BOTH.flatMap(s=>[...block('brass',[w+.03,.05,.03],[0,-.09,s*d/2],{bevel:.008}),...block('brass',[.03,.05,d+.03],[s*w/2,-.09,0],{bevel:.008})])];
 for(const [k,out] of [[0,1],[1,1.5],[2,2]])parts.push(...boxed(block('stone',[out,rise,3.4+k*.3],[x-out/2,-.02-rise*(k+.5),door.z],{bevel:.03,edge:1.15}),1,1));
 for(const s of BOTH)parts.push(...put(collar('steel',.06,1),x-.95,.48,door.z+s*1.55),...ball('brass',.1,[x-.95,1.02,door.z+s*1.55],1.2),...link('brass',[x-.95,.85,door.z+s*1.55],[x,.85,door.z+s*1.55],.03));
 return roomItem(()=>parts,null,paints('stone'))()};

// ─── Участки ───
/** Пол участка: паркет ёлкой в латунной рамке с накладками по углам. */
export const zoneFloor=zones=>roomItem(()=>zones.flatMap((z,i)=>{const g=new THREE.PlaneGeometry(z.w,z.d).rotateX(-PI/2).translate(z.x+z.w/2,.012,z.z+z.d/2).toNonIndexed(),p=g.attributes.position,m=g.attributes.uv,t=.06;for(let k=0;k<p.count;k++)m.setXY(k,(p.getX(k)-z.x)/2,-(p.getZ(k)-z.z)/2);g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(p.count*3).fill(1),3));
 return [[i%2?'inlayB':'inlay',g],...[0,z.d].flatMap(d=>block('brass',[z.w,.022,t],[z.x+z.w/2,.012,z.z+d],{bevel:.006})),...[0,z.w].flatMap(w=>block('brass',[t,.022,z.d],[z.x+w,.012,z.z+z.d/2],{bevel:.006})),...[0,z.w].flatMap(w=>[0,z.d].flatMap(d=>[...block('brass',[.26,.026,.26],[z.x+w,.014,z.z+d],{bevel:.008}),...bolt('steel',.05,[z.x+w,.026,z.z+d],'y')]))]}),null,paints('inlay','inlayB'))();
/** Стрелка в полу: латунная пластина и три светящихся уголка. Смотрит вдоль X. Уголки загораются по очереди. */
export const arrowPlate=()=>roomItem(()=>{const s=.4,plate=[[-s*1.5,-s],[s*.75,-s],[s*1.7,0],[s*.75,s],[-s*1.5,s],[-s*.75,0]].reverse(),tip=x=>[[x-.13,-.24],[x,-.24],[x+.2,0],[x,.24],[x-.13,.24],[x+.07,0]].reverse();return [...put(sheet('steel',plate,.02),0,.014,0),...put(sheet('brass',plate,.012,[plate.map(([x,y])=>[x*.88+.03,y*.84])]),0,.026,0),...[[-s*1.18,-.3],[-s*1.18,.3],[s*.7,-.3],[s*.7,.3]].flatMap(([x,z])=>bolt('brass',.022,[x,.024,z],'y')),...[-.27,.03,.33].flatMap(x=>put(sheet('trail',tip(x),.014),0,.028,0))]},null,paints('trail'))();

// ─── Потолок ───
/** Потолок виден только на прогулке: доски, балки с железными накладками и висячие лампы. */
export const ceiling=({W,D})=>{const nx=Math.round(W/BAY),nz=Math.round(D/BAY),g=new THREE.PlaneGeometry(W,D).rotateX(PI/2).translate(0,HIGH+.42,0).toNonIndexed(),m=g.attributes.uv,p=g.attributes.position;for(let i=0;i<p.count;i++)m.setXY(i,p.getZ(i)/BAY,p.getX(i)/BAY);g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(p.count*3).fill(1),3));
 const beam=()=>[...wood('lidbeam',[.34,.42,D-.4],[0,HIGH+.2,0],{bevel:.02}),...Array.from({length:nz+1},(_,j)=>{const z=-D/2+j*BAY;return [...block('steel',[.4,.46,.3],[0,HIGH+.2,max(-D/2+.35,min(D/2-.35,z))],{bevel:.012}),...BOTH.flatMap(s=>[-.1,.1].flatMap(y=>bolt('brass',.034,[s*.2,HIGH+.2+y,max(-D/2+.35,min(D/2-.35,z))],s>0?'x':'-x')))]}).flat()];
 const parts=[['lidwood',g],...BOTH.flatMap(s=>[...wood('lidbeam',[W,.5,.4],[0,HIGH+.22,s*(D/2-.2)]),...wood('lidbeam',[.4,.5,D],[s*(W/2-.2),HIGH+.22,0])])];for(let i=1;i<nx;i++)parts.push(...put(beam(),-W/2+i*BAY,0,0));
 for(let i=2;i<nx-1;i+=3)for(let j=1;j<nz;j+=3)parts.push(...put(pendant(),-W/2+i*BAY,HIGH,-D/2+j*BAY));
 return roomItem(()=>parts,null,{...ALL,...paints('lidwood','lidbeam')})()};
/** Лампа на трубе: эмалевый колпак с латунным кольцом. */
const pendant=()=>[...put(collar('brass',.09,.05),0,-.02,0),...put(collar('steel',.022,.62),0,-.33,0),...put(turned('copper',[[.42,0],[.43,.012],[.36,.09],[.2,.18],[.1,.23],[.07,.3],[.05,.32],[0,.32]],{n:24}),0,-.93,0),...put(turned('brass',[[.4,-.012],[.44,-.012],[.44,.014],[.4,.014]],{n:24}),0,-.93,0),...ball('bulb',.12,[0,-.88,0]),...ball('halo',.62,[0,-.92,0])];

// ─── Свет из окон ───
/** Пятна света на полу и косые лучи от окон. windows — середины окон [x, z, поворот]. Пятно повторяет форму окна вместе с переплётом, а его место зависит от того, где стоит солнце или луна. */
const RAYS=12,rayPaint=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{dir:{value:new THREE.Vector3(0,-1,1)},tone:{value:new THREE.Color()},hall:{value:new THREE.Vector2()},lift:{value:.02}},
 vertexShader:`attribute vec3 pane;attribute vec2 out2;uniform vec3 dir;uniform float lift;varying vec2 vQ;varying vec3 vP;varying float vK,vOn;
void main(){vQ=pane.xy;float down=(position.y-lift)/-dir.y;vec3 p=pane.z>1.?position+dir*down:position+dir*pane.z*2.6/-dir.y;vK=pane.z;vP=p;vOn=max(0.,dot(normalize(dir.xz),-out2));vec4 e=modelViewMatrix*vec4(p,1.);if(pane.z<=1.)vOn*=pow(abs(dot(normalize(cameraPosition-p),vec3(out2.x,0.,out2.y))),1.5);gl_Position=projectionMatrix*e;}`,
 fragmentShader:`uniform vec3 tone;uniform vec2 hall;varying vec2 vQ;varying vec3 vP;varying float vK,vOn;
void main(){if(vP.y<.015||abs(vP.x)>hall.x||abs(vP.z)>hall.y)discard;bool floor_=vK>1.;float s=floor_?.07:.05+.1*vK;vec2 q=vQ;float top=q.y<2.3?1.:1.-smoothstep(1.-s*1.6,1.+s*.4,length(vec2(q.x/1.1,(q.y-2.3)/.78)));float in_=top*(1.-smoothstep(1.1-s,1.1+s*.3,abs(q.x)))*smoothstep(1.12,1.12+s,q.y);
 float bars=1.;bars*=smoothstep(.0,.035+s*.5,abs(q.x));bars*=smoothstep(.0,.03+s*.5,abs(q.y-2.3));bars*=mix(1.,smoothstep(.0,.025+s*.5,abs(abs(q.x)-.575)),step(q.y,2.3));bars*=smoothstep(.0,.025+s*.5,abs(q.y-1.72));bars=mix(1.,bars,floor_?.8:.6*(1.-vK));
 float k=in_*bars*vOn*(floor_?.55:.022*(1.-vK*.8));gl_FragColor=vec4(sqrt(tone)*k,1.);}`});
export const windowRays=(windows,{W,D},lift)=>{const at=[],pane=[],out=[];for(const [x,z,yaw] of windows){const c=cos(yaw),s=sin(yaw);for(let k=0;k<=RAYS;k++){const t=k===RAYS?2:(k+.5)/RAYS,q=[[-1.25,1.05],[1.25,1.05],[1.25,3.2],[-1.25,1.05],[1.25,3.2],[-1.25,3.2]];for(const [a,b] of q){at.push(x+c*a,b,z-s*a);pane.push(a,b,t);out.push(-s,-c)}}}
 const g=new THREE.BufferGeometry();for(const [n,v,k] of [['position',at,3],['pane',pane,3],['out2',out,2]])g.setAttribute(n,new THREE.Float32BufferAttribute(v,k));rayPaint.uniforms.hall.value.set(W/2-.45,D/2-.45);rayPaint.uniforms.lift.value=lift;const m=new THREE.Mesh(g,rayPaint);m.frustumCulled=false;m.renderOrder=2;return m};
/** Направляет лучи: они идут от светила вниз, под удобным для глаза углом. */
export const setRays=(from,spread,color,k)=>{const a=Math.atan2(from.x,-from.z)*spread;rayPaint.uniforms.dir.value.set(-sin(a),-.72,cos(a)).normalize();rayPaint.uniforms.tone.value.copy(color).multiplyScalar(k)};
