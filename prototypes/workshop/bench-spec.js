// Верстак для спецификаций: деревянный чертёжный стол с большим чертежом, ящиками для листов и ячейками для свитков.
import {block,bolt,canvas,collar,face,gear,hose,picture,pipe,put,sheet,turn,turned,wheel} from './metal.js';
import {BOTH,EDGE,LEG,TOP,atCorners,beams,bench,body,corners,leg,plates,rims,ring,scroll} from './bench.js';

// ─── Чертёж ───
const INK='#2b5da6',line=(x,points)=>{x.beginPath();points.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.stroke()};
/** Куб в оправе, как на рисунках: балки двойной линией, на углах накладки с заклёпками, на стенках ромбы. */
const cubeOn=(x,cx,cy,s)=>{const at=(a,b,c)=>[cx+(a-c)*s*.87,cy+(a+c)*s*.36-b*s],h=.5,mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t),V=[-h,h].flatMap(a=>[-h,h].flatMap(b=>[-h,h].map(c=>[a,b,c]))),seen=([a,b,c])=>a===h||b===h||c===h;
 for(const p of V)for(const q of V){const d=p.map((v,i)=>v!==q[i]);if(d.filter(Boolean).length!==1||p[d.indexOf(true)]>0)continue;const shown=[0,1,2].some(i=>p[i]===h&&q[i]===h);x.lineWidth=shown?s*.024:s*.008;line(x,[at(...p),at(...q)]);if(shown){x.lineWidth=s*.012;const k=p.map((v,i)=>d[i]?v:v*.84);line(x,[at(...k),at(...q.map((v,i)=>d[i]?v:v*.84))])}}
 x.lineWidth=s*.018;for(const v of V.filter(seen)){const [a,b]=at(...v),k=s*.085;x.save();x.fillStyle='#e3c591';x.beginPath();x.roundRect(a-k,b-k,2*k,2*k,k*.5);x.fill();x.stroke();x.beginPath();x.arc(a,b,k*.36,0,7);x.stroke();x.restore()}
 for(const wall of [(u,v)=>at(h,v,u),(u,v)=>at(u,v,h)]){const p=[[0,.3],[.2,0],[0,-.3],[-.2,0]].map(q=>wall(...q));line(x,[...p,p[0]]);x.lineWidth=s*.01;line(x,[p[0],p[2]]);line(x,[p[1],p[3]]);x.lineWidth=s*.018}
 x.beginPath();const [tx,ty]=at(0,h,0);x.ellipse(tx,ty,s*.22,s*.1,0,0,7);x.stroke()};
const gearOn=(x,cx,cy,r)=>{x.beginPath();for(let i=0;i<48;i++){const a=i/48*Math.PI*2,q=i%4<2?r:r*.8;x.lineTo(cx+Math.cos(a)*q,cy+Math.sin(a)*q)}x.closePath();x.stroke();for(const k of [.55,.2]){x.beginPath();x.arc(cx,cy,r*k,0,7);x.stroke()}};
/** Старый пергамент с рваными краями, сеткой, размерами и тремя чертежами. */
const drawing=picture(1024,820,x=>{let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,W=1024,H=820,edge=[];
 for(let i=0;i<=40;i++)edge.push([12+i/40*(W-24),10+rnd()*9]);for(let i=0;i<=32;i++)edge.push([W-10-rnd()*10,12+i/32*(H-24)]);for(let i=40;i>=0;i--)edge.push([12+i/40*(W-24),H-10-rnd()*11]);for(let i=32;i>=0;i--)edge.push([10+rnd()*9,12+i/32*(H-24)]);
 x.beginPath();edge.forEach(p=>x.lineTo(...p));x.closePath();x.clip();x.fillStyle='#e3c591';x.fillRect(0,0,W,H);
 for(let i=0;i<70;i++){const r=30+rnd()*130,a=rnd()*W,b=rnd()*H,g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,rnd()<.5?'#b98a4a26':'#f6e3b826');g.addColorStop(1,'#b98a4a00');x.fillStyle=g;x.fillRect(a-r,b-r,2*r,2*r)}
 x.strokeStyle='#9c6d35';x.lineWidth=16;x.shadowColor='#8a5a28';x.shadowBlur=26;x.stroke();x.shadowBlur=0;
 x.strokeStyle=INK;x.lineJoin='round';x.globalAlpha=.22;x.lineWidth=1.5;for(let i=70;i<W-50;i+=44)line(x,[[i,60],[i,H-60]]);for(let i=60;i<H-50;i+=44)line(x,[[60,i],[W-60,i]]);x.globalAlpha=1;
 x.lineWidth=4;x.strokeRect(52,50,W-104,H-100);cubeOn(x,390,420,255);x.lineWidth=4;gearOn(x,820,250,92);x.strokeRect(712,430,214,170);x.beginPath();x.arc(819,515,62,0,7);x.stroke();line(x,[[819,440],[819,590]]);line(x,[[735,515],[903,515]]);
 // Размерные линии и подписи: издалека они читаются как почерк.
 x.lineWidth=3;line(x,[[130,690],[640,690]]);for(const a of [130,640])line(x,[[a,674],[a,706]]);line(x,[[690,120],[690,700]]);x.fillStyle=INK;for(const [a,b,n] of [[90,92,7],[90,116,5],[712,632,8],[712,656,6],[712,680,7],[330,716,5]]){let q=a;for(let i=0;i<n;i++){const l=12+rnd()*22;x.fillRect(q,b,l,7);q+=l+8}}});
/** Лист свисает с переднего края, а его дальний угол загнулся. */
const plan=()=>{const w=.86,d=.74,a=-.07,over=EDGE.z+.012,curl=(x,z)=>{const k=Math.max(0,-x/w-z/d-.72);return k*k*1.1};return canvas('drawing',w,d,(x,z)=>{const X=x*Math.cos(a)+z*Math.sin(a)+.02,Z=z*Math.cos(a)-x*Math.sin(a)+.43,y=TOP+.006+curl(x,z),s=Z-over;return s<0?[X,y,Z]:[X,y-Math.max(0,s-.02)-Math.min(s,.02)*.4,over+Math.min(s,.02)]},[14,22])};
// ─── Чертёжные инструменты ───
const square=()=>{const o=[[0,0],[.34,0],[0,.22]],hole=[[.05,.045],[.05,.125],[.17,.045]];return [...sheet('brass',o,.014,[hole]),...Array.from({length:11},(_,i)=>block('steel',[.004,.002,i%5?.014:.024],[.03+i*.026,.0145,-(i%5?.007:.012)],{tone:.15,edge:1})).flat()]};
const dividers=()=>[...BOTH.flatMap(s=>turn(put(face(turned('iron',[[.003,0],[.011,.05],[.011,.24],[0,.24]],{n:6}),'-x',[.24,.014,0])),0,s*.17)),...put(collar('brass',.024,.03,{n:10}),.012,.015,0),...face(collar('brass',.009,.06,{n:8,b:.003}),'x',[-.03,.015,0])];
const pencil=()=>face([...turned('red',[[.013,.03],[.013,.2],[0,.2]],{n:6}),...turned('paper',[[.003,.008],[.013,.03]],{n:6}),...turned('steel',[[0,0],[.004,.01]],{n:6,tone:.4}),...put(collar('brass',.0145,.02,{n:6,b:.003}),0,.2,0)],'x',[0,.013,0]);
const onTop=()=>[...plan(),...put(turn(square(),0,.25),-.02,TOP+.008,.66),...put(turn(dividers(),0,-1.4),-.53,TOP,.36),...put(turn(pencil(),0,-.5),.08,TOP+.008,.13)];
// ─── Крышка и рама ───
const top=()=>[...plates([[-.65,-.59,.18,-.3,'wood'],[.18,-.59,.65,-.3,'wood'],[-.65,-.3,-.22,0,'wood'],[-.22,-.3,.65,0,'wood'],[-.65,0,.3,.3,'wood'],[.3,0,.65,.3,'wood'],[-.65,.3,-.1,.59,'wood'],[-.1,.3,.65,.59,'wood']]),
 ...rims([[['brass',.16,1],['steel',.88,4],['brass',.16,1]],[['brass',.24,1],['steel',.6,3],['brass',.24,1]],[['steel',.6,3],['steel',.6,3]],[['brass',.24,1],['steel',.6,3],['brass',.24,1]]]),...corners()];
/** Плоские ящики для листов. Средний выдвинут, из него торчит бумага. */
const drawers=()=>{const w=.7,x=-.205;return [...block('steel',[w+.05,.45,.2],[x,.375,.47],{tone:.35}),...[[.21,0],[.345,.11],[.48,0]].flatMap(([y,out])=>{const z=.6+out;return [...block('wood',[w,.118,.03],[x,y,z]),...(out?[...block('wood',[w-.02,.09,out+.1],[x,y-.008,z-.06],{tone:.5}),...put(turn(block('paper',[w-.12,.012,.2],[0,0,0],{bevel:.003}),0,.06),x+.01,y+.045,z-.05),...put(turn(block('paper',[w-.18,.012,.2],[0,0,0],{bevel:.003}),0,-.05),x-.03,y+.057,z-.055)]:[]),
 ...BOTH.flatMap(s=>[...block('brass',[.07,.124,.04],[x+s*(w/2-.032),y,z],{bevel:.007}),...bolt('brass',.013,[x+s*(w/2-.032),y,z+.02],'z')]),...block('brass',[.15,.05,.012],[x,y+.022,z+.016],{bevel:.004}),...block('paper',[.12,.03,.006],[x,y+.022,z+.022],{bevel:.002}),...face(collar('brass',.011,.16,{n:8,b:.003}),'x',[x,y-.032,z+.035]),...BOTH.flatMap(s=>block('brass',[.018,.024,.03],[x+s*.07,y-.032,z+.024],{bevel:.004}))]})]};
/** Ячейки со свитками. */
const nest=()=>{const x=.385,w=.38,y0=.13,h=.43,z=.42,d=.34;return [...block('steel',[w,h,.05],[x,y0+h/2,z-d/2],{tone:.2,edge:1}),...[-1,0,1].flatMap(s=>block('wood',[.028,h,d],[x+s*(w-.028)/2,y0+h/2,z],{tone:s?1:.8})),...[0,1,2,3].flatMap(i=>block('wood',[w,.026,d],[x,y0+.013+i*(h-.026)/3,z],{tone:i%3?.8:1})),...BOTH.flatMap(s=>[y0+.03,y0+h-.03].flatMap(y=>[...block('brass',[.06,.07,.03],[x+s*(w/2-.02),y,z+d/2],{bevel:.006}),...bolt('brass',.013,[x+s*(w/2-.02),y,z+d/2+.015],'z')])),
 ...[[-.09,0,.05,.36],[-.12,1,.036,.33],[-.05,1,.036,.36],[-.09,2,.05,.34],[.09,0,.05,.33],[.09,1,.05,.37],[.055,2,.034,.35],[.125,2,.034,.33]].flatMap(([a,row,r,l])=>face(scroll(r,l),'z',[x+a,y0+.03+row*(h-.026)/3+r,z-d/2+.02]))]};
const frame=()=>[...atCorners(leg,LEG.x,0,LEG.z),...beams(),...body(),...block('steel',[1.18,.07,.1],[0,.1,LEG.z-.05]),...drawers(),...nest()];
/** Труба с голубыми вставками идёт под передним краем, как на рисунке с чертёжным столом. */
const plumbing=()=>{const y=.625,z=.6;return [...ring(.03,1.16,0,y,z,'steel'),...[-.5,-.17,.17,.5].flatMap(x=>[...ring(.048,.035,x-.028,y,z),...ring(.048,.035,x+.028,y,z)]),...[-.335,.335].flatMap(x=>[...ring(.036,.15,x,y,z,'cyan'),...BOTH.flatMap(s=>ring(.045,.03,x+s*.085,y,z,'steel'))]),
 ...put(turn(gear('brass',.2,{teeth:14}),0,Math.PI/2),.64,.44,-.08),...face(collar('steel',.05,.1),'x',[.6,.44,-.08]),...hose([[.56,.62,.3],[.67,.6,.32],[.7,.45,.36],[.68,.3,.34],[.56,.26,.3]],{r:.026,glow:[.36,.62]}),
 ...pipe('copper',[[-.55,.6,-.3],[-.7,.6,-.3],[-.7,.4,-.3],[-.7,.4,.28],[-.55,.4,.28]],{r:.034,bend:.07}),...face(wheel('brass',.11),'-x',[-.76,.4,0]),...face(collar('steel',.03,.07),'-x',[-.74,.4,0]),...ringZ(.055,-.7,.4,0)]};
const ringZ=(r,x,y,z)=>face(collar('brass',r,.06),'z',[x,y,z]);
export const specBench=bench(()=>[...top(),...frame(),...onTop(),...plumbing()],{drawing});
