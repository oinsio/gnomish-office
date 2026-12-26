// Четыре мягкие лежанки котят: гнездо, колыбелька, бочонок и тапок. У всех высокие пухлые бортики и овчина внутри. Вход смотрит на зрителя, по Z, там бортик ниже.
// Котёнок, свернувшийся клубком, вместе с хвостом занимает круг радиусом .5, поэтому середина свободна.
import {block,bolt,collar,face,item,link,pipe,put,sheet,turn,turned,wheel} from './metal.js';import {dial,gauge} from './gauge.js';
import {FLEECE,corduroy,felt,fleece,fluff,mix,plaid,pompom,sag,smooth,soft,velvet} from './soft.js';

const {PI,sin,cos,abs,max,exp,atan2,hypot}=Math,TURN=2*PI,DEG=PI/180;
/** Высота овчины посередине и высота, на которой спит котёнок: он немного утопает в шерсти. */
const PAD=.17;
export const TOP=PAD-.005;
/** Насколько близко вход: 1 посередине входа, 0 сбоку и сзади. Угол a отсчитывают от входа. */
const entry=a=>smooth(cos(1.25),cos(.35),cos(a));
const round=(part,n,from=0)=>Array.from({length:n},(_,i)=>turn(part(i),0,from+i*TURN/n)).flat();

// ─── Бортик и овчина ───
/** Мерки гнезда: середина бортика стоит на радиусе r, толщина его половины thick, верх сзади back, а у входа front. */
const NEST={r:.66,thick:.14,back:.52,front:.31,low:.03,lobes:9};
const plump=(a,n)=>abs(sin(a*n/2+PI/2))**.6;
/** Насколько ткань пухлая: 1 в середине дольки, 0 на шве. Обычные дольки идут сверху вниз, а quilt простёгивает бортик ромбами. */
const STITCH=20*DEG,seams=(lobes,a,w)=>{const x=a*lobes/2,y=(w-STITCH)*2;return [abs(sin(x+y)),abs(sin(x-y))]},puffy=({lobes,quilt},a,w)=>{if(!quilt)return plump(a,lobes);return Math.min(...seams(lobes,a,w))**.5};
/** Точка бортика. w — угол вокруг его середины: 0 смотрит наружу, 90 градусов вверх, 180 внутрь. */
const rimAt=(N,a,w,grow=0)=>{const top=mix(N.back,N.front,entry(a)),h=(top-N.low)/2,q=mix(N.quilt?.82:.9,1,puffy(N,a,w)),t=N.thick*q*(1+.05*sag(a,w))+grow,r=N.r+cos(w)*abs(cos(w))**-.18*t,y=N.low+h+sin(w)*(h*mix(.95,1,puffy(N,a,w))+grow);return [sin(a)*r,y,cos(a)*r]};
/** Бортик из пухлых долек. У швов ткань темнее и собрана в складки. */
const wall=(paint,N,squeeze=()=>0,uv)=>soft(paint,N.quilt?198:126,N.quilt?50:28,(u,v)=>{const a=u*TURN,w=mix(-85,165,v)*DEG;return rimAt(N,a,w,-squeeze(a,rimAt(N,a,w)[1])+.005*(1-plump(a,N.lobes))*sin(w*11+a*5))},(u,v)=>mix(.45,1,puffy(N,u*TURN,mix(-85,165,v)*DEG))*mix(.45,1.05,smooth(0,.5,v)),{uv,flip:(u,v)=>{const [one,other]=seams(N.lobes,u*TURN,mix(-85,165,v)*DEG);return N.quilt&&other<one}});
/** Овчина покрывает бортик изнутри и застилает дно. from — угол, с которого она начинается: чем он меньше, тем дальше она заходит на бортик снаружи. */
const around=(across,n=11)=>(u,v)=>[u*n,v*across/FLEECE];
const lined=(paint,N,{from=112,long=.055}={})=>{const to=222,split=.62,floor=(x,z)=>PAD-long*.8+.012*sag(x*7,z*7);return [...fluff(paint,(u,v)=>{const a=u*TURN;if(v<split)return rimAt(N,a,mix(from,to,v/split)*DEG,.004);const e=rimAt(N,a,to*DEG,.004),k=(v-split)/(1-split),r=1-k*.34,x=e[0]*r,z=e[2]*r;return [x,mix(e[1],floor(x,z),smooth(0,.8,k)),z]},{nv:22,long,sewn:[1,0],at:around(.62),tone:(u,v)=>mix(1.05,.8,smooth(.1,.7,v))}),
 ...fluff(paint,(u,v)=>{const a=u*TURN,r=(1-v)*.45,x=sin(a)*r,z=cos(a)*r;return [x,floor(x,z),z]},{nu:36,nv:8,long,sewn:[0,0],at:(u,v,[x,,z])=>[x/FLEECE,z/FLEECE],tone:()=>.84})]};

// ─── Гнездо ───
/** Кожаный ремень с пряжкой стягивает гнездо, поэтому видно, какое оно мягкое. */
const beltY=a=>mix(.235,.165,entry(a)),BELT=.034;
const belt=N=>{const at=(a,s,out)=>{const p=rimAt(N,a,0,-.012),l=hypot(p[0],p[2]);return [p[0]*(1+out/l),beltY(a)+s*BELT,p[2]*(1+out/l)]},buckle=()=>{const p=at(.42,0,.012),w=.062,h=.05;return put(turn([...face(sheet('brass',[[-w,-h],[w,-h],[w,h],[-w,h]],.014,[[[-w+.02,-h+.02],[-w+.02,h-.02],[w-.02,h-.02],[w-.02,-h+.02]]]),'z'),...block('brass',[.01,.012,.012],[0,0,0]),...block('brass',[w*1.5,.012,.012],[w*.2,0,.008],{bevel:.003})],0,.42),...p)};
 return [...soft('belt',90,5,(u,v)=>{const s=v*2-1;return at(u*TURN,s,mix(.012,.0,s**4))},(u,v)=>mix(1,.55,abs(v*2-1)**5)),...buckle(),...[.62,.72,.82].flatMap(a=>put(turn(bolt('brass',.008,[0,0,0],'z'),0,a),...at(a,0,.012))),...[-1.2,1.75,2.7,-2.2].flatMap(a=>put(turn(bolt('brass',.015,[0,0,0],'z'),0,a),...at(a,0,.012)))]};
const nest=()=>{const N=NEST;return [...wall('cloth',N,(a,y)=>.03*exp(-(((y-beltY(a))/.05)**2)),[17,4]),...belt(N),...lined('wool',N),...put(collar('copper',.735,.05,{n:48}),0,.025,0),...put(collar('brass',.75,.016,{n:48}),0,.05,0),...heater([.93,-.12])]};
/** Маленький паровой котёл сбоку: труба несёт тепло под овчину. Окошко топки и прибор смотрят наружу. */
const heater=([x,z])=>{const out=atan2(x,z),l=hypot(x,z),boiler=[...put(collar('bronze',.092,.04,{n:20}),0,.02,0),...turned('copper',[[.066,.03],[.074,.04],[.074,.29],[.068,.315],[.05,.338],[.026,.35],[.026,.365],[0,.365]],{n:24}),...[.06,.27].flatMap(y=>[...put(collar('brass',.081,.028,{n:24}),0,y,0),...round(()=>bolt('brass',.007,[0,y,.081],'z',{n:6}),8,PI/8)]),
 ...block('steel',[.075,.07,.02],[0,.118,.07],{bevel:.004}),...[-1,0,1].flatMap(i=>block('warm',[.012,.044,.006],[i*.02,.118,.079],{bevel:.002,edge:1})),...gauge(.036,.42,[0,.205,.066]),...link('brass',[0,.36,0],[0,.4,0],.011),...put(wheel('red',.042),0,.402,0)];
 return [...put(turn(boiler,0,out),x,0,z),...turn(pipe('copper',[[-.05,.16,l],[-.12,.16,l],[-.12,.04,l],[-.12,.04,.6]],{r:.017,bend:.035,n:8}),0,out)]};

// ─── Колыбелька ───
/** Капюшон сделан как у коляски: латунные дуги держат стёганую ткань и сходятся к двум шарнирам по бокам. t — место от заднего края к переднему. */
const HOOD={x:.72,up:.7,y:.33,from:8,to:70,panels:4},hoodAt=(q,t,out=0)=>{const w=q*PI,b=mix(HOOD.from,HOOD.to,t)*DEG,s=sin(w)**.86*(HOOD.up+out);return [-cos(w)*(HOOD.x+out*.9),HOOD.y+s*sin(b),-s*cos(b)]};
const hood=()=>{const n=HOOD.panels,puff=t=>abs(sin(t*n*PI))**.55,seam=q=>abs(sin(q*5*PI))**.4,skin=(q,t)=>hoodAt(q,t,.012+.045*puff(t)*mix(.75,1,seam(q))*sin(q*PI)**.4+.006*sag(q*9,t*7));
 return [...soft('cloth',70,48,(q,t)=>skin(1-q,t),(q,t)=>mix(.5,1.04,puff(t)*mix(.8,1,seam(q))),{closed:false}),...soft('inner',40,16,(q,t)=>hoodAt(q,t,-.008),()=>.8,{closed:false}),
 ...trim((q,out)=>hoodAt(1-q,1,out)),
 ...[-1,1].flatMap(s=>[...face(collar('brass',.052,.03,{n:18}),s>0?'x':'-x',[s*(HOOD.x+.07),HOOD.y,0]),...bolt('brass',.026,[s*(HOOD.x+.085),HOOD.y,0],s>0?'x':'-x')]),...[1,2,3].flatMap(i=>pipe('brass',Array.from({length:17},(_,k)=>hoodAt(mix(.03,.97,k/16),i/n,.02)),{r:.009,bend:.03,n:6,rings:null}))]};
/** Меховая опушка по краю свода. arc(q, out) возвращает место на краю, out отодвигает его наружу. */
const trim=(arc,R=.036)=>fluff('wool',(v,u)=>{const a=-v*TURN,[x,y,z]=arc(u,.012+cos(a)*R);return [x,y,z+sin(a)*R]},{nu:14,nv:60,long:.045,layers:8,sewn:[1,1],at:(v,u)=>[v*1,u*6]});
/** Полозья: колыбельку можно покачать. */
const rockers=()=>[-1,1].flatMap(s=>{const arc=(z,k=0)=>[s*.46,.012+.13*(z/.8)**2+k,z],n=10;return [...Array.from({length:n},(_,i)=>{const a=mix(-.82,.82,i/n),b=mix(-.82,.82,(i+1)/n);return link('wood',arc(a,.03),arc(b,.03),.03,[0,0,0],{n:8,b:.004})}).flat(),...[-.82,.82].flatMap(z=>put(collar('brass',.042,.05,{n:12}),...arc(z,.03)))]});
/** Латунные пуговицы там, где швы пересекаются. */
const buttons=N=>Array.from({length:N.lobes},(_,i)=>{const a=i*TURN/N.lobes;return put(turn(bolt('brass',.018,[0,0,0],'z'),-.3,a),...rimAt(N,a,STITCH,-.004))}).flat();
const cradle=()=>{const N={...NEST,low:.06,lobes:11,back:.46,quilt:true};return [...wall('cloth',N),...buttons(N),...lined('wool',N),...hood(),...rockers(),...put(turned('wood',[[.3,.03],[.62,.05],[.7,.09],[0,.1]],{n:40}),0,0,0)]};

// ─── Бочонок ───
const STAVES=22;
/** Половина бочки. Клёпки у входа короче. Край бочки закрыт валиком из овчины, поэтому о дерево не ударишься. */
const barrel=()=>{const h=a=>mix(.29,.17,entry(a));return [...round(i=>{const a=i*TURN/STAVES,l=h(a);return put(turn(block('wood',[.205,l,.045],[0,l/2,0],{bevel:.008,tone:1+.16*sin(i*2.4),edge:1.7}),.1),0,.01,.69)},STAVES),...[.06,.17].flatMap(y=>[...put(turned('brass',[[.7+y*.1,-.018],[.726+y*.1,-.018],[.73+y*.1,-.012],[.73+y*.1,.012],[.726+y*.1,.018],[.7+y*.1,.018]],{n:60}),0,y,0),...round(()=>bolt('brass',.01,[0,y,.728+y*.1],'z',{n:6}),STAVES/2,.14)]),...put(collar('wood',.7,.03,{n:40}),0,.03,0)]};
/** Плед свисает через край: s идёт изнутри наружу, а складки к низу глубже. */
const PLAID={from:-2.35,to:-.95},throwAt=(N,k,s,out=0)=>{const a=mix(PLAID.from,PLAID.to,k),fold=sin(k*21+1)*.018+sin(k*47)*.006;if(s<.28){const e=rimAt(N,a,200*DEG,.08),q=1-s/.28;return [e[0]*(1-q*.34),mix(e[1],PAD+.035,q)+fold*.4,e[2]*(1-q*.34)]}if(s<.68){return rimAt(N,a,mix(200,12,(s-.28)/.4)*DEG,.088+fold*.5+out)}
  const e=rimAt(N,a,12*DEG,.088+fold*.5+out),q=(s-.68)/.32,l=hypot(e[0],e[2]),r=1+(.02*q+fold*q*1.5)/l;return [e[0]*r,mix(e[1],.09+.02*sin(k*9),q),e[2]*r]};
const throwOver=N=>[...soft('plaid',64,44,(k,s)=>throwAt(N,k,s),(k,s)=>1+.24*(sin(k*21+1)*.7+sin(k*47)*.3)*smooth(.3,.9,s),{closed:false,uv:[4.2,5.6]}),...Array.from({length:34},(_,i)=>{const k=(i+.5)/34,a=throwAt(N,k,1),b=throwAt(N,k,1);return link('yarn',[b[0]*1.012,.03+.012*sin(i*5),b[2]*1.012],a,.0085,[0,0,0],{n:5,b:.002})}).flat()];
const tub=()=>{const N={...NEST,r:.63,thick:.115,back:.52,front:.31,low:.06,lobes:8};return [...barrel(),...lined('wool',N,{from:-15,long:.065}),...throwOver(N)]};

// ─── Тапок ───
/** Нос тапка: сечения от входа к кончику. Каждое задаёт середину [высота, z], половину ширины, высоту свода и глубину под серединой. size сжимает сечение к середине. */
const TOE=[[.25,-.16,.77,.56,.2],[.25,-.4,.74,.52,.2],[.25,-.63,.6,.4,.2],[.27,-.81,.41,.29,.2],[.36,-.95,.26,.2,.2],[.52,-1.01,.165,.14,.15],[.68,-.98,.1,.09,.09],[.79,-.89,.062,.057,.057],[.82,-.8,.03,.03,.03]];const toeAt=(t,w,grow=0,size=1)=>{const at=k=>{const f=max(0,Math.min(TOE.length-1,k)),i=Math.min(TOE.length-2,Math.floor(f)),x=f-i,p=[-1,0,1,2].map(d=>TOE[max(0,Math.min(TOE.length-1,i+d))]);return p[0].map((_,e)=>{const [a,b,c,d]=p.map(q=>q[e]);return .5*(2*b+(c-a)*x+(2*a-5*b+4*c-d)*x*x+(3*b-a-3*c+d)*x**3)})},k=t*(TOE.length-1),[y,z,wide,up,down]=at(k),n=at(k+.05),m=at(k-.05),dy=n[0]-m[0],dz=n[1]-m[1],l=hypot(dy,dz)||1,s=sin(w),h=((s>0?up:down)+grow)*size;return [-cos(w)*(wide+grow)*size,y+s*h*(-dz/l),z+s*h*(dy/l)]};
/** Подкладка носка закрыта со всех сторон: в глубине она сходится круглым донышком, иначе сквозь войлок виден цех, потому что изнутри войлок не рисуется. У входа подкладка снизу разрезана и прячется в бортике, поэтому не торчит сквозь овчину. В глубине она темнее, потому что солнце не считает тени от таких близких стенок. */
const lining=()=>soft('inner',48,24,(u,v)=>{const t=v*.6,down=mix(.3,PI/2,smooth(0,.25,t));return toeAt(t,mix(PI+down,-down,u),-.03,(1-smooth(.7,1,v)**2)**.5)},(u,v)=>mix(.6,.16,smooth(.3,.75,v)),{closed:false});
const toe=()=>[...soft('felt',56,60,(u,t)=>toeAt(t,u*TURN,.012*sag(u*9,t*8)),(u,t)=>mix(.62,1.05,smooth(-.6,.7,sin(u*TURN)))*mix(1,.85,t),{uv:[7,6]}),...lining(),
 ...trim((q,out)=>toeAt(0,(1-q)*PI,out),.04),...put(pompom('fluff',.075),0,.81,-.74),
 // Стежки вокруг носа.
 ...Array.from({length:17},(_,i)=>{const w=mix(.1,.9,i/16)*PI,a=toeAt(.2,w-.045,.014),b=toeAt(.2,w+.045,.014);return link('yarn',a,b,.008,[0,0,0],{n:5,b:.002})}).flat()];
/** Подошва из толстой кожи. */
const sole=()=>{const n=56,at=a=>{const s=sin(a),c=cos(a);return c>0?[s*.79,c*.8]:[s*.79*(1-.12*c*c),c*.93]},outline=Array.from({length:n},(_,i)=>at(-i/n*TURN));return [...put(sheet('belt',outline.map(([x,z])=>[x,-z]).reverse(),.05),0,.002,0),...Array.from({length:44},(_,i)=>{const p=[i/44,(i+.55)/44].map(k=>at(k*TURN)).map(([x,z])=>[x*.965,.055,z*.965]);return link('yarn',p[0],p[1],.007,[0,0,0],{n:5,b:.002})}).flat()]};
const slipper=()=>{const N={...NEST,back:.36,front:.33,thick:.135,low:.04,lobes:0};return [...sole(),...wall('felt',N,()=>0,[14,3]),...lined('wool',N,{from:62}),...toe(),...put(turn([...face(sheet('patch',[[-.1,-.085],[.1,-.085],[.1,.085],[-.1,.085]],.012),'z')],0,.62,.0),...rimAt(N,.62,8*DEG,.004)),...[[-.1,-.085,.1,-.085],[.1,-.085,.1,.085],[.1,.085,-.1,.085],[-.1,.085,-.1,-.085]].flatMap(([a,b,c,d])=>[0,1,2].flatMap(i=>{const f=k=>[mix(a,c,k)*.86,mix(b,d,k)*.86,.012],p=turn(link('yarn',f((i+.2)/3),f((i+.75)/3),.0065,[0,0,0],{n:5,b:.002}),0,.62);return put(p,...rimAt(N,.62,8*DEG,.004))}))]};

// ─── Сборка ───
/** У пола темнее. */
const dusk=(x,y)=>.62+.38*smooth(0,.2,y);
const bed=(parts,paints)=>item(parts,dusk,{dial,belt:velvet('#3d2114',{roughness:.65,sheen:.1}),yarn:velvet('#c9ab78'),wool:fleece('#c0a585'),...paints});
/** Имена лежанок перечислены в outfits.js. */
export const BEDS={catbedNest:bed(nest,{cloth:corduroy('#8a2030')}),catbedCradle:bed(cradle,{cloth:velvet('#124c57'),inner:velvet('#8a6a42')}),
 catbedBarrel:bed(tub,{wool:fleece('#a88a68'),plaid:plaid('#7d1620','#24100f','#d09a35')}),catbedSlipper:bed(slipper,{felt:felt('#4d6428'),inner:velvet('#8a6a42'),fluff:fleece('#a82c1c'),patch:velvet('#a5620f')})};
