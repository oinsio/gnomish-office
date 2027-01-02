// Сейфы технологичного цеха. Маленький хранит секреты из файлов и переменных окружения, большой с круглой дверью хранит секреты из Secret Manager.
// Дверца открывается настолько, насколько скажет live(k), от 0 до 1. fill(n) кладёт внутрь n ключей. Надписей нет: где и какие ключи хранятся, показывает карточка на странице.
import * as THREE from 'three';import {turn,put,rounded} from './robot-parts.js';import {bolt} from './robot-body.js';import {mesh,box,join} from './robot-props.js';import {skin,light,assemble,repeat,TEAL,BLUE,AMBER} from './robot-steel.js';import {pedestal,inset,front} from './robot-form.js';import {ease} from './robot-pose.js';
const {PI,sin,cos}=Math,TAU=2*PI,BOTH=[1,-1],OK='#3dff7c';
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const merge=(...l)=>{const o={};for(const p of l)for(const [m,q] of Object.entries(p))(o[m]??=[]).push(...q);return o},circle=(r,y=0,n=72)=>Array.from({length:n},(_,i)=>[r*cos(i/n*TAU),y+r*sin(i/n*TAU)]);
/** Деталь, точёная вокруг оси Z. Профиль: [радиус, вперёд]. */
const spun=(p,o)=>turn(p,{seg:96,...o}).rotateX(PI/2);
// ─── Ключ ───
/** Ключ: прозрачная пластина с чипом, которая стоит в гнезде и светится. Начало координат внизу. */
const keyParts=()=>({card:[box(.05,.13,.01,.004,[0,.078,0])],steel:[box(.066,.022,.034,.005,[0,.009,0])],blue:[box(.024,.024,.014,.003,[0,.095,0])],led:[box(.03,.006,.013,.002,[0,.05,0]),box(.03,.006,.013,.002,[0,.036,0])]});
const CARD=new THREE.MeshPhysicalMaterial({color:'#7fe9ff',transparent:true,opacity:.38,roughness:.15,emissive:'#12b4d8',emissiveIntensity:.5,depthWrite:false});
/** Ряды ключей по местам spots. fill показывает первые n. */
const keys=(spots,led)=>{const g=repeat('key',keyParts,spots.map(p=>new THREE.Matrix4().makeTranslation(...p)),{card:CARD,led});g.userData.fill=n=>{for(const o of g.children){o.count=Math.min(n,spots.length);o.castShadow=false}};g.userData.fill(spots.length);return g};
// ─── Маленький сейф ───
const S={w:.84,h:.92,d:.62,y:.62,r:.13,wall:.055},SY=S.y+S.h/2,DOOR={w:S.w-.17,h:S.h-.17};
const smallParts=()=>{const {w,h,d,y,r,wall}=S,o=rect(-w/2,y,w/2,y+h),q=rect(-DOOR.w/2,SY-DOOR.h/2,DOOR.w/2,SY+DOOR.h/2),open=rounded(q,.07,7),foot=pedestal({base:[.33,.27],waist:[.12,.1],top:[.27,.2],mid:.46,open:36,ribs:0,y1:y+.02});
 return merge(foot,{white:[front(o,.1,d/2-.1,{bevel:.032,soft:5,r,holes:[open]})],led:[front(inset(o,.012),.014,d/2-.114,{bevel:.003,r:r-.01,holes:[open]})],iron:[front(inset(o,.02),d-.17,-d/2+.05,{bevel:.012,r,holes:[rounded(inset(q,.02),.06,7)]}),front(inset(o,.02),.05,-d/2,{bevel:.022,soft:4,r})],
  dark:[box(DOOR.w-.01,.016,d-.2,.004,[0,SY-.02,-.03]),...BOTH.map(k=>box(.014,DOOR.h-.02,d-.22,.004,[k*(DOOR.w/2-.01),SY,-.04]))],teal:[front(rounded(inset(q,.032),.06,7),.008,-d/2+.06,{bevel:.001,holes:[rounded(inset(q,.042),.05,7)]})],steel:BOTH.map(k=>put(turn([[0,-.05],[.022,-.05],[.022,.05],[0,.05]],{seg:30,round:.004}),[-DOOR.w/2-.02,SY+k*.2,d/2-.004]))})};
/** Кнопки кодового замка: три в ряд, четыре ряда. */
const PAD={x:-.1,y:.06,gap:.083};
/** Где на дверце стоит рычаг: со стороны засовов, напротив петель. */
const LEVER=[.2,.02,0];
const smallDoor=()=>{const {w,h}=DOOR,o=rect(-w/2+.006,-h/2+.006,w/2-.006,h/2-.006),pad=rect(PAD.x-.135,PAD.y-.185,PAD.x+.135,PAD.y+.21);return {hull:[front(o,.062,-.03,{bevel:.018,soft:4,r:.066})],glass:[front(pad,.012,.026,{bevel:.004,r:.035})],teal:[front(inset(pad,-.008),.008,.0265,{bevel:.001,r:.042,holes:[rounded(inset(pad,.001),.035,7)]})],dark:[front(inset(o,.05),.03,-.05,{bevel:.006,r:.03})],
  steel:[spun([[0,.03],[.075,.03],[.075,.044],[.066,.052],[0,.052]],{round:.004}).translate(...LEVER),...[.24,-.24].map(y=>put(turn([[0,0],[.016,0],[.016,.05],[0,.05]],{seg:24,round:.003}),[w/2-.014,y*1.05,-.012],[1,0,0]))],amber:[box(.05,.008,.008,.002,[PAD.x,PAD.y+.19,.039])]}};
/** Рычаг на дверце. Он поворачивается, когда код набран. */
const lever=()=>({white:[box(.05,.2,.03,.014,[0,-.03,.075])],blue:[spun([[0,.05],[.036,.05],[.036,.095],[.03,.1],[0,.1]],{round:.003})]});
/** Маленький сейф на гнутой опоре. */
export const safe=()=>{const g=new THREE.Group(),led=light(BLUE,1),edge=light(TEAL,.9),dots=Array.from({length:12},()=>light(TEAL,.55)),door=new THREE.Group(),leaf=assemble('safe door',smallDoor,{teal:edge,amber:light(AMBER,1.2)}),arm=assemble('safe lever',lever),[hx,hz]=[-DOOR.w/2,S.d/2-.02],row=[-.22,-.11,0,.11,.22],inner=new THREE.PointLight(TEAL,0,1.2,1.6);
 arm.position.set(...LEVER);leaf.add(arm,...dots.map((m,i)=>{const o=mesh(box(.05,.034,.008,.005,[0,0,0]),m);o.castShadow=false;o.position.set(PAD.x+(i%3-1)*PAD.gap,PAD.y+.115-(i/3|0)*.072,.04);return o}));leaf.position.x=-hx;door.add(leaf);door.position.set(hx,SY,hz);inner.position.set(0,SY+.1,.1);
 const store=keys([...row.map(x=>[x,S.y+.1,-.06]),...row.map(x=>[x,SY-.01,-.06])],edge);g.add(assemble('safe',smallParts,{led,teal:edge}),door,store,inner);
 g.userData={fill:n=>store.userData.fill(n),live:k=>{const code=ease(k/.3)*4,turnBy=ease((k-.26)/.16),wide=ease((k-.38)/.62);dots.forEach((m,i)=>{const hit=[4,0,8,10].indexOf(i);m.emissive.set(hit>=0&&code>hit+.5?OK:TEAL);m.emissiveIntensity=hit>=0&&code>hit+.5?1.3:.5});arm.rotation.z=-turnBy*PI/2;door.rotation.y=-wide*2.05;inner.intensity=.9*wide}};g.userData.live(0);return g};
// ─── Большой сейф ───
const V={w:2.1,h:2.2,d:1.15,cy:1.14,r:.74,wall:.1},PINS=12;
const vaultParts=()=>{const {w,h,d,cy,r}=V,R=.26,o=[[-w/2+.06,0,.1],[w/2-.06,0,.1],[w/2,.5],[w/2,h,R],[-w/2,h,R],[-w/2,.5]],open=circle(r+.02,cy),f=d/2;
 return {white:[...BOTH.map(k=>front([[k*.07,h-.0],[k*(w/2),h,R],[k*(w/2),1.34],[k*(r+.24),1.24],[k*(r*.72+.17),cy+r*.72+.17],[k*.07,cy+r+.24]],.09,f-.09,{bevel:.03,soft:5,r:.06})),...BOTH.map(k=>front([[k*.07,.1],[k*(w/2-.03),.1],[k*(w/2),.5],[k*(w/2),.96],[k*(r+.24),1.04],[k*(r*.72+.17),cy-r*.72-.17],[k*.07,cy-r-.24]],.09,f-.09,{bevel:.03,soft:5,r:.05}))],
  iron:[front(o,d-.13,-f,{bevel:.05,soft:5,r:.16,holes:[open]}),front(inset(o,.03),.03,f-.13,{bevel:.004,r:.14,holes:[open]})],hull:[spun([[r+.02,f-.16],[r+.17,f-.16],[r+.17,f-.02],[r+.13,f+.025],[r+.05,f+.025],[r+.02,f-.01]],{round:.012}).translate(0,cy,0)],
  led:[spun([[r+.175,f-.05],[r+.19,f-.05],[r+.19,f-.035],[r+.175,f-.035]],{round:.002}).translate(0,cy,0),box(.016,.2,.012,.004,[0,h-.13,f-.1]),box(.016,.12,.012,.004,[0,.12,f-.1]),box(w-.3,.008,.01,.002,[0,.035,f-.02])],
  dark:[spun([[0,-f+.06],[r+.03,-f+.06],[r+.03,-f+.1],[0,-f+.1]]).translate(0,cy,0)],teal:[.0,.22,.44].map(z=>spun([[r+.005,z-.22],[r+.021,z-.22],[r+.021,z-.208],[r+.005,z-.208]],{round:.001}).translate(0,cy,0)),
  steel:[...Array.from({length:PINS},(_,i)=>{const a=(i+.5)/PINS*TAU;return put(bolt(.02),[(r+.095)*cos(a),cy+(r+.095)*sin(a),f+.025],[0,0,1])}),...BOTH.map(k=>box(.11,.2,.13,.02,[-(r+.21),cy+k*.3,f+.03])),put(turn([[0,-.44],[.03,-.44],[.03,.44],[0,.44]],{seg:30,round:.004}),[-(r+.25),cy,f+.06])]}};
/** Дверь: толстая, ступенями, как у банковского хранилища. Середина в начале координат. */
const vaultDoor=()=>{const r=V.r;return {hull:[spun([[0,-.2],[r-.09,-.2],[r-.09,-.1],[r-.045,-.1],[r-.045,-.02],[r,-.02],[r,.029],[r+.05,.029],[r+.05,.055],[r-.03,.085],[0,.085]],{round:.01})],white:[0,1,2].map(i=>{const a=i*TAU/3+PI/2,arc=(q,b,c)=>Array.from({length:22},(_,j)=>{const t=b+(c-b)*j/21;return [q*cos(t),q*sin(t)]});return front(rounded([...arc(r-.07,a+.12,a+TAU/3-.12),...arc(.3,a+TAU/3-.2,a+.2)],.03,4),.05,.07,{bevel:.018,soft:4})}),
  led:[0,1,2].map(i=>box(.34,.012,.01,.003,[.48,0,.092]).rotateZ(i*TAU/3+PI/2)),teal:[spun([[.262,.088],[.276,.088],[.276,.1],[.262,.1]],{round:.002})],iron:[spun([[0,.08],[.25,.08],[.25,.11],[.235,.125],[0,.125]],{round:.006})],blue:[spun([[.255,.08],[.258,.08],[.258,.118],[.252,.118]],{round:.001})],
  steel:[box(.2,.09,.07,.02,[-r-.1,.3,.06]),box(.2,.09,.07,.02,[-r-.1,-.3,.06])].concat(BOTH.map(k=>put(turn([[0,-.085],[.052,-.085],[.052,.085],[0,.085]],{seg:36,round:.006}),[-r-.25,k*.3,.06])))}};
/** Колесо: ступица и три спицы с круглыми концами. */
const wheel=()=>({steel:[spun([[0,.12],[.085,.12],[.085,.17],[.07,.185],[0,.185]],{round:.005}),...[0,1,2].map(i=>box(.24,.036,.03,.012,[.13,0,.155]).rotateZ(i*TAU/3+PI/2)),new THREE.TorusGeometry(.245,.019,14,80).translate(0,0,.155)],blue:[spun([[0,.18],[.05,.18],[.048,.19],[0,.193]],{round:.002})]});
/** Засов: стальной штырь, который выходит из двери в стену. */
const pin=()=>({steel:[put(turn([[0,-.06],[.034,-.06],[.034,.055],[.026,.065],[0,.065]],{seg:30,round:.004}),[0,0,0],[1,0,0])]});
/** Большой сейф. Сначала крутится колесо и уходят засовы, потом дверь выдвигается и отходит в сторону. */
export const vault=()=>{const g=new THREE.Group(),led=light(BLUE,1),edge=light(TEAL,.9),{cy,r,d}=V,f=d/2,hinge=new THREE.Group(),leaf=assemble('vault door',vaultDoor,{led,teal:edge}),hub=assemble('vault wheel',wheel),pins=Array.from({length:PINS},(_,i)=>{const o=assemble('vault pin',pin),a=(i+.5)/PINS*TAU;o.rotation.z=a;o.userData.a=a;leaf.add(o);return o}),inner=new THREE.PointLight(TEAL,0,2.4,1.5),hx=-r-.25;
 const ring=(q,n,lag=0)=>Array.from({length:n},(_,i)=>{const a=PI/2+(i+lag)/n*TAU;return [q*cos(a),cy-.07+q*sin(a),-f+.16]}),shelf=[-.36,-.02,.32].flatMap((y,i)=>Array.from({length:[5,7,5][i]},(_,k)=>[(k-([5,7,5][i]-1)/2)*.17,cy+y-.1,-.12]));
 const boards=mesh(join([-.36,-.02,.32].map((y,i)=>box([1.12,1.38,1.12][i],.022,.34,.006,[0,cy+y-.112,-.16]))),skin.iron),lips=mesh(join([-.36,-.02,.32].map((y,i)=>box([1.08,1.34,1.08][i],.007,.008,.002,[0,cy+y-.112,.012]))),edge),store=keys(shelf,edge);
 leaf.add(hub);leaf.position.x=-hx;hinge.add(leaf);hinge.position.set(hx,cy,f+.0);inner.position.set(0,cy+.2,.1);g.add(assemble('vault',vaultParts,{led,teal:edge}),hinge,boards,lips,store,inner);
 g.userData={fill:n=>store.userData.fill(n),live:k=>{const free=ease(k/.34),out=ease((k-.3)/.16),wide=ease((k-.42)/.58);hub.rotation.z=-free*PI*1.5;for(const o of pins){const q=r-.03-.095*free;o.position.set(q*cos(o.userData.a),q*sin(o.userData.a),-.06)}hinge.position.z=f+.19*out;hinge.rotation.y=-wide*1.95;inner.intensity=2.2*wide;edge.emissiveIntensity=.8+.3*wide}};g.userData.live(0);return g};
