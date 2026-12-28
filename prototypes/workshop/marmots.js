// Сурки вокруг цеха. Норки они роют под камнями, и почти все в стороне от людей: посреди луга и на ближних холмах. Утром и днём сурки бродят от полянки к полянке, заходят и к цеху, едят цветы, греются на камнях и сторожат луг, вечером держатся у норки, а ночью спят под землёй.
// Окрас снят с фотографий серого сурка, который живёт в Заилийском Алатау: песочная спина с тёмной рябью, рыжее брюшко, тёмная шапочка, светлые губы и тёмный кончик хвоста.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dice,mix,smooth} from './soft.js';import {hash} from './land.js';import {ball,placed,posy,tinted,tuft} from './facets.js';

const {PI,sin,cos,max,min,abs,hypot,floor,exp,atan2,sqrt}=Math,TURN=2*PI;

// ─── Тело ───
const FUR=Object.fromEntries(Object.entries({back:'#c79a63',side:'#e0b67c',grain:'#7a5a38',belly:'#e08a48',cap:'#7d5a39',cheek:'#dcae72',lips:'#fff0d0',paw:'#84603f',tip:'#4d3626',dark:'#1a1412',tooth:'#f6e7c4',ear:'#d3a56c'}).map(([k,v])=>[k,new THREE.Color(v)]));
/** Гладкая форма, натянутая на кольца вдоль z. У кольца записано: где оно, высота середины, половина ширины, сколько от середины до верха и до низа. paint красит каждую точку. */
const loft=(rings,paint,{n=16,steps=3}={})=>{const at=[],tint=[],index=[],c=new THREE.Color(),m=(rings.length-1)*steps,ring=t=>{const i=min(rings.length-2,floor(t)),f=t-i,[a,b,d,e]=[-1,0,1,2].map(k=>rings[max(0,min(rings.length-1,i+k))]);return b.map((v,q)=>.5*(2*v+(d[q]-a[q])*f+(2*a[q]-5*v+4*d[q]-e[q])*f*f+(3*v-a[q]-3*d[q]+e[q])*f**3))};
 for(let j=0;j<=m;j++){const [z,y0,w,top,low]=ring(j/steps);for(let i=0;i<n;i++){const a=i/n*TURN,x=sin(a)*max(0,w),y=y0+cos(a)*max(0,cos(a)>0?top:low);at.push(x,y,z);paint(c,x,y,z);c.toArray(tint,tint.length)}}
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,d=a+n,e=b+n;index.push(a,d,b,b,d,e)}
 const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)).setAttribute('tint',new THREE.Float32BufferAttribute(tint,3)).setAttribute('lit',new THREE.Float32BufferAttribute(new Float32Array(at.length/3),1));g.setIndex(index);g.computeVertexNormals();return g};
/** Яйцо вокруг точки: из них сделаны уши, глаза, нос и лапки. */
const egg=([x,y,z],[w,h,d],color,o)=>loft([-1,-.92,-.6,0,.6,.92,1].map(k=>{const q=Math.sqrt(1-k*k);return [k*d,0,w*q,h*q,h*q]}),typeof color==='function'?color:c=>c.copy(color),{n:10,steps:2,...o}).translate(x,y,z);
/** Рябь меха: тёмные кончики волос видны пятнышками. */
const ripple=(c,x,y,z,k)=>c.lerp(FUR.grain,k*hash(Math.round(x*997),Math.round(y*991+z*7919),5)**2);

/** Туловище грушей. Начало стоит в бёдрах, ось идёт вперёд к шее, спина сверху. */
const torso=()=>loft([[-.19,0,0,0,0],[-.165,0,.1,.09,.1],[-.08,0,.18,.155,.175],[.05,0,.222,.185,.21],[.19,0,.215,.18,.205],[.33,.01,.182,.155,.175],[.46,.02,.15,.13,.145],[.57,.03,.128,.115,.12],[.65,.03,.08,.075,.075],[.68,.03,0,0,0]],
 (c,x,y,z)=>{c.copy(FUR.side).lerp(FUR.back,smooth(.02,.13,y)).lerp(FUR.belly,smooth(-.03,-.14,y));ripple(c,x,y,z,.5*smooth(-.08,.08,y))},{n:20,steps:4});
/** Бедро: начало в его середине. При ходьбе оно качается вместе с лапой. */
const haunch=()=>egg([0,0,0],[.095,.13,.15],(c,x,y,z)=>{c.copy(FUR.side).lerp(FUR.back,.5*smooth(0,.1,y));ripple(c,x,y,z,.3)},{n:12});
/** Голень: от колена вниз до пятки. Её видно только при ходьбе, а у сидящего сурка она спрятана под бедром. */
const SHIN=.12,shin=()=>loft([[-.05,0,0,0,0],[-.035,0,.05,.05,.05],[.03,0,.056,.06,.056],[.09,0,.046,.046,.046],[.15,0,.036,.036,.036],[.165,0,0,0,0]],(c,x,y,z)=>c.copy(FUR.side).lerp(FUR.paw,.6*smooth(.06,.15,z)),{n:10,steps:2}).rotateX(PI/2);
/** Голова. Начало стоит в шее, нос смотрит вперёд. */
const head=()=>mergeGeometries([loft([[-.15,.02,0,0,0],[-.125,.02,.085,.08,.08],[-.04,.025,.15,.135,.13],[.06,.02,.165,.14,.135],[.145,.005,.142,.115,.118],[.215,-.012,.1,.08,.088],[.27,-.02,.066,.052,.062],[.3,-.022,.035,.03,.035],[.31,-.022,0,0,0]],
  (c,x,y,z)=>{c.copy(FUR.cheek).lerp(FUR.cap,smooth(.035,.085,y)*smooth(.27,.2,z)).lerp(FUR.cap,.4*smooth(.09,.15,abs(x))*smooth(0,.05,z)*smooth(-.09,-.03,y)).lerp(FUR.lips,smooth(.195,.25,z)*smooth(.03,-.01,y)).lerp(FUR.belly,.7*smooth(-.06,-.12,y)*smooth(.2,.1,z)).lerp(FUR.back,.8*smooth(.0,-.1,z)*smooth(-.08,0,y));ripple(c,x,y,z,.35*smooth(.2,.1,z))}),
 ...[-1,1].flatMap(s=>[egg([s*.128,.125,-.02],[.036,.046,.02],FUR.ear),egg([s*.128,.125,-.005],[.022,.03,.014],FUR.cap),egg([s*.118,.06,.135],[.02,.026,.026],FUR.dark),egg([s*.13,.071,.15],[.006,.007,.007],new THREE.Color('#ffffff'))]),
 egg([0,.008,.297],[.03,.02,.018],FUR.dark),egg([0,-.068,.268],[.017,.024,.008],FUR.tooth)]);
/** Передняя лапа. Плечо толстое и прижато к боку, предплечье короткое, а кисть с пальцами стоит на земле всей ладошкой. У плеча и предплечья начало сверху, у кисти в запястье. */
const UPPER=.135,upper=()=>loft([[-.08,0,0,0,0],[-.06,0,.034,.045,.045],[0,0,.052,.07,.07],[.07,0,.053,.06,.058],[.135,0,.042,.043,.042],[.165,0,.03,.03,.03],[.175,0,0,0,0]],(c,x,y,z)=>{c.copy(FUR.side).lerp(FUR.back,.35*smooth(.03,-.05,z)).lerp(FUR.belly,.42*smooth(.02,.12,z));ripple(c,x,y,z,.3*smooth(.12,.04,z))},{n:12,steps:2}).rotateX(PI/2);
const FORE=.15,fore=()=>loft([[-.05,0,0,0,0],[-.035,0,.032,.033,.033],[0,0,.046,.047,.046],[.08,0,.04,.041,.038],[.13,0,.032,.031,.029],[.16,0,.026,.025,.024],[.172,0,0,0,0]],(c,x,y,z)=>c.copy(FUR.side).lerp(FUR.belly,.42).lerp(FUR.paw,smooth(.09,.15,z)),{n:12,steps:2}).rotateX(PI/2);
/** Пальцы веером: spread — расстояние между ними, far — где кончается ладонь, floor — высота их середины. */
const toes=(n,spread,far,floor)=>Array.from({length:n},(_,i)=>i-(n-1)/2).flatMap(k=>[egg([k*spread,floor,far-.004*k*k],[spread*.6,.014,.025],c=>c.copy(FUR.paw).lerp(FUR.tip,.3),{n:6,steps:1}),egg([k*spread*1.05,floor-.005,far+.026-.004*k*k],[.0045,.006,.01],FUR.tip,{n:5,steps:1})]);
const PALM=.036,hand=()=>mergeGeometries([egg([0,-.012,.026],[.036,.024,.048],FUR.paw,{n:8,steps:1}),...toes(4,.0195,.072,-.021)]);
const foot=()=>mergeGeometries([egg([0,.042,.03],[.056,.044,.115],(c,x,y,z)=>c.copy(FUR.side).lerp(FUR.paw,smooth(-.04,.05,z))),...toes(5,.021,.13,.017)]);
/** Хвост: начало у крестца, кончик сзади. */
const tail=()=>loft([[-.34,0,0,0,0],[-.32,0,.03,.024,.024],[-.23,0,.062,.05,.05],[-.12,0,.056,.046,.046],[0,0,.04,.036,.036],[.03,0,0,0,0]],(c,x,y,z)=>{c.copy(FUR.back).lerp(FUR.tip,smooth(-.15,-.26,z));ripple(c,x,y,z,.5)},{n:10,steps:2});
/** Цветок в лапах: стебель идёт вниз от венчика, а венчик красится отдельно. */
const STALK=.17,stem=()=>loft([[0,0,.009,.009,.009],[STALK,0,.009,.009,.009]],c=>c.set('#5f9440'),{n:5,steps:1}).rotateX(PI/2),bloom=()=>egg([0,0,0],[.075,.042,.075],c=>c.set('#ffffff'),{n:8});

/** Во сколько раз сурки и норки больше, чем вылеплены: так их видно и из окна, и с высоты. */
const BIG=1.35;

// ─── Норка ───
/** Земля свежая, трава такая же, как на лугу, а камни в рыжем и жёлтом лишайнике. */
const SOIL=['#a98a6b','#9a7b5e','#b59a78','#8d7055'],TURF='#86b24e',LICHEN=[new THREE.Color('#c98a3c'),new THREE.Color('#c9bf62')];
const stony=seed=>(c,x,y,z,up)=>{const k=hash(floor(x*7),floor(y*9+z*7),seed);c.set(['#a8a29b','#96918c','#b7afa5','#8b8783'][floor(k*3.99)]);if(k>.8)c.lerp(LICHEN[0],.6);else if(k<.12)c.lerp(LICHEN[1],.5);if(up>.9)c.multiplyScalar(1.06)},earthy=seed=>(c,x,y,z)=>c.set(SOIL[floor(hash(floor(x*11),floor(z*11+y*5),seed)*3.99)]);
/** Угловатый камень. Размеры — это половина ширины, высоты и глубины. */
const stone=(w,h,d,seed)=>{const g=new THREE.IcosahedronGeometry(1,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=[p.getX(i),p.getY(i),p.getZ(i)],k=mix(.86,1.12,hash(Math.round(v[0]*50),Math.round(v[1]*50+v[2]*900),seed));p.setXYZ(i,...v.map((q,n)=>Math.sign(q)*abs(q)**.62*k*[w,h,d][n]))}return tinted(g,stony(seed))};
/** Вход — невысокий тёмный лаз под камнем. mouth говорит, где его середина, а tilt, насколько полого он уходит вниз. */
const MOUTH={y:.22,z:.5,w:.33,h:.24,tilt:.48};
/** Лаз под камнями, а перед ним горка вырытой земли. Сурок выходит вперёд, туда, куда растёт z. */
const burrow=(r,seed)=>{const lean=(r()-.5)*.3,N=16,rim=k=>Array.from({length:N},(_,i)=>{const a=i/N*TURN,q=k*mix(.93,1.1,hash(i,2,seed));return [sin(a)*MOUTH.w*q,cos(a)*MOUTH.h*q*(cos(a)<0?.9:1)]}),fan=(a,b)=>a.flatMap((p,i)=>{const j=(i+1)%N;return [...p,0,...a[j],0,...b[j],0,...p,0,...b[j],0,...b[i],0]}),sheet=at=>new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)),facing=(g,z=0)=>g.translate(0,0,z).rotateX(-MOUTH.tilt).translate(0,MOUTH.y,MOUTH.z);
 // Вырытая земля лежит веером: у входа она утоптана, а дальше редеет.
 const M=9,rows=[[.42,.33,.015],[.62,.46,.07],[.98,.62,.1],[1.34,.62,.06],[1.62,.4,-.05]],heap=[],pt=(i,j)=>{const [z,w,y]=rows[j],q=i/(M-1)*2-1,edge=abs(q)===1||j===4;return [q*w*mix(.85,1.15,hash(i,j,seed))+lean*z*.5,edge?-.05:y*mix(.6,1.4,hash(i,j,seed+1)),z*mix(.95,1.06,hash(i,j,seed+2))]};for(let j=0;j<4;j++)for(let i=0;i<M-1;i++){const [a,b,c,d]=[pt(i,j),pt(i+1,j),pt(i,j+1),pt(i+1,j+1)];heap.push(...a,...c,...b,...b,...c,...d)}
 // Над лазом дёрн немного приподнят, а сзади и с боков он сходит на нет.
 const turf=[],Q=[0,.25,.45,.6,.72,.85,1],hump=(i,j)=>{const a=((i%N)+.5*(j%2))/N*TURN,d=Q[j]*mix(1.65,.95,smooth(-.7,.7,cos(a)))*(j&&j<6?mix(.95,1.05,hash(i%N,j,seed+6)):1);return [sin(a)*d*.85,.47*smooth(1,.45,Q[j])-(j===6?.05:0),cos(a)*d-.35]};for(let j=0;j<6;j++)for(let i=0;i<N;i++){const [a,b,c,d]=[hump(i,j),hump(i+1,j),hump(i,j+1),hump(i+1,j+1)];if(j%2)turf.push(...a,...d,...b,...a,...c,...d);else{if(j)turf.push(...a,...c,...b);turf.push(...b,...c,...d)}}
 const out=[tinted(sheet(turf),TURF),tinted(facing(sheet(fan(rim(.0),rim(1)))),'#17100c'),tinted(facing(sheet(fan(rim(.94),rim(1.55))),-.02),earthy(seed)),tinted(sheet(heap),earthy(seed+3)),
  stone(.58,.17,.44,seed).rotateZ(lean*.5).rotateX(.12).translate(lean*.3,.58,.12),stone(.2,.27,.27,seed+1).rotateY(.4).translate(-.52,.16,.36),stone(.18,.2,.24,seed+2).rotateY(-.5).translate(.51,.12,.4)];
 if(r()<.65)out.push(stone(.33,.22,.32,seed+4).rotateY(r()*3).translate((r()-.5)*.9,.42,-.55));
 for(let i=0;i<9;i++){const a=(r()-.5)*1.5,d=mix(.6,1.5,r()),q=mix(.03,.075,r());out.push(tinted(ball(q,0).scale(1,.7,1).translate(sin(a)*d*.8+lean*.4,.08,.35+cos(a)*d*.8),i%3?'#a39a90':SOIL[i%4]))}
 for(let i=0;i<6;i++){const a=mix(.9,TURN-.9,r()),d=mix(.95,1.2,r());out.push(...tuft(r,['#5f9440','#8fbf57','#6fa648'][i%3],mix(.2,.36,r()),4).map(g=>g.translate(sin(a)*d,0,-.2+cos(a)*d*.9)))}return out};
/** Путь из норы наружу. u — сколько сурок прошёл: сначала вверх по ходу, потом по вырытой земле на траву. Ответ говорит, насколько он впереди середины норки, как высоко и как сильно задран нос. */
const RISE=1.75,OUT=2.6,END=.68;
const tunnel=u=>{const left=RISE-u;if(left>0)return [END-left*cos(MOUTH.tilt),.02-left*sin(MOUTH.tilt),MOUTH.tilt];const k=(u-RISE)/(OUT-RISE);return [mix(END,1.55,k),.02+.07*sin(k*PI),MOUTH.tilt*smooth(.6,0,k)]};
/** Докуда вылезти, чтобы снаружи показалась одна голова или голова с передними лапами. Детёныш короче, поэтому ему надо пройти дальше. */
const peek=(size,ahead,long)=>RISE-(END-MOUTH.z-ahead+long*size/BIG)/cos(MOUTH.tilt);

// ─── Камень ───
/** Плоский камень у норки. Сверху он ровный, чтобы на нём можно было лежать, а бока в рыжем и жёлтом лишайнике. */
const ROCK={base:1.12,top:.86,high:.5};
const boulder=seed=>{const N=9,at=[],rims=[[ROCK.base,-.5],[ROCK.base*1.02,ROCK.high*.45],[ROCK.top,ROCK.high]],pt=(i,j)=>{const a=((i%N)+.5*(j%2))/N*TURN,d=rims[j][0]*mix(.94,1.08,hash(i%N,j,seed));return [sin(a)*d*1.15,rims[j][1]+(j===1?.12*(hash(i%N,7,seed)-.5):0),cos(a)*d]};
 for(let i=0;i<N;i++){for(let j=0;j<2;j++){const a=pt(i,j),b=pt(i+1,j),c=pt(i,j+1),d=pt(i+1,j+1);at.push(...(j%2?[a,b,d,a,d,c]:[a,b,c,b,d,c]).flat())}at.push(0,ROCK.high,0,...pt(i,2),...pt(i+1,2))}
 return tinted(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)),stony(seed))};

// ─── Бугор ───
/** Невысокий травяной бугор на ровном лугу. В его склоне роют норку, потому что оттуда дальше видно. */
const KNOLL={r:6.4,high:.95};
const swell=({x,z,seed},px,pz)=>{const d=hypot(px-x,pz-z)/KNOLL.r;return d>=1?0:KNOLL.high*smooth(1,.08,d)*mix(.8,1.12,hash(seed,1,3))};
const knoll=o=>{const N=30,R=[0,.14,.28,.42,.56,.7,.84,1],at=[],pt=(i,j)=>{const a=((i%N)+.5*(j%2))/N*TURN,d=R[j]*KNOLL.r*(j?mix(.93,1.07,hash(i%N,j,o.seed)):1),x=o.x+sin(a)*d,z=o.z+cos(a)*d;return [x,j===7?-.03:swell(o,x,z),z]};
 for(let j=0;j<7;j++)for(let i=0;i<N;i++){const [a,b,c,d]=[pt(i,j),pt(i+1,j),pt(i,j+1),pt(i+1,j+1)];if(j%2){at.push(...a,...d,...b,...a,...c,...d)}else{if(j)at.push(...a,...c,...b);at.push(...b,...c,...d)}}return tinted(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(at,3)),TURF)};

// ─── Жизнь ───
/** Какая доля сурков сейчас наверху. Ночью никого, утром и днём все, а вечером они понемногу уходят спать. */
const awake=hour=>smooth(5.4,6.6,hour)*smooth(21.4,17,hour);
/** Вечером к цеху уже не ходят и держатся у норки. */
const evening=hour=>hour>17.5||hour<5.4;
const STROLL=1.15,TROT=1.9,HURRY=4.2;
/** Посетитель на лугу. Ближе notice сурок встаёт столбиком и следит за ним, ближе fear отбегает, а остановится, когда до посетителя снова будет calm. */
const GUEST={notice:6.5,fear:2,calm:4.5},ASIDE=[0,.6,-.6,1.2,-1.2,1.8,-1.8];
/** Позы: насколько сурок поднялся столбиком, сидит ли, опираясь на передние лапы, насколько наклонился к траве, держит ли цветок у рта, лежит ли на животе и положил ли голову. alert говорит, как широко он смотрит по сторонам. */
const ON_FOURS={up:0,sit:0,graze:0,eat:0,lie:0,low:0,alert:.3},GRAZE={...ON_FOURS,graze:1,alert:0},SITS={...ON_FOURS,sit:1,alert:.8},UPRIGHT={...ON_FOURS,up:1,alert:1},EATS={...ON_FOURS,up:.86,eat:1,alert:0},LIES={...ON_FOURS,lie:1,alert:.7},DOZES={...ON_FOURS,lie:1,low:1,alert:0},WARY={...ON_FOURS,alert:1};
const wrap=a=>a-TURN*Math.round(a/TURN);

class Marmot{
 constructor(town,home,seed,rank,cub){const r=this.r=dice(seed);Object.assign(this,{town,home,rank,size:BIG*(cub?mix(.56,.66,r()):mix(.95,1.1,r())),tone:new THREE.Color('#fff0dc').multiplyScalar(mix(1,1.28,r())),pose:{...ON_FOURS},want:ON_FOURS,u:0,inward:false,x:home.x,y:0,z:home.z,yaw:home.face,seat:null,gait:0,stride:0,rush:0,look:0,glance:0,next:0,scared:false,slope:0,area:null,pace:0,left:0,flower:null,clock:r()*50});this.story=this.life();this.step=null}
 get out(){return this.rank<awake(this.town.hour)}
 /** Точка на траве перед входом. */
 get porch(){const {x,z,face}=this.home;return {x:x+sin(face)*1.55*BIG,z:z+cos(face)*1.55*BIG}}
 /** Где ждать, пока вход занят. */
 get queue(){const {face}=this.home,{x,z}=this.porch,k=(this.nth-1.5)*.9;const p={x:x+sin(face)*1.1+cos(face)*k,z:z+cos(face)*1.1-sin(face)*k};return this.town.open(p.x,p.z)?p:this.porch}
 // Шаги истории. Каждый шаг получает прошедшее время и говорит, закончен ли он.
 wait(seconds){let t=seconds;return dt=>(t-=dt)<=0}
 crawl(to,speed=.9){return dt=>{const d=to-this.u;this.u+=max(-speed*dt,min(speed*dt,d));this.pace=speed;const {x,z,face}=this.home,[ahead]=tunnel(this.u);this.x=x+sin(face)*ahead*BIG;this.z=z+cos(face)*ahead*BIG;this.yaw=face+(this.inward?PI:0);if(abs(d)>speed*dt)return false;this.u=to;this.pace=0;return true}}
 walk(to,speed=STROLL){const from={x:this.x,z:this.z},long=hypot(to.x-from.x,to.z-from.z)||1,astray=()=>abs((this.x-from.x)*(to.z-from.z)-(this.z-from.z)*(to.x-from.x))/long>.4;return dt=>{const dx=to.x-this.x,dz=to.z-this.z,far=hypot(dx,dz),off=wrap(atan2(dx,dz)-this.yaw),go=speed*dt*max(0,cos(off))**2;this.yaw+=max(-5*dt,min(5*dt,off));this.pace=speed*max(.35,cos(off));if(far<=max(.02,go)){this.x=to.x;this.z=to.z;this.pace=0;return true}this.x+=sin(this.yaw)*go;this.z+=cos(this.yaw)*go;
  // Обходя соседа, сурок мог сойти с дороги, и теперь впереди куст. Тогда он ищет дорогу заново.
  if(far>1.2&&astray()&&!this.town.open(this.x,this.z)){this.x-=sin(this.yaw)*go;this.z-=cos(this.yaw)*go;this.lost=true;this.pace=0;return true}
  // Встречного сурка обходим по дуге, всегда с одной и той же стороны, чтобы не упереться лбами. У самой цели не обходим, иначе двое у входа кружили бы вечно.
  if(far>1.2)for(const o of this.town.all){const ax=this.x-o.x,az=this.z-o.z,near=hypot(ax,az);if(o===this||o.u<OUT||o.y>0||near>1||!near)continue;const x=this.x+(ax*.6-az*.8)/near*dt*1.7,z=this.z+(az*.6+ax*.8)/near*dt*1.7;if(this.town.open(x,z)){this.x=x;this.z=z}}return false}}
 /** Идёт в обход препятствий. Если далеко, то рысцой и с остановками, чтобы оглядеться. */
 *go(to){do{this.lost=false;for(const p of yield* this.way(to)){for(let far;!this.lost&&(far=hypot(p.x-this.x,p.z-this.z))>9;){const k=mix(5,8,this.r())/far;yield this.walk({x:mix(this.x,p.x,k),z:mix(this.z,p.z,k)},TROT);if(!this.lost)yield* this.stand(this.r()<.6?UPRIGHT:SITS,mix(1.2,3,this.r()))}if(!this.lost)yield this.walk(p);if(this.lost)break}}while(this.lost)}
 *flee(to){do{this.lost=false;for(const p of yield* this.way(to)){yield this.walk(p,HURRY);if(this.lost)break}}while(this.lost)}
 /** Дорогу ищут наугад. Если она не нашлась сразу, сурок стоит и ищет дальше, но сквозь стену и кусты не идёт. Если его загнали в чащу, откуда дороги не видно, он выбирается понемногу. */
 *way(to){for(let tries=1;;tries++){const way=this.town.route(this,to);if(way)return way;yield this.wait(.3);const p=tries>4&&this.town.nearby(this);if(p)yield this.walk(p)}}
 turn(yaw){return dt=>{const off=wrap(yaw-this.yaw);this.yaw+=max(-4*dt,min(4*dt,off));this.pace=abs(off)>.05?.4:0;return abs(off)<.05}}
 *stand(pose,seconds){this.want=pose;yield this.wait(seconds);this.want=ON_FOURS;yield this.wait(.35)}
 *eat(flower){yield* this.go(this.town.beside(flower,this));yield this.turn(atan2(flower.x-this.x,flower.z-this.z));do{yield* this.stand(GRAZE,mix(.8,1.6,this.r()));this.flower=flower.color;this.left=1;this.want=EATS;const long=mix(7,12,this.r());yield dt=>(this.left-=dt/long)<=0;this.flower=null;yield this.wait(.7)}while(this.r()<.5);this.want=ON_FOURS}
 /** Прыжок на камень или с камня. */
 leap(to,high){const {x,y,z}=this;let k=0;return dt=>{k=min(1,k+dt/.55);this.x=mix(x,to.x,k);this.z=mix(z,to.z,k);this.y=mix(y,high,smooth(0,.8,k))+.3*sin(k*PI);this.pace=.6;if(k<1)return false;this.y=high;this.pace=0;return true}}
 face(p){return this.turn(atan2(p.x-this.x,p.z-this.z))}
 /** Забирается на камень, греется на солнце лёжа или сторожит луг столбиком, а потом спрыгивает. */
 *bask(seat){const r=this.r,both=r();this.seat=seat;seat.rock.taken[seat.n]=this;yield* this.go(seat.up);yield this.face(seat);yield this.leap(seat,seat.high);yield this.turn(seat.yaw);if(both<.65){yield* this.stand(LIES,mix(8,16,r()));if(r()<.4)yield* this.stand(DOZES,mix(6,14,r()))}if(both>.35){yield* this.stand(SITS,mix(4,9,r()));yield* this.stand(UPRIGHT,mix(6,14,r()))}yield* this.down()}
 *down(){const {seat}=this;this.want=ON_FOURS;yield this.face(seat.up);yield this.leap(seat.up,0);this.leave()}
 leave(){if(this.seat){this.seat.rock.taken[this.seat.n]=null;this.seat=null}}
 /** Возвращается в норку. Если вход занят, ждёт своей очереди рядом. */
 *retire(late){const {home}=this;this.want=ON_FOURS;this.flower=null;yield* late?this.flee(this.queue):this.go(this.queue);yield()=>!home.door;home.door=this;yield this.walk(this.porch,late?HURRY:STROLL);yield this.turn(home.face+PI);this.inward=true;yield this.crawl(0,late?2.6:1);this.inward=false;home.door=null}
 /** Обычный день. Сначала из норки показывается одна голова, потом сурок высовывается по грудь, и только когда вокруг спокойно, выходит. Поев у цеха и погревшись на камне, он возвращается отдохнуть. */
 *life(){const r=this.r,{town,home,size}=this;for(;;){yield()=>this.out;yield this.wait(mix(1,13,r()));yield()=>!home.door;if(!this.out)continue;
  // Первый в семье смотрит долго, а остальные уже видят его снаружи.
  const calm=town.all.some(m=>m.home===home&&m.u>=OUT)?.45:1;home.door=this;this.want=WARY;yield this.crawl(peek(size,.1,.47),.5);yield this.wait(calm*mix(4,8,r()));if(r()<.2*calm){yield this.crawl(0,2.6);home.door=null;continue}
  yield this.crawl(peek(size,.3,.35),.45);yield this.wait(calm*mix(2.5,5,r()));yield this.crawl(OUT,.7);home.door=null;yield* this.stand(SITS,mix(1.5,4,r()));yield* this.stand(UPRIGHT,mix(2,5,r()));
  // Днём сурок бродит: поел на одной полянке, перешёл на другую, полежал на камне, заглянул к норке. Вечером он от норки не уходит.
  for(let stops=evening(town.hour)?1:2+floor(r()*3);stops;stops--){const away=!evening(town.hour)&&r()<.8&&town.pasture(this);this.area=away||{x:home.x,z:home.z,r:evening(town.hour)?6:9};yield* this.go(away||this.queue);
   for(let n=2+floor(r()*3);n&&(!away||!evening(town.hour));n--){const seat=r()<.45&&town.seat(this);if(seat){yield* this.bask(seat);continue}const flower=r()<.75&&town.flower(this);if(flower){yield* this.eat(flower);continue}
    const spot=town.spot(this);if(spot)yield* this.go(spot);const k=r();yield* k<.35?this.stand(UPRIGHT,mix(3,7,r())):k<.6?this.stand(SITS,mix(3,8,r())):this.stand(GRAZE,mix(2,5,r()))}}
  yield* this.retire(false)}}
 /** Стемнело: сурок бросает всё и бежит в норку. */
 *bed(){if(this.home.door===this)this.home.door=null;if(this.y>0)yield* this.down();this.leave();if(this.u<OUT){this.want=ON_FOURS;yield this.crawl(0,2.6)}else yield* this.retire(true);this.late=false;yield* this.life()}
 /** Посетитель, который подошёл близко. Пока сурок лежит на камне, жуёт цветок, вылезает из норки или бежит спать, он занят своим делом и на посетителя не отвлекается, если тот не напугал его. */
 guest(){const {guest}=this.town;if(!guest||this.late||this.u<OUT||this.y>0||this.home.door===this)return null;const far=hypot(guest.x-this.x,guest.z-this.z);const was=this.scared;this.scared=far<(was?GUEST.calm:GUEST.fear);if(this.scared&&!was){this.leave();this.flower=null;this.want=ON_FOURS;this.story=this.recover();this.step=null}return this.scared||far<GUEST.notice&&!this.flower?guest:null}
 /** После испуга сурок бросает то, что делал, отсиживается в норке и потом выходит как обычно. */
 *recover(){yield* this.stand(UPRIGHT,mix(2,4,this.r()));yield* this.retire(false);yield* this.life()}
 /** Отбегает от посетителя, а если тот стоит поодаль, встаёт столбиком и смотрит на него. Ответ говорит, какая поза нужна. */
 meet(guest,dt){const away=atan2(this.x-guest.x,this.z-guest.z);if(!this.scared){this.pace=0;this.glance=0;this.next=.5;this.turn(away+PI)(dt);return UPRIGHT}
  for(const aside of ASIDE){const yaw=away+aside,x=this.x+sin(yaw)*HURRY*dt,z=this.z+cos(yaw)*HURRY*dt;if(!this.town.open(this.x+sin(yaw)*.6,this.z+cos(yaw)*.6)&&this.town.open(this.x,this.z))continue;this.turn(yaw)(dt*2);this.x=x;this.z=z;this.pace=HURRY;return ON_FOURS}this.pace=0;return UPRIGHT}
 live(dt){if(!this.out&&this.u>0&&!this.late){this.late=true;this.story=this.bed();this.step=null}
  const guest=this.guest(),want=guest?this.meet(guest,dt):this.want;if(!guest&&(!this.step||this.step(dt)))this.step=this.story.next().value;
  const k=1-exp(-7*dt);for(const n in this.pose)this.pose[n]+=(want[n]-this.pose[n])*k;this.clock+=dt;this.rush+=(smooth(TROT,HURRY,this.pace)-this.rush)*(1-exp(-6*dt));this.gait+=dt*this.pace*mix(9.5,6.5,this.rush)/this.size;this.stride+=(min(1,this.pace/1.1)-this.stride)*(1-exp(-12*dt));
  // Взгляд не плавает, а перескакивает: посмотрел, задержался, посмотрел в другую сторону.
  if((this.next-=dt)<0){this.next=mix(.7,2.4,this.r());this.glance=(this.r()-.5)*2}this.look+=(this.glance*this.pose.alert-this.look)*(1-exp(-9*dt))}
}

// ─── Луг ───
/** Норки у самого цеха: сторона цеха, доля пути вдоль неё, расстояние от стены и куда повёрнут вход. Их мало, потому что сурки сторонятся людей: две напротив окон у доски, одна у дорожки и одна с запада. */
const CLOSE=[[0,-1,-.32,25.3,-.26],[0,-1,.43,19.3,.52],[-1,0,.855,20.4,.05],[1,0,-.32,16.3,.63]];
/** Норки посреди луга, между цехом и холмами: направление от окон у доски и доля пути до холмов. Две на юге и три на севере. */
const OPEN=[[-.62,.72],[.55,.76],[PI-.62,.68],[PI+.08,.78],[PI+.72,.7]];
/** Норки на ближних холмах: направление и расстояние от середины цеха, пока пейзаж не растянут. */
const HILLS=[[-.42,84],[.1,80],[.6,86]],FAMILY=4;
/** Сколько на лугу камней поменьше, полянок и пучков травы. Полянки и трава посчитаны для обычного зала, а у большого луг шире, и их больше. */
const STONES=16,GLADES=185,TUFTS=620,PETALS=['#ffd84d','#b79bff','#ffffff','#ff9d4d','#7fc8ff','#ff8fa8'];
const CELL=.5;
const PARTS={torso:[torso,1],head:[head,1],upper:[upper,2],fore:[fore,2],hand:[hand,2],haunch:[haunch,2],shin:[shin,2],foot:[foot,2],tail:[tail,1],stem:[stem,1],bloom:[bloom,1]};
/** Мягкая тень под сурком. */
const shade=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`varying vec2 vAt;void main(){vAt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 vAt;void main(){gl_FragColor=vec4(.05,.09,.03,.42*smoothstep(1.,.25,length(vAt)));}`});

export class Marmots{
 constructor(paint){this.g=new THREE.Group();this.paint=paint;this.g.visible=false;this.hour=13;this.guest=null;this.all=[];const n=(CLOSE.length+OPEN.length+HILLS.length)*FAMILY,many=(g,m,k)=>{const o=new THREE.InstancedMesh(g,m,n*k);o.frustumCulled=false;this.g.add(o);return o};this.parts=Object.fromEntries(Object.entries(PARTS).map(([name,[make,k]])=>[name,many(make(),paint,k)]));this.shadow=many(new THREE.CircleGeometry(1,20).rotateX(-PI/2),shade,1);this.earth=new THREE.Mesh(new THREE.BufferGeometry(),paint);this.earth.frustumCulled=false;this.g.add(this.earth,this.meadow=new THREE.Group());this.calm=matchMedia('(prefers-reduced-motion:reduce)').matches}
 /** Расселяет семьи вокруг нового зала. slope говорит, как высоко земля в этом месте, thick перечисляет места, где в холмах стоят деревья и камни, а flat говорит, докуда луг ровный. */
 settle({W,D,flowers,busy,slope,thick,flat}){const r=dice(71),out=[],homes=[],swells=[];Object.assign(this,{W,D,flowers:[...flowers],busy:[...busy,...thick],homes,rocks:[],swells,slope,flat,near:flowers.filter(f=>max(abs(f.x)-W/2,abs(f.z)-D/2)<11)});
  const apart=(x,z,far)=>homes.every(h=>hypot(h.x-x,h.z-z)>far),settled=(x,z,face)=>{homes.push({x,z,face,door:null});this.busy.push({x:x-sin(face)*.55,z:z-cos(face)*.55,r:1.05*BIG})};
  // На ровном лугу для каждой норки насыпан бугор. Если место занято, его ищут всё дальше от задуманного.
  const burrows=[...CLOSE.map(([sx,sz,along,off,turn])=>[sx?sx*(W/2+off):along*W/2,sz?sz*(D/2+off):along*D/2,turn]),...OPEN.map(([a,far])=>[sin(a)*far*flat,-cos(a)*far*flat,(r()-.5)*1.1])];
  burrows.forEach(([x0,z0,turn],n)=>{const q=dice(71+n),R=KNOLL.r;for(let i=0;i<200;i++){const x=x0+(q()-.5)*i*.25,z=z0+(q()-.5)*i*.25;if(hypot(x,z)>flat-R||!this.free(x,z,R*.8)||!apart(x,z,15)||flowers.some(f=>hypot(f.x-x,f.z-z)<R*.6))continue;
   const o={x,z,seed:60+n},face=atan2(-x,-z)+turn;swells.push(o);out.push(knoll(o));settled(x+sin(face)*R*.5,z+cos(face)*R*.5,face);break}});
  HILLS.forEach(([a,far])=>{for(let i=0;i<60;i++){const q=a+(r()-.5)*(.1+i*.008),d=(far+(r()-.5)*(4+i*.2))*flat/62,x=sin(q)*d,z=-cos(q)*d,[gx,gz]=this.tilt(x,z,1.5),steep=hypot(gx,gz);if(steep<.06||steep>.4||!this.free(x,z,2.6)||!apart(x,z,15))continue;settled(x,z,atan2(-gx,-gz));break}});
  // У каждой норки большой плоский камень на самом высоком месте рядом: на нём греются и с него сторожат.
  const R=ROCK.base*1.15*BIG,lay=({x,y,z},face,size=1)=>{this.rocks.push({x,y,z,face,size,r:R*size,taken:size>.72?[null,null]:[null]});this.busy.push({x,z,r:R*size})};for(const h of homes){let best=null;const porch={x:h.x+sin(h.face)*1.55*BIG,z:h.z+cos(h.face)*1.55*BIG};for(let k=0;k<90;k++){const a=r()*TURN,d=mix(4.6,6.2,r()),x=h.x+sin(a)*d,z=h.z+cos(a)*d,y=this.ground(x,z);if(this.free(x,z,R)&&hypot(porch.x-x,porch.z-z)>R+1.4&&y>(best?.y??-1))best={x,z,y}}if(best)lay(best,h.face+(r()-.5)*1.2)}
  // Ещё камни поменьше лежат по всему лугу, и на них садится любой сурок.
  for(let i=0,n=0;i<400&&n<STONES;i++){const a=r()*TURN,d=mix(.3,1.05,r()**.7)*flat,x=sin(a)*d,z=-cos(a)*d,size=mix(.55,.85,r());if(!this.free(x,z,R*size+.6)||!apart(x,z,9)||this.rocks.some(o=>hypot(o.x-x,o.z-z)<13))continue;lay({x,z,y:this.ground(x,z)},r()*TURN,size);n++}
  this.map();
  this.rocks.forEach(({x,y,z,face,size},i)=>out.push(...placed([boulder(40+i)],x,y,z,{turn:face,size:BIG*size})));homes.forEach(({x,z,face},i)=>out.push(...this.drape(placed(burrow(r,90+i),x,0,z,{turn:face,size:BIG}))));
  this.sow(r);this.earth.geometry.dispose();this.earth.geometry=mergeGeometries(out);
  const n=homes.length*FAMILY,c=new THREE.Color();this.all=homes.flatMap((h,i)=>Array.from({length:FAMILY},(_,j)=>{const k=i*FAMILY+j;return Object.assign(new Marmot(this,h,500+k,((k*7)%n+.5)/n,j>1),{nth:j})}));for(const [name,[,k]] of Object.entries(PARTS)){const o=this.parts[name];o.count=n*k;if(name!=='stem')this.all.forEach((m,i)=>{for(let j=0;j<k;j++)o.setColorAt(i*k+j,name==='bloom'?c.set('#ffffff'):m.tone)})}this.shadow.count=n;this.fresh=true}
 /** Засевает луг до самых холмов: у норок полянки гуще, а между ними цветы и трава разложены ровно, чтобы пустых мест не было. Цветов сотни, поэтому они нарисованы повторами одной формы. */
 sow(r){const {W,D,flat}=this,stems=[],buds=[],blades=[],bare=(x,z)=>max(abs(x)-W/2,abs(z)-D/2)>24,put=(list,x,z,size,color)=>{part.makeRotationY(r()*TURN).scale(sized.set(1,1,1).multiplyScalar(size)).setPosition(x,this.ground(x,z),z);list.push([part.toArray(),color])},
  glade=(x0,z0,c)=>{const wide=mix(3.5,6.5,r());for(let k=6+floor(r()*8);k;k--){const x=x0+(r()-.5)*wide,z=z0+(r()-.5)*wide,size=mix(.75,1.3,r());if(!this.open(x,z))continue;put(stems,x,z,size,'#ffffff');buds.push([stems.at(-1)[0],c]);this.flowers.push({x,z,color:c})}},grass=(x,z,i)=>this.open(x,z)&&put(blades,x,z,mix(.6,1.4,r()),['#5f9440','#8fbf57','#6fa648'][i%3]);
  this.homes.forEach((h,i)=>{for(let j=0;j<3;j++){const a=r()*TURN,d=mix(4,8,r());glade(h.x+sin(a)*d,h.z+cos(a)*d,PETALS[(i*2+j)%6])}for(let j=0;j<14;j++){const a=r()*TURN,d=mix(1.8,8,r());grass(h.x+sin(a)*d,h.z+cos(a)*d,j)}});
  const roomy=flat*flat/11500,spread=(n,make)=>{for(let i=0;i<n;i++){const a=(i+r()*.7)*2.39996,d=sqrt((i+r())/n)*flat*1.12,x=sin(a)*d,z=-cos(a)*d;if(bare(x,z))make(x,z,i)}};spread(GLADES*roomy,(x,z,i)=>glade(x,z,PETALS[floor(r()*6)]));spread(TUFTS*roomy,grass);
  const c=new THREE.Color();this.meadow.children.forEach(o=>{o.geometry.dispose();o.dispose()});this.meadow.clear();const [stem_,bud_]=posy(.4,'#ffffff');for(const [g,list] of [[stem_,stems],[bud_,buds],[mergeGeometries(tuft(dice(3),'#ffffff',.5,4)),blades]]){const o=new THREE.InstancedMesh(g,this.paint,list.length);o.frustumCulled=false;list.forEach(([at,color],i)=>{o.setMatrixAt(i,part.fromArray(at));o.setColorAt(i,c.set(color))});this.meadow.add(o)}}
 /** Насколько луг поднят буграми. */
 rise(x,z){return this.swells.reduce((y,o)=>max(y,swell(o,x,z)),0)}
 /** Высота земли: ровный луг с буграми, а дальше холмы. */
 ground(x,z){return hypot(x,z)>this.flat?this.slope(x,z):this.rise(x,z)}
 /** Камни и норки для посетителя: он их обходит или запрыгивает на них. */
 get solids(){return [...this.rocks.map(({x,y,z,size})=>({x,z,r:BIG*size,top:y+ROCK.high*BIG*size})),...this.homes.map(({x,z,face})=>({x:x-sin(face)*.2,z:z-cos(face)*.2,r:.7*BIG,top:this.ground(x,z)+.62*BIG}))]}
 /** Куда и насколько круто поднимается земля. */
 tilt(x,z,d=.35){return [(this.ground(x+d,z)-this.ground(x-d,z))/(2*d),(this.ground(x,z+d)-this.ground(x,z-d))/(2*d)]}
 /** Земля под сурком. Пока он стоит на месте, она та же, поэтому считать её заново не нужно. */
 under(m){if(m.x!==m.foot?.x||m.z!==m.foot.z)m.foot={x:m.x,z:m.z,land:this.ground(m.x,m.z),tilt:this.tilt(m.x,m.z)};return m.foot}
 /** Опускает форму на землю, повторяя её изгибы. */
 drape(parts){for(const g of parts){const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+this.ground(p.getX(i),p.getZ(i)));g.computeVertexNormals()}return parts}
 /** Свободно ли место: не цех, не дорожка, не куст, не дерево, не норка и не камень. */
 free(x,z,m){return (abs(x)>this.W/2+m+.6||abs(z)>this.D/2+m+.6)&&this.busy.every(b=>hypot(b.x-x,b.z-z)>b.r+m)}
 /** Рисует карту проходов: клетка занята, если до препятствия меньше ширины сурка. */
 map(){const half=this.half=this.flat*1.75,n=this.cells=Math.ceil(half*2/CELL),shut=this.shut=new Uint8Array(n*n),fill=(x,z,w,d,inside)=>{for(let i=max(0,floor((x-w+half)/CELL));i<=min(n-1,(x+w+half)/CELL);i++)for(let j=max(0,floor((z-d+half)/CELL));j<=min(n-1,(z+d+half)/CELL);j++)if(inside((i+.5)*CELL-half,(j+.5)*CELL-half))shut[i*n+j]=1};fill(0,0,this.W/2+1,this.D/2+1,()=>true);for(const b of this.busy)fill(b.x,b.z,b.r+.3,b.r+.3,(x,z)=>hypot(x-b.x,z-b.z)<b.r+.3)}
 open(x,z){const {half,cells}=this,i=floor((x+half)/CELL),j=floor((z+half)/CELL);return i>=0&&j>=0&&i<cells&&j<cells&&!this.shut[i*cells+j]}
 /** Можно ли пройти напрямик. Если сурок стоит вплотную к кусту, первые шаги не в счёт, иначе он не сдвинулся бы с места. */
 path(a,b){const clear=this.open(a.x,a.z),far=hypot(b.x-a.x,b.z-a.z),n=Math.ceil(far/.4);for(let i=0;i<=n;i++)if((clear||far*i/n>.8)&&!this.open(mix(a.x,b.x,i/n),mix(a.z,b.z,i/n)))return false;return true}
 /** Дорога в обход: напрямик, с одним поворотом или с двумя. Если за отведённые попытки дороги не нашлось, ответа нет. */
 route(m,b){if(this.path(m,b))return [b];const wide=max(4,hypot(b.x-m.x,b.z-m.z)*.45),by=()=>({x:mix(m.x,b.x,m.r())+(m.r()-.5)*2*wide,z:mix(m.z,b.z,m.r())+(m.r()-.5)*2*wide});for(let i=0;i<120;i++){const p=by();if(!this.path(m,p))continue;if(this.path(p,b))return [p,b];const q=by();if(i>20&&this.path(p,q)&&this.path(q,b))return [p,q,b]}return null}
 /** Любое место в нескольких шагах, куда можно пройти напрямик. */
 nearby(m){for(let i=0;i<12;i++){const a=m.r()*TURN,d=mix(1.5,7,m.r()),p={x:m.x+sin(a)*d,z:m.z+cos(a)*d};if(this.path(m,p))return p}return null}
 /** Место рядом с цветком, с той стороны, откуда идёт сурок. */
 beside(f,m){const far=hypot(f.x-m.x,f.z-m.z)||1,k=.62*m.size/far;return {x:f.x-(f.x-m.x)*k,z:f.z-(f.z-m.z)*k}}
 /** Хорошее ли это место для сурка: рядом нет других, и туда можно дойти. */
 good(p,m){return this.open(p.x,p.z)&&this.alone(p,m)&&this.path(m,p)}
 /** Нет ли рядом другого сурка и не идёт ли он сюда. */
 alone(p,m){return this.all.every(o=>o===m||[o,o.goal].every(q=>!q||hypot(p.x-q.x,p.z-q.z)>1.7))}
 /** Полянка, на которую сурок перейдёт дальше: иногда у цеха, иногда любая другая, но не слишком далеко от норки. */
 pasture(m){const {home}=m;for(let i=0;i<14;i++){const pool=i<9&&m.r()<.6?this.near:this.flowers,f=pool[floor(m.r()*pool.length)],far=f?hypot(f.x-m.x,f.z-m.z):0;if(far<6||far>42||hypot(f.x-home.x,f.z-home.z)>46)continue;const p=this.beside(f,m);if(!this.open(p.x,p.z)||!this.alone(p,m)||!this.route(m,p))continue;m.goal=p;return {...p,r:7}}return null}
 flower(m){const {x,z,r}=m.area,near=this.flowers.filter(f=>hypot(f.x-x,f.z-z)<r);for(let i=0;i<8&&near.length;i++){const f=near[floor(m.r()*near.length)];const p=this.beside(f,m);if(this.good(p,m)){m.goal=p;return f}}return null}
 spot(m){for(let i=0;i<12;i++){const a=m.r()*TURN,d=mix(2,m.area.r,m.r()),p={x:m.area.x+sin(a)*d,z:m.area.z+cos(a)*d};if(this.good(p,m)){m.goal=p;return p}}return null}
 /** Свободное место на камне неподалёку: где лежать, куда смотреть и откуда запрыгнуть. Спрыгивает сурок туда же. На маленьком камне он ложится вдоль, и лежит посередине, чтобы лапы не свешивались. */
 seat(m){const rock=this.rocks.filter(o=>hypot(o.x-m.x,o.z-m.z)<13&&o.taken.includes(null)).sort(()=>m.r()-.5)[0];if(!rock)return null;const {x,y,z,r,face,size,taken}=rock,n=taken.indexOf(null),far=hypot(m.x-x,m.z-z),up={x:x+(m.x-x)*(r+.55)/far,z:z+(m.z-z)*(r+.55)/far},k=taken.length>1?(n?-.4:.4)*BIG*sqrt(size):0,yaw=taken.length>1?face+(n?.12:-.12):face+PI/2,back=.25*m.size,at={x:x+cos(face)*k-sin(yaw)*back,z:z-sin(face)*k-cos(yaw)*back};if(!this.open(up.x,up.z)||!this.path(m,up))return null;m.goal=up;return {rock,n,up,yaw,...at,high:y+ROCK.high*BIG*size-this.ground(at.x,at.z)}}
 /** Двигает всех. Сначала сурки проживают две минуты сразу, чтобы луг не был пустым. Если человек просил меньше движения, они стоят на месте и пересаживаются, только когда меняется час. */
 live(dt){if(this.fresh){this.fresh=false;this.since=this.hour;for(let i=0;i<1500;i++)for(const m of this.all)m.live(.08)}else if(this.calm){if(awake(this.hour)===awake(this.since))return;this.fresh=true;return this.live(dt)}else for(const m of this.all)m.live(min(dt,.1));
  this.all.forEach((m,i)=>this.put(m,i))}
 /** Ставит части одного сурка по его позе. */
 put(m,i){const {pose:{up,sit,graze,eat,lie,low},gait,stride,rush,size,clock:t}=m,[,y,tip]=m.u<OUT?tunnel(m.u):[0,0,0],hop=stride*(1-up),lift=up*1.24+.42*sit-.2*graze*(1-up)+.08*lie*(1-low),{land,tilt:[gx,gz]}=this.under(m),climb=m.y>.05?0:atan2(gx*sin(m.yaw)+gz*cos(m.yaw),1)*(1-up),nose=(m.inward?-tip:tip)+climb;
  root.makeRotationFromEuler(turn.set(-nose,m.yaw,0,'YXZ')).setPosition(m.x,land+y*BIG+m.y,m.z).scale(sized.setScalar(m.u>.02?size:1e-4));
  // На ходу сурок приподнимается на лапах и переваливается с боку на бок, а на бегу скачет: отталкивается обеими задними лапами и приземляется на передние.
  const bound=hop*rush,bob=hop*(.04+.018*sin(gait*2)*(1-rush))+bound*.045*cos(gait+1),breath=1+.012*sin(t*2.4),pitch=.05*low-(lift+hop*.04*sin(gait*2+1)*(1-rush)+bound*(.05-.1*sin(gait+.2)));body.makeRotationFromEuler(turn.set(pitch,hop*.06*sin(gait)*(1-rush),hop*.07*sin(gait)*(1-rush),'YXZ')).setPosition(0,mix(mix(.27-.03*graze-.065*sit,.225,up),.19,lie)+bob,mix(0,-.06,up));part.copy(body).scale(sized.set(breath,breath,1));this.set('torso',i,part);
  // Голова держится ровно, как бы ни наклонялось тело, и время от времени поворачивается.
  const chew=eat*.05*sin(t*17)+graze*.07*sin(t*11),aside=m.look*.95;neck.set(0,mix(.07,.02,up),.6).applyMatrix4(body);
  part.makeRotationFromEuler(turn.set(mix(-.02,.74,graze*(1-up))+eat*.26+low*.2+chew+max(-.3,nose*.75),aside,.12*sin(t*.4+i)*(1-hop)*(1-graze),'YXZ')).setPosition(neck);this.set('head',i,part);lips.set(0,-.078,.292).applyMatrix4(part);
  // Сначала сурок объедает лепестки, а потом втягивает стебель. Лапы подносят его ко рту.
  const left=max(0,m.left),petals=smooth(.5,1,left),stalk=.17*min(1,left*2);fist.set(0,0,0);
  const paws=min(1,up/.86),stretch=.165+.04*rush;
  for(const s of [0,1]){const side=s?1:-1,step=gait+(s?0:PI*(1-.8*rush)),ahead=sin(step),raised=max(0,cos(step)),phase=step-mix(2.6,3.3,rush),reach=sin(phase),held=max(0,cos(phase));
   // Передняя лапа. Сначала решаем, где кисть, а локоть сгибается сам: смотрит назад и немного вбок. На весу кисть подогнута, а опирается сурок на всю ладошку.
   shoulder.set(side*.112,mix(-.045-.015*lie-.055*sit,-.07,up)+.05*graze,.45).applyMatrix4(body);const bent=hop*(.75*max(0,-reach)**2+.95*held*smooth(.95,-.3,reach)),crouch=max(lie,.85*graze*(1-hop)),splay=max(low,graze)*crouch;
   wrist.set(side*mix(.1,.07,crouch),PALM+hop*.075*held+.07*sin(bent),shoulder.z+mix(.03+.035*bound+hop*stretch*reach,.13+.035*s,crouch));elbow.set(shoulder.x+side*mix(.05,.12,splay),mix(mix(shoulder.y-.1,.06,crouch),shoulder.y+.015,splay),shoulder.z-mix(.12,.05,crouch));
   if(paws){grip.set(side*.055,-.215,.365).applyMatrix4(body).lerp(way.set(side*.062,mix(-.05,-.14,left),-.04).add(lips),eat);wrist.lerp(grip,paws);elbow.lerp(way.set(side*.05,-.15,-.05).add(shoulder),paws)}
   bend(shoulder,elbow,wrist,UPPER,FORE);this.set('upper',i*2+s,bone(shoulder,elbow,UPPER,1));this.set('fore',i*2+s,bone(elbow,wrist,FORE,1));
   limb.makeRotationFromEuler(turn.set(mix(bent,mix(1.05,-.45,eat),paws),side*mix(.08,mix(-.35,-.95,eat),max(crouch,paws)),-side*.9*eat*paws,'YXZ')).setPosition(wrist);this.set('hand',i*2+s,limb);fist.addScaledVector(grip.set(0,-.02,.05).applyMatrix4(limb),.5);
   // Задняя лапа: бедро качается, голень тянется за ступнёй, а пятка отрывается от земли раньше пальцев.
   const heel=hop*(.75*max(0,-ahead)-.3*max(0,ahead)*raised);limb.makeRotationX(heel).setPosition(side*mix(mix(.135,.16,max(up,sit)),.2,lie),hop*.055*raised+.13*max(0,sin(heel)),mix(mix(-.02+hop*(.175*ahead-.03),.13,max(up,sit)),-.12,lie));this.set('foot',i*2+s,limb);ankle.set(0,.055,-.045).applyMatrix4(limb);
   limb.makeRotationX(-hop*.6*ahead).setPosition(side*(.135+.012*hop),-.085+hop*.025*raised,.02+hop*.055*ahead).scale(sized.set(1,1+.15*hop,1-.15*hop));this.set('haunch',i*2+s,limb.premultiply(body));knee.set(0,-.06,.03).applyMatrix4(limb);
   this.set('shin',i*2+s,bone(knee,ankle,SHIN,hop))}
  part.makeRotationFromEuler(turn.set(mix(mix(-.42,.02,up),-.3,lie)+.06*sin(t*3+i)*hop,.25*sin(t*.9+i*3)*(1-hop*.5),0,'YXZ')).setPosition(0,mix(mix(.25-.1*sit,.075,up),.15,lie),mix(-.15,-.2,up));this.set('tail',i,part);
  // Верх цветка всегда у самых губ, поэтому сквозь мордочку он не проходит.
  const shown=m.flower?smooth(.35,.6,eat):0;fist.sub(lips).normalize();ankle.copy(lips).addScaledVector(fist,.045*petals);knee.copy(ankle).addScaledVector(fist,max(.001,stalk));this.set('stem',i,bone(ankle,knee,STALK,shown));this.set('bloom',i,bone(ankle,knee,1,max(1e-4,shown*petals),max(1e-4,shown*petals)));if(m.flower&&m.flower!==m.shown){m.shown=m.flower;this.parts.bloom.setColorAt(i,new THREE.Color(m.flower));this.parts.bloom.instanceColor.needsUpdate=true}
  const above=m.u<OUT?smooth(RISE,OUT,m.u):1;part.set(1,0,0,0,m.y>.05?0:gx,1,m.y>.05?0:gz,0,0,0,1,0,0,0,0,1).multiply(whole.makeRotationY(m.yaw)).setPosition(m.x+sin(m.yaw)*.16*(1-up)*size,land+.05+m.y+(m.y>.05?0:climb*.16*(1-up)*size),m.z+cos(m.yaw)*.16*(1-up)*size).scale(sized.set(.34*size,1,mix(.62,.4,up)*size).multiplyScalar(max(1e-4,above)));this.shadow.setMatrixAt(i,part);this.shadow.instanceMatrix.needsUpdate=true}
 set(name,i,m){const o=this.parts[name];o.setMatrixAt(i,whole.multiplyMatrices(root,m));o.instanceMatrix.needsUpdate=true}
}
/** Матрица кости, которая начинается в точке a и смотрит в точку b. long — длина самой модели, thick — толщина. Если tall не задан, кость растягивается ровно до b. */
const bone=(a,b,long,thick,tall)=>{way.copy(b).sub(a);const far=way.length()||1e-4;return part.compose(a,spin.setFromUnitVectors(DOWN,way.divideScalar(far)),sized.set(max(1e-4,thick),tall??(thick>1e-3?far/long:1e-4),max(1e-4,thick)))};
/** Сгибает лапу. На входе joint показывает, куда смотреть локтю, а на выходе он стоит так, чтобы плечо и предплечье сохранили длину. Если до to лапа не достаёт, как в прыжке, кисть остаётся в воздухе. */
const bend=(from,joint,to,first,second)=>{way.copy(to).sub(from);const far=max(abs(first-second)+.01,min(way.length(),first+second-.001)),along=(first*first-second*second+far*far)/(2*far);way.normalize();to.copy(from).addScaledVector(way,far);joint.sub(from);joint.addScaledVector(way,-joint.dot(way)).normalize().multiplyScalar(sqrt(first*first-along*along)).addScaledVector(way,along).add(from)};
const DOWN=new THREE.Vector3(0,-1,0),elbow=new THREE.Vector3(),wrist=new THREE.Vector3(),grip=new THREE.Vector3(),way=new THREE.Vector3(),spin=new THREE.Quaternion(),limb=new THREE.Matrix4(),lips=new THREE.Vector3(),fist=new THREE.Vector3(),shoulder=new THREE.Vector3(),knee=new THREE.Vector3(),ankle=new THREE.Vector3();
const root=new THREE.Matrix4(),body=new THREE.Matrix4(),part=new THREE.Matrix4(),whole=new THREE.Matrix4(),turn=new THREE.Euler(),sized=new THREE.Vector3(),neck=new THREE.Vector3();
