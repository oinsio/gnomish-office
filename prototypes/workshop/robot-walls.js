// Стены цеха роботов. Кусок стены шириной BAY стоит на полу, середина куска в начале отсчёта, лицо смотрит вдоль Z. Почти все куски стеклянные от пола до балки, а ещё бывают глухие и с воротами. Между двумя стёклами стоит тонкая стойка, а рядом с глухим куском колонна.
import * as THREE from 'three';import {put,turn} from './robot-parts.js';import {bolt} from './robot-body.js';import {box,mesh} from './robot-props.js';import {repeat,assemble} from './robot-steel.js';import {front,inset,sheet} from './robot-form.js';import {paint} from './robot-hours.js';import {BAY,THICK} from './robot-crew.js';export {BAY,THICK};
const {PI,hypot}=Math,BOTH=[1,-1],V=(...a)=>new THREE.Vector3(...a),rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
/** Высота стен, низ карниза под потолком и стекло: низ, верх и на сколько оно отступает от стыка кусков. Стены высокие, чтобы в цехе было просторно летать на дроне. */
export const HIGH=7.8,CORNICE=HIGH-.8,GLASS={low:.1,high:CORNICE,side:.04,deep:-.16};
/** Ворота занимают два куска. Проём: половина ширины, высота и срез верхних углов. top: верх стального портала, выше него снова стекло. */
export const GATE={half:1.6,high:3.25,cut:.55,top:4.4};
// ─── Гнутый лист ───
const quads=list=>{const at=[],n=[],uv=[];for(const [a,b,c,d,[x,y,z]] of list)for(const [p,u,v] of [[a,0,0],[b,1,0],[c,1,1],[a,0,0],[c,1,1],[d,0,1]]){at.push(...p);n.push(x,y,z);uv.push(u,v)}const g=new THREE.BufferGeometry();for(const [k,l,s] of [['position',at,3],['normal',n,3],['uv',uv,2]])g.setAttribute(k,new THREE.Float32BufferAttribute(l,s));return g};
const each=(points,f)=>points.slice(1).map((q,i)=>{const p=points[i],l=hypot(q[0]-p[0],q[1]-p[1]);return f(p,q,(q[0]-p[0])/l,(q[1]-p[1])/l)});
/** Лист стоит вертикально: points описывает его сверху слева направо, [x, z]. */
export const rise=(points,y0,y1)=>quads(each(points,(p,q,x,z)=>[[p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]],[-z,0,x]]));
/** Лист тянется вдоль X: points описывает его сбоку снизу вверх, [z, y]. */
export const run=(points,x0,x1)=>quads(each(points,(p,q,z,y)=>[[x0,p[1],p[0]],[x1,p[1],p[0]],[x1,q[1],q[0]],[x0,q[1],q[0]],[0,-z,y]]));
// ─── Общее у всех кусков ───
const W=BAY/2;export const ribs=(from,to,z=0,step=.2,deep=.05)=>{const n=Math.max(1,Math.round((to-from)/step)),s=(to-from)/n;return [[from,z],...Array.from({length:n},(_,i)=>[[.22,0],[.34,deep],[.66,deep],[.78,0]].map(([k,d])=>[from+(i+k)*s,z+d])).flat(),[to,z]]};
/** Балка над стеной и её верх. Наружная сторона лежит в robot-facade.js. */
const beam=(w=W)=>{const y=CORNICE;return {trim:[run([[.06,y+.1],[.06,y+.16]],-w,w)],rib:[run([[0,y],[.1,y],[.1,y+.1],[.06,y+.1]],-w,w),run([[.06,y+.44],[.2,y+.44],[.24,y+.5],[.24,HIGH-.06],[.2,HIGH],[-THICK,HIGH]],-w,w)],panel:[run([[.06,y+.16],[.06,y+.44]],-w,w)]}};
/** Цоколь со скосом. */
const foot=(x0,x1)=>({trim:[run([[.17,0],[.17,.1]],x0,x1)],rib:[run([[.17,.1],[.15,.1],[.15,.4],[.02,.5]],x0,x1)]});
const more=(o,...adds)=>{for(const add of adds)for(const [k,l] of Object.entries(add))(o[k]??=[]).push(...l);return o};
/** Трубы под карнизом идут вдоль всей стены. */
const PIPES=[[CORNICE+.34,.055],[CORNICE+.22,.034]],along=(w=W)=>({pipe:PIPES.flatMap(([y,r])=>[put(turn([[0,0],[r,0],[r,2*w],[0,2*w]],{seg:16}),[-w,y,.2],[1,0,0])])});
/** Глухой кусок: стена из тёмных рёбер. */
const solid=()=>more(beam(),foot(-W,W),{wall:[rise(ribs(-W,W),.5,CORNICE+.02)],trim:[run([[.02,.5],[.02,.56]],-W,W)],...along()});
/** Янтарная лампа-чёрточка на трубе. */
const dash=()=>({hull:[box(.5,.075,.06,.014,[0,PIPES[0][0],.27])],amber:[box(.4,.032,.012,.005,[0,PIPES[0][0],.302])]});
// ─── Стекло ───
/** Стеклянный кусок: одно большое стекло от пола до балки. Снизу его держит тонкий порог с линией света. */
const windowBay=()=>{const {low,high,deep}=GLASS;return more(beam(),{...along(),rib:[box(BAY,low,.3,.012,[0,low/2,deep+.03]),box(BAY,.05,THICK-.02,.008,[0,high+.03,-THICK/2+.01])],cold:[box(BAY-.1,.012,.01,.003,[0,low*.62,deep+.183])]})};
/** Одно стекло от высоты low до балки. Над порталом ворот стоит такое же, только ниже не доходит до пола. */
export const pane=(low,deep)=>new THREE.PlaneGeometry(2*(W-GLASS.side),GLASS.high-low).translate(0,(GLASS.high+low)/2,deep);
/** С какой высоты начинается стекло над воротами. */
export const ABOVE=GATE.top+.11;
// ─── Колонны ───
/** Тонкая стойка между двумя стёклами. Она начинается на высоте low. */
const mullion=low=>()=>{const y=(GLASS.high+low)/2,l=GLASS.high-low;return {rib:[box(.07,l,.24,.01,[0,y,GLASS.deep+.02])],steel:[box(.022,l-.12,.03,.006,[0,y+.05,GLASS.deep+.15])]}};
/** Колонна рядом с глухим куском. lamp — с янтарной лампой. */
const column=lamp=>()=>{const o={rib:[rise([[-.25,0],[-.25,.14],[-.14,.28],[.14,.28],[.25,.14],[.25,0]],.56,CORNICE+.46)],panel:[rise([[-.31,0],[-.31,.2],[-.19,.35],[.19,.35],[.31,.2],[.31,0]],0,.5)],trim:[rise([[-.28,0],[-.28,.17],[-.165,.315],[.165,.315],[.28,.17],[.28,0]],.5,.56)],steel:[.72,CORNICE-.1].flatMap(y=>BOTH.map(k=>put(bolt(.016),[k*.09,y,.28],[0,0,1])))};return lamp?more(o,{dark:[box(.11,1.34,.02,.008,[0,2.5,.279])],amber:[box(.04,1.2,.02,.008,[0,2.5,.288])]}):more(o,{dark:[1.2,3.7,CORNICE-.8].map(y=>box(.16,.02,.01,.003,[0,y,.28]))})};
/** Колонна в углу цеха. Она смотрит на середину, то есть вдоль X и вдоль Z сразу. Внизу на ней жёлтые полосы, посередине лампа. Сзади она закрыта, поэтому прячет торец стены, когда соседняя стена не видна. */
const corner=()=>{const c=.62,skew=g=>g.rotateY(PI/4).translate(.02,0,.02),face=c*Math.SQRT1_2;return {rib:[rise([[0,c],[c,0]],.56,HIGH)],panel:[rise([[0,c+.07],[c+.07,0]],0,.5)],trim:[skew(box(.24,1.5,.02,.01,[0,2.75,face-.012])),skew(box(.5,.9,.02,.01,[0,1.2,face-.012]))],amber:[skew(box(.05,1.3,.02,.008,[0,2.75,face]))],yellow:[0,1,2].map(i=>skew(front([[-.2,.84+i*.24],[.2,1.04+i*.24],[.2,1.16+i*.24],[-.2,.96+i*.24]],.012,face-.008,{bevel:.003}))),shell:[box(THICK,HIGH+.3,THICK,.01,[-THICK/2,HIGH/2-.15,-THICK/2]),rise([[c+.07,0],[0,0],[0,c+.07]],0,HIGH),sheet([[0,0],[c,0],[0,c]],.02,HIGH-.02,{r:.004,bevel:.002})]}};
// ─── Ворота ───
export const arch=(half,high,cut,low=0)=>[[-half,low],[half,low],[half,high-cut],[half-cut,high],[-half+cut,high],[-half,high-cut]];
/** Рама: два контура, открытые снизу. Внешний обходим снизу слева направо, внутренний обратно. */
export const frame=(out,hole)=>{const path=o=>[o[0],...o.slice(2).reverse(),o[1]];return [...path(out),...path(hole).reverse()].map(([x,y])=>[x,y])};
/** Портал ворот: стальная рама со срезанными углами, лампы, жёлтые полосы на стойках и порог. Он занимает два куска стены. */
const portal=()=>{const {half:h,high:H,cut:c}=GATE,out=arch(h+.72,H+.74,c+.4),hole=arch(h+.1,H+.1,c+.04),o=more(beam(BAY),...BOTH.map(k=>foot(...[k*BAY,k*(h+.6)].sort((a,b)=>a-b))));
 const post=(x,y,w,t,z)=>BOTH.map(k=>box(w,t,.02,.006,[k*x,y,z]));return more(o,{...along(BAY),wall:BOTH.map(k=>rise(ribs(...[k*BAY,k*(h+.6)].sort((a,b)=>a-b)),.5,GATE.top)).concat(rise(ribs(-h-.6,h+.6),H+.6,GATE.top)),
  rib:[front(frame(out,hole),.5,-.08,{bevel:.05,soft:3}),box(2*BAY,.12,THICK-.02,.012,[0,GATE.top+.05,-THICK/2+.01])],panel:[front(frame(arch(h+.56,H+.58,c+.32),arch(h+.22,H+.22,c+.12)),.05,.41,{bevel:.016})],trim:[front(frame(arch(h+.14,H+.14,c+.06),arch(h,H,c)),.86,-THICK+.02,{bevel:.01}),front(frame(arch(h+.8,H+.85,.02),arch(h+.5,H+.5,c+.3)),.04,-.05,{bevel:.004}),...post(h+.39,2.32,.17,1.14,.462)],
  amber:[...post(h+.39,2.32,.055,.98,.474),...BOTH.map(k=>box(.66,.05,.02,.008,[k*.95,H+.4,.47]))],hull:[...BOTH.flatMap(k=>[box(.8,.5,.12,.03,[k*(h+.42),.25,.4]),box(.76,.05,.04,.01,[k*(h+.4),1.72,.455])]),box(.34,.14,.05,.02,[0,H+.4,.46])],steel:BOTH.flatMap(k=>[.12,.38].flatMap(y=>BOTH.map(q=>put(bolt(.02),[k*(h+.42)+q*.3,y,.46],[0,0,1])))),
  yellow:BOTH.flatMap(k=>[0,1,2].map(i=>front([[-.2,.66+i*.3],[.2,.9+i*.3],[.2,1.06+i*.3],[-.2,.82+i*.3]],.014,.455,{bevel:.003}).translate(k*(h+.4),0,0)))})};
/** Створка ворот с прозрачным окном. Её край в начале отсчёта, сама она уходит вдоль X. k говорит, в какую сторону. */
const leaf=k=>()=>{const {half:h,high:H,cut:c}=GATE,l=h+.06,flip=o=>o.map(([x,y,r])=>[k*x,y,r]),body=flip([[0,.02],[l,.02],[l,H-c],[l-c,H+.02],[0,H+.02]]),pane=flip([[.26,1.44,.06],[l-.3,1.44,.06],[l-.3,2.5,.06],[.26,2.5,.06]]);return {panel:[front(body,.1,-.05,{bevel:.014,holes:[pane]})],hull:[front(inset(body,.07),.03,.045,{bevel:.01,r:.05,holes:[inset(pane,-.05)]})],pane:[front(pane,.006,.008,{bevel:.001,r:.05})],trim:[box(.05,H-.2,.13,.01,[k*.028,H/2+.02,0])],teal:[box(.016,H-.5,.012,.004,[k*.075,H/2,.078])],yellow:[0,1,2].map(i=>front(flip([[.5,.5+i*.22],[.98,.74+i*.22],[.98,.86+i*.22],[.5,.62+i*.22]]),.01,.072,{bevel:.002})),steel:[box(.05,.5,.05,.012,[k*(l-.16),1.1,.09])]}};
/** Ворота: портал и две створки. live(k) раздвигает их, где k от 0 до 1. */
const gate=()=>{const g=assemble('wall gate',portal,paint),leaves=BOTH.map(k=>{const o=assemble('wall leaf'+k,leaf(k),paint);o.position.z=-.3;const back=assemble('wall leaf'+-k,leaf(-k),paint);back.rotation.y=PI;o.add(back);g.add(o);return [o,k]}),step=new THREE.PlaneGeometry(2*GATE.half,.34).rotateX(-PI/2).translate(0,.006,.42);step.attributes.uv.array.forEach((v,i,a)=>{if(i%2===0)a[i]=v*9});g.add(mesh(step,paint.hazard));g.userData.live=k=>{for(const [o,s] of leaves)o.position.x=s*k*(GATE.half-.02)};g.userData.live(0);return g};
// ─── Вся стена ───
/** Буква в плане стены называет кусок: s — глухой, w — стеклянный, G — ворота на два куска. */
const PIECES={s:['solid',solid],w:['window',windowBay]};
/** Собирает стену по плану из букв слева направо, если смотреть изнутри цеха. У стены есть gate, если в ней стоят ворота. */
export const wall=plan=>{const g=new THREE.Group(),total=[...plan].reduce((a,k)=>a+(k==='G'?2:1),0)*BAY,spots=new Map(),at=x=>new THREE.Matrix4().makeTranslation(x,0,0),add=(make,name,x)=>{if(!spots.has(name))spots.set(name,[make,[]]);spots.get(name)[1].push(at(x))};let x=-total/2,n=0;
 g.userData.windows=[];for(const [i,k] of [...plan].entries()){const w=k==='G'?2*BAY:BAY,mid=x+w/2;if(k in PIECES){const [name,make]=PIECES[k];add(make,name,mid)}if(k==='w')g.userData.windows.push(mid);if(k==='G'){const o=gate();o.position.x=mid;g.add(o);g.userData.gate=o;g.userData.door=mid;add(mullion(ABOVE),'mullion above',mid)}if(k!=='G'&&n++%2===0)add(dash,'dash',mid);if(i){if(k==='w'&&plan[i-1]==='w')add(mullion(0),'mullion',x);else add(column(i%2===1),'column'+i%2,x)}x+=w}
 for(const [name,[make,list]] of spots)g.add(repeat('wall '+name,make,list,paint));
 const {windows,door}=g.userData,glaze=(low,list)=>{const o=new THREE.InstancedMesh(pane(low,GLASS.deep),paint.pane,list.length);list.forEach((x,i)=>o.setMatrixAt(i,at(x)));o.renderOrder=3;g.add(o)};if(windows.length)glaze(GLASS.low,windows);if(door!=null)glaze(ABOVE,[door-BAY/2,door+BAY/2]);
 return g};
/** Угловая колонна. */
export const cornerPost=()=>assemble('wall corner',corner,paint);
