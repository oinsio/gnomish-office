// Выдача кубов: белая стойка с окном, из которого робот берёт куб для новой задачи, и стеклянная шахта, где ждут следующие кубы. Она заменяет сундук.
// Стоит в мерках робота: робот в начале отсчёта, лицом вдоль Z, стойка перед ним. Размеры окна и ход куба записаны в NICHE, потому что по ним движется рука.
import * as THREE from 'three';import {rounded} from './robot-parts.js';import {NICHE} from './robot-work.js';import {box,draw,mesh,join} from './robot-props.js';import {skin,light,assemble,BLUE,TEAL} from './robot-steel.js';import {pedestal,sheet,inset,front} from './robot-form.js';import {blank} from './robot-cube.js';
const {PI,sin,min,max}=Math,BOTH=[1,-1],F=NICHE.front,WIN={half:.3,low:.76,high:1.27},LOOK={half:.33,low:NICHE.screen-.186,high:NICHE.screen+.186},MIDDLE=F+.3;
/** Корпус спереди: прямоугольник с круглыми углами. Стоит он на такой же гнутой опоре, как столы. */
const body=(d=0)=>rounded(inset([[-.475,.62],[.475,.62],[.475,1.89],[-.475,1.89]],d),.2,8);
const hole=({half,low,high},d=0,r=.05)=>rounded([[-half-d,low-d],[half+d,low-d],[half+d,high+d],[-half-d,high+d]],r,6);
/** Шахта: прозрачная труба с округлыми углами, в ней кубы ждут друг над другом. */
const SHAFT={r:.285,y0:1.88,y1:2.86,gap:.46};
const ringed=(d,y,t,o={})=>{const r=SHAFT.r+d,at=q=>[[-q,MIDDLE-q],[q,MIDDLE-q],[q,MIDDLE+q],[-q,MIDDLE+q]];return sheet(at(r),t,y,{r:.12+d,bevel:.004,...o,hole:o.hole&&at(r-o.hole)})};
const parts=()=>{const o=pedestal({base:[.4,.3],waist:[.13,.11],top:[.3,.17],mid:.5,open:36,ribs:0,y1:.655});for(const l of Object.values(o))for(const g of l)g.translate(0,0,MIDDLE);
 const more={white:[front(body(),.1,F,{bevel:.034,soft:5,holes:[hole({half:.375,low:.7,high:1.77},0,.09)]}),ringed(.035,1.93,.07,{bevel:.02}),ringed(.035,SHAFT.y1+.09,.1,{bevel:.028})],
  glass:[front(hole({half:.38,low:.695,high:1.775},0,.09),.02,F+.022,{holes:[hole(WIN)]})],led:[front(body(.012),.016,F+.1,{bevel:.003,holes:[hole(WIN,.05)]}),ringed(.02,1.945,.014),ringed(.02,SHAFT.y1-.012,.014)],
  iron:[front(body(.03),.42,F+.118,{bevel:.05,soft:5,holes:[hole(WIN,.02)]})],
  dark:[box(2*WIN.half+.05,WIN.high-WIN.low+.05,.03,.005,[0,(WIN.low+WIN.high)/2,F+.53]),...[-1,0,1].map(i=>box(.5,.014,.05,.005,[0,1.3+i*.05,F+.53]))],
  steel:[box(.2,SHAFT.y1-SHAFT.y0,.02,.006,[0,(SHAFT.y0+SHAFT.y1)/2+.03,MIDDLE+SHAFT.r+.02])],blue:BOTH.map(k=>front(rounded([[k*.395,.84],[k*.425,.84],[k*.425,1.66],[k*.395,1.66]],.014,4),.02,F-.006,{bevel:.003}))};
 for(const [m,l] of Object.entries(more))(o[m]??=[]).push(...l);return o};
/** Экран стойки: ближайшие задачи в очереди. Робот касается верхней строки, и она загорается. */
const queue=()=>draw(660,372,(x,w,h)=>{x.fillStyle='#02090e';x.fillRect(0,0,w,h);const gem=(a,b,r)=>{x.beginPath();x.moveTo(a,b-r);x.lineTo(a+r,b);x.lineTo(a,b+r);x.lineTo(a-r,b);x.closePath()},bar=(a,b,l,t,k)=>{x.globalAlpha=k;x.beginPath();x.roundRect(a,b,l,t,t/2);x.fill()};
 [0,1,2].forEach(i=>{const y=24+i*112;x.fillStyle='#10394c';x.globalAlpha=i?.5:.9;x.beginPath();x.roundRect(22,y,w-44,98,16);x.fill();x.strokeStyle='#4fd0ff';x.lineWidth=3;x.globalAlpha=i?.3:.9;x.stroke();x.fillStyle=['#12dcff','#ff3f9e','#ffb81f'][i];x.globalAlpha=i?.6:1;gem(84,y+49,27);x.fill();x.fillStyle='#d8f6ff';bar(140,y+26,[300,230,330][i],15,i?.45:.9);bar(140,y+58,[210,320,180][i],11,i?.25:.5)});x.globalAlpha=1});
const PANE=new THREE.MeshPhysicalMaterial({color:'#bfeaff',transparent:true,opacity:.1,roughness:.06,depthWrite:false,side:THREE.DoubleSide});
/** Выдача. live({door, lit}, t, поза): door открывает окно, lit зажигает строку, по которой выбрали задачу, а лоток едет вместе с кубом. */
export const dispenser=()=>{const g=new THREE.Group(),led=light(BLUE,1.1),edge=light(TEAL,.6),{low,high,half}=WIN,inner=light(TEAL,.4);g.add(assemble('dispenser',parts,{led}));
 g.add(mesh(front(hole(WIN,.014),.01,F+.016,{bevel:.002,holes:[hole(WIN,.002)]}),edge),mesh(box(2*half-.12,.012,.02,.004,[0,high-.012,F+.2]),inner));
 const tray=mesh(join([sheet([[-.235,-.21],[.235,-.21],[.235,.2],[-.235,.2]],.018,0,{r:.05,bevel:.004})]),skin.steel),y=(low+high)/2;tray.position.y=NICHE.in[1]-.202;
 // Створка состоит из двух половин: верхняя уходит вверх, нижняя вниз.
 const leaf=k=>{const o=new THREE.Group(),h=(high-low)/2,a=front(rounded([[-half,0],[half,0],[half,k*(h-.004)],[-half,k*(h-.004)]],.03,4),.016,0,{bevel:.003}),l=mesh(box(2*half-.09,.007,.006,.002,[0,k*.022,-.002]),edge);o.add(mesh(a,'gun'),l);o.userData.k=k;return o},leaves=BOTH.map(leaf);g.add(tray,...leaves);
 const face=new THREE.Mesh(new THREE.PlaneGeometry(2*LOOK.half,LOOK.high-LOOK.low),new THREE.MeshStandardMaterial({color:'#000000',emissive:'#ffffff',emissiveMap:queue(),emissiveIntensity:1,roughness:.2}));face.rotation.y=PI;face.position.set(0,NICHE.screen,F+.0205);
 const mark=new THREE.Mesh(new THREE.PlaneGeometry(.62,.1),new THREE.MeshBasicMaterial({color:'#ffc46b',transparent:true,opacity:.6,depthWrite:false,blending:THREE.AdditiveBlending}));mark.rotation.y=PI;mark.position.set(0,NICHE.screen+.113,F+.019);g.add(face,mark);
 // Кубы в шахте парят. Когда робот забрал куб, они опускаются на одно место.
 const pane=new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(rounded([[-SHAFT.r,-SHAFT.r],[SHAFT.r,-SHAFT.r],[SHAFT.r,SHAFT.r],[-SHAFT.r,SHAFT.r]],.11,8).map(p=>new THREE.Vector2(...p))),{depth:SHAFT.y1-SHAFT.y0,bevelEnabled:false}).rotateX(-PI/2).translate(0,SHAFT.y0,MIDDLE),PANE);pane.renderOrder=2;const spare=[0,1,2].map(()=>{const o=blank();g.add(o);return o});g.add(pane);
 g.userData.live=({door:d=0,lit:on=0}={},t,s)=>{leaves.forEach(o=>{const k=o.userData.k;o.position.set(0,y+k*d*.235,F+.046);o.scale.y=max(.02,1-d*.96);o.visible=d<.98});const at=s?.hold.at[2]??NICHE.in[2];tray.position.z=min(NICHE.in[2],max(NICHE.out[2],at>=NICHE.out[2]-.001?at:NICHE.out[2]+(NICHE.in[2]-NICHE.out[2])*min(1,2*(1-d))));edge.emissiveIntensity=.55+1.1*d;inner.emissiveIntensity=.3+1.2*d;mark.visible=!!on;
  const fall=s?.gear.next??0;spare.forEach((o,i)=>{const k=i-fall;o.visible=k>-.4&&k<1.75;o.position.set(0,SHAFT.y0+.31+k*SHAFT.gap+.008*sin(t*1.2+i),MIDDLE);o.scale.setScalar(max(.001,min(1,(1.75-k)*3)))})};g.userData.live({},0);return g};
