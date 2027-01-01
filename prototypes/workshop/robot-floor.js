// Что нарисовано светом на полу цеха: участки этапов, их названия, янтарная дорожка задачи и белая дорожка возврата.
import * as THREE from 'three';import {box,draw} from './robot-props.js';import {repeat} from './robot-steel.js';import {sheet,inset} from './robot-form.js';import {mesh,join} from './robot-props.js';import {paint} from './robot-hours.js';
const {PI,hypot,atan2,max,min,round}=Math,rect=z=>[[z.x,z.z],[z.x+z.w,z.z],[z.x+z.w,z.z+z.d],[z.x,z.z+z.d]];
/** Радиус углов участка и глубина полосы, на которой написано название этапа. */
const R=.3;export const NAME=.62;
/** Участки: матовая плита в светящейся рамке. pad — краска плиты. */
export const zoneFrames=(zones,pad)=>{const g=new THREE.Group(),line=mesh(join(zones.map(z=>sheet(rect(z),.008,.008,{r:R,bevel:.001,hole:inset(rect(z),.035)}))),paint.frame),rim=mesh(join(zones.map(z=>sheet(inset(rect(z),-.03),.005,.005,{r:R+.03,bevel:.001,hole:inset(rect(z),.065)}))),paint.trim),mat=mesh(join(zones.map(z=>sheet(inset(rect(z),.05),.002,.003,{r:R-.05,bevel:.0004}))),pad);for(const o of [line,rim,mat])o.castShadow=false;mat.receiveShadow=false;g.add(rim,line,mat);return g};
export const padPaint=()=>new THREE.MeshStandardMaterial({transparent:true,roughness:.8,metalness:0,depthWrite:false});
/** Название этапа с номером в рамке. Картинка рисуется один раз, её цвет меняет краска. */
const PX=150;export const label=(n,name,w,h)=>{const map=draw(w*PX|0,h*PX|0,(x,W,H)=>{const s=H*.74,y=H/2;x.font=`700 ${H*.62}px system-ui,sans-serif`;x.textBaseline='middle';const text=name.toUpperCase();x.letterSpacing=H*.045+'px';const t=x.measureText(text).width,all=s+H*.3+t,k=Math.min(1,W*.98/all);x.translate((W-all*k)/2,y);x.scale(k,k);x.strokeStyle=x.fillStyle='#fff';x.lineWidth=H*.055;x.beginPath();x.roundRect(H*.03,-s/2,s-H*.06,s,H*.13);x.stroke();x.textAlign='center';x.font=`700 ${H*.5}px system-ui,sans-serif`;x.fillText(n,s/2,H*.035);x.textAlign='left';x.font=`700 ${H*.62}px system-ui,sans-serif`;x.fillText(text,s+H*.3,H*.045)});return map};
export const floorName=(n,z,ink)=>{const w=z.w-.7,h=NAME*.9,o=new THREE.Mesh(new THREE.PlaneGeometry(w,h).rotateX(-PI/2),new THREE.MeshBasicMaterial({map:label(n,z.name,w,h),transparent:true,depthWrite:false,color:ink}));o.position.set(z.x+z.w/2,.012,z.z+z.d-NAME/2-.1);o.renderOrder=2;return o};
// ─── Дорожки ───
/** Путь с плавными поворотами. bend говорит, за сколько мер до угла он начинает поворачивать. */
const soften=(path,bend)=>path.flatMap((q,i)=>{const a=path[i-1],b=path[i+1];if(!a||!b)return [q];const toward=p=>{const l=hypot(p[0]-q[0],p[1]-q[1]),k=min(bend,l*.48)/l;return [0,1].map(e=>q[e]+(p[e]-q[e])*k)},s=toward(a),t=toward(b);return Array.from({length:11},(_,k)=>{const u=k/10;return [0,1].map(e=>s[e]*(1-u)**2+2*q[e]*u*(1-u)+t[e]*u*u)})});
/** Точки через step по пути с закруглёнными поворотами: [x, z, куда идёт путь]. */
const along=(path,step,bend)=>{const p=soften(path,bend),out=[];let left=step/2;for(let i=1;i<p.length;i++){const [a,b]=[p[i-1],p[i]],l=hypot(b[0]-a[0],b[1]-a[1]),turn=atan2(-(b[1]-a[1]),b[0]-a[0]);while(left<l){out.push([a[0]+(b[0]-a[0])*left/l,a[1]+(b[1]-a[1])*left/l,turn]);left+=step}left-=l}return out};
const place=([x,z,turn])=>new THREE.Matrix4().makeRotationY(turn).setPosition(x,0,z),still=g=>{g.traverse(o=>o.castShadow=false);return g};
/** Уголок лежит на полу и смотрит вдоль X. */
const chevron=(s,t)=>sheet([[-s*.5,-s],[-s*.5+t,-s],[s*.5+t,0],[-s*.5+t,s],[-s*.5,s],[s*.5,0]],.006,.008,{r:.004,bevel:.001});
/** Путь задачи: янтарные чёрточки. Каждые arrows мер на нём стоят три уголка, которые показывают, куда он ведёт. */
export const taskPath=(path,{step=.62,bend=1.5,arrows=6.2}={})=>{const all=along(path,step,bend),every=max(4,round(arrows/step)),isArrow=i=>i%every===every-1&&i<all.length-1&&Math.abs(all[i][2]-all[i+1][2])<.01,g=new THREE.Group();g.add(repeat('task dash',()=>({amber:[box(.36,.008,.055,.003,[0,.006,0])]}),all.filter((_,i)=>!isArrow(i)).map(place),paint),repeat('task arrows',()=>({amber:[-.19,0,.19].map(x=>chevron(.13,.07).translate(x-.03,0,0))}),all.filter((_,i)=>isArrow(i)).map(place),paint));return still(g)};
/** Путь возврата: тонкие белые чёрточки, и между ними уголки смотрят назад, к прошлому этапу. */
export const backPath=path=>{const all=along(path,.3,.35),g=new THREE.Group(),arrow=i=>i===all.length-1||i%4===3&&i<all.length-3;g.add(repeat('back dash',()=>({back:[box(.13,.008,.03,.003,[0,.006,0])]}),all.filter((_,i)=>!arrow(i)).map(place),paint),repeat('back arrow',()=>({back:[chevron(.085,.045)]}),all.filter((_,i)=>arrow(i)).map(place),paint));return still(g)};
