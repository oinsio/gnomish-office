// Сменные предметы для верстаков по рисункам Gnomish Factory. Каждый стоит на своём основании в начале координат и лицом к зрителю, по Z.
// Какой предмет на каком верстаке стоит, говорит список OUTFITS в outfits.js.
import {block,bolt,canvas,collar,face,gear,hose,item,link,picture,pipe,pool,put,turn,turned} from './metal.js';
import {BOTH,handle,pencil,scroll,wrench} from './bench.js';

/** Шарнир, ось которого смотрит по Z. */
const joint=(r,w,[x,y,z])=>[...face(collar('brass',r,w,{n:14}),'z',[x,y,z]),...BOTH.flatMap(s=>[...face(collar('steel',r*.62,.006,{n:12,b:.002}),'z',[x,y,z+s*(w/2+.002)]),...bolt('brass',r*.36,[x,y,z+s*(w/2+.005)],s>0?'z':'-z')])];
/** Рычаг из двух стержней между шарнирами. */
const arm=(a,b,r=.011,gap=.02)=>[...BOTH.flatMap(s=>link('brass',a,b,r,[0,0,s*gap],{n:8,b:.003})),...[.3,.72].flatMap(t=>block('bronze',[.03,.022,gap*2+.03],a.map((v,i)=>v+(b[i]-v)*t),{bevel:.004}))];
/** Лампа на складной руке. Рука тянется влево, а поворачивает её расстановка. */
const lamp=()=>{const a=[0,.075,0],b=[.085,.34,0],c=[-.07,.56,0],head=[-.2,.5,0],shade=[...turned('brass',[[.152,-.004],[.16,0],[.16,.01],[.148,.022],[.136,.056],[.108,.09],[.064,.112],[.05,.116],[.05,.15],[.058,.153],[.058,.168],[.04,.173],[.04,.2],[.028,.208],[0,.208]],{n:24}),...turned('warm',[[0,.098],[.06,.096],[.104,.078],[.13,.048],[.152,-.004]],{n:24,tone:.55,edge:1}),...put(turned('warm',[[0,-.036],[.03,-.024],[.042,0],[.034,.028],[.02,.05],[.02,.08]],{n:12,tone:1.5,edge:1}),0,.018,0),...Array.from({length:8},(_,i)=>{const w=(i+.5)*Math.PI/4;return bolt('brass',.007,[Math.cos(w)*.05,.133,Math.sin(w)*.05],'y',{n:6})}).flat()];
 return [...turned('brass',[[.09,0],[.094,.006],[.094,.02],[.084,.03],[.05,.034],[.044,.04],[.044,.055],[0,.055]],{n:20}),...[0,1,2,3].flatMap(i=>{const w=(i+.5)*Math.PI/2;return bolt('brass',.01,[Math.cos(w)*.07,.031,Math.sin(w)*.07])}),
 ...joint(.034,.07,a),...arm(a,b),...joint(.036,.074,b),...arm(b,c),...joint(.034,.07,c),...link('brass',c,[-.165,.6,0],.014),...put(turn(shade,0,0,-.72),...head),...put(pool(.27),-.42,.014,0),
 ...hose([[.09,.36,-.045],[.15,.45,-.04],[.05,.62,-.04],[-.05,.66,-.03],[-.12,.72,0],[-.118,.69,0]],{r:.008,rib:.018,n:5})]};
/** Янтарный фонарь с двумя кристаллами. */
const lantern=()=>{const r=.062;return [...turned('brass',[[.082,0],[.086,.005],[.086,.02],[.074,.032],[.07,.036],[.07,.05],[0,.05]],{n:16}),...put(turned('warmGlass',[[r,0],[r,.15]],{n:14}),0,.05,0),...[0,1,2,3].flatMap(i=>{const w=(i+.5)*Math.PI/2,x=Math.cos(w)*.07,z=Math.sin(w)*.07;return [...put(collar('brass',.009,.16,{n:6,b:.002}),x,.125,z),...bolt('brass',.009,[x*1.1,.027,z*1.1])]}),
 ...[.092,.156].flatMap(y=>put(turned('warm',[[0,-.036],[.034,0],[0,.036]],{n:4,edge:1,tone:3}),0,y,0)),...put(turned('brass',[[0,0],[.08,0],[.086,.005],[.086,.018],[.07,.028],[.045,.044],[.045,.056],[.03,.064],[0,.064]],{n:16}),0,.2,0),...pipe('brass',[[-.045,.246,0],[-.045,.315,0],[.045,.315,0],[.045,.246,0]],{r:.007,bend:.035,n:6,rings:null})]};
// ─── Экран ───
/** Строки на экране: голубые на тёмном, углы стекла скруглены. */
const code=picture(256,208,x=>{x.fillStyle='#06303f';x.beginPath();x.roundRect(4,4,248,200,34);x.fill();x.save();x.clip();const g=x.createRadialGradient(128,96,20,128,104,170);g.addColorStop(0,'#0f5a6e');g.addColorStop(1,'#031820');x.fillStyle=g;x.fillRect(0,0,256,208);x.restore();x.fillStyle='#4fe9ff';for(const [a,b,w] of [[36,42,150],[36,72,104],[36,102,58],[36,136,46]])x.fillRect(a,b,w,13);for(const a of [104,136,168])x.fillRect(a,136,13,13)},{glow:1.1,roughness:.25});
const screen=()=>{const y=.285,z=-.05,key=(i,j)=>block('paper',[.024,.012,.02],[-.115+i*.0329,.0905-j*.0072,.092+j*.031],{bevel:.004,tone:.8,edge:1.5});return [
 // Клавиатура с наклоном к зрителю.
 ...block('brass',[.36,.07,.3],[0,.035,.03],{bevel:.01}),...put(turn(block('steel',[.29,.02,.11],[0,0,0],{tone:.5,bevel:.004}),.22),0,.072,.12),...[0,1,2].flatMap(j=>[0,1,2,3,4,5,6,7].flatMap(i=>key(i,j))),...BOTH.flatMap(s=>bolt('brass',.012,[s*.162,.036,.18],'z')),...bolt('red',.011,[.0,.036,.18],'z'),
 // Корпус: рамка вокруг стекла, сверху и по бокам заклёпки.
 ...block('steel',[.12,.04,.12],[0,.085,z],{tone:.6}),...block('brass',[.34,.29,.17],[0,y,z],{bevel:.016}),...block('steel',[.24,.2,.06],[0,y,z-.095],{bevel:.012}),...[[0,.122,.32,.036],[0,-.122,.32,.036]].flatMap(([a,b,w,h])=>block('brass',[w,h,.03],[a,y+b,z+.092],{bevel:.008})),...BOTH.flatMap(s=>block('brass',[.036,.28,.03],[s*.142,y,z+.092],{bevel:.008})),...BOTH.flatMap(s=>BOTH.flatMap(q=>bolt('brass',.011,[s*.142,y+q*.122,z+.107],'z'))),
 ...put(face(canvas('code',.256,.216),'z'),0,y,z+.091),...[-.06,-.03,0,.03,.06].flatMap(q=>block('steel',[.16,.012,.008],[0,y+q,z-.128],{tone:.15,edge:1})),
 // Слева вентили, справа коробка, как у экрана на рисунке.
 ...[.06,-.07].flatMap(q=>[...face(collar('brass',.034,.03,{n:14}),'-x',[-.182,y+q,z]),...face(collar('steel',.02,.012,{n:12}),'-x',[-.2,y+q,z]),...bolt('brass',.01,[-.206,y+q,z],'-x')]),...block('brass',[.034,.17,.09],[.184,y,z],{bevel:.008}),...BOTH.flatMap(q=>bolt('brass',.011,[.201,y+q*.055,z],'x')),
 ...hose([[-.18,y-.08,z-.04],[-.23,y-.12,z-.05],[-.22,.06,z-.06],[-.15,.03,z-.05]],{r:.011,rib:.02,n:6}),...block('brass',[.12,.03,.1],[0,y+.155,z],{bevel:.008}),...face(collar('steel',.016,.14,{n:8}),'x',[0,y+.18,z])]};
// ─── Стаканы ───
const cup=(r,h)=>[...turned('brass',[[r*1.04,0],[r*1.1,.005],[r*1.1,.018],[r*1.02,.023],[r*.98,.026],[r*1.06,h-.024],[r*1.16,h-.02],[r*1.16,h-.004],[r*1.1,h],[r*.99,h],[r*.94,h*.6],[0,h*.6]],{n:18}),...Array.from({length:8},(_,i)=>{const a=(i+.5)*Math.PI/4;return turn(face(turned('brass',[[.006,0],[.004,.004],[0,.005]],{n:6,tone:1.3}),'z',[0,h-.036,r*1.055]),0,a)}).flat()];
/** Ставит предмет в стакан: lean наклоняет его к краю, side говорит, к какому. */
const lean=(part,side,tilt,out,y)=>put(turn(turn(part,tilt),0,side),Math.sin(side)*out,y,Math.cos(side)*out);
/** Гаечный ключ стоит рожком вверх. */
const upright=l=>turn(wrench(l),Math.PI/2,0,Math.PI/2);
const rodTool=(l,tip)=>[...put(collar('iron',.009,l,{n:6,b:.002}),0,l/2,0),...put(collar('iron',tip,.05,{n:8,b:.006}),0,l,0)];
const tools=()=>[...cup(.07,.17),...lean(upright(.22),-1.1,.2,.03,.21),...lean(handle('red',.12),1.2,.24,.04,.2),...lean(handle('rubber',.1),2.6,.2,.035,.2),...lean(rodTool(.26,.015),-.1,-.12,-.02,.08),...lean(rodTool(.2,.019),.5,.16,.03,.08)];
const pens=()=>[...cup(.066,.15),...lean(pencil('red'),.7,.2,.03,.04),...lean(pencil('brass'),-1,.22,.032,.05),...lean(pencil('cyanPaint'),2.4,.18,.03,.055),...lean(rodTool(.2,.012),3.6,.16,.03,.05),...put(turn(scroll(.026,.3),-.1,0,-.09),-.012,.055,-.02),...put(cup(.04,.1),.115,0,.035),...put(lean(pencil('wood'),.4,.16,.014,.02),.115,0,.035),...put(lean(rodTool(.13,.011),-1.4,.2,.014,.03),.115,0,.035)];
/** Кружка с чаем и шестерёнкой. */
export const mug=()=>[...turned('copper',[[.05,0],[.054,.004],[.054,.1],[.057,.104],[.057,.114],[.05,.114],[.047,.095],[0,.095]],{n:18}),...turned('wood',[[.048,.098],[0,.098]],{n:18,tone:.45}),...put(collar('brass',.058,.014,{n:18,b:.004}),0,.014,0),...pipe('brass',[[.05,.088,0],[.1,.088,0],[.1,.03,0],[.05,.03,0]],{r:.009,bend:.03,n:6,rings:null}),...put(gear('brass',.03,{teeth:9,depth:.01,spokes:0}),0,.055,.055)];
// ─── Паяльная установка ───
/** Стойка с головой: сверху линза, под ней паяльник. Голова тянется влево и смотрит вниз. */
const solder=()=>{const top=.52,h=[-.17,.5,0],headAt=.5,head=[...face(collar('brass',.056,.11,{n:16}),'-x',[0,0,0]),...face(collar('steel',.048,.06,{n:16}),'-x',[-.08,0,0]),...face(collar('brass',.056,.022,{n:16}),'-x',[-.115,0,0]),...face(turned('cyan',[[.04,0],[.03,.012],[0,.018]],{n:14,edge:1}),'-x',[-.125,0,0]),...Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return bolt('brass',.007,[.03,Math.cos(a)*.056,Math.sin(a)*.056],'y',{n:6})}).flat(),...face(collar('steel',.03,.02),'x',[.064,0,0])];
 return [...block('brass',[.25,.04,.2],[.02,.02,0],{bevel:.01}),...BOTH.flatMap(a=>BOTH.flatMap(b=>bolt('brass',.012,[.02+a*.098,.04,b*.075]))),...put(collar('steel',.062,.07,{n:18}),0,.075,0),...put(collar('brass',.072,.02,{n:18}),0,.05,0),...put(collar('brass',.072,.02,{n:18}),0,.11,0),
 ...block('brass',[.13,.13,.13],[0,.185,0],{bevel:.012}),...BOTH.flatMap(s=>[...BOTH.flatMap(q=>bolt('brass',.011,[s*.04,.185+q*.04,.065],'z')),...bolt('steel',.02,[0,.185,s*.065],s>0?'z':'-z')]),...put(turn(gear('brass',.075,{teeth:11,depth:.022}),0,Math.PI/2),.085,.185,0),
 ...put(collar('brass',.032,top-.24,{n:14}),0,(.25+top)/2,0),...[.28,.4,top-.01].flatMap(y=>put(collar('bronze',.041,.024,{n:14}),0,y,0)),...joint(.036,.08,[0,top+.03,0]),...arm([0,top+.03,0],[-.1,top+.075,0],.012,.02),...joint(.028,.07,[-.1,top+.075,0]),
 ...put(turn(head,0,0,.55),-.15,top+.02,0),
 // Паяльник под линзой и огонёк на жале.
 ...put(turn([...collar('brass',.026,.07,{n:12}),...put(collar('steel',.02,.04,{n:12}),0,-.05,0),...turned('iron',[[0,-.13],[.005,-.12],[.014,-.07],[0,-.07]],{n:8}),...put(turned('cyan',[[0,-.018],[.011,0],[0,.014]],{n:8,edge:1,tone:1.6}),0,-.132,0)],0,0,-.3),-.16,top-.08,0),...link('brass',[-.1,top+.03,0],[-.15,top-.05,0],.014),
 ...hose([[.07,.1,-.05],[.13,.16,-.07],[.12,.42,-.07],[.07,.62,-.06],[-.03,.66,-.045],[-.1,top+.075,-.045]],{r:.013,rib:.022,n:6,glow:[.28,.46]})]};
/** Колба с фиолетовым кристаллом. */
const flask=()=>[...turned('brass',[[.074,0],[.078,.005],[.078,.018],[.066,.026],[.06,.03],[.06,.042],[0,.042]],{n:16}),...put(turned('glass',[[.052,0],[.052,.15],[.04,.165]],{n:14}),0,.042,0),...put(turned('violet',[[0,0],[.022,.022],[.026,.075],[0,.115]],{n:6,edge:1,tone:1.2}),0,.05,0),...put(turned('violet',[[0,0],[.011,.01],[.013,.03],[0,.055]],{n:5,edge:1}),.024,.048,.012),...put(turned('brass',[[0,0],[.046,0],[.05,.004],[.05,.016],[.042,.02],[.042,.06],[.048,.063],[.048,.074],[0,.074]],{n:16}),0,.205,0),...[0,1,2,3,4,5].flatMap(i=>{const a=i*Math.PI/3;return bolt('brass',.007,[Math.cos(a)*.07,.022,Math.sin(a)*.07],'y',{n:6})})];
/** Горка железных кубиков с отверстиями и два болта. */
const spares=()=>[[0,0,0,.2],[.075,0,.03,-.5],[.03,.056,.012,.7],[-.055,0,.06,.9],[.02,0,.095,.35]].flatMap(([x,y,z,a],i)=>put(turn([...block(i%2?'iron':'steel',[.056,.056,.056],[0,.028,0],{bevel:.006,tone:i%2?1:1.6}),...[['z',[0,.028,.028]],['x',[.028,.028,0]],['y',[0,.056,0]],['-x',[-.028,.028,0]],['-z',[0,.028,-.028]]].flatMap(([s,p])=>face(turned('steel',[[.014,.001],[0,.001]],{n:10,tone:.1}),s,p))],0,a),x,y,z));
const grow=(part,k)=>(part.forEach(([,g])=>g.scale(k,k,k)),part);
export const TABLETOP={desklamp:item(lamp),lantern:item(()=>grow(lantern(),1.2)),screen:item(screen,null,{code}),tools:item(tools),pens:item(pens),solder:item(solder),flask:item(flask),spares:item(spares),mug:item(mug)};
