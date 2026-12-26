// Курпешки: узкие стёганые матрасы с ватой. В Средней Азии их стелют на пол, чтобы сидеть и спать, а днём складывают стопкой. Рядом кладут небольшие подушки и валики.
// Гном спит на боку головой к -Z и лицом к X. Начало координат там, где у него таз, поэтому курпешка сдвинута к голове.
import {block,bolt,collar,face,gear,item,put,turn} from './metal.js';
import {boxed,cord,edge,felt,mix,pillow,quilt,sag,smooth,soft,velvet,woven} from './soft.js';

const {PI,sin,cos,abs,exp,min,max,hypot}=Math,BOTH=[-1,1];
/** Ширина, длина и толщина курпешки, и на сколько её середина сдвинута от начала координат. */
export const MAT={w:1.04,l:2.2,h:.13,x:.06,z:-.3};
/** Высота, на которой лежит гном: он немного проминает вату. */
export const TOP=.085;

// ─── Стёжка ───
/** Вату держат стежки рядами, через один сдвинутые. Каждый стежок стягивает ткань в ямку, от неё расходятся складки. */
const GAP=[.173,.183],tacked=(x,z)=>{const j=Math.round(z/GAP[1]);let near=9;for(const k of [j-1,j,j+1]){const off=k%2?GAP[0]/2:0,i=Math.round((x-off)/GAP[0]);near=min(near,hypot(x-i*GAP[0]-off,z-k*GAP[1]))}const row=abs(sin(z/GAP[1]*PI))**.5;return (1-.95*exp(-((near/.036)**2)))*mix(.72,1,min(1,near/.09))*mix(.86,1,row)};
/** Подушка с вмятиной от головы. */
const POST={w:.94,l:.62,h:.2,x:.04,z:-.72},headrest=(paint,piping)=>{const {w,l,h}=POST,head=(x,z)=>exp(-(((x-.02)/.3)**2)-(((z-.14)/.24)**2));return put([...quilt(paint,[w,l],h,{n:[34,26],soften:.13,corner:.1,dent:(x,z)=>.15*head(x,z),tone:(x,z)=>mix(1,.8,head(x,z))}),...cord(piping,t=>{const [x,z,nx,nz]=edge(w-.015,l-.015,.095)(t);return [x,.03,z,nx,nz]},{r:.013})],POST.x,.08,POST.z)};
const mat=()=>[...put(quilt('cloth',[MAT.w,MAT.l],MAT.h,{puff:tacked,n:[54,108],soften:.075,corner:.07}),MAT.x,0,MAT.z),...put(cord('piping',t=>{const [x,z,nx,nz]=edge(MAT.w-.008,MAT.l-.008,.068)(t);return [x,.045,z,nx,nz]},{n:140,r:.015}),MAT.x,0,MAT.z),...headrest('pillow','piping')];

// ─── Стопка на сундуке ───
/** Курпешка, сложенная вчетверо: сбоку видны сгибы. */
const folded=(paint,y,i)=>{const w=1.0,d=.62,h=.135,n=3,fold=v=>abs(sin(v*n*PI))**.5;return put(turn(boxed(soft(paint,60,22,(u,v)=>{const [x,z,nx,nz]=edge(w-.02*i,d,.07)(u);if(v<.62){const t=v/.62,b=.022*fold(t)-.004+.006*sag(x*4,t*5,i);return [x+nx*b,t*h,z+nz*b]}const q=(v-.62)/.38;return [x*(1-q),h+.012*(1-(1-q)**2),z*(1-q)]},(u,v)=>v<.62?mix(.4,1,fold(v/.62)):1),1/MAT.w,1/MAT.l),0,.03*sin(i*3)),.02*sin(i*5),y,.012*cos(i*4))};
const chest=()=>{const w=1.16,d=.78,h=.36;return [...block('wood',[w-.06,h-.1,d-.06],[0,.05+(h-.1)/2,0],{bevel:.01}),...[.12,.22].flatMap(y=>block('steel',[w-.05,.012,d-.05],[0,y,0],{tone:.35,edge:1})),...block('wood',[w,.06,d],[0,h-.02,0],{bevel:.014,edge:1.8}),...BOTH.flatMap(a=>BOTH.flatMap(b=>[...block('brass',[.11,h-.02,.11],[a*(w/2-.05),h/2,b*(d/2-.05)],{bevel:.012}),...[.08,.26].flatMap(y=>[...bolt('brass',.016,[a*(w/2-.05),y,b*(d/2+.005)],b>0?'z':'-z'),...bolt('brass',.016,[a*(w/2+.005),y,b*(d/2-.05)],a>0?'x':'-x')])])),...put(gear('brass',.11,{teeth:12,depth:.04}),0,.17,d/2-.015),...BOTH.flatMap(s=>[...block('brass',[.07,.2,.02],[s*.3,.2,d/2-.025],{bevel:.005}),...bolt('brass',.012,[s*.3,.14,d/2-.015],'z'),...bolt('brass',.012,[s*.3,.25,d/2-.015],'z')])]};
/** Валик лежит вдоль X. */
const bolster=(paint,l,r)=>{const end=s=>soft('piping',20,4,(u,v)=>{const a=-s*u*2*PI,q=r*.9*(1-v);return [s*(l/2+.03*(1-(1-v)**2)),sin(a)*q,cos(a)*q]},(u,v)=>mix(.6,1,v));return [...soft(paint,36,16,(u,v)=>{const a=-u*2*PI,t=v*2-1,q=r*(1-.12*t**6)*(1+.02*sin(u*2*PI*9));return [t*l/2,sin(a)*q,cos(a)*q]},(u,v)=>mix(.7,1,smooth(0,.12,v)*smooth(1,.88,v))),...end(1),...end(-1),...BOTH.flatMap(s=>face(collar('brass',.03,.02,{n:14}),s>0?'x':'-x',[s*(l/2+.035),0,0]))]};
const stack=()=>{const base=.37,at=['gears','tools','cubes','gears','tools'];return [...chest(),...at.flatMap((p,i)=>folded(p,base+i*.145,i)),...put(turn(bolster('wine',.72,.115),0,.12),-.04,base+at.length*.145+.12,-.06),...put(turn(pillow('gold',.42,.36,.16,{piping:'piping'}),-1.15,.35),.12,base+at.length*.145+.2,.13)]};

// ─── Узоры ───
// Узоры у гномов свои, фабричные: шестерёнки, кубы задач и инструменты. У всех курпешек кайма с заклёпками.
/** Рисунок квадратный, а курпешка длинная. Поэтому узор рисуют в мерках ткани: ширина 1, длина LONG. */
const LONG=MAT.l/MAT.w,cloth=draw=>(x,s)=>{x.save();x.scale(s,s/LONG);x.lineJoin='round';draw(x);x.restore()};
const shape=(x,color,points)=>{x.fillStyle=color;x.beginPath();points.forEach((p,i)=>x[i?'lineTo':'moveTo'](...p));x.closePath();x.fill()},disk=(x,color,cx,cy,r)=>{x.fillStyle=color;x.beginPath();x.arc(cx,cy,r,0,7);x.fill()};
/** Кайма: две полоски, между ними ряд заклёпок. */
const border=(x,ground,band,line,rivet)=>{const lay=(m,c)=>{x.fillStyle=c;x.beginPath();x.rect(0,0,1,LONG);x.rect(m,m,1-2*m,LONG-2*m);x.fill('evenodd')};lay(.155,line);lay(.143,band);lay(.047,line);lay(.035,ground);const at=.095,step=.09,nx=Math.round((1-2*at)/step),ny=Math.round((LONG-2*at)/step),dot=(a,b)=>{disk(x,ground,a,b,.026);disk(x,rivet,a,b,.019);disk(x,'#ffffff70',a-.005,b-.006,.007)};for(let i=0;i<=nx;i++)for(const b of [at,LONG-at])dot(at+i*(1-2*at)/nx,b);for(let i=1;i<ny;i++)for(const a of [at,1-at])dot(a,at+i*(LONG-2*at)/ny)};
/** Шестерёнка: зубья, спицы и втулка. */
const cog=(x,cx,cy,r,color,inside,{teeth=12,turn=0,spokes=5}={})=>{shape(x,color,Array.from({length:teeth*4},(_,i)=>{const a=turn+(i-1.5+(i%4===0?.35:i%4===3?-.35:0))/(teeth*4)*2*PI,q=i%4===1||i%4===2?r:r*.82;return [cx+cos(a)*q,cy+sin(a)*q]}));disk(x,inside,cx,cy,r*.62);x.strokeStyle=color;x.lineWidth=r*.13;for(let i=0;i<spokes;i++){const a=turn+i*2*PI/spokes;x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+cos(a)*r*.66,cy+sin(a)*r*.66);x.stroke()}disk(x,color,cx,cy,r*.24);disk(x,inside,cx,cy,r*.1)};
/** Большие и малые шестерёнки сцеплены друг с другом. */
const gears=cloth(x=>{const ground='#17203f',brass='#c98f2e',red='#a62d1f',cream='#eadcbc';x.fillStyle=ground;x.fillRect(0,0,1,LONG);
 for(let i=0;i<5;i++){const y=.21+i*.43,s=i%2?1:-1;cog(x,.5+s*.115,y,.2,i%2?red:brass,ground,{teeth:14,turn:i*.11});cog(x,.5-s*.2,y+.12,.132,cream,ground,{teeth:10,turn:.17,spokes:4});cog(x,.5-s*.23,y-.125,.082,i%2?brass:red,ground,{teeth:8,turn:.2,spokes:3})}border(x,ground,'#7d1f1b',brass,cream)});
/** Кубы задач сложены в столбики, и на каждой грани горит ромб. */
const cubes=cloth(x=>{const R=.118,H=R*3**.5/2,ground='#0d2c33',sets=[['#5fc3cc','#1f7c8a','#124a55'],['#dcb765','#ad7722','#6d4714'],['#9c82d6','#5b3d9c','#382366']],rhomb=(cx,cy,a,b,color)=>shape(x,color,[[cx-a[0],cy-a[1]],[cx+b[0],cy+b[1]],[cx+a[0],cy+a[1]],[cx-b[0],cy-b[1]]]);x.fillStyle=ground;x.fillRect(0,0,1,LONG);
 for(let r=-1;r<14;r++)for(let c=-1;c<6;c++){const cx=(c+(r%2?.5:0))*2*H+.09,cy=r*R*1.5+.06,[top,left,right]=sets[((c*2+r+(r%2?1:0))%3+3)%3],u=[H,R/2],v=[-H,R/2],d=[0,R],face=(p,q,color,lamp)=>{shape(x,color,[[cx,cy],[cx+p[0],cy+p[1]],[cx+p[0]+q[0],cy+p[1]+q[1]],[cx+q[0],cy+q[1]]]);const mx=cx+(p[0]+q[0])/2,my=cy+(p[1]+q[1])/2,k=.27;shape(x,lamp,[[mx+(p[0]+q[0])*k,my+(p[1]+q[1])*k],[mx+(p[0]-q[0])*k,my+(p[1]-q[1])*k],[mx-(p[0]+q[0])*k,my-(p[1]+q[1])*k],[mx-(p[0]-q[0])*k,my-(p[1]-q[1])*k]])};
  face([H,-R/2],[-H,-R/2],top,'#fff6dcc0');face(v.map(q=>-q),d.map(q=>q),right,top);face(u.map(q=>-q),d,left,top);x.strokeStyle=ground;x.lineWidth=.007;for(const e of [[0,R],[H,-R/2],[-H,-R/2]]){x.beginPath();x.moveTo(cx,cy);x.lineTo(cx+e[0],cy+e[1]);x.stroke()}x.beginPath();for(let i=0;i<6;i++){const a=PI/2+i*PI/3;x[i?'lineTo':'moveTo'](cx+cos(a)*R,cy+sin(a)*R)}x.closePath();x.stroke()}
 border(x,ground,'#14424b','#d9a441','#eadcbc')});
/** Скрещённые ключ и молоток в круглых окошках, между ними гайки. */
const tools=cloth(x=>{const ground='#5e1524',gold='#d2973a',cream='#eadcbc',dark='#2f0c16',steel='#b9b7c4',nut=(cx,cy,r,c)=>{shape(x,c,Array.from({length:6},(_,i)=>[cx+cos(i*PI/3)*r,cy+sin(i*PI/3)*r]));disk(x,ground,cx,cy,r*.5)},spanner=()=>{x.fillStyle=steel;x.fillRect(-.017,-.1,.034,.2);for(const s of BOTH){disk(x,steel,0,s*.115,.043);x.fillStyle=dark;x.save();x.translate(0,s*.115);x.rotate(s>0?.35:PI+.35);x.fillRect(-.016,.004,.032,.05);x.restore()}},hammer=()=>{x.fillStyle=gold;x.fillRect(-.013,-.09,.026,.235);x.fillStyle=cream;x.beginPath();x.roundRect(-.072,-.135,.144,.062,.012);x.fill();x.fillStyle=steel;x.fillRect(-.072,-.135,.026,.062);x.fillRect(.046,-.135,.026,.062)};
 x.fillStyle=ground;x.fillRect(0,0,1,LONG);for(let i=0;i<4;i++){const y=.375+i*(LONG-.75)/3;cog(x,.5,y,.235,gold,dark,{teeth:18,spokes:0});disk(x,dark,.5,y,.18);for(const [a,f] of [[PI/4,spanner],[-PI/4,hammer]]){x.save();x.translate(.5,y);x.rotate(a);f();x.restore()}if(i<3)for(const q of [.27,.5,.73])nut(q,y+(LONG-.75)/6,q===.5?.05:.036,q===.5?cream:gold)}border(x,ground,dark,gold,cream)});
const PATTERN={gears:woven(gears),cubes:woven(cubes),tools:woven(tools)};
const dusk=(x,y)=>.6+.4*smooth(0,.1,y);
const made=(name,cushion,piping)=>item(mat,dusk,{cloth:PATTERN[name],pillow:felt(cushion),piping:velvet(piping)});
/** Имена курпешек перечислены в outfits.js. */
export const BEDDING={matGears:made('gears','#7d2216','#101730'),matCubes:made('cubes','#a06f1f','#0a2228'),matTools:made('tools','#2f4a4e','#260a12'),
 matstack:item(stack,(x,y)=>.6+.4*smooth(0,.25,y),{...PATTERN,gold:velvet('#a8741f'),wine:velvet('#6d1a2c'),piping:velvet('#260a12')})};
