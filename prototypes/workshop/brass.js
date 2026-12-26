// Набор «Латунная мастерская»: предметы и головные уборы по рисункам Gnomish Factory. Всё нарисовано кодом.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {make} from './shapes.js';import {taskCube,spareCubes} from './cube.js';import {CUBE_COLORS} from './moves.js';
const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.42,metalness:.55,...o});
const brass=mat('#d9963a'),dark=mat('#5a4a48',{roughness:.6,metalness:.4}),steel=mat('#aab3c4'),copper=mat('#b8683a'),leather=mat('#6e4128',{metalness:0,roughness:.8}),paper=mat('#ecd9ae',{metalness:0,roughness:.9}),skin=mat('#e8a27c',{metalness:0,roughness:.8}),glass=new THREE.MeshStandardMaterial({color:'#9fe8ff',transparent:true,opacity:.2,roughness:.1,depthWrite:false}),lens=new THREE.MeshStandardMaterial({color:'#bfeeff',transparent:true,opacity:.35,roughness:.05,metalness:0,depthWrite:false}),wood=mat('#8a5a33',{metalness:0,roughness:.7}),amber=mat('#e0762a',{metalness:0,roughness:.45});
const glow=(c,k=.5)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:k,roughness:.4}),cyan=glow('#0fb4ea'),warm=glow('#ffb84d',.9);
const CYAN=CUBE_COLORS[0],VIOLET=CUBE_COLORS[5];
const box=(w,h,d,x=0,y=0,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),cyl=(a,b,h,x=0,y=0,z=0,n=18,open=false)=>new THREE.CylinderGeometry(a,b,h,n,1,open).translate(x,y,z);
/** Собирает предмет: одна сетка на материал, чтобы сцена рисовалась быстро. */
const build=(...parts)=>{const g=new THREE.Group();for(const [m,...geos] of parts){const o=new THREE.Mesh(geos.length>1?mergeGeometries(geos.map(q=>q.index?q.toNonIndexed():q)):geos[0],m);o.castShadow=o.receiveShadow=true;g.add(o)}return g};
const four=(x,z,f)=>[[x,z],[-x,z],[x,-z],[-x,-z]].map(([a,b])=>f(a,b));
const gearGeo=(r,d,x,y,z)=>{const a=[cyl(r*.8,r*.8,d,0,0,0,20).rotateX(Math.PI/2)];for(let i=0;i<10;i++)a.push(box(r*.3,r*.3,d,0,r*.9,0).rotateZ(i*Math.PI/5));return a.map(g=>g.translate(x,y,z))};
const picture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t,toneMapped:false})};
const lazy=f=>{let v;return()=>v??=f()};
const screen=lazy(()=>picture(128,96,x=>{x.fillStyle='#062a38';x.fillRect(0,0,128,96);x.fillStyle='#4fe3ff';[[14,16,70],[14,32,48],[14,48,84],[14,64,30],[52,64,10],[70,64,10]].forEach(([a,b,w])=>x.fillRect(a,b,w,7))}));
const plan=lazy(()=>picture(256,176,x=>{x.fillStyle='#0b63b5';x.fillRect(0,0,256,176);x.strokeStyle='#ffffff28';for(let i=0;i<256;i+=16){x.strokeRect(i,0,16,176)}for(let i=0;i<176;i+=16)x.strokeRect(0,i,256,16);x.strokeStyle='#8fefff';x.lineWidth=4;x.strokeRect(70,60,70,70);x.strokeRect(96,40,70,70);for(const [a,b] of [[70,60],[140,60],[70,130],[140,130]]){x.beginPath();x.moveTo(a,b);x.lineTo(a+26,b-20);x.stroke()}x.beginPath();x.arc(212,120,22,0,7);x.stroke()}));
const written=(w,h,marks)=>lazy(()=>picture(w,h,x=>{x.fillStyle='#f6ead0';x.fillRect(0,0,w,h);x.fillStyle='#5a4a48';x.lineWidth=6;x.strokeStyle='#2f9a4a';for(let i=0;i<5;i++){const y=26+i*(h-30)/5;x.fillRect(marks?48:18,y,(w-70)*[1,.75,.9,.6,.8][i],8);if(marks){x.strokeRect(14,y-8,20,20);if(i<3){x.beginPath();x.moveTo(16,y);x.lineTo(23,y+8);x.lineTo(36,y-12);x.stroke()}}}})),list=written(160,190,true),note=written(128,160,false);

const lampGeo=(x,z)=>[[brass,cyl(.09,.11,.06,x,.03,z),cyl(.025,.025,.5,x,.28,z),cyl(.05,.05,.08,x,.54,z).rotateX(0),cyl(.022,.022,.42,0,0,0).rotateZ(-1.05).translate(x+.17,.64,z),cyl(.05,.16,.16,x+.36,.68,z)],[warm,new THREE.SphereGeometry(.065,10,8).translate(x+.36,.61,z)]];
export const setBench=c=>dark.color.set(c);
export const brassMake={
 bench:()=>build([dark,box(1.6,.13,1.5,0,.78,0),box(1.1,.34,1,0,.5,0),...four(.68,.6,(x,z)=>box(.16,.6,.16,x,.4,z)),box(1.3,.1,.1,0,.2,.6),box(1.3,.1,.1,0,.2,-.6)],[brass,...four(.7,.64,(x,z)=>box(.3,.2,.3,x,.77,z)),...four(.68,.6,(x,z)=>box(.28,.14,.28,x,.07,z)),box(1.1,.05,.06,0,.66,.5),box(1.1,.05,.06,0,.35,.5),...gearGeo(.17,.07,.2,.5,.53)],[cyan,cyl(.035,.035,.34,-.42,.5,.53),cyl(.035,.035,.34,-.32,.5,.53)]),
 terminal:()=>build([brass,box(.52,.44,.3,.5,.3,-.5),box(.56,.08,.42,.5,.05,-.46),cyl(.05,.05,.1,.5,.56,-.5)],[screen(),new THREE.PlaneGeometry(.4,.3).translate(.5,.31,-.345),new THREE.PlaneGeometry(.4,.3).rotateY(Math.PI).translate(.5,.31,-.655)],...lampGeo(-.62,-.5)),
 blueprint:()=>build([plan(),new THREE.PlaneGeometry(.62,.42).rotateX(-Math.PI/2).rotateY(.25).translate(.42,.015,.32)],[paper,cyl(.05,.05,.5,0,0,0).rotateZ(Math.PI/2).translate(.45,.06,-.55)],[brass,cyl(.1,.09,.2,.72,.1,-.3)],[steel,cyl(.018,.018,.34,.7,.24,-.3),cyl(.018,.018,.3,.75,.22,-.27)],...lampGeo(-.62,-.5)),
 laser:()=>build([brass,cyl(.13,.16,.12,.1,.06,-.1),cyl(.05,.05,.62,.1,.4,-.1),box(.16,.16,.16,.1,.74,-.1),cyl(.03,.03,.36,0,0,0).rotateZ(1.2).translate(-.06,.76,-.02),cyl(.08,.1,.2,-.22,.66,.06)],[steel,cyl(.015,.045,.16,-.22,.5,.06)],[cyan,cyl(.05,.05,.02,-.22,.555,.06),new THREE.SphereGeometry(.05,10,8).translate(.1,.74,0)]),
 toolcup:()=>build([brass,cyl(.13,.11,.24,.5,.12,-.45)],[steel,cyl(.02,.02,.4,.46,.3,-.45),cyl(.02,.02,.36,.54,.28,-.42),box(.36,.03,.06,-.3,.02,-.5)],[glow('#d8402c',.3),cyl(.035,.03,.18,.5,.36,-.48)]),
 scrolls:()=>build([copper,cyl(.46,.38,.95,0,.48,0)],[brass,cyl(.5,.5,.1,0,.92,0),cyl(.44,.42,.1,0,.2,0)],[paper,cyl(.09,.09,.9,-.14,1.05,.05),cyl(.09,.09,.8,.14,1,.1),cyl(.09,.09,.85,.02,1.02,-.16)]),
 chest:()=>build([dark,box(1.6,.8,1.1,0,.45,0)],[brass,...four(.78,.53,(x,z)=>box(.18,.95,.18,x,.47,z)),...gearGeo(.24,.1,0,.45,.58)],...spareCubes(VIOLET,[.5,-.38,.95,.1],[.5,.36,.95,-.05])),
 machine:()=>build([dark,cyl(.95,1.05,.5,0,.35,0,24),cyl(.7,.7,.12,0,2.02,0,24)],[brass,cyl(1,1,.12,0,.62,0,24),cyl(.85,.85,.26,0,2.2,0,24),cyl(.4,.5,.3,0,2.45,0),cyl(.12,.12,.25,0,2.7,0),...four(.62,.62,(x,z)=>cyl(.06,.06,1.5,x,1.35,z)),...gearGeo(.32,.12,0,.36,1.02),new THREE.TorusGeometry(.55,.08,8,20,Math.PI).rotateZ(-Math.PI/2).translate(.75,1.7,0)],[glass,cyl(.72,.72,1.35,0,1.33,0,24,true)],[cyan,cyl(.1,.1,.04,0,.36,1.09).rotateX(0)],...spareCubes(CYAN,[.62,0,1.02,0])),
 vitrine:()=>build([dark,box(1.5,.5,.8,0,.27,0)],[brass,...four(.72,.36,(x,z)=>box(.1,1.2,.1,x,.65,z)),box(1.6,.12,.9,0,1.28,0),box(1.6,.08,.9,0,.52,0),cyl(.12,.3,.2,0,1.42,0)],[glass,box(1.4,.7,.7,0,.9,0)],...spareCubes(CYAN,[.4,-.35,.78,0],[.4,.35,.78,0])),
 lamp:()=>build([brass,cyl(.3,.36,.1,0,.05,0),cyl(.04,.04,1.9,0,1,0),cyl(.1,.34,.32,0,2.05,0)],[warm,new THREE.SphereGeometry(.13,12,10).translate(0,1.9,0)]),
 cube:taskCube,
 /** Голова гнома с рисунков. Начало координат на лбу, ширина головы равна единице. */
 head:({hair,bun,beard,brow})=>{const h=mat(hair,{metalness:0,roughness:.75}),geo=[new THREE.SphereGeometry(.53,18,12,0,Math.PI*2,0,Math.PI*.5).scale(1,.75,1).translate(0,.0,-.05)];let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const spike=(a,e,l,w)=>{const g=new THREE.ConeGeometry(w,l,6).translate(0,l/2+.36,0);g.rotateX(Math.PI/2-e).rotateY(a);return g.translate(0,0,-.05)};
  if(bun)geo.push(new THREE.SphereGeometry(.27,14,10).translate(0,.52,-.18),...[...Array(9)].map((_,i)=>spike(Math.PI*(.62+i*.095),-.15-r()*.35,.42,.15)),...[...Array(7)].map((_,i)=>new THREE.ConeGeometry(.08,.3,5).translate(0,.3,0).rotateZ((i-3)*.5).translate(0,.5,-.18)));
  else for(let i=0;i<34;i++)geo.push(spike(i*2.4,.25+1.15*(i/34),.34+r()*.2,.15));
  if(beard)for(let i=0;i<11;i++){const a=(i-5)*.24;geo.push(new THREE.ConeGeometry(.12,.44,6).rotateX(Math.PI).translate(Math.sin(a)*.42,-.72+Math.abs(i-5)*.045,Math.cos(a)*.42-.02))}
  const y=brow?.02:-.24,z=.55,lens=x=>[new THREE.TorusGeometry(.125,.035,8,18).translate(x,y,z),cyl(.13,.13,.1,0,0,0).rotateX(Math.PI/2).translate(x,y,z-.05)],ear=k=>new THREE.ConeGeometry(.13,.5,8).scale(1,1,.45).rotateZ(-k*1.15).translate(k*.66,-.2,-.05);
  return build([h,...geo],[brass,...lens(.17),...lens(-.17),box(.1,.05,.05,0,y,z)],[leather,new THREE.TorusGeometry(.52,.04,6,28).rotateX(Math.PI/2).scale(1,1.6,.9).translate(0,y,0)],[brow?cyan:glow('#1f8fc4',.5),...[.17,-.17].map(x=>new THREE.CircleGeometry(.105,16).translate(x,y,z+.012))],[skin,ear(1),ear(-1)])},
 // Предметы, которые гном держит в руках. Рукоять идёт вдоль Y и проходит через начало координат, а X смотрит туда же, куда пальцы.
 sheet:()=>build([plan(),new THREE.PlaneGeometry(.56,.42),new THREE.PlaneGeometry(.56,.42).rotateY(Math.PI)],[brass,...[.3,-.3].flatMap(x=>[cyl(.024,.024,.5,x,0,0),cyl(.036,.036,.03,x,.255,0),cyl(.036,.036,.03,x,-.255,0)])]),
 mallet:()=>build([wood,cyl(.026,.032,.5,0,.13,0)],[leather,cyl(.036,.038,.17,0,-.02,0)],[brass,cyl(.075,.075,.2,0,0,0).rotateZ(Math.PI/2).translate(0,.36,0),cyl(.04,.04,.03,0,.44,0)],[steel,...[.105,-.105].map(x=>cyl(.086,.086,.05,0,0,0).rotateZ(Math.PI/2).translate(x,.36,0))]),
 screwdriver:()=>build([amber,cyl(.044,.036,.2,0,.02,0,8),cyl(.03,.044,.04,0,-.1,0,8)],[brass,cyl(.03,.044,.05,0,.145,0)],[steel,cyl(.014,.014,.14,0,.235,0),box(.04,.06,.012,0,.33,0)]),
 loupe:()=>build([wood,cyl(.026,.034,.22,0,.0,0)],[brass,cyl(.022,.03,.05,0,.13,0),new THREE.TorusGeometry(.125,.02,10,32).rotateY(Math.PI/2).translate(0,.28,0)],[lens,cyl(.118,.118,.012,0,0,0,28).rotateZ(Math.PI/2).translate(0,.28,0)]),
 clipboard:()=>build([wood,box(.38,.46,.024,0,0,.015)],[list(),new THREE.PlaneGeometry(.32,.375).rotateY(Math.PI).translate(0,-.015,0)],[brass,box(.14,.05,.045,0,.208,.01)]),
 pencil:()=>build([amber,cyl(.017,.017,.22,0,.03,0,6)],[paper,cyl(.004,.017,.05,0,.165,0,6)],[copper,cyl(.018,.018,.035,0,-.095,0,8)]),
 card:()=>build([amber,box(.012,.32,.25,0,.2,0)],[note(),new THREE.PlaneGeometry(.22,.28).rotateY(Math.PI/2).translate(.0075,.2,0),new THREE.PlaneGeometry(.22,.28).rotateY(-Math.PI/2).translate(-.0075,.2,0)]),
 welder:()=>build([leather,cyl(.034,.04,.2,0,.04,0)],[brass,cyl(.026,.046,.05,0,-.08,0),cyl(.046,.046,.025,0,.15,0),cyl(.03,.036,.12,0,.22,0),cyl(.042,.042,.02,0,.265,0),cyl(.012,.028,.08,0,.315,0)],[steel,cyl(.006,.01,.11,0,.4,0)],[cyan,cyl(.037,.037,.03,0,.205,0),new THREE.SphereGeometry(.02,10,8).translate(0,.46,0)])
};
Object.assign(make,brassMake);
