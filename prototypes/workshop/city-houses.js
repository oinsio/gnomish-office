// Дома города: ближние кварталы из стекла и стали и дальние башни за рекой.
import * as THREE from 'three';import {heap,rect,ring,cut,dice} from './city-heap.js';import {SKIN,GROUND,outdoor,shadow} from './city-light.js';import {site,out,streets,river,heart} from './city-site.js';
const {PI,sin,round,max,hypot}=Math,G=GROUND;
const STEEL=['#3d4854','#4a5664','#2f3a47'],PALE=['#c3ccd4','#aeb9c4','#d5dade'],WARM=['#a58e74','#8d99a6'],LINE=['#5fd0ff','#ffb765','#9fe8ff','#6fe3d2'];
// ─── Ближний дом ───
/** Вещи на крыше: вентиляция, надстройка и мачта. */
const rooftop=(k,x,z,w,d,y,rand)=>{k.prism(rect(x+(rand()-.5)*w*.3,z+(rand()-.5)*d*.3,w*.34,d*.3),y,y+1.1+rand()*.9,{color:'#68737f',roof:'#59636e'});for(let i=0;i<3;i++)k.prism(rect(x+(rand()-.5)*w*.66,z+(rand()-.5)*d*.66,1.1,.8),y,y+.5+rand()*.3,{color:'#8a949e',roof:'#7b858f'})};
/** Край крыши: парапет и тонкая линия света под ним. */
const crown=(k,foot,y,color,line)=>{const c=foot.reduce((s,p)=>[s[0]+p[0]/foot.length,s[1]+p[1]/foot.length],[0,0]),grow=e=>foot.map(([x,z])=>{const l=hypot(x-c[0],z-c[1]);return [x+(x-c[0])*e/l,z+(z-c[1])*e/l]});k.prism(grow(.16),y-.1,y+.62,{color,roof:'#525c67'});if(line)k.prism(grow(.19),y-.22,y-.1,{color:line,style:SKIN.light,glow:1,roof:false})};
/** Зелень на крыше: низкий вал листвы вдоль края. */
const hedge=(k,foot,y)=>k.prism(foot,y,y+.55,{color:'#4f7a4c',style:SKIN.leaves,roof:'#5b8a55',roofStyle:SKIN.leaves});
/** Сад на крыше: газон, по краям живая изгородь, а на газоне несколько кустов. */
const garden=(k,x,z,w,d,y,rand)=>{const top=y+.14;k.prism(rect(x,z,w,d),y,top,{color:'#727d88',roof:'#5b8a55',roofStyle:SKIN.leaves});for(const s of [-1,1])hedge(k,rect(x,z+s*(d/2-.3),w,.5),top);for(let i=Math.round(w*d/14);i>0;i--){const r=.35+rand()*.35;k.prism(ring(x+(rand()-.5)*(w-2*r-.4),z+(rand()-.5)*(d-2*r-1.6),r,r,9),top,top+r*1.3,{color:'#4f7a4c',style:SKIN.leaves,roof:'#6a9a5c',roofStyle:SKIN.leaves,shape:t=>[1-.45*t*t],steps:3})}};
/** Что стоит на плоской крыше: сад или вентиляция. */
const crest=(k,x,z,w,d,y,rand)=>rand()<.5?garden(k,x,z,w*.8,d*.8,y,rand):rooftop(k,x,z,w*.8,d*.8,y,rand);
/** Первый этаж: высокие витрины и козырёк над ними. */
const ground=(k,foot,seed,high=3.9)=>{k.prism(foot,G,G+.35,{color:'#59626d',roof:false});k.prism(foot,G+.35,G+high,{style:SKIN.shop,seed,pane:2.3,floor:high,color:'#39434e',roof:'#6d7782'})};
const inset=(x,z,w,d,e)=>rect(x,z,w-2*e,d-2*e);
/** На сколько каждый следующий уступ дома отступает от прежнего. */
const STEP=3.4;
/** Проход между домами: самый узкий и насколько он бывает шире. В него помещаются два дрона рядом. */
const GAP={least:5.6,more:1.8};
const KINDS=[
 // Стеклянная плита на витринном этаже.
 (k,x,z,w,d,h,s,rand)=>{ground(k,rect(x,z,w,d),s);const foot=cut(inset(x,z,w,d,.7),.5);k.prism(foot,G+3.9,h,{style:SKIN.curtain,seed:s,color:STEEL[rand()*3|0]});crown(k,foot,h,STEEL[1],LINE[rand()*4|0]);crest(k,x,z,w,d,h+.6,rand)},
 // Уступы с зелёными террасами.
 (k,x,z,w,d,h,s,rand)=>{ground(k,rect(x,z,w,d),s);const color=PALE[rand()*3|0];let y=G+3.9,e=0;for(let i=0;i<3;i++){const top=i===2?h:y+round((h-y)/(3-i)/3.2)*3.2,foot=inset(x+e*.5,z,w-e,d-e*.4,.3);k.prism(foot,y,max(top,y+3.2),{style:SKIN.ribbon,seed:s+i*.1,color,roof:'#8d969f'});y=max(top,y+3.2);if(i<2)garden(k,x-w/2+e+STEP/2+.15,z,STEP-.5,(d-e*.4)*.8,y,rand);e+=STEP}crown(k,inset(x+(e-STEP)*.5,z,w-e+STEP,d-(e-STEP)*.4,.3),y,color,null)},
 // Частые стальные рёбра и срезанные углы.
 (k,x,z,w,d,h,s,rand)=>{const foot=cut(rect(x,z,w,d),1.6);ground(k,cut(inset(x,z,w,d,.5),1.4),s);k.prism(foot,G+3.9,h,{style:SKIN.fins,seed:s,pane:1.2,color:[...STEEL,...WARM][rand()*5|0]});crown(k,foot,h,'#414c58',LINE[rand()*4|0]);crest(k,x,z,w,d,h+.6,rand)},
 // Скруглённый дом с белыми поясами.
 (k,x,z,w,d,h,s,rand)=>{const foot=cut(rect(x,z,w,d),4.2,7);ground(k,cut(inset(x,z,w,d,.8),3.8,7),s);k.prism(foot,G+3.9,h,{style:SKIN.ribbon,seed:s,round:true,color:PALE[rand()*3|0],roof:'#98a1aa'});crown(k,foot,h,'#c9d1d8',rand()>.5?LINE[0]:null);crest(k,x,z,w*.9,d*.9,h+.6,rand)},
 // Две части разной высоты, между ними тёмная щель, а наверху мост.
 (k,x,z,w,d,h,s,rand)=>{ground(k,rect(x,z,w,d),s);const a=w*.44,b=rect(x-w*.27,z,a,d-1),c=rect(x+w*.27,z,a,d-3),low=max(h*.68,8);k.prism(b,G+3.9,h,{style:SKIN.curtain,seed:s,color:STEEL[0]});k.prism(c,G+3.9,low,{style:SKIN.frame,seed:s+.3,color:PALE[rand()*3|0],pane:2});k.prism(rect(x,z,w*.14,d*.55),G+3.9,low+1,{color:'#27303a'});crown(k,b,h,STEEL[1],LINE[rand()*4|0]);crown(k,c,low,'#b9c2cb',null);garden(k,x+w*.27,z,a*.86,(d-3)*.86,low+.6,rand);rooftop(k,x-w*.27,z,a*.8,d*.8,h+.6,rand)},
 // Рама с глубокими окнами.
 (k,x,z,w,d,h,s,rand)=>{ground(k,inset(x,z,w,d,.3),s);k.prism(rect(x,z,w,d),G+3.9,h,{style:SKIN.frame,seed:s,pane:2.2,color:[...PALE,...WARM,STEEL[1]][rand()*6|0]});crown(k,rect(x,z,w,d),h,'#a8b2bc',rand()>.6?LINE[1]:null);crest(k,x,z,w,d,h+.6,rand)}];
/** Кварталы: между каждыми двумя улицами стоит несколько домов с проходами. Чем дальше от цеха, тем дома выше. Вокруг самой площади домов нет, там парк из city-site.js. */
const blocks=()=>{const {x:xs,z:zs,half,quay}=streets(),edge=[[-xs[2]-50,-xs[2]],[-xs[2],-xs[1]],[-xs[1],-xs[0]],[-xs[0],xs[0]],[xs[0],xs[1]],[xs[1],xs[2]],[xs[2],xs[2]+50]],rows=[[quay,zs[0]],[zs[0],zs[1]],[zs[1],zs[2]],[zs[2],zs[2]+50]],list=[];for(const [x0,x1] of edge)for(const [z0,z1] of rows){if(x0>=-xs[1]&&x1<=xs[1]&&z0<zs[1])continue;list.push([x0+half+.8,x1-half-.8,z0+half+.8,z1-half-.8])}return list};
const near=()=>{const k=heap(),lots=[],rand=dice(4711);let last=-1;for(const [x0,x1,z0,z1] of blocks()){const nx=max(1,round((x1-x0)/19)),nz=max(1,round((z1-z0)/18)),w=(x1-x0)/nx,d=(z1-z0)/nz;for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x0+(i+.5)*w,z=z0+(j+.5)*d,r=max(Math.abs(x)-site.x,Math.abs(z)-site.z),tall=r<62?9+rand()*10:r<90?13+rand()*17:18+rand()**1.5*30,h=G+3.9+round(tall/3.2)*3.2;let t=rand()*KINDS.length|0;if(t===last)t=(t+1)%KINDS.length;last=t;const a=w-GAP.least-rand()*GAP.more,b=d-GAP.least-rand()*GAP.more;lots.push({x,z,w:a,d:b,top:h});KINDS[t](k,x,z,a,b,h,rand(),rand)}}return {geometry:k.done(),lots}};
// ─── Дальние башни ───
/** Башни, по которым узнают город. Каждая стоит в своём месте и не похожа на соседей. Этажи у них мельче, чтобы они казались дальше. */
const FAR=.5,fine={floor:3.2*FAR,pane:1.7*FAR},LANDMARKS=[
 // Игла: тонкая башня с двумя площадками и шпилем.
 [-66,-152,(k,x,z)=>{k.prism(ring(x,z,4.2,4.2,24),G,7,{style:SKIN.shop,seed:.3,...fine,round:true});k.prism(ring(x,z,3,3,18),7,46,{style:SKIN.fins,seed:.2,...fine,round:true,color:'#c5ced6',steps:6,shape:t=>[1-.62*Math.sqrt(t)]});for(const [y,r,t] of [[39,4.3,2.4],[46,2.6,1.3]]){k.prism(ring(x,z,r*.62,r*.62,24),y-t*.7,y,{color:'#dfe5ea',roof:false,shape:u=>[1+.61*u],steps:3});k.prism(ring(x,z,r,r,24),y,y+t*.6,{style:SKIN.shop,seed:.4,...fine,round:true});k.prism(ring(x,z,r*1.02,r*1.02,24),y+t*.6,y+t*.72,{color:LINE[0],style:SKIN.light})}k.prism(ring(x,z,.5,.5,10),46,62,{color:'#d3dbe2',shape:t=>[1-.85*t],steps:3})}],
 // Винтовая башня: каждый этаж чуть повёрнут.
 [-27,-146,(k,x,z)=>{k.prism(cut(rect(x,z,13,13),2.4,4),G,46,{style:SKIN.curtain,seed:.61,...fine,round:true,color:'#4d6a80',steps:26,shape:t=>[1-.3*t,t*1.75]});k.prism(cut(rect(x,z,9,9),1.7,4),46,48.5,{color:LINE[0],style:SKIN.light,glow:.5,shape:t=>[1-.25*t,1.75+t*.1]})}],
 // Две башни и мост между ними.
 [20,-150,(k,x,z)=>{for(const q of [-1,1]){const foot=cut(rect(x+q*6.6,z,7.6,9),1.5);k.prism(foot,G,38+q*4,{style:SKIN.fins,seed:.37+q*.1,...fine,color:'#8f9daa'});k.prism(foot,38+q*4,40+q*4,{color:'#b9c4ce',shape:t=>[1-.34*t]})}k.prism(rect(x,z,6.4,5),24,27.2,{style:SKIN.shop,seed:.9,...fine,color:'#ccd5dd'});k.prism(rect(x,z,6.4,5.3),23.6,24,{color:LINE[1],style:SKIN.light})}],
 // Парус: плита, одна сторона которой плавно уходит вверх.
 [58,-156,(k,x,z)=>{k.prism(cut(rect(x,z,15,7),1.4,3),G,44,{style:SKIN.ribbon,seed:.71,...fine,round:true,color:'#dde4ea',steps:16,shape:t=>[1-.66*t**1.9,0,5.2*t**1.9]})}],
 // Башня с кольцом наверху.
 [97,-148,(k,x,z)=>{k.prism(ring(x,z,5.4,5.4,26),G,33,{style:SKIN.curtain,seed:.15,...fine,round:true,color:'#3f566a',steps:8,shape:t=>[1-.12*sin(t*PI)]});k.add(new THREE.TorusGeometry(5.6,.7,10,44),{color:'#d3dce4'},new THREE.Matrix4().makeTranslation(x,39.5,z));k.add(new THREE.TorusGeometry(5.6,.2,6,44),{color:LINE[0],style:SKIN.light},new THREE.Matrix4().makeTranslation(x,39.5,z+.66))}],
 // Ступенчатая башня с огнём на вершине.
 [-107,-150,(k,x,z)=>{let y=G;for(const [w,t] of [[15,15],[11,12],[7.4,9],[4,5]]){const foot=cut(rect(x,z,w,w),w*.12);k.prism(foot,y,y+t,{style:SKIN.frame,seed:w*.07,...fine,pane:1.1,color:'#9aa7b3'});y+=t}k.prism(rect(x,z,1.4,1.4),y,y+6,{color:LINE[1],style:SKIN.light,shape:t=>[1-.8*t]})}]];
/** Дальний берег. Там, где с мостов выходят улицы, домов нет. Сначала идёт низкая набережная, за ней кварталы и узнаваемые башни. heights — самые высокие дома по ширине берега, по ним вода знает, что отражать. lots — что мешает там пройти. */
export const SHORE={width:420,bins:210};
const far=()=>{const k=heap(),lots=[],{x:[,bridge]}=streets(),towers=LANDMARKS.map(([x,z,make])=>[...out(x,z),make]),rand=dice(90210),heights=new Float32Array(SHORE.bins).fill(3),mark=(x,w,h)=>{for(let b=0;b<SHORE.bins;b++){const at=(b+.5)/SHORE.bins*SHORE.width-SHORE.width/2;if(Math.abs(at-x)<w/2)heights[b]=max(heights[b],h)}};
 for(const [row,low,high,wide] of [[-101,4,9,9],[-117,7,16,8.5],[-133,10,24,8.5],[-173,14,30,9.5],[-190,16,36,10]])for(let from=-205,w;from<205;from+=w+GAP.least+rand()*GAP.more){w=wide*(.8+.4*rand());const x=from+w/2,z=row-site.z,d=7+rand()*3,h=(low+(high-low)*rand()**1.4)*(1-.3*Math.abs(x)/205);if(towers.some(([a,b])=>hypot(a-x,b-z)<17)||Math.abs(Math.abs(x)-bridge)<w/2+8)continue;const s=rand(),foot=cut(rect(x,z,w,d),[.01,1.1,1.8][rand()*3|0]),style=[SKIN.curtain,SKIN.fins,SKIN.frame,SKIN.ribbon][rand()*4|0],color=[...STEEL,...PALE,...WARM][rand()*8|0];k.prism(foot,G,h,{style,seed:s,...fine,pane:style===SKIN.frame?1.1:.9,color});if(s>.55)k.prism(rect(foot[0][0]*.5+foot[3][0]*.5+w*.35,z,w*.36,d*.4),h,h+1.4,{color:'#77828d'});if(s>.7)k.prism(foot,h,h+.22,{color:LINE[s*40&3],style:SKIN.light,glow:.8});mark(x,w,h);lots.push({x,z,w,d,top:h})}
 for(const [x,z,make] of towers){make(k,x,z);mark(x,9,40);lots.push({x,z,r:9,top:40})}
 return {geometry:k.done(),heights,lots}};
/** Окраины: низкие дома вокруг города. С земли их почти не видно, а с дрона видно, что город не обрывается. Чем дальше дом, тем он ниже. */
const outskirts=()=>{const k=heap(),rand=dice(3307),step=21,water=river();for(let x=-430;x<=430;x+=step)for(let z=-470;z<=400;z+=step){const r=hypot(x-heart()[0],z-heart()[1]);if(max(Math.abs(x)-190-site.x,z-195-site.z,-212-site.z-z)<0||r>435||z<water.near+12&&z>water.far-12||rand()<.16)continue;const a=x+(rand()-.5)*6,b=z+(rand()-.5)*6,h=(5+11*rand()**1.6)*(1-.55*(r-190)/250);k.prism(rect(a,b,9+rand()*7,8+rand()*7),G,G+h,{style:[SKIN.ribbon,SKIN.frame,SKIN.curtain][rand()*3|0],seed:rand(),color:[...STEEL,...PALE,...WARM][rand()*8|0]})}return k.done()};
/** Дома города. Дальний берег теней не бросает: через реку они тянулись бы до самого цеха. */
export const houses=()=>{const g=new THREE.Group(),{geometry:a,lots}=near(),{geometry,heights,lots:across}=far(),close=new THREE.Mesh(a,outdoor),away=new THREE.Mesh(geometry,outdoor),edge=new THREE.Mesh(outskirts(),outdoor),shade=new THREE.Mesh(a,shadow);for(const o of [close,away,edge,shade])o.frustumCulled=false;shade.renderOrder=-1;shade.layers.set(2);g.add(close,away,edge,shade);g.userData={heights,shade,solids:[...lots,...across]};return g};
