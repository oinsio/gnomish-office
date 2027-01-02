// Робособака: её тело и то, как тело принимает позу. Сами движения лежат в robodog-moves.js. Она сделана из тех же деталей, что и робот, и ростом ему по бедро.
import * as THREE from 'three';import {V,loft,ball,plate,band,solid,turn,hoop,rounded,pill,slab,put,stick,forward,shift,Kit,embody} from './robot-parts.js';import {bolt,drum,grille,knob} from './robot-body.js';import {bend,spin,mix,ease} from './robot-pose.js';import {materials,ROLES,WARM,CYAN,EYE} from './robot-look.js';import {TRICKS,CALM,SIDE,HIGH,LEGS,NECK,NOD,GLASS,BALL,KNEE} from './robodog-moves.js';import {beam} from './robodog-gear.js';
const {PI,sin,cos,min,max,hypot,sqrt}=Math,Q=()=>new THREE.Quaternion();
const JOINTS={body:[null,[0,HIGH,0]],neck:['body',NECK],head:['neck',NOD],...Object.fromEntries(LEGS.flatMap(([p,z])=>[['l',1],['r',-1]].flatMap(([q,k])=>[[p+'thigh.'+q,['body',[k*SIDE,HIGH,z]]],[p+'shin.'+q,[p+'thigh.'+q,[k*SIDE,.325,z]]],[p+'paw.'+q,[p+'shin.'+q,[k*SIDE,BALL,z]]]])))};
const dog=()=>{const kit=new Kit(JOINTS),add=(b,m,...g)=>kit.add(b,m,...g),pair=(b,m,...g)=>kit.pair(b,m,...g),lay=(rows)=>loft(rows.map(([z,w,up,down,y,n=3])=>[z,w,down,up,-y,n]));
 // Туловище поджарое, как у борзой: глубокая грудь, узкая талия и подтянутый живот. Тёмный остов виден по бокам, сверху лежит светлый панцирь, а бёдра держатся на сквозных стальных осях.
 add('body','dark',forward(solid(lay([[-.3,.05,.05,.05,.596],[-.27,.068,.066,.066,.594],[-.2,.08,.072,.074,.588],[-.08,.056,.062,.05,.592],[.03,.06,.064,.066,.59],[.14,.078,.072,.088,.588],[.24,.08,.076,.084,.59],[.285,.066,.066,.066,.594]]),{cap:.02})));
 for(const [,z] of LEGS)add('body','metal',put(turn([[0,-.1],[.046,-.1],[.046,-.075],[.034,-.066],[.034,.066],[.046,.075],[.046,.1],[0,.1]],{seg:48,round:.004}),[0,HIGH,z],[1,0,0]));
 // Киль: стальная пластина под грудью, которая сходит на нет к животу.
 const keel=lay([[-.105,.012,.01,.012,.552,3],[-.07,.026,.02,.026,.546,3.4],[.02,.044,.03,.05,.536,3.6],[.11,.052,.03,.064,.528,3.6],[.15,.04,.03,.05,.532,3.2]]);add('body','metal',forward(solid(keel,{cap:.006,rows:22})));for(const k of [.25,-.25])for(const z of [.03,.062,.094])add('body','dark',forward(plate(keel.from(k),pill(0,z,.03,.009,-Math.sign(k)*18),{up:.0015,bevel:.0008})));
 const S=lay([[-.352,.02,.02,.02,.628,2.3],[-.338,.046,.04,.044,.622,2.4],[-.295,.078,.07,.076,.61,2.6],[-.215,.096,.086,.092,.598,2.7],[-.12,.08,.077,.08,.597,2.7],[-.03,.07,.072,.076,.599,2.7],[.06,.077,.077,.088,.599,2.7],[.16,.093,.088,.098,.597,2.7],[.235,.086,.092,.082,.6,2.6],[.272,.06,.078,.06,.605,2.4],[.288,.04,.06,.04,.607,2.4]]),wrap=S.wrap(.5,.62),half=[[.03,-.344],[.066,-.325],[.088,-.285],[.09,-.215],[.118,-.165],[.142,-.11],[.138,-.02],[.15,.07],[.146,.118],[.108,.155],[.084,.205],[.066,.262],[.045,.28]],both=list=>[...list,...list.map(([a,z])=>[-a,z]).reverse()];
 add('body','shell',forward(plate(wrap,rounded(both(half),.022),{up:.006,bevel:.006,sink:.016,rings:18})));
 // Вдоль хребта в панцирь утоплена карбоновая полоса в светлой кромке. Сзади она сужается.
 const spine=d=>rounded(both([[.007+d,-.262-d],[.019+d,-.16],[.021+d,.0],[.029+d,.12],[.022+d,.175+d]]),.006);add('body','rail',forward(plate(wrap,spine(.0032),{up:.0078,bevel:.002,rings:12})));add('body','carbon',forward(plate(wrap,spine(0),{up:.0082,bevel:.0004,sink:0,rings:12})));
 for(const k of [1,-1])for(const [a,z] of [[.13,.088],[.126,-.118],[.068,-.3],[.058,.25]])add('body','gold',forward(stick(bolt(.007),wrap,[k*a,z],.0055)));
 // Грудь цвета роли с приборной вставкой.
 const C=loft([[.492,.05,.045,.04,.262,3],[.515,.073,.068,.05,.262,3],[.57,.088,.09,.05,.262,3],[.63,.09,.092,.05,.262,3],[.672,.078,.074,.05,.262,2.8],[.692,.058,.052,.045,.262,2.6]]),c=C.from(0);add('body','paint',solid(C,{cap:.01,seg:64,rows:22}));
 const bib=k=>rounded([[-.036*k,.516-(k-1)*.06],[.036*k,.516-(k-1)*.06],[.058*k,.652+(k-1)*.06],[-.058*k,.652+(k-1)*.06]],.016);add('body','dark',plate(c,bib(1.07),{up:.003,bevel:.002}));add('body','metal',plate(c,bib(1),{up:.008,bevel:.004,rings:9}));add('body','dark',plate(c,pill(0,.62,.07,.026),{up:.0095,bevel:.002}));
 for(let i=0;i<6;i++)for(let j=0;j<2;j++)add('body','lamp',stick(turn([[0,0],[.0026,0],[.0022,.0016],[0,.002]],{seg:8,round:.0004}),c,[(i-2.5)*.009,.6155+j*.009],.0096));for(const x of [-.018,0,.018])add('body','lamp',stick(turn([[0,0],[.005,0],[.0045,.003],[0,.004]],{seg:14,round:.001}),c,[x,.58],.0078));for(const k of [1,-1])add('body','gold',stick(bolt(.0085),c,[k*.066,.664],.001));
 // Сзади собака заканчивается так же, как спереди: под краем панциря лежит щиток цвета роли со стальной пластиной, как на груди. Ничего не торчит и не светится.
 const R=loft([[.522,.034,.03,.034,-.284,3],[.542,.054,.03,.05,-.284,3],[.586,.068,.03,.062,-.284,3.2],[.632,.066,.03,.06,-.284,3.2],[.66,.05,.03,.044,-.284,2.8]]),r=R.from(.5);add('body','paint',solid(R,{cap:.009,seg:56,rows:18}));
 const back=d=>rounded([[-.05-d,.643+d],[.05+d,.643+d],[.034+d,.546-d],[-.034-d,.546-d]],.014);add('body','dark',plate(r,back(.004),{up:.003,bevel:.002,rings:9}));add('body','metal',plate(r,back(0),{up:.0075,bevel:.004,rings:9}));for(let i=0;i<3;i++)add('body','dark',plate(r,pill(0,.617-i*.02,.062-i*.009,.0052),{up:.0079,bevel:.0004,sink:0,rings:4}));
 // Ворот: светлый ободок и тёмный вырез, в котором лежит нижний шарнир шеи.
 for(const [m,d,y] of [['rail',.004,.7045],['dark',0,.7058]])add('body',m,solid(loft([[.69,.042+d,.034+d,.03+d,.262,4,0,.4],[y,.042+d,.034+d,.03+d,.262,4,0,.4]]),{cap:.0008,seg:72,rows:3}));
 add('body','hull',shift(slab(rounded([[-.05,-.026],[.05,-.026],[.045,-.012],[.037,-.005],[-.034,.01],[-.045,-.002]],.006),.058,{bevel:.004,soft:3}),0,NECK[1],NECK[2]));
 // Шея сделана как голень: стальная гранёная стойка, спереди карбон в светлой кромке, а сзади белый щиток. Она держится на двух шарнирах.
 const way=[0,1,2].map(i=>NOD[i]-NECK[i]),long=hypot(...way),lean=(m,...g)=>add('neck',m,...g.map(o=>put(o,NECK,way))),N=loft([[.014,.0285,.024,.031,0],[.03,.0295,.0225,.035,0],[.055,.0275,.019,.0345,0],[.08,.024,.0175,.029,0],[.105,.0215,.0185,.0235,0],[long-.012,.021,.0195,.0205,0]].map(r=>[...r,12,0,.36]));lean('hull',solid(N,{cap:.002,seg:80,rows:26}));
 const strip=k=>rounded([[-.0155-k,.036-k],[.0155+k,.036-k],[.0128+k,.075],[.0112+k,.106+k],[-.0112-k,.106+k],[-.0128-k,.075]],.006);lean('rail',plate(N.from(0),strip(.0035),{up:.0045,bevel:.0024,rings:9}));lean('carbon',plate(N.from(0),strip(0),{up:.0049,bevel:.0004,sink:0,rings:9}));
 const nape=k=>rounded([[-.034-k,.034-k],[.034+k,.034-k],[.037+k,.055],[.031+k,.085],[.022+k,.111+k],[-.022-k,.111+k],[-.031-k,.085],[-.037-k,.055]],.011);lean('dark',plate(N.wrap(.5,.175),nape(.0022),{up:.001,bevel:.0006,rings:11}));lean('shell',plate(N.wrap(.5,.175),nape(0),{up:.0058,bevel:.0042,rings:11}));
 drum(kit,'neck',NECK,.037,.054,{pair:false});drum(kit,'neck',NOD,.029,.045,{pair:false});
 // Голова: широкое яйцо с овальным стеклом.
 const at=[0,.918,.352],set=g=>shift(forward(g),...at),H=lay([[-.1246,.0003,.0003,.0003,0,2.2],[-.1244,.012,.0092,.0085,0,2.2],[-.12,.034,.026,.024,0,2.2],[-.102,.068,.048,.044,0,2.2],[-.07,.097,.066,.061,0,2.2],[-.02,.116,.078,.072,0,2.25],[.035,.12,.078,.073,0,2.3],[.08,.115,.071,.068,0,2.3],[.105,.108,.064,.062,0,2.3]]),skin=(m,g)=>add('head',m,set(g));
 const edge=u=>{const up=-cos(u*2*PI);return -.004+.03*(1-max(0,up))-.05*max(0,up)**2},line=d=>u=>H.height(edge(u)+d);skin('dark',band(H,0,.995,{up:0,bevel:0,rows:20}));skin('paint',band(H,0,line(-.0045),{up:.006,rows:20,seg:64}));skin('shell',band(H,line(.0045),.985,{up:.006,rows:14,seg:64}));for(const k of [.25,-.25])for(const y of [-.022,0,.022])skin('dark',plate(H.from(k),pill(y,-.045,.036,.009,90),{up:.0072,bevel:.0007}));
 const face=g=>shift(g.rotateX(PI/2),at[0],at[1]+.001,at[2]+.107),A=.093,B=.0505;add('head','rail',face(hoop(A,B,[[.001,-.02],[.019,-.012],[.0185,.003],[.012,.0105],[.0055,.0105],[.005,.003]])));add('head','glow',face(hoop(A,B,[[-.0005,.001],[.0058,.003],[.005,.0105],[.0008,.0115],[-.0005,.008]],{round:.0016})));
 add('head','glass',face(band(ball([A,.022,B],[0,0,0],13),.5,1,{up:0,bevel:0,sink:0,rows:16,seg:64})));const eye=([x,y])=>{const r=min(1,hypot(x/A,y/B)),z=.022*sqrt(1-r*r)+.0004;return {p:V(at[0]+x,at[1]+.001+y,at[2]+.107+z),n:V(x/A**2,y/B**2,z/.022**2).normalize()}};
 add('head','dark',plate(eye,pill(0,.003,.118,.038),{up:.003,bevel:.002,sink:.004}));add('head','glass',plate(eye,pill(0,.003,.109,.029),{up:.0036,bevel:.0007,sink:0}));
 for(const k of [1,-1]){add('head','metal',stick(turn([[.0095,0],[.0138,0],[.0138,.0045],[.012,.006],[.01,.0036]],{seg:26,round:.001}),eye,[k*.036,.003],.003));add('head','eye',stick(turn([[0,.002],[.0078,.002],[.0062,.0044],[0,.0054]],{seg:20,round:.001}),eye,[k*.036,.003],.0028));add('head','glass',stick(turn([[.0064,.001],[.0102,.001],[.0098,.004],[.0064,.0038]],{seg:20,round:.0007}),eye,[k*.036,.003],.003))}
 add('head','gun',shift(slab(rounded([[-.026,-.004],[.026,-.004],[.044,.016],[.05,.05],[-.05,.05],[-.042,.016]],.007),.047,{bevel:.0035}),0,NOD[1],NOD[2]));
 // Лапы. Передние и задние одинаковые, у задних бедро шире.
 for(const [p,z] of LEGS){const fat=p==='b'?1.12:1,put3=rows=>loft(rows.map(([y,w,f,b,s=0])=>[y,w,f*fat,b*fat,z+s,2.8,SIDE+.012]));drum(kit,'body',[SIDE+.006,HIGH,z],.064,.057,{arc:true,deep:.56});
  pair(p+'thigh','metal',put(turn([[0,0],[.082,0],[.082,.03],[.07,.04],[0,.04]]),[SIDE-.03,HIGH,z],[1,0,0]));pair(p+'thigh','shell',put(turn([[.066,.0],[.089,.0],[.091,.02],[.084,.05],[.07,.052],[.066,.04]],{seg:56,round:.008}),[SIDE-.018,HIGH,z],[1,0,0]));
  const T=put3([[.362,.02,.021,.023,.004],[.375,.026,.028,.03,.004],[.43,.032,.04,.04,.004],[.49,.035,.054,.05,.002],[.54,.034,.066,.06,0],[.575,.028,.07,.064,0]]);pair(p+'thigh','shell',solid(T,{cap:.01,rows:22}));grille((m,g)=>pair(p+'thigh',m,g),T.from(.25),.002,.445,.075,.024,86);pair(p+'thigh','gold',stick(bolt(.0065),T.from(.25),[.0,.382],.001),stick(bolt(.0065),T.from(.25),[-.034,.497],.001));
  pair(p+'thigh','dark',shift(new THREE.BoxGeometry(.02,.17,.035),SIDE-.016,.44,z));drum(kit,p+'shin',[SIDE,.325,z],.038,.044);
  // Голень: стальная рама с карбоном. Внизу шарнир, а из него выходит вилка с круглой опорой, как у настоящих робособак.
  const L=loft([[.156,.0135,.015,.016,z,7,SIDE,.4],[.175,.0155,.0165,.018,z,7,SIDE,.4],[.21,.0175,.021,.022,z-.004,7,SIDE,.4],[.265,.0195,.028,.029,z-.004,7,SIDE,.4],[.305,.0185,.025,.027,z,7,SIDE,.4]]);pair(p+'shin','calf',solid(L,{seg:56,rows:18}));
  for(const k of [.25,-.25]){const m=L.from(k),q=-Math.sign(k),strip=d=>rounded([[-.0085-d,.206-d],[.0085+d,.206-d],[.012+d,.228],[.0175+d,.268],[.015+d,.296+d],[-.015-d,.296+d],[-.0175-d,.268],[-.012-d,.228]].map(([x,y])=>[x*q,y]),.006);pair(p+'shin','rail',plate(m,strip(.004),{up:.0032,bevel:.002}));pair(p+'shin','carbon',plate(m,strip(0),{up:.0036,bevel:.0004,sink:0}))}
  const fork=rounded([[-.0135,.176],[.0135,.176],[.0165,.13],[.027,.082],[.0265,.046],[.018,.029],[0,.0225],[-.018,.029],[-.0265,.046],[-.027,.082],[-.0165,.13]],.011),window=rounded([[0,.136],[.0145,.094],[-.0145,.094]],.006);for(const k of [1,-1]){pair(p+'shin','metal',shift(slab(fork,.0095,{bevel:.0028,holes:[window]}).translate(0,-BALL,0).rotateZ(k*.125),SIDE+k*.0335,BALL,z));knob((m,g)=>pair(p+'shin',m,g),[SIDE+k*.0375,BALL,z],[k,.125,0],.0165,{deep:.5})}
  // Переход голени в вилку закрывает такой же шарнир, как в колене, только меньше.
  drum(kit,p+'shin',[SIDE,.17,z],.0295,.036);
  // Опора: круглая резиновая подушка с рёбрами снизу. Шару всё равно, под каким углом стоит нога, поэтому такую делают почти всем робособакам.
  const at=[SIDE,BALL,z];pair(p+'paw','rubber',shift(new THREE.SphereGeometry(1,40,28).scale(.0365,.0415,.0415),...at));
  for(let i=-5;i<=5;i++)pair(p+'paw','rubber',new THREE.TorusGeometry(.0405,.0034,8,22,2.1).rotateZ(-PI/2-1.05).scale(.9,1,1).rotateX(i*.29).translate(...at))}
 return kit.done()};
// ─── Живая собака ───
/** Свет ободка вокруг стекла: обычный, на зарядке, когда проверка прошла и когда найдена ошибка. */
const MOODS={charge:CYAN,good:'#4dff9a',bad:'#ff1d12'},tone=new THREE.Color();
let shape;
export class Robodog{
 constructor(look){this.root=new THREE.Group();this.ray=beam();this.t=Math.random()*3;this.dress(look);this.do('idle')}
 dress(look){this.look=look;const {finish='white',color=ROLES.dog.color}=look,old=this.body;this.skin=materials(finish,color);this.body=embody(shape??=dog(),this.skin,3);if(old){this.root.remove(old.root);for(const m of ['glow','lamp','eye','line'])old.skins[m]?.material.dispose();Object.values(old.skins)[0].skeleton.dispose()}this.body.root.add(this.ray);this.root.add(this.body.root);if(this.now)this.pose(this.now)}
 /** Начинает движение. Цех даёт своё движение move, если на странице роботов его нет. */
 do(name,move=TRICKS[name]){if(this.name===name)return;this.name=name;this.move=move;this.t=0;this.was=this.now;this.since=this.was?0:9}
 // Между движениями смешиваются позы, а не повороты суставов. Ноги каждый кадр ставятся заново, поэтому лапы не уходят под пол.
 update(dt){this.t+=dt;this.since+=dt;const next={...CALM,...this.move.at(this.t/this.move.long%1)},k=ease(this.since/.4);if(k<1)this.was=beside(this.was,next);this.now=k<1&&this.was?mix(this.was,next,k):next;this.pose(this.now);this.shine(this.now)}
 /** Показывает состояние светом. На зарядке ободок дышит, а глаза погашены. */
 shine(s){const m=this.skin,{charge}=s,blink=this.t%3.7<.1;tone.set(WARM);for(const n in MOODS)tone.lerp(new THREE.Color(MOODS[n]),s[n]);m.glow.emissive.copy(tone);m.glow.emissiveIntensity=1.9+(.7*sin(this.t*1.6)-1)*charge;m.eye.emissiveIntensity=blink?.02:EYE+(.02-EYE)*charge;
  this.ray.userData.live(V(...GLASS).applyMatrix4(this.body.bones.head.matrixWorld).applyMatrix4(this.body.root.matrixWorld.clone().invert()),s.beam,s.bad,this.t)}
 pose(s){const {bones,home,root}=this.body,W={},P={},set=(n,q,from)=>{if(from)P[n]=home[n].clone().sub(home[from]).applyQuaternion(W[from]).add(P[from]);bones[n].quaternion.copy(from?W[from].clone().invert().multiply(q):q);W[n]=q},[x,z,yaw]=s.spot;
  root.position.set(x,0,z);root.rotation.y=yaw*PI/180;
  P.body=V(...s.body);bones.body.position.copy(P.body);set('body',spin(s.turn));set('neck',W.body.clone().multiply(spin(s.neck)),'body');set('head',spin(s.head),'neck');
 
  // Чем дальше вперёд стоит лапа, тем ниже колено. Когда собака садится или ложится, лапа подтягивается назад, чтобы колено осталось на полу.
  for(const [p] of LEGS)for(const q of ['l','r']){const [a,b,c]=['thigh','shin','paw'].map(n=>p+n+'.'+q),H=home[a].clone().sub(home.body).applyQuaternion(W.body).add(P.body),F=V(...s.feet[p+q]),A=home[a].distanceTo(home[b]),B=home[b].distanceTo(home[c]),up=H.y-s.floor-KNEE;if(up<A)F.z=min(F.z,H.z-sqrt(A*A-up*up)+B);
   const [one,two]=bend(H,F,A,B,V(0,0,-1),1);set(a,one,'body');set(b,two,a);set(c,Q(),b)}root.updateMatrixWorld(true)}
 /** Место на спине, куда ставят куб. */
 carried(){const b=this.body.bones.body;b.updateWorldMatrix(true,false);return b.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(0,.1,-.03))}}
/** Прежняя поза, из которой можно плавно перейти в next. Если новое движение начинается в другом месте, переходить неоткуда, и собака сразу встаёт туда. */
const beside=(was,next)=>{if(!was)return null;const [x,z,a]=was.spot,[x2,z2,b]=next.spot,turned=((a-b+180)%360+360)%360-180;return hypot(x-x2,z-z2)<.25&&Math.abs(turned)<40?{...was,spot:[x,z,b+turned]}:null};
