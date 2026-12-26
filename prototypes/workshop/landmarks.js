// Особые места цеха: колокол, растение, указатель у развилки, витрина готовых задач, сундук с кубами, машина с колбой, корзина со свитками и шестерёнки у участка, где куют код.
// Каждое стоит на полу в начале координат и смотрит по Z. То, что в нём движется, собрано отдельно в LIVE: сцена говорит, насколько место сейчас занято, от 0 до 1.
import * as THREE from 'three';
import {block,bolt,canvas,collar,face,gear,hose,item,link,picture,pipe,put,sheet,turn,turned,wheel} from './metal.js';
import {dial,gauge} from './gauge.js';
import {ACCENT,ball,haloPaint,paints,roomItem} from './room.js';
import {boxed,dice,mix,smooth,soft,timber,velvet} from './soft.js';
import {spareCubes} from './cube.js';
import {CUBE_COLORS,SHOWCASE} from './moves.js';

const {PI,sin,cos,abs,max,min,sqrt}=Math,TURN=2*PI,BOTH=[-1,1],up=part=>turn(part,PI/2),plate=(paint,shape,depth)=>up(put(sheet(paint,shape,depth),0,-depth/2,0)),side=part=>turn(part,0,0,PI/2);
const round=(part,n,from=0)=>Array.from({length:n},(_,i)=>turn(part(i),0,from+i*TURN/n)).flat();
const four=(x,z,f)=>BOTH.flatMap(a=>BOTH.flatMap(b=>f(a*x,b*z,a,b)));
const plain=(color,o)=>()=>new THREE.MeshStandardMaterial({color,vertexColors:true,roughness:.32,metalness:.1,...o});
const DARK=(x,y)=>mix(.66,1,smooth(0,.35,y)),EXTRA={dial,...paints('enamel','bulb','leaf','bloom')};
/** Красит светлую деталь в нужный цвет. */
const tinted=(part,color)=>{const k=new THREE.Color(color);for(const [,g] of part){const c=g.attributes.color;for(let i=0;i<c.count;i++)c.setXYZ(i,c.getX(i)*k.r,c.getY(i)*k.g,c.getZ(i)*k.b)}return part};
/** Линза прибора: латунная оправа и голубое стекло, лицом к Z. */
const lens=(r,[x,y,z],paint='cyan')=>face([...turned('brass',[[r*1.42,0],[r*1.46,.012],[r*1.46,.04],[r*1.3,.06],[r*1.1,.06],[r,.045]],{n:22}),...turned('steel',[[r*1.12,.03],[r*1.12,.072],[r*.98,.072],[r*.98,.04]],{n:22}),...turned(paint,[[r,.045],[r*.7,.07],[0,.082]],{n:20,edge:1}),...round(()=>bolt('brass',r*.12,[0,.05,r*1.28],'y',{n:6}),6)],'z',[x,y,z]);
/** Предмет, в котором лежат кубы без номера. */
const withCubes=(make,cubes)=>{let built;return ()=>{built??=cubes();const o=make();for(const [m,...list] of built)for(const g of list){const q=new THREE.Mesh(g,m);q.castShadow=q.receiveShadow=true;o.add(q)}return o}};
/** Свиток с чертежом стоит торчком. */
const roll=(r,l)=>[...canvas('drawing',TURN*r,l,(x,z)=>[sin(x/r)*r,l/2-z,cos(x/r)*r],[16,1]),...[[0,1],[l,-1]].flatMap(([y,s])=>put(turned('paper',s<0?[[r,-.002],[r*.8,0],[r*.8,-.03],[r*.62,-.03],[r*.62,.004],[r*.48,.004],[r*.48,-.03],[0,-.03]]:[[0,.01],[r,0]],{n:16,tone:.92,edge:1.05}),0,y,0))];
const drawing=picture(512,512,x=>{const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#ecd3a0');g.addColorStop(1,'#d8b679');x.fillStyle=g;x.fillRect(0,0,512,512);x.strokeStyle='#4b5fa8';x.lineWidth=5;x.lineJoin=x.lineCap='round';const path=(...p)=>{x.beginPath();p.forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](a,b));x.stroke()};
 for(const [a,b,R] of [[150,170,86],[400,330,70]]){const H=R*.866;path([a,b-R],[a+H,b-R/2],[a+H,b+R/2],[a,b+R],[a-H,b+R/2],[a-H,b-R/2],[a,b-R]);path([a-H,b-R/2],[a,b],[a+H,b-R/2]);path([a,b],[a,b+R])}for(const [a,b,r] of [[390,130,56],[150,390,64]]){x.beginPath();x.arc(a,b,r*.4,0,7);x.stroke();x.beginPath();for(let i=0;i<=40;i++){const w=i/40*TURN,q=i%4<2?r:r*.8;x[i?'lineTo':'moveTo'](a+cos(w)*q,b+sin(w)*q)}x.stroke()}
 x.lineWidth=3;x.strokeStyle='#7a5a34a0';path([20,20],[492,20],[492,492],[20,492],[20,20]);for(let i=0;i<4;i++)path([270,420+i*18],[270+[90,60,80,40][i],420+i*18])},{roughness:.95});

const ask=picture(256,256,x=>{x.fillStyle='#fff4dc';x.font='700 236px "Yanone Kaffeesatz",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('?',128,142)},{glow:.35});
const PAPER={drawing},ENAMEL={...EXTRA,ask,blue:plain('#2c62ad'),cream:plain('#fff1cf',{roughness:.5})};

// ─── Колокол ───
const BELL={span:.92,hang:2.2,column:2};
/** Сигнальная арка: две медные колонны, латунная дуга и табличка со знаком вопроса. Наверху стоит маяк. */
const arch=()=>{const {span:s,column:c}=BELL,rise=.68,top=c+rise,bow=(w,h,n=18)=>Array.from({length:n+1},(_,i)=>{const a=i/n*PI;return [cos(a)*w,c+sin(a)*h,0]});return [...block('steel',[2.5,.1,.92],[0,.05,0],{bevel:.02}),...block('brass',[2.56,.05,.98],[0,.03,0],{bevel:.012}),...four(1.13,.35,(x,z)=>bolt('brass',.045,[x,.1,z])),
 ...BOTH.flatMap(q=>put([...turned('brass',[[.24,0],[.25,.012],[.25,.07],[.2,.1],[.17,.16],[.14,.19],[.14,.26],[.17,.28],[.17,.33],[.11,.37],[0,.37]],{n:24}),...put(collar('copper',.095,c-.5,{n:18}),0,.35+(c-.5)/2,0),...[.75,1.3].flatMap(y=>put(collar('brass',.125,.07,{n:20}),0,y,0)),...put(turned('brass',[[.11,0],[.17,.03],[.17,.09],[.13,.12],[.19,.15],[.19,.2],[0,.2]],{n:24}),0,c-.2,0),...round(()=>bolt('steel',.018,[0,.045,.25],'z'),8)],q*s,.1,0)),
 // Дуга из двух труб, между ними латунные перемычки.
 ...pipe('brass',bow(s,rise),{r:.07,bend:.04,n:12,rings:null}),...pipe('copper',bow(s-.17,rise-.16),{r:.032,bend:.03,n:8,rings:null}),...[20,55,90,125,160].flatMap(d=>{const a=d/180*PI;return [...link('brass',[cos(a)*(s-.17),c+sin(a)*(rise-.16),0],[cos(a)*s,c+sin(a)*rise,0],.026),...put(turn(collar('brass',.095,.07,{n:14}),0,0,a),cos(a)*s,c+sin(a)*rise,0)]}),
 ...put(gear('brass',.2,{teeth:12,depth:.09}),0,c+rise-.12,.02),
 // Подставка маяка и подвес колокола.
 ...put(turned('brass',[[.13,-.06],[.2,-.03],[.2,.03],[.15,.06],[0,.06]],{n:24}),0,top+.06,0),...link('brass',[0,BELL.hang-.03,0],[0,c+rise-.16,0],.035),...link('steel',[0,BELL.hang,-.12],[0,BELL.hang,.12],.05),
 // Табличка.
 ...link('brass',[-s,.68,0],[s,.68,0],.034),...up(turned('brass',[[.27,-.05],[.33,-.045],[.33,.045],[.27,.05]],{n:36})).flatMap(p=>put([p],0,.68,.05)),...put(up(turned('enamel',[[0,-.045],[.27,-.045],[.29,-.035],[.29,.035],[.27,.045],[0,.045]],{n:36,edge:1.1})),0,.68,.05),...put(up(canvas('ask',.52,.52)),0,.68,.099),...put(turn(up(canvas('ask',.52,.52)),0,PI),0,.68,.001),...Array.from({length:8},(_,i)=>bolt('steel',.02,[sin((i+.5)*PI/4)*.3,.68+cos((i+.5)*PI/4)*.3,.098],'z')).flat(),
 // Прибор и труба к маяку.
 ...gauge(.085,.86,[-s,1.02,.13]),...block('brass',[.14,.14,.12],[-s,1.02,.08],{bevel:.014}),...hose([[s+.09,1.0,0],[s+.24,1.1,0],[s+.26,1.7,0],[s+.12,2.2,-.05],[.45,2.74,-.07],[.15,top+.08,-.06]],{r:.034,rib:.05,glow:[.24,.42]}),...block('brass',[.16,.16,.16],[s,1.0,0],{bevel:.014})]};
/** Сам колокол. Он висит в начале координат и качается вокруг него. */
const bellBody=roomItem(()=>[...turned('brass',[[.45,-.98],[.475,-.965],[.475,-.93],[.44,-.88],[.385,-.76],[.345,-.6],[.315,-.42],[.275,-.29],[.19,-.2],[.09,-.17],[0,-.17]],{n:40,edge:1.5}),...turned('steel',[[0,-.24],[.2,-.28],[.29,-.6],[.4,-.9],[.45,-.98]],{n:32,tone:.45,edge:1}),
 ...[[-.9,.475,.03],[-.8,.418,.02],[-.36,.312,.024]].flatMap(([y,r,h])=>put(collar('brass',r,h,{n:40}),0,y,0)),...turned('enamel',[[.374,-.72],[.366,-.68],[.352,-.56],[.35,-.52]].map(([r,y])=>[r+.004,y]),{n:40}),...round(i=>i%2?put(turn(face(turned('cream',[[.026,0],[.02,.014],[0,.018]],{n:4,edge:1}),'z'),-.09),0,-.62,.352):put(turn(gear('brass',.075,{teeth:9,depth:.02,spokes:0}),-.09),0,-.62,.368),12),
 ...turned('brass',[[.1,-.2],[.1,-.1],[.07,-.07],[0,-.07]],{n:18}),...pipe('brass',[[-.07,-.12,0],[-.07,.03,0],[.07,.03,0],[.07,-.12,0]],{r:.024,bend:.05,n:8,rings:null})],null,ENAMEL);
const clapper=roomItem(()=>[...link('steel',[0,-.1,0],[0,-.92,0],.018),...ball('brass',.085,[0,-.96,0],1.1),...link('steel',[0,-1,0],[0,-1.2,0],.011),...put(collar('wood',.03,.13,{n:10}),0,-1.24,0)]);
/** Клетка маяка. */
const cage=roomItem(()=>[...round(()=>pipe('brass',[[0,0,.155],[0,.2,.175],[0,.36,.06]],{r:.011,bend:.1,n:6,rings:null}),6),...put(turned('brass',[[.09,0],[.1,.012],[.1,.035],[.05,.065],[.025,.08],[.035,.1],[.02,.125],[0,.125]],{n:20}),0,.35,0),...put(collar('brass',.185,.02,{n:26}),0,.12,0)]);
const lampBody=item(()=>turned('bulb',[[.13,0],[.145,.03],[.145,.18],[.11,.28],[.05,.34],[0,.35]],{n:22,edge:1}),null,{bulb:()=>new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})});
const wave=()=>{const o=new THREE.Mesh(new THREE.RingGeometry(.9,1,72).rotateX(-PI/2),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}));o.position.y=.075;o.renderOrder=3;return o};
/** Пока кто-то ждёт ответа, колокол звонит, маяк мигает, а по полу расходятся круги. */
const ringing=()=>{const o=new THREE.Group(),bell=bellBody(),tongue=clapper(),beacon=new THREE.Group(),lamp=lampBody(),halo=new THREE.Mesh(new THREE.SphereGeometry(.95,24,18),haloPaint()),waves=[wave(),wave()],shine=lamp.children[0].material=lamp.children[0].material.clone(),top=BELL.column+.68+.12;
 bell.position.y=tongue.position.y=BELL.hang;beacon.position.y=top;halo.position.y=.17;beacon.add(lamp,cage(),halo);o.add(bell,tongue,beacon,...waves);let t=1.1;
 o.userData.live=(k,dt)=>{t+=dt;const beat=t%4.6,loud=k*smooth(0,.25,beat)*(1-smooth(2.1,3.6,beat)),blink=.62+.38*cos(t*5.5);bell.rotation.z=.27*loud*sin(t*7.2);tongue.rotation.z=.36*loud*sin(t*7.2-1);shine.color.copy(ACCENT).lerp(new THREE.Color('#fff0c0'),.3*k*blink).multiplyScalar(mix(.4,1.12,k*blink));halo.material.uniforms.tone.value.copy(ACCENT);halo.material.uniforms.power.value=k*blink*.75;halo.visible=k>.02;
  waves.forEach((w,i)=>{const p=(beat-i*.75)/2.6;w.visible=k>.02&&p>0&&p<1;w.scale.setScalar(mix(.9,2.75,max(0,p)));w.material.color.copy(ACCENT);w.material.opacity=k*.75*(1-p)**1.5*smooth(0,.12,p)})};return o};

// ─── Растение ───
/** Большое растение в медной кадке с прибором, который показывает, пора ли поливать. */
const plant=()=>{const q=dice(17),R=.44,H=.6,rim=H+.05,out=[...turned('copper',[[R*.74,.09],[R*.78,.1],[R,.16+H*.75],[R*1.02,H+.02],[R*1.1,H+.04],[R*1.1,H+.1],[R*.98,H+.1],[R*.94,H+.03]],{n:32}),...turned('soil',[[R*.97,H+.035],[R*.6,H+.06],[0,H+.075]],{n:24}),...put(collar('brass',R*.86,.05,{n:32}),0,.2,0),...put(turned('brass',[[R*1.08,0],[R*1.15,.012],[R*1.15,.05],[R*1.08,.062]],{n:32}),0,rim,0),...round(()=>bolt('brass',.02,[0,H+.081,R*1.15],'z'),12),...round(()=>[...link('brass',[0,.14,R*.7],[0,0,R*.92],.032),...ball('brass',.045,[0,.04,R*.92])],4,PI/4),
  ...gauge(.095,.4,[0,.4,R*.94]),...pipe('brass',[[R*.96,.3,0],[R*1.32,.3,0],[R*1.32,H+.34,0],[R*.7,H+.34,0]],{r:.019,bend:.07,n:7,rings:null}),...put(turn(wheel('red',.06),0,0,PI/2),R*1.32+.03,.42,0),...put(turned('brass',[[.05,-.055],[.055,-.045],[.022,0],[0,0]],{n:12}),R*.7,H+.34,0)];
 // Лист растёт по дуге от середины кадки: сначала черешок, потом широкая пластина. Внутренние листья стоят почти прямо, а наружные свисают.
 const N=22;for(let i=0;i<N;i++){const t=i/(N-1),L=mix(1.55,1.0,t)*mix(.9,1.1,q()),a0=mix(.04,.42,t)*mix(.7,1.2,q()),a1=mix(.95,2.2,t**.8)*mix(.9,1.1,q()),W=mix(.24,.19,t)*mix(.9,1.1,q()),from=mix(.42,.3,t),at=s=>{const a=a0+(a1-a0)*s,d=a1-a0;return [L*(cos(a0)-cos(a))/d,L*(sin(a)-sin(a0))/d,a]},tone=mix(.42,.78,q());
  const spot=(u,v)=>{const [x,y,a]=at(mix(from,1,v)),k=sin(PI*min(1,v**.7))**.7,w=(u-.5)*2,lift=.34*abs(w)**1.4*W*k+.014*sin(v*24)*abs(w)*k;return [w*W*k,H+.05+y+lift*sin(a),x-lift*cos(a)]};
  out.push(...turn([...soft('leaf',10,16,(u,v)=>spot(1-u,v),(u,v)=>{const w=abs(u-.5)*2;return tone*mix(1.55,1,smooth(0,.14,w))*(1-.2*smooth(.5,.8,sin(v*46-w*8)))*mix(.8,1.12,v)},{closed:false}),...pipe('leaf',[0,.2,.4,from+.06].map(s=>{const [x,y]=at(s);return [0,H+.05+y,x]}),{r:.016,bend:.05,n:5,rings:null})],0,i*2.4+q()*.5))}
 // Оранжевые цветы на тонких стеблях.
 for(let i=0;i<6;i++){const w=i*1.05+.4,l=mix(1.15,1.5,q()),d=mix(.3,.5,q()),x=sin(w)*d,z=cos(w)*d,y=H+l;out.push(...pipe('leaf',[[0,H,0],[x*.35,H+l*.6,z*.35],[x,y,z]],{r:.01,bend:.2,n:5,rings:null}),...Array.from({length:5},(_,k)=>{const b=k/5*TURN;const petal=ball('bloom',.05,[0,0,0]);petal.forEach(([,g])=>g.scale(1.35,.45,.85).rotateZ(.35).rotateY(-b));return tinted(put(petal,x+cos(b)*.07,y,z+sin(b)*.07),'#ff8a3c')}).flat(),...tinted(ball('bloom',.035,[x,y+.005,z]),'#ffd76a'))}
 return out};

// ─── Указатель ───
const ARROW=[[-.12,-.17],[.68,-.17],[.68,-.27],[1.0,0],[.68,.27],[.68,.17],[-.12,.17],[-.03,0]];
const shrink=(p,k,dx=0)=>p.map(([x,y])=>[(x-.42)*k[0]+.42+dx,y*k[1]]);
/** Стрелка-табличка лицом к Z: латунная рамка, эмаль и знак. */
const pointer=(paint,sign)=>[...plate('brass',ARROW,.075),...plate(paint,shrink(ARROW,[.9,.78]),.094),...BOTH.flatMap(s=>[...put(sign(s),.18,0,s*.05),...[.44,.62].flatMap(x=>put(plate('cream',[[-.05,-.085],[.0,-.085],[.075,0],[0,.085],[-.05,.085],[.025,0]],.012),x,0,s*.05)),...bolt('steel',.02,[-.055,s*.12,s*.046],s>0?'z':'-z')])];
const gemSign=()=>plate('cream',[[0,-.12],[.08,0],[0,.12],[-.08,0]],.014),gearSign=()=>gear('cream',.105,{teeth:9,depth:.014,spokes:0});
/** Указатель у развилки: две стрелки показывают в разные стороны, потому что арбитр выбирает один из двух вариантов. */
const signpost=()=>[...turned('steel',[[.42,0],[.44,.012],[.44,.05],[.4,.07],[0,.07]],{n:36}),...put(turn(gear('brass',.36,{teeth:16,depth:.05,spokes:0}),PI/2),0,.09,0),...round(()=>bolt('steel',.022,[0,.115,.24]),6),...turned('brass',[[.17,.1],[.18,.12],[.16,.2],[.1,.24],[.09,.3],[.07,.32],[0,.32]],{n:24}),...put(collar('copper',.055,1.3,{n:16}),0,.95,0),...[.62,1.18,1.56].flatMap(y=>put(collar('brass',.08,.06,{n:18}),0,y,0)),...put(collar('steel',.045,1.0,{n:14}),0,2.02,0),
 ...gauge(.07,.5,[0,.9,.06]),...block('brass',[.12,.12,.1],[0,.9,.01],{bevel:.012}),
 ...put(turn(pointer('blue',gemSign),0,-.12),.07,1.78,0),...put(turn(pointer('enamel',gearSign),0,PI+.22),-.07,2.2,0),...[1.78,2.2].flatMap(y=>block('brass',[.15,.4,.15],[0,y,0],{bevel:.02})),...put(turned('brass',[[.06,0],[.09,.02],[.09,.05],[.05,.08],[0,.08]],{n:18}),0,2.44,0)];
const vane=roomItem(()=>[...ball('cyan',.075,[0,.09,0]),...put(collar('brass',.085,.022,{n:20}),0,.09,0),...link('brass',[0,.15,0],[0,.26,0],.014),...put(sheet('brass',[[-.3,-.02],[.16,-.02],[.16,-.075],[.34,0],[.16,.075],[.16,.02],[-.3,.02],[-.38,.08],[-.34,0],[-.38,-.08]],.03),0,.24,0),...bolt('steel',.03,[0,.26,0])]);
const blinker=item(()=>[...turned('bulb',[[.045,0],[.05,.03],[.035,.075],[0,.09]],{n:14,edge:1})],null,{bulb:()=>new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})});
/** Пока арбитр выбирает, флюгер мечется между стрелками, а лампочки над ними горят по очереди. */
const choosing=()=>{const o=new THREE.Group(),top=vane(),lamps=[[.62,1.95,-.075],[-.62,2.37,.13]].map(([x,y,z])=>{const q=blinker();q.position.set(x,y,z);q.children[0].material=q.children[0].material.clone();o.add(q);return q.children[0].material});top.position.y=2.52;o.add(top);let t=0;
 o.userData.live=(k,dt)=>{t+=dt;top.rotation.y=mix(.35*sin(t*.4),PI/2+1.45*sin(t*2.4),k)-PI*.1;lamps.forEach((m,i)=>m.color.set('#ffb347').multiplyScalar(mix(.32,i===(sin(t*4.8)>0?1:0)?1.5:.4,k)))};return o};

// ─── Витрина ───
/** Стеклянный шкаф с двумя ступенями. Кубы готовых задач ставит сцена на места из SHOWCASE. */
const vitrine=()=>{const {w,d,slots}=SHOWCASE,a=w/2-.07,b=d/2-.07,top=1.46,rail=(l,at,o={})=>block('brass',l,at,{bevel:.012,...o});return [...block('steel',[w-.12,.32,d-.12],[0,.27,0],{bevel:.01}),...four(a,b,(x,z)=>[...block('brass',[.2,.2,.2],[x,.1,z],{bevel:.018,flare:.1}),...block('brass',[.18,.12,.18],[x,.44,z],{bevel:.015}),...put(collar('brass',.045,top-.5,{n:14}),x,(top+.5)/2,z),...[.62,top-.12].flatMap(y=>put(collar('copper',.062,.045,{n:14}),x,y,z)),...block('brass',[.18,.15,.18],[x,top,z],{bevel:.016}),...bolt('steel',.034,[x,top,z+Math.sign(z)*.09],z>0?'z':'-z'),...bolt('steel',.034,[x+Math.sign(x)*.09,top,z],x>0?'x':'-x'),...bolt('steel',.03,[x,.44,z+Math.sign(z)*.09],z>0?'z':'-z')]),
 ...BOTH.flatMap(s=>[...rail([w-.3,.09,.12],[0,.44,s*b]),...rail([.12,.09,d-.3],[s*a,.44,0]),...rail([w-.3,.1,.1],[0,top,s*b]),...rail([.1,.1,d-.3],[s*a,top,0]),...rail([w-.3,.07,.1],[0,.13,s*b]),...rail([.1,.07,d-.3],[s*a,.13,0])]),
 // Ступени обиты синим вельветом, у каждого куба своя подставка.
 ...block('lining',[w-.2,.05,d-.2],[0,.46,0],{bevel:.01,edge:1.2}),...block('lining',[w-.24,.38,.44],[0,.65,-.24],{bevel:.02,edge:1.25}),...block('brass',[w-.24,.02,.02],[0,.835,-.015],{bevel:.004}),...slots.flatMap(([x,y,z])=>put(turned('brass',[[.2,-.03],[.215,-.02],[.215,-.008],[.2,-.002],[0,-.002]],{n:28}),x,y,z)),
 // Стёкла, лампы под крышей и шестерёнка спереди.
 ...BOTH.flatMap(s=>[...block('glass',[w-.24,top-.55,.012],[0,(top+.46)/2,s*b],{bevel:.002,edge:1}),...block('glass',[.012,top-.55,d-.24],[s*a,(top+.46)/2,0],{bevel:.002,edge:1})]),...block('glass',[w-.24,.012,d-.24],[0,top+.02,0],{bevel:.002,edge:1}),...put(side(collar('warm',.022,w-.36,{n:10,edge:1})),0,top-.07,-b+.02),
 ...put(gear('brass',.17,{teeth:13,depth:.05}),0,.27,d/2-.03),...BOTH.flatMap(s=>[...block('brass',[.5,.18,.03],[s*.5,.28,d/2-.05],{bevel:.01}),...block('steel',[.42,.11,.03],[s*.5,.28,d/2-.042],{bevel:.006,tone:.8}),...put(side(collar('brass',.016,.16,{n:8})),s*.5,.28,d/2+.0),...bolt('steel',.022,[s*.3,.28,d/2-.028],'z')]),
 // Герб с галочкой: здесь стоят готовые задачи.
 ...put(up(turned('brass',[[.2,-.045],[.27,-.04],[.27,.04],[.2,.045]],{n:36})),0,top+.24,-b),...put(up(turned('emerald',[[0,-.038],[.2,-.038],[.225,-.03],[.225,.03],[.2,.038],[0,.038]],{n:32,edge:1.1})),0,top+.24,-b),...BOTH.flatMap(s=>put(turn(plate('cream',[[-.12,.01],[-.07,.06],[-.025,.015],[.085,.125],[.13,.08],[-.025,-.08]].map(([x,y])=>[x,y-.02]),.02),0,s>0?0:PI),0,top+.24,-b+s*.046)),...block('brass',[.7,.08,.1],[0,top+.06,-b],{bevel:.014}),...BOTH.flatMap(s=>pipe('brass',[[s*.72,top+.05,-b],[s*.6,top+.2,-b],[s*.28,top+.24,-b]],{r:.022,bend:.09,n:8,rings:null})),
 ...BOTH.flatMap(s=>put(turned('brass',[[.07,0],[.08,.012],[.05,.03],[.035,.05],[.055,.075],[.06,.1],[.04,.13],[0,.14]],{n:18}),s*a,top+.075,b)),
 // Сбоку голубая колба со шлангом, как у витрины на рисунке.
 ...put(collar('cyan',.05,.42,{n:14}),w/2+.08,.98,-.05),...[.76,1.2].flatMap(y=>[...put(turned('brass',[[.07,-.05],[.08,-.04],[.08,.04],[.07,.05],[0,.05]],{n:16}),w/2+.08,y,-.05),...link('brass',[w/2-.08,y,-.05],[w/2+.08,y,-.05],.024)]),...put(collar('brass',.035,.1,{n:12}),w/2+.08,1.28,-.05),...hose([[w/2+.08,.72,-.05],[w/2+.1,.55,-.02],[w/2+.06,.3,.05],[w/2-.06,.24,.05]],{r:.036,glow:[.25,.55]})]};

// ─── Сундук ───
/** Открытый сундук. Впереди стенка ниже, поэтому кубы видно. */
const CHEST={w:1.56,h:.62,d:1.02,open:-1.78};
const oak=(size,at,o)=>boxed(block('oak',size,at,{bevel:.012,edge:1.35,...o}),size[0]>size[1]?.7:1.6,2.1);
const chest=()=>{const {w,h,d,open}=CHEST,a=w/2-.05,b=d/2-.05,y0=.09,rails=(y,skip)=>[...BOTH.flatMap(s=>[...(s>0&&skip?[]:block('brass',[w-.34,.085,.13],[0,y,s*b],{bevel:.014})),...block('brass',[.13,.085,d-.34],[s*a,y,0],{bevel:.014})])],knob=(x,y,z,s)=>bolt('steel',.036,[x,y,z],s);
 const walls=[...block('steel',[w-.12,.05,d-.12],[0,y0,0],{tone:.5}),...[0,1].flatMap(i=>{const y=y0+.13+i*.215;return [...oak([w-.14,.205,.055],[0,y,-b],{tone:.92}),...BOTH.flatMap(s=>turn(oak([d-.14,.205,.055],[0,y,s*a],{tone:.9}),0,PI/2)),...(i?BOTH.flatMap(s=>oak([.3,.205,.055],[s*(w/2-.25),y,b])):oak([w-.14,.205,.055],[0,y,b]))]})];
 const body=[...walls,...rails(.07),...rails(h-.02,true),...BOTH.flatMap(s=>block('brass',[.34,.085,.13],[s*(w/2-.24),h-.02,b],{bevel:.014})),...BOTH.flatMap(s=>block('brass',[.075,.3,.13],[s*.45,.47,b],{bevel:.012})),...block('brass',[.86,.07,.13],[0,.335,b],{bevel:.012}),
  ...four(a,b,(x,z)=>[...block('brass',[.2,.24,.2],[x,.12,z],{bevel:.018}),...block('brass',[.2,.19,.2],[x,h-.03,z],{bevel:.018}),...block('steel',[.13,h-.2,.13],[x,h/2,z],{bevel:.01}),...[.12,h-.03].flatMap(y=>[...knob(x,y,z+Math.sign(z)*.1,z>0?'z':'-z'),...knob(x+Math.sign(x)*.1,y,z,x>0?'x':'-x')])]),
  ...put(gear('brass',.15,{teeth:12,depth:.05}),0,.17,b+.06),...BOTH.flatMap(s=>[...block('brass',[.05,.3,.02],[s*.3,.2,b+.035],{bevel:.006}),...bolt('steel',.02,[s*.3,.12,b+.045],'z')]),
  // Ручки по бокам.
  ...BOTH.flatMap(s=>pipe('brass',[[s*(w/2),.36,-.16],[s*(w/2+.1),.33,-.16],[s*(w/2+.1),.33,.16],[s*(w/2),.36,.16]],{r:.022,bend:.05,n:8,rings:null}))];
 // Крышка нарисована закрытой, петли у неё в начале координат, а потом она откинута назад.
 const lh=.26,ly=lh-.03,lid=[...[0,1,2,3].flatMap(i=>oak([w-.14,.05,(d-.14)/4-.008],[0,ly,.07+(i+.5)*(d-.14)/4],{tone:.95})),...BOTH.flatMap(s=>turn(oak([d-.14,lh-.06,.05],[-d/2,lh/2-.01,s*a],{tone:.9}),0,PI/2)),...oak([w-.14,lh-.06,.05],[0,lh/2-.01,d-.05]),...oak([w-.14,lh-.06,.05],[0,lh/2-.01,.05]),
  ...[.05,d-.05].flatMap(z=>[...block('brass',[w-.3,.08,.12],[0,lh,z],{bevel:.014}),...block('brass',[w-.3,.075,.12],[0,.02,z],{bevel:.014}),...BOTH.flatMap(s=>[...block('brass',[.2,lh+.06,.2],[s*a,lh/2+.015,z],{bevel:.018}),...knob(s*a,lh/2,z+(z>.5?.1:-.1),z>.5?'z':'-z'),...knob(s*(a+.1),lh/2,z,s>0?'x':'-x'),...bolt('steel',.036,[s*a,lh+.045,z])])]),...BOTH.flatMap(s=>[...block('brass',[.12,.08,d-.3],[s*a,lh,d/2],{bevel:.014}),...block('brass',[.12,.075,d-.3],[s*a,.02,d/2],{bevel:.014})]),...block('brass',[.16,.2,.05],[0,.03,d+.02],{bevel:.012}),
  // Внутри крышки горит трубка, она освещает кубы.
  ...put(side(collar('warm',.028,.7,{n:12,edge:1})),0,ly-.06,.42),...BOTH.flatMap(s=>put(side(collar('brass',.042,.06,{n:12})),s*.38,ly-.06,.42))];
 return [...body,...put(turn(lid,open),0,h-.01,-b-.03),...BOTH.flatMap(s=>put(side(collar('brass',.05,.2,{n:12})),s*.45,h-.02,-b-.06)),
  // Цепочки держат крышку.
  ...BOTH.flatMap(s=>link('brass',[s*(a-.07),h,.12],[s*(a-.07),1.22,-b-.03],.01))]};
const [CYAN]=CUBE_COLORS;
/** Пустые кубы для новых задач. Они только тлеют: ярко куб загорается, когда гном берёт его в руки вместе с задачей. */
const blanks=()=>[[-.45,.33,.2,.12],[.47,.33,-.2,-.1],[-.44,.33,-.2,-.14],[.02,.33,-.2,.06],[.02,.33,.2,-.08],[.47,.33,.2,.16]].flatMap((at,i)=>spareCubes(CUBE_COLORS[i],[[.4,...at],...(i===4?[[.4,-.2,.735,.02,.45]]:i===1?[[.4,.27,.735,-.08,-.3]]:[])],.5));

// ─── Машина с колбой ───
const FLASK={x:.02,y:.86,r:.47,h:.98};
/** Машина с рисунка: стол на толстых ногах, на нём колба, слева пульт с линзами, справа колонна со шлангами. */
const machine=()=>{const {x:X,y:Y,r:R,h:H}=FLASK,W=2.3,D=1.3,t=.62,top=Y+H,leg=(x,z)=>[...block('brass',[.34,.26,.34],[x,t-.1,z],{bevel:.022}),...put(collar('steel',.09,.3,{n:16}),x,.33,z),...block('brass',[.32,.2,.32],[x,.1,z],{bevel:.022,flare:.12}),...put(collar('brass',.125,.05,{n:16}),x,.23,z),...bolt('steel',.05,[x,t-.1,z+Math.sign(z)*.17],z>0?'z':'-z'),...bolt('steel',.05,[x+Math.sign(x)*.17,t-.1,z],x>0?'x':'-x'),...bolt('steel',.034,[x,.1,z+Math.sign(z)*.17],z>0?'z':'-z'),...bolt('steel',.04,[x,t+.03,z])];
 return [...four(W/2-.17,D/2-.17,leg),...block('steel',[W-.5,.16,D-.1],[0,t-.08,0],{bevel:.014}),...block('steel',[W-.14,.16,D-.5],[0,t-.08,0],{bevel:.014}),...block('steel',[W-.5,.36,D-.5],[0,.32,-.02],{tone:.75}),...[-.62,0,.62].flatMap(x=>[...block('brass',[.5,.03,D-.16],[x,t+.005,0],{bevel:.008}),...BOTH.flatMap(s=>BOTH.flatMap(q=>bolt('steel',.016,[x+q*.2,t+.02,s*(D/2-.13)])))]),
  // Впереди под столом пульт с линзой, шланги и решётка.
  ...block('brass',[.5,.5,.12],[-.28,.36,D/2-.13],{bevel:.02}),...lens(.075,[-.28,.4,D/2-.07]),...four(.2,.2,(a,b)=>bolt('steel',.022,[-.28+a,.36+b,D/2-.07],'z')),...hose([[0,.42,D/2-.16],[.12,.2,D/2-.08],[.36,.16,D/2-.08],[.5,.36,D/2-.14],[.56,.5,D/2-.16]],{r:.05,rib:.055,glow:[.36,.56]}),...block('steel',[.36,.3,.05],[.62,.32,D/2-.24],{tone:1.3}),...[0,1,2,3].flatMap(i=>block('steel',[.24,.018,.02],[.62,.24+i*.05,D/2-.21],{tone:.15,edge:1})),...put(gear('brass',.17,{teeth:12,depth:.05}),-.72,.34,D/2-.2),
  // Основание колбы: стальное кольцо, латунный пояс и четыре скобы.
  ...put(turned('steel',[[R+.12,0],[R+.13,.012],[R+.13,.12],[R+.09,.14],[0,.14]],{n:40}),X,t+.02,0),...put(turned('brass',[[R+.14,0],[R+.155,.012],[R+.155,.075],[R+.13,.09],[R+.02,.09],[R+.02,.06],[0,.06]],{n:40}),X,t+.14,0),...round(()=>bolt('steel',.02,[0,t+.18,R+.155],'z'),16).flatMap(p=>put([p],X,0,0)),...put(round(()=>block('brass',[.14,.26,.07],[0,t+.13,R+.15],{bevel:.014}),4,PI/4),X,0,0),
  ...put(turned('cyan',[[R-.03,0],[R-.03,.012],[R-.09,.02]],{n:40,edge:1}),X,Y-.02,0),...put(turned('steel',[[R-.1,0],[R-.11,.02],[0,.02]],{n:36,tone:.6}),X,Y-.02,0),
  ...put(turned('flask',[[R,0],[R,H]],{n:40}),X,Y,0),...put(round(()=>[...link('brass',[0,Y,R+.06],[0,top+.04,R+.06],.03),...[Y+.06,top-.05].flatMap(y=>put(collar('brass',.05,.09,{n:12}),0,y,R+.06))],4,PI/4),X,0,0),
  // Крышка в три яруса, под ней излучатель.
  ...put(turned('cyan',[[R-.04,-.012],[R-.01,.0]],{n:40,edge:1}),X,top,0),...put(turned('brass',[[R-.05,-.02],[R+.12,0],[R+.13,.012],[R+.13,.12],[R+.1,.14],[R-.02,.14],[R-.02,.28],[R-.06,.31],[R-.22,.31],[R-.22,.4],[R-.25,.42],[R-.31,.42],[R-.31,.52],[.1,.54],[.1,.62],[.07,.65],[0,.65]],{n:40}),X,top,0),...put(round(()=>bolt('steel',.024,[0,.066,R+.13],'z'),14),X,top,0),...put(round(()=>bolt('steel',.022,[0,.21,R-.02],'z'),12,PI/12),X,top,0),...put(turned('steel',[[R-.21,.33],[R-.2,.36],[R-.21,.39]],{n:32}),X,top,0),
  ...put([...turned('brass',[[.11,-.16],[.15,-.13],[.15,-.05],[.22,-.03],[.22,0],[.1,0]],{n:28}),...turned('steel',[[.085,-.2],[.105,-.19],[.105,-.15],[.085,-.15]],{n:24}),...turned('cyan',[[0,-.2],[.088,-.19]],{n:20,edge:1,tone:1.4})],X,top,0),
  // Слева пульт с двумя линзами.
  ...block('brass',[.4,.92,.32],[-.84,1.12,-.08],{bevel:.026}),...block('steel',[.32,.78,.02],[-.84,1.12,.082],{bevel:.006,tone:.8}),...lens(.095,[-.84,1.31,.085]),...lens(.06,[-.84,1.0,.085]),...four(.15,.38,(a,b)=>bolt('steel',.02,[-.84+a,1.12+b,.09],'z')),...block('brass',[.26,.1,.26],[-.84,1.62,-.08],{bevel:.02}),...put(turned('steel',[[.07,0],[.07,.1],[0,.1]],{n:16}),-.84,1.66,-.08),...put(turned('brass',[[.09,0],[.1,.01],[.1,.05],[.06,.08],[0,.08]],{n:18}),-.84,1.75,-.08),...pipe('copper',[[-1.0,.66,.28],[-1.0,.84,.28],[-.84,.84,.28],[-.84,.84,.05]],{r:.042,bend:.07,n:10}),...pipe('copper',[[-.84,1.56,-.2],[-.84,2.02,-.2],[-.5,2.02,-.2],[-.35,2.02,-.15]],{r:.05,bend:.11,n:12}),
  // Справа колонна с кольцами, от неё шланги к крышке и к столу.
  ...put(collar('steel',.085,1.4,{n:18}),.82,1.3,-.12),...[.72,1.02,1.72].flatMap(y=>put(turned('brass',[[.12,-.06],[.135,-.05],[.135,.05],[.12,.06],[0,.06]],{n:20}),.82,y,-.12)),...block('brass',[.26,.24,.26],[.82,1.34,-.12],{bevel:.02}),...bolt('steel',.05,[.82,1.34,.01],'z'),...put(turned('brass',[[.14,0],[.15,.012],[.15,.09],[.1,.12],[.06,.13],[.06,.2],[0,.2]],{n:20}),.82,1.95,-.12),...link('brass',[.9,1.34,-.05],[1.06,1.34,-.05],.05),
  ...hose([[.1,top+.58,0],[.42,top+.62,-.06],[.76,top+.5,-.12],[.82,2.14,-.12]],{r:.06,rib:.06}),...hose([[.94,1.9,-.16],[1.16,1.84,-.22],[1.2,1.5,-.24],[1.18,1.0,-.24],[1.02,.64,-.24]],{r:.045,rib:.05,glow:[.42,.6]}),...put(side(collar('brass',.08,.12,{n:16})),.18,top+.58,0),...gauge(.088,.7,[X,top+.22,R-.022]),
  // Свиток лежит на краю стола.
  ...put(turn(put(roll(.1,.62),0,-.31,0),0,0,PI/2-.06),.7,.78,D/2-.2)]};
const beamPaint=()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#9af4ff');g.addColorStop(.3,'#2ab8e8');g.addColorStop(1,'#0a5a86');x.fillStyle=g;x.fillRect(0,0,128,128);x.fillStyle='#d6fbff';for(let i=0;i<8;i++){x.fillRect(i*16,0,2,128);x.fillRect(0,i*16+6,128,2)}const map=new THREE.CanvasTexture(c);map.wrapS=THREE.RepeatWrapping;map.repeat.set(3,1);map.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map,transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide,toneMapped:false})};
const driver=item(()=>gear('brass',.3,{teeth:16,depth:.09}));
/** Луч с сеткой обходит образец куба, а образец медленно поворачивается. */
const scanning=()=>{const {x,y,h}=FLASK,o=new THREE.Group(),cube=new THREE.Group(),spin=driver(),ray=new THREE.Mesh(new THREE.CylinderGeometry(.08,.36,.36,40,1,true),beamPaint()),line=new THREE.Mesh(new THREE.TorusGeometry(.4,.008,6,48).rotateX(PI/2),new THREE.MeshBasicMaterial({color:'#8ff2ff',transparent:true,toneMapped:false}));
 for(const [m,...list] of spareCubes(CYAN,[[.44,0,0,0]]))for(const g of list){const q=new THREE.Mesh(g,m);q.castShadow=true;cube.add(q)}cube.position.set(x,y+.27,0);ray.position.set(x,y+h-.2-.18,0);line.position.x=x;spin.position.set(1.1,1.34,-.05);o.add(cube,ray,line,spin);let t=0;
 o.userData.live=(k,dt)=>{t+=dt;cube.rotation.y=t*.35+.7;cube.position.y=y+.27+.02*sin(t*1.3);ray.material.opacity=.5+.1*sin(t*3.1);ray.material.map.offset.x=t*.05;line.position.y=y+.27+.27*sin(t*1.1);line.material.opacity=.55+.35*cos(t*1.1)**2;spin.rotation.z=-t*.5};return o};

// ─── Корзина со свитками ───
const scrolls=()=>{const R=.36,H=.74;return [...turned('copper',[[R*.92,.02],[R*.94,.03],[R,H-.02],[R*.93,H-.02],[R*.86,.2],[0,.2]],{n:12}),...[[0,.12],[H-.11,.13]].flatMap(([y,h])=>put(turned('brass',[[R*.98,0],[R*1.08,.012],[R*1.08,h-.012],[R*.98,h]],{n:36}),0,y,0)),...[.06,H-.045].flatMap(y=>round(()=>bolt('steel',.024,[0,y,R*1.075],'z'),10)),...round(()=>block('bronze',[.045,H-.24,.02],[0,H/2,R*.965],{bevel:.006}),6,PI/6),...round(()=>[.25,.5].flatMap(y=>bolt('brass',.011,[0,y,R*.985],'z',{n:6})),6,PI/6),
 ...[[.1,1.0,-.12,.06,.15,.12],[.085,.86,.13,.03,-.17,.05],[.09,.95,.02,-.15,.04,-.17],[.07,.78,-.15,-.12,.2,-.1],[.075,.9,.16,-.11,-.12,-.14]].flatMap(([r,l,x,z,tx,tz],i)=>put(turn(turn(roll(r,l),0,i*1.9),tz,0,tx),x,.24,z))]};

// ─── Шестерёнки ───
/** Передача у участка, где куют код: три колеса зацеплены зубьями, а поршень крутит большое. Середины колёс посчитаны так, чтобы зубья сходились. */
const near=(a,b)=>a+.8*b+.014,polar=([x,y],d,a)=>[x+cos(a)*d,y+sin(a)*d];
const WHEELS=(()=>{const big={r:.62,n:20,at:[-.22,1.02]},mid={r:.372,n:12},low={r:.248,n:8},a=50/180*PI,b=152/180*PI;mid.at=polar(big.at,near(big.r,mid.r),a);low.at=polar(mid.at,near(mid.r,low.r),b);return {big,mid,low,a,b}})(),CRANK={r:.2,rod:.5,z:.17};
const stand=()=>{const {big,mid,low}=WHEELS,W=1.7,top=2.5,axle=([x,y])=>[...face(collar('steel',.05,.34,{n:14}),'z',[x,y,0]),...BOTH.flatMap(s=>face(collar('brass',.085,.05,{n:16}),'z',[x,y,s*.16]))];return [...block('steel',[W+.14,.12,.62],[0,.06,0],{bevel:.016}),...block('brass',[W+.2,.05,.68],[0,.03,0],{bevel:.012}),...four(W/2,.24,(x,z)=>bolt('brass',.034,[x,.12,z])),
 // Задняя рама: стойки, балки и подкосы. Колёса сидят перед ней.
 ...BOTH.flatMap(s=>[...block('steel',[.13,top-.1,.14],[s*(W/2-.04),(top+.1)/2,-.16],{bevel:.012}),...[.2,1.05,top-.1].flatMap(y=>block('brass',[.19,.16,.2],[s*(W/2-.04),y,-.16],{bevel:.016})),...[.2,1.05,top-.1].flatMap(y=>bolt('steel',.034,[s*(W/2-.04),y,-.06],'z')),...link('brass',[s*(W/2-.04),.95,-.13],[s*(W/2-.04),.14,.22],.032),...block('brass',[.14,.08,.14],[s*(W/2-.04),.15,.22],{bevel:.014})]),...block('brass',[W,.14,.16],[0,top,-.16],{bevel:.016}),...[-.5,0,.5].flatMap(x=>bolt('steel',.03,[x,top,-.08],'z')),...[big,mid,low].flatMap(q=>[...block('steel',[W-.1,.09,.08],[0,q.at[1],-.18],{bevel:.01}),...axle(q.at)]),
 // Цилиндр с поршнем справа, над ним прибор, а сверху свисток.
 ...put(side(collar('copper',.13,.34,{n:20})),.68,big.at[1],CRANK.z+.03),...[.52,.85].flatMap(x=>put(side(collar('brass',.155,.05,{n:20})),x,big.at[1],CRANK.z+.03)),...block('brass',[.12,.16,.34],[.8,big.at[1],0],{bevel:.014}),...pipe('copper',[[.7,big.at[1]-.1,CRANK.z+.03],[.7,.42,CRANK.z+.03],[.7,.42,-.05]],{r:.035,bend:.08,n:9}),...gauge(.085,.66,[.3,.3,.2]),...block('brass',[.2,.24,.12],[.3,.24,.14],{bevel:.016}),...link('copper',[.3,.24,.12],[.68,.42,0],.026),
 ...put([...turned('brass',[[.06,0],[.07,.01],[.07,.05],[.04,.07],[.04,.16],[.075,.18],[.075,.3],[.04,.36],[0,.36]],{n:16}),...put(collar('steel',.05,.03,{n:14}),0,.17,0)],.55,top+.06,-.16),...put(collar('cyan',.045,.3,{n:14}),-.5,top+.24,-.16),...[.09,.39].flatMap(y=>put(collar('brass',.062,.05,{n:16}),-.5,top+y,-.16))]};
const wheelOf=(paint,{r,n},pin)=>item(()=>[...gear(paint,r,{teeth:n,depth:.1,spokes:r>.5?6:r>.3?5:0}),...(pin?[...face(turned('steel',[[.3,0],[.31,.012],[.31,.04],[.28,.05],[0,.05]],{n:32}),'z',[0,0,.04]),...face(collar('brass',.045,.14,{n:14}),'z',[CRANK.r,0,.14])]:[])]);
const bigWheel=wheelOf('brass',WHEELS.big,true),midWheel=wheelOf('copper',WHEELS.mid),lowWheel=wheelOf('iron',WHEELS.low);
const rod=item(()=>[...up(sheet('iron',[[0,-.045],[CRANK.rod,-.032],[CRANK.rod,.032],[0,.045]],.04)),...[0,CRANK.rod].flatMap(x=>face(collar('brass',.06,.06,{n:16}),'z',[x,0,0]))]),slider=item(()=>[...block('brass',[.1,.1,.08],[0,0,-.02],{bevel:.012}),...link('iron',[0,0,-.01],[.42,0,-.01],.026)]);
/** Колёса крутятся, пока на участке куют код. */
const turning=()=>{const {big,mid,low,a,b}=WHEELS,o=new THREE.Group(),[A,B,C,arm,slide]=[bigWheel(),midWheel(),lowWheel(),rod(),slider()],step=q=>TURN/q.n;for(const [g,q] of [[A,big],[B,mid],[C,low]])g.position.set(...q.at,0);arm.position.z=slide.position.z=CRANK.z+.03;slide.position.y=big.at[1];o.add(A,B,C,arm,slide);let t=.4;
 o.userData.live=(k,dt)=>{t+=dt*k*1.15;const next=(turn,from,to,dir)=>dir+PI+step(to)/2-(turn-dir)*from.n/to.n,A1=-t,B1=next(A1,big,mid,a),C1=next(B1,mid,low,b);A.rotation.z=A1;B.rotation.z=B1;C.rotation.z=C1;const x=big.at[0]+cos(A1)*CRANK.r,y=big.at[1]+sin(A1)*CRANK.r,rise=big.at[1]-y,run=sqrt(CRANK.rod**2-rise**2);arm.position.x=x;arm.position.y=y;arm.rotation.z=Math.atan2(rise,run);slide.position.x=x+run};return o};

// ─── Сборка ───
export const LANDMARKS={bell:roomItem(arch,DARK,ENAMEL),plant:roomItem(plant,DARK,{...EXTRA,soil:plain('#4a3022',{roughness:1})}),signpost:roomItem(signpost,DARK,ENAMEL),vitrine:item(vitrine,DARK,{...ENAMEL,lining:velvet('#22335f')}),chest:withCubes(item(chest,DARK,{oak:timber('#74452a')}),blanks),machine:item(machine,DARK,{...EXTRA,...PAPER,flask:()=>new THREE.MeshStandardMaterial({color:'#7fe4ff',vertexColors:true,transparent:true,opacity:.2,roughness:.05,metalness:.1,emissive:'#0a7fb0',emissiveIntensity:.5,depthWrite:false})}),scrolls:item(scrolls,DARK,PAPER),gears:item(stand,DARK,EXTRA)};
/** Подвижные части. У того, что собрано, есть userData.live(насколько место занято, сколько прошло секунд). */
export const LIVE={bell:ringing,signpost:choosing,machine:scanning,gears:turning};
