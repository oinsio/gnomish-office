// Верстак для отгрузки: ролики под кубом, открытый ящик для упаковки, рулон бумаги, шпагат и штамп.
import {block,bolt,canvas,collar,face,gear,hose,pipe,put,sheet,turn,turned,wheel} from './metal.js';
import {BOTH,EDGE,LEG,TOP,atCorners,beams,bench,body,corners,plates,rims,ring} from './bench.js';

/** Ролики занимают дальнюю половину стола. Их верх вровень с досками, поэтому куб стоит ровно. */
const rollers=()=>[...Array.from({length:14},(_,i)=>{const x=-.6+i*.0923;return [...face(collar('iron',.038,.5,{n:14,b:.006}),'z',[x,TOP-.038,-.45]),...BOTH.flatMap(s=>face(collar('steel',.016,.05,{n:8,b:.003}),'z',[x,TOP-.038,-.45+s*.265]))]}).flat(),...BOTH.flatMap(s=>block('brass',[1.3,.05,.03],[0,TOP-.028,-.45+s*.285],{bevel:.006}))];
const top=()=>[...plates([[-.65,-.14,-.2,.06,'wood'],[-.2,-.14,.65,.06,'wood'],[-.65,.06,.2,.24,'wood'],[.2,.06,.65,.24,'wood'],[-.65,.24,-.05,.42,'wood'],[-.05,.24,.65,.42,'wood'],[-.65,.42,.3,.59,'wood'],[.3,.42,.65,.59,'wood']]),...rollers(),
 ...rims([[['steel',1.2,0]],[['brass',.46,2],['steel',.62,3]],[['steel',1.2,6]],[['steel',.62,3],['brass',.46,2]]]),...corners(),
 // Круглые ступицы на переднем крае, как у конвейера на рисунке.
 ...[-.46,-.23,0,.23,.46].flatMap(x=>[...face(collar('brass',.058,.03,{n:18}),'z',[x,TOP-.075,.765]),...face(collar('steel',.036,.04,{n:14,tone:.7}),'z',[x,TOP-.075,.765]),...bolt('brass',.02,[x,TOP-.075,.785],'z')])];
/** Деревянный ящик с латунными углами. open — угол, на который откинута крышка; без него ящик закрыт. */
const crate=(w,h,d,open)=>{const t=.022,c=.05,lid=()=>[...block('wood',[w,t*1.4,d],[w/2,t*.7,0]),...BOTH.flatMap(s=>block('brass',[w+.012,.02,.045],[w/2,t*.9,s*(d/2-.02)],{bevel:.005})),...block('brass',[.05,.022,d+.008],[w-.02,t*.9,0],{bevel:.005}),...BOTH.flatMap(s=>bolt('brass',.011,[w-.02,t*.9+.011,s*(d/2-.02)]))];
 return [...block('wood',[w-.01,t,d-.01],[0,t/2,0],{tone:.5}),...BOTH.flatMap(s=>[0,1].flatMap(i=>[...block('wood',[w,h/2-.004,t],[0,h*(.25+i*.5),s*(d-t)/2]),...block('wood',[t,h/2-.004,d-2*t],[s*(w-t)/2,h*(.25+i*.5),0])])),
  ...BOTH.flatMap(a=>BOTH.flatMap(b=>[...block('brass',[c,h+.012,c],[a*(w/2-c/2+.006),h/2,b*(d/2-c/2+.006)],{bevel:.006}),...[.25,.75].flatMap(k=>[...bolt('brass',.011,[a*(w/2-c/2+.006),h*k,b*(d/2+.006)],b>0?'z':'-z'),...bolt('brass',.011,[a*(w/2+.006),h*k,b*(d/2-c/2+.006)],a>0?'x':'-x')])])),
  ...put(turn(lid(),0,0,open??0),-w/2,h+.004,0)]};
/** Стружка в ящике: полоски бумаги, свёрнутые в завитки. */
const shavings=(w,d)=>Array.from({length:22},(_,i)=>{const a=i*2.4,k=Math.sqrt((i+.5)/22),r=.018+i%3*.005;return put(turn(canvas('paper',.09,.016,(x,z)=>{const q=x/.09*5;return [Math.cos(q)*r,z+q*.004,Math.sin(q)*r]},[9,1]),i*1.3,i*2.1,i*.7),Math.cos(a)*k*(w/2-.05),(1-k)*.03,Math.sin(a)*k*(d/2-.05))}).flat();
const packing=()=>put(turn([...crate(.38,.16,.28,2),...put(shavings(.38,.28),0,.125,0),...block('paper',[.33,.1,.23],[0,.07,0],{tone:.55})],0,.08),-.4,TOP,.36);
const spool=()=>[...[0,.1].flatMap(y=>put(turned('wood',[[.06,0],[.064,.004],[.064,.014],[.06,.018],[.015,.018]],{n:16}),0,y,0)),...turned('paper',Array.from({length:15},(_,i)=>[i%2?.047:.041,.018+i*.0058]),{n:14,edge:.8}),...put(collar('brass',.014,.03,{n:8}),0,.125,0)];
const stamp=()=>[...block('brass',[.12,.022,.08],[0,.017,0]),...block('red',[.11,.008,.072],[0,.004,0]),...put(turned('wood',[[.02,0],[.014,.02],[.014,.045],[.03,.075],[.032,.095],[.02,.115],[0,.12]],{n:12}),0,.028,0)];
const tag=()=>sheet('paper',[[-.075,-.036],[.045,-.036],[.075,-.014],[.075,.014],[.045,.036],[-.075,.036]],.007,[[.052,0,.009]]);
const onTop=()=>[...packing(),...put(spool(),.08,TOP,.5),...put(turn(stamp(),0,-.35),.3,TOP,.5),...[[.33,.27,.3],[.335,.275,.55],[.325,.268,.1]].flatMap(([x,z,a],i)=>put(turn(tag(),0,a),x,TOP+i*.008,z)),
 // Конец шпагата лежит на столе и тянется к биркам.
 ...pipe('paper',[[.12,TOP+.03,.47],[.16,TOP+.006,.4],[.2,TOP+.006,.31],[.27,TOP+.006,.3],[.29,TOP+.026,.28]],{r:.005,bend:.03,n:5,rings:null})];
// ─── Рама ───
/** Круглая нога на ступне-колоколе. */
const column=()=>[...turned('steel',[[.066,.12],[.066,.7]],{n:14}),...[[.085,.63],[.082,.4]].flatMap(([r,y])=>put(collar('brass',r,.05,{n:16}),0,y,0)),...turned('brass',[[.15,0],[.155,.012],[.155,.032],[.145,.045],[.125,.075],[.105,.12],[.095,.165],[.095,.2],[.085,.21],[.066,.21]],{n:18})];
/** Рулон обёрточной бумаги на оси. Свободный край свисает и отрезан зубчиками. */
const roll=()=>{const x=-.2,y=.5,z=.6,w=.56,r=.125,teeth=14,edge=q=>.004*(Math.abs((q*teeth)%1-.5)*2);return [...put(face(turned('paper',[[.03,-w/2-.001],[r-.004,-w/2],[r,-w/2+.004],[r,w/2-.004],[r-.004,w/2],[.03,w/2+.001]],{n:28,edge:1.1}),'x'),x,y,z),...ring(.028,w+.16,x,y,z,'steel'),
 ...BOTH.flatMap(s=>[...[.055,.08,.103].flatMap(q=>put(face(turned('paper',[[q,0],[q+.004,.0015],[q+.008,0]],{n:20,tone:.45,edge:1}),s>0?'x':'-x'),x+s*(w/2+.001),y,z)),...ring(.05,.03,x+s*(w/2+.025),y,z),...block('brass',[.035,.26,.07],[x+s*(w/2+.06),y+.08,z-.02],{bevel:.008}),...bolt('brass',.018,[x+s*(w/2+.06),y+.16,z+.015],'z')]),
 ...canvas('paper',w-.02,.3,(a,b)=>{const t=(b+.15)/.3;return [x+a,y-.02-t*(.25+edge(a/w+.5)*4),z+r+.002+Math.sin(t*3)*.012]},[28,8])]};
const shelf=()=>[...[.17,.33,.49].flatMap(z=>block('wood',[1.18,.03,.154],[0,.13,z])),...put(turn(crate(.3,.17,.24),0,.12),-.36,.145,.5),...put(turn(crate(.24,.13,.2),0,-.2),-.02,.145,.5)];
const frame=()=>[...atCorners(column,LEG.x,0,LEG.z),...beams(),...body(),...block('steel',[1.18,.08,.08],[0,.1,LEG.z]),...BOTH.flatMap(s=>bolt('brass',.018,[s*.46,.1,LEG.z+.04],'z')),...shelf()];
const plumbing=()=>[...roll(),...put(gear('brass',.17,{teeth:14}),.36,.47,.6),...face(collar('steel',.045,.14),'z',[.36,.47,.5]),...put(gear('brass',.1,{teeth:9,depth:.04}),.5,.26,.6),...face(collar('steel',.03,.14),'z',[.5,.26,.5]),
 // Справа вентиль, которым крутят ролики, слева трубы с голубым светом.
 ...face(wheel('brass',.14),'x',[.77,.47,-.05]),...face(collar('steel',.035,.2),'x',[.66,.47,-.05]),...face(collar('brass',.06,.03),'x',[.6,.47,-.05]),...put(face(turned('wood',[[.012,0],[.018,.01],[.018,.05],[.01,.06],[0,.06]],{n:8}),'x'),.785,.61,-.05),
 ...pipe('copper',[[-.55,.6,.34],[-.7,.6,.34],[-.7,.6,-.34],[-.55,.6,-.34]],{r:.036}),...face(turned('cyan',[[.038,-.09],[.038,.09]]),'z',[-.7,.6,0]),...BOTH.flatMap(s=>face(collar('brass',.054,.04),'z',[-.7,.6,s*.1])),...hose([[-.56,.24,.3],[-.68,.24,.26],[-.72,.3,.12],[-.72,.42,0],[-.72,.5,-.06],[-.7,.58,-.1]],{r:.028})];
export const shipBench=bench(()=>[...top(),...frame(),...onTop(),...plumbing()]);
