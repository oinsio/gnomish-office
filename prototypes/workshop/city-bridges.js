// Мосты через реку: два вантовых для машин и пешеходов и эстакада поезда. Полотно вантовых мостов рисует city-ground.js, поэтому дорога и тротуары продолжают улицу без шва.
import * as THREE from 'three';import {heap,rect,cut,skin} from './city-heap.js';import {SKIN,GROUND,outdoor} from './city-light.js';import {site,river,bridges,LANE,BANK_RAIL} from './city-site.js';
const {PI,sin,cos}=Math,G=GROUND,V=(...a)=>new THREE.Vector3(...a),UP=V(0,1,0),BOTH=[1,-1],LED='#7fdcff';
/** Прямой стержень от a до b. */
const rod=(k,a,b,r,o,n=6)=>{const l=b.clone().sub(a),long=l.length();k.add(new THREE.CylinderGeometry(r,r,long,n,1,true).translate(0,long/2,0),o,new THREE.Matrix4().compose(a,new THREE.Quaternion().setFromUnitVectors(UP,l.normalize()),V(1,1,1)))};
/** Перила от точки a до точки b, [x, z]. Они идут вдоль X или вдоль Z. На концах стоят столбики потолще: там сходятся перила моста и набережной. foot: на какой высоте стоят столбики. */
export const railing=(k,a,b,foot=G)=>{const long=Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1]),lengthwise=a[0]===b[0],n=Math.round(long/2.6),bar=(w,y,h,o)=>k.prism(rect((a[0]+b[0])/2,(a[1]+b[1])/2,...(lengthwise?[w,long]:[long,w])),G+y,G+y+h,o);
 for(let i=0;i<=n;i++){const t=i/n,at=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(i%n)k.prism(rect(...at,.07,.07),foot,G+1.1,{color:'#aeb7c0'});else k.prism(rect(...at,.16,.16),foot,G+1.24,{color:'#c6ced5',roof:'#e3e8ec'})}
 bar(.1,1.1,.07,{color:'#c6ced5',roof:'#e3e8ec'});for(const y of [.36,.6,.84])bar(.03,y,.03,{color:'#aeb7c0'})};
/** Вантовый мост: полотно, бордюры у проезжей части, перила, пилон из двух наклонных ног и ванты. Пилон стоит ближе к цеху, чем эстакада, поэтому ванты её не задевают. */
const cabled=(k,x)=>{const {half,rail,from,to}=bridges(),{level,near,far}=river(),mid=-54-site.z,long=from-to,at=(from+to)/2,HIGH=28,lean=t=>3.9*t**1.6;
 k.prism(rect(x,at,2*half,long),G-.5,G-.02,{color:'#b5bfc8',roof:'#5b6066'});k.prism(rect(x,at,2*half-3,long),G-1.2,G-.5,{color:'#98a3ad',roof:false});k.quad([x-half,G-.5,from],[x-half,G-.5,to],[x+half,G-.5,to],[x+half,G-.5,from],{color:'#8d98a2'});
 // У бордюра есть разрыв в начале моста: там переход.
 for(const e of BOTH){k.prism(rect(x+e*(LANE+.06),at-1.6,.12,long-3.2),G,G+.11,{color:'#c3ccd4',roof:'#dbe1e6'});
  railing(k,[x+e*rail,near+BANK_RAIL],[x+e*rail,far-BANK_RAIL]);
  k.prism(rect(x+e*(half+.02),at,.03,long),G-.3,G-.22,{color:LED,style:SKIN.light,glow:1,roof:false});
  k.prism(cut(rect(x+e*6.75,mid,1.15,1.9),.35,2),level-.5,HIGH,{color:'#d8dfe5',steps:14,roof:'#e5eaee',shape:t=>[1-.38*t,0,-e*lean(t)]});
  for(const d of BOTH)for(let i=1;i<=8;i++){const t=.5+.06*i,a=V(x+e*(6.75-lean(t)),level+(HIGH-level)*t,mid+d*.3),b=V(x+e*(half-.08),G+.05,mid+d*(1.2+i*2.1));rod(k,a,b,.045,{color:'#e8edf1'});k.add(new THREE.CylinderGeometry(.1,.12,.35,8).translate(b.x,b.y,b.z),{color:'#9da8b2'})}}
 k.prism(cut(rect(x,mid,6.2,1.1),.2),HIGH-8.2,HIGH-7.2,{color:'#d8dfe5',roof:'#e5eaee'});k.prism(rect(x,mid,5.4,.06),HIGH-8.32,HIGH-8.2,{color:LED,style:SKIN.light,glow:.9});k.prism(cut(rect(x,mid,5.7,1),.2),HIGH-.7,HIGH+.1,{color:'#d8dfe5',roof:'#e5eaee'})};
/** Путь поезда: верх бруса, по которому он едет, и насколько каждый путь отстоит от середины. */
export const RAIL={y:6.1,gap:1.9,get z(){return -80-site.z}};
/** Докуда тянется эстакада. Там её уже скрыла дымка. */
export const TRACK=440;
/** Сечение полотна от низа к краям: [вбок, вверх от верха бруса]. */
const GIRDER=[[0,-2.25],[1.1,-2.2],[2,-1.95],[3.5,-1.02],[3.95,-.92],[3.95,-.58],[0,-.58]];
/** Эстакада: коробчатое полотно с узким низом, на нём два бруса для поездов, прозрачные щиты от ветра и опоры, которые расходятся кверху. Под мостами опор нет. */
export const viaduct=()=>{const k=heap(),{level}=river(),{y,z,gap}=RAIL,{x:X,half}=bridges(),clear=half+4,line=(a,b,o,x0=-TRACK,x1=TRACK)=>{const [za,ya]=a,[zb,yb]=b;k.quad([x0,y+ya,z+za],[x1,y+ya,z+za],[x1,y+yb,z+zb],[x0,y+yb,z+zb],o)};
 GIRDER.slice(1).forEach((b,i)=>{const a=GIRDER[i],o={color:i>4?'#8b959f':i===4?'#dde3e8':i>2?'#c3ccd4':'#aab5bf'};line(a,b,o);line([-b[0],b[1]],[-a[0],a[1]],o)});
 for(const s of BOTH){const out=s*3.95;k.prism(rect(0,z+s*3.97,2*TRACK,.03),y-.8,y-.72,{color:LED,style:SKIN.light,glow:1,roof:false});
  k.prism(rect(0,z+s*gap,2*TRACK,.8),y-.14,y,{color:'#e1e6ea',roof:'#cfd6dc'});k.prism(rect(0,z+s*gap,2*TRACK,.46),y-.58,y-.14,{color:'#7b8690',roof:false});k.prism(rect(0,z+s*gap,2*TRACK,.1),y,y+.012,{color:'#46525f',roof:'#46525f'});
  k.prism(rect(0,z+out*.985,2*TRACK,.06),y+.18,y+.25,{color:'#eef1f4',roof:'#f4f6f8'});for(let x=-TRACK+3;x<TRACK;x+=5.2)k.prism(rect(x,z+out*.985,.09,.07),y-.58,y+.2,{color:'#c9d1d8'})}
 k.prism(rect(0,z,2*TRACK,.05),y-.57,y-.5,{color:'#ffd9a0',style:SKIN.light,glow:.5});
 // Опоры: между мостами и по обе стороны от них, под самими мостами пролёт длиннее.
 const reach=(from,to)=>{const n=Math.max(1,Math.round((to-from)/27));return Array.from({length:n+1},(_,i)=>from+(to-from)*i/n)};
 for(const x of [...reach(-X+clear,X-clear),...[1,-1].flatMap(s=>reach(X+clear,TRACK-10).map(v=>s*v))]){const top=y-2.1,put=(h,u)=>{const t=Math.max(0,(h-.45)/.55),a=u*2*PI,w=.62+.1*(1-h)+.25*t*t,d=1.05+.15*(1-h)+2*t**2.2;return [x+w*sin(a),level-.6+(top-level+.6)*h,z+d*cos(a)]};k.add(skin((u,v)=>put(v,u),20,16),{color:'#d3dae0'});k.prism(rect(x,z,1.5,5.6),top-.02,top+.3,{color:'#9da8b2',roof:false})
  // Стык пролётов над опорой.
  ;for(const s of BOTH)k.prism(rect(x,z+s*3.96,.12,.06),y-1.02,y-.56,{color:'#6d7781',roof:false})}
 return k.done()};
export const spans=()=>{const k=heap();for(const s of BOTH)cabled(k,s*bridges().x);const o=new THREE.Mesh(k.done(),outdoor);o.frustumCulled=false;return o};
