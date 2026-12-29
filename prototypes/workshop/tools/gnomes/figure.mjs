// Мерки гномов: рост, цвета и формы, на которые надевают одежду.
// Оси: X — влево от гнома, Y — вверх, Z — вперёд. Кости стоят там же, где в rig.mjs.
import {clamp,mix,step,smin,ellipsoid,capsule,shell,curve,noise,grad,V} from './sdf.mjs';import {FIGURE} from '../../dress.js';
const {abs,max,min,sqrt}=Math;
/** Высота шейного сустава. От неё отсчитаны все части головы. */
export const NECK=1.4;
/** Где стянуты волосы: at — середина узла, axis — куда он смотрит, size — во сколько раз резинка меньше обычной, path — ось хвоста. */
const tied=({at,axis,size=1,path})=>({at:[at[0],NECK+at[1],at[2]],axis:V.unit(axis),size,line:curve(path.map(([x,y,z])=>[x,NECK+y,z]))});
/** Высокий хвост идёт от резинки вверх и назад, потом вниз вдоль правого плеча. Поэтому его видно и спереди. */
const HIGH=tied({at:[-.02,.655,-.248],axis:[-.16,.72,-.62],path:[[-.02,.645,-.235],[-.075,.815,-.315],[-.165,.915,-.41],[-.28,.88,-.5],[-.365,.71,-.555],[-.41,.49,-.57],[-.47,.265,-.585]]});
/** Низкий хвост собран на затылке, проходит под левым ухом и лежит на груди. */
const LOW=tied({at:[.06,.125,-.262],axis:[.8,-.25,-.35],size:.6,path:[[.075,.12,-.27],[.18,.085,-.285],[.28,.055,-.2],[.335,.045,-.06],[.33,.02,.08],[.295,-.09,.185],[.262,-.25,.225],[.245,-.4,.232],[.235,-.53,.225]]});
/** Левая коса: она начинается за ухом и лежит на груди, а правая такая же. tie — где на ней кольцо. */
const BRAID={...tied({at:[.225,.09,-.185],axis:[.6,-.3,.3],path:[[.225,.09,-.185],[.29,.06,-.09],[.325,.025,.02],[.31,-.05,.125],[.28,-.18,.2],[.258,-.33,.23],[.246,-.47,.235],[.242,-.56,.23]]}),tie:.86};
/** Пучок сидит там же, где резинка высокого хвоста, а короткий хвостик гнома на самой макушке. */
const BUN=tied({at:[0,.655,-.255],axis:[0,.72,-.62],path:[[0,.65,-.24],[0,.75,-.33]]}),TOP=tied({at:[0,.7,-.13],axis:[0,.9,-.4],size:.62,path:[[0,.695,-.125],[0,.8,-.185],[0,.87,-.285],[0,.845,-.395],[0,.765,-.455]]});
/** Узлы причёсок, у которых волосы собраны. */
export const KNOTS={high:HIGH,low:LOW,braids:BRAID,bun:BUN,topknot:TOP};
/** Распущенные волосы: по каким точкам качаются пряди. front идёт перед ухом на грудь, back за ухом на спину, и у каждой есть пара с другой стороны. */
export const MANE={front:[[.305,.2,.13],[.315,.04,.155],[.3,-.12,.18],[.27,-.28,.2]],back:[[.17,.2,-.36],[.17,.04,-.385],[.165,-.12,-.39],[.16,-.28,-.385]]};
/** Лицо розовой гномки. chin — высота, вынос вперёд и радиус подбородка, cheek — место и радиус щеки, jowl — место и радиус угла челюсти, если он заметен, bridge — толщина переносицы, wings — как далеко от середины крылья носа и какого они размера, eye — разрез глаз, lips — губы: их размеры, цвет и ширина на краске, bow — глубина ложбинки над верхней губой, shade — тени на веках, glow — насколько румяны нос и щёки, studs — есть ли в ушах гвоздики, brow — брови. */
export const LOOK={chin:[.026,.2,.06],cheek:[.138,.155,.094],bridge:.55,wings:[.72,.4],eye:{w:.087,up:.041,low:.057,tilt:.008,lashes:1},lips:{up:[.042,.0085,.022],low:[.034,.012,.026],w:.049,h:[.0155,.026],bow:.28,tone:['#b8322c',.72,.6],shine:'#ff9f88'},glow:{nose:.92,cheek:.62},freckles:true,brow:{w:.0185,y:.386,from:.05,to:.25,arch:.036,fall:.022,shade:.5}};
/** Туловище, руки и рост у стройного гнома, у гнома с животом и у гномки. */
const SLIM={hand:1.2,arm:.1,belly:0,shoulder:.15,wrist:.07,waist:.222},STOUT={hand:1.2,arm:.108,belly:.06,shoulder:.165,wrist:.076,waist:.24},LADY={hand:1.08,arm:.088,belly:0,shoulder:.135,wrist:.062,waist:.2,bust:.06,spread:1};
/** Гномы. hair — краски волос от корня до кончика, chin — какая борода: wide (широкая), tied (собрана в кольцо) или short (короткая). У гнома с бородой в кольце цвет бороды задаёт beardHair, а у гнома с короткой бородой она красится вместе с волосами.
    like — на чью фигуру он похож: одежду ему отдельно не шьют. mouth — высота губ, изгиб улыбки и половина её ширины. laugh — гном умеет приоткрывать рот в улыбке: половина ширины рта, высота уголков, высота верхней губы и насколько рот открыт. brow — высота бровей, если она не такая, как у других гномов.
    neck — на сколько шея длиннее обычной.
    look — чем лицо гномки отличается от лица розовой, что значат поля, сказано у LOOK. */
export const KINDS={
 boy:{name:'Зелёный гном',...SLIM,trousers:'#3d4766',hair:['#183a02','#4f8c02','#b2dc12','#2fc48c'],jaw:.24,nose:.051,skin:'#d98a5e'},
 girl:{name:'Розовая гномиха',...LADY,trousers:'#5f5742',hair:['#46052c','#bb1160','#f24fa0','#b43ae6'],jaw:.222,nose:.041,skin:'#dc875b'},
 blonde:{name:'Золотистая гномка',like:FIGURE.blonde,...LADY,trousers:'#3f4c66',hair:['#70380f','#cd8a38','#ffe6ae','#c07c36'],jaw:.23,nose:.0355,skin:'#e59c74',mouth:[.04,3.5,.076],
  look:{chin:[.012,.19,.076],cheek:[.144,.15,.096],jowl:[.079,.056,.076],bridge:.78,wings:[.92,.5],eye:{w:.084,up:.05,low:.055,tilt:.004,lashes:.62},lips:{up:[.055,.0125,.026],low:[.047,.0185,.031],w:.071,h:[.023,.037],bow:.34,tone:['#d9443a',.86,.82],shine:'#ffae98'},shade:['#6f5a96',.78],glow:{nose:.34,cheek:.42},freckles:false,brow:{w:.0225,y:.378,from:.048,to:.236,arch:.021,fall:.013,shade:.36}}},
 brunette:{name:'Темноволосая гномка',like:FIGURE.brunette,...LADY,trousers:'#2f333d',hair:['#100a09','#33201a','#80594a','#4d2d22'],jaw:.196,nose:.0345,neck:.075,skin:'#e0966c',mouth:[.034,3.6,.076],
  look:{chin:[-.008,.187,.067],cheek:[.132,.166,.085],jowl:[.084,.05,.069],bridge:.92,wings:[.86,.46],eye:{w:.088,up:.046,low:.046,tilt:.012,lashes:1},lips:{up:[.054,.0095,.024],low:[.049,.0145,.029],w:.075,h:[.017,.029],bow:.3,tone:['#b9473f',.84,.78],shine:'#f6ab98'},shade:['#5d4038',.55],glow:{nose:.3,cheek:.4},freckles:false,studs:true,brow:{w:.0145,y:.38,from:.05,to:.246,arch:.036,fall:.028,shade:.8}}},
 elder:{name:'Синий гном с бородой',...STOUT,trousers:'#38405a',hair:['#031250','#0640d6','#3a92ff','#30bcff'],jaw:.272,nose:.072,skin:'#cf7e55',chin:'wide'},
 sage:{name:'Седой гном',like:FIGURE.sage,...STOUT,trousers:'#4b3127',hair:['#625d66','#cac5c6','#fffdfa','#e4e3ec'],beardHair:['#77727a','#cfcaca','#fffdf9'],jaw:.262,nose:.061,skin:'#d2825a',chin:'tied',mouth:[.008,3.6,.088]},
 jolly:{name:'Гном с синей бородой',like:FIGURE.jolly,...SLIM,trousers:'#3a3d46',hair:['#0a2070','#2059da','#64a4ff','#6cb2ff'],jaw:.256,nose:.061,skin:'#dc8a60',chin:'short',mouth:[.026,4.2,.1],laugh:[.1,.068,.034,.076],brow:.41}};
/** Фигуры, на которые шьют одежду. */
export const FIGURES=Object.fromEntries(Object.entries(KINDS).filter(([,G])=>!G.like));
/** Женская грудь под одеждой: на сколько в точке (x, y) она выдвигает ткань вперёд. bust — на сколько всего, spread — во сколько раз дальше она отводит бок в сторону. Ложбинка мелкая, потому что ткань и кожа фартука натянуты и в неё не проваливаются. Низ груди заметно выше пояса, иначе она сливается с животом. */
const swell=({bust},x,y)=>{const dome=s=>{const u=max(0,1-((x-s*.1)/.152)**2-((y-1.155)/(y>1.155?.11:.092))**2);return u*u*(2-u)};return bust*(1-(1-dome(1))*(1-dome(-1)))},ahead=z=>step(-.06,.1,z);
/** Сдвиг точки, которая оказалась в (x, y, z): откуда грудь её выдвинула. Бока уходят ещё и в стороны, иначе спереди грудь не видна. Ближе к середине этот сдвиг почти пропадает, поэтому лямки и карманы остаются ровными. Спина не меняется. */
const push=(G,[x,y,z])=>{const h=swell(G,x,y)*ahead(z);return [h*G.spread*(x/G.waist)**3,0,h]};
/** Добавляет фигуре f грудь. */
const busty=(G,f)=>G.bust?(...p)=>f(...V.sub(p,push(G,p))):f;
/** Туловище в рубашке без складок и без груди. */
const trim=G=>(x,y,z)=>{const Z=z*1.2,r=G.waist;let d=capsule(x,y,Z,0,.86,0,0,1.16,0,r,r*.95);if(G.belly)d=smin(d,ellipsoid(x,y,z,0,1.0,.045,.262,.2,.235),.1);d=smin(d,capsule(abs(x),y,z,0,1.235,-.015,G.shoulder,1.232,-.015,.094),.11);return smin(d,capsule(x,y,z,0,1.2,-.02,0,NECK-.07,-.02,.105,.1),.07)};
/** Туловище в рубашке без складок. */
export const torso=G=>busty(G,trim(G));
/** Хват на левой ладони: через какую точку проходит предмет (at), куда смотрит его рабочий конец (along), с какой стороны большой палец (side) и где тыльная сторона ладони (top). Мерки даны для ладони размером 1, а во сколько раз она больше, говорит hand у гнома. */
const hold=(at,way)=>{const along=V.unit(way),side=V.unit(V.sub([0,0,1],V.mul(along,along[2])));return {at,along,side,top:V.cross(side,along)}};
/** pen — карандаш и паяльник в трёх пальцах, как ручка. driver — отвёртка: рукоять лежит в ладони наискосок и упирается торцом в её основание. */
export const HOLDS={pen:hold([1,-.072,.083],[.78,-.605,-.15]),driver:hold([.875,-.068,.01],[.79,-.1,.6])};
/** Где ладонь прикреплена к руке. */
export const PALM=[.775,1.286,0];
/** Локтевой сустав. */
export const ELBOW=[.454,1.286,-.014];
/** Туловище с рукавами. arm — толщина рукава, end — где рукав кончается: у локтя или дальше, на предплечье. */
export const trunk=(G,end=ELBOW)=>{const body=trim(G),r=G.arm;return busty(G,(x,y,z)=>{const a=abs(x);return smin(body(x,y,z),smin(capsule(a,y,z,.16,1.262,-.005,.27,1.287,0,r*.92,r*1.08),capsule(a,y,z,.27,1.287,0,...end,r*1.08,r*.98),.04),.07)})};
/** Складки ткани: k — сколько их поперёк. */
export const crease=(u,v,w,k)=>{const q=noise(u*k,v*3.2,w*3.2)+.5*noise(u*k*1.9+7,v*5,w*5);return 1-abs(q)*1.7};
/** Переносит точку с одной фигуры на другую: высота над поверхностью не меняется. */
export const fit=(from,to)=>q=>{const d=from(...q);let p=q;for(let i=0;i<14;i++){const e=to(...p)-d;if(abs(e)<.0002)break;p=V.sub(p,V.mul(grad(to,...p,.004),e))}return p};
/** Переносит вещь с зелёного гнома на гнома G: on туда, back обратно. shape строит фигуру по меркам. */
export const fitting=(shape,G)=>{const body=shape(KINDS.boy),flat=shape({...G,bust:0}),on=fit(body,flat),back=fit(flat,body);if(!G.bust)return {on,back};
 return {on:q=>{const flat=on(q);let p=flat;for(let i=0;i<24;i++)p=V.add(flat,push(G,p));return p},back:p=>back(V.sub(p,push(G,p)))}};
export const BELT=.935;
/** Пояс: полоса вокруг таза. */
export const belt=G=>{const body=torso(G),hip=(x,y,z)=>min(body(x,y,z),ellipsoid(x,y,z,0,.86,0,G.waist*.98,.13,G.waist*.84));return (x,y,z)=>shell(hip(x,mix(BELT,y,.25),z),.034,.011,abs(y-BELT-z*.05)-.037,.006)};
/** Подол: расширяется книзу и обходит живот. */
export const flare=G=>(x,y,z)=>{const t=clamp((.94-y)/.38,-.2,1.2),rx=G.waist+.026+.075*t,rz=G.waist*.84+.05+(G.belly?.03:.018)+.06*t,k=sqrt((x/rx)**2+(z/rz)**2);return (k-1)*min(rx,rz)*.96};
