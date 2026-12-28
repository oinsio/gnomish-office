// Стеллаж для готовых задач: три открытые полки, а вокруг медные трубы, голубые колбы и прибор. Сделан по рисунку, но шире: на полку встают три куба.
import {block,bolt,collar,face,gear,hose,item,link,pipe,put,turn,turned,wheel} from './metal.js';
import {gauge} from './gauge.js';
import {BOTH,DARK,ENAMEL,doneBadge,four,lens,side} from './landmarks.js';
import {SHELVING} from './moves.js';

const {w,d,shelves}=SHELVING,X=w/2,Z=d/2-.03,[low,mid,high]=shelves,TOP=high+.2;
/** Узел: латунный брусок с болтами на двух наружных гранях. */
const joint=(x,y,z,h=.17,s=.2)=>[...block('brass',[s,h,s],[x,y,z],{bevel:.018}),...bolt('steel',.032,[x,y,z+Math.sign(z)*s/2],z>0?'z':'-z'),...bolt('steel',.032,[x+Math.sign(x)*s/2,y,z],x>0?'x':'-x')];
/** Стойка на широкой ступне, сверху круглая латунная шапка. */
const post=(x,z)=>[...block('brass',[.3,.17,.3],[x,.085,z],{bevel:.02,flare:.16}),...bolt('steel',.036,[x,.08,z+Math.sign(z)*.155],z>0?'z':'-z'),...block('steel',[.13,TOP-.1,.13],[x,TOP/2+.03,z],{bevel:.012}),...shelves.flatMap(y=>joint(x,y-.05,z)),
 ...put(turned('brass',[[.1,-.03],[.115,-.015],[.115,.05],[.09,.08],[.05,.1],[0,.105]],{n:18}),x,TOP+.03,z)];
/** Полка: стальная доска в латунной раме. Верх рамы на два миллиметра ниже доски, поэтому куб стоит ровно. */
const board=y=>[...block('steel',[w-.18,.05,d-.12],[0,y-.027,0],{bevel:.006,tone:1.15}),...BOTH.flatMap(s=>[...block('brass',[w-.16,.095,.075],[0,y-.052,s*Z],{bevel:.014}),...block('brass',[.075,.095,d-.24],[s*X,y-.052,0],{bevel:.014})]),...[-.8,-.35,.35,.8].flatMap(x=>bolt('steel',.018,[x,y-.05,Z+.037],'z')),
 // Под доской уголки, чтобы полка не казалась висящей.
 ...BOTH.flatMap(s=>link('brass',[s*(X-.05),y-.3,Z],[s*(X-.24),y-.09,Z],.02))];
/** Голубая колба в латунных обоймах. Она стоит на трубе сбоку от полок. */
const vial=(x,y,z,h=.32)=>[...put(collar('cyan',.062,h,{n:16,edge:1}),x,y,z),...put(turned('glass',[[.088,-h/2],[.088,h/2]],{n:20}),x,y,z),...BOTH.flatMap(s=>put(turned('brass',[[.075,-.05],[.11,-.035],[.118,-.02],[.118,.02],[.11,.035],[.075,.05],[0,.05]],{n:20}),x,y+s*(h/2+.03),z)),...[0,1,2].flatMap(i=>{const a=i*2.09+.4,p=[x+Math.sin(a)*.1,z+Math.cos(a)*.1];return link('brass',[p[0],y-h/2,p[1]],[p[0],y+h/2,p[1]],.011)})];
const L=-X-.24,R=X+.24;
const left=()=>[...put(collar('copper',.05,TOP+.1,{n:14}),L,TOP/2+.12,Z-.06),...vial(L,mid+.02,Z-.06,.36),...[.5,.86,1.62].flatMap(y=>put(collar('brass',.08,.07,{n:16}),L,y,Z-.06)),...[.68,1.74].flatMap(y=>[...link('brass',[L,y,Z-.06],[-X,y,Z-.06],.032),...put(side(collar('brass',.05,.05,{n:12})),L+.1,y,Z-.06)]),
 ...put(turned('brass',[[.15,0],[.16,.012],[.16,.06],[.11,.09],[.08,.16],[0,.16]],{n:20}),L,0,Z-.06),
 // Башенка с линзой: от неё над полками идёт шланг.
 ...put(turned('brass',[[.06,0],[.12,.02],[.12,.12],[.1,.14],[.1,.34],[.125,.36],[.125,.46],[.09,.5],[.06,.56],[.06,.62],[0,.64]],{n:22}),L,TOP+.14,Z-.06),...lens(.05,[L,TOP+.38,Z+.03]),...put(gear('brass',.17,{teeth:12,depth:.05}),L+.04,high-.05,Z+.13),...link('steel',[L+.04,high-.05,Z-.02],[L+.04,high-.05,Z+.13],.035),...face(wheel('red',.085),'z',[L,.86,Z+.07])];
const right=()=>[...put(collar('copper',.045,1.2,{n:14}),R,1.34,-.05),...vial(R,1.36,-.05,.4),...[.82,1.88].flatMap(y=>[...put(collar('brass',.075,.07,{n:16}),R,y,-.05),...link('brass',[R,y,-.05],[X,y,-.05],.03)]),
 ...pipe('copper',[[R,.8,-.05],[R,.3,-.05],[R,.3,.2],[X-.3,.3,.2],[X-.3,low-.06,.2]],{r:.055,bend:.1,n:12}),
 // Прибор на трубке.
 ...pipe('copper',[[X,TOP+.1,-Z],[X,TOP+.4,-Z],[X,TOP+.4,Z-.06]],{r:.026,bend:.07,n:8}),...gauge(.115,.66,[X,TOP+.43,Z-.03]),...block('brass',[.12,.12,.1],[X,TOP+.42,Z-.07],{bevel:.014})];
const above=()=>[...hose([[L,TOP+.62,Z-.06],[L+.16,TOP+.84,Z-.12],[-.75,TOP+.83,-.16],[-.33,TOP+.72,-Z]],{r:.042,rib:.045,glow:[.44,.62]}),...put(doneBadge(),0,TOP+.72,-Z),...BOTH.flatMap(s=>pipe('brass',[[s*X,TOP+.1,-Z],[s*X,TOP+.52,-Z],[s*.27,TOP+.72,-Z]],{r:.026,bend:.16,n:8})),...block('brass',[w-.2,.08,.08],[0,TOP-.02,-Z],{bevel:.014}),...link('brass',[0,TOP,-Z],[0,TOP+.46,-Z],.024),...BOTH.flatMap(s=>link('brass',[s*.16,TOP+.52,-Z],[s*.5,TOP+.02,-Z],.016))];
const base=()=>[...BOTH.flatMap(s=>[...block('steel',[w-.26,.1,.1],[0,.1,s*Z],{bevel:.012}),...block('steel',[.1,.1,d-.3],[s*X,.1,0],{bevel:.012})]),...pipe('copper',[[-X+.32,.1,.1],[-X+.32,.24,.1],[-.35,.24,.1],[-.35,low-.05,.1]],{r:.062,bend:.1,n:12}),...put(collar('brass',.1,.06,{n:18}),-X+.32,.16,.1),
 // Сзади раскосы, без них такая рама сложилась бы.
 ...[[low,mid],[mid,high]].flatMap(([a,b])=>BOTH.flatMap(s=>link('brass',[-s*(X-.08),a+.02,-Z-.02],[s*(X-.08),b-.12,-Z-.02],.014)))];
export const shelving=item(()=>[...four(X,Z,post),...shelves.flatMap(board),...base(),...left(),...right(),...above()],DARK,ENAMEL);
