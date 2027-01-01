// Капсула зарядки робота: высокое яйцо из тёмной стали на круглом основании, с двумя створками, лампой наверху и креплением, на котором висит робот.
// Робот стоит в середине лицом вдоль Z. userData.live двигает капсулу: grab — взяли ли его штанги, up — приподнят ли он, door — закрыты ли створки, moon — горит ли месяц.
import * as THREE from 'three';import {V,loft,plate,turn,put,slab,rounded,pill,seam} from './robot-parts.js';import {bolt} from './robot-body.js';import {mesh,box,join,draw} from './robot-props.js';import {POD,LIFT} from './robot-work.js';
const {sin,cos,PI,max,min}=Math,D=PI/180,BOTH=[1,-1];
/** Свет капсулы по роли. У работника он бирюзовый, как на картинке, а у судьи и арбитра цвета роли. */
export const POD_LIGHT={worker:'#00d9c6',judge:'#3dff7c',arbiter:'#9a5cff'};
export const AMBER='#ff9a24';const MOON='#ffa52a';
// ─── Форма ───
/** Яйцо: [высота, радиус]. Низ стоит на основании, верх накрыт крышкой. */
const EGG=[[POD.floor-.01,.6],[.4,.685],[.78,.785],[1.16,.84],[1.52,.855],[1.9,.82],[2.26,.725],[2.54,.605],[2.74,.48]],TOP=EGG.at(-1)[0],shell=thin=>loft(EGG.map(([y,r])=>[y,r-thin,r-thin,r-thin,0,2]));
const OUT=shell(0),IN=shell(.056),FAR=5.4;/** Длина обхвата, по которой градусы переводятся в место на обшивке. */
const at=deg=>deg/360*FAR,radius=(S,y)=>S.row(S.height(y))[1];
/** Створка закрывает четверть круга и ещё немного, остальное занимает стена. */
const HINGE=78,OPEN=66;
const wall=(S,o,a,b,y0,y1,r=.02)=>plate(S.wrap(0,FAR),rounded([[at(a),y0],[at(b),y0],[at(b),y1],[at(a),y1]],r),o);
/** Линия по обшивке вдоль меридиана или любого пути [градус, высота]. lift — насколько она выступает. */
const line=(S,path,r,lift=0,k=70)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(([a,y])=>{const q=S.wrap(0,FAR)([at(a),y]);return q.p.addScaledVector(q.n,lift)}),false,'centripetal'),k,r,8);
const meridian=(a,y0,y1,n=14)=>Array.from({length:n+1},(_,i)=>[a,y0+(y1-y0)*i/n]);
// ─── Материалы ───
const P=o=>new THREE.MeshPhysicalMaterial(o);/** Сталь капсулы: обшивка, светлые детали, кромки, тёмные прорези и резина. */
export const skin={hull:P({color:'#70727a',metalness:.42,roughness:.47,clearcoat:.15,clearcoatRoughness:.4}),steel:P({color:'#85858a',metalness:.72,roughness:.38}),edge:P({color:'#5d5e64',metalness:.68,roughness:.38}),dark:P({color:'#15171b',metalness:.2,roughness:.7}),rubber:P({color:'#26282c',roughness:.7}),pole:P({color:'#96979b',metalness:.45,roughness:.42}),shaft:P({color:'#6c6d73',metalness:.45,roughness:.45})};export const light=(c,k)=>new THREE.MeshStandardMaterial({color:'#000000',emissive:c,emissiveIntensity:k,roughness:.4});
/** Изнанка капсулы светится отражённым светом: у краёв и внизу цветом ободка, а сверху тёплым светом лампы. lines — швы панелей в долях листа. */
const NICHE_LINES=[[[.12,.97],[.2,.9],[.2,.62],[.27,.52],[.27,.3],[.2,.2],[.2,.03]],[[.88,.97],[.8,.9],[.8,.62],[.73,.52],[.73,.3],[.8,.2],[.8,.03]],[[.36,.98],[.36,.02]],[[.64,.98],[.64,.02]]],DOOR_LINES=[[[.2,.06],[.2,.34],[.36,.44],[.36,.62],[.2,.72],[.2,.94]],[[.86,.06],[.86,.94]]];
const lining=(color,lines,lamp)=>{const map=draw(512,512,(x,w,h)=>{const fade=(x0,y0,x1,y1,c,a)=>{const g=x.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,c+a);g.addColorStop(1,c+'00');x.fillStyle=g;x.fillRect(0,0,w,h)};x.fillStyle='#070d0f';x.fillRect(0,0,w,h);fade(0,0,w*.3,0,color,'70');fade(w,0,w*.7,0,color,'70');fade(0,h,0,h*.5,color,'88');
 if(lamp){const g=x.createRadialGradient(w/2,0,10,w/2,0,h*.62);g.addColorStop(0,'#ffe0b0a0');g.addColorStop(.35,'#c8a87848');g.addColorStop(1,'#00000000');x.fillStyle=g;x.fillRect(0,0,w,h)}
 for(const [dy,c] of [[3,'#9fd8d03a'],[0,'#000000e0']]){x.strokeStyle=c;x.lineWidth=4;for(const l of lines){x.beginPath();for(const [a,b] of l)x.lineTo(a*w,(1-b)*h+dy);x.stroke()}}});return new THREE.MeshPhysicalMaterial({color:'#1b262a',roughness:.55,metalness:.3,side:THREE.DoubleSide,emissive:'#ffffff',emissiveIntensity:.5,emissiveMap:map})};
/** Оплётка шланга: косая сетка из светлых и тёмных нитей. */
const braid=()=>{const m=draw(64,64,(x,w)=>{x.fillStyle='#1b1c1f';x.fillRect(0,0,w,w);for(let i=0;i<8;i++)for(let j=0;j<8;j++){x.fillStyle=(i+j)%2?'#8b8d92':'#4b4d52';x.beginPath();x.ellipse(i*8+4,j*8+4,4.6,2.1,(i+j)%2?.6:-.6,0,7);x.fill()}});m.wrapS=m.wrapT=THREE.RepeatWrapping;m.repeat.set(26,4);return m};
const inner=(a,b,y0,y1,r)=>plate(IN.wrap(0,FAR),rounded([[at(a),y0],[at(b),y0],[at(b),y1],[at(a),y1]],r),{up:.001,bevel:.0005,sink:.002,rings:22,uv:[at(a),y0,at(b),y1]});
// ─── Мелочи на обшивке ───
/** Три косые прорези. */
const slits=(S,a,y,k,o={})=>[0,1,2].map(i=>plate(S.wrap(0,FAR),pill(at(a)+k*i*.012,y-i*.055,.13,.026,k*28),{up:.0026,bevel:.0008,sink:.01,rings:3,...o}));
/** Три янтарные чёрточки. */
const ticks=(S,a,y,k,up=.005)=>[0,1,2].map(i=>plate(S.wrap(0,FAR),rounded([[-.019,-.011],[.019,.007],[.019,.024],[-.019,.006]].map(([p,q])=>[at(a)+k*p,y-i*.036+q]),.002,2),{up,bevel:.001,sink:.008,rings:3}));
const ring=(r,w,y,h,seg=96)=>turn([[r,y],[r+w,y],[r+w,y+h],[r,y+h]],{seg,round:.002});
/** Кусок плоского кольца между двумя углами. */
const arc=(r,w,y,h,a,b)=>{const s=new THREE.Shape();s.absarc(0,0,r+w,a*D,b*D,false);s.absarc(0,0,r,b*D,a*D,true);return new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:36}).rotateX(-PI/2).translate(0,y,0)};
// ─── Основание ───
const FOOT=POD.r,BASE=loft([[0,FOOT,FOOT,FOOT,0,2],[.04,FOOT,FOOT,FOOT,0,2],[.055,FOOT-.008,FOOT-.008,FOOT-.008,0,2],[.15,FOOT-.03,FOOT-.03,FOOT-.03,0,2],[POD.floor-.012,FOOT-.1,FOOT-.1,FOOT-.1,0,2]]);
const base=()=>{const F=POD.floor,round=2*PI*FOOT,S=BASE.wrap(0,round),b=deg=>deg/360*round,slot=(a,w,y,h)=>plate(S,rounded([[b(a)-w/2,y],[b(a)+w/2,y],[b(a)+w/2,y+h],[b(a)-w/2,y+h]],.006),{up:.0095,bevel:.0006,sink:.01,rings:3});
 const notch=plate(S,rounded([[-.21,.058],[.21,.058],[.15,.118],[-.15,.118]],.012),{up:.004,bevel:.002,sink:.012,rings:10}),panel=k=>plate(S,rounded([[k*b(16),.064],[k*b(60),.064],[k*b(60),.156],[k*b(16),.156]],.012),{up:.007,bevel:.004,sink:.012,rings:14});
 return {edge:[turn([[0,0],[FOOT+.012,0],[FOOT+.012,.018],[FOOT,.024],[FOOT,.046],[FOOT-.01,.056],[FOOT-.034,F-.04],[FOOT-.1,F-.008],[FOOT-.17,F],[0,F]],{seg:128,round:.006})],hull:[...BOTH.map(panel),...BOTH.map(k=>plate(S,rounded([[k*b(66),.064],[k*b(150),.064],[k*b(150),.156],[k*b(66),.156]],.012),{up:.007,bevel:.004,sink:.012,rings:16})),notch],
  dark:[...BOTH.flatMap(k=>[0,1,2].map(i=>slot(k*47,.17,.078+i*.024,.012))),turn([[0,F-.001],[.4,F-.001],[.4,F+.002],[0,F+.002]],{seg:80,round:.001}),...BOTH.map(k=>seam(S,Array.from({length:8},(_,i)=>[k*b(13),.05+i*.0155]),.004,.006))],
  steel:[ring(.505,.05,F-.004,.012),...Array.from({length:17},(_,i)=>{const x=(i-8)*.045,l=2*Math.sqrt(max(0,.39**2-x*x));return box(.02,.008,l,.002,[x,F+.004,0])}),...BOTH.flatMap(k=>[17.5,58.5].flatMap(a=>[.074,.146].map(y=>{const q=S([k*b(a),y]);return put(bolt(.0075),q.p.addScaledVector(q.n,.006).toArray(),q.n.toArray())})))],
  led:[ring(.425,.05,F-.004,.011),...BOTH.flatMap(k=>[arc(FOOT+.004,.014,.024,.012,-90+k*18-(k<0?40:0),-90+k*18+(k<0?0:40)),arc(FOOT+.004,.014,.024,.012,90+k*18-(k<0?40:0),90+k*18+(k<0?0:40))])],amber:BOTH.map(k=>slot(k*27,.018,.076,.066))}};
// ─── Крышка и лампа ───
const cap=()=>{const t=TOP-.03,S=loft([[t+.02,.535,.535,.535,0,2],[t+.13,.53,.53,.53,0,2]]),band=S.wrap(0,2*PI*.535);return {edge:[turn([[.3,t-.055],[.43,t-.055],[.45,t-.045],[.455,t-.005],[.52,t],[.535,t+.012],[.535,t+.135],[.52,t+.15],[.45,t+.16],[.43,t+.2],[.3,t+.235],[0,t+.245]],{seg:110,round:.008})],dark:[turn([[.29,t-.04],[.31,t-.06],[.33,t-.06],[.33,t-.03]],{seg:80}),...Array.from({length:44},(_,i)=>{const a=(i+.5)/44*2*PI;return i%11<8?box(.014,.005,.1,.001,[0,0,0]).rotateX(.25).translate(0,t+.216,.365).rotateY(a):null}).filter(Boolean)],
  hull:[...[0,1,2,3].map(i=>arc(.53,.014,t+.03,.082,-90+i*90-28,-90+i*90+28))],amber:[-1,0,1].map(i=>{const q=band([i*.045,t+.072]);return slab(rounded([[-.02,-.012],[.02,.012],[.02,.034],[-.02,.01]].map(([y,x])=>[x,y]),.002,2),.006,{bevel:.001}).rotateY(PI/2).translate(q.p.x,q.p.y,.546)}),lamp:[turn([[0,t-.052],[.285,t-.052],[.285,t-.04],[0,t-.04]],{seg:72,round:.003})]}};
// ─── Стена с косяками ───
const back=()=>{const y0=POD.floor+.005,y1=TOP-.015,jamb=k=>wall(OUT,{up:.03,bevel:.012,sink:.125,lining:true,rings:16},...(k>0?[HINGE-1,HINGE+13]:[-HINGE-13,-HINGE+1]),y0,y1,.015);
 return {hull:[plate(OUT.wrap(.5,FAR),rounded([[-at(103),y0],[at(103),y0],[at(103),y1],[-at(103),y1]],.02),{up:.004,bevel:.003,sink:.03,rings:26}),...BOTH.map(k=>plate(OUT.wrap(.5,FAR),rounded([[k*.25,.6],[k*1.05,.8],[k*1.12,1.5],[k*.8,2.2],[k*.25,2.3]],.05),{up:.016,bevel:.007,sink:.02,rings:18}))],edge:BOTH.map(jamb),
  led:BOTH.map(k=>line(OUT,meridian(k*(HINGE-.6),y0+.06,y1-.1),.0115,-.018)),dark:[...BOTH.flatMap(k=>[.75,2.05].flatMap(y=>[0,1,2,3].map(i=>plate(IN.wrap(.5,FAR),pill(-k*.52,y-i*.06,.1,.03),{up:.004,bevel:.001,sink:.004,rings:3,lining:true})))),...slits(OUT,125,2.0,1),...slits(OUT,-125,2.0,-1)]}};
/** Изнанка стены: её видно, когда створки открыты. */
const niche=()=>plate(IN.wrap(.5,FAR),rounded([[-at(101),POD.floor],[at(101),POD.floor],[at(101),TOP-.05],[-at(101),TOP-.05]],.02),{up:.001,bevel:.0005,sink:.002,rings:26,uv:[-at(101),POD.floor,at(101),TOP-.05]});
// ─── Створки ───
/** Створка со стороны k. Начало отсчёта у неё общее с капсулой, поворот вокруг петель делает live. */
const SPAN=[.7,HINGE-1.5],door=k=>{const y0=POD.floor+.035,y1=TOP-.045,x0=k>0?SPAN[0]:-SPAN[1],x1=k>0?SPAN[1]:-SPAN[0],S=OUT.wrap(0,FAR),p=(a,y)=>[at(k*a),y],trim=rounded([[...p(SPAN[0],y0),.03],[...p(SPAN[1],y0),.2],[...p(SPAN[1],y1),.3],[...p(SPAN[0],y1),.03]],.03);
 // Средний лист выступает и повторяет излом с картинки.
 const raised=rounded([p(9,.42),p(40,.5),p(40,.92),p(51,1.18),p(51,1.72),p(40,1.98),p(40,2.34),p(9,2.44)],.03);
 return {hull:[plate(S,trim,{up:.034,bevel:.016,sink:.04,rings:22}),plate(S,raised,{up:.05,bevel:.012,sink:.0,rings:20})],
  dark:[seam(S,rounded([p(58,.56),p(58,1.02),p(64,1.22),p(64,1.68),p(58,1.9),p(58,2.3)],.02).slice(0,-16),.006,.036),...slits(OUT,k*27,2.3,k,{up:.0535}),...slits(OUT,k*27,.72,k,{up:.0535})],amber:ticks(OUT,k*57.5,1.5,k,.037),rubber:k>0?[plate(S,rounded([[-at(2),y0+.02],[at(3),y0+.02],[at(3),y1-.02],[-at(2),y1-.02]],.01),{up:.012,bevel:.003,sink:.03,rings:5})]:[],
  led:[line(OUT,meridian(k*3.4,y0+.03,y1-.02),.0115,.034),line(OUT,meridian(k*(SPAN[1]-5),y0+.2,y1-.28),.0105,-.064)],inside:inner(x0,x1,y0+.02,y1-.02,.1),steel:[]}};
/** Ось петель: она отвесная и проходит у самого широкого места яйца. */
const AXIS=k=>[k*.905*sin(HINGE*D),.905*cos(HINGE*D)];
const hinges=k=>{const [x,z]=AXIS(k);return [.92,2.02].map(y=>{const r=radius(OUT,y),q=[k*(r+.02)*sin((HINGE+7)*D),(r+.02)*cos((HINGE+7)*D)],mid=[(x+q[0])/2,(z+q[1])/2],yaw=Math.atan2(x-q[0],z-q[1]);return {steel:[turn([[0,-.075],[.03,-.075],[.03,.075],[0,.075]],{seg:28,round:.006}).translate(x,y,z),box(.075,.12,.055,.01,[0,0,0]).rotateY(k*HINGE*D).translate(q[0],y,q[1])],edge:[box(.03,.085,Math.hypot(x-q[0],z-q[1])+.03,.006,[0,0,0]).rotateY(yaw).translate(mid[0],y,mid[1])]}})};
/** Накладка створки, которая держится за петлю и ездит вместе с ней. */
const strap=k=>[.92,2.02].map(y=>{const a=HINGE-8,r=radius(OUT,y)+.045;return box(.13,.15,.05,.012,[0,0,0]).rotateY(k*a*D).translate(k*r*sin(a*D),y,r*cos(a*D))});
/** Бляха с месяцем на стыке створок. Она появляется, когда капсула закрыта. */
export const crescent=()=>{const s=new THREE.Shape(),R=.072,r=.06,d=.034;const a=Math.acos((R*R+d*d-r*r)/(2*R*d)),b=PI-Math.acos((r*r+d*d-R*R)/(2*r*d));s.absarc(0,0,R,a,2*PI-a,false);s.absarc(d,0,r,-b,b,true);return new THREE.ExtrudeGeometry(s,{depth:.012,bevelThickness:.003,bevelSize:.003,bevelSegments:2,curveSegments:40}).rotateZ(-.45).translate(.014,0,.02)};
const badge=(led,moon)=>{const g=new THREE.Group(),hex=r=>{const s=new THREE.Shape(Array.from({length:6},(_,i)=>new THREE.Vector2(r*sin(i*PI/3),r*cos(i*PI/3)*1.06)));return s},o={bevelThickness:.006,bevelSize:.006,bevelSegments:2};g.add(mesh(new THREE.ExtrudeGeometry(hex(.168),{depth:.022,...o}),skin.edge),mesh(new THREE.ExtrudeGeometry(hex(.15),{depth:.03,...o}).translate(0,0,.0),led),mesh(new THREE.ExtrudeGeometry(hex(.138),{depth:.034,...o}).translate(0,0,.001),skin.dark),mesh(crescent().translate(0,0,.022),moon));const y=2.06,q=OUT.wrap(0,FAR)([0,y]);g.position.copy(q.p).addScaledVector(q.n,.03);g.quaternion.setFromUnitVectors(V(0,0,1),q.n);return g};
// ─── Крепление ───
/** Где штанги держат робота: за спину и за таз. Стойка стоит позади и сбоку, как на картинке. */
const POLE=[-.37,-.43],HOLD=[[1.38+POD.floor,-.135],[1.07+POD.floor,-.085]];
const tube=(points,r)=>{const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>V(...p))),150,r,14),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const k=(Math.floor(i/15)%3===0?-1:1)*r*.07;p.setXYZ(i,p.getX(i)+n.getX(i)*k,p.getY(i)+n.getY(i)*k,p.getZ(i)+n.getZ(i)*k)}return g};
const rod=(r,a,b)=>{const d=V(...b).sub(V(...a));return put(turn([[0,0],[r,0],[r,d.length()],[0,d.length()]],{seg:24,round:.004}),a,d.toArray())};
/** Стойка: две рейки со скобами. Она стоит на месте. */
const pole=()=>{const [x,z]=POLE;return {shaft:[box(.075,1.86,.07,.008,[x,1.33,z]),box(.05,1.8,.045,.008,[x+.085,1.36,z-.02])],pole:[.56,1.02,1.9,2.14].map(y=>box(.2,.055,.1,.008,[x+.03,y,z-.005])),amber:[box(.01,.2,.006,.002,[x-.005,.76,z+.037])],dark:[box(.03,1.7,.02,.004,[x+.046,1.36,z+.012])]}};
/** Каретка: блоки на стойке, от которых идут шланги и штанги. */
const sledge=()=>{const [x,z]=POLE,[[hi],[lo]]=HOLD,f=z+.065,hook=(y,k=-1)=>put(turn([[0,0],[.03,0],[.033,.01],[.033,.05],[.027,.056],[0,.056]],{seg:26}),[x+k*.05,y,f],[k,0,0]),band=y=>put(turn([[.0335,.022],[.0355,.022],[.0355,.03],[.0335,.03]],{seg:26,round:.0008}),[x-.05,y,f],[-1,0,0]),up=hi+.3,a=x-.105;
 return {pole:[box(.13,.13,.1,.012,[x,hi,f]),box(.11,.2,.1,.012,[x,lo,f]),box(.1,.11,.09,.012,[x,up,f]),...[up,lo+.06,lo-.05].map(y=>hook(y))],amber:[box(.012,.085,.006,.002,[x-.04,hi,f+.051]),...[up,lo+.06,lo-.05].map(band)],hose:[tube([[a,up,f],[a-.05,up-.02,f],[a-.12,(up+lo)/2+.16,f-.02],[a-.13,(up+lo)/2,f-.03],[a-.1,lo+.16,f-.02],[a-.04,lo+.07,f],[a,lo+.06,f]],.027),tube([[a,lo-.05,f],[a-.05,lo-.07,f],[a-.12,lo-.2,f-.03],[a-.15,lo-.4,f-.07],[a-.13,lo-.6,f-.11]],.027)],dark:[rod(.05,[x,hi,f+.045],[x+.03,hi,f+.06])]}};
/** Штанги с присосками. Они выезжают вперёд и вбок, к спине робота. */
const grips=()=>{const [x,z]=POLE,o={pole:[],edge:[],led:[]};for(const [y,end] of HOLD){const a=[x+.02,y,z+.09],b=[-.02,y,end-.075];o.pole.push(rod(.027,a,b));o.edge.push(new THREE.SphereGeometry(.036,20,14).translate(...b),put(turn([[0,0],[.045,0],[.052,.01],[.052,.03],[.042,.038],[0,.038]],{seg:36}),[0,y,end-.04],[0,0,1]),rod(.02,b,[0,y,end-.03]));o.led.push(put(ring(.051,.005,.012,.011,36),[0,y,end-.04],[0,0,1]))}return o};
// ─── Сборка ───
let shared,woven;const forms=()=>shared??=(()=>{const merge=list=>{const o={};for(const part of list)for(const [m,l] of Object.entries(part))if(l.length)(o[m]??=[]).push(...l);return Object.fromEntries(Object.entries(o).map(([m,l])=>[m,join(l)]))};
 const leaf=k=>{const {inside,...d}=door(k);return {...merge([d,{steel:strap(k)}]),inside}};return {still:merge([base(),cap(),back(),pole(),...BOTH.flatMap(hinges)]),niche:niche(),doors:BOTH.map(leaf),sledge:merge([sledge()]),grips:merge([grips()])}})();
/** Капсула со светом цвета color. */
export const pod=(color=POD_LIGHT.worker)=>{const f=forms(),g=new THREE.Group(),led=light(color,1),amber=light(AMBER,1.3),lamp=light('#ffe3b8',1.6),moon=light(MOON,1.2),lin=lining(color,NICHE_LINES,true),leaf=lining(color,DOOR_LINES),kit={...skin,led,amber,lamp,inside:leaf,hose:woven??=P({map:braid(),metalness:.5,roughness:.5})},build=parts=>{const o=new THREE.Group();for(const [m,q] of Object.entries(parts))o.add(mesh(q,kit[m]));return o};
 const still=build(f.still),doors=f.doors.map((d,i)=>{const [x,z]=AXIS(BOTH[i]),o=build(d),hung=new THREE.Group();o.position.set(-x,0,-z);hung.position.set(x,0,z);hung.add(o);return hung}),car=build(f.sledge),arms=build(f.grips),mark=badge(led,moon);car.add(arms);g.add(still,mesh(f.niche,lin),...doors,car,mark);
 // Свет на полу вокруг основания.
 const halo=new THREE.Mesh(new THREE.PlaneGeometry(3.4,3.4).rotateX(-PI/2).translate(0,.004,0),new THREE.MeshBasicMaterial({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,map:draw(256,256,(x,w)=>{const q=x.createRadialGradient(w/2,w/2,w*.2,w/2,w/2,w/2);q.addColorStop(0,'#ffffff');q.addColorStop(.25,'#6a6a6a');q.addColorStop(1,'#000000');x.fillStyle=q;x.fillRect(0,0,w,w)})}));halo.renderOrder=1;g.add(halo);
 const away=V(-.12,0,-.11);g.userData.live=({grab=0,up=0,door=0,moon:sleep=0},t)=>{BOTH.forEach((k,i)=>{doors[i].rotation.y=k*OPEN*D*(1-door)});car.position.y=LIFT*up;arms.position.copy(away).multiplyScalar(1-grab);const breath=.5+.5*sin(t*1.5);led.emissiveIntensity=.85+.35*breath*max(grab,sleep)-.3*sleep;lin.emissiveIntensity=leaf.emissiveIntensity=.5+.15*breath*grab;halo.material.opacity=.2+.1*breath*max(grab,sleep);mark.visible=sleep>.01;mark.scale.setScalar(max(.001,sleep));moon.emissiveIntensity=.95+.55*breath};g.userData.live({},0);return g};
