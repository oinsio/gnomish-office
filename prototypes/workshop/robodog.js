// Робособака: тело и движения. Она сделана из тех же деталей, что и робот, и ростом ему по бедро.
import * as THREE from 'three';import {V,loft,ball,plate,band,solid,turn,hoop,seam,rounded,pill,slab,put,stick,forward,shift,Kit,embody} from './robot-parts.js';import {bolt,drum,grille,knob} from './robot-body.js';import {bend,spin,key,mix,wave,ease,clamp,PACE} from './robot-pose.js';import {materials,ROLES,WARM,EYE} from './robot-look.js';
const {PI,sin,cos,min,max,hypot,sqrt}=Math,Q=()=>new THREE.Quaternion();
const SIDE=.142,HIGH=.58,FRONT=.225,REAR=-.255,LEGS=[['f',FRONT],['b',REAR]],NECK=[0,.722,.256],NOD=[0,.838,.334],BALL=.044,KNEE=.043;
const JOINTS={body:[null,[0,HIGH,0]],neck:['body',NECK],head:['neck',NOD],...Object.fromEntries(LEGS.flatMap(([p,z])=>[['l',1],['r',-1]].flatMap(([q,k])=>[[p+'thigh.'+q,['body',[k*SIDE,HIGH,z]]],[p+'shin.'+q,[p+'thigh.'+q,[k*SIDE,.325,z]]],[p+'paw.'+q,[p+'shin.'+q,[k*SIDE,BALL,z]]]])))};
const dog=()=>{const kit=new Kit(JOINTS),add=(b,m,...g)=>kit.add(b,m,...g),pair=(b,m,...g)=>kit.pair(b,m,...g),lay=(rows)=>loft(rows.map(([z,w,up,down,y,n=3])=>[z,w,down,up,-y,n]));
 // Туловище: тёмный остов, снизу стальной короб, сверху светлый панцирь.
 add('body','dark',forward(solid(lay([[-.345,.055,.05,.045,.585],[-.3,.078,.072,.066,.585],[-.15,.086,.075,.082,.58],[.05,.088,.078,.086,.58],[.2,.09,.08,.086,.585],[.28,.075,.07,.07,.59]]),{cap:.02})));
 const under=lay([[-.17,.062,.03,.07,.535,4],[-.13,.082,.03,.088,.535,4],[.08,.084,.03,.09,.535,4],[.13,.064,.03,.072,.535,4]]);add('body','metal',forward(solid(under,{cap:.01})));for(const k of [.25,-.25])for(const z of [-.06,-.02,.02])add('body','dark',forward(plate(under.from(k),pill(-.045*Math.sign(k)*-1*-1,z,.034,.011,0),{up:.0015,bevel:.0008})));
 const S=lay([[-.362,.03,.03,.03,.615,2.4],[-.35,.062,.058,.05,.612,2.5],[-.3,.09,.09,.08,.602,2.7],[-.2,.106,.098,.095,.59,2.8],[-.05,.106,.086,.1,.586,2.8],[.1,.106,.088,.1,.588,2.8],[.2,.1,.1,.09,.594,2.7],[.262,.078,.094,.07,.6,2.5],[.29,.05,.07,.05,.605,2.4]]),wrap=S.wrap(.5,.62),half=[[.052,-.345],[.092,-.31],[.094,-.21],[.15,-.165],[.205,-.13],[.21,.02],[.196,.105],[.12,.15],[.086,.2],[.07,.262],[.05,.28]];
 add('body','shell',forward(plate(wrap,rounded([...half,...half.map(([a,z])=>[-a,z]).reverse()],.03),{up:.006,bevel:.006,sink:.016,rings:18})));
 for(const k of [1,-1]){for(const [a,z] of [[.186,.085],[.19,-.112],[.076,-.3],[.062,.246]])add('body','gold',forward(stick(bolt(.0075),wrap,[k*a,z],.0055)));}
 // Швы между листами панциря.
 for(const z of [-.215,.128])add('body','dark',forward(seam(wrap,Array.from({length:25},(_,i)=>[(i/12-1)*(z<0?.09:.108),z]),.0024,.0064)));
 // Грудь цвета роли с приборной вставкой.
 const C=loft([[.492,.05,.045,.04,.262,3],[.515,.073,.068,.05,.262,3],[.57,.088,.09,.05,.262,3],[.63,.09,.092,.05,.262,3],[.672,.078,.074,.05,.262,2.8],[.692,.058,.052,.045,.262,2.6]]),c=C.from(0);add('body','paint',solid(C,{cap:.01,seg:64,rows:22}));
 const bib=k=>rounded([[-.036*k,.516-(k-1)*.06],[.036*k,.516-(k-1)*.06],[.058*k,.652+(k-1)*.06],[-.058*k,.652+(k-1)*.06]],.016);add('body','dark',plate(c,bib(1.07),{up:.003,bevel:.002}));add('body','metal',plate(c,bib(1),{up:.008,bevel:.004,rings:9}));add('body','dark',plate(c,pill(0,.62,.07,.026),{up:.0095,bevel:.002}));
 for(let i=0;i<6;i++)for(let j=0;j<2;j++)add('body','lamp',stick(turn([[0,0],[.0026,0],[.0022,.0016],[0,.002]],{seg:8,round:.0004}),c,[(i-2.5)*.009,.6155+j*.009],.0096));for(const x of [-.018,0,.018])add('body','lamp',stick(turn([[0,0],[.005,0],[.0045,.003],[0,.004]],{seg:14,round:.001}),c,[x,.58],.0078));for(const k of [1,-1])add('body','gold',stick(bolt(.0085),c,[k*.066,.664],.001));
 // Сзади гнездо зарядки.
 add('body','metal',put(turn([[0,0],[.04,0],[.04,.014],[.032,.02],[.03,.012],[0,.012]]),[0,.606,-.352],[0,.1,-1]));add('body','line',put(turn([[.022,.012],[.027,.012],[.027,.015],[.022,.015]],{round:.0008}),[0,.606,-.352],[0,.1,-1]));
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
// ─── Движения ───
const TREAD=BALL,foot=(p,q,x=0,y=0,z=0)=>[(q==='l'?1:-1)*(SIDE+.012+x),TREAD+y,(p==='f'?FRONT:REAR)+z],four=f=>Object.fromEntries(LEGS.flatMap(([p])=>['l','r'].map(q=>[p+q,f(p,q)])));
/** Рысь: лапы переставляются крест-накрест. Опорная лапа едет назад с той же скоростью, что и пол. */
const S=.15,TROT=2*S/.5/PACE,trot=(u,lift=.075)=>four((p,q)=>{const t=(u+((p==='f')===(q==='l')?0:.5))%1,k=(t-.5)*2;return t<.5?foot(p,q,-.03,0,S-4*S*t+.01):foot(p,q,-.03,lift*sin(PI*k)**1.2,-S+2*S*ease(k)+.01)});
export const TRICKS={
 idle:{name:'Стоит',long:6.5,at:u=>{const look=key(u,[0,[-2,0,0]],[.14,[-2,0,0]],[.2,[-8,34,10]],[.4,[-8,34,10]],[.47,[4,-26,-13]],[.7,[4,-26,-13]],[.78,[-2,0,0]]);return {body:[.006*wave(u),.528+.003*wave(u,3),0],turn:[0,look[1]*.05,0],neck:[4-look[0]*.2,look[1]*.35,0],head:look,feet:four((p,q)=>foot(p,q,0,0,p==='f'?.035:-.02))}}},
 trot:{name:'Бежит рысцой',long:TROT,moves:true,at:u=>({body:[0,.522+.012*cos((u*2-.3)*2*PI),0],turn:[1.2*wave(u,2),2*wave(u),1.5*wave(u)],neck:[6+2*wave(u,2,.1),0,0],head:[1.5*wave(u,2,.2),0,0],feet:trot(u)})},
 haul:{name:'Везёт куб',long:TROT,moves:true,cube:'back',at:u=>({body:[0,.505+.007*cos((u*2-.3)*2*PI),0],turn:[.6*wave(u,2),1.2*wave(u),.8*wave(u)],neck:[20,0,0],head:[3+wave(u,2,.2),0,0],feet:trot(u,.055)})},
 // Когда собака сидит или лежит, согнутые голени лежат на полу от колена до опоры. Ниже её опускать нельзя, иначе шарнир посередине голени уходит в бедро.
 sit:{name:'Сидит',long:5,at:u=>{const look=key(u,[0,[-6,0,0]],[.3,[-6,0,0]],[.38,[-14,12,17]],[.72,[-14,12,17]],[.8,[-6,0,0]]);return {body:[0,.38,-.01],turn:[-46,0,0],neck:[1,look[1]*.4,0],head:look,feet:four((p,q)=>p==='f'?foot(p,q,-.01,0,-.03):foot(p,q,.012,0,.145))}}},
 play:{name:'Зовёт играть',long:1.5,at:u=>{const w=wave(u,2);return {body:[.018*w,.43+.012*wave(u,2,.2),-.03],turn:[24,4*w,3*w],neck:[-20,-3*w,0],head:[-10,5*w,9*wave(u)],feet:four((p,q)=>p==='f'?foot(p,q,.02,0,.15):foot(p,q,.01,0,.0))}}},
 rest:{name:'Заряжается лёжа',long:5,low:true,at:u=>({body:[0,.19,0],turn:[0,0,0],neck:[44+.6*wave(u),0,0],head:[16,0,0],feet:four((p,q)=>foot(p,q,.012,0,.073))})}};
let shape;
export class Robodog{
 constructor(look){this.root=new THREE.Group();this.t=Math.random()*3;this.dress(look);this.do('idle')}
 dress(look){this.look=look;const {finish='white',color=ROLES.dog.color}=look,old=this.body;this.skin=materials(finish,color);this.body=embody(shape??=dog(),this.skin,1);if(old){this.root.remove(old.root);for(const m of ['glow','lamp','eye','line'])old.skins[m]?.material.dispose();Object.values(old.skins)[0].skeleton.dispose();for(const [n,b] of Object.entries(this.body.bones)){b.quaternion.copy(old.bones[n].quaternion);b.position.copy(old.bones[n].position)}}this.root.add(this.body.root)}
 do(name){if(this.name===name)return;this.name=name;this.move=TRICKS[name];this.t=0;this.was=this.now;this.since=this.was?0:9}
 // Между движениями смешиваются позы, а не повороты суставов. Ноги каждый кадр ставятся заново, поэтому лапы не уходят под пол.
 update(dt){this.t+=dt;this.since+=dt;const next=this.move.at(this.t/this.move.long%1),k=ease(this.since/.4);this.now=k<1?mix(this.was,next,k):next;this.pose(this.now)
  const m=this.skin,rest=this.move.low,c=this.t%3.7;m.glow.emissive.lerp(new THREE.Color(rest?'#35e0ff':WARM),min(1,dt*5));m.glow.emissiveIntensity=rest?.9+.7*sin(this.t*1.6):1.9;m.eye.emissiveIntensity=rest||c<.1?.02:EYE}
 pose(s){const {bones,home}=this.body,W={},P={},set=(n,q,from)=>{if(from)P[n]=home[n].clone().sub(home[from]).applyQuaternion(W[from]).add(P[from]);bones[n].quaternion.copy(from?W[from].clone().invert().multiply(q):q);W[n]=q};
  P.body=V(...s.body);bones.body.position.copy(P.body);set('body',spin(s.turn));set('neck',W.body.clone().multiply(spin(s.neck)),'body');set('head',spin(s.head),'neck');
  // Чем дальше вперёд стоит лапа, тем ниже колено. Когда собака садится или ложится, лапа подтягивается назад, чтобы колено осталось на полу.
  for(const [p] of LEGS)for(const q of ['l','r']){const [a,b,c]=['thigh','shin','paw'].map(n=>p+n+'.'+q),H=home[a].clone().sub(home.body).applyQuaternion(W.body).add(P.body),F=V(...s.feet[p+q]),A=home[a].distanceTo(home[b]),B=home[b].distanceTo(home[c]),up=H.y-KNEE;if(up<A)F.z=min(F.z,H.z-sqrt(A*A-up*up)+B);
   const [one,two]=bend(H,F,A,B,V(0,0,-1),1);set(a,one,'body');set(b,two,a);set(c,Q(),b)}}
 /** Место на спине, куда ставят куб. */
 carried(){const b=this.body.bones.body;b.updateWorldMatrix(true,false);return b.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(0,.1,-.03))}}
