// Набор «Латунная мастерская»: предметы и головные уборы по рисункам Gnomish Factory. Всё нарисовано кодом.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {make} from './shapes.js';import {taskCube} from './cube.js';import {codeBench} from './bench-code.js';import {specBench} from './bench-spec.js';import {checkBench} from './bench-check.js';import {shipBench} from './bench-ship.js';import {TABLETOP} from './tabletop.js';import {SCROLLS} from './scroll.js';
const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.42,metalness:.55,...o});
const brass=mat('#d9963a'),dark=mat('#5a4a48',{roughness:.6,metalness:.4}),steel=mat('#aab3c4'),copper=mat('#b8683a'),leather=mat('#6e4128',{metalness:0,roughness:.8}),paper=mat('#ecd9ae',{metalness:0,roughness:.9}),skin=mat('#e8a27c',{metalness:0,roughness:.8}),lens=new THREE.MeshStandardMaterial({color:'#bfeeff',transparent:true,opacity:.35,roughness:.05,metalness:0,depthWrite:false}),wood=mat('#8a5a33',{metalness:0,roughness:.7}),amber=mat('#e0762a',{metalness:0,roughness:.45});
const glow=(c,k=.5)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:k,roughness:.4}),cyan=glow('#0fb4ea');
const box=(w,h,d,x=0,y=0,z=0)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),cyl=(a,b,h,x=0,y=0,z=0,n=18,open=false)=>new THREE.CylinderGeometry(a,b,h,n,1,open).translate(x,y,z);
/** Собирает предмет: одна сетка на материал, чтобы сцена рисовалась быстро. Форма каждый раз новая, поэтому сцена освобождает её вместе с предметом. */
const build=(...parts)=>{const g=new THREE.Group();for(const [m,...geos] of parts){const o=new THREE.Mesh(geos.length>1?mergeGeometries(geos.map(q=>q.index?q.toNonIndexed():q)):geos[0],m);o.castShadow=o.receiveShadow=true;o.userData.own=true;g.add(o)}return g};
const picture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t,toneMapped:false})};
const lazy=f=>{let v;return()=>v??=f()};
const plan=lazy(()=>picture(256,176,x=>{x.fillStyle='#0b63b5';x.fillRect(0,0,256,176);x.strokeStyle='#ffffff28';for(let i=0;i<256;i+=16){x.strokeRect(i,0,16,176)}for(let i=0;i<176;i+=16)x.strokeRect(0,i,256,16);x.strokeStyle='#8fefff';x.lineWidth=4;x.strokeRect(70,60,70,70);x.strokeRect(96,40,70,70);for(const [a,b] of [[70,60],[140,60],[70,130],[140,130]]){x.beginPath();x.moveTo(a,b);x.lineTo(a+26,b-20);x.stroke()}x.beginPath();x.arc(212,120,22,0,7);x.stroke()}));
const written=(w,h,marks)=>lazy(()=>picture(w,h,x=>{x.fillStyle='#f6ead0';x.fillRect(0,0,w,h);x.fillStyle='#5a4a48';x.lineWidth=6;x.strokeStyle='#2f9a4a';for(let i=0;i<5;i++){const y=26+i*(h-30)/5;x.fillRect(marks?48:18,y,(w-70)*[1,.75,.9,.6,.8][i],8);if(marks){x.strokeRect(14,y-8,20,20);if(i<3){x.beginPath();x.moveTo(16,y);x.lineTo(23,y+8);x.lineTo(36,y-12);x.stroke()}}}})),list=written(160,190,true),note=written(128,160,false);

/** Планшет, который не в руках: где его середина от поясницы гнома и как он повёрнут. */
const board=(at,turn)=>{const g=new THREE.Group(),b=brassMake.clipboard();b.position.set(...at);b.rotation.set(...turn);g.add(b);return g};
export const setBench=c=>dark.color.set(c);
export const brassMake={
 benchCode:codeBench,benchSpec:specBench,benchCheck:checkBench,benchShip:shipBench,...TABLETOP,...SCROLLS,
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
 screwdriver:()=>build([amber,cyl(.036,.043,.2,0,.02,0,8),cyl(.043,.027,.03,0,-.095,0,8)],[brass,cyl(.03,.044,.05,0,.145,0)],[steel,cyl(.014,.014,.14,0,.235,0),box(.04,.06,.012,0,.33,0)]),
 loupe:()=>build([wood,cyl(.026,.034,.22,0,.0,0)],[brass,cyl(.022,.03,.05,0,.13,0),new THREE.TorusGeometry(.125,.02,10,32).rotateY(Math.PI/2).translate(0,.28,0)],[lens,cyl(.118,.118,.012,0,0,0,28).rotateZ(Math.PI/2).translate(0,.28,0)]),
 clipboard:()=>build([wood,box(.38,.46,.024,0,0,.015)],[list(),new THREE.PlaneGeometry(.32,.375).rotateY(Math.PI).translate(0,-.015,0)],[brass,box(.14,.05,.045,0,.208,.01)]),
 // Планшет судьи: заткнут сзади за ремень и лежит на коленях.
 boardTucked:()=>board([-.04,.17,-.277],[.1,0,-.22]),boardLap:()=>board([0,.195,.42],[1.62,0,0]),
 // Карандаш и паяльник держат, как ручку, поэтому начало координат у них там, где их сжимают пальцы.
 pencil:()=>build([amber,cyl(.021,.021,.28,0,-.105,0,6)],[paper,cyl(.006,.021,.06,0,.065,0,6)],[dark,cyl(.001,.006,.02,0,.105,0,6)],[copper,cyl(.022,.022,.03,0,-.252,0,8)],[leather,cyl(.019,.021,.026,0,-.28,0,8)]),
 card:()=>build([amber,box(.012,.32,.25,0,.2,0)],[note(),new THREE.PlaneGeometry(.22,.28).rotateY(Math.PI/2).translate(.0075,.2,0),new THREE.PlaneGeometry(.22,.28).rotateY(-Math.PI/2).translate(-.0075,.2,0)]),
 welder:()=>build([leather,cyl(.027,.033,.12,0,-.02,0),cyl(.04,.036,.1,0,-.185,0)],[brass,cyl(.034,.034,.02,0,.045,0),cyl(.016,.03,.07,0,.09,0),cyl(.043,.043,.025,0,-.125,0),cyl(.034,.042,.03,0,-.25,0),cyl(.018,.026,.022,0,-.274,0)],[steel,cyl(.005,.01,.1,0,.17,0)],[cyan,cyl(.037,.037,.025,0,-.093,0),new THREE.SphereGeometry(.018,10,8).translate(0,.222,0)])
};
Object.assign(make,brassMake);
