// Экран с задачами: изогнутое тёмное стекло в белой раме на двух гнутых опорах. Он заменяет доску на стене.
// Начало отсчёта на полу под серединой экрана, лицом экран смотрит вдоль Z. Что на нём написано, говорит userData.paint.
import * as THREE from 'three';import {rounded,slab} from './robot-parts.js';import {light,assemble,TEAL,BLUE,AMBER} from './robot-steel.js';import {pedestal,sweep} from './robot-form.js';import {CUBE_LIGHT} from './robot-cube.js';
const {sin,cos}=Math,V=(...a)=>new THREE.Vector3(...a),BOTH=[1,-1];
/** Ширина по дуге, низ и верх стекла, радиус изгиба и на сколько края стойки отступают от края экрана. */
export const SCREEN={w:5.3,low:1.02,high:2.86,r:6.2,leg:1.45};
const {w:W,low:L,high:H,r:R,leg:LEG}=SCREEN;
/** Место на дуге: s мер вправо от середины. Зритель стоит внутри дуги, поэтому края ближе к нему. */
const bent=s=>{const a=s/R;return {p:V(R*sin(a),0,R-R*cos(a)),r:V(-sin(a),0,cos(a)),u:V(0,1,0),s:s+W/2}};
const arc=(from,to,n=40)=>Array.from({length:n+1},(_,i)=>bent(from+(to-from)*i/n)),all=arc(-W/2,W/2),rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const placed=(part,s)=>{const {p,r}=bent(s),m=new THREE.Matrix4().makeBasis(V(r.z,0,-r.x),V(0,1,0),r).setPosition(p);for(const l of Object.values(part))for(const g of l)g.applyMatrix4(m);return part};
const parts=()=>{const o={glass:[sweep(all,rect(-.02,L-.03,.008,H+.02))],
 white:[sweep(all,rounded([[-.15,L-.15],[.05,L-.17],[.13,L-.1],[.05,L-.012],[-.11,L-.012]],.035,4)),sweep(all,rounded([[-.09,H+.012],[.05,H+.012],[.1,H+.045],[.03,H+.085],[-.09,H+.085]],.022,4)),...BOTH.flatMap(k=>placed({cap:[slab(rounded([[-.15,L-.155],[.05,L-.175],[.135,L-.1],[.085,L+.1],[.07,H-.12],[.11,H+.045],[.035,H+.09],[-.13,H+.09]],.04,5),.075,{bevel:.026,soft:4})]},k*(W/2+.02)).cap)],
 hull:[sweep(all,rounded([[-.018,L],[-.1,L+.06],[-.15,(L+H)/2],[-.1,H-.06],[-.018,H]],.1,5))],
 iron:[sweep(arc(-W/2+.3,W/2-.3),rounded([[-.1,L-.21],[.02,L-.21],[.06,L-.15],[-.12,L-.15]],.015,3))],
 led:[sweep(all,rect(.006,L-.014,.02,L-.006)),sweep(all,rect(.006,H+.003,.02,H+.011)),sweep(arc(-W/2+.34,W/2-.34),rect(-.05,L-.216,-.03,L-.206))]};
 for(const k of BOTH)for(const [m,l] of Object.entries(placed(pedestal({base:[.3,.24],waist:[.085,.07],top:[.5,.1],mid:.4,open:34,ribs:0,y1:L-.2}),k*LEG)))(o[m]??=[]).push(...l);return o};
// ─── Что на экране ───
const FONT='system-ui,sans-serif',PX=520,COLUMNS=[['queue','В очереди',BLUE],['work','В работе',TEAL],['wait','Ждут вас',AMBER],['done','Готово','#3dff7c']],ROWS=5;
const gem=(x,a,b,r)=>{x.beginPath();x.moveTo(a,b-r);x.lineTo(a+r,b);x.lineTo(a,b+r);x.lineTo(a-r,b);x.closePath()},plate=(x,a,b,w,h,r)=>{x.beginPath();x.roundRect(a,b,w,h,r);x.fill()};
/** Название, которое помещается в ширину w. Длинное обрывается многоточием. */
const short=(x,text,w)=>{if(x.measureText(text).width<=w)return text;let n=text.length;while(x.measureText(text.slice(0,n).trimEnd()+'…').width>w)n--;return text.slice(0,n).trimEnd()+'…'};
/** Рисует доску: четыре колонки, в каждой карточки с номером и названием. Ромб на карточке того же цвета, что и куб задачи. */
const sheet=(x,w,h,tasks,names)=>{x.fillStyle='#02070c';x.fillRect(0,0,w,h);const g=x.createRadialGradient(w/2,h*1.15,0,w/2,h*1.15,w*.62);g.addColorStop(0,'#0a3a52');g.addColorStop(1,'#02070c00');x.fillStyle=g;x.fillRect(0,0,w,h);
 x.strokeStyle='#4fc8ff';x.lineWidth=1.5;x.globalAlpha=.07;for(let i=1;i<w/65;i++){x.beginPath();x.moveTo(i*65,0);x.lineTo(i*65,h);x.stroke()}for(let i=1;i<h/65;i++){x.beginPath();x.moveTo(0,i*65);x.lineTo(w,i*65);x.stroke()}x.globalAlpha=1;
 const col=(w-80)/COLUMNS.length,top=168,step=(h-top-34)/ROWS;x.textBaseline='middle';COLUMNS.forEach(([status,own,color],i)=>{const name=names?.[i]??own;const list=tasks.filter(t=>t.status===status),a=52+i*col,b=col-26;
  x.fillStyle=color;gem(x,a+26,74,20);x.fill();x.font=`600 50px ${FONT}`;x.fillStyle='#eaf8ff';x.textAlign='left';x.fillText(name,a+64,77,b-150);x.textAlign='right';x.fillStyle=color;x.font=`700 54px ${FONT}`;x.fillText(list.length,a+b-8,77);x.globalAlpha=.9;x.fillRect(a,122,b,5);x.globalAlpha=.25;x.fillRect(a,127,b,3);x.globalAlpha=1;
  list.slice(0,ROWS).forEach((t,k)=>{const y=top+k*step,q=step-20,lit=CUBE_LIGHT[t.color]??BLUE;x.fillStyle='#0e2a3a';x.globalAlpha=.82;plate(x,a,y,b,q,18);x.globalAlpha=.28;x.fillStyle=lit;plate(x,a,y,q*.98,q,18);x.globalAlpha=1;x.strokeStyle=status==='wait'?AMBER:'#2b6f8f';x.lineWidth=status==='wait'?4:2.5;x.beginPath();x.roundRect(a,y,b,q,18);x.stroke();
   x.fillStyle=lit;gem(x,a+q*.49,y+q/2,q*.24);x.fill();x.strokeStyle='#ffffffd0';x.lineWidth=3;x.stroke();x.textAlign='left';x.fillStyle='#8fd8f5';x.font=`700 34px ${FONT}`;x.fillText(String(t.n).padStart(2,'0'),a+q*1.12,y+q*.29);x.fillStyle='#f2fbff';x.font=`500 40px ${FONT}`;x.fillText(short(x,t.title,b-q*1.26),a+q*1.12,y+q*.68);
   // У задачи в работе видно, сколько этапов она прошла.
   if(t.stage)for(let s=0;s<t.stages;s++){x.fillStyle=s<t.stage?TEAL:'#28505f';plate(x,a+b-26-(t.stages-s)*34,y+q*.29-5,26,10,5)}})})};
const face=()=>{const g=new THREE.PlaneGeometry(W-.03,H-L,60,1),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const {p:q,r}=bent(p.getX(i));p.setXYZ(i,q.x+r.x*.011,p.getY(i)+(L+H)/2,q.z+r.z*.011);n.setXYZ(i,r.x,0,r.z)}return g};
/** Экран. paint({tasks, names}) пишет на нём задачи и названия колонок, live(t) понемногу меняет свет. Поля задачи те же, что в цехе с гномами: n, title, status и color. */
export const screen=()=>{const g=new THREE.Group(),led=light(BLUE,1.1),body=assemble('task screen',parts,{led}),c=document.createElement('canvas'),map=new THREE.CanvasTexture(c);c.width=(W-.03)*PX|0;c.height=(H-L)*PX|0;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
 const glass=new THREE.Mesh(face(),new THREE.MeshStandardMaterial({color:'#000000',emissive:'#ffffff',emissiveMap:map,emissiveIntensity:.95,roughness:.2}));g.add(body,glass);
 g.userData={paint:({tasks,names})=>{sheet(c.getContext('2d'),c.width,c.height,tasks,names);map.needsUpdate=true},live:t=>{led.emissiveIntensity=1+.2*sin(t*1.1)}};g.userData.paint({tasks:[]});return g};
