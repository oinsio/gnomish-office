// Стены цеха роботов. Кусок стены шириной BAY стоит на полу, середина куска в начале отсчёта, лицо смотрит вдоль Z. Куски бывают глухие, с окном и с воротами, а на стыках стоят колонны.
import * as THREE from 'three';import {put,turn} from './robot-parts.js';import {bolt} from './robot-body.js';import {box,join,mesh} from './robot-props.js';import {repeat,assemble} from './robot-steel.js';import {front,inset,sheet} from './robot-form.js';import {paint} from './robot-hours.js';
const {PI,hypot,min}=Math,BOTH=[1,-1],V=(...a)=>new THREE.Vector3(...a),rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
/** Ширина куска, высота стен, толщина стены и проём окна: низ, верх и на сколько он отступает от середины колонн. */
export const BAY=2.6,HIGH=5.2,THICK=.5,GLASS={low:.56,high:4.4,side:.2,deep:-.16};
/** Ворота занимают два куска. Проём: половина ширины, высота и срез верхних углов. */
export const GATE={half:1.6,high:3.25,cut:.55};
// ─── Гнутый лист ───
const quads=list=>{const at=[],n=[],uv=[];for(const [a,b,c,d,[x,y,z]] of list)for(const [p,u,v] of [[a,0,0],[b,1,0],[c,1,1],[a,0,0],[c,1,1],[d,0,1]]){at.push(...p);n.push(x,y,z);uv.push(u,v)}const g=new THREE.BufferGeometry();for(const [k,l,s] of [['position',at,3],['normal',n,3],['uv',uv,2]])g.setAttribute(k,new THREE.Float32BufferAttribute(l,s));return g};
const each=(points,f)=>points.slice(1).map((q,i)=>{const p=points[i],l=hypot(q[0]-p[0],q[1]-p[1]);return f(p,q,(q[0]-p[0])/l,(q[1]-p[1])/l)});
/** Лист стоит вертикально: points описывает его сверху слева направо, [x, z]. */
export const rise=(points,y0,y1)=>quads(each(points,(p,q,x,z)=>[[p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]],[-z,0,x]]));
/** Лист тянется вдоль X: points описывает его сбоку снизу вверх, [z, y]. */
export const run=(points,x0,x1)=>quads(each(points,(p,q,z,y)=>[[x0,p[1],p[0]],[x1,p[1],p[0]],[x1,q[1],q[0]],[x0,q[1],q[0]],[0,-z,y]]));
/** Труба с плавными поворотами по точкам. */
export const pipe=(points,r,bend=.16,seg=12)=>{const p=points.map(q=>V(...q)),path=new THREE.CurvePath();let from=p[0];for(let i=1;i<p.length-1;i++){const a=p[i].clone().add(p[i-1].clone().sub(p[i]).setLength(bend)),b=p[i].clone().add(p[i+1].clone().sub(p[i]).setLength(bend));path.add(new THREE.LineCurve3(from,a));path.add(new THREE.QuadraticBezierCurve3(a,p[i],b));from=b}path.add(new THREE.LineCurve3(from,p.at(-1)));return join(path.curves.map(c=>new THREE.TubeGeometry(c,c.isLineCurve3?1:8,r,seg,false)))};
/** Хомут на трубе и колодка, которой он держится за стену. dir — куда идёт труба. */
const clamp=(at,r,dir)=>[put(turn([[r,-.03],[r+.018,-.03],[r+.018,.03],[r,.03]],{seg:20}),at,dir),dir[1]?box(.05,.04,at[2],.008,[at[0],at[1],at[2]/2]):box(.04,.05,at[2],.008,[at[0],at[1],at[2]/2])];
// ─── Общее у всех кусков ───
const W=BAY/2;export const ribs=(from,to,z=0,step=.2,deep=.05)=>{const n=Math.max(1,Math.round((to-from)/step)),s=(to-from)/n;return [[from,z],...Array.from({length:n},(_,i)=>[[.22,0],[.34,deep],[.66,deep],[.78,0]].map(([k,d])=>[from+(i+k)*s,z+d])).flat(),[to,z]]};
/** Цоколь со скосом, карниз и верх стены. Наружная сторона лежит в robot-facade.js. */
const shell=(w=W)=>({trim:[run([[.17,0],[.17,.1]],-w,w),run([[.02,.5],[.02,.56]],-w,w),run([[.06,4.5],[.06,4.56]],-w,w)],rib:[run([[.17,.1],[.15,.1],[.15,.4],[.02,.5]],-w,w),run([[0,4.4],[.1,4.4],[.1,4.5],[.06,4.5]],-w,w),run([[.06,4.84],[.2,4.84],[.24,4.9],[.24,HIGH-.06],[.2,HIGH],[-THICK,HIGH]],-w,w)],panel:[run([[.06,4.56],[.06,4.84]],-w,w)]});
const more=(o,add)=>{for(const [k,l] of Object.entries(add))(o[k]??=[]).push(...l);return o};
/** Трубы под карнизом идут вдоль всей стены. */
const PIPES=[[4.74,.055],[4.62,.034]],along=(w=W)=>({pipe:PIPES.flatMap(([y,r])=>[put(turn([[0,0],[r,0],[r,2*w],[0,2*w]],{seg:16}),[-w,y,.2],[1,0,0])])});
/** Глухой кусок: стена из тёмных рёбер. */
const solid=()=>more(shell(),{wall:[rise(ribs(-W,W),.5,4.42)],...along()});
/** Три трубы спускаются по стене и уходят в щиток у пола. */
const drop=()=>({pipe:[-.28,0,.28].map((x,i)=>pipe([[x,4.7,.2],[x,4.1,.2],[x,1.5-.2*i,.2],[x+.0,1.5-.2*i,.02]],[.055,.055,.04][i],.14)),hull:[-.28,0,.28].flatMap((x,i)=>[3.7,2.4].flatMap(y=>clamp([x,y,.2],[.055,.055,.04][i],[0,1,0]))),panel:[-.28,0,.28].map((x,i)=>put(turn([[0,0],[.1,0],[.1,.03],[0,.03]],{seg:24}),[x,1.5-.2*i,.05],[0,0,1]))});
/** Решётка в цоколе. */
const vent=()=>({dark:[box(.92,.2,.01,.004,[0,.26,.152])],trim:[0,1,2,3].map(i=>box(.9,.018,.02,.004,[0,.19+i*.046,.158]))});
/** Янтарная лампа-чёрточка на трубе. */
const dash=()=>({hull:[box(.5,.075,.06,.014,[0,4.74,.27])],amber:[box(.4,.032,.012,.005,[0,4.74,.302])]});
// ─── Окно ───
/** Окно от цоколя до труб: стальной переплёт, стекло и перила перед ним. */
const windowBay=()=>{const {low,high,side,deep}=GLASS,x=W-side,hole=rect(-x,low,x,high),bars=[-x/3,x/3],o=shell();return more(o,{...along(),rib:[front(rect(-W,.44,W,4.6),.1,-.06,{bevel:.014,holes:[hole]})],mull:[front(inset(hole,-.02),.16,deep-.08,{bevel:.012,holes:[inset(hole,.055)]}),...bars.map(a=>box(.05,high-low,.12,.01,[a,(high+low)/2,deep])),...[1.42,3.42].map(y=>box(2*x,.045,.1,.01,[0,y,deep]))],trim:[run([[.02,low],[deep,low]],-x,x),front(hole,.3,-THICK+.02,{bevel:.002,holes:[inset(hole,.03)]})],
  pipe:[put(turn([[0,0],[.026,0],[.026,BAY],[0,BAY]],{seg:14}),[-W,1.02,.46],[1,0,0]),put(turn([[0,0],[.016,0],[.016,BAY],[0,BAY]],{seg:12}),[-W,.72,.46],[1,0,0]),put(turn([[0,0],[.016,0],[.016,BAY],[0,BAY]],{seg:12}),[-W,.44,.46],[1,0,0])],hull:BOTH.flatMap(k=>[box(.045,1.0,.045,.01,[k*W/2,.5,.46]),box(.14,.025,.14,.008,[k*W/2,.012,.46])]),amber:[box(.3,.014,.03,.005,[0,1.05,.46])]})};
const pane=()=>new THREE.PlaneGeometry(2*(W-GLASS.side),GLASS.high-GLASS.low).translate(0,(GLASS.high+GLASS.low)/2,GLASS.deep);
// ─── Колонны ───
/** Колонна на стыке кусков. lamp — с янтарной лампой. */
const column=lamp=>()=>{const o={rib:[rise([[-.25,0],[-.25,.14],[-.14,.28],[.14,.28],[.25,.14],[.25,0]],.56,4.86)],panel:[rise([[-.31,0],[-.31,.2],[-.19,.35],[.19,.35],[.31,.2],[.31,0]],0,.5)],trim:[rise([[-.28,0],[-.28,.17],[-.165,.315],[.165,.315],[.28,.17],[.28,0]],.5,.56)],steel:[.72,4.3].flatMap(y=>BOTH.map(k=>put(bolt(.016),[k*.09,y,.28],[0,0,1])))};return lamp?more(o,{dark:[box(.11,1.34,.02,.008,[0,2.5,.279])],amber:[box(.04,1.2,.02,.008,[0,2.5,.288])]}):more(o,{dark:[1.2,3.7].map(y=>box(.16,.02,.01,.003,[0,y,.28]))})};
/** Колонна в углу цеха. Она смотрит на середину, то есть вдоль X и вдоль Z сразу. Внизу на ней жёлтые полосы, посередине лампа. Сзади она закрыта, поэтому прячет торец стены, когда соседняя стена не видна. */
const corner=()=>{const c=.62,skew=g=>g.rotateY(PI/4).translate(.02,0,.02),face=c*Math.SQRT1_2;return {rib:[rise([[0,c],[c,0]],.56,HIGH)],panel:[rise([[0,c+.07],[c+.07,0]],0,.5)],trim:[skew(box(.24,1.5,.02,.01,[0,2.75,face-.012])),skew(box(.5,.9,.02,.01,[0,1.2,face-.012]))],amber:[skew(box(.05,1.3,.02,.008,[0,2.75,face]))],yellow:[0,1,2].map(i=>skew(front([[-.2,.84+i*.24],[.2,1.04+i*.24],[.2,1.16+i*.24],[-.2,.96+i*.24]],.012,face-.008,{bevel:.003}))),shell:[box(THICK,HIGH+.3,THICK,.01,[-THICK/2,HIGH/2-.15,-THICK/2]),rise([[c+.07,0],[0,0],[0,c+.07]],0,HIGH),sheet([[0,0],[c,0],[0,c]],.02,HIGH-.02,{r:.004,bevel:.002})]}};
// ─── Ворота ───
export const arch=(half,high,cut,low=0)=>[[-half,low],[half,low],[half,high-cut],[half-cut,high],[-half+cut,high],[-half,high-cut]];
/** Рама: два контура, открытые снизу. Внешний обходим снизу слева направо, внутренний обратно. */
export const frame=(out,hole)=>{const path=o=>[o[0],...o.slice(2).reverse(),o[1]];return [...path(out),...path(hole).reverse()].map(([x,y])=>[x,y])};
/** Портал ворот: стальная рама со срезанными углами, лампы, жёлтые полосы на стойках и порог. Он занимает два куска стены. */
const portal=()=>{const {half:h,high:H,cut:c}=GATE,out=arch(h+.72,H+.74,c+.4),hole=arch(h+.1,H+.1,c+.04),o=shell(BAY);o.trim=o.trim.slice(2);o.rib=o.rib.slice(1);o.rib.push(...BOTH.map(k=>run([[.17,0],[.17,.1],[.15,.1],[.15,.4],[.02,.5]],...[k*BAY,k*(h+.6)].sort((a,b)=>a-b))));
 const post=(x,y,w,t,z)=>BOTH.map(k=>box(w,t,.02,.006,[k*x,y,z]));return more(o,{...along(BAY),wall:BOTH.map(k=>rise(ribs(...[k*BAY,k*(h+.6)].sort((a,b)=>a-b)),.5,4.42)).concat(rise(ribs(-h-.6,h+.6),H+.6,4.42)),
  rib:[front(frame(out,hole),.5,-.08,{bevel:.05,soft:3})],panel:[front(frame(arch(h+.56,H+.58,c+.32),arch(h+.22,H+.22,c+.12)),.05,.41,{bevel:.016})],trim:[front(frame(arch(h+.14,H+.14,c+.06),arch(h,H,c)),.86,-THICK+.02,{bevel:.01}),front(frame(arch(h+.8,H+.85,.02),arch(h+.5,H+.5,c+.3)),.04,-.05,{bevel:.004}),...post(h+.39,2.32,.17,1.14,.462)],
  amber:[...post(h+.39,2.32,.055,.98,.474),...BOTH.map(k=>box(.66,.05,.02,.008,[k*.95,H+.4,.47]))],hull:[...BOTH.flatMap(k=>[box(.8,.5,.12,.03,[k*(h+.42),.25,.4]),box(.76,.05,.04,.01,[k*(h+.4),1.72,.455])]),box(.34,.14,.05,.02,[0,H+.4,.46])],steel:BOTH.flatMap(k=>[.12,.38].flatMap(y=>BOTH.map(q=>put(bolt(.02),[k*(h+.42)+q*.3,y,.46],[0,0,1])))),
  yellow:BOTH.flatMap(k=>[0,1,2].map(i=>front([[-.2,.66+i*.3],[.2,.9+i*.3],[.2,1.06+i*.3],[-.2,.82+i*.3]],.014,.455,{bevel:.003}).translate(k*(h+.4),0,0)))})};
/** Створка ворот. Её край в начале отсчёта, сама она уходит вдоль X. k говорит, в какую сторону. */
const leaf=k=>()=>{const {half:h,high:H,cut:c}=GATE,l=h+.06,flip=o=>o.map(([x,y,r])=>[k*x,y,r]),body=flip([[0,.02],[l,.02],[l,H-c],[l-c,H+.02],[0,H+.02]]),pane=flip([[.26,1.5,.06],[l-.3,1.5,.06],[l-.3,2.35,.06],[.26,2.35,.06]]);return {panel:[front(body,.1,-.05,{bevel:.014})],hull:[front(inset(body,.07),.03,.045,{bevel:.01,r:.05,holes:[inset(pane,-.05)]})],glass:[front(pane,.02,.042,{bevel:.003,r:.05})],trim:[box(.05,H-.2,.13,.01,[k*.028,H/2+.02,0])],teal:[box(.016,H-.5,.012,.004,[k*.075,H/2,.078])],yellow:[0,1,2].map(i=>front(flip([[.5,.5+i*.22],[.98,.74+i*.22],[.98,.86+i*.22],[.5,.62+i*.22]]),.01,.072,{bevel:.002})),steel:[box(.05,.5,.05,.012,[k*(l-.16),1.1,.09])]}};
/** Ворота: портал и две створки. live(k) раздвигает их, где k от 0 до 1. */
const gate=()=>{const g=assemble('wall gate',portal,paint),leaves=BOTH.map(k=>{const o=assemble('wall leaf'+k,leaf(k),paint);o.position.z=-.3;const back=assemble('wall leaf'+-k,leaf(-k),paint);back.rotation.y=PI;o.add(back);g.add(o);return [o,k]}),step=new THREE.PlaneGeometry(2*GATE.half,.34).rotateX(-PI/2).translate(0,.006,.42);step.attributes.uv.array.forEach((v,i,a)=>{if(i%2===0)a[i]=v*9});g.add(mesh(step,paint.hazard));g.userData.live=k=>{for(const [o,s] of leaves)o.position.x=s*k*(GATE.half-.02)};g.userData.live(0);return g};
// ─── Вся стена ───
/** Что есть у стен кроме колонн. Буква в плане стены называет кусок: s — глухой, v — глухой с решёткой, d — трубы вниз, w — окно, G — ворота на два куска. */
const KINDS={s:[solid],v:[solid,vent],d:[solid,drop],w:[windowBay],G:[]};
/** Собирает стену по плану из букв слева направо, если смотреть изнутри цеха. У стены есть gate, если в ней стоят ворота. */
export const wall=plan=>{const g=new THREE.Group(),total=[...plan].reduce((a,k)=>a+(k==='G'?2:1),0)*BAY,spots=new Map(),at=x=>new THREE.Matrix4().makeTranslation(x,0,0),add=(make,name,x)=>{if(!spots.has(name))spots.set(name,[make,[]]);spots.get(name)[1].push(at(x))},names=new Map([[solid,'solid'],[vent,'vent'],[drop,'drop'],[windowBay,'window']]);let x=-total/2,n=0;
 g.userData.windows=[];for(const [i,k] of [...plan].entries()){const w=k==='G'?2*BAY:BAY,mid=x+w/2;for(const make of KINDS[k])add(make,names.get(make),mid);if(k==='w')g.userData.windows.push(mid);if(k==='G'){const o=gate();o.position.x=mid;g.add(o);g.userData.gate=o;g.userData.door=mid}if(k!=='G'&&n++%2===0)add(dash,'dash',mid);if(i)add(column(i%2===1),'column'+i%2,x);x+=w}
 for(const [name,[make,list]] of spots)g.add(repeat('wall '+name,make,list,paint));
 if(g.userData.windows.length){const o=new THREE.InstancedMesh(pane(),paint.pane,g.userData.windows.length);g.userData.windows.forEach((x,i)=>o.setMatrixAt(i,at(x)));o.renderOrder=3;g.add(o)}
 return g};
/** Угловая колонна. */
export const cornerPost=()=>assemble('wall corner',corner,paint);
