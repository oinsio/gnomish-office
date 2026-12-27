// Знаки причины, по которой задача ждёт человека: вопрос при эскалации, восклицательный знак при сбое и шестерёнка на контрольной точке.
// Знак похож на вывеску мастерской: светящееся стекло лежит в латунном лотке. Он висит над кубом и смотрит вдоль Z, начало координат в его середине.
import * as THREE from 'three';
import {put,sheet,shining,turn,turned} from './metal.js';
import {roomItem} from './room.js';

const {PI,sin,cos,sqrt}=Math,TURN=2*PI;
/** Цвета стекла: сам цвет, край и яркая середина. Жёлтый и красный те же, что в приложении, а голубой виден и на светлом, и на тёмном полу. */
export const SIGN_COLORS={escalation:{glow:'#ffb629',edge:'#e07800',core:'#ffd34d'},infra:{glow:'#ff4a2b',edge:'#b81400',core:'#ff5f3c'},checkpoint:{glow:'#1fc4ff',edge:'#0077b8',core:'#46d2ff'}};
/** Лоток шире стекла: латунный бортик на rim, а тёмная подложка на back, чтобы знак был виден и на светлом полу. */
const TRAY={rim:.028,back:.046},FLAT=.8,FRONT=.012;
const plate=(paint,shape,depth,holes)=>turn(put(sheet(paint,shape,depth,holes),0,-depth/2,0),PI/2);
const lathe=(paint,profile,n=30)=>turn(turned(paint,profile,{n,edge:1.3}),PI/2);

// ─── Стекло ───
const lit=g=>{const q=g.index?g.toNonIndexed():g;q.deleteAttribute('uv');q.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count*3).fill(1),3));return [['lit',q]]};
/** Точка кривой и направление вбок от неё. */
const at=(curve,t)=>{const p=curve.getPointAt(t),d=curve.getTangentAt(t);return {x:p.x,y:p.y,nx:-d.y,ny:d.x}};
/** Стекло вдоль кривой: передняя половина трубки, немного сплющенной. half(t) задаёт половину ширины. */
const glass=(curve,half,n=40,m=10)=>{const pos=[],nor=[],idx=[],row=m+1;for(let i=0;i<=n;i++){const t=i/n,{x,y,nx,ny}=at(curve,t),r=half(t);for(let j=0;j<=m;j++){const c=cos(j/m*PI),s=sin(j/m*PI);pos.push(x+nx*c*r,y+ny*c*r,FRONT+s*r*FLAT);nor.push(...new THREE.Vector3(nx*c*FLAT,ny*c*FLAT,s).normalize());if(i<n&&j<m){const a=i*row+j,b=a+row;idx.push(a,a+1,b,b,a+1,b+1)}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);return lit(g)};
/** Стеклянная капля: круглый конец трубки или лампа. */
const drop=(x,y,r)=>lit(new THREE.SphereGeometry(r,20,8,0,TURN,0,PI/2).rotateX(PI/2).scale(1,1,FLAT).translate(x,y,FRONT));
const path=points=>new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p,0)));
const tube=(curve,half)=>[...glass(curve,half),...[0,1].flatMap(t=>{const {x,y}=at(curve,t);return drop(x,y,half(t))})];

// ─── Лоток ───
/** Контур полосы вокруг кривой, концы круглые. */
const ribbon=(curve,half,n=40)=>{const side=s=>Array.from({length:n+1},(_,i)=>{const t=i/n,q=at(curve,t);return [q.x+q.nx*half(t)*s,q.y+q.ny*half(t)*s]}),cap=t=>{const q=at(curve,t),a=Math.atan2(q.ny,q.nx)+(t?0:PI);return Array.from({length:9},(_,i)=>{const w=a-(i+1)/10*PI;return [q.x+cos(w)*half(t),q.y+sin(w)*half(t)]})};return [...side(1),...cap(1),...side(-1).reverse(),...cap(0)]};
/** Лоток по контуру. outline(d) возвращает контур, отодвинутый от стекла на d, а hole(d) такой же контур отверстия. */
const tray=(outline,hole)=>[...put(plate('dark',outline(TRAY.back),.05,hole&&[hole(TRAY.back)]),0,0,-.02),...put(plate('brass',outline(TRAY.rim),.075,[outline(0)]),0,0,.012)];
/** Трубка в своём лотке. */
const stroke=(points,half)=>{const c=path(points);return [...tray(d=>ribbon(c,t=>half(t)+d)),...tube(c,half)]};
/** Круглая лампа в латунном гнезде. Такая стоит в точках обоих знаков. */
const lamp=(x,y,r)=>[...put([...lathe('dark',[[0,-.045],[r+TRAY.back,-.045],[r+TRAY.back,.005],[0,.005]]),...lathe('brass',[[r+TRAY.rim,-.02],[r+TRAY.rim,.045],[r+.008,.052],[r,.044],[r,0]])],x,y,0),...drop(x,y,r)];

// ─── Вопрос и восклицательный знак ───
const HOOK=[[-.17,.135],[-.14,.268],[0,.34],[.15,.268],[.16,.125],[.036,.01],[0,-.11]],DOT=-.325;
const question=()=>[...stroke(HOOK,()=>.06),...lamp(0,DOT,.07)];
const exclamation=()=>[...stroke([[0,.29],[0,.1],[0,-.1]],t=>.112-.05*t),...lamp(0,DOT,.076)];

// ─── Шестерёнка ───
const TEETH=8,COG={ring:.222,half:.064,out:.405,tooth:.056},HOLE=COG.ring-COG.half;
/** Контур шестерёнки, отодвинутый от стекла на d. */
const cog=d=>Array.from({length:TEETH},(_,i)=>{const a=i/TEETH*TURN,b=a+PI/TEETH,r=COG.ring+COG.half+d,out=COG.out+d,w=COG.tooth+d,p=(x,y)=>[cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y],foot=sqrt(r*r-w*w);return [p(foot,-w),p(out-.02,-w),p(out,.02-w),p(out,w-.02),p(out-.02,w),p(foot,w),[cos(b)*r,sin(b)*r]]}).flat();
const circle=r=>Object.assign(new THREE.Curve(),{getPoint:t=>new THREE.Vector3(cos(t*TURN)*r,sin(t*TURN)*r,0)});
const wheel=()=>[...tray(cog,d=>Array.from({length:40},(_,i)=>[cos(i/40*TURN)*(HOLE-d),sin(i/40*TURN)*(HOLE-d)])),...lathe('brass',[[HOLE-TRAY.rim,-.005],[HOLE-TRAY.rim,.045],[HOLE-.008,.052],[HOLE,.044],[HOLE,-.005]].reverse()),...glass(circle(COG.ring),()=>COG.half,64),
 ...Array.from({length:TEETH},(_,i)=>turn([...glass(new THREE.LineCurve3(new THREE.Vector3(COG.ring,0,0),new THREE.Vector3(COG.out-COG.tooth,0,0)),()=>COG.tooth,1),...drop(COG.out-COG.tooth,0,COG.tooth)],0,0,i/TEETH*TURN)).flat()];

// ─── Ореол ───
/** Ореол повторяет форму знака: силуэт рисуется на холсте и размывается. */
const line=(x,points,w)=>{x.lineWidth=w;x.beginPath();points.forEach((p,i)=>x[i?'lineTo':'moveTo'](p.x,p.y));x.stroke()},disk=(x,y,r)=>{x.beginPath();x.arc(0,y,r,0,TURN);x.fill()};
const SHAPE={escalation:x=>{line(x,path(HOOK).getPoints(40),.18);disk(x,DOT,.11)},infra:x=>{line(x,[{x:0,y:.29},{x:0,y:-.1}],.22);disk(x,DOT,.115)},checkpoint:x=>{x.lineWidth=.2;x.beginPath();x.arc(0,0,.29,0,TURN);x.stroke()}};
const HALO=1.5,halo=kind=>{const px=192,k=px/HALO,c=document.createElement('canvas');c.width=c.height=px;const x=c.getContext('2d');x.filter=`blur(${px*.05}px)`;x.translate(px/2,px/2);x.scale(k,-k);x.lineCap=x.lineJoin='round';x.strokeStyle=x.fillStyle='#fff';SHAPE[kind](x);SHAPE[kind](x);
 return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),color:SIGN_COLORS[kind].glow,transparent:true,opacity:.62,depthWrite:false,toneMapped:false})};

// ─── Знак ───
const once=f=>{const seen={};return k=>seen[k]??=f(k)},MAKE={escalation:question,infra:exclamation,checkpoint:wheel};
const bodies=once(kind=>{const {edge,core}=SIGN_COLORS[kind];return roomItem(MAKE[kind],null,{lit:()=>Object.assign(shining(edge,core),{toneMapped:false}),dark:()=>new THREE.MeshStandardMaterial({color:'#2a2027',vertexColors:true,roughness:.5,metalness:.3})})}),halos=once(halo),haloGeo=new THREE.PlaneGeometry(HALO,HALO);
/** Знак причины kind. userData.live двигает его: знак покачивается, чтобы была видна латунь. */
export const stopSign=kind=>{const g=new THREE.Group(),body=bodies(kind)(),glow=new THREE.Mesh(haloGeo,halos(kind));body.traverse(o=>{o.castShadow=o.receiveShadow=false});glow.position.z=-.09;g.add(glow,body);let t=0;
 g.userData.live=dt=>{t+=dt;body.rotation.y=.3*sin(t*1.3);glow.scale.setScalar(1+.05*sin(t*2.6))};return g};
