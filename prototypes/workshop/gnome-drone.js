// Дрон гномов: заводной бочонок с четырьмя деревянными винтами в обручах. Спереди у него очки, как у самих гномов, сверху ключ от пружины, сзади прибор, который показывает, насколько она заведена, снизу полозья и подзорная труба. Нос смотрит вдоль Z.
// Ноль стоит в середине бочонка. userData.live крутит винты и ключ, наклоняет трубу и двигает стрелку.
import * as THREE from 'three';
import {bolt,collar,gear,link,pipe,put,sheet,turn,turned} from './metal.js';
import {ALL,ball,paints,roomItem} from './room.js';
import {blade,spinners} from './drone-rotor.js';
import {meter} from './spring-gauge.js';
const {PI,sin,cos}=Math,TURN=2*PI,BOTH=[-1,1],CORNERS=BOTH.flatMap(a=>BOTH.map(b=>[a,b]));
/** Середина винта и радиус обруча, в котором он крутится. */
const ROTOR={x:.43,y:.06,z:.41,r:.285};
/** Насколько полозья ниже середины бочонка. На такой высоте дрон стоит на площадке. */
export const FEET=.3;
/** Бочонок: половина длины, радиус в середине и у донышек, сколько в нём досок. */
const KEG={long:.3,wide:.155,narrow:.118,staves:14},bulge=z=>KEG.narrow+(KEG.wide-KEG.narrow)*(1-(z/KEG.long)**2);
const along=part=>turn(part,PI/2);
/** Превращает готовую форму в деталь нужной краски. */
const raw=(paint,g,tone=1)=>{const q=g.index?g.toNonIndexed():g;q.deleteAttribute('uv');q.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count*3).fill(tone),3));return [[paint,q]]};
/** Одна доска бочонка. Между досками видны тёмные щели. */
const stave=i=>{const g=new THREE.BoxGeometry(1,1,1,3,1,12),p=g.attributes.position;for(let k=0;k<p.count;k++){const z=p.getZ(k)*2*KEG.long,a=(i+p.getX(k)*.95)/KEG.staves*TURN,r=bulge(z)-(.5-p.getY(k))*.016;p.setXYZ(k,sin(a)*r,cos(a)*r,z)}g.computeVertexNormals();return raw('wood',g,[1.05,.86,1.2,.96,1.12][i*3%5])};
const hoop=(paint,z,w,out)=>put(along(turned(paint,[[bulge(z)-.004,-w/2],[bulge(z)+out,-w/2],[bulge(z)+out,w/2],[bulge(z)-.004,w/2]],{n:36})),0,0,z);
const keg=()=>[...along(turned('rubber',[[0,-KEG.long+.012],[KEG.narrow-.006,-KEG.long+.012],[KEG.wide-.012,0],[KEG.narrow-.006,KEG.long-.012],[0,KEG.long-.012]],{n:28})),...Array.from({length:KEG.staves},(_,i)=>stave(i)).flat(),...[-.27,-.11,.11,.27].flatMap(z=>[...hoop('brass',z,.03,.008),...[0,1,2,3,4,5].flatMap(i=>{const a=(i+.5)/6*TURN,r=bulge(z)+.007;return put(turn(bolt('steel',.0075,[0,0,0]),0,0,-a),sin(a)*r,cos(a)*r,z)})])];
/** Медный нос с очками: латунные оправы, тёплые стёкла и кожаный ремешок вокруг бочонка. */
const nose=()=>[...put(along(turned('copper',[[KEG.narrow+.006,-.012],[KEG.narrow+.006,.012],[.1,.046],[.06,.072],[0,.08]],{n:32})),0,0,KEG.long),...hoop('rubber',.19,.036,.006),
 ...BOTH.flatMap(s=>put(turn([...along([...turned('brass',[[.041,0],[.057,0],[.059,.02],[.055,.04],[.046,.044],[.041,.034]],{n:28}),...turned('rubber',[[.057,-.02],[.063,-.02],[.061,.01],[.056,.01]],{n:28})]),...put(along(turned('warmGlass',[[.043,0],[.03,.011],[0,.016]],{n:24})),0,0,.028),...[0,1,2,3].flatMap(i=>{const a=(i+.5)/4*TURN;return bolt('steel',.005,[cos(a)*.051,sin(a)*.051,.042],'z')})],0,s*.2),s*.064,.034,KEG.long+.044)),...link('brass',[-.018,.036,KEG.long+.088],[.018,.036,KEG.long+.088],.008)];
/** Хвост: два киля из полотна на деревянных рейках, как крылья у первых самолётов. */
const tail=()=>BOTH.flatMap(s=>{const edge=[[0,.0],[.05,.2],[.17,.235],[.15,.03]],at=([z,y])=>[0,y,-z];return put(turn([...turn(turn(sheet('paper',edge,.004),0,0,-PI/2),PI/2),...edge.flatMap((p,i)=>link('wood',at(p),at(edge[(i+1)%4]),.0075)),...link('wood',at([.03,.1]),at([.16,.13]),.005)],0,0,-s*.62),s*.07,.085,-KEG.long+.06)});
/** Балки к винтам, мотор с шестерёнкой и обруч на трёх спицах. */
const arms=()=>CORNERS.flatMap(([a,b])=>{const {x,y,z,r}=ROTOR,hub=[a*x,y-.04,b*z],out=Math.atan2(a*x,b*z);return [...link('wood',[a*.1,.03,b*.13],hub,.0195),...link('brass',[a*.1,.03,b*.13],[a*.17,.03,b*.19],.0265),...link('copper',[a*.05,-.13,b*.1],[a*(x-.03),y-.07,b*(z-.03)],.0095),
  ...put([...turned('steel',[[0,-.085],[.03,-.085],[.04,-.07],[.04,-.02],[.03,-.008],[0,-.008]],{n:24}),...turned('brass',[[.041,-.06],[.046,-.058],[.046,-.046],[.041,-.044]],{n:24}),...put(turn(gear('brass',.066,{teeth:14,depth:.014}),PI/2),0,-.028,0),
   ...turned('wood',[[r-.007,-.034],[r+.005,-.034],[r+.005,.024],[r-.007,.024],[r-.007,-.034]],{n:48}),...[-.034,.018].flatMap(q=>turned('brass',[[r-.01,q],[r+.009,q],[r+.009,q+.009],[r-.01,q+.009],[r-.01,q]],{n:48})),
   ...[0,1,2].flatMap(i=>{const q=out+PI+i*TURN/3;return link('steel',[sin(q)*.035,-.035,cos(q)*.035],[sin(q)*(r-.004),-.022,cos(q)*(r-.004)],.006)}),...Array.from({length:10},(_,i)=>{const q=i/10*TURN;return put(turn(bolt('steel',.006,[0,0,0],'z'),0,q),sin(q)*(r+.004),-.005,cos(q)*(r+.004))}).flat()],a*x,y,b*z)]});
/** Полозья, как у саней, на четырёх стойках. */
const sledge=()=>BOTH.flatMap(s=>[...pipe('brass',[[s*.18,-.215,.3],[s*.18,-FEET+.013,.22],[s*.18,-FEET+.013,-.22],[s*.18,-.225,-.29]],{r:.013,bend:.05}),...BOTH.flatMap(q=>[...link('steel',[s*.08,-.115,q*.13],[s*.18,-FEET+.02,q*.15],.0095),...put(collar('copper',.019,.02),s*.18,-FEET+.03,q*.15)])]);
/** Фонарик под хвостом. Он светит вместе с лампами цеха. */
const lantern=()=>put([...link('brass',[0,.06,0],[0,.03,0],.006),...turned('copper',[[.034,.018],[.03,.026],[.01,.04],[0,.04]],{n:18}),...put(collar('brass',.026,.01),0,-.036,0),...ball('bulb',.022,[0,-.004,0]),...ball('halo',.13,[0,-.004,0])],0,-.2,-.23);
/** Подзорная труба: ею дрон смотрит. Ноль в оси, вокруг которой она наклоняется. */
const EYE=[0,-.185,.25],spyglass=()=>[...along([...turned('brass',[[0,-.09],[.02,-.09],[.024,-.085],[.024,-.03],[.031,-.025],[.031,.05],[.038,.056],[.038,.082],[.032,.084],[.032,.07],[0,.07]],{n:28}),...turned('rubber',[[.0315,-.012],[.0335,-.01],[.0335,.03],[.0315,.032]],{n:28}),...turned('glass',[[.032,.074],[.02,.08],[0,.083]],{n:24})]),...link('steel',[-.05,0,0],[.05,0,0],.008)];
const bracket=()=>[...BOTH.flatMap(s=>link('steel',[s*.046,EYE[1],EYE[2]],[s*.046,-.1,EYE[2]-.02],.008)),...link('steel',[-.046,-.105,EYE[2]-.02],[.046,-.105,EYE[2]-.02],.008)];
/** Ключ от пружины: кольцо с двумя ушками. */
const KEY=.15,key=()=>[...link('steel',[0,0,0],[0,.085,0],.011),...put(collar('brass',.026,.016),0,.02,0),...BOTH.flatMap(s=>put(raw('brass',new THREE.TorusGeometry(.036,.0105,10,24)),s*.04,.118,0)),...put(collar('brass',.017,.036),0,.09,0)];
/** Винт из двух деревянных лопастей с латунными концами. way: в какую сторону он крутится. */
const fan=way=>{const {r}=ROTOR,wide=t=>.03+.034*sin(PI*(.18+.72*t)),twist=t=>(.55-.3*t)*way,still=()=>0,part=(paint,from,to,thick)=>raw(paint,blade(from,to,thick,t=>wide((from+(to-from)*t)/r),t=>twist((from+(to-from)*t)/r),still));
 return [...[0,1].flatMap(i=>turn([...part('wood',.012,r-.05,.009),...part('brass',r-.052,r-.016,.0115)],0,i*PI)),...turned('brass',[[0,-.008],[.026,-.008],[.026,.008],[.016,.024],[0,.03]],{n:20})]};
const make=(parts,more)=>roomItem(parts,null,{...ALL,...more});
const body=make(()=>[...keg(),...nose(),...tail(),...arms(),...sledge(),...lantern(),...bracket()]),eye=make(spyglass),winder=make(key),fans={1:make(()=>fan(1)),[-1]:make(()=>fan(-1))};
/** Краски прозрачного круга на месте быстрого винта: дерево и латунь. */
const BLUR={tone:'#b9966a',trail:'#4a2c14',rim:'#f2c46a',count:2};
/** С какой скоростью ключ крутится в полёте и с какой его заводят на площадке, радиан в секунду. */
const SPEND=1.1,WIND=2.4;
/** Эти краски светятся вместе с лампами цеха, и темнеть им не нужно. */
const LIT=paints('bulb','halo');
export const gnomeDrone=()=>{const g=new THREE.Group(),o=body(),glass=eye(),top=winder(),dial=meter(.084),rotors=spinners(g,ROTOR,way=>fans[way](),BLUR);glass.position.set(...EYE);top.position.y=KEY;dial.position.z=-KEG.long-.002;dial.rotation.y=PI;g.add(o,glass,top,dial);
 // У дрона свои копии красок: на улице он темнеет и светлеет вместе с двором, а в цехе освещён лампами.
 const lit=Object.values(LIT).map(f=>f()),skins=new Map();g.traverse(q=>{if(!q.isMesh||q.material.isShaderMaterial||lit.includes(q.material))return;if(!skins.has(q.material))skins.set(q.material,{m:q.material.clone(),c:q.material.color.clone()});q.material=skins.get(q.material).m});
 g.userData={eye:glass,
  /** spin: скорость винтов от 0 до 1, tilt: наклон трубы, charge: насколько заведена пружина. */
  live:(dt,{spin,tilt=0,charge})=>{rotors.live(dt,spin);glass.rotation.x=tilt;top.rotation.y+=dt*(spin>0?-SPEND*spin:charge<1?WIND:0);dial.userData.show(charge)},
  /** Свет вокруг дрона: доли красного, зелёного и синего. */
  shade:([r,g,b])=>{for(const {m,c} of skins.values())m.color.setRGB(c.r*r,c.g*g,c.b*b)}};return g};
