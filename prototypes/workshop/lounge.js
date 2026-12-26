// Уголок отдыха: столик-шестерёнка с чаем, ковёр и торшер.
import {block,bolt,collar,face,gear,item,link,pipe,pool,put,sheet,turn,turned,wheel} from './metal.js';import {dial,gauge} from './gauge.js';import {mug} from './tabletop.js';
import {boxed,mix,quilt,sag,smooth,soft,timber,velvet,woven} from './soft.js';

const {PI,sin,cos,abs}=Math,TURN=2*PI,BOTH=[-1,1];
const round=(part,n,from=0)=>Array.from({length:n},(_,i)=>turn(part(i),0,from+i*TURN/n)).flat();

// ─── Столик ───
const TABLE={h:.42,r:.62};
/** Чайник на своей горелке: янтарное окошко, прибор и вентиль. */
const kettle=()=>[...turned('brass',[[.1,0],[.108,.006],[.108,.022],[.092,.03],[.088,.034],[.088,.07],[.1,.078],[.1,.09],[0,.09]],{n:24}),...put(turned('copper',[[.07,0],[.1,.012],[.122,.045],[.126,.08],[.114,.12],[.086,.15],[.06,.162],[0,.162]],{n:28}),0,.09,0),...put(turned('brass',[[0,0],[.066,0],[.07,.006],[.05,.022],[.02,.03],[.012,.036],[.02,.05],[.012,.064],[0,.066]],{n:18}),0,.25,0),
 ...pipe('copper',[[.1,.155,0],[.17,.165,0],[.2,.26,0],[.235,.268,0]],{r:.017,bend:.035,n:8}),...pipe('brass',[[-.085,.225,0],[-.09,.36,0],[.09,.36,0],[.085,.225,0]],{r:.009,bend:.05,n:6,rings:null}),...face(collar('wood',.016,.09,{n:8}),'x',[0,.36,0]),...gauge(.034,.4,[0,.18,.118]),...block('steel',[.06,.034,.01],[0,.052,.086],{bevel:.003}),...[-1,0,1].flatMap(i=>block('warm',[.01,.02,.005],[i*.016,.052,.091],{bevel:.001,edge:1})),...round(()=>bolt('brass',.006,[0,.014,.107],'z',{n:6}),10,PI/10),...link('brass',[-.12,.17,0],[-.155,.17,0],.008),...put(turn(wheel('red',.026),0,0,PI/2),-.158,.17,0)];
/** Тарелка с печеньем. Печенье, конечно, в виде шестерёнок. */
const cookies=()=>[...turned('brass',[[0,.004],[.09,.004],[.13,.016],[.134,.022],[.126,.022],[.09,.012],[0,.012]],{n:28}),...[[.05,.02,0,.2],[-.045,.02,.03,1],[.0,.02,-.055,2],[.01,.044,.02,.7],[-.02,.02,.075,1.6]].flatMap(([x,y,z,a],i)=>put(turn([...biscuit(.046),...put(turned('jam',[[.016,0],[.012,.005],[0,.007]],{n:10,edge:1}),0,.0195,0)],i===3?.12:0,a),x,y,z))];
const biscuit=r=>sheet('biscuit',Array.from({length:36},(_,i)=>{const a=-i/36*TURN,q=i%4<2?r:r*.82;return [cos(a)*q,sin(a)*q]}).reverse(),.02);
/** Столешница: деревянный круг в ободе большой шестерёнки. Снизу её держат колонна и три гнутые трубы. */
const table=()=>{const {h,r}=TABLE,teeth=20,rim=Array.from({length:teeth*4},(_,i)=>{const a=(i+(i%4===0?.35:i%4===3?-.35:0))/(teeth*4)*TURN,q=i%4===1||i%4===2?r:r*.9;return [cos(a)*q,sin(a)*q]}),W=r*.78;return [...put(sheet('brass',rim,.055,[Array.from({length:60},(_,i)=>[cos(-i/60*TURN)*W,sin(-i/60*TURN)*W])]),0,h-.055,0),...round(()=>bolt('brass',.016,[0,h,r*.84],'y'),teeth,PI/teeth),...put(turned('steel',[[W-.02,-.05],[W+.02,-.05],[W+.02,-.01],[W,-.004],[0,-.004]],{n:44,tone:.5}),0,h,0),
 // Доски столешницы.
 ...[-3,-2,-1,0,1,2,3].flatMap(i=>{const w=W*2/7,z=i*w,edge=W-.012,clamp=v=>Math.max(-edge,Math.min(edge,v));return put(boxed(sheet('oak',plank(W-.004,clamp(z-w/2+.003),clamp(z+w/2-.003)),.02),1.1,2.3+i*.07),0,h-.012,0)}),
 ...turned('brass',[[.3,0],[.31,.01],[.31,.035],[.28,.05],[.12,.065],[.085,.09],[.07,.12],[0,.12]],{n:32}),...put(collar('steel',.055,h-.16,{n:20}),0,.06+(h-.1)/2,0),...[.15,.28].flatMap(y=>put(collar('brass',.074,.026,{n:20}),0,y,0)),...round(()=>pipe('copper',[[0,h-.045,.36],[0,.24,.36],[0,.2,.09]],{r:.02,bend:.07,n:8}),3,.5),...round(()=>bolt('brass',.014,[0,.043,.29],'y'),9),...put(turn(gear('brass',.13,{teeth:12,depth:.03}),PI/2),0,.215,0),
 ...put(turn(kettle(),0,-.5),-.1,h+.009,-.14),...put(turn(mug(),0,2.3),.24,h+.009,-.18),...put(turn(mug(),0,-.7),-.3,h+.009,.14),...put(turn(cookies(),0,.4),.12,h+.009,.17)]};
/** Доска, вырезанная из круга радиусом R: полоса от a до b. */
const plank=(R,a,b)=>{const n=10,side=s=>Array.from({length:n+1},(_,i)=>{const y=mix(a,b,i/n);return [s*Math.sqrt(Math.max(0,R*R-y*y)),y]});return [...side(1),...side(-1).reverse()]};

// ─── Ковёр ───
/** Ширина и длина ковра. Длинная сторона идёт вдоль X. */
const RUG={w:3.7,d:2.5};
/** Чертёж цеха, вытканный на ковре: большая шестерёнка, вокруг малые, по углам кубы, а по краю заклёпки. */
const pattern=(x,s)=>{const K=RUG.w/RUG.d,ground='#16364a',deep='#0e2230',gold='#c08a35',cream='#e6d6b4',red='#8c2a20';x.scale(s/K,s);const disk=(c,a,b,r)=>{x.fillStyle=c;x.beginPath();x.arc(a,b,r,0,7);x.fill()},frame=(m,c)=>{x.fillStyle=c;x.fillRect(m,m,K-2*m,1-2*m)},cog=(a,b,r,c,inside,teeth,turn=0,spokes=6)=>{x.fillStyle=c;x.beginPath();for(let i=0;i<teeth*4;i++){const w=turn+(i-1.5+(i%4===0?.35:i%4===3?-.35:0))/(teeth*4)*TURN,q=i%4===1||i%4===2?r:r*.84;x[i?'lineTo':'moveTo'](a+cos(w)*q,b+sin(w)*q)}x.fill();disk(inside,a,b,r*.66);x.strokeStyle=c;x.lineWidth=r*.11;for(let i=0;i<spokes;i++){const w=turn+i*TURN/spokes;x.beginPath();x.moveTo(a,b);x.lineTo(a+cos(w)*r*.7,b+sin(w)*r*.7);x.stroke()}disk(c,a,b,r*.26);disk(inside,a,b,r*.12)};
 frame(0,red);frame(.022,gold);frame(.032,deep);frame(.118,gold);frame(.128,red);frame(.15,ground);const n=20,m=13;for(let i=0;i<=n;i++)for(const b of [.075,.925])disk(i%2?cream:gold,.075+i*(K-.15)/n,b,.018);for(let i=1;i<m;i++)for(const a of [.075,K-.075])disk(i%2?cream:gold,a,.075+i*.85/m,.018);
 x.strokeStyle='#ffffff14';x.lineWidth=.003;for(let a=.2;a<K-.15;a+=.05){x.beginPath();x.moveTo(a,.15);x.lineTo(a,.85);x.stroke()}for(let b=.2;b<.85;b+=.05){x.beginPath();x.moveTo(.15,b);x.lineTo(K-.15,b);x.stroke()}
 cog(K/2,.5,.285,gold,ground,20,.05,8);disk(red,K/2,.5,.185);cog(K/2,.5,.165,cream,red,14,.1,5);for(const [q,t] of [[-1,.1],[1,.02]]){cog(K/2+q*.385,.5+q*.065,.13,red,ground,11,t,5);cog(K/2+q*.275,.5-q*.225,.1,cream,ground,9,t+.12,4)}
 // Кубы в углах.
 for(const a of BOTH)for(const b of BOTH){const cx=K/2+a*(K/2-.225),cy=.5+b*.268,R=.062,H=R*.866;for(const [c,p] of [[cream,[[0,0],[H,-R/2],[0,-R],[-H,-R/2]]],[gold,[[0,0],[-H,-R/2],[-H,R/2],[0,R]]],['#7d5520',[[0,0],[H,-R/2],[H,R/2],[0,R]]]]){x.fillStyle=c;x.beginPath();p.forEach(([u,v],i)=>x[i?'lineTo':'moveTo'](cx+u,cy+v));x.fill()}}};
const rug=()=>{const {w,d}=RUG,wave=(x,z)=>.006*sag(x*1.3,z*1.6);return [...quilt('weave',[w,d],.05,{n:[74,50],soften:.03,puff:()=>1,dent:wave}),...BOTH.flatMap(s=>Array.from({length:62},(_,i)=>{const z=mix(-d/2+.03,d/2-.03,i/61);return link('yarn',[s*(w/2-.02),.02,z],[s*(w/2+.1+.012*sin(i*7)),.012,z+.012*sin(i*3)],.009,[0,0,0],{n:5,b:.002})}).flat())]};

// ─── Торшер ───
/** Абажур из восьми клиньев на латунных прутьях, снизу бахрома. t идёт от верхнего кольца к нижнему краю. */
const SHADE={y:1.62,h:.36,top:.1,wide:.36},shadeAt=(a,t,out=0)=>{const {y,h,top,wide}=SHADE,k=abs(sin(a*4)),r=mix(top,wide,t**1.35)*mix(1,.93,k*smooth(0,.4,t))+out;return [sin(a)*r,y+h*(1-t)-.035*(1-k)*smooth(.75,1,t),cos(a)*r]};
const lamp=()=>{const top=1.98;return [...turned('brass',[[.25,0],[.262,.008],[.262,.03],[.24,.045],[.15,.06],[.1,.085],[.075,.12],[.06,.13],[0,.13]],{n:32}),...round(()=>bolt('brass',.014,[0,.037,.245],'y'),10),...put(collar('steel',.034,.5,{n:16}),0,.37,0),...put(collar('copper',.024,1.1,{n:14}),0,1.15,0),...[.15,.6,.68,1.16,1.58].flatMap(y=>put(collar('brass',.044,.03,{n:16}),0,y,0)),
 // Прибор, вентиль и труба вдоль стойки: лампа как будто паровая.
 ...block('brass',[.1,.1,.09],[0,.64,0],{bevel:.01}),...gauge(.04,.62,[0,.64,.046]),...link('brass',[.05,.64,0],[.1,.64,0],.011),...put(turn(wheel('red',.042),0,0,PI/2),.105,.64,0),...pipe('copper',[[-.05,.64,0],[-.1,.64,0],[-.1,1.16,0],[-.02,1.16,0]],{r:.013,bend:.035,n:8}),...put(gear('brass',.09,{teeth:12,depth:.024}),0,.3,.046),
 // Абажур.
 ...soft('shade',96,16,(u,v)=>shadeAt(u*TURN,1-v),(u,v)=>mix(.7,1.05,smooth(0,.6,1-v))*mix(.82,1,abs(sin(u*TURN*4)))),...soft('shadeIn',48,8,(u,v)=>shadeAt(-u*TURN,1-v,-.006),()=>1),...round(i=>pipe('brass',Array.from({length:7},(_,k)=>shadeAt(0,k/6,.006)),{r:.007,bend:.02,n:5,rings:null}),8),...Array.from({length:96},(_,i)=>{const a=i/96*TURN,p=shadeAt(a,1,.002);return link('yarn',p,[p[0]*1.01,p[1]-.075,p[2]*1.01],.0055,[0,0,0],{n:4,b:.002})}).flat(),
 ...put(turned('brass',[[.115,-.012],[.12,-.006],[.12,.012],[.09,.03],[.03,.042],[.02,.06],[.03,.075],[.018,.095],[0,.1]],{n:24}),0,top,0),...put(turned('warm',[[0,-.05],[.045,-.03],[.06,.01],[.045,.06],[.02,.1],[0,.1]],{n:14,tone:1.5,edge:1}),0,1.7,0),...round(()=>link('brass',[0,1.6,.03],[0,1.6,.33],.007),3)]};
/** Круг света на полу. */
const light=()=>put(pool(1.05),0,.075,0);

// ─── Сборка ───
const dusk=(x,y)=>.62+.38*smooth(0,.2,y),yarn=velvet('#d0b078'),lit=(color,emissive,k)=>velvet(color,{emissive,emissiveIntensity:k});
export const LOUNGE={lowtable:item(table,(x,y)=>.55+.45*smooth(0,.36,y),{dial,oak:timber('#7a4825'),biscuit:velvet('#94561f',{sheen:0}),jam:velvet('#a3170d',{roughness:.25,sheen:0})}),
 rug:item(rug,null,{weave:woven(pattern),yarn}),lamp:item(()=>[...lamp(),...light()],dusk,{dial,yarn,shade:lit('#b0521c','#7a2a06',.85),shadeIn:lit('#ffd08a','#ff9a3c',1.1)})};
