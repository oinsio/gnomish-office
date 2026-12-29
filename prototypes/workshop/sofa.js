// Диван и кресла для гномов: кожа, вельвет и бархат на стальной раме с латунью. Лицо смотрит на зрителя, по Z.
// Гном сидит, вытянув ноги на сиденье. Спина у него начинается на глубине -.3, а подошвы достают до .75, поэтому сиденье глубокое, а у кресла есть подставка для ног.
import {block,bolt,collar,face,gear,item,link,put,turn,turned} from './metal.js';
import {boxed,cord,corduroy,edge,mix,pad,pillow,plaid,sag,smooth,soft,velvet} from './soft.js';

const {PI,sin,cos,abs,exp,max,min,hypot,acos,atan2}=Math,BOTH=[-1,1];
/** Верх подушки сиденья. Гном проминает её, поэтому в catalog.js поле top чуть меньше. */
const SEAT=.49;
/** Болт, который смотрит вдоль нормали n. */
const stud=(paint,r,at,[x,y,z],o)=>put(turn(bolt(paint,r,[0,0,0],'y',o),acos(max(-1,min(1,y))),atan2(x,z)),...at);

// ─── Спинка вместе с подлокотниками ───
/** Лента идёт буквой П: от переднего края левого подлокотника назад, вдоль спинки и вперёд справа. x — половина ширины сиденья, r — скругление углов, front и back — глубина.
    high(k, z, x) — высота, k равно 1 у спинки и 0 у подлокотника. Третьим числом приходит x, если верх спинки не прямой. lean — насколько спинка откинута, roll — радиус валика сверху. */
const shell=({x,front,back,r,high,lean=.3,roll=.13,low=.34,foot=.15})=>{const side=front-back-r,arc=PI/2*r,rear=2*(x-r),long=2*(side+arc)+rear;
 const track=l=>{if(l<side)return [-x,front-l,-1,0];l-=side;if(l<arc){const a=l/r;return [-x+r-r*cos(a),back+r-r*sin(a),-cos(a),-sin(a)]}l-=arc;if(l<rear)return [-x+r+l,back,0,-1];l-=rear;if(l<arc){const a=l/r;return [x-r+r*sin(a),back+r-r*cos(a),sin(a),-cos(a)]}return [x,back+r+(l-arc),1,0]};
 /** Точка сечения: s идёт от подушки вверх по внутренней стороне (до 1), через валик (до 2) и вниз по наружной (до 3). Возвращает вынос наружу, высоту и нормаль. */
 const cut=(l,s)=>{const [x,z,,nz]=track(l),k=nz*nz,h=high(k,z,x),tilt=mix(.06,lean,k),up=h-roll-low,o=tilt*up+roll,n=hypot(1,tilt);if(s<1)return [tilt*up*s,low+up*s,-1/n,tilt/n];if(s<2){const a=mix(PI,-PI*.3,s-1);return [o+cos(a)*roll,h-roll+sin(a)*roll,cos(a),sin(a)]}const a=-PI*.3,f=s-2;return [mix(o+cos(a)*roll,o+roll*.42,smooth(0,.35,f)),mix(h-roll+sin(a)*roll,foot,f),1,0]};
 /** Точка поверхности, отодвинутая наружу на out, и нормаль в ней. */
 const at=(l,s,out=0)=>{const [px,pz,nx,nz]=track(l),[o,y,no,ny]=cut(l,s),q=o+no*out;return [px+nx*q,y+ny*out,pz+nz*q]},normal=(l,s)=>{const [,,nx,nz]=track(l),[,,no,ny]=cut(l,s);return [nx*no,ny,nz*no]};
 return {long,at,normal,cut,track}};
/** Обивка ленты. puff(l, s) говорит, насколько ткань пухлая, deep — глубина швов. */
const upholster=(paint,S,{nu,rows,puff,deep=.035,uv,flip,tone=()=>1})=>{const nv=rows.reduce((a,b)=>a+b),place=v=>{let j=v*nv,from=0;for(const n of rows){if(j<=n+1e-6)return from+j/n;j-=n;from++}return from};
 return soft(paint,nu,nv,(u,v)=>{const l=u*S.long,s=place(v),end=smooth(0,.05,min(l,S.long-l));return S.at(l,s,end*(.008*sag(l*3,s*2)-deep*(1-puff(l,s))))},(u,v)=>{const l=u*S.long,s=place(v);return mix(.42,1.05,puff(l,s)**.8)*mix(.5,1,smooth(0,.45,s))*mix(1,.62,smooth(2,3,s))*tone(l,s)},{closed:false,uv,flip:flip&&((u,v)=>flip(u*S.long,place(v)))})};
/** Торец подлокотника: мягкая накладка по контуру, вокруг гвоздики, посередине валика шестерёнка. */
const scrolls=(paint,S,{roll,ribs})=>[[0,-1],[S.long,1]].flatMap(([l,s])=>{const ring=t=>{const q=t*3.3;if(q<=3)return S.at(l,q);const a=S.at(l,3),b=S.at(l,0),k=(q-3)/.3;return a.map((v,i)=>mix(v,b[i],k))},[ox,oy]=S.cut(l,1.5),mid=[s*(abs(S.track(l)[0])+.1),.5,S.track(l)[1]],drum=[s*(abs(S.track(l)[0])+ox),S.at(l,1.5)[1]-roll,S.track(l)[1]];
 const panel=soft(paint,56,6,(u,v)=>{const p=ring(s<0?u:1-u),k=v**1.3;return [mix(p[0],mix(mid[0],drum[0],smooth(.45,.8,p[1])),k),mix(p[1],min(max(p[1],mid[1]-.2),drum[1]),k),p[2]+.03*(1-(1-v)**2.5)]},(u,v)=>mix(.55,1,smooth(0,.3,v)));return [...(ribs?boxed(panel,ribs):panel),...Array.from({length:17},(_,i)=>{const p=ring(mix(.16,.86,i/16)),c=[mix(p[0],drum[0],.1),mix(p[1],oy*.7,.03)];return bolt('brass',.0125,[c[0],c[1],p[2]+.012],'z',{n:8})}).flat(),...put(gear('brass',roll*.72,{teeth:11,depth:.026}),drum[0],drum[1],drum[2]+.045)]});
/** Плед, перекинутый через ленту: занимает по длине от a до b, s идёт от from до to. */
const draped=(S,{a,b,from,to,puffy=.03})=>{const at=(k,t)=>{const s=mix(from,to,t),fold=sin(k*17+1)*.012+sin(k*41)*.005,[,y]=S.cut(mix(a,b,k),s);return S.at(mix(a,b,k)+.03*sin(t*4+k*2),s,puffy+fold*(s>2?1+2*(s-2):.6)+(y<.3?.01:0))};return [...soft('plaid',44,52,at,(k,t)=>1+.22*sin(k*17+1)*smooth(.5,1,t),{closed:false,uv:[3,5.2]}),...[0,1].flatMap(t=>Array.from({length:26},(_,i)=>{const k=(i+.5)/26,p=at(k,t),q=at(k,t?.97:.03);return link('yarn',p,p.map((v,e)=>v+(v-q[e])*1.1+(e===1?-.012:0)),.0075,[0,0,0],{n:5,b:.002})}).flat())]};

// ─── Рама ───
/** Латунная ножка с шаром. */
const foot=(x,z)=>put(turned('brass',[[.03,0],[.052,.012],[.058,.04],[.048,.07],[.03,.082],[.03,.1],[.066,.108],[.07,.125],[.066,.14],[0,.14]],{n:18}),x,0,z);
/** Балка вдоль X или Z с болтами и латунными углами по концам. */
const rail=(l,x,y,z,yaw,bolts=5)=>put(turn([...block('steel',[l,.12,.07],[0,0,0],{bevel:.01}),...BOTH.flatMap(s=>[...block('brass',[.15,.145,.09],[s*(l/2-.075),0,.004],{bevel:.012}),...[-.036,.036].flatMap(q=>bolt('brass',.013,[s*(l/2-.075)+q,0,.049],'z'))]),...Array.from({length:bolts},(_,i)=>bolt('brass',.012,[mix(-l/2+.24,l/2-.24,(i+.5)/bolts),.034,.035],'z',{n:6})).flat()],0,yaw),x,y,z);
/** Янтарная трубка между латунными кольцами: сиденье с подогревом. */
const heater=(l,x,y,z)=>put([...face(collar('warm',.021,l,{n:12,b:.002}),'x'),...BOTH.flatMap(s=>[...face(collar('brass',.037,.05,{n:14}),'x',[s*l/2,0,0]),...face(collar('copper',.028,.1,{n:12}),'x',[s*(l/2+.06),0,0])]),...[-.17,.17].flatMap(q=>face(collar('brass',.028,.018,{n:12,b:.004}),'x',[q*l,0,0]))],x,y,z);

// ─── Диван ───
/** Кожаный диван на двоих. Обивка простёгана ромбами, на пересечениях швов сидят латунные пуговицы. */
const couch=()=>{const front=.7,S=shell({x:1.2,front,back:-.34,r:.2,roll:.15,lean:.3,high:k=>mix(.86,1.02,smooth(0,1,k))}),CELLS=14,A=S.long/CELLS,ROWS=3,END=1+1/2.6,wave=(l,s)=>{const t=min(s,END)/END*ROWS;return [l/A+t,l/A-t]},fade=s=>smooth(END+.12,END-.12,s);
 const puff=(l,s)=>{const [p,q]=wave(l,s),line=min(abs(sin(p*PI)),abs(sin(q*PI)))**.55,near=hypot((p-Math.round(p)),(q-Math.round(q)));return mix(1,line*(1-.9*exp(-((near/.13)**2))),fade(s))};
 const buttons=[];for(let i=0;i<=CELLS*2;i++)for(let j=0;j<=ROWS*2;j++){if((i+j)%2)continue;const s=j/2/ROWS*END;if(s<.3||s>END-.05||i<1||i>CELLS*2-1)continue;const l=i/2*A;buttons.push(...stud('brass',.017,S.at(l,s,-.031),S.normal(l,s)))}
 const cushion=s=>{const w=1.17,d=1.1,at=[s*.595,SEAT-.085,.17];return [...put(pad('leather',[w,.17,d],{r:.09,crown:.022}),...at),...BOTH.flatMap(q=>put(cord('piping',t=>{const [x,z,nx,nz]=edge(w-.02,d-.02,.08)(t);return [x,q*.066,z,nx,nz]},{r:.009}),...at))]};
 return [...upholster('leather',S,{nu:CELLS*8,rows:[Math.round(ROWS*8/END),5,3],puff,flip:(l,s)=>{const [p,q]=wave(l,s);return abs(sin(q*PI))<abs(sin(p*PI))}}),...buttons,...scrolls('leather',S,{roll:.15}),...BOTH.flatMap(cushion),
  // Передняя планка под подушками и рама.
  ...block('leather',[2.4,.15,1.0],[0,.27,.19],{bevel:.03,edge:1.2,tone:.8}),...rail(2.9,0,.205,front-.01,0,0),...heater(.9,0,.205,front+.04),...[-.95,.95].flatMap(x=>put(gear('brass',.085,{teeth:12,depth:.03}),x,.205,front+.05)),...rail(1.1,-1.42,.205,.16,-PI/2,3),...rail(1.1,1.42,.205,.16,PI/2,3),...block('steel',[2.3,.12,.07],[0,.205,-.56]),...[[-1.38,front-.06],[1.38,front-.06],[-1.3,-.56],[1.3,-.56],[0,front-.08]].flatMap(([x,z])=>foot(x,z)),
  // Подушки и плед.
  ...put(turn(pillow('gold',.46,.42,.2,{piping:'piping',uv:[2,2]}),-.42,.5,.1),-.98,.7,-.13),...put(turn(pillow('wine',.44,.4,.2,{piping:'yarn',uv:[2,2]}),-.42,-.5,-.12),.99,.69,-.13),...draped(S,{a:S.long-.68,b:S.long-.16,from:.35,to:2.75})]};

// ─── Кресло ───
/** Круглое кресло из пухлых долек. Впереди на складной латунной руке держится подставка для ног. */
const armchair=()=>{const S=shell({x:.62,front:.4,back:-.34,r:.5,roll:.14,lean:.34,low:.2,high:k=>mix(.8,1.06,smooth(.05,.95,k))}),LOBES=11,puff=(l,s)=>mix(1,abs(sin(l/S.long*LOBES*PI))**.55,smooth(2.6,1.9,s)),w=1.2,d=.92,at=[0,SEAT-.09,.05];
 return [...upholster('cloth',S,{nu:LOBES*9,rows:[8,10,4],puff,deep:.045,uv:[26,1]}),...scrolls('cloth',S,{roll:.14,ribs:6.5}),...put(boxed(pad('cloth',[w,.19,d],{r:.3,crown:.035}),6.5),...at),...BOTH.flatMap(q=>put(cord('piping',t=>{const [x,z,nx,nz]=edge(w-.02,d-.02,.29)(t);return [x,q*.074,z,nx,nz]},{r:.009}),...at)),
  ...skirt(.7,.55),
  // Подставка для ног.
  ...put(boxed(pad('cloth',[.76,.15,.4],{r:.12,crown:.03}),6.5),0,.385,.735),...put(cord('piping',t=>{const [x,z,nx,nz]=edge(.74,.38,.11)(t);return [x,-.052,z,nx,nz]},{r:.009}),0,.385,.735),...block('steel',[.6,.03,.28],[0,.3,.735],{bevel:.006}),
  ...BOTH.flatMap(s=>[...link('brass',[s*.2,.2,.42],[s*.2,.13,.62],.017),...link('brass',[s*.2,.13,.62],[s*.2,.29,.745],.017),...face(collar('brass',.032,.05,{n:14}),'x',[s*.2,.13,.62]),...bolt('brass',.018,[s*.226,.13,.62],s>0?'x':'-x'),...face(collar('brass',.028,.05,{n:14}),'x',[s*.2,.285,.745])]),...put(turn(gear('brass',.075,{teeth:11,depth:.03}),0,PI/2),0,.17,.5),...face(collar('steel',.012,.42,{n:8}),'x',[0,.13,.62]),
  ...put(turn(pillow('gold',.4,.36,.17,{piping:'yarn',uv:[2,2]}),-.5,.55,.1),-.42,.68,-.1)]};
/** Круглая рама кресла: стальной обод, латунное кольцо и ножки. */
const skirt=(x,z)=>{const at=a=>[sin(a)*x*1.02,-.1+cos(a)*z];return [...put(sized(turned('steel',[[0,.13],[.93,.13],[.96,.145],[.96,.25],[0,.25]],{n:44}),x,1,z),0,0,-.1),...put(sized(turned('brass',[[.95,.165],[1.0,.17],[1.02,.18],[1.02,.215],[1.0,.225],[.95,.23]],{n:44}),x,1,z),0,0,-.1),...Array.from({length:22},(_,i)=>{const a=i*PI/11,[px,pz]=at(a);return stud('brass',.012,[px,.198,pz],[sin(a),0,cos(a)],{n:6})}).flat(),...[2.5,-2.5].flatMap(a=>foot(sin(a)*x*.85,-.1+cos(a)*z*.85)),...BOTH.flatMap(s=>foot(s*.79,.28))]};
const sized=(part,x,y,z)=>(part.forEach(([,g])=>g.scale(x,y,z)),part);

// ─── Кресла судьи и арбитра ───
/** Планка под подушкой, рама и ножки: у судьи и арбитра они одинаковые. */
const chassis=paint=>[...block(paint,[1.2,.15,.86],[0,.27,.08],{bevel:.03,edge:1.2,tone:.8}),...rail(1.62,0,.205,.51,0,0),...heater(.34,0,.205,.56),...rail(.95,-.79,.205,.05,-PI/2,2),...rail(.95,.79,.205,.05,PI/2,2),...block('steel',[1.1,.12,.07],[0,.205,-.56]),...[[-.7,.46],[.7,.46],[-.66,-.52],[.66,-.52]].flatMap(([x,z])=>foot(x,z))];
/** Высокое кресло с ушами. Спинка простёгана ромбами, сверху латунный гребень с весами. */
const judge=()=>{const S=shell({x:.6,front:.52,back:-.36,r:.2,roll:.095,lean:.33,high:(k,z)=>mix(.8,mix(1.34,1.42,k),smooth(.2,-.12,z))}),w=1.17,d=.98,at=[0,SEAT-.085,.09],T=atan2(.33,1),CELLS=14,A=S.long/CELLS,ROWS=4,wave=(l,s)=>[l/A+s*ROWS,l/A-s*ROWS];
 const back=(l,s)=>smooth(.78,.6,abs(l-S.long/2))*smooth(1.3,1.1,s),puff=(l,s)=>{const [p,q]=wave(l,s),near=hypot(p-Math.round(p),q-Math.round(q));return mix(1,min(abs(sin(p*PI)),abs(sin(q*PI)))**.55*(1-.9*exp(-((near/.13)**2))),back(l,s))},buttons=[];
 for(let i=0;i<=CELLS*2;i++)for(let j=1;j<=ROWS*2+1;j++){const l=i/2*A,s=j/2/ROWS;if((i+j)%2===0&&back(l,s)>.8)buttons.push(...stud('brass',.016,S.at(l,s,-.031),S.normal(l,s)))}
 return [...upholster('leather',S,{nu:CELLS*8,rows:[ROWS*8,8,4],puff,flip:(l,s)=>{const [p,q]=wave(l,s);return abs(sin(q*PI))<abs(sin(p*PI))}}),...buttons,...scrolls('leather',S,{roll:.095}),
  ...put(pad('leather',[w,.17,d],{r:.09,crown:.025}),...at),...BOTH.flatMap(q=>put(cord('piping',t=>{const [x,z,nx,nz]=edge(w-.02,d-.02,.08)(t);return [x,q*.066,z,nx,nz]},{r:.009}),...at)),...chassis('leather'),
  // Гвоздики вдоль валика и гребень с весами.
  ...Array.from({length:39},(_,i)=>{const l=mix(.12,S.long-.12,i/38);return stud('brass',.011,S.at(l,2.0,.002),S.normal(l,2),{n:6})}).flat(),...put(turn(crest(),-T*.6),0,1.425,-.775)]};
/** Весы: судья взвешивает, хороша ли работа. */
const crest=()=>[...block('brass',[.44,.05,.05],[0,0,0],{bevel:.012}),...BOTH.flatMap(s=>bolt('brass',.014,[s*.18,0,.026],'z')),...turned('brass',[[.03,.02],[.045,.03],[.045,.045],[.02,.06],[.016,.16],[.03,.175],[.03,.19],[.012,.205],[0,.215]],{n:14}),...link('brass',[-.17,.165,0],[.17,.165,0],.01),...BOTH.flatMap(s=>[...[-1,0,1].flatMap(k=>link('iron',[s*.165,.16,0],[s*.165+k*.045,.075,k?0:.045],.0035,[0,0,0],{n:4,b:.001})),...put(turned('brass',[[0,-.022],[.03,-.016],[.052,0],[.056,.004],[.048,.004],[0,-.008]],{n:16}),s*.165,.072,0)])];

/** Кресло для чтения: спинка полукруглая, как ракушка, и собрана из узких пухлых долек. Наверху латунная раскрытая книга, а на подлокотнике гном оставил свою. */
const arbiter=()=>{const S=shell({x:.6,front:.52,back:-.36,r:.4,roll:.11,lean:.33,high:(k,z,x)=>mix(.78,mix(1.0,1.44,Math.sqrt(max(0,1-(x/.63)**2))),smooth(.24,-.2,z))}),LOBES=17,w=1.17,d=.98,at=[0,SEAT-.085,.09],puff=(l,s)=>mix(1,abs(sin(l/S.long*LOBES*PI))**.5,smooth(2.2,1.7,s)),[,top,behind]=S.at(S.long/2,1.45),[side,arm,ahead]=S.at(.3,1.5);
 return [...upholster('cloth',S,{nu:LOBES*8,rows:[10,8,4],puff,deep:.04}),...scrolls('cloth',S,{roll:.11}),...put(pad('cloth',[w,.17,d],{r:.16,crown:.03}),...at),...BOTH.flatMap(q=>put(cord('yarn',t=>{const [x,z,nx,nz]=edge(w-.02,d-.02,.15)(t);return [x,q*.066,z,nx,nz]},{r:.01}),...at)),...chassis('cloth'),
  ...Array.from({length:43},(_,i)=>{const l=mix(.1,S.long-.1,i/42);return stud('brass',.0115,S.at(l,2.0,.002),S.normal(l,2),{n:6})}).flat(),
  ...put(turn(pillow('gold',.42,.36,.17,{piping:'yarn',uv:[2,2]}),-.46,-.5,-.1),.41,.68,-.1),...put([...block('brass',[.34,.045,.05],[0,0,0],{bevel:.012}),...BOTH.flatMap(s=>bolt('brass',.013,[s*.13,0,.026],'z')),...put(turn(openBook('brass','paper',.17,.15),PI/2-.3),0,.105,0)],0,top+.02,behind),...put(turn(turn(openBook('wine','paper',.19,.26,.62),PI),0,.12),side+.05,arm+.075,ahead)]};
/** Раскрытая книга, лежит страницами вверх. w и h: ширина и высота одной страницы, spread: насколько приподняты края. */
const openBook=(cover,page,w,h,spread=.24)=>BOTH.flatMap(s=>turn([...block(cover,[w+.012,.014,h+.02],[s*w/2,0,0],{bevel:.004,edge:1.5}),...block(page,[w-.012,.024,h-.01],[s*(w/2-.004),.018,0],{bevel:.007,edge:1.25,tone:1.5})],0,0,s*spread));

// ─── Сборка ───
/** У пола и под сиденьем темнее. */
const dusk=(x,y)=>.6+.4*smooth(0,.3,y);
const FABRICS={piping:velvet('#2c150c',{roughness:.7,sheen:.1}),yarn:velvet('#c9ab78'),gold:corduroy('#a8741f'),wine:velvet('#6d1a2c'),plaid:plaid('#1d4a4a','#0f2526','#d09a35')};
const leather=color=>velvet(color,{roughness:.5,sheen:.12});
export const SOFAS={couch:item(couch,dusk,{...FABRICS,leather:leather('#6b2f14')}),seat:item(armchair,dusk,{...FABRICS,cloth:corduroy('#1c5a5c')}),judgeseat:item(judge,dusk,{...FABRICS,leather:leather('#4a1420')}),arbiterseat:item(arbiter,dusk,{...FABRICS,cloth:velvet('#17305f')})};
