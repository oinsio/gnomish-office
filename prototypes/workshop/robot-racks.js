// Стеллажи технологичного цеха: витрина со сданными кубами, стеллаж с металлическими кассетами и стеллаж с серыми ящиками.
// Начало отсчёта на полу под серединой, лицом стеллаж смотрит вдоль Z. Кассеты и ящики только украшают цех.
import * as THREE from 'three';import {turn,put,slab,rounded} from './robot-parts.js';import {bolt} from './robot-body.js';import {mesh,box} from './robot-props.js';import {skin,light,assemble,repeat,AMBER,BLUE} from './robot-steel.js';import {pedestal,inset,front,sheet} from './robot-form.js';import {cube} from './robot-cube.js';
const {PI}=Math,BOTH=[1,-1],rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],at=(x,y,z,turn=0)=>new THREE.Matrix4().makeRotationX(turn).setPosition(x,y,z);
// ─── Сданные кубы ───
/** Витрина: размеры корпуса, низ полок и сколько места занимает один куб. */
const SHOW={w:1.94,h:2.34,d:.6,low:.5,cell:[.6,.585]};
const cells=Array.from({length:9},(_,i)=>[(i%3-1)*SHOW.cell[0],SHOW.low+(2-(i/3|0))*SHOW.cell[1]]);
const showParts=()=>{const {w,h,d,low,cell:[cw,ch]}=SHOW,y0=low-.05,o=rect(-w/2,y0,w/2,h),open=inset(o,.075),shelf=y=>rect(-w/2+.05,-d/2+.06,w/2-.05,d/2-.05),post=pedestal({base:[.62,.27],waist:[.3,.12],top:[.72,.22],mid:.5,open:30,ribs:0,y1:y0+.02}),rows=[0,1,2].map(i=>low+i*ch);
 const more={white:[front(o,.11,d/2-.11,{bevel:.036,soft:5,r:.17,holes:[rounded(open,.11,7)]})],led:[front(inset(o,.012),.014,d/2-.124,{bevel:.003,r:.16,holes:[rounded(open,.11,7)]})],iron:[front(inset(o,.02),d-.17,-d/2+.05,{bevel:.012,r:.16,holes:[rounded(inset(open,-.005),.11,7)]}),front(inset(o,.02),.05,-d/2,{bevel:.022,soft:4,r:.16})],
  // Полки из тёмного стекла. Холодный свет идёт под верхом каждой полки и по её переднему краю.
  glass:rows.map(y=>sheet(shelf(),.016,y,{r:.03,bevel:.004})),cold:[...rows.map(y=>box(w-.2,.008,.01,.003,[0,y-.008,d/2-.145])),...rows.flatMap((y,i)=>[-1,0,1].map(k=>box(.3,.014,.03,.006,[k*cw,y+ch-.03,-.02]))) ],steel:rows.flatMap(y=>[-1,0,1].map(k=>sheet(rect(k*cw-.15,-.15,k*cw+.15,.15),.006,y+.006,{r:.04,bevel:.002})))};
 for(const [m,l] of Object.entries(more))(post[m]??=[]).push(...l);return post};
const PANE=new THREE.MeshPhysicalMaterial({color:'#cfeaff',transparent:true,opacity:.05,roughness:.05,envMapIntensity:.35,depthWrite:false,side:THREE.DoubleSide});
/** Стеклянная дверца с тонкой ручкой. Петля в начале координат, k говорит, в какую сторону идёт стекло. */
const glassDoor=k=>{const {w,h,low}=SHOW,l=w/2-.085,y0=low+.03,y1=h-.08,g=new THREE.Group(),glass=new THREE.Mesh(front(rect(Math.min(0,k*l),y0,Math.max(0,k*l),y1),.008,0,{bevel:.002,r:.05}),PANE);glass.renderOrder=2;g.add(glass,mesh(box(.014,.13,.022,.005,[k*(l-.03),low+SHOW.cell[1]-.03,.018]),skin.steel));return g};
/** Витрина на девять кубов. fill(colors) ставит по кубу на каждый цвет из списка, open(k) раскрывает дверцы. */
export const showcase=()=>{const g=new THREE.Group(),cold=light('#9fd4ff',1.15),led=light(BLUE,1),leaves=BOTH.map(k=>{const o=glassDoor(k);o.position.set(-k*(SHOW.w/2-.082),0,SHOW.d/2-.045);g.add(o);return [o,k]}),boxes=cells.map(([x,y],i)=>{const o=cube(String(i+1).padStart(2,'0'));o.position.set(x,y+.209,.0);g.add(o);return o});
 g.add(assemble('showcase',showParts,{cold,led}));g.userData={fill:colors=>boxes.forEach((o,i)=>{o.visible=i<colors.length;if(o.visible)o.userData.paint(colors[i])}),open:k=>{for(const [o,s] of leaves)o.rotation.y=-s*1.7*k}};g.userData.fill([]);return g};
// ─── Кассеты ───
/** Стеллаж с кассетами: правый верхний угол срезан, как на картинке. */
const CASE={w:1.92,h:1.98,d:.56,rows:[.62,1.03,1.44],lean:.72};
const caseParts=()=>{const {w,h,d,rows}=CASE,side=rounded([[-d/2,0],[d/2,0],[d/2,1.56],[d/2-.2,h],[-d/2,h]],.02,4);return {hull:[...BOTH.map(k=>slab(side,.05,{bevel:.008}).rotateY(PI).translate(k*(w/2-.025),0,0)),box(w-.06,.09,.06,.01,[0,h-.05,.1]),box(w-.06,.05,.36,.01,[0,h-.03,-.1]),...rows.map(y=>box(w-.06,.075,.05,.01,[0,y-.03,d/2-.03]))],
  iron:[box(w-.08,.44,.05,.012,[0,.24,d/2-.05]),box(w-.08,h-.06,.03,.004,[0,h/2,-d/2+.02]),...rows.map(y=>box(w-.08,.025,d-.08,.004,[0,y-.02,-.01]))],edge:[box(w-.28,.28,.022,.01,[0,.25,d/2-.018]),box(w-.02,.06,d+.02,.01,[0,.03,0])],dark:[box(w-.34,.008,.006,.002,[0,.33,d/2-.005])],
  amber:[...rows.map(y=>box(.34,.018,.012,.005,[-.2,y-.03,d/2-.001])),box(.34,.02,.012,.005,[-.2,h-.05,.135])],steel:[...BOTH.flatMap(k=>[.12,1.2].map(y=>put(bolt(.016),[k*(w/2-.001),y,.12],[k,0,0])))]}};
const SILVER=new THREE.MeshPhysicalMaterial({color:'#b4b5b9',metalness:.5,roughness:.36});
/** Кассета: стальной футляр с крышкой и четырьмя винтами. */
const cassette=()=>({silver:[box(.34,.05,.3,.012,[0,.027,0]),box(.345,.03,.305,.01,[0,.07,0])],edge:[box(.33,.012,.29,.004,[0,.053,0])],pole:[box(.23,.006,.2,.003,[0,.087,0])],gold:BOTH.flatMap(a=>BOTH.map(b=>put(turn([[0,0],[.0095,0],[.0085,.004],[0,.0045]],{seg:16,round:.001}),[a*.14,.085,b*.12])))});
const rest=()=>({steel:BOTH.map(k=>put(turn([[0,0],[.012,0],[.012,.06],[.009,.066],[0,.066]],{seg:18,round:.002}),[k*.17,0,0])),dark:[box(.3,.11,.03,.006,[0,.055,-.24])]});
export const cassettes=()=>{const g=assemble('cassettes',caseParts,{amber:light(AMBER,1.35)}),spots=CASE.rows.flatMap(y=>[-1.5,-.5,.5,1.5].map(k=>[k*.45,y]));g.add(repeat('cassette',cassette,spots.map(([x,y])=>at(x,y+.108,-.05,CASE.lean)),{gold:skin.amber,silver:SILVER}),repeat('cassette rest',rest,spots.map(([x,y])=>at(x,y-.006,.17))));return g};
// ─── Ящики ───
/** Стеллаж с ящиками: четыре полки между стойками. */
const BINS={w:1.5,h:2.42,d:.6,rows:[.16,.72,1.28,1.84]};
const binParts=()=>{const {w,h,d,rows}=BINS,x=w/2-.04;return {hull:BOTH.flatMap(a=>BOTH.map(b=>box(.07,h,.07,.014,[a*x,h/2,b*(d/2-.04)]))),edge:[...rows,h-.1].flatMap(y=>[...BOTH.map(b=>box(w-.12,.06,.04,.01,[0,y-.03,b*(d/2-.04)])),...BOTH.map(a=>box(.04,.06,d-.12,.01,[a*x,y-.03,0]))]),iron:[...rows.map(y=>box(w-.1,.018,d-.1,.004,[0,y-.012,0])),...BOTH.flatMap(a=>BOTH.map(b=>box(.12,.03,.12,.01,[a*x,.015,b*(d/2-.04)])))],steel:BOTH.flatMap(a=>rows.map(y=>put(bolt(.012),[a*x,y-.03,d/2-.005],[0,0,1]))),amber:BOTH.map(a=>box(.014,.3,.01,.004,[a*x,1.0,d/2-.003]))}};
/** Ящик: скруглённый корпус, крышка, ручка-прорезь и янтарная метка без надписи. */
const bin=()=>{const W=.6,H=.36,D=.46,f=D/2;return {crate:[front(rect(-W/2,.0,W/2,H),D,-f,{bevel:.02,soft:4,r:.05})],hull:[box(W+.03,.045,D+.03,.014,[0,H+.012,0])],dark:[box(.2,.03,.012,.006,[0,.1,f-.003]),...BOTH.map(k=>box(.012,H-.08,.008,.003,[k*(W/2-.055),H/2,f]))],amber:[box(.15,.05,.01,.006,[0,.235,f+.002])]}};
const CRATE=new THREE.MeshPhysicalMaterial({color:'#4a4e59',metalness:.15,roughness:.55});
export const crates=()=>{const amber=light(AMBER,1.05),g=assemble('crates',binParts,{amber}),spots=BINS.rows.flatMap((y,i)=>[-.335,.335].filter((_,k)=>!(i===2&&k===1)).map(x=>at(x,y,0)));g.add(repeat('bin',bin,spots,{amber,crate:CRATE}));return g};
